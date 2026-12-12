import { afterEach, describe, expect, it, vi } from "vitest";
import { stubMimoFetch } from "./helpers/mimo-fetch";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
});

function voiceOf(mimo: ReturnType<typeof stubMimoFetch>, index = 0): unknown {
  const init = mimo.fetchMock.mock.calls[index]?.[1];
  const body = JSON.parse(typeof init?.body === "string" ? init.body : "{}") as {
    audio?: { voice?: unknown };
  };
  return body.audio?.voice;
}

async function defaultVoiceFor(configured: string) {
  vi.stubEnv("TTS_VOICE", configured);
  vi.stubEnv("MIMO_API_KEY", "test-key");
  vi.resetModules();
  // Installed before the import: the module resolves its default voice on load.
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const { synthesizeSpeech } = await import("@/lib/ai/mimo");
  const mimo = stubMimoFetch();
  await synthesizeSpeech({ text: "Configured voice probe." });
  return { voice: voiceOf(mimo), warn };
}

describe("TTS_VOICE configuration", () => {
  it("maps the legacy mimo_default value to Mia without failing", async () => {
    const { voice, warn } = await defaultVoiceFor("mimo_default");

    expect(voice).toBe("Mia");
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toMatch(/legacy/);
  });

  it("maps a case variant of the legacy value too", async () => {
    const { voice } = await defaultVoiceFor(" MIMO_DEFAULT ");

    expect(voice).toBe("Mia");
  });

  it("falls back to Mia and warns once for an unknown value", async () => {
    const { voice, warn } = await defaultVoiceFor("Barry");

    expect(voice).toBe("Mia");
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toMatch(/not one of Mia, Chloe, Milo, Dean/);
  });

  it("uses a valid override as the default voice", async () => {
    const { voice, warn } = await defaultVoiceFor("milo");

    expect(voice).toBe("Milo");
    expect(warn).not.toHaveBeenCalled();
  });
});
