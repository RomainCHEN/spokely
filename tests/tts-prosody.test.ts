import { afterEach, describe, expect, it, vi } from "vitest";
import { buildProsodyClause, prosodyFromGroup } from "@/lib/score/tts-prosody";
import { hasCachedSpeech, synthesizeSpeech } from "@/lib/ai/mimo";
import type { ScoreGroup } from "@/lib/score/types";

const group: ScoreGroup = {
  tokens: [
    { i: 0, text: "Most", stress: 1 },
    { i: 1, text: "of", stress: 0 },
    { i: 2, text: "us", stress: 0 },
    { i: 3, text: "can", stress: 1 },
    { i: 4, text: "write", stress: 1 },
    { i: 5, text: "the", stress: 0 },
    { i: 6, text: "words.", stress: 2 },
  ],
  nucleus: 6,
  anchor: 4,
  tone: "fall",
  pause: "breath",
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("prosodyFromGroup", () => {
  it("resolves nucleus, anchor, weak words, tone and pause from the score group", () => {
    expect(prosodyFromGroup(group)).toEqual({
      nucleus: ["words"],
      anchor: ["write"],
      weak: ["of", "us", "the"],
      tone: "fall",
      pause: "breath",
    });
  });

  it("builds a natural-language clause from the prosody payload", () => {
    const clause = buildProsodyClause(prosodyFromGroup(group));
    expect(clause).toContain("strongest stress to: words.");
    expect(clause).toContain("lighter secondary stress to: write");
    expect(clause).toContain("quickly and lightly, almost swallowed: of, us, the");
    expect(clause).toContain("falling pitch");
    expect(clause).toContain("natural breath");
  });
});

describe("prosody cache isolation", () => {
  it("does not reuse cached audio across different prosody or preset", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json({
          choices: [{ message: { audio: { data: Buffer.from("prosody-audio").toString("base64") } } }],
        }),
      ),
    );

    const text = "Most of us can write the words.";
    const prosody = prosodyFromGroup(group);
    await synthesizeSpeech({ text, preset: "clear", prosody });

    expect(hasCachedSpeech(text, undefined, undefined, "clear", prosody)).toBe(true);
    expect(hasCachedSpeech(text, undefined, undefined, "clear", { ...prosody, tone: "rise" })).toBe(false);
    expect(hasCachedSpeech(text, undefined, undefined, "story", prosody)).toBe(false);
  });
});
