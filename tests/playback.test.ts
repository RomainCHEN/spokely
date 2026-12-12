import { describe, expect, it } from "vitest";
import { groupChunks, groupText, passageChunks, pauseGapMs, type PlaybackChunk } from "@/lib/score/playback";
import type { Pause, ScoreGroup } from "@/lib/score/types";
import { PAUSE_SECONDS } from "@/lib/score/assemble";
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
    // Two groups fit in a request (139 + 1 + 1 + 139), three do not. The comma
    // after the first group is voice-facing; the second group ends the request.
    expect(chunks.map((chunk) => chunk.text)).toEqual([
      `${groupText(groups[0])}, ${groupText(groups[1])}`,
      `${groupText(groups[2])}, ${groupText(groups[3])}`,
    ]);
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

/**
 * The requests carry the page's text character for character. The only
 * difference allowed is a comma the request has where the page has none (a
 * voice-facing comma); a comma the page already has must survive in the
 * request, so a lost one fails here. The rules that decide where a comma is
 * added have their own tests.
 */
function expectLossless(chunks: PlaybackChunk[], groups: ScoreGroup[]) {
  const page = groups.map(groupText).join(" ");
  const request = chunks.map((chunk) => chunk.text).join(" ");
  let kept = "";
  let at = 0;
  for (const character of request) {
    if (character === page[at]) {
      kept += character;
      at += 1;
    } else if (character === "," && page[at] !== ",") {
      // A voice-facing comma: the page has no comma at this place.
    } else {
      kept += character;
      break;
    }
  }
  expect(kept).toBe(page);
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
    // in a request (382 with the comma after the first group) and a third (574)
    // does not.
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
    // The first sentence is 380 characters, 381 with the voice-facing comma
    // after its first group. "I met Dr." would fit beside it (390), but
    // "I met Dr. Smith today." does not (404): "Dr." must not let the second
    // sentence be cut in two.
    const first = [group(filler(19), "micro"), group(filler(19, "."), "breath")];
    const second = [group(["I", "met", "Dr."], "micro"), group(["Smith", "today."], "breath")];
    const groups = [...first, ...second];
    const chunks = passageChunks(groups, 0);

    expect(first.map(groupText).join(" ").length).toBe(380);
    expect(chunks.map((chunk) => chunk.text)).toEqual([
      `${groupText(first[0])}, ${groupText(first[1])}`,
      "I met Dr. Smith today.",
    ]);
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

describe("voice-facing commas", () => {
  const texts = (chunks: PlaybackChunk[]) => chunks.map((chunk) => chunk.text);
  const pageText = (groups: ScoreGroup[]) => groups.map(groupText).join(" ");

  it("adds a comma where the score pauses and the script has no punctuation", () => {
    const groups = [group(["kind", "of", "work"], "micro"), group(["at", "a", "larger", "scale."], "breath")];

    expect(texts(passageChunks(groups, 3))).toEqual(["kind of work, at a larger scale."]);
    expect(texts(groupChunks(groups, 3))).toEqual(["kind of work, at a larger scale."]);

    const breaths = [group(["the", "delivery"], "breath"), group(["was", "one", "thing."], "breath")];
    expect(texts(passageChunks(breaths, 0))).toEqual(["the delivery, was one thing."]);

    // A comma the page already has stays in the request beside the added one.
    const withPageComma = [
      group(["kind", "of", "work"], "micro"),
      group(["at", "a", "larger", "scale,"], "breath"),
      group(["and", "so", "on."], "breath"),
    ];
    const passage = passageChunks(withPageComma, 0);
    expect(texts(passage)).toEqual(["kind of work, at a larger scale, and so on."]);
    expectLossless(passage, withPageComma);
    // Breath-group chunks end at the breath, so the page's comma ends a request.
    const breathGroups = groupChunks(withPageComma, 0);
    expect(texts(breathGroups)).toEqual(["kind of work, at a larger scale,", "and so on."]);
    expectLossless(breathGroups, withPageComma);
  });

  it("leaves the page's tokens untouched", () => {
    const groups = [group(["kind", "of", "work"], "micro"), group(["at", "a", "larger", "scale."], "breath")];
    const before = structuredClone(groups);
    const chunks = [...passageChunks(groups, 0), ...groupChunks(groups, 0)];

    expect(groups).toEqual(before);
    expect(pageText(groups)).toBe("kind of work at a larger scale.");
    expect(chunks.map((chunk) => chunk.text.replace(/,/g, ""))).toEqual([pageText(groups), pageText(groups)]);

    const demo = structuredClone(DEMO_SCORE.paragraphs.flatMap((paragraph) => paragraph.groups));
    DEMO_SCORE.paragraphs.forEach((paragraph) => passageChunks(paragraph.groups, paragraph.index));
    expect(DEMO_SCORE.paragraphs.flatMap((paragraph) => paragraph.groups)).toEqual(demo);
  });

  it("adds none where the script already ends on punctuation", () => {
    for (const ending of [",", ".", ";", ":", "!", "?", "…", "—", "–", "-", ".”", ",”", "…)"]) {
      const groups = [group(["one", `two${ending}`], "micro"), group(["three", "four."], "breath")];
      for (const chunks of [passageChunks(groups, 0), groupChunks(groups, 0)]) {
        expect(texts(chunks)).toEqual([`one two${ending} three four.`]);
        expectLossless(chunks, groups);
      }
    }
  });

  it("adds none where the next group opens with the punctuation of the pause", () => {
    // The mark belongs to the next group, so the boundary is already punctuated.
    for (const opening of ["—", "–", "-", "…", ")", "”", ",", ".", ";", ":", "!", "?", "'", '"']) {
      const groups = [
        group(["Prosody", "was", "part", "of", "the", "answer"], "micro"),
        group([opening, "not", "the", "whole", "answer."], "breath"),
      ];
      expect(texts(passageChunks(groups, 0))).toEqual([`Prosody was part of the answer ${opening} not the whole answer.`]);
    }

    // An opening curly quote does not mark a pause.
    const quoted = [group(["he", "said"], "micro"), group(["“hello”", "and", "left."], "breath")];
    expect(texts(passageChunks(quoted, 0))).toEqual(["he said, “hello” and left."]);

    // A straight quote is read as a closing quote, as in endsWithPunctuation.
    const straight = [group(["he", "said"], "micro"), group(['"hello"', "and", "left."], "breath")];
    expect(texts(passageChunks(straight, 0))).toEqual(['he said "hello" and left.']);
  });

  it("adds none after a none or a beat pause", () => {
    const groups = [
      group(["one"], "none"),
      group(["two"], "beat"),
      group(["three"], "micro"),
      group(["four."], "breath"),
    ];
    expect(texts(passageChunks(groups, 0))).toEqual(["one two three, four."]);
    // A beat after a bare word ends the breath-group chunk without a comma.
    expect(texts(groupChunks(groups, 0))).toEqual(["one two", "three, four."]);
  });

  it("adds none after an abbreviation", () => {
    for (const abbreviation of ["Dr", "Dr.", "Mr", "Ms.", "St", "etc", "vs", "e.g"]) {
      const groups = [group(["I", "met", abbreviation], "micro"), group(["Smith", "today."], "breath")];
      expect(texts(passageChunks(groups, 0))).toEqual([`I met ${abbreviation} Smith today.`]);
    }
  });

  it("adds one after a possessive apostrophe and after a closing quote", () => {
    const possessive = [group(["the", "clients’"], "micro"), group(["feedback", "matters."], "breath")];
    expect(texts(passageChunks(possessive, 0))).toEqual(["the clients’, feedback matters."]);

    const quoted = [group(["he", "said", "“hello”"], "breath"), group(["and", "left."], "breath")];
    expect(texts(passageChunks(quoted, 0))).toEqual(["he said “hello”, and left."]);
  });

  it("adds none at the end of a request", () => {
    // The only group, the last group of a passage, the group before a beat
    // split and the group before a cut at the request cap all end a request.
    expect(texts(passageChunks([group(["one", "two"], "micro")], 0))).toEqual(["one two"]);
    expect(texts(passageChunks([group(["one", "two"], "micro"), group(["three", "four"], "breath")], 0))).toEqual([
      "one two, three four",
    ]);
    expect(texts(passageChunks([group(["Wait", "for", "it,"], "beat"), group(["then", "go"], "micro")], 0))).toEqual([
      "Wait for it,",
      "then go",
    ]);
    expect(texts(groupChunks([group(["one", "two"], "breath"), group(["three", "four"], "micro")], 0))).toEqual([
      "one two",
      "three four",
    ]);

    // A 198-character group, a 200-character group and a 7-character sentence:
    // the first sentence is exactly 400 with its comma, so the cut falls before
    // the last sentence and not inside the first one.
    const capped = [
      group([...filler(19), "abcdefgh"], "micro"),
      group(filler(20, "."), "breath"),
      group(["Bye", "now"], "micro"),
    ];
    expect(texts(passageChunks(capped, 0))).toEqual([`${groupText(capped[0])}, ${groupText(capped[1])}`, "Bye now"]);
  });

  it("counts the comma against the request cap", () => {
    const groups = [group([...filler(19), "abcdefgh"], "micro"), group(filler(20, "."), "breath")];
    // 399 characters on the page, 400 with the comma: one request, at the cap.
    expect(pageText(groups)).toHaveLength(TTS_REQUEST_MAX - 1);
    expect(texts(passageChunks(groups, 0))).toEqual([`${groupText(groups[0])}, ${groupText(groups[1])}`]);
    expect(texts(groupChunks(groups, 0))).toEqual([`${groupText(groups[0])}, ${groupText(groups[1])}`]);

    // One character more and the comma takes the request over the cap.
    const longer = [group(filler(20), "micro"), group(filler(20, "."), "breath")];
    expect(pageText(longer)).toHaveLength(TTS_REQUEST_MAX);
    for (const chunks of [passageChunks(longer, 0), groupChunks(longer, 0)]) {
      expect(texts(chunks)).toEqual([groupText(longer[0]), groupText(longer[1])]);
      expect(chunks.every((chunk) => chunk.text.length <= TTS_REQUEST_MAX)).toBe(true);
    }
  });
});
