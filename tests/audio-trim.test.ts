import { describe, expect, it } from "vitest";
import { analyzeSpeech, findSpeechBounds } from "@/lib/audio-trim";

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

describe("silences inside the speech", () => {
  it("reports an interior pause in seconds from the start of the trimmed clip", () => {
    // Speech 0.4 to 1.4 s, a 0.6 s pause, speech 2.0 to 3.0 s, 0.5 s of trailing silence.
    const data = segments(3.5, [[0.4, 1, 0.3], [2, 1, 0.3]]);
    const result = analyzeSpeech([data], RATE)!;
    const lead = result.bounds.start / RATE;
    expect(result.silences).toHaveLength(1);
    expect(result.silences[0].start).toBeCloseTo(1.4 - lead, 1);
    expect(result.silences[0].end).toBeCloseTo(2.0 - lead, 1);
  });

  it("does not report the lead-in or the trailing silence", () => {
    expect(analyzeSpeech([clip(0.5, 1, 0.8)], RATE)!.silences).toEqual([]);
  });

  it("leaves out gaps shorter than a pause", () => {
    // 60 ms between two tones is the space between words, not a pause.
    const data = segments(2.5, [[0.2, 0.8, 0.3], [1.06, 0.8, 0.3]]);
    expect(analyzeSpeech([data], RATE)!.silences).toEqual([]);
  });

  it("joins two silences split by a click inside one pause", () => {
    // A pause from 1.2 to 2.0 s with a 20 ms blip at 1.6 s.
    const data = segments(3.2, [[0.2, 1, 0.3], [1.6, 0.02, 0.1], [2, 1, 0.3]]);
    const { silences, bounds } = analyzeSpeech([data], RATE)!;
    expect(silences).toHaveLength(1);
    const lead = bounds.start / RATE;
    expect(silences[0].end - silences[0].start).toBeCloseTo(0.8, 1);
    expect(silences[0].start).toBeCloseTo(1.2 - lead, 1);
  });

  it("agrees with findSpeechBounds on where the speech is", () => {
    const data = segments(3.5, [[0.4, 1, 0.3], [2, 1, 0.3]]);
    expect(analyzeSpeech([data], RATE)!.bounds).toEqual(findSpeechBounds([data], RATE));
  });

  it("returns null for a silent clip", () => {
    expect(analyzeSpeech([new Float32Array(RATE)], RATE)).toBeNull();
  });
});
