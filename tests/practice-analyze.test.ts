import { describe, expect, it } from "vitest";
import {
  analyzePracticeTake,
  mixToMono,
  PRACTICE_MIN_PAUSE_SECONDS,
} from "@/lib/practice/analyze";

const RATE = 16_000;

type Segment = readonly [start: number, end: number];

/** A deterministic two-tone "speech" clip: sound on the given segments, silence elsewhere. */
function clip(seconds: number, speech: Segment[]): Float32Array {
  const data = new Float32Array(Math.round(seconds * RATE));
  for (const [start, end] of speech) {
    const from = Math.round(start * RATE);
    const to = Math.min(data.length, Math.round(end * RATE));
    for (let i = from; i < to; i += 1) {
      const t = i / RATE;
      data[i] = 0.35 * Math.sin(2 * Math.PI * 180 * t) + 0.12 * Math.sin(2 * Math.PI * 360 * t + 0.5);
    }
  }
  return data;
}

const SPEECH: Segment[] = [
  [0.1, 0.7],
  [1.05, 1.75],
  [2.05, 2.85],
];
const TARGET = clip(3, SPEECH);

function shifted(source: Float32Array, seconds: number): Float32Array {
  const pad = Math.round(seconds * RATE);
  if (pad >= 0) {
    const out = new Float32Array(source.length + pad);
    out.set(source, pad);
    return out;
  }
  return source.slice(Math.min(source.length, -pad));
}

describe("analyzePracticeTake", () => {
  it("reports high sync, no lag and every pause for an identical take", () => {
    const analysis = analyzePracticeTake(TARGET, TARGET, RATE);

    expect(analysis.sync).toBeGreaterThan(0.99);
    expect(analysis.lagSeconds).toBeCloseTo(0, 2);
    expect(analysis.targetSeconds).toBeGreaterThan(2.5);
    expect(analysis.takeSeconds).toBeGreaterThan(2.5);
    expect(analysis.targetPauses).toHaveLength(2);
    expect(analysis.targetPauses[0].end - analysis.targetPauses[0].start).toBeGreaterThan(
      PRACTICE_MIN_PAUSE_SECONDS,
    );
    expect(analysis.pauseOffsets.every((offset) => offset !== null)).toBe(true);
    for (const offset of analysis.pauseOffsets) expect(Math.abs(offset!)).toBeLessThan(0.06);
  });

  it("measures a late take and aligns its pauses", () => {
    const analysis = analyzePracticeTake(TARGET, shifted(TARGET, 0.5), RATE);

    expect(analysis.sync).toBeGreaterThan(0.9);
    expect(analysis.lagSeconds).toBeCloseTo(0.5, 1);
    expect(analysis.pauseOffsets.every((offset) => offset !== null)).toBe(true);
  });

  it("returns guarded zeros for a silent take but keeps target pauses", () => {
    const analysis = analyzePracticeTake(TARGET, new Float32Array(2 * RATE), RATE);

    expect(analysis.sync).toBe(0);
    expect(analysis.lagSeconds).toBe(0);
    expect(analysis.takeSeconds).toBe(0);
    expect(analysis.targetPauses).toHaveLength(2);
    expect(analysis.pauseOffsets).toEqual([null, null]);
  });

  it("returns a guarded report for a take shorter than one frame", () => {
    const analysis = analyzePracticeTake(TARGET, new Float32Array(10), RATE);

    expect(analysis.sync).toBe(0);
    expect(analysis.lagSeconds).toBe(0);
    expect(Number.isNaN(analysis.sync)).toBe(false);
    expect(Number.isNaN(analysis.targetSeconds)).toBe(false);
  });

  it("returns a guarded report for an invalid sample rate", () => {
    const analysis = analyzePracticeTake(TARGET, TARGET, 0);

    expect(analysis.sync).toBe(0);
    expect(analysis.targetSeconds).toBe(0);
    expect(analysis.pauseOffsets).toEqual([]);
  });
});

describe("mixToMono", () => {
  it("averages channels and returns an empty array for no input", () => {
    const mixed = mixToMono([new Float32Array([0.2, 0.4]), new Float32Array([-0.2, 0])]);
    expect(mixed[0]).toBeCloseTo(0, 6);
    expect(mixed[1]).toBeCloseTo(0.2, 6);
    expect(mixToMono([]).length).toBe(0);
  });
});
