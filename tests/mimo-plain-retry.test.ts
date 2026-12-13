import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/tts/route";
import {
  hasCachedSpeech,
  MAX_SYNTHESIS_ATTEMPTS,
  SpeechVerificationError,
  synthesizeSpeech,
  ttsStyleForPreset,
} from "@/lib/ai/mimo";
import type { TtsProsody } from "@/lib/score/tts-prosody";
import { longClip, stubMimoFetch, toneClip, ttsAudioResponse } from "./helpers/mimo-fetch";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const prosody: TtsProsody = { nucleus: ["nyu"], anchor: ["finance"], weak: ["and", "a"], tone: "fall", pause: "breath" };
const hints = ["and i'm", "major at"];

type Sent = { style: string; text: string };

function sentRequests(mimo: ReturnType<typeof stubMimoFetch>): Sent[] {
  return mimo.fetchMock.mock.calls
    .map(([, init]) => JSON.parse(typeof init?.body === "string" ? init.body : "{}"))
    .filter((body: { model?: string }) => !/asr/i.test(body.model ?? ""))
    .map((body: { messages: { content: string }[] }) => ({ style: body.messages[0].content, text: body.messages[1].content }));
}

const misread = "Something else entirely was said here.";

describe("plain request after a misread", () => {
  it("sends the styled request first and the plain one after a mismatch, and says so", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = stubMimoFetch({ heard: (n, said) => (n < 2 ? misread : said) });

    const text = "Plain retry probe order at NYU.";
    const result = await synthesizeSpeech({ text, hints, prosody, preset: "story" });

    const sent = sentRequests(mimo);
    expect(sent).toHaveLength(3);
    expect(sent[0].style).toContain("connect these word pairs");
    expect(sent[0].style).toContain("Give the strongest stress to: nyu.");
    for (const later of sent.slice(1)) {
      expect(later.style).toBe(ttsStyleForPreset("story"));
      expect(later.text).toBe(sent[0].text);
    }
    expect(result.attempts.map(({ outcome, request }) => [outcome, request])).toEqual([
      ["mismatch", "styled"],
      ["mismatch", "plain"],
      ["verified", "plain"],
    ]);
    expect(result.request).toBe("plain");
    expect(result.audio.equals(toneClip(2))).toBe(true);
  });

  it("drops the inline tags from the plain request's text", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = stubMimoFetch({ heard: (n) => (n === 0 ? misread : "Most of us can write the words.") });

    const tagged = "(emphasized) Most of us can write the words.";
    const result = await synthesizeSpeech({ text: tagged, fullLineProsody: true });

    expect(sentRequests(mimo).map((sent) => sent.text)).toEqual([tagged, "Most of us can write the words."]);
    expect(result.request).toBe("plain");
  });

  it("keeps the styled request after a synthesis or recognition failure", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = stubMimoFetch({
      tts: (n) => (n === 0 ? Response.json({ error: "busy" }, { status: 500 }) : ttsAudioResponse(toneClip(n))),
      heard: (n, said) => (n === 0 ? Response.json({ error: "asr down" }, { status: 503 }) : said),
    });

    const result = await synthesizeSpeech({ text: "Plain retry probe other failures.", hints, prosody });

    expect(result.attempts.map(({ outcome, request }) => [outcome, request])).toEqual([
      ["tts-failed", "styled"],
      ["asr-failed", "styled"],
      ["verified", "styled"],
    ]);
    expect(sentRequests(mimo).every((sent) => sent.style.includes("connect these word pairs"))).toBe(true);
    expect(result.request).toBe("styled");
  });

  it("sends the plain request after an over-long clip, without tags or prosody hints", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = stubMimoFetch({
      tts: (n) => ttsAudioResponse(n === 0 ? longClip() : toneClip(n)),
    });

    const tagged = "(emphasized) Plain retry probe too long.";
    const result = await synthesizeSpeech({ text: tagged, hints, prosody, preset: "story", fullLineProsody: true });

    const sent = sentRequests(mimo);
    expect(sent).toHaveLength(2);
    expect(sent[0].text).toBe(tagged);
    expect(sent[0].style).toContain("connect these word pairs");
    expect(sent[1].text).toBe("Plain retry probe too long.");
    expect(sent[1].style).toBe(ttsStyleForPreset("story"));
    expect(result.attempts.map(({ outcome, request }) => [outcome, request])).toEqual([
      ["too-long", "styled"],
      ["verified", "plain"],
    ]);
    expect(result.request).toBe("plain");
    expect(mimo.asrCalls).toBe(1);
    expect(hasCachedSpeech("Plain retry probe too long.", undefined, hints, "story", prosody)).toBe(false);
    expect(hasCachedSpeech(tagged, undefined, hints, "story", prosody, true)).toBe(true);
  });

  it("repeats the styled request after an over-long clip when the plain one would send the same body", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = stubMimoFetch({ tts: (n) => ttsAudioResponse(n === 0 ? longClip() : toneClip(n)) });

    const result = await synthesizeSpeech({ text: "Plain retry probe long, nothing to drop.", preset: "clear" });

    const [first, second] = sentRequests(mimo);
    expect(second).toEqual(first);
    expect(result.attempts.map(({ outcome, request }) => [outcome, request])).toEqual([
      ["too-long", "styled"],
      ["verified", "styled"],
    ]);
    expect(result.request).toBe("styled");
  });

  it("repeats the styled request when the plain one would send the same body", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = stubMimoFetch({ heard: (n, said) => (n === 0 ? misread : said) });

    const result = await synthesizeSpeech({ text: "Plain retry probe nothing to drop.", preset: "clear" });

    const [first, second] = sentRequests(mimo);
    expect(second).toEqual(first);
    expect(result.attempts.map((attempt) => attempt.request)).toEqual(["styled", "styled"]);
    expect(result.request).toBe("styled");
  });
});

describe("attempts set by the time budget", () => {
  function timedFetch(attemptMs: number) {
    return stubMimoFetch({
      tts: (n) => {
        vi.setSystemTime(Date.now() + attemptMs - 1_000);
        return ttsAudioResponse(toneClip(n));
      },
      heard: () => {
        vi.setSystemTime(Date.now() + 1_000);
        return misread;
      },
    });
  }

  it("runs a fourth attempt when 11 s attempts leave room, then stops at the budget", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = timedFetch(11_000);

    const failure = await synthesizeSpeech({ text: "Budget probe four.", hints, prosody }).catch((error) => error);

    // 33 s used leaves 17 s for a fourth; 44 s used leaves 6 s, under 12 s.
    expect(failure).toBeInstanceOf(SpeechVerificationError);
    expect((failure as SpeechVerificationError).attempts.map((attempt) => attempt.request)).toEqual([
      "styled",
      "plain",
      "plain",
      "plain",
    ]);
    expect(mimo.ttsCalls).toBe(4);
  });

  it("stops at the hard cap when attempts are fast", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = timedFetch(6_000);

    const failure = await synthesizeSpeech({ text: "Budget probe cap.", hints, prosody }).catch((error) => error);

    // 30 s used would still leave 20 s, but the cap ends the run.
    expect(failure).toBeInstanceOf(SpeechVerificationError);
    expect((failure as SpeechVerificationError).attempts).toHaveLength(MAX_SYNTHESIS_ATTEMPTS);
    expect((failure as SpeechVerificationError).providerCalls).toBe(2 * MAX_SYNTHESIS_ATTEMPTS);
    expect(mimo.ttsCalls).toBe(MAX_SYNTHESIS_ATTEMPTS);
  });
});

describe("plain clip cache", () => {
  it("serves a plain clip again as plain and never for other instructions", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = stubMimoFetch({ heard: (n, said) => (n === 0 ? misread : said) });

    const text = "Plain cache probe.";
    const first = await synthesizeSpeech({ text, hints, prosody, preset: "story" });
    expect(first.request).toBe("plain");
    expect(hasCachedSpeech(text, undefined, hints, "story", prosody)).toBe(true);

    const again = await synthesizeSpeech({ text, hints, prosody, preset: "story" });
    expect(again.cached).toBe(true);
    expect(again.request).toBe("plain");
    expect(again.audio.equals(first.audio)).toBe(true);
    expect(mimo.ttsCalls).toBe(2);

    // Same words, other instructions: neither the styled nor the plain clip applies.
    expect(hasCachedSpeech(text, undefined, hints, "story", { ...prosody, tone: "rise" })).toBe(false);
    expect(hasCachedSpeech(text, undefined, undefined, "story")).toBe(false);
  });

  it("marks a styled clip as styled in the route's response and a plain one as plain", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    stubMimoFetch({ heard: (n, said) => (n === 0 ? said : n === 1 ? misread : said) });
    const post = (text: string) =>
      POST(
        new NextRequest("http://localhost/api/tts", {
          method: "POST",
          headers: { "content-type": "application/json", "x-forwarded-for": "127.0.0.1" },
          body: JSON.stringify({ text, hints, prosody, preset: "story" }),
        }),
      );

    const styled = await post("Plain route probe one.");
    const plain = await post("Plain route probe two.");

    expect(styled.status).toBe(200);
    expect(styled.headers.get("X-Spokely-Request")).toBe("styled");
    expect(plain.status).toBe(200);
    expect(plain.headers.get("X-Spokely-Request")).toBe("plain");
  });
});
