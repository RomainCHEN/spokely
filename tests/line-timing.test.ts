import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_LINE_TIMING,
  estimateLineStarts,
  estimateSyllables,
  groupsForLines,
  lineIndexAt,
  proportionalLineStarts,
} from "@/lib/score/line-timing";
import type { Score, ScoreGroup } from "@/lib/score/types";

/** A group whose tokens are the words of `text`. Only the words matter to line timing. */
function group(text: string): ScoreGroup {
  return {
    tokens: text.split(" ").map((word, i) => ({ i, text: word, stress: 1 })),
    nucleus: 0,
    tone: "fall",
    pause: "none",
    confidence: 1,
  };
}

const BIAS = DEFAULT_LINE_TIMING.onsetBias;

describe("estimateSyllables", () => {
  it("counts vowel groups, drops a silent final e, and reads digits and acronyms aloud", () => {
    expect(estimateSyllables("the")).toBe(1);
    expect(estimateSyllables("delivery.")).toBe(4);
    expect(estimateSyllables("make,")).toBe(1);
    expect(estimateSyllables("table")).toBe(2);
    expect(estimateSyllables("NYU.")).toBe(3);
    expect(estimateSyllables("30")).toBe(3);
    expect(estimateSyllables("well-known")).toBe(2);
  });

  it("gives bare punctuation no syllables and any word at least one", () => {
    expect(estimateSyllables("—")).toBe(0);
    expect(estimateSyllables("hmm")).toBe(1);
  });
});

describe("estimateLineStarts", () => {
  const groups = [
    group("Thanks for making the time."),
    group("I'm Wei, and I lead product operations"),
    group("at a logistics company in Shenzhen."),
  ];

  it("returns nothing for no groups and 0 for one group", () => {
    expect(estimateLineStarts([], [], 3)).toEqual([]);
    expect(estimateLineStarts([group("Hello there.")], [{ start: 1, end: 2 }], 3)).toEqual([0]);
  });

  it("rejects a clip length that is not a positive number", () => {
    expect(() => estimateLineStarts(groups, [], 0)).toThrow(RangeError);
    expect(() => estimateLineStarts(groups, [], Number.NaN)).toThrow(RangeError);
    expect(() => proportionalLineStarts(groups, -1)).toThrow(RangeError);
  });

  it("falls back to the proportional estimate when the clip has no silence", () => {
    expect(estimateLineStarts(groups, [], 6)).toEqual(proportionalLineStarts(groups, 6));
  });

  it("starts at 0, never decreases, and stays inside the clip", () => {
    for (const silences of [[], [{ start: 1.2, end: 1.6 }], [{ start: 2.2, end: 2.6 }, { start: 3.1, end: 3.2 }]]) {
      const starts = estimateLineStarts(groups, silences, 6);
      expect(starts).toHaveLength(3);
      expect(starts[0]).toBe(0);
      starts.forEach((start, index) => {
        expect(start).toBeLessThanOrEqual(6);
        if (index) expect(start).toBeGreaterThanOrEqual(starts[index - 1]);
      });
    }
  });

  it("starts the next line where the silence at a sentence end ends", () => {
    const starts = estimateLineStarts(groups, [{ start: 1.25, end: 1.75 }], 6);
    expect(starts[1]).toBeCloseTo(1.75 + BIAS, 5);
  });

  it("snaps the breaks that end a sentence line, `;` and `:` included, and puts the others between them", () => {
    const two = [
      group("Hello and welcome, everyone."),
      group("Today we talk about speech rhythm;"),
      group("and how to read it aloud"),
      group("with a steady voice."),
    ];
    const silences = [{ start: 1.8, end: 2.4 }, { start: 5.0, end: 5.3 }];
    const starts = estimateLineStarts(two, silences, 8);
    expect(starts[1]).toBeCloseTo(2.4 + BIAS, 5);
    expect(starts[2]).toBeCloseTo(5.3 + BIAS, 5);
    // The break after "aloud" ends no line: it falls between its snapped neighbours.
    expect(starts[3]).toBeGreaterThan(starts[2]);
    expect(starts[3]).toBeLessThan(8);
  });

  it("does not snap a break inside a sentence line, even after a comma", () => {
    // "rhythm," ends a group but not a sentence line, so the 0.4 s silence after it is no anchor.
    const inside = [group("Hello and welcome, everyone."), group("Today we talk about speech rhythm,"), group("and how to read it aloud.")];
    const starts = estimateLineStarts(inside, [{ start: 1.8, end: 2.4 }, { start: 4.4, end: 4.8 }], 8);
    expect(starts[1]).toBeCloseTo(2.4 + BIAS, 5);
    expect(Math.abs(starts[2] - (4.8 + BIAS))).toBeGreaterThan(0.05);
  });

  it("leaves a silence inside a line unmatched when a sentence break has its own", () => {
    // The 0.2 s silence at 0.8 s is inside the first line; the break is at 1.9 to 2.5 s.
    const starts = estimateLineStarts(groups, [{ start: 0.8, end: 1.0 }, { start: 1.9, end: 2.5 }], 6);
    expect(starts[1]).toBeCloseTo(2.5 + BIAS, 5);
  });

  it("ignores a silence too far from any punctuated break", () => {
    const starts = estimateLineStarts(groups, [{ start: 5.7, end: 5.9 }], 6);
    expect(starts[1]).toBeLessThan(5);
  });

  it("does not move a break that has no punctuation onto a silence", () => {
    const unpunctuated = [group("We build"), group("the timing estimate")];
    const starts = estimateLineStarts(unpunctuated, [{ start: 0.5, end: 0.9 }], 2);
    expect(starts[1]).toBeLessThan(2);
    expect(starts[1]).toBeGreaterThan(0);
  });

  it("measures from the trimmed clip: a lead-in does not move the first start", () => {
    // The trimmed clip begins 0.05 s before the first word; silences are already relative to it.
    const starts = estimateLineStarts(groups, [{ start: 1.25, end: 1.75 }], 6);
    expect(starts[0]).toBe(0);
    expect(starts[1]).toBeGreaterThan(0.05);
  });

  it("keeps starts monotonic when silences crowd the end of the clip", () => {
    const starts = estimateLineStarts(groups, [{ start: 5.4, end: 5.7 }, { start: 5.75, end: 5.95 }], 6);
    starts.forEach((start, index) => {
      if (index) expect(start).toBeGreaterThanOrEqual(starts[index - 1]);
      expect(start).toBeLessThanOrEqual(6);
    });
  });

  it("handles a clip too short for the pauses it should hold", () => {
    const starts = estimateLineStarts(groups, [], 0.4);
    expect(starts[0]).toBe(0);
    expect(starts[2]).toBeLessThanOrEqual(0.4);
  });
});

describe("lineIndexAt", () => {
  const starts = [0, 2, 2, 5];
  it("names the last line that has started", () => {
    expect(lineIndexAt(starts, -1)).toBe(0);
    expect(lineIndexAt(starts, 0)).toBe(0);
    expect(lineIndexAt(starts, 1.99)).toBe(0);
    expect(lineIndexAt(starts, 2)).toBe(2);
    expect(lineIndexAt(starts, 4.9)).toBe(2);
    expect(lineIndexAt(starts, 5)).toBe(3);
    expect(lineIndexAt(starts, 99)).toBe(3);
  });

  it("answers 0 for a single line", () => {
    expect(lineIndexAt([0], 3)).toBe(0);
  });
});

describe("groupsForLines", () => {
  const score = {
    paragraphs: [
      { index: 2, groups: [group("one"), group("two")] },
      { index: 5, groups: [group("three")] },
    ],
  } as unknown as Score;

  it("maps line ids to the score's groups", () => {
    expect(groupsForLines(score, ["2-1", "5-0"])?.map((g) => g.tokens[0].text)).toEqual(["two", "three"]);
  });

  it("returns null when an id names no group", () => {
    expect(groupsForLines(score, ["2-0", "2-9"])).toBeNull();
    expect(groupsForLines(score, ["7-0"])).toBeNull();
  });
});

interface FixtureClip {
  id: string;
  groups: string[][];
  duration: number;
  silences: { start: number; end: number }[];
  /** Start of each group from the clip's Groq word timestamps. */
  truth: number[];
}

/** Silences measured by `analyzeSpeech` on real MiMo clips, and the Groq start of every line. */
const clips = JSON.parse(readFileSync(path.join(import.meta.dirname, "fixtures/line-timing.json"), "utf8")) as FixtureClip[];

const asGroups = (clip: FixtureClip) => clip.groups.map((words) => group(words.join(" ")));

describe("real clips", () => {
  const errors = (estimate: (clip: FixtureClip) => number[]) =>
    clips.flatMap((clip) => estimate(clip).map((start, index) => (index ? Math.abs(start - clip.truth[index]) : 0)).slice(1));

  it("places every line within half a second of its Groq start", () => {
    const snapped = errors((clip) => estimateLineStarts(asGroups(clip), clip.silences, clip.duration));
    expect(snapped).toHaveLength(12);
    expect(Math.max(...snapped)).toBeLessThanOrEqual(0.5);
  });

  it("is closer to the Groq starts than the proportional estimate", () => {
    const total = (values: number[]) => values.reduce((a, b) => a + b, 0);
    const snapped = errors((clip) => estimateLineStarts(asGroups(clip), clip.silences, clip.duration));
    const proportional = errors((clip) => proportionalLineStarts(asGroups(clip), clip.duration));
    expect(total(snapped)).toBeLessThan(total(proportional) * 0.6);
  });

  it("names the line being spoken for at least 90% of each clip", () => {
    for (const clip of clips) {
      const starts = estimateLineStarts(asGroups(clip), clip.silences, clip.duration);
      const step = 0.01;
      let correct = 0;
      let total = 0;
      for (let time = step / 2; time < clip.duration; time += step) {
        total += 1;
        if (lineIndexAt(starts, time) === lineIndexAt(clip.truth, time)) correct += 1;
      }
      expect(correct / total, clip.id).toBeGreaterThanOrEqual(0.9);
    }
  });
});

describe("sentence-line starts of a real clip", () => {
  // Paragraph 1 of the film script, read by the demo voice: four sentence
  // lines, one thought group each. The silences are what `analyzeSpeech`
  // measures on the clip; the starts come from CTC forced alignment of the
  // known text. "The hard part is the delivery." is expected at 2.06 s on the
  // speech clock. A 0.2 s silence inside the first sentence sits at 2.17 s and
  // the real 0.6 s pause at 2.79 s, 0.73 s further. With a first search window
  // of 1.5 s the short silence costs 0.11/1.5 + 0.5 * (1 - 0.2/0.6) = 0.40 and
  // the pause 0.73/1.5 = 0.49, so the short one won and the highlight left the
  // first sentence at 2.44 s, 1.33 s before the voice.
  const [maya] = JSON.parse(readFileSync(path.join(import.meta.dirname, "fixtures/line-timing-maya.json"), "utf8")) as FixtureClip[];

  it("starts every sentence line within 0.3 s of the voice", () => {
    const starts = estimateLineStarts(asGroups(maya), maya.silences, maya.duration);
    expect(maya.truth).toEqual([0.35, 3.77, 7.43, 10.55]);
    maya.truth.slice(1).forEach((truth, index) => expect(Math.abs(starts[index + 1] - truth)).toBeLessThanOrEqual(0.3));
  });

  it("does not move the highlight to the second sentence while the first is still being read", () => {
    const starts = estimateLineStarts(asGroups(maya), maya.silences, maya.duration);
    // The voice reads "...write the words." until 3.08 s and is silent until 3.69 s.
    expect(lineIndexAt(starts, 2.46)).toBe(0);
    expect(lineIndexAt(starts, 3.5)).toBe(0);
    expect(lineIndexAt(starts, 3.9)).toBe(1);
  });
});
