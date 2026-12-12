import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/tts/route";
import { DEMO_SCORE } from "@/lib/demo";
import { hasCachedSpeech, synthesizeSpeech } from "@/lib/ai/mimo";
import {
  FULL_LINE_TAG_PREFIX,
  fullLineText,
  stripFullLineTags,
  taggedGroupText,
} from "@/lib/score/full-line-prosody";
import { groupChunks, groupText, paragraphChunks, passageChunks } from "@/lib/score/playback";
import { ttsCacheKey } from "@/lib/score/tts";
import type { ScoreGroup } from "@/lib/score/types";
import { TTS_REQUEST_MAX } from "@/lib/speech";
import { stubMimoFetch } from "./helpers/mimo-fetch";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function plainParagraphText(groups: ScoreGroup[]): string {
  return groups.map(groupText).join(" ");
}

describe("full-line prosody request text (B1)", () => {
  it("tags the nucleus of every group except the request's last", () => {
    const paragraph = DEMO_SCORE.paragraphs[0];
    const [chunk] = paragraphChunks(paragraph, true);

    expect(chunk.text).toBe("Hi, I'm (emphasized) Maya, and I'm a senior finance major at NYU.");
    expect(stripFullLineTags(chunk.text)).toBe(plainParagraphText(paragraph.groups));
  });

  it("adds one tag per non-final group and leaves the final group's nucleus alone", () => {
    const paragraph = DEMO_SCORE.paragraphs[1];
    const [chunk] = paragraphChunks(paragraph, true);
    const tags = chunk.text.match(/\(emphasized\)/g) ?? [];

    expect(tags).toHaveLength(paragraph.groups.length - 1);
    expect(chunk.text).toContain("(emphasized) words.");
    expect(chunk.text).toContain("(emphasized) delivery.");
    expect(chunk.text).toContain("(emphasized) accent;");
    expect(chunk.text).not.toContain("(emphasized) line.");
    expect(stripFullLineTags(chunk.text)).toBe(plainParagraphText(paragraph.groups));
  });

  it("tags the non-final groups of each chunk, including a merged pair", () => {
    const paragraph = DEMO_SCORE.paragraphs[0];
    const [merged] = groupChunks(paragraph.groups, 0, 0, true);
    expect(merged.text).toBe("Hi, I'm (emphasized) Maya, and I'm a senior finance major at NYU.");
    expect(stripFullLineTags(merged.text)).toBe(plainParagraphText(paragraph.groups));

    // Paragraph 1 splits at each breath pause; only the last chunk merges a
    // pair, so only its first group is tagged. A one-group chunk is the
    // request's last group and stays untagged.
    const chunks = groupChunks(DEMO_SCORE.paragraphs[1].groups, 1, 0, true);
    expect(chunks.map((chunk) => chunk.text)).toEqual([
      "Most of us can write the words.",
      "The hard part is the delivery.",
      "We're not here to erase your (emphasized) accent; we're here to shape the line.",
    ]);
  });

  it("keeps the request text byte-identical when the option is off", () => {
    for (const paragraph of DEMO_SCORE.paragraphs) {
      const off = paragraphChunks(paragraph, false).map((chunk) => chunk.text);
      const omitted = paragraphChunks(paragraph).map((chunk) => chunk.text);
      expect(off).toEqual(omitted);
      expect(off.join(" ")).not.toContain("(emphasized)");
    }
  });

  it("counts tag characters toward the request cap", () => {
    const token = (word: string, i: number) => ({ i, text: word, stress: 1 as const });
    const groups: ScoreGroup[] = Array.from({ length: 30 }, (_, groupIndex) => ({
      tokens: Array.from({ length: 9 }, (_, i) => token(`abcdefgh${groupIndex}-${i}`, i)),
      nucleus: 8,
      tone: "fall",
      pause: "micro",
    }));
    const chunks = passageChunks(groups, 0, 0, true);

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.text.length <= TTS_REQUEST_MAX)).toBe(true);
    expect(chunks.map((chunk) => stripFullLineTags(chunk.text)).join(" ")).toBe(plainParagraphText(groups));
  });

  it("builds text from the same tag grammar in both helpers", () => {
    const group = DEMO_SCORE.paragraphs[0].groups[0];
    expect(taggedGroupText(group)).toContain(`${FULL_LINE_TAG_PREFIX}Maya,`);
    expect(fullLineText([group])).toBe(groupText(group));
  });
});

describe("full-line prosody cache and verification", () => {
  it("keys a tagged clip apart from the same text with the option off", () => {
    const tagged = "(emphasized) Most of us can write the words.";
    const clean = "Most of us can write the words.";

    expect(ttsCacheKey({ text: tagged }, undefined, "clear", "Mia")).not.toBe(
      ttsCacheKey({ text: clean }, undefined, "clear", "Mia"),
    );
  });

  it("checks the transcript against the words without the tags", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = stubMimoFetch({ heard: () => "Most of us can write the words." });

    const tagged = "(emphasized) Most of us can write the words.";
    const result = await synthesizeSpeech({ text: tagged, fullLineProsody: true });

    expect(result.audio.length).toBeGreaterThan(0);
    expect(mimo.asrCalls).toBe(1);
    expect(hasCachedSpeech(tagged, undefined, undefined, undefined, undefined, true)).toBe(true);
    expect(hasCachedSpeech(tagged, undefined, undefined, undefined, undefined, false)).toBe(false);
  });

  it("accepts the option through the TTS route", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    stubMimoFetch({ heard: () => "Voice route probe." });
    const request = new NextRequest("http://localhost/api/tts", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "127.0.0.1" },
      body: JSON.stringify({ text: "(emphasized) Voice route probe.", fullLineProsody: true }),
    });

    const response = await POST(request);

    expect(response.status).toBe(200);
  });
});
