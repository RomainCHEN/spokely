import { describe, expect, it } from "vitest";
import { analyzePracticeTake, PRACTICE_MIN_PAUSE_SECONDS } from "@/lib/practice/analyze";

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
  it("reports perfect sync and every pause for an identical take", () => {
    const report = analyzePracticeTake(TARGET, TARGET, RATE);

    expect(report.sync).toBeGreaterThan(0.99);
    expect(report.lagSeconds).toBeCloseTo(0, 2);
    expect(report.targetSeconds).toBeCloseTo(3, 3);
    expect(report.takeSeconds).toBeCloseTo(3, 3);
    expect(report.targetPauses).toHaveLength(2);
    expect(report.takePauses).toHaveLength(2);
    expect(report.matchedPauses).toBe(2);
    expect(report.extraPauses).toBe(0);
    for (const match of report.pauseMatches) expect(Math.abs(match.delta)).toBeLessThan(0.05);
  });

  it("finds the target's pauses near where they truly are", () => {
    const report = analyzePracticeTake(TARGET, TARGET, RATE);

    expect(report.targetPauses[0].start).toBeGreaterThan(0.65);
    expect(report.targetPauses[0].start).toBeLessThan(0.75);
    expect(report.targetPauses[0].duration).toBeGreaterThan(PRACTICE_MIN_PAUSE_SECONDS);
    expect(report.targetPauses[1].start).toBeGreaterThan(1.7);
    expect(report.targetPauses[1].start).toBeLessThan(1.8);
  });

  it("measures a late take's lag and still aligns its pauses", () => {
    const report = analyzePracticeTake(TARGET, shifted(TARGET, 0.5), RATE);

    expect(report.sync).toBeGreaterThan(0.9);
    expect(report.lagSeconds).toBeCloseTo(0.5, 1);
    expect(report.matchedPauses).toBe(2);
    expect(report.extraPauses).toBe(0);
    for (const match of report.pauseMatches) {
      // `takeStart` is in take time; the reported delta already removes the lag.
      expect(match.takeStart).toBeGreaterThan(match.targetStart + 0.4);
      expect(Math.abs(match.delta)).toBeLessThan(0.06);
    }
  });

  it("measures an early take as a negative lag", () => {
    const report = analyzePracticeTake(TARGET, shifted(TARGET, -0.3), RATE);

    expect(report.sync).toBeGreaterThan(0.9);
    expect(report.lagSeconds).toBeCloseTo(-0.3, 1);
    expect(report.matchedPauses).toBe(2);
  });

  it("counts an added pause as extra and leaves matched pauses intact", () => {
    const take = clip(3, [
      [0.1, 0.7],
      [1.05, 1.3],
      [1.5, 1.75],
      [2.05, 2.85],
    ]);
    const report = analyzePracticeTake(TARGET, take, RATE);

    expect(report.targetPauses).toHaveLength(2);
    expect(report.takePauses).toHaveLength(3);
    expect(report.matchedPauses).toBe(2);
    expect(report.extraPauses).toBe(1);
  });

  it("returns zeros, not NaN, for a silent take", () => {
    const report = analyzePracticeTake(TARGET, new Float32Array(2 * RATE), RATE);

    expect(report.sync).toBe(0);
    expect(report.lagSeconds).toBe(0);
    expect(report.takePauses).toHaveLength(0);
    expect(report.matchedPauses).toBe(0);
    expect(report.extraPauses).toBe(0);
  });

  it("returns a guarded report for a take shorter than one frame", () => {
    const report = analyzePracticeTake(TARGET, new Float32Array(10), RATE);

    expect(report.sync).toBe(0);
    expect(report.lagSeconds).toBe(0);
    expect(report.targetPauses).toHaveLength(2);
    expect(Number.isNaN(report.sync)).toBe(false);
    expect(Number.isNaN(report.lagSeconds)).toBe(false);
    expect(Number.isNaN(report.targetSeconds)).toBe(false);
  });

  it("returns a guarded report for an invalid sample rate", () => {
    const report = analyzePracticeTake(TARGET, TARGET, 0);

    expect(report.sync).toBe(0);
    expect(report.lagSeconds).toBe(0);
    expect(report.targetSeconds).toBe(0);
    expect(report.takeSeconds).toBe(0);
    expect(report.pauseMatches).toEqual([]);
  });

  it("keeps sync inside 0..1 for unrelated material", () => {
    const other = clip(3, [
      [0.2, 0.5],
      [1.2, 1.5],
      [2.2, 2.8],
    ]);
    const report = analyzePracticeTake(TARGET, other, RATE);

    expect(report.sync).toBeGreaterThanOrEqual(0);
    expect(report.sync).toBeLessThanOrEqual(1);
    expect(Number.isFinite(report.lagSeconds)).toBe(true);
  });
});
