import { describe, expect, it } from "vitest";
import { groupChunks, groupText, pauseGapMs } from "@/lib/score/playback";
import { PAUSE_SECONDS } from "@/lib/score/assemble";
import { DEMO_SCORE } from "@/lib/demo";

describe("group-aligned playback chunks", () => {
  it("keeps the canonical pause durations used by the score estimate", () => {
    expect(PAUSE_SECONDS).toEqual({ none: 0, micro: 0.22, breath: 0.65, beat: 1.5 });
    expect(pauseGapMs("none")).toBe(0);
    expect(pauseGapMs(undefined)).toBe(0);
    expect(pauseGapMs("micro")).toBe(220);
    expect(pauseGapMs("breath")).toBe(650);
    expect(pauseGapMs("beat")).toBe(1500);
  });

  it("builds one chunk per breath group with its own prosody, pause and hints", () => {
    const groups = DEMO_SCORE.paragraphs.flatMap((paragraph) => paragraph.groups);
    const chunks = DEMO_SCORE.paragraphs.flatMap((paragraph) => groupChunks(paragraph.groups, paragraph.index));

    expect(chunks).toHaveLength(groups.length);
    chunks.forEach((chunk, index) => {
      expect(chunk.text).toBe(groupText(groups[index]));
      expect(chunk.prosody?.nucleus?.length).toBe(1);
      expect(chunk.pause).toBe(groups[index].pause);
      expect(Array.isArray(chunk.hints)).toBe(true);
    });
    expect(chunks.map((chunk) => chunk.text)).toContain("Most of us can write the words.");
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
