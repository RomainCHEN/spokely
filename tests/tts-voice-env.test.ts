import { afterEach, describe, expect, it, vi } from "vitest";
import { stubMimoFetch } from "./helpers/mimo-fetch";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("TTS_VOICE configuration", () => {
  it("fails at import when the override is outside the list", async () => {
    vi.stubEnv("TTS_VOICE", "Barry");
    vi.resetModules();

    await expect(import("@/lib/ai/mimo")).rejects.toThrow(
      /TTS_VOICE must be one of Mia, Chloe, Milo, Dean; got "Barry"/,
    );
  });

  it("fails at import rather than accepting mimo_default", async () => {
    vi.stubEnv("TTS_VOICE", "mimo_default");
    vi.resetModules();

    await expect(import("@/lib/ai/mimo")).rejects.toThrow(/TTS_VOICE must be one of/);
  });

  it("uses a valid override as the default voice", async () => {
    vi.stubEnv("TTS_VOICE", "milo");
    vi.stubEnv("MIMO_API_KEY", "test-key");
    vi.resetModules();
    const { synthesizeSpeech } = await import("@/lib/ai/mimo");
    const mimo = stubMimoFetch();

    await synthesizeSpeech({ text: "Configured voice probe." });

    const init = mimo.fetchMock.mock.calls[0]?.[1];
    const body = JSON.parse(typeof init?.body === "string" ? init.body : "{}") as {
      audio?: { voice?: unknown };
    };
    expect(body.audio?.voice).toBe("Milo");
  });
});
