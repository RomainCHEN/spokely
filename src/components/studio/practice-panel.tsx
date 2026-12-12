"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Loader2,
  Lock,
  Mic,
  Play,
  RotateCcw,
  Square,
  X,
} from "lucide-react";
import audioBufferToWav from "audiobuffer-to-wav";
import { trimSpeechSilence } from "@/lib/audio-trim";
import { useLang } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { buttonClass } from "@/components/ui";
import { passageChunks, pauseGapMs, type PlaybackChunk } from "@/lib/score/playback";
import type { Score } from "@/lib/score/types";
import { analyzePracticeTake, type PracticeReport } from "@/lib/practice/analyze";

/** Decode every clip at one rate so target and take share a time base. */
const PRACTICE_SAMPLE_RATE = 24_000;
/** Keep recording this long after the reference ends so the last word is not clipped. */
const RECORD_TAIL_MS = 250;
/** Slightly behind an offset smaller than this reads as "on time". */
const ON_TIME_SECONDS = 0.08;
const RECORDER_MIME_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"];

type Stage = "loading" | "ready" | "starting" | "recording" | "analyzing" | "result" | "error";
type ReplayMode = "target" | "take" | "mix";
type FailureKind =
  | "noMic"
  | "micDenied"
  | "micFailed"
  | "recorderUnsupported"
  | "ttsFailed"
  | "ttsLimited"
  | "ttsUnverified"
  | "autoplay"
  | "decodeFailed"
  | "playUnavailable";

interface TargetClip {
  samples: Float32Array;
  url: string;
  seconds: number;
}

interface Attempt {
  number: number;
  sync: number;
  seconds: number;
}

interface ActiveRecording {
  recorder: MediaRecorder;
  stream: MediaStream;
  chunks: Blob[];
  early: boolean;
  done: Promise<Blob>;
  resolve: (blob: Blob) => void;
}

class TtsFailure extends Error {
  constructor(readonly kind: "ttsFailed" | "ttsLimited" | "ttsUnverified") {
    super(kind);
  }
}

class MicFailure extends Error {
  constructor(readonly kind: FailureKind) {
    super(kind);
  }
}

let decoder: OfflineAudioContext | null = null;

function decodeContext(): OfflineAudioContext {
  decoder ??= new OfflineAudioContext({
    numberOfChannels: 1,
    length: 1,
    sampleRate: PRACTICE_SAMPLE_RATE,
  });
  return decoder;
}

async function decodeAudio(blob: Blob): Promise<AudioBuffer> {
  return decodeContext().decodeAudioData(await blob.arrayBuffer());
}

function mono(buffer: AudioBuffer): Float32Array<ArrayBuffer> {
  const out = new Float32Array(buffer.length);
  const channels = buffer.numberOfChannels;
  for (let channel = 0; channel < channels; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < out.length; i += 1) out[i] += data[i];
  }
  if (channels > 1) {
    for (let i = 0; i < out.length; i += 1) out[i] /= channels;
  }
  return out;
}

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    values[key] === undefined ? match : String(values[key]),
  );
}

function recorderOptions(): MediaRecorderOptions | undefined {
  if (typeof MediaRecorder.isTypeSupported !== "function") return undefined;
  const mimeType = RECORDER_MIME_TYPES.find((candidate) => MediaRecorder.isTypeSupported(candidate));
  return mimeType ? { mimeType } : undefined;
}

async function fetchChunkBlob(chunk: PlaybackChunk, preset: string, signal: AbortSignal): Promise<Blob> {
  const response = await fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: chunk.text, hints: chunk.hints ?? [], preset, prosody: chunk.prosody }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(60_000)]),
  });
  if (!response.ok) {
    if (response.status === 429) throw new TtsFailure("ttsLimited");
    const failure = (await response.json().catch(() => null)) as { reason?: unknown } | null;
    if (failure?.reason === "verification") throw new TtsFailure("ttsUnverified");
    throw new TtsFailure("ttsFailed");
  }
  const blob = await response.blob();
  if (!blob.size || !blob.type.startsWith("audio/")) throw new TtsFailure("ttsFailed");
  // Trim the same way playback does, so the target is the clip the studio would play.
  const trimmed = await trimSpeechSilence(blob).catch(() => null);
  return trimmed?.blob ?? blob;
}

/** Fetch every chunk of one paragraph and join them with the score's own pauses. */
async function loadTarget(
  chunks: PlaybackChunk[],
  preset: string,
  signal: AbortSignal,
): Promise<TargetClip> {
  const pieces: Array<{ samples: Float32Array; gapSamples: number }> = [];
  for (const chunk of chunks) {
    const blob = await fetchChunkBlob(chunk, preset, signal);
    const samples = mono(await decodeAudio(blob));
    pieces.push({ samples, gapSamples: Math.round((pauseGapMs(chunk.pause) / 1000) * PRACTICE_SAMPLE_RATE) });
  }
  if (!pieces.length) throw new Error("empty target");
  const total = pieces.reduce(
    (sum, piece, index) => sum + piece.samples.length + (index < pieces.length - 1 ? piece.gapSamples : 0),
    0,
  );
  if (!total) throw new Error("empty target");
  const samples = new Float32Array(total);
  let at = 0;
  pieces.forEach((piece, index) => {
    samples.set(piece.samples, at);
    at += piece.samples.length;
    if (index < pieces.length - 1) at += piece.gapSamples;
  });
  const buffer = new AudioBuffer({ numberOfChannels: 1, length: total, sampleRate: PRACTICE_SAMPLE_RATE });
  buffer.copyToChannel(samples, 0);
  const wav = audioBufferToWav(buffer);
  return {
    samples,
    url: URL.createObjectURL(new Blob([wav], { type: "audio/wav" })),
    seconds: total / PRACTICE_SAMPLE_RATE,
  };
}

interface PracticePanelProps {
  score: Score;
  preset: string;
  initialParagraph?: number | null;
  onClose: () => void;
}

export function PracticePanel({ score, preset, initialParagraph, onClose }: PracticePanelProps) {
  const { t } = useLang();
  const p = t.practice;
  const firstParagraph = Math.min(
    Math.max(0, initialParagraph ?? 0),
    Math.max(0, score.paragraphs.length - 1),
  );
  const [paragraphIndex, setParagraphIndex] = useState(firstParagraph);
  const [stage, setStage] = useState<Stage>("loading");
  const [failure, setFailure] = useState<FailureKind | null>(null);
  const [notice, setNotice] = useState<FailureKind | null>(null);
  const [targetUrl, setTargetUrl] = useState<string | null>(null);
  const [targetSeconds, setTargetSeconds] = useState(0);
  const [report, setReport] = useState<PracticeReport | null>(null);
  const [takeUrl, setTakeUrl] = useState<string | null>(null);
  const [stoppedEarly, setStoppedEarly] = useState(false);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [replayMode, setReplayMode] = useState<ReplayMode | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const targetRef = useRef<TargetClip | null>(null);
  const takeUrlRef = useRef<string | null>(null);
  const targetAudioRef = useRef<HTMLAudioElement>(null);
  const takeAudioRef = useRef<HTMLAudioElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const activeRef = useRef<ActiveRecording | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const tailTimerRef = useRef<number | null>(null);
  const replayTimerRef = useRef<number | null>(null);
  const endedListenerRef = useRef<(() => void) | null>(null);
  const cancelledRef = useRef(false);

  const paragraph = score.paragraphs[paragraphIndex];
  const chunks = useMemo(
    () => (paragraph ? passageChunks(paragraph.groups, paragraph.index) : []),
    [paragraph],
  );

  const clearTail = () => {
    if (tailTimerRef.current !== null) {
      window.clearTimeout(tailTimerRef.current);
      tailTimerRef.current = null;
    }
  };

  const detachEnded = () => {
    const audio = targetAudioRef.current;
    if (audio && endedListenerRef.current) audio.removeEventListener("ended", endedListenerRef.current);
    endedListenerRef.current = null;
  };

  const clearReplayTimer = () => {
    if (replayTimerRef.current !== null) {
      window.clearTimeout(replayTimerRef.current);
      replayTimerRef.current = null;
    }
  };

  const releaseStream = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  const stopPlayback = () => {
    clearReplayTimer();
    const target = targetAudioRef.current;
    const take = takeAudioRef.current;
    if (target) {
      target.pause();
      target.currentTime = 0;
    }
    if (take) {
      take.pause();
      take.currentTime = 0;
    }
    setReplayMode(null);
  };

  const stopRecording = (early: boolean) => {
    const active = activeRef.current;
    if (!active) return;
    active.early = active.early || early;
    detachEnded();
    clearTail();
    targetAudioRef.current?.pause();
    if (active.recorder.state !== "inactive") {
      try {
        active.recorder.stop();
      } catch {
        // Already stopped by the browser.
      }
    }
  };

  const analyzeTake = async (blob: Blob, early: boolean) => {
    const target = targetRef.current;
    if (!target || cancelledRef.current) return;
    setStage("analyzing");
    try {
      const samples = mono(await decodeAudio(blob));
      if (cancelledRef.current) return;
      if (!samples.length) throw new Error("empty take");
      const takeBuffer = new AudioBuffer({
        numberOfChannels: 1,
        length: samples.length,
        sampleRate: PRACTICE_SAMPLE_RATE,
      });
      takeBuffer.copyToChannel(samples, 0);
      const url = URL.createObjectURL(new Blob([audioBufferToWav(takeBuffer)], { type: "audio/wav" }));
      if (takeUrlRef.current) URL.revokeObjectURL(takeUrlRef.current);
      takeUrlRef.current = url;
      setTakeUrl(url);
      const next = analyzePracticeTake(target.samples, samples, PRACTICE_SAMPLE_RATE);
      setReport(next);
      setStoppedEarly(early || next.takeSeconds + 0.2 < next.targetSeconds);
      setAttempts((previous) => [
        ...previous,
        { number: previous.length + 1, sync: next.sync, seconds: next.takeSeconds },
      ]);
      setStage("result");
    } catch {
      if (cancelledRef.current) return;
      setFailure("decodeFailed");
      setStage("error");
    }
  };

  const beginRecording = async () => {
    const target = targetRef.current;
    const audio = targetAudioRef.current;
    if (!target || !audio || stage === "starting" || stage === "recording") return;
    stopPlayback();
    setFailure(null);
    setNotice(null);
    setStoppedEarly(false);
    setStage("starting");

    // Unlock the media element inside the click. Asking for the microphone can
    // consume the user gesture on some browsers, and this keeps the target
    // playable once the stream is live.
    audio.currentTime = 0;
    try {
      await audio.play();
    } catch {
      // Reported below if the real playback is still blocked.
    }
    audio.pause();
    audio.currentTime = 0;
    if (cancelledRef.current) return;

    let stream: MediaStream;
    try {
      if (typeof MediaRecorder === "undefined") throw new MicFailure("recorderUnsupported");
      if (!navigator.mediaDevices?.getUserMedia) throw new MicFailure("noMic");
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch (caught) {
      if (cancelledRef.current) return;
      const kind =
        caught instanceof MicFailure
          ? caught.kind
          : caught instanceof DOMException &&
              (caught.name === "NotAllowedError" || caught.name === "SecurityError")
            ? "micDenied"
            : caught instanceof DOMException &&
                (caught.name === "NotFoundError" || caught.name === "DevicesNotFoundError")
              ? "noMic"
              : "micFailed";
      setFailure(kind);
      setStage("error");
      return;
    }
    if (cancelledRef.current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    streamRef.current = stream;

    let recorder: MediaRecorder;
    try {
      const options = recorderOptions();
      recorder = options ? new MediaRecorder(stream, options) : new MediaRecorder(stream);
    } catch {
      releaseStream();
      setFailure("recorderUnsupported");
      setStage("error");
      return;
    }

    let resolveDone: (blob: Blob) => void = () => {};
    const done = new Promise<Blob>((resolve) => {
      resolveDone = resolve;
    });
    const active: ActiveRecording = {
      recorder,
      stream,
      chunks: [],
      early: false,
      done,
      resolve: resolveDone,
    };
    activeRef.current = active;

    recorder.ondataavailable = (event) => {
      if (event.data.size) active.chunks.push(event.data);
    };
    recorder.onerror = () => {
      // A recorder error never fires `stop` on its own; stop it so `done`
      // resolves and the panel can offer a retry.
      if (recorder.state !== "inactive") {
        try {
          recorder.stop();
        } catch {
          // Ignore.
        }
      }
    };
    recorder.onstop = () => {
      detachEnded();
      clearTail();
      active.stream.getTracks().forEach((track) => track.stop());
      if (streamRef.current === active.stream) streamRef.current = null;
      if (activeRef.current === active) activeRef.current = null;
      active.resolve(new Blob(active.chunks, { type: recorder.mimeType || "audio/webm" }));
    };

    const onTargetEnded = () => {
      if (activeRef.current !== active) return;
      clearTail();
      // Stop a beat after the reference so the final word is not clipped.
      tailTimerRef.current = window.setTimeout(() => {
        tailTimerRef.current = null;
        if (activeRef.current !== active) return;
        if (active.recorder.state !== "inactive") active.recorder.stop();
      }, RECORD_TAIL_MS);
    };
    endedListenerRef.current = onTargetEnded;
    audio.addEventListener("ended", onTargetEnded);

    try {
      recorder.start(100);
      audio.currentTime = 0;
      await audio.play();
    } catch {
      detachEnded();
      clearTail();
      audio.pause();
      if (recorder.state !== "inactive") {
        try {
          recorder.stop();
        } catch {
          // Ignore.
        }
      } else {
        active.stream.getTracks().forEach((track) => track.stop());
        if (streamRef.current === active.stream) streamRef.current = null;
        if (activeRef.current === active) activeRef.current = null;
      }
      setFailure("autoplay");
      setStage("error");
      return;
    }

    setStage("recording");
    const blob = await done;
    if (cancelledRef.current) return;
    await analyzeTake(blob, active.early);
  };

  // Load the target for the current paragraph, aborting an in-flight clip fetch
  // when the paragraph or preset changes and on unmount.
  useEffect(() => {
    // React Strict Mode mounts, cleans up, then mounts effects again in
    // development. Reset the unmount flag here so the second mount is live.
    cancelledRef.current = false;
    const controller = new AbortController();
    let createdUrl: string | null = null;
    setStage("loading");
    setFailure(null);
    setNotice(null);
    setReport(null);
    setStoppedEarly(false);
    setAttempts([]);
    setReplayMode(null);
    if (takeUrlRef.current) {
      URL.revokeObjectURL(takeUrlRef.current);
      takeUrlRef.current = null;
    }
    setTakeUrl(null);

    void (async () => {
      try {
        const target = await loadTarget(chunks, preset, controller.signal);
        createdUrl = target.url;
        if (controller.signal.aborted || cancelledRef.current) {
          URL.revokeObjectURL(target.url);
          return;
        }
        if (targetRef.current) URL.revokeObjectURL(targetRef.current.url);
        targetRef.current = target;
        setTargetUrl(target.url);
        setTargetSeconds(target.seconds);
        setStage("ready");
      } catch (caught) {
        if (controller.signal.aborted || cancelledRef.current) return;
        setFailure(caught instanceof TtsFailure ? caught.kind : "ttsFailed");
        setStage("error");
      }
    })();

    return () => {
      controller.abort();
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
        if (targetRef.current?.url === createdUrl) targetRef.current = null;
      }
    };
  }, [chunks, preset, reloadKey]);

  // Release the microphone, recorder and blob URLs when the panel closes.
  useEffect(() => {
    cancelledRef.current = false;
    previousFocus.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      cancelledRef.current = true;
      document.body.style.overflow = previousOverflow;
      previousFocus.current?.focus();
      detachEnded();
      clearTail();
      clearReplayTimer();
      const active = activeRef.current;
      activeRef.current = null;
      if (active) {
        active.stream.getTracks().forEach((track) => track.stop());
        if (active.recorder.state !== "inactive") {
          try {
            active.recorder.stop();
          } catch {
            // Ignore.
          }
        }
      }
      releaseStream();
      targetAudioRef.current?.pause();
      takeAudioRef.current?.pause();
      if (targetRef.current) {
        URL.revokeObjectURL(targetRef.current.url);
        targetRef.current = null;
      }
      if (takeUrlRef.current) {
        URL.revokeObjectURL(takeUrlRef.current);
        takeUrlRef.current = null;
      }
    };
  }, []);

  // Escape closes; Tab stays inside the modal.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const playReplay = (mode: ReplayMode) => {
    if (replayMode === mode) {
      stopPlayback();
      return;
    }
    stopPlayback();
    setNotice(null);
    const target = targetAudioRef.current;
    const take = takeAudioRef.current;
    if ((mode === "target" || mode === "mix") && !target) return;
    if ((mode === "take" || mode === "mix") && !take) return;
    const players: HTMLAudioElement[] = [];
    if (mode === "target" || mode === "mix") players.push(target!);
    if (mode === "take" || mode === "mix") players.push(take!);
    players.forEach((player) => {
      player.currentTime = 0;
    });
    void Promise.all(players.map((player) => player.play()))
      .then(() => {
        if (cancelledRef.current) return;
        setReplayMode(mode);
        const longest =
          mode === "target"
            ? targetSeconds
            : mode === "take"
              ? (report?.takeSeconds ?? 0)
              : Math.max(targetSeconds, report?.takeSeconds ?? 0);
        clearReplayTimer();
        replayTimerRef.current = window.setTimeout(() => {
          replayTimerRef.current = null;
          setReplayMode(null);
        }, longest * 1000 + 400);
      })
      .catch(() => {
        stopPlayback();
        setNotice("playUnavailable");
      });
  };

  const retry = () => {
    setFailure(null);
    setNotice(null);
    if (targetRef.current) {
      setStage("ready");
    } else {
      setReloadKey((value) => value + 1);
    }
  };

  const changeParagraph = (delta: number) => {
    const next = paragraphIndex + delta;
    if (next < 0 || next >= score.paragraphs.length) return;
    stopPlayback();
    stopRecording(false);
    detachEnded();
    clearTail();
    setFailure(null);
    setNotice(null);
    setParagraphIndex(next);
  };

  const failureText = (kind: FailureKind): string => {
    switch (kind) {
      case "noMic":
        return p.noMic;
      case "micDenied":
        return p.micDenied;
      case "micFailed":
        return p.micFailed;
      case "recorderUnsupported":
        return p.recorderUnsupported;
      case "ttsFailed":
        return p.ttsFailed;
      case "ttsLimited":
        return p.ttsLimited;
      case "ttsUnverified":
        return p.ttsUnverified;
      case "autoplay":
        return p.autoplay;
      case "decodeFailed":
        return p.decodeFailed;
      case "playUnavailable":
        return p.playUnavailable;
    }
  };

  const statusText =
    stage === "loading"
      ? p.loading
      : stage === "starting"
        ? p.starting
        : stage === "recording"
          ? p.recording
          : stage === "analyzing"
            ? p.analyzing
            : stage === "result"
              ? p.resultTitle
              : "";

  const syncPercent = report ? Math.round(report.sync * 100) : 0;
  const lagText = report
    ? Math.abs(report.lagSeconds) < ON_TIME_SECONDS
      ? p.lagOnTime
      : report.lagSeconds > 0
        ? fill(p.lagLate, { seconds: report.lagSeconds.toFixed(2) })
        : fill(p.lagEarly, { seconds: Math.abs(report.lagSeconds).toFixed(2) })
    : "";
  const pauseSummary =
    report && report.targetPauses.length
      ? fill(p.pausesValue, {
          matched: report.matchedPauses,
          total: report.targetPauses.length,
        })
      : p.pauseNone;

  const atStart = paragraphIndex <= 0;
  const atEnd = paragraphIndex >= score.paragraphs.length - 1;

  return (
    <div
      className="no-print fixed inset-0 z-50 overflow-y-auto bg-ink/45 px-3 py-4 backdrop-blur-sm sm:px-6 sm:py-8"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="practice-title"
        className="mx-auto w-full max-w-2xl rounded-2xl border border-rule bg-paper-raise shadow-lift"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-rule px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent-ink">RSI</p>
            <h2 id="practice-title" className="mt-0.5 font-serif text-2xl leading-tight tracking-[-0.02em]">
              {p.title}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={p.close}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-rule text-muted transition hover:border-ink hover:text-ink"
          >
            <X size={16} />
          </button>
        </div>

        <div className="px-4 py-4 sm:px-6 sm:py-5">
          <p role="status" aria-live="polite" className="sr-only">
            {statusText}
          </p>

          <p className="text-[13px] leading-relaxed text-ink-soft">{p.subtitle}</p>

          <div className="mt-3 flex items-start gap-2 rounded-xl border border-rule/70 bg-paper px-3 py-2 text-[11px] leading-relaxed text-muted">
            <Headphones size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            <p>{p.headphones}</p>
          </div>
          <div className="mt-2 flex items-start gap-2 rounded-xl border border-rule/70 bg-paper px-3 py-2 text-[11px] leading-relaxed text-muted">
            <Lock size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            <p>{p.localOnly}</p>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-rule bg-paper px-2 py-2">
            <button
              type="button"
              onClick={() => changeParagraph(-1)}
              disabled={atStart || stage === "recording" || stage === "starting" || stage === "analyzing"}
              aria-label={p.previous}
              className="flex h-9 w-9 items-center justify-center rounded-full text-muted transition hover:bg-paper-deep hover:text-ink disabled:opacity-35"
            >
              <ChevronLeft size={16} />
            </button>
            <div className="min-w-0 text-center">
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">{p.paragraph}</p>
              <p className="mt-0.5 truncate text-[12px] text-ink-soft">
                {fill(p.paragraphOf, { current: paragraphIndex + 1, total: score.paragraphs.length })}
              </p>
            </div>
            <button
              type="button"
              onClick={() => changeParagraph(1)}
              disabled={atEnd || stage === "recording" || stage === "starting" || stage === "analyzing"}
              aria-label={p.next}
              className="flex h-9 w-9 items-center justify-center rounded-full text-muted transition hover:bg-paper-deep hover:text-ink disabled:opacity-35"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {paragraph ? (
            <p className="mt-3 max-h-28 overflow-y-auto rounded-xl border border-rule/70 bg-paper px-3 py-2 font-serif text-[15px] leading-relaxed text-ink-soft">
              {paragraph.text}
            </p>
          ) : null}

          {stage === "loading" || stage === "starting" || stage === "analyzing" ? (
            <div className="mt-5 flex items-center gap-2 text-[13px] text-muted">
              <Loader2 size={15} className="animate-spin" aria-hidden="true" />
              {stage === "loading" ? p.loading : stage === "starting" ? p.starting : p.analyzing}
            </div>
          ) : null}

          {stage === "ready" ? (
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => playReplay("target")}
                className={buttonClass("secondary", "md", "gap-2")}
              >
                <Play size={15} /> {p.listen}
              </button>
              <button type="button" onClick={() => void beginRecording()} className={buttonClass("primary", "md", "gap-2")}>
                <Mic size={15} /> {p.start}
              </button>
            </div>
          ) : null}

          {stage === "ready" ? <p className="mt-2 text-[11px] leading-relaxed text-muted">{p.listenHint}</p> : null}

          {stage === "recording" ? (
            <div className="mt-5">
              <div className="flex items-center gap-2 text-[13px] text-accent-ink">
                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-accent" aria-hidden="true" />
                {p.recording}
              </div>
              <button
                type="button"
                onClick={() => stopRecording(true)}
                className={buttonClass("secondary", "md", "mt-3 gap-2")}
              >
                <Square size={14} /> {p.stop}
              </button>
            </div>
          ) : null}

          {stage === "error" && failure ? (
            <div role="alert" className="mt-5 rounded-xl border border-accent/40 bg-accent-soft/40 px-3 py-3">
              <p className="flex items-start gap-2 text-[13px] leading-relaxed text-ink-soft">
                <AlertCircle size={15} className="mt-0.5 shrink-0 text-accent-ink" />
                <span>{failureText(failure)}</span>
              </p>
              <button type="button" onClick={retry} className={buttonClass("secondary", "sm", "mt-3 gap-2")}>
                <RotateCcw size={13} /> {p.again}
              </button>
            </div>
          ) : null}

          {stage === "result" && report ? (
            <div className="mt-5 space-y-3">
              <div className="grid gap-2 sm:grid-cols-3">
                <div className="rounded-xl border border-rule bg-paper px-3 py-3">
                  <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">{p.sync}</p>
                  <p className="mt-1 font-serif text-3xl tabular-nums leading-none">{syncPercent}%</p>
                  <p className="mt-1 text-[10px] leading-relaxed text-muted">{p.syncHint}</p>
                </div>
                <div className="rounded-xl border border-rule bg-paper px-3 py-3">
                  <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">{p.lag}</p>
                  <p className="mt-1 text-[13px] leading-snug text-ink-soft">{lagText}</p>
                </div>
                <div className="rounded-xl border border-rule bg-paper px-3 py-3">
                  <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">{p.pauses}</p>
                  <p className="mt-1 text-[13px] leading-snug text-ink-soft">{pauseSummary}</p>
                  {report.extraPauses > 0 ? (
                    <p className="mt-1 text-[11px] text-muted">
                      {fill(p.extras, { count: report.extraPauses })}
                    </p>
                  ) : null}
                  <p className="mt-1 text-[10px] leading-relaxed text-muted">{p.pauseHint}</p>
                </div>
              </div>

              {stoppedEarly ? (
                <p className="rounded-lg border border-rule bg-paper px-3 py-2 text-[11px] text-muted">{p.earlyStop}</p>
              ) : null}

              {notice ? (
                <p role="status" className="rounded-lg border border-accent/40 bg-accent-soft/40 px-3 py-2 text-[11px] text-ink-soft">
                  {failureText(notice)}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">{p.replay}</span>
                {(
                  [
                    ["target", p.replayTarget],
                    ["take", p.replayTake],
                    ["mix", p.replayMix],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => playReplay(mode)}
                    aria-pressed={replayMode === mode}
                    className={cn(
                      "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] transition",
                      replayMode === mode
                        ? "border-ink bg-ink text-paper"
                        : "border-rule bg-paper text-ink-soft hover:border-ink hover:text-ink",
                    )}
                  >
                    {replayMode === mode ? <Square size={11} /> : <Play size={11} />}
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-rule/70 pt-3">
                <button type="button" onClick={() => void beginRecording()} className={buttonClass("primary", "md", "gap-2")}>
                  <RotateCcw size={15} /> {p.again}
                </button>
                <button type="button" onClick={() => changeParagraph(1)} disabled={atEnd} className={buttonClass("secondary", "md", "gap-1.5")}>
                  {p.next} <ChevronRight size={14} />
                </button>
              </div>

              {attempts.length ? (
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">{p.attempts}</p>
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {attempts.map((attempt) => (
                      <li
                        key={attempt.number}
                        className="rounded-full border border-rule bg-paper px-2.5 py-1 text-[11px] text-ink-soft"
                      >
                        {fill(p.attempt, { n: attempt.number })}
                        <span className="ml-1.5 font-mono text-[10px] text-muted">
                          {fill(p.attemptSync, { percent: Math.round(attempt.sync * 100) })}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="mt-5 border-t border-rule/70 pt-3">
            <p className="text-[11px] leading-relaxed text-muted">{p.rsi}</p>
            <details className="mt-2">
              <summary className="cursor-pointer text-[11px] font-medium text-muted transition hover:text-ink">
                {p.researchTitle}
              </summary>
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted">{p.research}</p>
            </details>
            <p className="mt-2 flex items-center gap-1.5 text-[10px] text-muted">
              <Mic size={11} aria-hidden="true" /> {p.micHint}
            </p>
          </div>
        </div>

        <audio ref={targetAudioRef} src={targetUrl ?? undefined} preload="auto" className="hidden" />
        <audio ref={takeAudioRef} src={takeUrl ?? undefined} preload="auto" className="hidden" />
      </div>
    </div>
  );
}
