"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  Copy,
  Download,
  FileText,
  Gauge,
  Info,
  Loader2,
  MonitorPlay,
  Pause,
  Play,
  Printer,
  Shuffle,
  Sparkles,
  Volume2,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { ScoreView } from "@/components/score/score-view";
import { ttsLinkHints } from "@/lib/score/tts";
import { trimSpeechSilence } from "@/lib/audio-trim";
import { DEFAULT_LAYERS, layersForPreset, type ScoreLayers } from "@/lib/score/layers";
import { drawnMarks, printKey } from "@/lib/score/cues";
import { Legend } from "@/components/score/legend";
import Link from "next/link";
import { PresetPicker } from "@/components/studio/preset-picker";
import { LayerToggles } from "@/components/studio/layer-toggles";
import { Teleprompter } from "@/components/studio/teleprompter";
import { DEMO_SCORE, DEMO_SCRIPT } from "@/lib/demo";
import { PRESETS, isPresetId, type PresetId } from "@/lib/score/presets";
import { buildScore } from "@/lib/score/assemble";
import { tokenizeScript } from "@/lib/score/tokenize";
import type { Accent, ParagraphScore, Score } from "@/lib/score/types";
import { ACCENTS } from "@/lib/score/types";
import type { AnnotationEvent } from "@/lib/score/annotate";
import { paragraphChunks, pauseGapMs, type PlaybackChunk } from "@/lib/score/playback";
import {
  DEFAULT_PLAYBACK_SPEED,
  formatPlaybackSpeed,
  isPlaybackSpeed,
  nextPlaybackSpeed,
  type PlaybackSpeed,
} from "@/lib/playback-speed";
import { usePlayback } from "@/components/studio/use-playback";
import { DEFAULT_TTS_VOICE, normalizeTtsVoice, TTS_VOICES, type TtsVoice } from "@/lib/voices";
import { loadExportFontCss } from "@/lib/export/fonts";
import { renderScoreSvg, type ScoreSvgClip } from "@/lib/export/score-svg";
import { SAMPLES } from "@/lib/samples";
import { cn } from "@/lib/cn";
import { buttonClass } from "@/components/ui";
import { useLang } from "@/lib/i18n";

const STORAGE_KEY = "spokely.session.v3";
const MAX_WORDS = 1000;
/** Above this, mail and chat uploads start to reject the file. */
const MAX_SPEAKABLE_SVG_BYTES = 15 * 1024 * 1024;
/**
 * Two clips are fetched at a time. The TTS route is per-request and the
 * assembled file keeps its input order regardless of which copy lands first.
 */
const EXPORT_CONCURRENCY = 2;
/** A rate-limited clip is retried; the daily budget refusal is not. */
const EXPORT_MAX_RETRIES = 3;
const EXPORT_RETRY_BASE_MS = 800;
const EXPORT_RETRY_MAX_MS = 8_000;

/** The annotation request failed in a way the user can act on. */
type AnnotationFailureKind = "budget" | "rate" | "config" | "server" | "stream" | "truncated";

class AnnotationFailure extends Error {
  constructor(message: string, readonly kind: AnnotationFailureKind) {
    super(message);
    this.name = "AnnotationFailure";
  }
}

type Phase = "idle" | "scoring" | "ready" | "error";

interface Session {
  script: string;
  preset: PresetId;
  accent: Accent;
  voice: TtsVoice;
  score: Score | null;
  scoredScript: string;
  scoredDeep: boolean;
  deep: boolean;
  layers: ScoreLayers;
  speed: PlaybackSpeed;
  fullLineProsody: boolean;
}

const TONE_GLYPH: Record<string, string> = {
  fall: "↘",
  rise: "↗",
  "fall-rise": "↘↗",
  "rise-fall": "↗↘",
  level: "→",
};

function scoreToText(score: Score): string {
  return score.paragraphs
    .map((paragraph) =>
      paragraph.groups
        .map((group) => {
          let line = "";
          group.tokens.forEach((token) => {
            const word = token.stress === 2 ? `**${token.text}**` : token.text;
            const previous = group.tokens[group.tokens.indexOf(token) - 1];
            if (previous) line += " ";
            line += word;
          });
          const pause = group.pause === "none" ? "" : group.pause === "micro" ? " /" : group.pause === "breath" ? " //" : " ///";
          return `${line.trim()} ${TONE_GLYPH[group.tone] ?? ""}${pause}`.trim();
        })
        .join("\n"),
    )
    .join("\n\n");
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const minutes = Math.floor(seconds / 60);
  const rest = Math.round(seconds % 60);
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

/** A Blob as a data URL, for the self-contained speaking score. */
function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("The clip could not be read."));
    reader.readAsDataURL(blob);
  });
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/**
 * Deliberate degradation: the brand font only makes the export prettier, so a
 * failed chunk load (offline, stale deploy) must not block the download. The
 * score is then exported with the system serif stack, and we warn once.
 */
async function exportFontCssOrUndefined(): Promise<string | undefined> {
  try {
    return await loadExportFontCss();
  } catch (caught) {
    console.warn(
      "[spokely] Instrument Serif could not be loaded; exporting with system fonts:",
      caught instanceof Error ? caught.message : caught,
    );
    return undefined;
  }
}

export function StudioClient() {
  const { t, lang } = useLang();
  const c = t.studio;
  const [script, setScript] = useState("");
  const [preset, setPreset] = useState<PresetId>("clear");
  const [accent, setAccent] = useState<Accent>("us");
  const [voice, setVoice] = useState<TtsVoice>(DEFAULT_TTS_VOICE);
  const [deep, setDeep] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [score, setScore] = useState<Score | null>(null);
  const [scoredScript, setScoredScript] = useState("");
  const [scoredDeep, setScoredDeep] = useState(false);
  const [partial, setPartial] = useState<Map<number, ParagraphScore>>(new Map());
  const [meta, setMeta] = useState<{ total: number; words: number }>({ total: 0, words: 0 });
  const [error, setError] = useState<string | null>(null);
  const [fallbacks, setFallbacks] = useState(0);
  const [layers, setLayers] = useState<ScoreLayers>(() => layersForPreset("clear"));
  const [view, setView] = useState<"score" | "plain">("score");
  const [rehearsal, setRehearsal] = useState(false);
  const [copied, setCopied] = useState<"score" | "original" | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [printedAt, setPrintedAt] = useState("");
  const [onboarded, setOnboarded] = useState(true);
  const [speed, setSpeed] = useState<PlaybackSpeed>(DEFAULT_PLAYBACK_SPEED);
  const [fullLineProsody, setFullLineProsody] = useState(false);
  const [exportingScore, setExportingScore] = useState(false);
  const [exportProgress, setExportProgress] = useState<{ done: number; total: number } | null>(null);
  const [oversizedExport, setOversizedExport] = useState<{ score: Score; sizeMb: string } | null>(null);
  const oversizedActionRef = useRef<HTMLButtonElement>(null);

  const abortRef = useRef<AbortController | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLHeadingElement>(null);

  const {
    playingGroup,
    loadingGroup,
    paused,
    progress: playbackProgress,
    activeParagraph,
    currentLine,
    notice: ttsError,
    retryable: audioError,
    checking: checkingAudio,
    firstClip: firstAudioWait,
    unavailableLinesFor,
    playGroup: handlePlayGroup,
    playParagraph: handlePlayParagraph,
    cancel: cancelPlayback,
    clearNotice: clearPlaybackNotice,
    retry: retryPlayback,
    dismissNotice,
    showNotice,
  } = usePlayback({ score, preset, voice, speed, fullLineProsody });

  const handlePresetChange = useCallback((id: PresetId) => {
    setPreset(id);
    setLayers(layersForPreset(id));
  }, []);

  const words = useMemo(() => tokenizeScript(script).words, [script]);
  const tooLong = words > MAX_WORDS;
  const canScore = words >= 4 && !tooLong && phase !== "scoring";
  const showShortHint = script.trim().length > 0 && words < 4;
  const scriptLooksChinese = /[\u3400-\u9fff\uf900-\ufaff]/.test(script);
  const isStale = Boolean(
    score &&
      (scoredScript !== script ||
        score.preset !== preset ||
        score.accent !== accent ||
        scoredDeep !== deep),
  );
  // A current score needs no identical paid request: keep "Score again"
  // disabled until the script or the settings change (then `isStale`).
  const scoreUnchanged = Boolean(score) && !isStale;

  useEffect(() => {
    setPrintedAt(new Date().toLocaleDateString(lang === "zh" ? "zh-CN" : "en-US"));
  }, [lang]);

  useEffect(() => {
    if (oversizedExport) oversizedActionRef.current?.focus();
  }, [oversizedExport]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw) as Partial<Session>;
        if (typeof data.script === "string") setScript(data.script);
        if (isPresetId(data.preset)) setPreset(data.preset);
        if (data.accent && (ACCENTS as readonly string[]).includes(data.accent)) setAccent(data.accent);
        const storedVoice = normalizeTtsVoice(data.voice);
        if (storedVoice) setVoice(storedVoice);
        if (typeof data.deep === "boolean") setDeep(data.deep);
        if (typeof data.scoredDeep === "boolean") setScoredDeep(data.scoredDeep);
        if (data.layers) setLayers({ ...DEFAULT_LAYERS, ...data.layers, links: true });
        if (isPlaybackSpeed(data.speed)) setSpeed(data.speed);
        if (typeof data.fullLineProsody === "boolean") setFullLineProsody(data.fullLineProsody);
        if (data.score && Array.isArray(data.score.paragraphs) && data.score.version === 1) {
          setScore(data.score);
          setScoredScript(typeof data.scoredScript === "string" ? data.scoredScript : data.script ?? "");
          setPhase("ready");
        }
      }
    } catch {
      // A corrupt local cache should never block the studio.
    }
    try {
      setOnboarded(window.localStorage.getItem("spokely.onboarded.v1") === "1");
    } catch {
      setOnboarded(false);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      try {
        const session: Session = {
          script,
          preset,
          accent,
          voice,
          score,
          scoredScript,
          scoredDeep,
          deep,
          layers,
          speed,
          fullLineProsody,
        };
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
      } catch {
        // Ignore quota errors.
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [script, preset, accent, voice, score, scoredScript, scoredDeep, deep, layers, speed, fullLineProsody, hydrated]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  useEffect(() => {
    if (playingGroup !== "full" || activeParagraph == null) return;
    const paragraph = document.getElementById(`score-paragraph-${activeParagraph}`);
    if (!paragraph) return;
    const rect = paragraph.getBoundingClientRect();
    if (rect.top >= window.innerHeight) {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      paragraph.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "nearest",
      });
    }
  }, [activeParagraph, playingGroup]);

  const scrollToScore = useCallback(() => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      window.setTimeout(() => {
        previewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    }
  }, []);

  useEffect(() => {
    if (phase !== "error") return;
    const timer = window.setTimeout(() => {
      errorRef.current?.focus();
      scrollToScore();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [phase, scrollToScore]);

  const handleScore = useCallback(async (variation = false) => {
    const scriptToScore = script;
    const count = tokenizeScript(scriptToScore).words;
    if (count < 4) {
      setError(c.tooShort);
      setPhase("error");
      scrollToScore();
      return;
    }
    if (count > MAX_WORDS) {
      setError(c.tooLong);
      setPhase("error");
      scrollToScore();
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setPhase("scoring");
    setError(null);
    scrollToScore();
    setFallbacks(0);
    setPartial(new Map());
    setMeta({ total: 0, words: count });
    setScore(null);
    setScoredScript(scriptToScore);
    setScoredDeep(deep);
    setView("score");
    cancelPlayback();
    clearPlaybackNotice();
    setOversizedExport(null);

    const collected: ParagraphScore[] = [];
    let sawDone = false;
    let expectedChunks = 0;
    let expectedWords = 0;
    let sawStart = false;
    const seenIndices = new Set<number>();

    try {
      const response = await fetch("/api/annotate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ script, preset, accent, deep, variation }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(90_000)]),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string; reason?: string };
        if (response.status === 429) {
          throw new AnnotationFailure(
            data.reason === "budget"
              ? "The shared daily demo budget is used up. Please come back tomorrow."
              : "The scoring rate limit was reached.",
            data.reason === "budget" ? "budget" : "rate",
          );
        }
        if (response.status >= 500) {
          // The route reports a missing provider key as a server error; name
          // that case so it is not confused with a transient outage.
          const notConfigured = /api[_ ]?key|not configured/i.test(data.error ?? "");
          throw new AnnotationFailure(
            data.error || `The studio could not score this script (${response.status}).`,
            notConfigured ? "config" : "server",
          );
        }
        throw new Error(data.error || `The studio could not score this script (${response.status}).`);
      }
      if (!response.body) throw new Error("The studio returned no stream.");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      const handleEvent = (event: AnnotationEvent) => {
        if (event.type === "start") {
          sawStart = true;
          expectedChunks = event.chunks;
          expectedWords = event.words;
          setMeta({ total: event.chunks, words: event.words });
        } else if (event.type === "paragraph") {
          if (seenIndices.has(event.index)) throw new Error("The score stream repeated a section.");
          seenIndices.add(event.index);
          collected.push({
            index: event.index,
            paragraph: event.paragraph,
            text: event.text,
            groups: event.groups,
            source: event.source,
            warning: event.warning,
          });
          collected.sort((a, b) => a.index - b.index);
          setPartial(new Map(collected.map((p) => [p.index, p])));
        } else if (event.type === "done") {
          if (!sawStart || expectedChunks === 0) throw new Error("The score stream never declared its size.");
          if (collected.length !== expectedChunks || seenIndices.size !== expectedChunks) {
            throw new Error("The score stopped before every section arrived. Please score again.");
          }
          if (event.stats.words !== expectedWords) {
            throw new Error("The score did not cover the whole script. Please score again.");
          }
          sawDone = true;
          const built = buildScore(collected, preset, accent);
          const expectedTokens = tokenizeScript(scriptToScore).chunks.flatMap((chunk) => chunk.tokens);
          const actualTokens = built.paragraphs.flatMap((paragraph) =>
            paragraph.groups.flatMap((group) => group.tokens.map((token) => token.text)),
          );
          if (
            actualTokens.length !== expectedTokens.length ||
            actualTokens.some((text, index) => text !== expectedTokens[index])
          ) {
            throw new Error("The score did not reconstruct the script exactly. Please score again.");
          }
          setScore(built);
          setFallbacks(event.fallbacks);
          setPhase("ready");
          scrollToScore();
        } else if (event.type === "error") {
          throw new AnnotationFailure(event.message, "stream");
        }
      };

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            handleEvent(JSON.parse(line) as AnnotationEvent);
          } catch (parseError) {
            if (parseError instanceof SyntaxError) continue;
            throw parseError;
          }
        }
      }

      if (buffer.trim()) {
        try {
          handleEvent(JSON.parse(buffer) as AnnotationEvent);
        } catch (parseError) {
          if (!(parseError instanceof SyntaxError)) throw parseError;
        }
      }

      if (!sawDone) {
        throw new AnnotationFailure("The score was cut off before it finished. Please score again.", "truncated");
      }
    } catch (caught) {
      if (controller.signal.aborted) return;
      const message = caught instanceof Error ? caught.message : "Something went wrong while scoring.";
      console.error("[spokely] annotation failed:", message);
      let friendly = c.errorFallback;
      if (caught instanceof AnnotationFailure) {
        friendly =
          caught.kind === "budget"
            ? c.annotateBudget
            : caught.kind === "rate"
              ? c.annotateRate
              : caught.kind === "config"
                ? c.annotateConfig
                : caught.kind === "server"
                  ? c.loadError
                  : caught.kind === "stream"
                    ? c.annotateStream
                    : c.annotateTruncated;
      } else if (
        caught instanceof TypeError ||
        (caught instanceof DOMException && caught.name === "TimeoutError")
      ) {
        friendly = c.annotateNetwork;
      }
      setError(friendly);
      setScore(null);
      setPhase("error");
      scrollToScore();
    }
  }, [script, preset, accent, deep, scrollToScore, cancelPlayback, clearPlaybackNotice, c.errorFallback, c.tooShort, c.tooLong, c.annotateBudget, c.annotateRate, c.annotateConfig, c.annotateNetwork, c.annotateStream, c.annotateTruncated, c.loadError]);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    cancelPlayback();
    clearPlaybackNotice();
    setPhase(score ? "ready" : "idle");
  }, [score, cancelPlayback, clearPlaybackNotice]);

  const reset = useCallback(() => {
    if ((script.trim() || score) && !window.confirm(c.clearConfirm)) return;
    abortRef.current?.abort();
    setScript("");
    setScore(null);
    setScoredScript("");
    setPartial(new Map());
    setError(null);
    setPhase("idle");
    cancelPlayback();
    clearPlaybackNotice();
    setOversizedExport(null);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, [script, score, cancelPlayback, clearPlaybackNotice, c.clearConfirm]);

  const copyScore = useCallback(async () => {
    if (!score) return;
    try {
      await navigator.clipboard.writeText(scoreToText(score));
      setCopied("score");
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      showNotice(c.clipboardBlocked, false);
    }
  }, [score, c.clipboardBlocked, showNotice]);

  const copyOriginal = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(scoredScript || script);
      setCopied("original");
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      showNotice(c.clipboardBlocked);
    }
  }, [scoredScript, script, c.clipboardBlocked, showNotice]);

  const downloadJson = useCallback(() => {
    if (!score) return;
    const payload = {
      app: "Spokely",
      schemaVersion: score.version,
      exportedAt: new Date().toISOString(),
      script: scoredScript || script,
      preset: score.preset,
      accent: score.accent,
      score,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "spokely-score.json";
    link.click();
    URL.revokeObjectURL(url);
  }, [score, script, preset, accent]);

  const streamParagraphs = useMemo(
    () => Array.from(partial.values()).sort((a, b) => a.index - b.index),
    [partial],
  );
  const liveScore = useMemo(
    () => (streamParagraphs.length ? buildScore(streamParagraphs, preset, accent) : null),
    [streamParagraphs, preset, accent],
  );
  const shownScore = phase === "scoring" ? liveScore : score;
  const unavailableLines = unavailableLinesFor(shownScore);
  const fullText = useMemo(
    () => shownScore?.paragraphs.map((paragraph) => paragraph.text.trim()).filter(Boolean).join("\n\n") ?? "",
    [shownScore],
  );

  const fullChunks = useMemo<PlaybackChunk[]>(
    () =>
      shownScore?.paragraphs.flatMap((paragraph) => paragraphChunks(paragraph, fullLineProsody)) ?? [],
    [shownScore, fullLineProsody],
  );
  const fullHints = useMemo(
    () => ttsLinkHints(shownScore?.paragraphs.flatMap((paragraph) => paragraph.groups) ?? []),
    [shownScore],
  );

  // The printed key lists the marks this sheet actually draws, not every
  // layer that is switched on: a score with no dictionary-validated peak
  // should not promise a tint that never appears.
  const printMarks = useMemo(() => {
    const groups = shownScore?.paragraphs.flatMap((paragraph) => paragraph.groups) ?? [];
    return groups.length === 0 ? undefined : drawnMarks(groups, layers);
  }, [shownScore, layers]);

  const exportSpeakingScore = useCallback(async () => {
    if (!shownScore || exportingScore) return;
    setExportingScore(true);
    setExportProgress({ done: 0, total: 0 });
    setOversizedExport(null);
    dismissNotice();
    const controller = new AbortController();
    try {
      const tasks = shownScore.paragraphs.flatMap((paragraph) =>
        paragraphChunks(paragraph, fullLineProsody),
      );
      const total = tasks.length;
      const clips: Array<ScoreSvgClip | undefined> = new Array(total);
      const unavailable = new Set<string>();
      let done = 0;
      let next = 0;
      setExportProgress({ done, total });

      const fetchClip = async (chunk: PlaybackChunk): Promise<ScoreSvgClip | "unavailable"> => {
        for (let attempt = 0; ; attempt += 1) {
          const response = await fetch("/api/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: chunk.text,
              hints: chunk.hints,
              preset,
              voice,
              prosody: chunk.prosody,
              ...(fullLineProsody ? { fullLineProsody: true } : {}),
            }),
            signal: AbortSignal.any([controller.signal, AbortSignal.timeout(60_000)]),
          });

          if (response.ok) {
            const blob = await response.blob();
            if (!blob.size || !blob.type.startsWith("audio/")) throw new Error(c.audioError);
            // Same trim as playback, so the embedded clip and its printed
            // duration match what the studio plays.
            const trimmed = await trimSpeechSilence(blob).catch(() => {
              throw new Error(c.audioError);
            });
            return {
              dataUrl: await blobToDataUrl(trimmed.blob),
              seconds: trimmed.seconds,
              lineIds: chunk.lineIds ?? [],
              gapMs: pauseGapMs(chunk.pause),
            };
          }

          const failure = (await response.json().catch(() => null)) as { reason?: unknown } | null;
          if (failure?.reason === "verification") {
            // The server refused to vouch for this clip: leave it out, and
            // mark its lines on the sheet as read from the score alone.
            return "unavailable";
          }
          if (
            response.status === 429 &&
            failure?.reason !== "budget" &&
            attempt < EXPORT_MAX_RETRIES
          ) {
            const retryAfter = Number(response.headers.get("Retry-After"));
            const wait =
              Number.isFinite(retryAfter) && retryAfter > 0
                ? Math.min(retryAfter * 1000, EXPORT_RETRY_MAX_MS)
                : Math.min(EXPORT_RETRY_BASE_MS * 2 ** attempt, EXPORT_RETRY_MAX_MS);
            await sleep(wait + Math.floor(Math.random() * 200));
            if (controller.signal.aborted) throw new DOMException("Aborted", "AbortError");
            continue;
          }
          if (response.status === 429) {
            throw new Error(failure?.reason === "budget" ? c.ttsBudget : c.ttsLimit);
          }
          throw new Error(c.ttsUnavailable);
        }
      };

      // Two workers take the next unclaimed clip. Results are written by the
      // clip's original index, so the sheet keeps script order however the
      // two requests interleave.
      const worker = async () => {
        for (;;) {
          const index = next;
          next += 1;
          if (index >= total) return;
          const chunk = tasks[index];
          const clip = await fetchClip(chunk);
          if (clip === "unavailable") {
            for (const lineId of chunk.lineIds ?? []) unavailable.add(lineId);
          } else {
            clips[index] = clip;
          }
          done += 1;
          setExportProgress({ done, total });
        }
      };
      await Promise.all(
        Array.from({ length: Math.min(EXPORT_CONCURRENCY, total) }, () => worker()),
      );

      const orderedClips = clips.filter((clip): clip is ScoreSvgClip => Boolean(clip));
      const fontFaceCss = await exportFontCssOrUndefined();
      const svg = renderScoreSvg(shownScore, {
        title: c.printHeader,
        voice,
        generatedAt: new Date(),
        layers,
        lang,
        audio: { clips: orderedClips, unavailableLineIds: [...unavailable] },
        fontFaceCss,
      });
      const file = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
      if (file.size > MAX_SPEAKABLE_SVG_BYTES) {
        setOversizedExport({
          score: shownScore,
          sizeMb: (file.size / 1024 / 1024).toFixed(1),
        });
        return;
      }
      downloadBlob(file, "spokely-speaking-score.svg");
    } catch (caught) {
      controller.abort();
      console.error(
        "[spokely] speaking score export failed:",
        caught instanceof Error ? caught.message : caught,
      );
      const message = caught instanceof Error ? caught.message : "";
      const known = [c.ttsBudget, c.ttsLimit, c.ttsUnavailable, c.audioError].includes(message);
      showNotice(known ? message : c.speakingFailed, false);
    } finally {
      setExportingScore(false);
      setExportProgress(null);
    }
  }, [shownScore, exportingScore, preset, voice, fullLineProsody, layers, lang, c, dismissNotice, showNotice]);

  const downloadStaticSpeakingScore = useCallback(async () => {
    if (!oversizedExport) return;
    const fontFaceCss = await exportFontCssOrUndefined();
    const svg = renderScoreSvg(oversizedExport.score, {
      title: c.printHeader,
      voice,
      generatedAt: new Date(),
      layers,
      lang,
      fontFaceCss,
    });
    downloadBlob(
      new Blob([svg], { type: "image/svg+xml;charset=utf-8" }),
      "spokely-speaking-score.svg",
    );
    setOversizedExport(null);
  }, [oversizedExport, c.printHeader, voice, layers, lang]);

  const showDemo = !shownScore && phase === "idle" && script.trim().length === 0;
  const presetMeta = PRESETS[preset];

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader showNav={false} studio className="no-print" />
      <main id="main-content" tabIndex={-1} className="container-page pb-28 pt-7 sm:pb-20">
        <div className="no-print mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-serif text-[2.6rem] leading-none tracking-[-0.03em] sm:text-5xl">
              {lang === "zh" ? (
                <>
                  <span className="whitespace-nowrap">把稿子标成</span>
                  <span className="whitespace-nowrap">能直接读的稿</span>
                </>
              ) : (
                c.title
              )}
            </h1>
          </div>

        </div>

        <div className="studio-layout grid gap-5 lg:grid-cols-[370px_minmax(0,1fr)] xl:grid-cols-[405px_minmax(0,1fr)]">
          <aside className="no-print space-y-4 lg:sticky lg:top-[88px] lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-y-auto lg:overscroll-contain lg:pb-3 lg:[scrollbar-gutter:stable]">
            <section className="rounded-2xl border border-rule bg-paper-raise p-4 shadow-paper">
              <div className="flex items-center justify-between">
                <label htmlFor="script" className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink">
                  {c.scriptLabel}
                </label>
                <span className={cn("font-mono text-[10px] tabular-nums", tooLong ? "text-accent-ink" : "text-muted")}>
                  {words} / {MAX_WORDS}
                </span>
              </div>
              <textarea
                id="script"
                value={script}
                onChange={(event) => setScript(event.target.value)}
                maxLength={14000}
                spellCheck
                placeholder={c.placeholder}
                className="mt-3 min-h-[210px] w-full resize-y rounded-lg border border-transparent bg-transparent px-0 py-1 text-[15px] leading-[1.7] text-ink placeholder:text-muted focus:border-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2"
              />
              {showShortHint ? (
                <p className="mt-1 rounded-md bg-paper px-2 py-1.5 text-[11px] leading-relaxed text-muted">
                  {scriptLooksChinese ? c.englishHint : c.tooShort}
                </p>
              ) : null}
              {tooLong ? (
                <p className="mt-1 rounded-md bg-accent-soft/50 px-2 py-1.5 text-[11px] text-accent-ink">
                  {c.tooLong}
                </p>
              ) : null}
              <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-rule/70 pt-3">
                {SAMPLES.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    title={lang === "zh" ? sample.hintZh : sample.hint}
                    disabled={phase === "scoring"}
                    onClick={() => {
                      if (phase === "scoring") return;
                      if (tokenizeScript(script).words > 20 && !window.confirm(c.replaceConfirm)) return;
                      setScript(sample.script);
                      setScore(null);
                      cancelPlayback();
                      clearPlaybackNotice();
                      setScoredScript("");
                      setPartial(new Map());
                      setError(null);
                      setPhase("idle");
                    }}
                    className="min-h-9 rounded-full border border-rule px-2.5 py-1 text-[11px] text-ink-soft transition hover:border-ink hover:bg-paper disabled:opacity-40"
                  >
                    {lang === "zh" ? sample.labelZh : sample.label}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">{c.sampleNote}</p>
            </section>

            <section className="rounded-2xl border border-rule bg-paper-raise p-4 shadow-paper">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink">{c.roomLabel}</span>
                <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
                  {lang === "zh" ? presetMeta.nameZh : presetMeta.name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void handleScore()}
                disabled={!canScore || scoreUnchanged}
                title={scoreUnchanged ? c.scoreAgainHint : undefined}
                aria-describedby={scoreUnchanged ? "score-again-hint" : undefined}
                className={cn(
                  buttonClass("primary", "lg", "mt-4 w-full justify-between px-5"),
                  (!shownScore || phase === "scoring") && "hidden",
                )}
              >
                <span className="flex items-center gap-2">
                  {phase === "scoring" ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                  {phase === "scoring" ? c.scoring : score ? c.scoreAgain : c.scoreButton}
                </span>
                {phase === "scoring" ? (
                  <span className="font-mono text-[10px] text-paper/60">{partial.size}/{meta.total || "…"}</span>
                ) : (
                  <ArrowRight size={16} />
                )}
              </button>
              {scoreUnchanged ? (
                <p id="score-again-hint" className="mt-1.5 text-[10px] leading-relaxed text-muted">
                  {c.scoreAgainHint}
                </p>
              ) : null}

              <div className="mt-3">
                <PresetPicker value={preset} onChange={handlePresetChange} disabled={phase === "scoring"} />
                <p className="mt-2 text-[11px] leading-relaxed text-muted">{c.evidenceLegend}</p>
              </div>

              <div className="mt-3">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-[12px] font-medium text-ink">{c.voiceModel}</p>
                  <p className="text-[10px] text-muted">{c.voiceHint}</p>
                </div>
                <div
                  role="group"
                  aria-label={c.voiceModel}
                  className="mt-1.5 grid grid-cols-2 gap-0.5 rounded-xl border border-rule p-0.5"
                >
                  {TTS_VOICES.map(({ id }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setVoice(id)}
                      disabled={phase === "scoring"}
                      aria-pressed={voice === id}
                      className={cn(
                        "min-h-8 rounded-lg px-2 text-[11px] transition",
                        voice === id ? "bg-ink text-paper" : "text-muted hover:text-ink",
                      )}
                    >
                      {c.voices[id]}
                    </button>
                  ))}
                </div>
              </div>

              <details className="group mt-3 border-t border-rule/70 pt-3">
                <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-3 text-[11px] font-medium text-muted transition hover:text-ink">
                  <span>{c.finePrint}</span>
                  <span className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.08em]">
                    {accent === "us" ? c.us : c.uk}{deep ? ` · ${c.deepRead}` : ""}
                    <ChevronDown size={13} className="transition group-open:rotate-180" />
                  </span>
                </summary>
                <div className="mt-3 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[12px] font-medium text-ink">{c.accentModel}</p>
                      <p className="text-[10px] text-muted">{c.accentHint}</p>
                    </div>
                    <div className="flex rounded-full border border-rule p-0.5">
                      {ACCENTS.map((value) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setAccent(value)}
                          disabled={phase === "scoring"}
                          aria-pressed={accent === value}
                          className={cn(
                            "h-6 rounded-full px-2.5 font-mono text-[9px] uppercase tracking-wider transition",
                            accent === value ? "bg-ink text-paper" : "text-muted hover:text-ink",
                          )}
                        >
                          {value === "us" ? c.us : c.uk}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[12px] font-medium text-ink">{c.deepRead}</p>
                      <p className="text-[10px] text-muted">{c.deepHint}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={deep}
                      aria-label={c.deepRead}
                      onClick={() => setDeep((value) => !value)}
                      disabled={phase === "scoring"}
                      className={cn(
                        "switch-hit relative h-7 w-12 rounded-full border transition",
                        deep ? "border-ink bg-ink" : "border-rule bg-paper",
                      )}
                    >
                      <span
                        className={cn(
                          "absolute left-0.5 top-0.5 h-[22px] w-[22px] rounded-full bg-paper shadow-sm transition-transform",
                          deep ? "translate-x-5" : "translate-x-0",
                          !deep && "bg-muted/40",
                        )}
                      />
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[12px] font-medium text-ink">{c.fullLineProsody}</p>
                      <p className="text-[10px] text-muted">{c.fullLineProsodyHint}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={fullLineProsody}
                      aria-label={c.fullLineProsody}
                      onClick={() => setFullLineProsody((value) => !value)}
                      className={cn(
                        "switch-hit relative h-7 w-12 shrink-0 rounded-full border transition",
                        fullLineProsody ? "border-ink bg-ink" : "border-rule bg-paper",
                      )}
                    >
                      <span
                        className={cn(
                          "absolute left-0.5 top-0.5 h-[22px] w-[22px] rounded-full bg-paper shadow-sm transition-transform",
                          fullLineProsody ? "translate-x-5" : "translate-x-0",
                          !fullLineProsody && "bg-muted/40",
                        )}
                      />
                    </button>
                  </div>
                </div>
              </details>

              {score ? (
                <button
                  type="button"
                  onClick={() => void handleScore(true)}
                  className="mt-2 flex w-full items-center justify-center gap-1.5 text-[11px] font-medium text-muted transition hover:text-accent-ink"
                >
                  <Shuffle size={11} /> {c.anotherReading}
                </button>
              ) : (
                <p className="mt-2.5 text-center text-[11px] leading-relaxed text-muted">
                  {c.latency}{" "}
                  <Link href="/privacy" className="underline decoration-rule underline-offset-2 hover:text-ink">
                    {c.privacyLink}
                  </Link>
                </p>
              )}
            </section>

            {score ? (
              <button
                type="button"
                onClick={reset}
                className="inline-flex min-h-9 items-center gap-1.5 px-1 text-[11px] text-muted transition hover:text-accent-ink"
              >
                <Trash2 size={12} /> {c.clearSession}
              </button>
            ) : null}
          </aside>

          <section
            ref={previewRef}
            id="score"
            aria-busy={phase === "scoring"}
            className="min-w-0 scroll-mt-24"
          >
            <p className="sr-only" role="status" aria-live="polite">
              {phase === "scoring"
                ? meta.total > 0
                  ? c.scoringProgress
                      .replace("{done}", String(partial.size))
                      .replace("{total}", String(meta.total))
                  : c.scoring
                : shownScore
                  ? c.scoreReady
                  : ""}
            </p>
            <p className="sr-only" role="status" aria-live="polite">
              {loadingGroup
                ? checkingAudio
                  ? firstAudioWait
                    ? t.score.preparingFirst
                    : t.score.checkingNext
                  : t.score.loadingAudio
                : playingGroup === "full" && activeParagraph != null
                  ? `${lang === "zh" ? `第 ${activeParagraph + 1} 段。` : `Paragraph ${activeParagraph + 1}. `}${
                      paused ? t.score.audioPaused : t.score.audioPlaying
                    }`
                  : playingGroup
                    ? paused
                      ? t.score.audioPaused
                      : t.score.audioPlaying
                    : ""}
            </p>
            <div className="no-print mb-3 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="score-eyebrow eyebrow">{c.scoreEyebrow}</p>
                <h2 className="mt-1 font-serif text-3xl leading-tight tracking-[-0.02em]">
                  {shownScore ? c.scoreTitle : c.emptyTitle}
                </h2>
              </div>
              <div className="no-print flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
                {phase === "scoring" ? (
                  <span className="hidden h-9 items-center gap-2 rounded-full border border-rule bg-paper px-4 text-[11px] text-muted sm:inline-flex">
                    <Loader2 size={13} className="animate-spin" />
                    {c.scoring} {partial.size}/{meta.total || "…"}
                    <button type="button" onClick={stop} className="underline decoration-rule underline-offset-2 hover:text-ink">
                      {c.stop}
                    </button>
                  </span>
                ) : shownScore ? (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                      void handlePlayGroup("full", fullText, fullHints, undefined, fullChunks, 0)
                    }
                      className={buttonClass("secondary", "sm", "h-11 shrink-0 gap-2 whitespace-nowrap")}
                      aria-label={
                        playingGroup === "full"
                          ? paused
                            ? `${t.score.resumeFullShort} — ${t.score.resumeFull}`
                            : `${t.score.pauseFullShort} — ${t.score.pauseFull}`
                          : `${t.score.playFullShort} — ${t.score.playFull}`
                      }
                      aria-pressed={playingGroup === "full" && !paused}
                      aria-busy={loadingGroup === "full"}
                    >
                      {loadingGroup === "full" ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : playingGroup === "full" && !paused ? (
                        <Pause size={14} />
                      ) : playingGroup === "full" ? (
                        <Play size={14} />
                      ) : (
                        <Volume2 size={14} />
                      )}
                      <span className="sm:hidden">
                        {playingGroup === "full"
                          ? paused
                            ? t.score.resumeFullShort
                            : t.score.pauseFullShort
                          : t.score.playFullShort}
                      </span>
                      <span className="hidden sm:inline">
                        {playingGroup === "full"
                          ? paused
                            ? t.score.resumeFull
                            : t.score.pauseFull
                          : t.score.playFull}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSpeed((current) => nextPlaybackSpeed(current))}
                      className={buttonClass("secondary", "sm", "h-11 shrink-0 gap-1.5 whitespace-nowrap tabular-nums")}
                      aria-label={`${t.score.playbackSpeed}: ${formatPlaybackSpeed(speed)}`}
                      title={t.score.playbackSpeed}
                    >
                      <Gauge size={14} aria-hidden="true" /> {formatPlaybackSpeed(speed)}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRehearsal(true)}
                      className={buttonClass("secondary", "sm", "h-11 gap-2")}
                    >
                      <MonitorPlay size={14} /> {c.rehearse}
                    </button>
                    <details
                      className="relative"
                      onKeyDown={(event) => {
                        if (event.key !== "Escape") return;
                        event.preventDefault();
                        event.currentTarget.removeAttribute("open");
                        event.currentTarget.querySelector("summary")?.focus();
                      }}
                    >
                  <summary
                    className={buttonClass("secondary", "sm", "h-11 cursor-pointer list-none gap-2 whitespace-nowrap disabled:opacity-40")}
                    aria-label={c.export}
                    aria-disabled={!shownScore}
                  >
                    <Download size={14} /> <span className="hidden sm:inline">{c.export}</span>
                    <ChevronDown size={11} className="hidden sm:inline" aria-hidden="true" />
                  </summary>
                  <div className="absolute right-0 z-20 mt-2 w-48 overflow-hidden rounded-xl border border-rule bg-paper-raise p-1 shadow-lift">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      disabled={!shownScore}
                      className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12px] text-ink-soft transition hover:bg-paper disabled:opacity-40"
                    >
                      <Printer size={14} /> {c.print}
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyOriginal()}
                      disabled={!shownScore}
                      className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12px] text-ink-soft transition hover:bg-paper disabled:opacity-40"
                    >
                      <Copy size={14} /> {copied === "original" ? c.copied : c.copyOriginal}
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyScore()}
                      disabled={!shownScore}
                      className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12px] text-ink-soft transition hover:bg-paper disabled:opacity-40"
                    >
                      <Copy size={14} /> {copied === "score" ? c.copied : c.copy}
                    </button>
                    <button
                      type="button"
                      onClick={downloadJson}
                      disabled={!shownScore}
                      className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12px] text-ink-soft transition hover:bg-paper disabled:opacity-40"
                    >
                      <FileText size={14} /> {c.download}
                    </button>
                    <button
                      type="button"
                      onClick={() => void exportSpeakingScore()}
                      disabled={!shownScore || exportingScore}
                      className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12px] text-ink-soft transition hover:bg-paper disabled:opacity-40"
                    >
                      {exportingScore ? (
                        <Loader2 size={14} className="shrink-0 animate-spin" />
                      ) : (
                        <Volume2 size={14} className="shrink-0" />
                      )}
                      <span>
                        {exportingScore
                          ? c.speakingPreparing
                              .replace("{done}", String(exportProgress?.done ?? 0))
                              .replace("{total}", String(exportProgress?.total ?? "…"))
                          : c.speakingSvg}
                      </span>
                    </button>
                      </div>
                    </details>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleScore()}
                    disabled={!canScore}
                    className={buttonClass("primary", "sm", "hidden gap-2 disabled:opacity-50 sm:inline-flex")}
                  >
                    <Sparkles size={14} /> {c.scoreButton}
                  </button>
                )}
              </div>
            </div>

            {shownScore && playbackProgress && playbackProgress.total > 1 ? (
              <div
                className="no-print mb-2 flex items-center gap-2"
                role="progressbar"
                aria-label={t.score.playbackProgress}
                aria-valuemin={0}
                aria-valuemax={playbackProgress.total}
                aria-valuenow={playbackProgress.index}
              >
                <div className="h-0.5 flex-1 overflow-hidden rounded-full bg-rule">
                  <div
                    className="h-full rounded-full bg-accent transition-[width] duration-300"
                    style={{ width: `${(playbackProgress.index / playbackProgress.total) * 100}%` }}
                  />
                </div>
                {checkingAudio ? (
                  <span className="score-checking inline-flex items-center gap-1 text-[10px] text-muted">
                    <Loader2 size={10} className="animate-spin" />
                    {firstAudioWait ? t.score.preparingFirst : t.score.checkingNext}
                  </span>
                ) : null}
                <span className="font-mono text-[9px] tabular-nums text-muted">
                  {playbackProgress.index}/{playbackProgress.total}
                </span>
              </div>
            ) : null}

            <div className="print-sheet overflow-hidden rounded-2xl border border-rule bg-paper-raise shadow-paper">
              <div className="print-sheet-header hidden border-b border-rule px-6 py-5 print:block">
                <p className="print-meta font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
                  {c.printMeta} ·{" "}
                  {lang === "zh"
                    ? PRESETS[(shownScore?.preset ?? preset) as PresetId]?.nameZh ?? presetMeta.nameZh
                    : PRESETS[(shownScore?.preset ?? preset) as PresetId]?.name ?? presetMeta.name}{" "}
                  · {printedAt}
                </p>
                <p className="mt-1 font-serif text-2xl">{c.printHeader}</p>
                <p className="print-key mt-2 font-mono text-[8px] uppercase tracking-[0.08em] text-muted">
                  {printKey(c.printKey, layers, printMarks)}
                </p>
              </div>

              {shownScore ? (
                <div className="no-print grid gap-3 border-b border-rule bg-paper/40 px-4 py-3 sm:flex sm:flex-wrap sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex rounded-full border border-rule bg-paper-raise p-0.5">
                      {(["score", "plain"] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setView(mode)}
                          aria-pressed={view === mode}
                          className={cn(
                            "h-8 rounded-full px-3 font-mono text-[9px] uppercase tracking-[0.1em] transition",
                            view === mode ? "bg-ink text-paper" : "text-muted hover:text-ink",
                          )}
                        >
                          {mode === "score" ? c.scoreTab : c.plainTab}
                        </button>
                      ))}
                    </div>
                    <span className="hidden font-mono text-[10px] text-muted sm:inline">
                      {shownScore.stats.words} {c.words} · {shownScore.stats.groups} {c.groups} ·{" "}
                      {formatDuration(shownScore.stats.estimatedSeconds)}
                    </span>
                  </div>
                  <div className="flex min-w-0 items-center gap-2 sm:justify-end">
                    {!layers.weak && !layers.links ? (
                      <button
                        type="button"
                        onClick={() => setLayers({ ...layers, weak: true, links: true })}
                        className="hidden h-7 items-center gap-1 rounded-full border border-accent/30 bg-accent-soft/40 px-2.5 font-mono text-[9px] uppercase tracking-[0.08em] text-accent-ink transition hover:border-accent sm:inline-flex"
                      >
                        {c.addFlow}
                      </button>
                    ) : null}
                    <LayerToggles value={layers} onChange={setLayers} disabled={view === "plain"} />
                  </div>
                </div>
              ) : null}

              <div className="print-sheet-body px-5 py-6 sm:px-8 sm:py-8 lg:px-10 lg:py-10">
                {isStale && phase !== "scoring" ? (
                  <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#d9b98a] bg-[#f7ecd8] px-3 py-2 text-[11px] text-[#6e4a12]">
                    <span>{c.stale}</span>
                    <button
                      type="button"
                      onClick={() => void handleScore()}
                      className="font-medium underline decoration-[#6e4a12]/40 underline-offset-2 hover:decoration-current"
                    >
                      {c.scoreAgain}
                    </button>
                  </div>
                ) : null}

                {shownScore && !onboarded && phase !== "scoring" ? (
                  <div className="no-print mb-6 rounded-xl border border-ink/15 bg-paper px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-accent-ink">{c.onboardingTitle}</p>
                        <p className="mt-1 text-[13px] leading-relaxed text-ink-soft sm:hidden">
                          {c.onboardingBodyCompact}
                        </p>
                        <p className="mt-1 hidden text-[13px] leading-relaxed text-ink-soft sm:block">
                          {c.onboardingBody}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setOnboarded(true);
                          try {
                            window.localStorage.setItem("spokely.onboarded.v1", "1");
                          } catch {
                            // ignore
                          }
                        }}
                        className="min-h-9 shrink-0 rounded-full border border-rule px-3 py-1 font-mono text-[9px] uppercase tracking-[0.08em] text-muted transition hover:border-ink hover:text-ink"
                      >
                        {c.gotIt}
                      </button>
                    </div>
                  </div>
                ) : null}

                {ttsError ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className="no-print fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-lg items-start gap-3 rounded-xl border border-rule bg-paper px-4 py-3 text-[13px] text-ink-soft shadow-lift"
                  >
                    <Info size={15} className="mt-0.5 shrink-0 text-accent-ink" />
                    <div className="min-w-0 flex-1">
                      <p>{ttsError}</p>
                      {audioError ? (
                        <button
                          type="button"
                          onClick={retryPlayback}
                          className="mt-1 font-medium text-accent-ink underline decoration-accent/30 underline-offset-2 hover:decoration-current"
                        >
                          {c.tryAgain}
                        </button>
                      ) : null}
                    </div>
                    <button type="button" onClick={dismissNotice} aria-label={c.dismiss} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-paper-deep">
                      <X size={14} />
                    </button>
                  </div>
                ) : null}

                {oversizedExport ? (
                  <div
                    role="alertdialog"
                    aria-labelledby="oversized-export-title"
                    className="no-print fixed inset-x-4 bottom-4 z-[60] mx-auto flex max-w-lg items-start gap-3 rounded-xl border border-[#d9b98a] bg-[#f7ecd8] px-4 py-3 text-[13px] text-[#6e4a12] shadow-lift"
                  >
                    <Info size={15} className="mt-0.5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p id="oversized-export-title">
                        {c.speakingTooLarge.replace("{size}", oversizedExport.sizeMb)}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          ref={oversizedActionRef}
                          type="button"
                          onClick={downloadStaticSpeakingScore}
                          className="min-h-9 rounded-full bg-[#6e4a12] px-3 py-1.5 text-[11px] font-medium text-paper transition hover:bg-[#54380d]"
                        >
                          {c.speakingDownloadStatic}
                        </button>
                        <button
                          type="button"
                          onClick={() => setOversizedExport(null)}
                          className="min-h-9 rounded-full border border-[#6e4a12]/35 px-3 py-1.5 text-[11px] font-medium transition hover:border-[#6e4a12]"
                        >
                          {c.speakingCancel}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : null}

                {phase === "scoring" && !shownScore ? (
                  <div className="space-y-5" aria-live="polite">
                    <div className="flex items-center gap-2 text-[12px] text-muted">
                      <Loader2 size={13} className="animate-spin" />
                      {c.skeleton}
                    </div>
                    {[92, 78, 86, 64, 88, 72].map((width, index) => (
                      <div
                        key={index}
                        className="shimmer h-6 rounded-md"
                        style={{ width: `${width}%`, animationDelay: `${index * 80}ms` }}
                      />
                    ))}
                  </div>
                ) : null}

                {shownScore && view === "score" ? (
                  <>
                    <ScoreView
                      score={shownScore}
                      layers={layers}
                      showPlay
                      playingGroup={playingGroup}
                      loadingGroup={loadingGroup}
                      paused={paused}
                      activeParagraph={activeParagraph}
                      currentLine={currentLine}
                      unavailableLines={unavailableLines}
                      fullLineProsody={fullLineProsody}
                      onPlayGroup={handlePlayGroup}
                    />
                    {phase === "scoring" ? (
                      <div className="no-print mt-8 flex items-center gap-3 border-t border-dashed border-rule pt-4 text-[11px] text-muted">
                        <Loader2 size={13} className="animate-spin" />
                        {c.scoringNext}
                        <span className="font-mono">
                          {partial.size}/{meta.total || "…"}
                        </span>
                      </div>
                    ) : null}
                  </>
                ) : null}

                {shownScore && view === "plain" ? (
                  <div className="whitespace-pre-wrap font-serif text-[clamp(1.3rem,1.6vw,1.65rem)] leading-[1.75] text-ink-soft">
                    {shownScore.paragraphs.map((paragraph) => paragraph.text).join("\n\n")}
                  </div>
                ) : null}

                {showDemo ? (
                  <div>
                    <div className="no-print mb-5 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-ink px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.12em] text-paper">
                        <Sparkles size={10} /> {c.demoBadge}
                      </span>
                    </div>
                    <ScoreView score={DEMO_SCORE} layers={layers} size="sm" />
                    <div className="no-print mt-7 flex flex-wrap items-center gap-3 border-t border-dashed border-rule pt-5">
                      <button
                        type="button"
                        onClick={() => setScript(DEMO_SCRIPT)}
                        className={buttonClass("secondary", "sm", "gap-2")}
                      >
                        {c.useDemo} <ArrowRight size={13} />
                      </button>
                    </div>
                  </div>
                ) : null}

                {phase === "error" && !shownScore ? (
                  <div role="alert" className="py-10 text-center">
                    <AlertCircle size={24} className="mx-auto text-accent" />
                    <h3 ref={errorRef} tabIndex={-1} className="mt-4 font-serif text-2xl outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">{c.errorTitle}</h3>
                    <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-muted">
                      {error ?? c.errorFallback}
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleScore()}
                      className={buttonClass("primary", "md", "mt-5")}
                    >
                      {c.tryAgain}
                    </button>
                  </div>
                ) : null}
              </div>

              {shownScore ? (
                <div className="no-print flex flex-col gap-2 border-t border-rule bg-paper/35 px-5 py-4 sm:px-8">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2 text-[11px] text-muted">
                      <Info size={12} className="shrink-0" />
                      <span>
                        {c.aiNote}{" "}
                        {fallbacks > 0 ? `${fallbacks} ${c.fallbackNote}` : ""}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
                      <span>
                        {shownScore.stats.words} {c.words}
                      </span>
                      <span>{formatDuration(shownScore.stats.estimatedSeconds)}</span>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="no-print mt-4 rounded-xl border border-rule/70 bg-paper/50 px-4 py-3">
              <Legend compact />
            </div>
          </section>
        </div>

        {(!shownScore && phase !== "error") || phase === "scoring" ? (
          <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-rule bg-paper/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:hidden">
            <button
              type="button"
              onClick={() => (phase === "scoring" ? stop() : void handleScore())}
              disabled={phase === "scoring" ? false : !canScore}
              className={buttonClass("primary", "lg", "w-full gap-2")}
            >
              {phase === "scoring" ? <Square size={15} /> : <Sparkles size={16} />}
              {phase === "scoring" ? `${c.stop} · ${partial.size}/${meta.total || "…"}` : c.scoreButton}
              {phase === "scoring" ? null : <ArrowRight size={16} />}
            </button>
          </div>
        ) : null}
      </main>

      <Teleprompter
        score={shownScore}
        open={rehearsal}
        onClose={() => {
          setRehearsal(false);
          cancelPlayback();
        }}
        playingGroup={playingGroup}
        loadingGroup={loadingGroup}
        paused={paused}
        activeParagraph={activeParagraph}
        currentLine={currentLine}
        onPlayParagraph={handlePlayParagraph}
        onStopPlayback={cancelPlayback}
        playbackNotice={ttsError}
        onDismissNotice={dismissNotice}
      />
    </div>
  );
}
