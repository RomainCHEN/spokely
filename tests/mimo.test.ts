import { afterEach, describe, expect, it, vi } from "vitest";
import { hasCachedSpeech, hasInflightSpeech, MAX_SYNTHESIS_ATTEMPTS, synthesizeSpeech } from "@/lib/ai/mimo";
import { stubMimoFetch, ttsAudioResponse, ttsTextOf } from "./helpers/mimo-fetch";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("synthesizeSpeech concurrency", () => {
  it("uses one upstream request for concurrent callers of the same text", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    let resolveTts!: (response: Response) => void;
    const mimo = stubMimoFetch({
      tts: () =>
        new Promise<Response>((resolve) => {
          resolveTts = resolve;
        }),
    });

    const text = "Concurrent dedupe probe one.";
    const first = synthesizeSpeech({ text });
    const second = synthesizeSpeech({ text });

    await vi.waitFor(() => expect(mimo.ttsCalls).toBe(1));
    expect(hasInflightSpeech(text)).toBe(true);

    resolveTts(ttsAudioResponse());
    const [a, b] = await Promise.all([first, second]);

    expect(mimo.ttsCalls).toBe(1);
    expect(mimo.asrCalls).toBe(1);
    expect(a.audio.equals(b.audio)).toBe(true);
    expect([a.cached, b.cached].sort()).toEqual([false, true]);
    expect(hasCachedSpeech(text)).toBe(true);
    expect(hasInflightSpeech(text)).toBe(false);
  });

  it("does not cancel the shared upstream call when the first caller aborts", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    let resolveTts!: (response: Response) => void;
    const mimo = stubMimoFetch({
      tts: () =>
        new Promise<Response>((resolve) => {
          resolveTts = resolve;
        }),
    });

    const text = "Concurrent dedupe probe two.";
    const controller = new AbortController();
    const aborted = synthesizeSpeech({ text, signal: controller.signal });
    const joined = synthesizeSpeech({ text });

    controller.abort();
    await expect(aborted).rejects.toMatchObject({ name: "AbortError" });
    expect(hasInflightSpeech(text)).toBe(true);

    await vi.waitFor(() => expect(mimo.ttsCalls).toBe(1));
    resolveTts(ttsAudioResponse());
    const result = await joined;
    expect(result.audio.length).toBeGreaterThan(0);
    expect(mimo.ttsCalls).toBe(1);
  });

  it("clears the in-flight entry after a failed synthesis", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = stubMimoFetch({
      tts: (n) => (n < MAX_SYNTHESIS_ATTEMPTS ? Response.json({ error: "down" }, { status: 500 }) : ttsAudioResponse()),
    });

    const text = "Concurrent dedupe probe three.";
    await expect(synthesizeSpeech({ text })).rejects.toThrow(/MiMo 500/);
    expect(hasInflightSpeech(text)).toBe(false);
    expect(mimo.ttsCalls).toBe(MAX_SYNTHESIS_ATTEMPTS);

    const result = await synthesizeSpeech({ text });
    expect(result.audio.length).toBeGreaterThan(0);
    expect(mimo.ttsCalls).toBe(MAX_SYNTHESIS_ATTEMPTS + 1);
  });
});

describe("synthesizeSpeech acronym preprocessing", () => {
  it("spells acronyms out in the provider text without changing the caller's text", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = stubMimoFetch();

    const original = "We met at NYU today.";
    await synthesizeSpeech({ text: original });

    const calls = mimo.fetchMock.mock.calls as unknown as [string, { body?: string }][];
    expect(ttsTextOf(calls[0]?.[1])).toBe("We met at N.Y.U. today.");
    expect(original).toBe("We met at NYU today.");
  });
});
