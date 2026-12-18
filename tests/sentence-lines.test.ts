import { describe, expect, it } from "vitest";
import { DEMO_SCORE } from "@/lib/demo";
import { sentenceLineKeysOf, sentenceLines } from "@/lib/score/sentence-lines";
import type { ParagraphScore, Score, ScoreGroup } from "@/lib/score/types";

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

  it("keeps the groups of one sentence together and starts a new line per sentence", () => {
    const lines = sentenceLines(
      paragraph(3, ["Most of us", "can write the words.", "The hard part", "is the delivery.", "Really?"]),
    );
    expect(lines).toEqual([
      { paragraphIndex: 3, startGroup: 0, endGroup: 1 },
      { paragraphIndex: 3, startGroup: 2, endGroup: 3 },
      { paragraphIndex: 3, startGroup: 4, endGroup: 4 },
    ]);
  });

  it("does not end a sentence at an abbreviation", () => {
    const lines = sentenceLines(paragraph(0, ["I met Dr.", "Smith and Mr. Lee", "at the U.S. office.", "Then we left."]));
    expect(lines).toEqual([
      { paragraphIndex: 0, startGroup: 0, endGroup: 2 },
      { paragraphIndex: 0, startGroup: 3, endGroup: 3 },
    ]);
  });

  it("closes the last sentence at the last group without final punctuation", () => {
    expect(sentenceLines(paragraph(1, ["no stop here", "and none here"]))).toEqual([
      { paragraphIndex: 1, startGroup: 0, endGroup: 1 },
    ]);
  });

  it("does not close a line at a sentence boundary inside a group", () => {
    expect(sentenceLines(paragraph(0, ["Yes. And then", "we went home."]))).toEqual([
      { paragraphIndex: 0, startGroup: 0, endGroup: 1 },
    ]);
  });

  it("handles closing quotes, ellipses and semicolons", () => {
    expect(
      sentenceLines(paragraph(0, ['She said "stop."', "Wait...", "We're here;", "we stay."])),
    ).toEqual([
      { paragraphIndex: 0, startGroup: 0, endGroup: 0 },
      { paragraphIndex: 0, startGroup: 1, endGroup: 1 },
      { paragraphIndex: 0, startGroup: 2, endGroup: 2 },
      { paragraphIndex: 0, startGroup: 3, endGroup: 3 },
    ]);
    // An ellipsis before a lowercase word continues the sentence.
    expect(sentenceLines(paragraph(0, ["Wait...", "we're here."]))).toEqual([
      { paragraphIndex: 0, startGroup: 0, endGroup: 1 },
    ]);
  });

  it("returns nothing for a paragraph with no groups", () => {
    expect(sentenceLines({ index: 0, text: "", groups: [], source: "ai" })).toEqual([]);
  });

  it("splits the demo score into its sentences", () => {
    const [intro, body] = DEMO_SCORE.paragraphs;
    expect(sentenceLines(intro)).toEqual([{ paragraphIndex: 0, startGroup: 0, endGroup: 1 }]);
    const lines = sentenceLines(body);
    expect(lines.at(-1)?.endGroup).toBe(body.groups.length - 1);
    expect(lines.length).toBeGreaterThanOrEqual(2);
    lines.slice(1).forEach((line, index) => expect(line.startGroup).toBe(lines[index].endGroup + 1));
  });
});

describe("sentenceLineKeysOf", () => {
  const score = {
    version: 1,
    paragraphs: [
      paragraph(0, ["So today,", "I'll show you", "how it works.", "It takes ten minutes,", "and anyone can learn it."]),
      paragraph(1, ["Second paragraph here."]),
    ],
  } as unknown as Score;

  it("counts a sentence line once when all three of its thought groups are skipped", () => {
    expect(sentenceLineKeysOf(score, ["0-0", "0-1", "0-2"])).toEqual(["0-0"]);
  });

  it("counts two lines when the skipped groups belong to two sentence lines", () => {
    expect(sentenceLineKeysOf(score, ["0-2", "0-3"])).toEqual(["0-0", "0-3"]);
  });

  it("keeps lines of different paragraphs apart", () => {
    expect(sentenceLineKeysOf(score, ["0-4", "1-0"])).toEqual(["0-3", "1-0"]);
  });

  it("throws for a group id outside the score", () => {
    expect(() => sentenceLineKeysOf(score, ["5-0"])).toThrow();
    expect(() => sentenceLineKeysOf(score, ["0-9"])).toThrow();
  });
});
