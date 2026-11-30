import { afterEach, describe, expect, it, vi } from "vitest";
import { hasCachedSpeech, synthesizeSpeech, ttsStyleForPreset } from "@/lib/ai/mimo";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("preset TTS baselines", () => {
  it("varies the delivery clause by preset while keeping the phonetic core", () => {
    const natural = ttsStyleForPreset("natural");
    const clear = ttsStyleForPreset("clear");
    const story = ttsStyleForPreset("story");

    expect(natural).not.toBe(clear);
    expect(clear).not.toBe(story);
    for (const style of [natural, clear, story]) {
      expect(style).toContain("Dotted letter names like N.Y.U.");
      expect(style).not.toContain("Hyphenated letter names");
    }
    expect(ttsStyleForPreset("not-a-preset")).toBe(natural);
  });

  it("keeps cache entries distinct across presets", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({
        choices: [{ message: { audio: { data: Buffer.from("preset-audio").toString("base64") } } }],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const text = "Preset cache probe one.";
    await synthesizeSpeech({ text, preset: "clear" });

    expect(hasCachedSpeech(text, undefined, undefined, "clear")).toBe(true);
    expect(hasCachedSpeech(text, undefined, undefined, "story")).toBe(false);
  });
});
