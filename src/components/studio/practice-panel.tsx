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
import { groupText, passageChunks, pauseGapMs, type PlaybackChunk } from "@/lib/score/playback";
import { estimateLineStarts, lineIndexAt } from "@/lib/score/line-timing";
import type { Score } from "@/lib/score/types";
import {
  analyzePracticeTake,
  mixToMono,
  type PracticeTakeAnalysis,
} from "@/lib/practice/analyze";
import { PracticeTimeline } from "@/components/studio/practice-timeline";

/** Decode every clip at one rate so target and take share a time base. */
const PRACTICE_SAMPLE_RATE = 24_000;
/** Keep recording this long after the reference ends so the last word is not clipped. */
const RECORD_TAIL_MS = 250;
/** An offset smaller than this reads as "on time". */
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

function audioBufferSamples(buffer: AudioBuffer): Float32Array {
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index));
  return mixToMono(channels);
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
    const samples = audioBufferSamples(await decodeAudio(blob));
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
  const [targetSamples, setTargetSamples] = useState<Float32Array | null>(null);
  const [targetDuration, setTargetDuration] = useState(0);
  const [analysis, setAnalysis] = useState<PracticeTakeAnalysis | null>(null);
  const [takeSamples, setTakeSamples] = useState<Float32Array | null>(null);
  const [takeUrl, setTakeUrl] = useState<string | null>(null);
  const [stoppedEarly, setStoppedEarly] = useState(false);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [replayMode, setReplayMode] = useState<ReplayMode | null>(null);
  const [listening, setListening] = useState(false);
  const [activeLine, setActiveLine] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [shown, setShown] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const targetRef = useRef<TargetClip | null>(null);
  const takeUrlRef = useRef<string | null>(null);
  const targetAudioRef = useRef<HTMLAudioElement>(null);
  const takeAudioRef = useRef<HTMLAudioElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const stopRef = useRef<HTMLButtonElement>(null);
  const mixedRef = useRef<HTMLButtonElement>(null);
  const retryRef = useRef<HTMLButtonElement>(null);
  const levelBarRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const activeRef = useRef<ActiveRecording | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const levelContextRef = useRef<AudioContext | null>(null);
  const levelSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const levelFrameRef = useRef<number | null>(null);
  const tailTimerRef = useRef<number | null>(null);
  const replayTimerRef = useRef<number | null>(null);
  const endedListenerRef = useRef<(() => void) | null>(null);
  const cancelledRef = useRef(false);
  const spaceActionRef = useRef<() => void>(() => {});

  const paragraph = score.paragraphs[paragraphIndex];
  const chunks = useMemo(
    () => (paragraph ? passageChunks(paragraph.groups, paragraph.index) : []),
    [paragraph],
  );
  const lines = useMemo(() => (paragraph ? paragraph.groups.map(groupText) : []), [paragraph]);
  const lineStarts = useMemo(
    () => (paragraph && targetDuration > 0 ? estimateLineStarts(paragraph.groups, [], targetDuration) : []),
    [paragraph, targetDuration],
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

  const stopLevelMeter = () => {
    if (levelFrameRef.current !== null) {
      cancelAnimationFrame(levelFrameRef.current);
      levelFrameRef.current = null;
    }
    try {
      levelSourceRef.current?.disconnect();
    } catch {
      // Already disconnected.
    }
    levelSourceRef.current = null;
    void levelContextRef.current?.close().catch(() => {});
    levelContextRef.current = null;
    if (levelBarRef.current) levelBarRef.current.style.transform = "scaleX(0)";
  };

  const startLevelMeter = (stream: MediaStream) => {
    stopLevelMeter();
    try {
      const context = new AudioContext();
      const source = context.createMediaStreamSource(stream);
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      const data = new Float32Array(analyser.fftSize);
      levelContextRef.current = context;
      levelSourceRef.current = source;
      void context.resume().catch(() => {});
      const tick = () => {
        analyser.getFloatTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) sum += data[i] * data[i];
        const level = Math.max(0, Math.min(1, Math.sqrt(sum / data.length) * 5));
        if (levelBarRef.current) levelBarRef.current.style.transform = `scaleX(${level.toFixed(3)})`;
        levelFrameRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // The level meter is optional; recording works without it.
    }
  };

  const releaseStream = () => {
    stopLevelMeter();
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
    setListening(false);
    setActiveLine(null);
    setProgress(0);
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
      const samples = audioBufferSamples(await decodeAudio(blob));
      if (cancelledRef.current) return;
      if (!samples.length) throw new Error("empty take");
      const takeBuffer = new AudioBuffer({
        numberOfChannels: 1,
        length: samples.length,
        sampleRate: PRACTICE_SAMPLE_RATE,
      });
      takeBuffer.copyToChannel(new Float32Array(samples), 0);
      const url = URL.createObjectURL(new Blob([audioBufferToWav(takeBuffer)], { type: "audio/wav" }));
      if (takeUrlRef.current) URL.revokeObjectURL(takeUrlRef.current);
      takeUrlRef.current = url;
      setTakeUrl(url);
      setTakeSamples(samples);
      const next = analyzePracticeTake(target.samples, samples, PRACTICE_SAMPLE_RATE);
      setAnalysis(next);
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
      stopLevelMeter();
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
      startLevelMeter(stream);
      recorder.start(100);
      audio.currentTime = 0;
      await audio.play();
    } catch {
      detachEnded();
      clearTail();
      stopLevelMeter();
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

  const playReplay = (mode: ReplayMode) => {
    if (replayMode === mode) {
      stopPlayback();
      if (stage === "ready") startRef.current?.focus();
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
    if (mode === "target" && stage === "ready") {
      setListening(true);
      setActiveLine(0);
    }
    // Mark the mode immediately so the control responds without waiting for
    // the media element to finish loading; a blocked play rolls it back.
    setReplayMode(mode);
    const takeFull = takeSamples ? takeSamples.length / PRACTICE_SAMPLE_RATE : 0;
    const longest =
      mode === "target" ? targetDuration : mode === "take" ? takeFull : Math.max(targetDuration, takeFull);
    clearReplayTimer();
    replayTimerRef.current = window.setTimeout(() => {
      replayTimerRef.current = null;
      setReplayMode(null);
      if (stage === "ready") {
        setListening(false);
        setActiveLine(null);
        setProgress(0);
      }
    }, longest * 1000 + 400);
    players.forEach((player) => {
      try {
        player.currentTime = 0;
      } catch {
        // A media element without metadata cannot seek yet; play() still starts it.
      }
    });
    void Promise.all(players.map((player) => player.play())).catch(() => {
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
    setAnalysis(null);
    setTakeSamples(null);
    setStoppedEarly(false);
    setAttempts([]);
    setReplayMode(null);
    setListening(false);
    setActiveLine(null);
    setProgress(0);
    if (takeUrlRef.current) {
      URL.revokeObjectURL(takeUrlRef.current);
      takeUrlRef.current = null;
    }
    setTakeUrl(null);
    setTargetSamples(null);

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
        setTargetSamples(target.samples);
        setTargetDuration(target.seconds);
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
    const frame = requestAnimationFrame(() => setShown(true));
    return () => {
      cancelAnimationFrame(frame);
      cancelledRef.current = true;
      document.body.style.overflow = previousOverflow;
      previousFocus.current?.focus();
      detachEnded();
      clearTail();
      clearReplayTimer();
      stopLevelMeter();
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

  // Move focus to the next primary action as the flow advances, so Space and
  // Enter work without hunting for the control.
  useEffect(() => {
    if (stage === "ready") startRef.current?.focus();
    else if (stage === "recording") stopRef.current?.focus();
    else if (stage === "result") mixedRef.current?.focus();
    else if (stage === "error") retryRef.current?.focus();
  }, [stage]);

  spaceActionRef.current = () => {
    if (stage === "ready") void beginRecording();
    else if (stage === "recording") stopRecording(true);
    else if (stage === "result") playReplay("mix");
    else if (stage === "error") retry();
  };

  // Escape closes; Tab stays inside the modal; Space is the primary action
  // unless a real control has focus, in which case the browser handles it.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === "Tab" && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((element) => element.offsetParent !== null);
        if (focusable.length) {
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
        return;
      }
      if (event.code !== "Space" && event.key !== " ") return;
      const element = event.target as HTMLElement | null;
      if (element?.closest("button, a, summary, input, textarea, select, [contenteditable]")) return;
      event.preventDefault();
      spaceActionRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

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

  const syncPercent = analysis ? Math.round(analysis.sync * 100) : 0;
  const lowConfidence = analysis?.leakSuspected === true;
  const showParagraph =
    stage === "loading" || stage === "ready" || stage === "starting" || stage === "analyzing";
  const matchedPauses = analysis ? analysis.pauseOffsets.filter((offset) => offset !== null).length : 0;
  const lagText = analysis
    ? Math.abs(analysis.lagSeconds) < ON_TIME_SECONDS
      ? p.lagOnTime
      : analysis.lagSeconds > 0
        ? fill(p.lagLate, { seconds: analysis.lagSeconds.toFixed(2) })
        : fill(p.lagEarly, { seconds: Math.abs(analysis.lagSeconds).toFixed(2) })
    : "";
  const pauseSummary = analysis
    ? analysis.targetPauses.length
      ? fill(p.pausesValue, { matched: matchedPauses, total: analysis.targetPauses.length })
      : p.pauseNone
    : "";
  const atStart = paragraphIndex <= 0;
  const atEnd = paragraphIndex >= score.paragraphs.length - 1;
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
              ? `${p.sync}: ${syncPercent}%`
              : "";

  return (
    <div
      className={cn(
        "no-print fixed inset-0 z-50 overflow-y-auto bg-ink/50 px-0 py-0 backdrop-blur-sm sm:px-6 sm:py-8",
        "motion-safe:transition-opacity motion-safe:duration-300",
        shown ? "opacity-100" : "opacity-0",
      )}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="practice-title"
        className={cn(
          "mx-auto flex min-h-dvh w-full max-w-4xl flex-col border border-rule bg-paper-raise shadow-lift sm:min-h-0 sm:rounded-3xl",
          "motion-safe:transition-transform motion-safe:duration-300",
          shown ? "translate-y-0" : "translate-y-1",
        )}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-rule px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent-ink">RSI</p>
            <h2 id="practice-title" className="mt-0.5 font-serif text-2xl leading-tight tracking-[-0.02em]">
              {p.title}
            </h2>
            <p className="mt-1 hidden font-mono text-[9px] uppercase tracking-[0.12em] text-muted sm:block">
              {p.keyboard}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={p.close}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-rule text-muted transition hover:border-ink hover:text-ink"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 px-4 py-4 sm:px-6 sm:py-5">
          <p role="status" aria-live="polite" className="sr-only">
            {statusText}
          </p>

          {stage === "recording" ? (
            <div className="flex flex-col items-center gap-5 py-8 text-center">
              <div className="flex h-32 w-32 items-center justify-center rounded-full border border-accent/30 bg-accent-soft/50 motion-safe:animate-pulse">
                <Mic size={34} className="text-accent-ink" aria-hidden="true" />
              </div>
              <div>
                <p className="font-serif text-3xl leading-tight tracking-[-0.02em]">{p.recordingShort}</p>
                <p className="mt-1 text-[12px] text-muted">{p.recordingHint}</p>
              </div>
              <div className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-rule" aria-hidden="true">
                <div
                  ref={levelBarRef}
                  className="h-full origin-left rounded-full bg-accent"
                  style={{ transform: "scaleX(0)" }}
                />
              </div>
              <button
                ref={stopRef}
                type="button"
                onClick={() => stopRecording(true)}
                className={buttonClass("primary", "lg", "h-14 w-full max-w-xs gap-2 rounded-full")}
              >
                <Square size={16} /> {p.stop}
              </button>
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">{p.keyboard}</p>
            </div>
          ) : (
            <>
              {showParagraph ? <p className="text-[13px] leading-relaxed text-ink-soft">{p.subtitle}</p> : null}

              {showParagraph ? (
              <div className="mt-3 flex flex-wrap gap-2 text-[11px] leading-relaxed text-muted">
                <span className="inline-flex items-start gap-1.5 rounded-full border border-rule bg-paper px-3 py-1">
                  <Headphones size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
                  {p.headphones}
                </span>
                <span className="inline-flex items-start gap-1.5 rounded-full border border-rule bg-paper px-3 py-1">
                  <Lock size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
                  {p.localOnly}
                </span>
              </div>
              ) : null}

              <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl border border-rule bg-paper px-2 py-2">
                <button
                  type="button"
                  onClick={() => changeParagraph(-1)}
                  disabled={atStart || stage === "starting" || stage === "analyzing"}
                  aria-label={p.previous}
                  className="flex h-11 w-11 items-center justify-center rounded-full text-muted transition hover:bg-paper-deep hover:text-ink disabled:opacity-35"
                >
                  <ChevronLeft size={17} />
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
                  disabled={atEnd || stage === "starting" || stage === "analyzing"}
                  aria-label={p.next}
                  className="flex h-11 w-11 items-center justify-center rounded-full text-muted transition hover:bg-paper-deep hover:text-ink disabled:opacity-35"
                >
                  <ChevronRight size={17} />
                </button>
              </div>

              {paragraph && showParagraph ? (
                <div className="mt-4 space-y-1.5" aria-live="polite">
                  {lines.map((line, index) => (
                    <p
                      key={index}
                      data-practice-line={index}
                      data-active={listening && index === activeLine ? "true" : undefined}
                      className={cn(
                        "font-serif text-[clamp(1.3rem,2.4vw,1.85rem)] leading-snug tracking-[-0.01em] transition-colors duration-200",
                        listening && index === activeLine
                          ? "text-ink"
                          : listening
                            ? "text-muted"
                            : "text-ink-soft",
                      )}
                    >
                      {line}
                    </p>
                  ))}
                </div>
              ) : null}

              {listening ? (
                <div className="mt-3 h-0.5 w-full overflow-hidden rounded-full bg-rule" role="presentation">
                  <div
                    className="h-full rounded-full bg-accent transition-[width] duration-150"
                    style={{ width: `${Math.round(progress * 100)}%` }}
                  />
                </div>
              ) : null}

              {stage === "loading" || stage === "starting" || stage === "analyzing" ? (
                <div className="mt-5 flex items-center gap-2 text-[13px] text-muted">
                  <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                  {stage === "loading" ? p.loading : stage === "starting" ? p.starting : p.analyzing}
                </div>
              ) : null}

              {stage === "ready" ? (
                <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={() => playReplay("target")}
                    aria-pressed={replayMode === "target"}
                    className={buttonClass("secondary", "md", "h-12 gap-2")}
                  >
                    {replayMode === "target" ? <Square size={15} /> : <Play size={15} />}
                    {replayMode === "target" ? p.stopReplay : p.listen}
                  </button>
                  <button
                    ref={startRef}
                    type="button"
                    onClick={() => void beginRecording()}
                    className={buttonClass("primary", "lg", "h-12 gap-2 px-6")}
                  >
                    <Mic size={16} /> {p.start}
                  </button>
                </div>
              ) : null}

              {stage === "ready" ? <p className="mt-2 text-[11px] leading-relaxed text-muted">{p.listenHint}</p> : null}

              {stage === "error" && failure ? (
                <div role="alert" className="mt-5 rounded-2xl border border-accent/40 bg-accent-soft/40 px-4 py-3">
                  <p className="flex items-start gap-2 text-[13px] leading-relaxed text-ink-soft">
                    <AlertCircle size={15} className="mt-0.5 shrink-0 text-accent-ink" />
                    <span>{failureText(failure)}</span>
                  </p>
                  <button
                    ref={retryRef}
                    type="button"
                    onClick={retry}
                    className={buttonClass("secondary", "sm", "mt-3 h-11 gap-2")}
                  >
                    <RotateCcw size={13} /> {p.retry}
                  </button>
                </div>
              ) : null}

              {stage === "result" && analysis && targetSamples && takeSamples ? (
                <div className="mt-4 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-[1.1fr_0.9fr] sm:items-end" aria-live="polite">
                    <div>
                      <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">{p.resultTitle}</p>
                      <div className="mt-1 flex flex-wrap items-end gap-2">
                        <p
                          className={cn(
                            "font-serif text-[clamp(3.6rem,9vw,5.6rem)] leading-[0.85] tracking-[-0.045em]",
                            lowConfidence ? "text-muted" : "text-ink",
                          )}
                        >
                          {syncPercent}%
                        </p>
                        {lowConfidence ? (
                          <span className="mb-2 rounded-full border border-rule bg-paper px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
                            {p.syncConfidenceLow}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-2 text-[12px] font-medium text-ink-soft">{p.sync}</p>
                      <p className="mt-0.5 text-[11px] text-muted">{p.comparison}</p>
                    </div>
                    <dl className="grid grid-cols-3 gap-2">
                      <div className="rounded-xl border border-rule bg-paper px-2 py-2">
                        <dt className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">{p.offset}</dt>
                        <dd className="mt-1 text-[11px] leading-snug text-ink-soft">{lagText}</dd>
                      </div>
                      <div className="rounded-xl border border-rule bg-paper px-2 py-2">
                        <dt className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">{p.duration}</dt>
                        <dd className="mt-1 font-mono text-[11px] tabular-nums text-ink-soft">
                          {fill(p.seconds, { value: analysis.targetSeconds.toFixed(1) })}
                        </dd>
                      </div>
                      <div className="rounded-xl border border-rule bg-paper px-2 py-2">
                        <dt className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">{p.pauseMatches}</dt>
                        <dd className="mt-1 text-[11px] leading-snug text-ink-soft">{pauseSummary}</dd>
                      </div>
                    </dl>
                  </div>

                  {lowConfidence ? (
                    <div role="alert" className="rounded-xl border border-ochre/40 bg-[#f7ecd8] px-3 py-2 text-[12px] leading-relaxed text-[#6e4a12]">
                      <p className="font-medium">{p.leakWarning}</p>
                      <p className="mt-0.5 text-[11px]">{p.leakNote}</p>
                    </div>
                  ) : null}

                  <PracticeTimeline
                    target={targetSamples}
                    take={takeSamples}
                    analysis={analysis}
                    sampleRate={PRACTICE_SAMPLE_RATE}
                  />

                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <button
                      ref={mixedRef}
                      type="button"
                      onClick={() => playReplay("mix")}
                      aria-pressed={replayMode === "mix"}
                      className={buttonClass("primary", "lg", "h-14 w-full gap-2 sm:flex-1")}
                    >
                      {replayMode === "mix" ? <Square size={16} /> : <Play size={16} />}
                      {replayMode === "mix" ? p.stopReplay : p.mixedPlay}
                    </button>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => playReplay("target")}
                        aria-pressed={replayMode === "target"}
                        className={buttonClass("secondary", "md", "h-12 flex-1 gap-2")}
                      >
                        {replayMode === "target" ? <Square size={14} /> : <Play size={14} />}
                        {p.replayTarget}
                      </button>
                      <button
                        type="button"
                        onClick={() => playReplay("take")}
                        aria-pressed={replayMode === "take"}
                        className={buttonClass("secondary", "md", "h-12 flex-1 gap-2")}
                      >
                        {replayMode === "take" ? <Square size={14} /> : <Play size={14} />}
                        {p.replayTake}
                      </button>
                    </div>
                  </div>
                  <p className="text-[10px] leading-relaxed text-muted">{p.replayHint}</p>

                  {notice ? (
                    <p role="status" className="rounded-lg border border-accent/40 bg-accent-soft/40 px-3 py-2 text-[11px] text-ink-soft">
                      {failureText(notice)}
                    </p>
                  ) : null}

                  {stoppedEarly ? (
                    <p className="rounded-lg border border-rule bg-paper px-3 py-2 text-[11px] text-muted">{p.earlyStop}</p>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-2 border-t border-rule/70 pt-3">
                    <button
                      type="button"
                      onClick={() => void beginRecording()}
                      className={buttonClass("secondary", "md", "h-11 gap-2")}
                    >
                      <RotateCcw size={14} /> {p.again}
                    </button>
                    <button
                      type="button"
                      onClick={() => changeParagraph(1)}
                      disabled={atEnd}
                      className={buttonClass("secondary", "md", "h-11 gap-1.5")}
                    >
                      {p.next} <ChevronRight size={14} />
                    </button>
                    <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">{p.keyboard}</span>
                  </div>

                  {attempts.length ? (
                    <div>
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">{p.attempts}</p>
                        <p className="text-[10px] text-muted">{p.attemptTrend}</p>
                      </div>
                      <div className="mt-2 flex flex-wrap items-end gap-2">
                        {attempts.map((attempt) => (
                          <div
                            key={attempt.number}
                            className="flex min-w-[3.75rem] flex-col items-center gap-1 rounded-xl border border-rule bg-paper px-2 py-1.5"
                          >
                            <div className="flex h-8 w-full items-end">
                              <div
                                className="w-full rounded-sm bg-accent/70"
                                style={{ height: `${Math.max(4, Math.round(attempt.sync * 28))}px` }}
                              />
                            </div>
                            <span className="font-mono text-[8px] uppercase tracking-[0.08em] text-muted">
                              {fill(p.attempt, { n: attempt.number })}
                            </span>
                            <span className="font-mono text-[10px] tabular-nums text-ink-soft">
                              {fill(p.attemptSync, { percent: Math.round(attempt.sync * 100) })}
                            </span>
                          </div>
                        ))}
                      </div>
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
            </>
          )}
        </div>

        <audio
          ref={targetAudioRef}
          src={targetUrl ?? undefined}
          preload="auto"
          className="hidden"
          onTimeUpdate={() => {
            const audio = targetAudioRef.current;
            if (!audio || !listening || stage !== "ready") return;
            setProgress(Math.min(1, audio.currentTime / Math.max(0.001, targetDuration)));
            if (lineStarts.length) setActiveLine(lineIndexAt(lineStarts, audio.currentTime));
          }}
          onEnded={() => {
            if (stage !== "ready") return;
            clearReplayTimer();
            setReplayMode(null);
            setListening(false);
            setActiveLine(null);
            setProgress(0);
            startRef.current?.focus();
          }}
        />
        <audio ref={takeAudioRef} src={takeUrl ?? undefined} preload="auto" className="hidden" />
      </div>
    </div>
  );
}
