"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import {
  FlipHorizontal2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ScanLine,
  X,
} from "lucide-react";
import type { Score } from "@/lib/score/types";
import { ScoreView } from "@/components/score/score-view";
import { PRESETS, isPresetId } from "@/lib/score/presets";
import { useLang } from "@/lib/i18n";
import { cn } from "@/lib/cn";

interface TeleprompterProps {
  score: Score | null;
  open: boolean;
  onClose: () => void;
}

function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function Teleprompter({ score, open, onClose }: TeleprompterProps) {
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

  const reset = useCallback(() => {
    setPlaying(false);
    setCountdown(0);
    hasStartedRef.current = false;
    scrollAccum.current = 0;
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, []);

  useEffect(() => {
    if (!open) {
      setPlaying(false);
      setCountdown(0);
      hasStartedRef.current = false;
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
      setCountdown(3);
    }
  }, [playing, countdown]);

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
            />
            <div className="mt-20 h-px w-16 bg-accent/60" />
          </div>
        </div>

        {countdown > 0 ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0f0d0a]/70">
            <div className="font-serif text-[28vw] leading-none text-paper/90">{countdown}</div>
          </div>
        ) : null}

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
