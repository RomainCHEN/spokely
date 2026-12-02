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

/** A faint noise floor with a tone at each `[startSeconds, durationSeconds, amplitude]` segment. */
function segments(totalSeconds: number, parts: [number, number, number][]): Float32Array {
  const data = new Float32Array(Math.round(totalSeconds * RATE));
  for (let i = 0; i < data.length; i += 1) data[i] = (i % 2 ? 1 : -1) * 0.0001;
  for (const [start, duration, amplitude] of parts) {
    const from = Math.round(start * RATE);
    for (let i = 0; i < Math.round(duration * RATE); i += 1) {
      data[from + i] = amplitude * Math.sin((2 * Math.PI * 220 * i) / RATE);
    }
  }
  return data;
}

describe("trailing non-speech after a long silence", () => {
  it("ends the clip at the speech when a short, quiet sound follows 1.3 s of silence", () => {
    // Speech 0.2 to 1.2 s, then a 0.3 s sound at 2.5 s that is 14 dB under the speech.
    const data = segments(3.2, [[0.2, 1, 0.3], [2.5, 0.3, 0.06]]);
    const bounds = findSpeechBounds([data], RATE)!;
    expect(bounds.end / RATE).toBeGreaterThanOrEqual(1.2);
    expect(bounds.end / RATE).toBeLessThanOrEqual(1.2 + 0.08 + 0.04);
  });

  it("keeps a short, quiet final word after an ordinary pause", () => {
    const data = segments(2.6, [[0.2, 1, 0.3], [1.65, 0.4, 0.06]]);
    expect(findSpeechBounds([data], RATE)!.end / RATE).toBeGreaterThanOrEqual(2.05);
  });

  it("keeps a short final word that is nearly as loud as the speech, even after a long silence", () => {
    const data = segments(3.2, [[0.2, 1, 0.3], [2.5, 0.3, 0.2]]);
    expect(findSpeechBounds([data], RATE)!.end / RATE).toBeGreaterThanOrEqual(2.8);
  });

  it("keeps a quiet tail that is long enough to be speech", () => {
    const data = segments(3.8, [[0.2, 1, 0.3], [2.5, 1, 0.06]]);
    expect(findSpeechBounds([data], RATE)!.end / RATE).toBeGreaterThanOrEqual(3.5);
  });
});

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
