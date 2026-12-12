"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import {
  FlipHorizontal2,
  Info,
  Loader2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ScanLine,
  SkipBack,
  SkipForward,
  Square,
  X,
} from "lucide-react";
import type { ParagraphScore, Score } from "@/lib/score/types";
import { ScoreView } from "@/components/score/score-view";
import { PRESETS, isPresetId } from "@/lib/score/presets";
import { useLang } from "@/lib/i18n";
import { cn } from "@/lib/cn";

interface TeleprompterProps {
  score: Score | null;
  open: boolean;
  onClose: () => void;
  /** Group id of the reference audio playing in the studio, if any. */
  playingGroup: string | null;
  loadingGroup: string | null;
  paused: boolean;
  /** Paragraph the voice is speaking now, shared with the score view. */
  activeParagraph: number | null;
  /** Score line the voice is speaking now. */
  currentLine: string | null;
  /** Start or toggle the reference audio for one paragraph. */
  onPlayParagraph: (paragraph: ParagraphScore) => void;
  /** Stop the reference audio and clear its state in the studio. */
  onStopPlayback: () => void;
  /** The studio's playback notice (a failed or skipped clip), shown over the stage. */
  playbackNotice: string | null;
  onDismissNotice: () => void;
}

function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function Teleprompter({
  score,
  open,
  onClose,
  playingGroup,
  loadingGroup,
  paused,
  activeParagraph,
  currentLine,
  onPlayParagraph,
  onStopPlayback,
  playbackNotice,
  onDismissNotice,
}: TeleprompterProps) {
  const { t, lang } = useLang();
  const tp = t.teleprompter;
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollAccum = useRef(0);
  const overlayRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const mobileStartRef = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const pxPerSecondRef = useRef(0);
  const hasStartedRef = useRef(false);
  const playingRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [targetSeconds, setTargetSeconds] = useState(() =>
    Math.max(15, Math.round(score?.stats.estimatedSeconds ?? 15)),
  );
  const targetSecondsRef = useRef(targetSeconds);
  targetSecondsRef.current = targetSeconds;
  playingRef.current = playing;
  const estimatedSeconds = score?.stats.estimatedSeconds ?? 0;
  const minSeconds = Math.max(10, Math.round(estimatedSeconds * 0.4));
  const maxSeconds = Math.round(estimatedSeconds * 2.5);
  const [fontScale, setFontScale] = useState(1);
  const [mirror, setMirror] = useState(false);
  const [guides, setGuides] = useState(false);
  const [cues, setCues] = useState(true);
  const [audioIndex, setAudioIndex] = useState(0);
  const paragraphs = score?.paragraphs ?? [];
  const playingParagraphId = playingGroup?.startsWith("para-") ? playingGroup : null;
  const playingParagraphIndex = playingParagraphId
    ? paragraphs.findIndex((paragraph) => `para-${paragraph.index}` === playingParagraphId)
    : -1;
  const audioActive = playingParagraphId !== null;
  const audioBusy = audioActive && loadingGroup === playingParagraphId;
  const selectedIndex =
    playingParagraphIndex >= 0
      ? playingParagraphIndex
      : Math.min(audioIndex, Math.max(0, paragraphs.length - 1));

  useEffect(() => {
    if (playingParagraphIndex >= 0) setAudioIndex(playingParagraphIndex);
  }, [playingParagraphIndex]);

  const computePace = useCallback(() => {
    const element = scrollRef.current;
    if (!element) return;
    // Re-derive from the full current distance against the full target. This is
    // deliberately not a remaining-distance / remaining-time correction: a
    // font-size change mid-read just re-derives the pace for the new height.
    // Clamp so degenerate heights cannot produce absurd scroll rates; if the
    // clamp bites, the target duration is approximated rather than ignored.
    const distance = Math.max(0, element.scrollHeight - element.clientHeight);
    const seconds = Math.max(1, targetSecondsRef.current);
    pxPerSecondRef.current = Math.min(400, Math.max(4, distance / seconds));
  }, []);

  const stepSeconds = useCallback(
    (delta: number) => {
      setTargetSeconds((value) => Math.min(maxSeconds, Math.max(minSeconds, value + delta)));
    },
    [maxSeconds, minSeconds],
  );

  const scrollToParagraph = useCallback((paragraph: ParagraphScore) => {
    const container = scrollRef.current;
    const target = container?.querySelector<HTMLElement>(`#score-paragraph-${paragraph.index}`);
    if (!container || !target) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const top =
      container.scrollTop +
      target.getBoundingClientRect().top -
      container.getBoundingClientRect().top -
      container.clientHeight * 0.3;
    container.scrollTo({ top, behavior: reduceMotion ? "auto" : "smooth" });
  }, []);

  const playParagraphAt = useCallback(
    (index: number) => {
      const paragraph = score?.paragraphs[index];
      if (!paragraph) return;
      setAudioIndex(index);
      // The reference voice sets the pace while it plays.
      setPlaying(false);
      setCountdown(0);
      // Resuming a paused paragraph keeps the view where the listener left it.
      if (playingParagraphIndex !== index) scrollToParagraph(paragraph);
      onPlayParagraph(paragraph);
    },
    [onPlayParagraph, playingParagraphIndex, score, scrollToParagraph],
  );

  const skipParagraph = useCallback(
    (delta: number) => {
      if (!score) return;
      const next = Math.min(score.paragraphs.length - 1, Math.max(0, selectedIndex + delta));
      if (next === selectedIndex) return;
      setAudioIndex(next);
      if (audioActive) playParagraphAt(next);
      else scrollToParagraph(score.paragraphs[next]);
    },
    [audioActive, playParagraphAt, score, scrollToParagraph, selectedIndex],
  );

  const reset = useCallback(() => {
    setPlaying(false);
    setCountdown(0);
    hasStartedRef.current = false;
    scrollAccum.current = 0;
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    if (audioActive) onStopPlayback();
  }, [audioActive, onStopPlayback]);

  useEffect(() => {
    if (!open) {
      setPlaying(false);
      setCountdown(0);
      hasStartedRef.current = false;
      setAudioIndex(0);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !score) return;
    setTargetSeconds(Math.max(15, Math.round(score.stats.estimatedSeconds)));
    hasStartedRef.current = false;
  }, [open, score]);

  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement as HTMLElement | null;
    const start = startRef.current?.offsetParent ? startRef.current : mobileStartRef.current?.offsetParent ? mobileStartRef.current : null;
    (start ?? scrollRef.current)?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
      previousFocus.current?.focus();
    };
  }, [open]);

  useEffect(() => {
    if (!open || !playing) return;
    let raf = 0;
    let last = performance.now();
    scrollAccum.current = 0;
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const element = scrollRef.current;
      if (element) {
        scrollAccum.current += pxPerSecondRef.current * dt;
        const whole = Math.floor(scrollAccum.current);
        if (whole > 0) {
          element.scrollTop += whole;
          scrollAccum.current -= whole;
        }
        if (element.scrollTop + element.clientHeight >= element.scrollHeight - 4) {
          setPlaying(false);
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [open, playing]);

  useEffect(() => {
    // Keep the spoken line on screen while the reference voice runs. Scroll
    // mode owns the viewport when it is on, so it is left alone.
    if (!open || !audioActive || !currentLine || playing) return;
    const container = scrollRef.current;
    const line = container?.querySelector<HTMLElement>(".score-line--current");
    if (!container || !line) return;
    const containerRect = container.getBoundingClientRect();
    const lineRect = line.getBoundingClientRect();
    if (lineRect.top >= containerRect.top + 80 && lineRect.bottom <= containerRect.bottom - 120) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    container.scrollTo({
      top: container.scrollTop + lineRect.top - containerRect.top - containerRect.height * 0.36,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }, [open, audioActive, currentLine, playing]);

  useEffect(() => {
    if (!countdown) return;
    const timer = setTimeout(() => {
      if (countdown === 1) {
        setCountdown(0);
        if (!hasStartedRef.current) {
          computePace();
          hasStartedRef.current = true;
        }
        setPlaying(true);
      } else {
        setCountdown((value) => value - 1);
      }
    }, 750);
    return () => clearTimeout(timer);
  }, [countdown, computePace]);

  useEffect(() => {
    // Recompute for a font-size change while playing. Pausing and resuming must
    // keep the pace, so this deliberately does not run on the playing transition.
    if (!playingRef.current) return;
    computePace();
  }, [fontScale, computePace]);

  const toggle = useCallback(() => {
    if (playing) {
      setPlaying(false);
      setCountdown(0);
    } else if (countdown) {
      setCountdown(0);
    } else {
      // Scroll pace and the reference voice are two drivers; start only one.
      if (audioActive) onStopPlayback();
      setCountdown(3);
    }
  }, [audioActive, countdown, onStopPlayback, playing]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      const interactive = target?.closest("button, a, summary, input, textarea, select, [contenteditable]");
      if (interactive && event.code === "Space") return;
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "Tab" && overlayRef.current) {
        const focusable = Array.from(
          overlayRef.current.querySelectorAll<HTMLElement>(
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
      } else if (event.code === "Space") {
        event.preventDefault();
        toggle();
      } else if (event.key === "+" || event.key === "=") {
        setFontScale((v) => Math.min(1.9, Number((v + 0.1).toFixed(2))));
      } else if (event.key === "-") {
        setFontScale((v) => Math.max(0.7, Number((v - 0.1).toFixed(2))));
      } else if (event.key.toLowerCase() === "m") {
        setMirror((v) => !v);
      } else if (event.key.toLowerCase() === "g") {
        setGuides((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, toggle]);

  const referenceLabel = audioBusy
    ? t.score.loadingAudio
    : audioActive
      ? paused
        ? tp.resumeReference
        : tp.pauseReference
      : tp.playReference;

  if (!open || !score) return null;

  return (
    <div
      ref={overlayRef}
      className="teleprompter fixed inset-0 z-50 flex flex-col bg-[#0f0d0a] text-paper"
      role="dialog"
      aria-modal="true"
      aria-label={tp.rehearsal}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-2.5 sm:px-5">
        <div className="hidden items-center gap-3 sm:flex">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/65">{tp.rehearsal}</span>
          <span className="hidden text-[11px] text-white/55 sm:inline">{tp.keyboard}</span>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setFontScale((v) => Math.max(0.7, Number((v - 0.1).toFixed(2))))}
            className="tp-button"
            aria-label={tp.smaller}
          >
            <Minus size={15} />
          </button>
          <span className="hidden w-9 text-center font-mono text-[10px] text-white/70 sm:block">{Math.round(fontScale * 100)}%</span>
          <button
            type="button"
            onClick={() => setFontScale((v) => Math.min(1.9, Number((v + 0.1).toFixed(2))))}
            className="tp-button"
            aria-label={tp.larger}
          >
            <Plus size={15} />
          </button>
          <span className="mx-1 hidden h-4 w-px bg-white/15 sm:block" />
          <div className="flex items-center gap-1" role="group" aria-label={tp.speed}>
            <button
              type="button"
              onClick={() => stepSeconds(-15)}
              disabled={targetSeconds <= minSeconds}
              className="tp-button disabled:opacity-40"
              aria-label={tp.paceShorter}
            >
              <Minus size={15} />
            </button>
            <span className="min-w-[3.25rem] text-center font-mono text-[10px] tracking-wider text-white/70">
              {formatClock(targetSeconds)}
            </span>
            <button
              type="button"
              onClick={() => stepSeconds(15)}
              disabled={targetSeconds >= maxSeconds}
              className="tp-button disabled:opacity-40"
              aria-label={tp.paceLonger}
            >
              <Plus size={15} />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setMirror((v) => !v)}
            className={cn("tp-button tp-mobile-hide", mirror && "bg-white/15 text-white")}
            aria-label={tp.mirror}
            aria-pressed={mirror}
          >
            <FlipHorizontal2 size={15} />
          </button>
          <button
            type="button"
            onClick={() => setGuides((v) => !v)}
            className={cn("tp-button tp-mobile-hide", guides && "bg-white/15 text-white")}
            aria-label={tp.guides}
            aria-pressed={guides}
          >
            <ScanLine size={15} />
          </button>
          <button
            type="button"
            onClick={() => setCues((v) => !v)}
            className={cn("tp-button px-3 font-mono text-[10px] tracking-wider", cues && "bg-white/15 text-white")}
            aria-pressed={cues}
          >
            {tp.cues}
          </button>
          <span className="mx-1 hidden h-4 w-px bg-white/15 sm:block" />
          <div className="flex items-center gap-1" role="group" aria-label={tp.referenceAudio}>
            <button
              type="button"
              onClick={() => skipParagraph(-1)}
              disabled={selectedIndex <= 0}
              className="tp-button disabled:opacity-40"
              aria-label={tp.previousParagraph}
            >
              <SkipBack size={15} />
            </button>
            <span
              role="status"
              aria-label={tp.paragraphPosition(selectedIndex + 1, paragraphs.length)}
              className="min-w-[2.75rem] text-center font-mono text-[10px] tracking-wider text-white/70"
            >
              {selectedIndex + 1}/{paragraphs.length}
            </span>
            <button
              type="button"
              onClick={() => playParagraphAt(selectedIndex)}
              className={cn("tp-button", audioActive && "bg-white/15 text-white")}
              aria-label={referenceLabel}
              aria-pressed={audioActive && !paused}
              aria-busy={audioBusy}
            >
              {audioBusy ? (
                <Loader2 size={15} className="animate-spin" />
              ) : audioActive && !paused ? (
                <Pause size={15} />
              ) : (
                <Play size={15} />
              )}
            </button>
            <button
              type="button"
              onClick={() => skipParagraph(1)}
              disabled={selectedIndex >= paragraphs.length - 1}
              className="tp-button disabled:opacity-40"
              aria-label={tp.nextParagraph}
            >
              <SkipForward size={15} />
            </button>
            <button
              type="button"
              onClick={onStopPlayback}
              disabled={playingGroup === null}
              className="tp-button disabled:opacity-40"
              aria-label={tp.stopReference}
            >
              <Square size={13} />
            </button>
          </div>
          <span className="mx-1 hidden h-4 w-px bg-white/15 sm:block" />
          <button type="button" onClick={reset} className="tp-button tp-mobile-hide" aria-label={tp.backToStart}>
            <RotateCcw size={15} />
          </button>
          <button
            ref={startRef}
            type="button"
            onClick={toggle}
            className="hidden h-9 items-center gap-2 rounded-full bg-paper px-4 text-[12px] font-medium text-ink transition hover:bg-accent hover:text-white sm:inline-flex"
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
            {playing ? tp.pause : tp.start}
          </button>
          <button ref={closeRef} type="button" onClick={onClose} className="tp-button" aria-label={tp.exit}>
            <X size={16} />
          </button>
        </div>
      </div>

      <div className="relative flex-1 overflow-hidden">
        <div
          ref={scrollRef}
          className={cn("h-full overflow-y-auto outline-none focus-visible:outline focus-visible:outline-accent", guides && "tp-guides")}
          tabIndex={0}
          role="region"
          aria-label={tp.rehearsal}
          onKeyDown={(event) => {
            const element = event.currentTarget;
            const step = element.clientHeight * 0.7;
            if (event.key === "ArrowDown") {
              event.preventDefault();
              element.scrollTop += 80;
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              element.scrollTop -= 80;
            } else if (event.key === "PageDown") {
              event.preventDefault();
              element.scrollTop += step;
            } else if (event.key === "PageUp") {
              event.preventDefault();
              element.scrollTop -= step;
            } else if (event.key === "Home") {
              event.preventDefault();
              element.scrollTop = 0;
            } else if (event.key === "End") {
              event.preventDefault();
              element.scrollTop = element.scrollHeight;
            }
          }}
        >
          <div
            className="mx-auto max-w-5xl px-6 pb-[55vh] pt-[28vh] transition-transform duration-300 sm:px-12"
            style={
              {
                "--tp-scale": fontScale,
                transform: mirror ? "scaleX(-1)" : undefined,
              } as CSSProperties
            }
          >
            <div className="mb-10 flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.18em] text-white/55">
              <span className="h-px w-8 bg-accent" />
              {/* The reading time lives in the clock control only: a second,
                  rounded copy here disagreed with it ("about 1 min" next to 0:18). */}
              {tp.about(
                score.stats.words,
                isPresetId(score.preset)
                  ? lang === "zh"
                    ? PRESETS[score.preset].nameZh
                    : PRESETS[score.preset].name
                  : score.preset,
              )}
            </div>
            <ScoreView
              score={score}
              className="tp-score"
              size="lg"
              layers={{ focus: true, weak: cues, chunks: cues, links: cues, tones: cues, pauses: true }}
              playingGroup={playingGroup}
              loadingGroup={loadingGroup}
              paused={paused}
              activeParagraph={activeParagraph}
              currentLine={currentLine}
            />
            <div className="mt-20 h-px w-16 bg-accent/60" />
          </div>
        </div>

        {countdown > 0 ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0f0d0a]/70">
            <div className="font-serif text-[28vw] leading-none text-paper/90">{countdown}</div>
          </div>
        ) : null}

        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute inset-x-4 bottom-24 z-20 flex justify-center sm:bottom-6"
        >
          {playbackNotice ? (
            <div className="pointer-events-auto flex max-w-lg items-start gap-3 rounded-xl border border-white/15 bg-[#1d1914] px-4 py-3 text-[13px] text-white/85 shadow-lift">
              <Info size={15} className="mt-0.5 shrink-0 text-[#ff8a6c]" aria-hidden="true" />
              <p className="min-w-0 flex-1">{playbackNotice}</p>
              <button
                type="button"
                onClick={onDismissNotice}
                className="tp-button -my-1.5 -mr-2 h-8 min-w-8 shrink-0"
                aria-label={t.studio.dismiss}
              >
                <X size={14} />
              </button>
            </div>
          ) : null}
        </div>

        <div className="absolute inset-x-0 bottom-0 z-10 border-t border-white/10 bg-[#0f0d0a]/90 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:hidden">
          <button
            ref={mobileStartRef}
            type="button"
            onClick={toggle}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-paper text-[13px] font-medium text-ink"
          >
            {playing ? <Pause size={16} /> : <Play size={16} />}
            {playing ? tp.pause : tp.start}
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-white/10 px-5 py-2 font-mono text-[10px] uppercase tracking-[0.16em] text-white/55">
        <span>{tp.footerLeft}</span>
        <span className="hidden sm:inline">{tp.footerRight}</span>
      </div>
    </div>
  );
}
