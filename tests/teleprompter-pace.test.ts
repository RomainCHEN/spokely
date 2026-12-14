import { describe, expect, it } from "vitest";
import {
  MAX_TARGET_SECONDS,
  MIN_TARGET_SECONDS,
  clampSeconds,
  formatClock,
  parseDuration,
  parsePace,
  secondsForPace,
  wordsPerMinute,
} from "@/lib/score/teleprompter-pace";

describe("parseDuration", () => {
  it("reads minutes:seconds and plain seconds as the same duration", () => {
    expect(parseDuration("1:30")).toBe(90);
    expect(parseDuration("90")).toBe(90);
    expect(parseDuration(" 1:30 ")).toBe(90);
  });

  it("reads a short clock value", () => {
    expect(parseDuration("0:05")).toBe(5);
  });

  it("rejects text and out-of-range seconds", () => {
    expect(parseDuration("abc")).toBeNull();
    expect(parseDuration("99:99")).toBeNull();
    expect(parseDuration("")).toBeNull();
    expect(parseDuration("1:5")).toBeNull();
    expect(parseDuration("-5")).toBeNull();
    expect(parseDuration("1.5")).toBeNull();
  });
});

describe("clampSeconds", () => {
  it("keeps the duration between 10 seconds and 30 minutes", () => {
    expect(MIN_TARGET_SECONDS).toBe(10);
    expect(MAX_TARGET_SECONDS).toBe(1800);
    expect(clampSeconds(5)).toBe(10);
    expect(clampSeconds(0)).toBe(10);
    expect(clampSeconds(4000)).toBe(1800);
    expect(clampSeconds(90.4)).toBe(90.4);
  });

  it("clamps a parsed short value up to the minimum", () => {
    expect(clampSeconds(parseDuration("0:05") ?? 0)).toBe(10);
  });
});

describe("pace and duration", () => {
  it("converts words and duration into words per minute", () => {
    expect(wordsPerMinute(210, 90)).toBe(140);
    expect(wordsPerMinute(43, 18)).toBe(143);
  });

  it("converts a pace back into a duration", () => {
    expect(secondsForPace(210, 140)).toBe(90);
    expect(secondsForPace(43, 140)).toBeCloseTo(18.43, 2);
  });

  it("reads a typed pace back exactly", () => {
    for (const wpm of [90, 140, 151, 200]) {
      expect(wordsPerMinute(43, secondsForPace(43, wpm))).toBe(wpm);
    }
  });

  it("round-trips within one second", () => {
    for (const seconds of [12, 18, 45, 90, 600]) {
      const wpm = wordsPerMinute(120, seconds);
      expect(Math.abs(secondsForPace(120, wpm) - seconds)).toBeLessThanOrEqual(1);
    }
  });

  it("clamps a pace-derived duration to the range", () => {
    expect(secondsForPace(10, 400)).toBe(10);
    expect(secondsForPace(10000, 5)).toBe(1800);
  });

  it("parses a typed pace", () => {
    expect(parsePace("140")).toBe(140);
    expect(parsePace("0")).toBeNull();
    expect(parsePace("fast")).toBeNull();
  });

  it("formats a clock", () => {
    expect(formatClock(90)).toBe("1:30");
    expect(formatClock(1800)).toBe("30:00");
    expect(formatClock(9)).toBe("0:09");
  });
});
