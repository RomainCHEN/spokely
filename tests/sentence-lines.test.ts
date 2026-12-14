import { describe, expect, it } from "vitest";
import { sentenceLines } from "@/lib/score/sentence-lines";
import type { ParagraphScore, ScoreGroup } from "@/lib/score/types";

function group(text: string): ScoreGroup {
  const words = text.split(" ");
  return {
    tokens: words.map((word, i) => ({ i, text: word, stress: 1 })),
    nucleus: words.length - 1,
    tone: "fall",
    pause: "none",
  };
}

function paragraph(index: number, groups: string[]): ParagraphScore {
  return { index, text: groups.join(" "), groups: groups.map(group), source: "ai" };
}

const spans = (p: ParagraphScore) => sentenceLines(p).map((line) => [line.startGroup, line.endGroup]);

describe("sentenceLines", () => {
  it("puts the groups of each of two sentences on their own line", () => {
    const p = paragraph(3, [
      "So today,",
      "I'm going to show you how that delivery works.",
      "It takes about ten minutes,",
      "and anyone can learn it.",
    ]);
    expect(sentenceLines(p)).toEqual([
      { paragraphIndex: 3, startGroup: 0, endGroup: 1 },
      { paragraphIndex: 3, startGroup: 2, endGroup: 3 },
    ]);
  });

  it("closes a line after a semicolon or a colon", () => {
    const p = paragraph(0, [
      "The short version is this:",
      "I started in finance,",
      "moved into operations;",
      "then I found the messy part.",
    ]);
    expect(spans(p)).toEqual([[0, 0], [1, 2], [3, 3]]);
  });

  it("keeps a paragraph without sentence punctuation on one line", () => {
    const p = paragraph(1, ["thanks for making the time", "and see you next week"]);
    expect(spans(p)).toEqual([[0, 1]]);
  });

  it("gives a one-group sentence its own line", () => {
    const p = paragraph(0, ["Not yet.", "We still need the numbers from finance,", "and the final sign-off."]);
    expect(spans(p)).toEqual([[0, 0], [1, 2]]);
  });

  it("does not end a line after a title abbreviation", () => {
    const p = paragraph(0, ["We asked Dr.", "Smith about the recovery.", "She said two weeks."]);
    expect(spans(p)).toEqual([[0, 1], [2, 2]]);
  });

  it("ends a line on a question or exclamation mark, before a closing quote too", () => {
    const p = paragraph(0, ["Why do some speakers sound convincing?", "He said “wait!”", "Then he left."]);
    expect(spans(p)).toEqual([[0, 0], [1, 1], [2, 2]]);
  });

  it("returns no lines for a paragraph without groups", () => {
    expect(sentenceLines(paragraph(0, []))).toEqual([]);
  });
});
