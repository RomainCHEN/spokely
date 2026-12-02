import { readFileSync } from "node:fs";
import { vi } from "vitest";

/**
 * A fetch mock for MiMo that tells synthesis and speech-recognition requests
 * apart by the request body's model. By default recognition "hears" exactly
 * the text of the most recent synthesis request, so every clip verifies.
 */

type Init = { body?: unknown } | undefined;

function bodyOf(init: Init): { model?: string; messages?: { content?: unknown }[] } {
  try {
    return JSON.parse(typeof init?.body === "string" ? init.body : "{}");
  } catch {
    return {};
  }
}

export function isAsrRequest(init: Init): boolean {
  return /asr/i.test(bodyOf(init).model ?? "");
}

/** The text a synthesis request asked the voice to say. */
export function ttsTextOf(init: Init): string {
  const content = bodyOf(init).messages?.[1]?.content;
  return typeof content === "string" ? content : "";
}

const FIXTURES = new URL("../fixtures/", import.meta.url);

/**
 * Real 1 s MP3s (24 kHz mono, as MiMo returns) with different content, so a
 * test can tell which synthesis attempt's audio it got back. Clip n uses
 * tone n mod 3.
 */
export function toneClip(n: number): Buffer {
  return readFileSync(new URL(`tone-${["a", "b", "c"][n % 3]}.mp3`, FIXTURES));
}

/** A real 12 s MP3, longer than any text of a few words can need. */
export function longClip(): Buffer {
  return readFileSync(new URL("tone-12s.mp3", FIXTURES));
}

export function ttsAudioResponse(bytes: Uint8Array = toneClip(0)): Response {
  return Response.json({ choices: [{ message: { audio: { data: Buffer.from(bytes).toString("base64") } } }] });
}

export function asrResponse(transcript: string): Response {
  return Response.json({ choices: [{ message: { content: transcript } }] });
}

export interface MimoFetchOptions {
  /** Answers synthesis request n (0-based). Default: audio toneClip(n). */
  tts?: (n: number, init: Init) => Response | Promise<Response>;
  /**
   * Answers recognition request n with what was "heard". Return a Response
   * to send it as-is (e.g. an HTTP error). Default: the last synthesized text.
   */
  heard?: (n: number, lastText: string) => string | Response;
}

export function stubMimoFetch(options: MimoFetchOptions = {}) {
  let ttsCalls = 0;
  let asrCalls = 0;
  let lastText = "";
  const fetchMock = vi.fn(async (_url: unknown, init?: Init) => {
    if (isAsrRequest(init)) {
      const n = asrCalls;
      asrCalls += 1;
      const answer = options.heard ? options.heard(n, lastText) : lastText;
      return typeof answer === "string" ? asrResponse(answer) : answer;
    }
    const n = ttsCalls;
    ttsCalls += 1;
    lastText = ttsTextOf(init);
    return options.tts ? options.tts(n, init) : ttsAudioResponse(toneClip(n));
  });
  vi.stubGlobal("fetch", fetchMock);
  return {
    fetchMock,
    get ttsCalls() {
      return ttsCalls;
    },
    get asrCalls() {
      return asrCalls;
    },
  };
}
