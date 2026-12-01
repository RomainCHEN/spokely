import { describe, expect, it } from "vitest";
import {
  DEFAULT_PLAYBACK_SPEED,
  formatPlaybackSpeed,
  isPlaybackSpeed,
  nextPlaybackSpeed,
  PLAYBACK_SPEEDS,
  scaledGapMs,
} from "@/lib/playback-speed";
import { pauseGapMs } from "@/lib/score/playback";

describe("playback speed", () => {
  it("offers the five speeds, slowest first, with 1× as the default", () => {
    expect(PLAYBACK_SPEEDS).toEqual([0.85, 1, 1.15, 1.3, 1.5]);
    expect(DEFAULT_PLAYBACK_SPEED).toBe(1);
  });

  it("cycles through every speed and wraps back to the slowest", () => {
    const seen = [DEFAULT_PLAYBACK_SPEED];
    for (let i = 0; i < PLAYBACK_SPEEDS.length; i += 1) seen.push(nextPlaybackSpeed(seen.at(-1)!));
    expect(seen).toEqual([1, 1.15, 1.3, 1.5, 0.85, 1]);
  });

  it("accepts only the offered speeds from stored sessions", () => {
    for (const speed of PLAYBACK_SPEEDS) expect(isPlaybackSpeed(speed)).toBe(true);
    for (const value of [0, 2, 1.25, "1", null, undefined, Number.NaN]) expect(isPlaybackSpeed(value)).toBe(false);
  });

  it("scales the inserted gap by the same multiplier as the speech", () => {
    const breath = pauseGapMs("breath");
    expect(scaledGapMs(breath, 1)).toBe(breath);
    expect(scaledGapMs(breath, 1.5)).toBe(Math.round(breath / 1.5));
    expect(scaledGapMs(breath, 0.85)).toBe(Math.round(breath / 0.85));
    expect(scaledGapMs(0, 1.5)).toBe(0);
  });

  it("formats speeds as short multiplier labels", () => {
    expect(PLAYBACK_SPEEDS.map(formatPlaybackSpeed)).toEqual(["0.85×", "1×", "1.15×", "1.3×", "1.5×"]);
  });
});
