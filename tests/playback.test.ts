import { describe, expect, it } from "vitest";
import { groupChunks, groupText, pauseGapMs } from "@/lib/score/playback";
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
