"use client";

import { useId, useMemo } from "react";
import { useLang } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import type { PracticePause, PracticeTakeAnalysis } from "@/lib/practice/analyze";

const WIDTH = 1000;
const ROW_HEIGHT = 76;
const BUCKETS = 220;

function envelope(samples: Float32Array, buckets: number): number[] {
  const out = new Array<number>(buckets).fill(0);
  if (!samples.length) return out;
  const per = samples.length / buckets;
  let peak = 0;
  for (let bucket = 0; bucket < buckets; bucket += 1) {
    const from = Math.floor(bucket * per);
    const to = Math.max(from + 1, Math.floor((bucket + 1) * per));
    let sum = 0;
    for (let i = from; i < to; i += 1) {
      const sample = samples[i];
      if (Number.isFinite(sample)) sum += sample * sample;
    }
    const value = Math.sqrt(sum / (to - from));
    out[bucket] = value;
    if (value > peak) peak = value;
  }
  if (!(peak > 0)) return out;
  // A gentle curve keeps quiet consonants visible without flattening pauses.
  return out.map((value) => Math.pow(value / peak, 0.65));
}

function seconds(template: string, value: number): string {
  return template.replace("{value}", value.toFixed(1));
}

interface PracticeTimelineProps {
  target: Float32Array;
  take: Float32Array;
  analysis: PracticeTakeAnalysis;
  sampleRate: number;
}

/**
 * The result's dual-track timeline: the target's RMS envelope on top, the
 * take's below, shifted by the measured lag so matching sounds sit above each
 * other. Target pauses that found a take pause are highlighted.
 */
export function PracticeTimeline({ target, take, analysis, sampleRate }: PracticeTimelineProps) {
  const { t } = useLang();
  const p = t.practice;
  const clipId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const targetEnvelope = useMemo(() => envelope(target, BUCKETS), [target]);
  const takeEnvelope = useMemo(() => envelope(take, BUCKETS), [take]);

  const targetFull = target.length / sampleRate;
  const takeFull = take.length / sampleRate;
  const lag = analysis.lagSeconds;
  const span = Math.max(targetFull, takeFull - lag, 0.001);
  const x = (time: number) => (time / span) * WIDTH;

  const matchedTarget = new Set<number>();
  const matchedTake = new Set<number>();
  analysis.pauseOffsets.forEach((offset, index) => {
    if (offset === null) return;
    matchedTarget.add(index);
    const targetPause = analysis.targetPauses[index];
    if (!targetPause) return;
    let best = -1;
    let bestDistance = Infinity;
    analysis.takePauses.forEach((takePause, takeIndex) => {
      const distance = Math.abs(takePause.start - lag - targetPause.start);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = takeIndex;
      }
    });
    if (best >= 0) matchedTake.add(best);
  });

  const bars = (values: number[], duration: number, offset: number, fill: string) => {
    const step = duration / values.length;
    return values.map((value, index) => {
      const left = Math.max(0, x(index * step - offset));
      const right = Math.min(WIDTH, x((index + 1) * step - offset));
      if (right <= left) return null;
      const height = Math.max(value > 0.02 ? 1.4 : 0.5, value * (ROW_HEIGHT - 5));
      return (
        <rect
          key={index}
          x={left}
          y={ROW_HEIGHT - height}
          width={Math.max(0.7, right - left - 0.4)}
          height={height}
          rx={0.6}
          fill={fill}
        />
      );
    });
  };

  const bands = (pauses: PracticePause[], offset: number, matched: Set<number>) =>
    pauses.map((pause, index) => {
      const left = Math.max(0, x(pause.start - offset));
      const right = Math.min(WIDTH, x(pause.end - offset));
      if (right <= left) return null;
      const isMatched = matched.has(index);
      return (
        <rect
          key={index}
          x={left}
          y={0}
          width={Math.max(1, right - left)}
          height={ROW_HEIGHT}
          rx={1.5}
          fill={isMatched ? "var(--color-accent-soft)" : "var(--color-rule)"}
          opacity={isMatched ? 0.9 : 0.5}
        />
      );
    });

  const clip = `${clipId}-clip`;
  const matchedCount = analysis.pauseOffsets.filter((offset) => offset !== null).length;

  return (
    <figure className="rounded-2xl border border-rule bg-paper px-3 py-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">{p.timeline}</span>
        <span className="font-mono text-[10px] tabular-nums text-muted">
          {matchedCount}/{analysis.targetPauses.length} {p.pauseMatches.toLowerCase()}
        </span>
      </div>

      <figcaption className="sr-only">{p.timelineAria}</figcaption>

      <div className="flex items-center justify-between gap-2 text-[10px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-ink-soft" aria-hidden="true" />
          {p.timelineTarget}
        </span>
        <span className="font-mono tabular-nums">{seconds(p.seconds, analysis.targetSeconds)}</span>
      </div>
      <svg
        viewBox={`0 0 ${WIDTH} ${ROW_HEIGHT}`}
        preserveAspectRatio="none"
        className="mt-1 h-16 w-full"
        role="img"
        aria-label={`${p.timelineTarget}: ${seconds(p.seconds, analysis.targetSeconds)}`}
      >
        <defs>
          <clipPath id={clip}>
            <rect width={WIDTH} height={ROW_HEIGHT} />
          </clipPath>
        </defs>
        <rect width={WIDTH} height={ROW_HEIGHT} fill="var(--color-paper-raise)" />
        {bands(analysis.targetPauses, 0, matchedTarget)}
        <g clipPath={`url(#${clip})`}>
          {bars(targetEnvelope, targetFull, 0, "var(--color-ink-soft)")}
        </g>
        <line x1={0} y1={ROW_HEIGHT - 0.5} x2={WIDTH} y2={ROW_HEIGHT - 0.5} stroke="var(--color-rule)" strokeWidth={0.8} />
      </svg>

      <div className="mt-3 flex items-center justify-between gap-2 text-[10px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
          {p.timelineTake}
        </span>
        <span className="font-mono tabular-nums">{seconds(p.seconds, analysis.takeSeconds)}</span>
      </div>
      <svg
        viewBox={`0 0 ${WIDTH} ${ROW_HEIGHT}`}
        preserveAspectRatio="none"
        className="mt-1 h-16 w-full"
        role="img"
        aria-label={`${p.timelineTake}: ${seconds(p.seconds, analysis.takeSeconds)}`}
      >
        <rect width={WIDTH} height={ROW_HEIGHT} fill="var(--color-paper-raise)" />
        {bands(analysis.takePauses, lag, matchedTake)}
        <g clipPath={`url(#${clip})`}>
          {bars(takeEnvelope, takeFull, lag, "var(--color-accent)")}
        </g>
        <line x1={0} y1={ROW_HEIGHT - 0.5} x2={WIDTH} y2={ROW_HEIGHT - 0.5} stroke="var(--color-rule)" strokeWidth={0.8} />
      </svg>

      <div className={cn("mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-muted")}>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-accent-soft" aria-hidden="true" />
          {p.timelineMatched}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-rule" aria-hidden="true" />
          {p.timelineMissed}
        </span>
      </div>
      <p className="mt-2 text-[10px] leading-relaxed text-muted">{p.timelineHint}</p>
    </figure>
  );
}
