import { describe, expect, it } from "vitest";
import { isStressedPeak } from "@/lib/score/peaks";
import { normalizePlan } from "@/lib/score/normalize";
import type { RawGroup } from "@/lib/score/schema";

const tokens = (groups: ReturnType<typeof normalizePlan>["groups"]) =>
  groups.flatMap((group) => group.tokens);

describe("isStressedPeak", () => {
  it("drops a peak on a monosyllable", () => {
    expect(isStressedPeak("years", "ye")).toBe(false);
    expect(isStressedPeak("Most", "mo")).toBe(false);
    expect(isStressedPeak("team", "tea")).toBe(false);
    expect(isStressedPeak("Time.", "time")).toBe(false);
  });

  it("drops a peak that sits on an unstressed syllable", () => {
    expect(isStressedPeak("idea", "i")).toBe(false);
    expect(isStressedPeak("delivery", "de")).toBe(false);
    expect(isStressedPeak("percent", "per")).toBe(false);
    expect(isStressedPeak("afraid", "af")).toBe(false);
  });

  it("keeps a peak on the stressed syllable", () => {
    expect(isStressedPeak("delivery", "li")).toBe(true);
    expect(isStressedPeak("afraid", "fraid")).toBe(true);
    expect(isStressedPeak("international", "na")).toBe(true);
    expect(isStressedPeak("senior", "sen")).toBe(true);
    expect(isStressedPeak("finance", "fi")).toBe(true);
    expect(isStressedPeak("discovered", "cov")).toBe(true);
    expect(isStressedPeak("hundred", "hun")).toBe(true);
  });

  it("reads the peak within one part of a hyphenated token", () => {
    expect(isStressedPeak("non-native", "na")).toBe(true);
    expect(isStressedPeak("non-native", "non")).toBe(false);
  });

  it("drops a peak on a word the dictionary does not cover", () => {
    expect(isStressedPeak("NYU", "ny")).toBe(false);
    expect(isStressedPeak("Zyzzyva", "zy")).toBe(false);
  });
});

describe("normalizePlan peaks", () => {
  it("keeps only the peaks the dictionary can place on a stressed syllable", () => {
    const texts = ["Years", "pass.", "Idea", "counts.", "Finance", "matters."];
    const raw: RawGroup[] = [
      {
        start: 0,
        end: 5,
        nucleus: 5,
        tone: "fall",
        pause: "breath",
        peaks: { "0": "ye", "2": "i", "4": "fi" },
      },
    ];
    const result = tokens(normalizePlan(raw, texts).groups);
    expect(result.find((token) => token.text === "Years")?.peak).toBeUndefined();
    expect(result.find((token) => token.text === "Idea")?.peak).toBeUndefined();
    expect(result.find((token) => token.text === "Finance")?.peak).toBe("fi");
  });

  it("drops a weighted peak that covers a whole monosyllabic token", () => {
    const texts = ["The", "time.", "flies."];
    const raw: RawGroup[] = [
      { start: 0, end: 2, nucleus: 2, tone: "fall", pause: "breath", peaks: { "1": "time" } },
    ];
    const result = tokens(normalizePlan(raw, texts).groups);
    expect(result.find((token) => token.text === "time.")?.peak).toBeUndefined();
  });
});
