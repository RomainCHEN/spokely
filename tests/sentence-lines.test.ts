import { describe, expect, it } from "vitest";
import { DEMO_SCORE } from "@/lib/demo";
import { sentenceLines } from "@/lib/score/sentence-lines";
import type { ParagraphScore, ScoreGroup } from "@/lib/score/types";

function group(text: string): ScoreGroup {
  return {
    tokens: text.split(" ").map((word, i) => ({ i, text: word, stress: 1 })),
    nucleus: 0,
    tone: "fall",
    pause: "micro",
  };
}

function paragraph(index: number, groups: string[]): ParagraphScore {
  return { index, text: groups.join(" "), groups: groups.map(group), source: "ai" };
}

describe("sentenceLines", () => {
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

  it("keeps a boundary inside a group with the group it falls in", () => {
    expect(sentenceLines(paragraph(0, ["Yes. And then", "we went home."]))).toEqual([
      { paragraphIndex: 0, startGroup: 0, endGroup: 0 },
      { paragraphIndex: 0, startGroup: 1, endGroup: 1 },
    ]);
  });

  it("handles closing quotes, ellipses and semicolons", () => {
    expect(
      sentenceLines(paragraph(0, ['She said "stop."', "Wait...", "We're here;", "we stay."])),
    ).toEqual([
      { paragraphIndex: 0, startGroup: 0, endGroup: 0 },
      { paragraphIndex: 0, startGroup: 1, endGroup: 1 },
      { paragraphIndex: 0, startGroup: 2, endGroup: 3 },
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
