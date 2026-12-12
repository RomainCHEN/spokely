import { afterEach, describe, expect, it, vi } from "vitest";
import {
  canStartAttempt,
  hasCachedSpeech,
  hasInflightSpeech,
  MAX_SYNTHESIS_ATTEMPTS,
  SpeechSynthesisError,
  SpeechVerificationError,
  synthesizeSpeech,
} from "@/lib/ai/mimo";
import { comparableWords, maxClipSeconds } from "@/lib/speech-verify";
import { longClip, stubMimoFetch, toneClip, ttsAudioResponse } from "./helpers/mimo-fetch";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("attempt time budget", () => {
  it("starts another attempt only when the time left covers one", () => {
    // The real failure: a 15.2 s first attempt used to block any retry.
    expect(canStartAttempt(15_200, 15_200)).toBe(true);
    // Typical attempts leave room for a third.
    expect(canStartAttempt(17_000, 9_000)).toBe(true);
    // 10 s left is less than the 12 s minimum estimate.
    expect(canStartAttempt(40_000, 8_000)).toBe(false);
    // 20 s left, but this request's attempts have been taking 21 s.
    expect(canStartAttempt(30_000, 21_000)).toBe(false);
  });

  it("retries after a slow first attempt instead of giving up", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = stubMimoFetch({
      tts: (n) => {
        vi.setSystemTime(Date.now() + (n === 0 ? 15_000 : 6_000));
        return ttsAudioResponse(toneClip(n));
      },
      heard: (n, said) => {
        vi.setSystemTime(Date.now() + 1_500);
        return n === 0 ? "Budget probe slow first wrong words." : said;
      },
    });

    const result = await synthesizeSpeech({ text: "Budget probe slow first." });

    expect(result.attempts.map((attempt) => attempt.outcome)).toEqual(["mismatch", "verified"]);
    expect(mimo.ttsCalls).toBe(2);
  });

  it("stops when the next attempt would not fit in the budget", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = stubMimoFetch({
      tts: () => {
        vi.setSystemTime(Date.now() + 18_000);
        return ttsAudioResponse();
      },
      heard: () => {
        vi.setSystemTime(Date.now() + 2_000);
        return "Something else entirely.";
      },
    });

    const failure = await synthesizeSpeech({ text: "Budget probe always slow." }).catch((error) => error);

    // 2 attempts × 20 s = 40 s used; 10 s left is less than one 20 s attempt.
    expect(failure).toBeInstanceOf(SpeechVerificationError);
    expect((failure as SpeechVerificationError).attempts).toHaveLength(2);
    expect(mimo.ttsCalls).toBe(2);
  });

  it("caps each provider request's timeout at the time left in the budget", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const timeouts: number[] = [];
    const realTimeout = AbortSignal.timeout.bind(AbortSignal);
    vi.spyOn(AbortSignal, "timeout").mockImplementation((ms: number) => {
      timeouts.push(ms);
      return realTimeout(ms);
    });
    stubMimoFetch({
      tts: () => {
        vi.setSystemTime(Date.now() + 19_000);
        return ttsAudioResponse();
      },
      heard: () => {
        vi.setSystemTime(Date.now() + 1_000);
        return "Something else entirely.";
      },
    });

    await synthesizeSpeech({ text: "Budget probe timeouts." }).catch(() => undefined);
    vi.restoreAllMocks();

    // Attempt 1: 20 s each. Attempt 2 starts at 20 s; its recognition call
    // starts at 39 s with 11 s left, so its timeout is 11 s, not 20 s.
    expect(timeouts).toEqual([20_000, 20_000, 20_000, 11_000]);
  });
});

const asrDown = () => Response.json({ error: "asr down" }, { status: 503 });

describe("synthesizeSpeech verification", () => {
  it("costs one synthesis and one recognition call when the first clip verifies", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = stubMimoFetch();
    const calls: number[] = [];

    const text = "Verify probe common case.";
    const result = await synthesizeSpeech({ text, onProviderCalls: (n) => calls.push(n) });

    expect(mimo.ttsCalls).toBe(1);
    expect(mimo.asrCalls).toBe(1);
    expect(result.providerCalls).toBe(2);
    expect(result.attempts.map((attempt) => attempt.outcome)).toEqual(["verified"]);
    await vi.waitFor(() => expect(calls).toEqual([2]));
    expect(hasCachedSpeech(text)).toBe(true);
  });

  it("retries a clip that says the wrong words and returns the first one that verifies", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = stubMimoFetch({
      heard: (n, said) => (n === 0 ? "Verify probe I am parroted retry." : said),
    });

    const text = "Verify probe retry.";
    const result = await synthesizeSpeech({ text });

    expect(mimo.ttsCalls).toBe(2);
    expect(mimo.asrCalls).toBe(2);
    expect(result.audio.equals(toneClip(1))).toBe(true);
    expect(result.attempts.map((attempt) => attempt.outcome)).toEqual(["mismatch", "verified"]);
    expect(result.attempts[0].errors).toBeGreaterThan(0);
    expect(result.providerCalls).toBe(4);
  });

  it("rejects a clip that runs far longer than its text, without asking recognition, and returns the next one", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    // A double read: recognition would report the text once, and verify it.
    const mimo = stubMimoFetch({
      tts: (n) => ttsAudioResponse(n === 0 ? longClip() : toneClip(n)),
    });
    const calls: number[] = [];

    const text = "I want to start with a question.";
    const result = await synthesizeSpeech({ text, onProviderCalls: (n) => calls.push(n) });

    expect(result.attempts.map((attempt) => attempt.outcome)).toEqual(["too-long", "verified"]);
    expect(result.attempts[0].seconds).toBeCloseTo(12.02, 1);
    expect(result.attempts[0].maxSeconds).toBe(maxClipSeconds(comparableWords(text).length));
    expect(result.audio.equals(toneClip(1))).toBe(true);
    expect(mimo.ttsCalls).toBe(2);
    // Only the second clip went to recognition.
    expect(mimo.asrCalls).toBe(1);
    expect(result.providerCalls).toBe(3);
    await vi.waitFor(() => expect(calls).toEqual([3]));
    expect(hasCachedSpeech(text)).toBe(true);
  });

  it("withholds the text after every attempt is too long, never caches a clip and asks recognition nothing", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = stubMimoFetch({ tts: () => ttsAudioResponse(longClip()) });
    const calls: number[] = [];

    const text = "The short version of my story is this:";
    const failure = await synthesizeSpeech({ text, onProviderCalls: (n) => calls.push(n) }).catch((error) => error);

    expect(failure).toBeInstanceOf(SpeechVerificationError);
    expect((failure as SpeechVerificationError).attempts.map((attempt) => attempt.outcome)).toEqual(
      Array(MAX_SYNTHESIS_ATTEMPTS).fill("too-long"),
    );
    expect((failure as SpeechVerificationError).providerCalls).toBe(MAX_SYNTHESIS_ATTEMPTS);
    expect(mimo.ttsCalls).toBe(MAX_SYNTHESIS_ATTEMPTS);
    expect(mimo.asrCalls).toBe(0);
    await vi.waitFor(() => expect(calls).toEqual([MAX_SYNTHESIS_ATTEMPTS]));
    expect(hasCachedSpeech(text)).toBe(false);
  });

  it("treats bytes that are not an MP3 as a failed synthesis attempt", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = stubMimoFetch({
      tts: (n) => ttsAudioResponse(n === 0 ? Buffer.from("not an mp3 at all") : toneClip(n)),
    });

    const result = await synthesizeSpeech({ text: "Verify probe unreadable audio." });

    expect(result.attempts.map((attempt) => attempt.outcome)).toEqual(["tts-failed", "verified"]);
    expect(result.attempts[0].error).toContain("not a readable MP3");
    expect(mimo.asrCalls).toBe(1);
    expect(result.providerCalls).toBe(3);
  });

  it("stops after the attempt limit, never caches the clip and reports every call", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = stubMimoFetch({ heard: () => "Something else entirely was said here." });
    const calls: number[] = [];

    const text = "Verify probe always wrong.";
    const failure = await synthesizeSpeech({ text, onProviderCalls: (n) => calls.push(n) }).catch((error) => error);

    expect(failure).toBeInstanceOf(SpeechVerificationError);
    expect((failure as SpeechVerificationError).attempts.map((attempt) => attempt.outcome)).toEqual(
      Array(MAX_SYNTHESIS_ATTEMPTS).fill("mismatch"),
    );
    expect(mimo.ttsCalls).toBe(MAX_SYNTHESIS_ATTEMPTS);
    expect(mimo.asrCalls).toBe(MAX_SYNTHESIS_ATTEMPTS);
    await vi.waitFor(() => expect(calls).toEqual([2 * MAX_SYNTHESIS_ATTEMPTS]));
    expect(hasCachedSpeech(text)).toBe(false);
    expect(hasInflightSpeech(text)).toBe(false);

    // A later request starts over rather than replaying a rejected clip.
    const retried = await synthesizeSpeech({ text }).catch((error) => error);
    expect(retried).toBeInstanceOf(SpeechVerificationError);
    expect(mimo.ttsCalls).toBe(2 * MAX_SYNTHESIS_ATTEMPTS);
  });

  it("counts a recognition outage against the same attempt limit and withholds the clip", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = stubMimoFetch({ heard: asrDown });

    const text = "Verify probe recognition down.";
    const failure = await synthesizeSpeech({ text }).catch((error) => error);

    expect(failure).toBeInstanceOf(SpeechVerificationError);
    expect((failure as SpeechVerificationError).attempts.map((attempt) => attempt.outcome)).toEqual(
      Array(MAX_SYNTHESIS_ATTEMPTS).fill("asr-failed"),
    );
    expect((failure as SpeechVerificationError).providerCalls).toBe(2 * MAX_SYNTHESIS_ATTEMPTS);
    expect(mimo.ttsCalls).toBe(MAX_SYNTHESIS_ATTEMPTS);
    expect(hasCachedSpeech(text)).toBe(false);
  });

  it("verifies a clip after a synthesis failure without exceeding the attempt limit", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = stubMimoFetch({
      tts: (n) => (n === 0 ? Response.json({ error: "busy" }, { status: 500 }) : ttsAudioResponse(toneClip(n))),
      heard: (n, said) => (n === 0 ? asrDown() : said),
    });

    const text = "Verify probe mixed failures.";
    const result = await synthesizeSpeech({ text });

    expect(result.attempts.map((attempt) => attempt.outcome)).toEqual(["tts-failed", "asr-failed", "verified"]);
    expect(result.audio.equals(toneClip(2))).toBe(true);
    expect(mimo.ttsCalls).toBe(3);
    expect(mimo.asrCalls).toBe(2);
    expect(result.providerCalls).toBe(5);
  });

  it("reports a provider outage as a synthesis error, not a verification failure", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = stubMimoFetch({ tts: () => Response.json({ error: "down" }, { status: 500 }) });

    const failure = await synthesizeSpeech({ text: "Verify probe outage." }).catch((error) => error);

    expect(failure).toBeInstanceOf(SpeechSynthesisError);
    expect(failure).not.toBeInstanceOf(SpeechVerificationError);
    expect((failure as SpeechSynthesisError).providerCalls).toBe(MAX_SYNTHESIS_ATTEMPTS);
    expect(mimo.asrCalls).toBe(0);
  });

  it("does not report provider calls for a cache hit or a joined in-flight call", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    stubMimoFetch();
    const calls: number[] = [];
    const report = (n: number) => calls.push(n);

    const text = "Verify probe accounting.";
    const [first, joined] = await Promise.all([
      synthesizeSpeech({ text, onProviderCalls: report }),
      synthesizeSpeech({ text, onProviderCalls: report }),
    ]);
    const hit = await synthesizeSpeech({ text, onProviderCalls: report });

    expect(first.providerCalls).toBe(2);
    expect(joined.providerCalls).toBe(0);
    expect(hit.providerCalls).toBe(0);
    await vi.waitFor(() => expect(calls).toEqual([2]));
  });

  it("still reports provider calls when the caller that started them aborts", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    let resolveTts!: (response: Response) => void;
    stubMimoFetch({
      tts: () =>
        new Promise<Response>((resolve) => {
          resolveTts = resolve;
        }),
    });
    const calls: number[] = [];
    const controller = new AbortController();

    const pending = synthesizeSpeech({
      text: "Verify probe abort.",
      signal: controller.signal,
      onProviderCalls: (n) => calls.push(n),
    });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });

    await vi.waitFor(() => expect(resolveTts).toBeTypeOf("function"));
    resolveTts(ttsAudioResponse());
    await vi.waitFor(() => expect(calls).toEqual([2]));
  });
});
