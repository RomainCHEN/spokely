import { describe, expect, it } from "vitest";
import {
  fallbackChunks,
  groupChunks,
  groupText,
  paragraphChunks,
  passageChunks,
  pauseGapMs,
  sentenceGroupChunks,
  type PlaybackChunk,
} from "@/lib/score/playback";
import type { ParagraphScore, Pause, ScoreGroup } from "@/lib/score/types";
import { estimateSeconds, PAUSE_SECONDS } from "@/lib/score/assemble";
import { fallbackGroups } from "@/lib/score/fallback";
import { speechUnits } from "@/lib/score/speech-units";
import { tokenizeScript } from "@/lib/score/tokenize";
import { comparableWords, maxClipSeconds } from "@/lib/speech-verify";
import { DEMO_SCORE } from "@/lib/demo";
import { prosodyFromGroup } from "@/lib/score/tts-prosody";
import { ttsLinkHints } from "@/lib/score/tts";
import { TTS_REQUEST_MAX } from "@/lib/speech";

describe("pause-aligned playback chunks", () => {
  it("keeps the canonical pause durations used by the score estimate", () => {
    expect(PAUSE_SECONDS).toEqual({ none: 0, micro: 0.22, breath: 0.65, beat: 1.5 });
    expect(pauseGapMs("none")).toBe(0);
    expect(pauseGapMs(undefined)).toBe(0);
    expect(pauseGapMs("micro")).toBe(220);
    expect(pauseGapMs("breath")).toBe(650);
    expect(pauseGapMs("beat")).toBe(1500);
  });

  it("merges groups across none/micro pauses and breaks only at breath/beat", () => {
    const chunks = DEMO_SCORE.paragraphs.flatMap((paragraph) => groupChunks(paragraph.groups, paragraph.index));

    // DEMO pauses: [micro, breath] and [breath, breath, micro, breath].
    expect(chunks.map((chunk) => chunk.text)).toEqual([
      "Hi, I'm Maya, and I'm a senior finance major at NYU.",
      "Most of us can write the words.",
      "The hard part is the delivery.",
      "We're not here to erase your accent; we're here to shape the line.",
    ]);
    expect(chunks.every((chunk) => chunk.pause === "breath")).toBe(true);
    expect(chunks.map((chunk) => chunk.paragraphIndex)).toEqual([0, 1, 1, 1]);
  });

  it("uses the last group's prosody and every group's link hints for a merged chunk", () => {
    const [first, second] = DEMO_SCORE.paragraphs[0].groups;
    const [chunk] = groupChunks([first, second], 0);

    expect(chunk.text).toBe(`${groupText(first)} ${groupText(second)}`);
    expect(chunk.prosody).toEqual(prosodyFromGroup(second));
    expect(chunk.hints).toEqual(ttsLinkHints([first, second]));
  });

  it("names the score lines each chunk reads, offset for a sentence group", () => {
    const chunks = DEMO_SCORE.paragraphs.flatMap((paragraph) => groupChunks(paragraph.groups, paragraph.index));
    // Paragraph 0's two groups merge across a micro pause; paragraph 1 has
    // [breath, breath, micro, breath].
    expect(chunks.map((chunk) => chunk.lineIds)).toEqual([["0-0", "0-1"], ["1-0"], ["1-1"], ["1-2", "1-3"]]);

    const unit = groupChunks(DEMO_SCORE.paragraphs[1].groups.slice(2), 1, 2);
    expect(unit.map((chunk) => chunk.lineIds)).toEqual([["1-2", "1-3"]]);

    // Without a paragraph there are no score lines to name.
    expect(groupChunks(DEMO_SCORE.paragraphs[0].groups).every((chunk) => chunk.lineIds?.length === 0)).toBe(true);
  });

  it("ends a merged chunk early rather than exceed the request cap", () => {
    const group = (word: string, pause: "micro" | "breath") => ({
      tokens: Array.from({ length: 30 }, (_, i) => ({ i, text: `${word}${i}`, stress: 1 as const })),
      nucleus: 29,
      tone: "fall" as const,
      pause,
    });
    const groups = [group("aa", "micro"), group("bb", "micro"), group("cc", "micro"), group("dd", "breath")];
    const chunks = groupChunks(groups);

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.text.length <= TTS_REQUEST_MAX)).toBe(true);
    expect(chunks.map((chunk) => chunk.text).join(" ")).toBe(groups.map(groupText).join(" "));
    expect(chunks[chunks.length - 1].pause).toBe("breath");
  });

  it("splits a defensively overlong group while keeping the edge prosody and pause", () => {
    const tokens = Array.from({ length: 80 }, (_, i) => ({
      i,
      text: `word${String(i).padStart(3, "0")}`,
      stress: (i === 79 ? 2 : 1) as 0 | 1 | 2,
    }));
    const chunks = groupChunks([
      {
        tokens,
        nucleus: 79,
        tone: "fall",
        pause: "breath",
      },
    ]);

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks[0].prosody?.nucleus).toEqual(["word079"]);
    expect(chunks[chunks.length - 1].pause).toBe("breath");
    expect(chunks.slice(1, -1).every((chunk) => chunk.pause === "none")).toBe(true);
  });
});

/** A group from plain words; the last word is the nucleus. */
function group(words: string[], pause: Pause): ScoreGroup {
  return {
    tokens: words.map((text, i) => ({ i, text, stress: (i === words.length - 1 ? 2 : 1) as 0 | 1 | 2 })),
    nucleus: words.length - 1,
    tone: "fall",
    pause,
  };
}

/** `count` nine-letter words, the last one optionally given its own ending. */
function filler(count: number, ending = ""): string[] {
  return Array.from({ length: count }, (_, i) => (i === count - 1 ? `abcdefghi${ending}` : "abcdefghi"));
}

function expectLossless(chunks: PlaybackChunk[], groups: ScoreGroup[]) {
  expect(chunks.map((chunk) => chunk.text).join(" ")).toBe(groups.map(groupText).join(" "));
}

describe("passage playback chunks", () => {
  it("sends a whole paragraph within the cap as one request with the last group's prosody and pause", () => {
    for (const paragraph of DEMO_SCORE.paragraphs) {
      const chunks = passageChunks(paragraph.groups, paragraph.index);
      const last = paragraph.groups[paragraph.groups.length - 1];

      expect(chunks).toEqual([
        {
          text: paragraph.groups.map(groupText).join(" "),
          paragraphIndex: paragraph.index,
          prosody: prosodyFromGroup(last),
          pause: last.pause,
          hints: ttsLinkHints(paragraph.groups),
          lineIds: paragraph.groups.map((_, index) => `${paragraph.index}-${index}`),
        },
      ]);
      expectLossless(chunks, paragraph.groups);
    }
  });

  it("packs whole sentences greedily when the paragraph is over the cap", () => {
    // Each sentence is two groups and 190 characters (99 + 1 + 90), so two fit
    // in a request (381) and a third (572) does not.
    const sentence = () => [group(filler(10), "micro"), group(filler(9, "."), "breath")];
    const sentences = Array.from({ length: 5 }, sentence);
    const groups = sentences.flat();
    const chunks = passageChunks(groups, 3);

    expect(sentences[0].map(groupText).join(" ").length).toBeLessThan(TTS_REQUEST_MAX / 2);
    expect(groups.map(groupText).join(" ").length).toBeGreaterThan(TTS_REQUEST_MAX);
    expect(chunks.map((chunk) => chunk.lineIds)).toEqual([
      ["3-0", "3-1", "3-2", "3-3"],
      ["3-4", "3-5", "3-6", "3-7"],
      ["3-8", "3-9"],
    ]);
    expect(chunks.every((chunk) => chunk.text.length <= TTS_REQUEST_MAX)).toBe(true);
    expect(chunks.every((chunk) => /\.$/.test(chunk.text))).toBe(true);
    expect(chunks[0].prosody).toEqual(prosodyFromGroup(groups[3]));
    expect(chunks[0].hints).toEqual(ttsLinkHints(groups.slice(0, 4)));
    expect(chunks.map((chunk) => chunk.pause)).toEqual(["breath", "breath", "breath"]);
    expectLossless(chunks, groups);
  });

  it("falls back to breath-group chunks for a single sentence over the cap", () => {
    const short = [group(["Hello", "there."], "breath")];
    // One 450-character sentence: the first two groups merge, the third does not fit.
    const long = [group(filler(15), "micro"), group(filler(15), "micro"), group(filler(15, "."), "breath")];
    const tail = [group(["Bye", "now."], "breath")];
    const groups = [...short, ...long, ...tail];
    const chunks = passageChunks(groups, 2);

    expect(long.map(groupText).join(" ").length).toBeGreaterThan(TTS_REQUEST_MAX);
    expect(chunks).toEqual([
      ...passageChunks(short, 2, 0),
      ...groupChunks(long, 2, 1),
      ...passageChunks(tail, 2, 4),
    ]);
    expect(chunks.map((chunk) => chunk.lineIds)).toEqual([["2-0"], ["2-1", "2-2"], ["2-3"], ["2-4"]]);
    expect(chunks.every((chunk) => chunk.text.length <= TTS_REQUEST_MAX)).toBe(true);
    expectLossless(chunks, groups);
  });

  it("splits at a beat pause that follows clause punctuation", () => {
    const groups = [
      group(["Wait", "for", "it,"], "beat"),
      group(["then", "go."], "breath"),
    ];
    const chunks = passageChunks(groups, 0);

    expect(chunks.map((chunk) => chunk.text)).toEqual(["Wait for it,", "then go."]);
    expect(chunks.map((chunk) => chunk.pause)).toEqual(["beat", "breath"]);
    expect(chunks.map((chunk) => chunk.lineIds)).toEqual([["0-0"], ["0-1"]]);
    expect(chunks[0].prosody).toEqual(prosodyFromGroup(groups[0]));
    expect(chunks[1].prosody).toEqual(prosodyFromGroup(groups[1]));
    expectLossless(chunks, groups);

    // A closing quote after the punctuation still counts.
    const quoted = passageChunks([group(["He", "said", "“stop.”"], "beat"), group(["Then", "left."], "breath")], 0);
    expect(quoted.map((chunk) => chunk.text)).toEqual(["He said “stop.”", "Then left."]);
  });

  it("does not split at a beat pause that follows a bare word", () => {
    const groups = [
      group(["Wait", "for", "it"], "beat"),
      group(["then", "go."], "breath"),
    ];
    const chunks = passageChunks(groups, 0);

    expect(chunks).toHaveLength(1);
    expect(chunks[0].text).toBe("Wait for it then go.");
    expect(chunks[0].lineIds).toEqual(["0-0", "0-1"]);
    expect(chunks[0].pause).toBe("breath");
    expectLossless(chunks, groups);
  });

  it("leaves micro and breath pauses inside a passage to the voice", () => {
    const groups = [
      group(["One,"], "micro"),
      group(["two."], "breath"),
      group(["Three,"], "breath"),
      group(["four."], "breath"),
    ];
    const chunks = passageChunks(groups, 0);

    expect(chunks.map((chunk) => chunk.text)).toEqual(["One, two. Three, four."]);
    expectLossless(chunks, groups);
  });

  it("does not treat an abbreviation as a sentence end", () => {
    // The first sentence is 380 characters. "I met Dr." would fit beside it
    // (390), but "I met Dr. Smith today." does not (403): "Dr." must not let
    // the second sentence be cut in two.
    const first = [group(filler(19), "micro"), group(filler(19, "."), "breath")];
    const second = [group(["I", "met", "Dr."], "micro"), group(["Smith", "today."], "breath")];
    const groups = [...first, ...second];
    const chunks = passageChunks(groups, 0);

    expect(first.map(groupText).join(" ").length).toBe(380);
    expect(chunks.map((chunk) => chunk.text)).toEqual([first.map(groupText).join(" "), "I met Dr. Smith today."]);
    expect(chunks.map((chunk) => chunk.lineIds)).toEqual([["0-0", "0-1"], ["0-2", "0-3"]]);
    expectLossless(chunks, groups);
  });

  it("names the right score lines when the groups start part-way into a paragraph", () => {
    const paragraph = DEMO_SCORE.paragraphs[1];
    const unit = paragraph.groups.slice(2);
    const chunks = passageChunks(unit, paragraph.index, 2);

    expect(chunks.map((chunk) => chunk.lineIds)).toEqual([["1-2", "1-3"]]);
    expectLossless(chunks, unit);

    const withBeat = [group(["Wait,"], "beat"), group(["go."], "breath")];
    expect(passageChunks(withBeat, 4, 5).map((chunk) => chunk.lineIds)).toEqual([["4-5"], ["4-6"]]);

    // Without a paragraph there are no score lines to name.
    expect(passageChunks(unit).every((chunk) => chunk.lineIds?.length === 0)).toBe(true);
    expect(passageChunks([])).toEqual([]);
  });

  it("gives the paragraph button and the full script the same request for a paragraph", () => {
    const fullScript = DEMO_SCORE.paragraphs.flatMap((paragraph) => passageChunks(paragraph.groups, paragraph.index));
    const request = (chunk: PlaybackChunk) => ({
      text: chunk.text,
      hints: chunk.hints,
      preset: DEMO_SCORE.preset,
      prosody: chunk.prosody,
    });

    DEMO_SCORE.paragraphs.forEach((paragraph, index) => {
      const button = passageChunks(paragraph.groups, paragraph.index);
      expect(button).toHaveLength(1);
      expect(fullScript[index]).toEqual(button[0]);
      expect(JSON.stringify(request(fullScript[index]))).toBe(JSON.stringify(request(button[0])));
    });
    expect(fullScript).toHaveLength(DEMO_SCORE.paragraphs.length);
    expectLossless(
      fullScript,
      DEMO_SCORE.paragraphs.flatMap((paragraph) => paragraph.groups),
    );
  });
});

/** The 71-word single paragraph whose full-script playback failed on 2026-12-12. */
const LONG_SCRIPT =
  "Hi, I'm Lin. I work in product design, and I've been building mobile apps for about six years. Most of my work is about making complex things feel simple. When I started, I was afraid of speaking in meetings. My manager told me to pick one idea and say it slowly. That advice changed everything for me. What do you think makes a good designer? I'd love to hear your thoughts.";

function longParagraph(): ParagraphScore {
  const tokens = tokenizeScript(LONG_SCRIPT).chunks.flatMap((chunk) => chunk.tokens);
  return { index: 0, paragraph: 0, text: LONG_SCRIPT, groups: fallbackGroups(tokens), source: "ai" };
}

/** The chunks the page's "Sentences 1–2" buttons request, built the way ScoreView builds them. */
function unitButtonChunks(paragraph: ParagraphScore): PlaybackChunk[] {
  return speechUnits(paragraph).flatMap((unit) =>
    passageChunks(paragraph.groups.slice(unit.startGroup, unit.endGroup + 1), paragraph.index, unit.startGroup),
  );
}

const capShare = (groups: ScoreGroup[]) =>
  estimateSeconds(groups) / maxClipSeconds(comparableWords(groups.map(groupText).join(" ")).length);

describe("paragraph playback chunks", () => {
  it("leaves a paragraph well under the clip-length cap as one request", () => {
    for (const paragraph of DEMO_SCORE.paragraphs) {
      expect(capShare(paragraph.groups)).toBeLessThan(0.85);
      expect(paragraphChunks(paragraph)).toEqual(passageChunks(paragraph.groups, paragraph.index));
      expect(paragraphChunks(paragraph)).toHaveLength(1);
    }
  });

  it("reads a paragraph near the cap as the same sentence groups the page's buttons play", () => {
    const paragraph = longParagraph();
    const chunks = paragraphChunks(paragraph);

    expect(capShare(paragraph.groups)).toBeGreaterThanOrEqual(0.85);
    expect(chunks).toEqual(unitButtonChunks(paragraph));
    expect(chunks).toEqual(sentenceGroupChunks(paragraph.groups, paragraph.index));
    expect(chunks.map((chunk) => chunk.lineIds)).toEqual([
      ["0-0", "0-1", "0-2", "0-3", "0-4"],
      ["0-5", "0-6", "0-7", "0-8", "0-9"],
      ["0-10", "0-11", "0-12"],
      ["0-13", "0-14"],
    ]);
    // Every piece of this paragraph is well under the cap the whole was close to.
    for (const chunk of chunks) {
      const ids = chunk.lineIds ?? [];
      const groups = paragraph.groups.filter((_, index) => ids.includes(`0-${index}`));
      expect(capShare(groups)).toBeLessThan(0.75);
    }
    expectLossless(chunks, paragraph.groups);
  });

  it("switches at 85% of the cap", () => {
    const sentences = (count: number) =>
      Array.from({ length: count }, () =>
        group(["One", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten."], "breath"),
      );
    const paragraph = (count: number): ParagraphScore => ({
      index: 2,
      paragraph: 2,
      text: sentences(count).map(groupText).join(" "),
      groups: sentences(count),
      source: "ai",
    });

    expect(capShare(paragraph(5).groups)).toBeCloseTo(0.8495, 3);
    expect(paragraphChunks(paragraph(5))).toHaveLength(1);
    expect(capShare(paragraph(6).groups)).toBeCloseTo(0.8685, 3);
    expect(paragraphChunks(paragraph(6)).map((chunk) => chunk.lineIds)).toEqual([
      ["2-0", "2-1"],
      ["2-2", "2-3"],
      ["2-4", "2-5"],
    ]);
  });

  it("keeps a short paragraph in one request however many pauses it carries", () => {
    const sentences = (count: number) =>
      Array.from({ length: count }, () => group(["We", "are", "here", "now."], "breath"));
    const paragraph = (count: number): ParagraphScore => ({
      index: 0,
      paragraph: 0,
      text: sentences(count).map(groupText).join(" "),
      groups: sentences(count),
      source: "ai",
    });

    // Six four-word sentences: 24 words, 3.9 s of pauses, 89% of the cap.
    expect(capShare(paragraph(6).groups)).toBeCloseTo(0.8885, 3);
    expect(paragraphChunks(paragraph(6))).toHaveLength(1);
    // Ten of them reach the word floor, and then the estimate decides.
    expect(paragraphChunks(paragraph(10)).map((chunk) => chunk.lineIds)).toEqual([
      ["0-0", "0-1"],
      ["0-2", "0-3"],
      ["0-4", "0-5"],
      ["0-6", "0-7"],
      ["0-8", "0-9"],
    ]);
  });
});

describe("fallback chunks for a withheld clip", () => {
  it("re-reads a paragraph clip as its sentence groups", () => {
    const paragraph = DEMO_SCORE.paragraphs[1];
    const [clip] = passageChunks(paragraph.groups, paragraph.index);

    expect(fallbackChunks(clip, paragraph)).toEqual([
      {
        text: "Most of us can write the words. The hard part is the delivery.",
        paragraphIndex: 1,
        prosody: prosodyFromGroup(paragraph.groups[1]),
        pause: "breath",
        hints: ttsLinkHints(paragraph.groups.slice(0, 2)),
        lineIds: ["1-0", "1-1"],
      },
      {
        text: "We're not here to erase your accent; we're here to shape the line.",
        paragraphIndex: 1,
        prosody: prosodyFromGroup(paragraph.groups[3]),
        pause: "breath",
        hints: ttsLinkHints(paragraph.groups.slice(2)),
        lineIds: ["1-2", "1-3"],
      },
    ]);
  });

  it("re-reads the long paragraph's clip as the sentence groups it is read as from the start", () => {
    const paragraph = longParagraph();
    const [clip] = passageChunks(paragraph.groups, paragraph.index);

    expect(fallbackChunks(clip, paragraph)).toEqual(paragraphChunks(paragraph));
  });

  it("re-reads a one-sentence clip as its breath groups, naming the right lines", () => {
    // One sentence, with the score's breath pause after the opening clause:
    // that is the only place left to cut inside a sentence. The pause sits on
    // the line before the break, so the first line ends a breath group.
    const sentence = [
      group(["When", "I", "started,"], "breath"),
      group(["I", "was", "afraid"], "none"),
      group(["of", "speaking", "in", "meetings."], "breath"),
    ];
    const groups = [...Array.from({ length: 7 }, (_, index) => group([`Earlier${index}.`], "breath")), ...sentence];
    const paragraph: ParagraphScore = {
      index: 4,
      paragraph: 4,
      text: groups.map(groupText).join(" "),
      groups,
      source: "ai",
    };
    const [clip] = passageChunks(sentence, 4, 7);

    expect(clip.lineIds).toEqual(["4-7", "4-8", "4-9"]);
    expect(fallbackChunks(clip, paragraph)).toEqual(groupChunks(sentence, 4, 7));
    expect(fallbackChunks(clip, paragraph).map((chunk) => chunk.lineIds)).toEqual([["4-7"], ["4-8", "4-9"]]);
  });

  it("cuts a two-sentence clip at its sentences even without a breath pause there", () => {
    // Sentence ends normally become `breath` pauses; a score stored before
    // that rule, or built by hand, can carry `none` instead.
    const groups = [group(["Alpha", "one."], "none"), group(["Beta", "two."], "none")];
    const paragraph: ParagraphScore = {
      index: 0,
      paragraph: 0,
      text: groups.map(groupText).join(" "),
      groups,
      source: "ai",
    };
    const [clip] = passageChunks(groups, 0);

    expect(clip.text).toBe("Alpha one. Beta two.");
    expect(fallbackChunks(clip, paragraph).map((chunk) => chunk.lineIds)).toEqual([["0-0"], ["0-1"]]);
  });

  it("re-reads a clip that covers the rest of a paragraph after a beat", () => {
    const groups = [
      group(["Wait,"], "beat"),
      group(["go."], "breath"),
      group(["Then", "we", "left."], "breath"),
      group(["We", "came", "back."], "breath"),
    ];
    const paragraph: ParagraphScore = {
      index: 0,
      paragraph: 0,
      text: groups.map(groupText).join(" "),
      groups,
      source: "ai",
    };
    const [, rest] = passageChunks(groups, 0);

    // The sentences after the beat are packed two to a group, as on the page.
    expect(rest.lineIds).toEqual(["0-1", "0-2", "0-3"]);
    expect(fallbackChunks(rest, paragraph).map((chunk) => chunk.lineIds)).toEqual([["0-1", "0-2"], ["0-3"]]);
  });

  it("has nothing smaller for a single line or for a breath group that already merges lines", () => {
    const paragraph = DEMO_SCORE.paragraphs[1];
    const [single] = passageChunks([paragraph.groups[0]], 1);
    expect(single.lineIds).toEqual(["1-0"]);
    expect(fallbackChunks(single, paragraph)).toEqual([]);

    // The two lines of DEMO_SCORE's first paragraph share a micro pause, so
    // one breath group already reads both.
    const [merged] = groupChunks(DEMO_SCORE.paragraphs[0].groups, 0);
    expect(merged.lineIds).toEqual(["0-0", "0-1"]);
    expect(fallbackChunks(merged, DEMO_SCORE.paragraphs[0])).toEqual([]);

    // A line split for length carries no line ids, and a clip that names
    // lines another paragraph does not have is left alone.
    expect(fallbackChunks({ text: "a line", lineIds: [] }, paragraph)).toEqual([]);
    expect(fallbackChunks({ ...merged, paragraphIndex: 9 }, DEMO_SCORE.paragraphs[0])).toEqual([]);
    expect(fallbackChunks({ ...merged, lineIds: ["0-0", "0-9"] }, DEMO_SCORE.paragraphs[0])).toEqual([]);
  });

  it("only ever returns pieces shorter than the clip they replace", () => {
    const paragraph = longParagraph();
    const clip = passageChunks(paragraph.groups, 0)[0];

    for (const piece of fallbackChunks(clip, paragraph)) {
      expect(piece.text.length).toBeLessThan(clip.text.length);
      expect(piece.text).not.toBe(clip.text);
    }
    for (const group of paragraph.groups) {
      const [line] = passageChunks([group], 0);
      expect(fallbackChunks(line, paragraph)).toEqual([]);
    }
  });
});
