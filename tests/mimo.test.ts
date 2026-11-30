import { afterEach, describe, expect, it, vi } from "vitest";
import { hasCachedSpeech, hasInflightSpeech, synthesizeSpeech } from "@/lib/ai/mimo";

function audioResponse(): Response {
  return Response.json({
    choices: [{ message: { audio: { data: Buffer.from("fake-mp3-bytes").toString("base64") } } }],
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("synthesizeSpeech concurrency", () => {
  it("uses one upstream request for concurrent callers of the same text", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    let resolveFetch!: (response: Response) => void;
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const text = "Concurrent dedupe probe one.";
    const first = synthesizeSpeech({ text });
    const second = synthesizeSpeech({ text });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(hasInflightSpeech(text)).toBe(true);

    resolveFetch(audioResponse());
    const [a, b] = await Promise.all([first, second]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(a.audio.equals(b.audio)).toBe(true);
    expect([a.cached, b.cached].sort()).toEqual([false, true]);
    expect(hasCachedSpeech(text)).toBe(true);
    expect(hasInflightSpeech(text)).toBe(false);
  });

  it("does not cancel the shared upstream call when the first caller aborts", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    let resolveFetch!: (response: Response) => void;
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const text = "Concurrent dedupe probe two.";
    const controller = new AbortController();
    const aborted = synthesizeSpeech({ text, signal: controller.signal });
    const joined = synthesizeSpeech({ text });

    controller.abort();
    await expect(aborted).rejects.toMatchObject({ name: "AbortError" });
    expect(hasInflightSpeech(text)).toBe(true);

    resolveFetch(audioResponse());
    const result = await joined;
    expect(result.audio.length).toBeGreaterThan(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("clears the in-flight entry after a failed synthesis", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ error: "down" }, { status: 500 }))
      .mockResolvedValueOnce(Response.json({ error: "down" }, { status: 500 }))
      .mockResolvedValueOnce(audioResponse());
    vi.stubGlobal("fetch", fetchMock);

    const text = "Concurrent dedupe probe three.";
    await expect(synthesizeSpeech({ text })).rejects.toThrow(/MiMo 500/);
    expect(hasInflightSpeech(text)).toBe(false);

    const result = await synthesizeSpeech({ text });
    expect(result.audio.length).toBeGreaterThan(0);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});

describe("synthesizeSpeech acronym preprocessing", () => {
  it("spells acronyms out in the provider text without changing the caller's text", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const fetchMock = vi.fn().mockResolvedValue(audioResponse());
    vi.stubGlobal("fetch", fetchMock);

    const original = "We met at NYU today.";
    await synthesizeSpeech({ text: original });

    const calls = fetchMock.mock.calls as unknown as [string, { body?: string }][];
    const body = JSON.parse(calls[0]?.[1]?.body ?? "{}") as {
      messages?: { role?: string; content?: string }[];
    };
    expect(body.messages?.[1]?.content).toBe("We met at N.Y.U. today.");
    expect(original).toBe("We met at NYU today.");
  });
});
