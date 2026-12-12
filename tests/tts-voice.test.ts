import { afterEach, describe, expect, it, vi } from "vitest";
import { hasCachedSpeech, synthesizeSpeech } from "@/lib/ai/mimo";
import { stubMimoFetch } from "./helpers/mimo-fetch";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function voiceOf(mimo: ReturnType<typeof stubMimoFetch>, index = 0): unknown {
  const init = mimo.fetchMock.mock.calls[index]?.[1];
  const body = JSON.parse(typeof init?.body === "string" ? init.body : "{}") as {
    audio?: { voice?: unknown };
  };
  return body.audio?.voice;
}

describe("reference voice selection", () => {
  it("sends the stable Mia default when the request names no voice", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = stubMimoFetch();

    await synthesizeSpeech({ text: "Default voice probe." });

    expect(voiceOf(mimo)).toBe("Mia");
  });

  it("sends the requested voice in canonical form", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = stubMimoFetch();

    await synthesizeSpeech({ text: "Requested voice probe.", voice: "milo" });

    expect(voiceOf(mimo)).toBe("Milo");
  });

  it("refuses an unknown voice instead of falling back", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    stubMimoFetch();

    await expect(synthesizeSpeech({ text: "Unknown voice probe.", voice: "Barry" })).rejects.toThrow(
      /Unknown TTS voice/,
    );
  });

  it("keeps cached clips and requests apart per voice", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = stubMimoFetch();
    const text = "Voice cache probe.";

    await synthesizeSpeech({ text, voice: "Milo" });

    expect(hasCachedSpeech(text, "Milo")).toBe(true);
    expect(hasCachedSpeech(text, "milo")).toBe(true);
    expect(hasCachedSpeech(text, "Dean")).toBe(false);
    // The default voice takes its own cache entry too.
    expect(hasCachedSpeech(text)).toBe(false);

    const calls = mimo.ttsCalls;
    await synthesizeSpeech({ text, voice: "Milo" });
    expect(mimo.ttsCalls).toBe(calls);

    await synthesizeSpeech({ text, voice: "Dean" });
    expect(mimo.ttsCalls).toBe(calls + 1);
    expect(hasCachedSpeech(text, "Dean")).toBe(true);
  });
});
