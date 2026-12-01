import { describe, expect, it } from "vitest";
import { findSpeechBounds } from "@/lib/audio-trim";

const RATE = 24_000;

/** Silence, a tone, then silence, with a faint noise floor throughout. */
function clip(leadSeconds: number, toneSeconds: number, trailSeconds: number, amplitude = 0.3): Float32Array {
  const lead = Math.round(leadSeconds * RATE);
  const tone = Math.round(toneSeconds * RATE);
  const data = new Float32Array(lead + tone + Math.round(trailSeconds * RATE));
  for (let i = 0; i < data.length; i += 1) data[i] = (i % 2 ? 1 : -1) * 0.0001;
  for (let i = 0; i < tone; i += 1) data[lead + i] = amplitude * Math.sin((2 * Math.PI * 220 * i) / RATE);
  return data;
}

describe("speech silence trimming", () => {
  it("keeps the speech plus a short pad and drops the clip-edge silence", () => {
    const bounds = findSpeechBounds([clip(0.16, 1, 0.5)], RATE);
    expect(bounds).not.toBeNull();
    const lead = bounds!.start / RATE;
    const kept = (bounds!.end - bounds!.start) / RATE;
    // 0.16s of lead silence leaves only the 0.05s pad before the tone.
    expect(lead).toBeCloseTo(0.16 - 0.05, 1);
    // 1s of speech plus at most 0.05s lead pad, 0.08s trail pad and one window each side.
    expect(kept).toBeGreaterThanOrEqual(1);
    expect(kept).toBeLessThanOrEqual(1 + 0.05 + 0.08 + 0.04);
  });

  it("keeps a quiet word that is well above the noise floor", () => {
    const quiet = clip(0.2, 0.3, 0.4, 0.01);
    const loud = clip(0, 0.5, 0, 0.3);
    const data = new Float32Array(loud.length + quiet.length);
    data.set(loud, 0);
    data.set(quiet, loud.length);
    const bounds = findSpeechBounds([data], RATE)!;
    // The quiet tail word (about 30 dB under the peak) is still inside the kept range.
    expect(bounds.end / RATE).toBeGreaterThanOrEqual((loud.length + 0.2 * RATE + 0.3 * RATE) / RATE);
  });

  it("leaves a silent clip alone", () => {
    expect(findSpeechBounds([new Float32Array(RATE)], RATE)).toBeNull();
    expect(findSpeechBounds([new Float32Array(0)], RATE)).toBeNull();
  });

  it("never cuts into speech that starts or ends at the clip edge", () => {
    const bounds = findSpeechBounds([clip(0, 0.8, 0)], RATE)!;
    expect(bounds.start).toBe(0);
    expect(bounds.end).toBe(Math.round(0.8 * RATE));
  });
});
