import { createHash } from "node:crypto";
import { transcribeSpeech } from "@/lib/ai/mimo-asr";
import { mp3Seconds } from "@/lib/audio-duration";
import { normalizeTtsText } from "@/lib/speech";
import { comparableWords, compareTranscript, maxClipSeconds } from "@/lib/speech-verify";
import { isPresetId, type PresetId } from "@/lib/score/presets";
import { stripFullLineTags } from "@/lib/score/full-line-prosody";
import { buildProsodyClause, type TtsProsody } from "@/lib/score/tts-prosody";
import { DEFAULT_TTS_VOICE, normalizeTtsVoice, TTS_VOICE_IDS, type TtsVoice } from "@/lib/voices";

export { DEFAULT_TTS_VOICE, TTS_VOICES, TTS_VOICE_IDS, normalizeTtsVoice } from "@/lib/voices";
export type { TtsVoice, TtsVoiceGender, TtsVoiceMeta } from "@/lib/voices";

export interface TtsOptions {
  text: string;
  voice?: string;
  style?: string;
  hints?: string[];
  preset?: string;
  prosody?: TtsProsody;
  /**
   * `text` carries the B1 inline tag `(emphasized)` before non-final groups'
   * nuclei. The tags direct the voice but are removed before the transcript
   * check and the length cap, which compare the words the listener should
   * hear. Off by default.
   */
  fullLineProsody?: boolean;
  signal?: AbortSignal;
  /**
   * Called once with the number of provider requests (synthesis + speech
   * recognition) this call started, when that work settles. Called even if
   * this caller aborts, and never for a cache hit or a joined in-flight call.
   */
  onProviderCalls?: (calls: number) => void;
}

export interface VerificationAttempt {
  outcome: "verified" | "mismatch" | "too-long" | "asr-failed" | "tts-failed";
  /** Word errors between the sent text and the transcript (verified/mismatch). */
  errors?: number;
  similarity?: number;
  /** Length of the returned clip in seconds (too-long). */
  seconds?: number;
  /** The longest clip the text allows, in seconds (too-long). */
  maxSeconds?: number;
  /** What speech recognition heard (verified/mismatch). Contains script text. */
  heard?: string;
  error?: string;
}

export interface TtsResult {
  audio: Buffer;
  contentType: string;
  cached: boolean;
  latencyMs: number;
  /** Provider requests this call started; 0 for a cache hit or joined call. */
  providerCalls: number;
  /** Synthesis attempts behind this clip; empty for a cache hit or joined call. */
  attempts: VerificationAttempt[];
}

interface SpeechAudio {
  audio: Buffer;
  contentType: string;
}

interface SynthesizedClip extends SpeechAudio {
  seconds: number;
}

interface VerifiedSpeech extends SpeechAudio {
  providerCalls: number;
  attempts: VerificationAttempt[];
}

/** Synthesis attempts per clip; each one is checked by speech recognition. */
export const MAX_SYNTHESIS_ATTEMPTS = 3;
/**
 * Total time all attempts for one clip may use. The route's maxDuration is
 * 60 s and the client gives up at 60 s, so this leaves 10 s for parsing the
 * request, sending the clip and network time.
 */
export const SYNTHESIS_BUDGET_MS = 50_000;
/**
 * The least time a new attempt is assumed to need. Measured on 2026-12-01:
 * one synthesis + one recognition call took 5.6–11.3 s (median 8.1 s), so
 * 12 s covers the slowest seen. If an earlier attempt in the same request was
 * slower, that slower time is used instead.
 */
export const MIN_ATTEMPT_ESTIMATE_MS = 12_000;

/**
 * Whether another attempt should start: only if the time left in the budget
 * covers the expected length of one more attempt. One slow attempt no longer
 * uses up the retries on its own, as a flat cutoff did.
 */
export function canStartAttempt(elapsedMs: number, slowestAttemptMs: number): boolean {
  const remaining = SYNTHESIS_BUDGET_MS - elapsedMs;
  return remaining >= Math.max(MIN_ATTEMPT_ESTIMATE_MS, slowestAttemptMs);
}

/**
 * Every synthesis attempt that returned audio failed the transcript check,
 * or the check itself could not run. The audio was neither cached nor
 * returned.
 */
export class SpeechVerificationError extends Error {
  readonly attempts: VerificationAttempt[];
  readonly providerCalls: number;

  constructor(attempts: VerificationAttempt[], providerCalls: number) {
    super(`Synthesized audio failed verification on all ${attempts.length} attempts`);
    this.name = "SpeechVerificationError";
    this.attempts = attempts;
    this.providerCalls = providerCalls;
  }
}

/** Every synthesis attempt failed at the provider; no audio came back. */
export class SpeechSynthesisError extends Error {
  readonly attempts: VerificationAttempt[];
  readonly providerCalls: number;

  constructor(message: string, attempts: VerificationAttempt[], providerCalls: number) {
    super(message);
    this.name = "SpeechSynthesisError";
    this.attempts = attempts;
    this.providerCalls = providerCalls;
  }
}

function providerCallsOf(error: unknown): number {
  return error instanceof SpeechVerificationError || error instanceof SpeechSynthesisError
    ? error.providerCalls
    : 1;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message.slice(0, 240) : String(error).slice(0, 240);
}

const MAX_CACHE_BYTES = 24 * 1024 * 1024;
const cache = new Map<string, SpeechAudio>();
const inflight = new Map<string, Promise<VerifiedSpeech>>();
let cacheBytes = 0;

function remember(key: string, audio: Buffer, contentType: string) {
  if (audio.byteLength > MAX_CACHE_BYTES / 4) return;
  while (cacheBytes + audio.byteLength > MAX_CACHE_BYTES && cache.size) {
    const oldest = cache.keys().next().value;
    if (!oldest) break;
    const entry = cache.get(oldest);
    if (entry) cacheBytes -= entry.audio.byteLength;
    cache.delete(oldest);
  }
  const previous = cache.get(key);
  if (previous) cacheBytes -= previous.audio.byteLength;
  cache.set(key, { audio, contentType });
  cacheBytes += audio.byteLength;
}

/** Values shipped as the default in earlier docs; map them without failing. */
const LEGACY_TTS_VOICES: Record<string, TtsVoice> = { mimo_default: DEFAULT_TTS_VOICE };

let voiceWarningLogged = false;

function warnAboutVoice(message: string): void {
  if (voiceWarningLogged) return;
  voiceWarningLogged = true;
  console.warn(message);
}

/**
 * Resolve the configured default voice without ever throwing. A legacy value
 * maps to Mia; anything else falls back to Mia and warns once. A bad deploy
 * variable should not take every /api/tts request down.
 */
function configuredVoice(): TtsVoice {
  const value = process.env.TTS_VOICE?.trim();
  if (!value) return DEFAULT_TTS_VOICE;
  const voice = normalizeTtsVoice(value);
  if (voice) return voice;
  const legacy = LEGACY_TTS_VOICES[value.toLowerCase()];
  if (legacy) {
    warnAboutVoice(`[tts] TTS_VOICE "${value}" is legacy; using ${legacy}.`);
    return legacy;
  }
  warnAboutVoice(
    `[tts] TTS_VOICE "${value}" is not one of ${TTS_VOICE_IDS.join(", ")}; using ${DEFAULT_TTS_VOICE}.`,
  );
  return DEFAULT_TTS_VOICE;
}

/**
 * Read once at module load. Invalid configuration changes the default voice
 * and emits a warning; it never prevents the module from loading.
 */
const startupVoice = configuredVoice();

function voiceForRequest(voice?: string): TtsVoice {
  if (voice === undefined) return startupVoice;
  const normalized = normalizeTtsVoice(voice);
  if (!normalized) {
    throw new Error(`Unknown TTS voice "${voice}". Use one of ${TTS_VOICE_IDS.join(", ")}.`);
  }
  return normalized;
}

function config() {
  const key = process.env.MIMO_API_KEY;
  const base = (process.env.MIMO_BASE_URL || "https://api.xiaomimimo.com/v1").replace(/\/$/, "");
  const model = process.env.TTS_MODEL || "mimo-v2.5-tts";
  if (!key) throw new Error("MIMO_API_KEY is not configured");
  return { key, base, model };
}

const TTS_COMMON =
  "Warm, confident American English speaker in their late twenties. Natural connected speech, relaxed jaw, clear consonants, conversational rather than announcer-like. Do not over-articulate; let weak forms reduce. Carry a final consonant into a following vowel instead of releasing it (control of, reword and). Dotted letter names like N.Y.U. are one initialism; say them smoothly, without long pauses between letters.";

const PRESET_DELIVERY: Record<PresetId, string> = {
  natural:
    "Medium pace with honest pauses and a lively, conversational tone range. Let thought groups breathe without sounding rehearsed.",
  clear:
    "Prioritise intelligibility over native-like reduction: slightly slower, crisper consonants, more breathing room, and firm stress on the focus word. Stay natural rather than announcer-like.",
  executive:
    "Sound authoritative and controlled: deliberate pace, grounded pitch, decisive falls at the ends of claims, and purposeful pauses. Do not sing-song.",
  story:
    "Sound like a narrator drawing the listener in: a wider pitch range, expressive but not theatrical, with dramatic beats and fall-rise colour where the line invites them.",
};

export function ttsStyleForPreset(preset?: string): string {
  const id = isPresetId(preset) ? preset : "natural";
  return `${TTS_COMMON} ${PRESET_DELIVERY[id]}`;
}

function styleForRequest(hints?: string[], preset?: string, prosody?: TtsProsody): string {
  const clean = (hints ?? [])
    .map((hint) => hint.replace(/\s+/g, " ").trim())
    .filter((hint) => hint.length > 0 && hint.length <= 48)
    .slice(0, 8);
  const parts = [ttsStyleForPreset(preset)];
  if (clean.length) parts.push(`In this line, connect these word pairs without a pause: ${clean.join("; ")}.`);
  const prosodyClause = buildProsodyClause(prosody);
  if (prosodyClause) parts.push(prosodyClause);
  return parts.join(" ");
}

function speechKey(text: string, voice: string, style: string, model: string, variant: string): string {
  return createHash("sha256").update(`${model}|${voice}|${style}|${variant}|${text}`).digest("hex");
}

function prosodyKey(preset?: string, prosody?: TtsProsody, fullLineProsody = false): string {
  return JSON.stringify({
    preset: isPresetId(preset) ? preset : "natural",
    nucleus: prosody?.nucleus ?? [],
    anchor: prosody?.anchor ?? [],
    weak: prosody?.weak ?? [],
    tone: prosody?.tone ?? null,
    pause: prosody?.pause ?? null,
    fullLineProsody,
  });
}

function cacheKeyFor(
  text: string,
  voice?: string,
  hints?: string[],
  preset?: string,
  prosody?: TtsProsody,
  fullLineProsody = false,
): string {
  const model = process.env.TTS_MODEL || "mimo-v2.5-tts";
  return speechKey(
    normalizeTtsText(text),
    voiceForRequest(voice),
    styleForRequest(hints, preset, prosody),
    model,
    prosodyKey(preset, prosody, fullLineProsody),
  );
}

/** Cache hits should not consume the synthesis rate budget. */
export function hasCachedSpeech(
  text: string,
  voice?: string,
  hints?: string[],
  preset?: string,
  prosody?: TtsProsody,
  fullLineProsody = false,
): boolean {
  return cache.has(cacheKeyFor(text, voice, hints, preset, prosody, fullLineProsody));
}

/**
 * A concurrent request already synthesizing this key will not cost another
 * provider call, so it should not consume the synthesis rate budget either.
 */
export function hasInflightSpeech(
  text: string,
  voice?: string,
  hints?: string[],
  preset?: string,
  prosody?: TtsProsody,
  fullLineProsody = false,
): boolean {
  return inflight.has(cacheKeyFor(text, voice, hints, preset, prosody, fullLineProsody));
}

const UPSTREAM_TIMEOUT_MS = 20_000;

function abortReason(signal: AbortSignal): Error {
  const reason: unknown = signal.reason;
  return reason instanceof Error ? reason : new DOMException("Aborted", "AbortError");
}

/**
 * Wait for the shared synthesis without letting this caller's abort affect it.
 * The upstream request belongs to the cache key, not to any one HTTP request.
 */
async function untilAborted<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) throw abortReason(signal);
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(abortReason(signal));
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      },
    );
  });
}

interface UpstreamOptions {
  keyHash: string;
  apiKey: string;
  base: string;
  model: string;
  voice: string;
  style: string;
  /** The normalized text sent to the voice, including any inline tags. */
  text: string;
  /** The same text without inline tags; the transcript is checked against it. */
  verifyText: string;
}

/**
 * One synthesis request. Throws on a network, HTTP, empty-audio or unreadable
 * MP3 failure.
 */
async function requestAudio(options: UpstreamOptions, timeoutMs: number): Promise<SynthesizedClip> {
  const body = {
    model: options.model,
    messages: [
      { role: "user", content: options.style },
      { role: "assistant", content: options.text },
    ],
    audio: { format: "mp3", voice: options.voice },
  };
  const response = await fetch(`${options.base}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${options.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`MiMo ${response.status}: ${detail.slice(0, 240)}`);
  }
  const data = (await response.json()) as {
    choices?: { message?: { audio?: { data?: string } } }[];
  };
  const dataUrl = data.choices?.[0]?.message?.audio?.data;
  if (!dataUrl) throw new Error("MiMo returned no audio");
  const audio = Buffer.from(dataUrl, "base64");
  if (!audio.byteLength) throw new Error("MiMo returned empty audio");
  const seconds = await mp3Seconds(audio).catch((error: unknown) => {
    throw new Error(`MiMo returned audio that is not a readable MP3: ${messageOf(error)}`);
  });
  return { audio, contentType: "audio/mpeg", seconds };
}

/**
 * Synthesizes, then checks the clip before anyone hears it: the voice
 * sometimes repeats, drops or invents words. Up to MAX_SYNTHESIS_ATTEMPTS
 * synthesis requests. Each clip is first checked for length, because the
 * voice sometimes says the whole text twice and recognition then reports it
 * once, so the transcript check passes; a clip longer than
 * maxClipSeconds(words) is rejected without a recognition request. Every
 * other clip is checked by one recognition request. A failed synthesis
 * request, an unreadable MP3, an over-long clip, a recognition failure and a
 * transcript mismatch each use up one attempt. Attempts share
 * SYNTHESIS_BUDGET_MS: a new one starts only if canStartAttempt says it fits,
 * and every provider request's timeout is capped at the time left, so a hung
 * request cannot overrun the budget. Only a verified clip is cached or
 * returned.
 */
async function synthesizeUpstream(options: UpstreamOptions): Promise<VerifiedSpeech> {
  const started = Date.now();
  const deadline = started + SYNTHESIS_BUDGET_MS;
  const timeLeft = () => Math.max(1, Math.min(UPSTREAM_TIMEOUT_MS, deadline - Date.now()));
  const attempts: VerificationAttempt[] = [];
  let providerCalls = 0;
  let lastSynthesisError: unknown;
  let slowestAttemptMs = 0;
  const maxSeconds = maxClipSeconds(comparableWords(options.verifyText).length);

  for (let attempt = 0; attempt < MAX_SYNTHESIS_ATTEMPTS; attempt += 1) {
    if (attempt > 0 && !canStartAttempt(Date.now() - started, slowestAttemptMs)) break;
    const attemptStarted = Date.now();
    const finishAttempt = () => {
      slowestAttemptMs = Math.max(slowestAttemptMs, Date.now() - attemptStarted);
    };

    let speech: SynthesizedClip;
    providerCalls += 1;
    try {
      speech = await requestAudio(options, timeLeft());
    } catch (error) {
      lastSynthesisError = error;
      attempts.push({ outcome: "tts-failed", error: messageOf(error) });
      finishAttempt();
      if (attempt < MAX_SYNTHESIS_ATTEMPTS - 1) await new Promise((resolve) => setTimeout(resolve, 600));
      continue;
    }

    if (speech.seconds > maxSeconds) {
      attempts.push({ outcome: "too-long", seconds: speech.seconds, maxSeconds });
      finishAttempt();
      continue;
    }

    let heard: string;
    providerCalls += 1;
    try {
      heard = await transcribeSpeech({
        apiKey: options.apiKey,
        base: options.base,
        audio: speech.audio,
        contentType: speech.contentType,
        timeoutMs: timeLeft(),
      });
    } catch (error) {
      attempts.push({ outcome: "asr-failed", error: messageOf(error) });
      finishAttempt();
      continue;
    }
    finishAttempt();

    const match = compareTranscript(options.verifyText, heard);
    if (match.ok) {
      attempts.push({ outcome: "verified", errors: match.errors, similarity: match.similarity, heard });
      remember(options.keyHash, speech.audio, speech.contentType);
      return { audio: speech.audio, contentType: speech.contentType, providerCalls, attempts };
    }
    attempts.push({ outcome: "mismatch", errors: match.errors, similarity: match.similarity, heard });
  }

  if (attempts.every((attempt) => attempt.outcome === "tts-failed")) {
    throw new SpeechSynthesisError(messageOf(lastSynthesisError), attempts, providerCalls);
  }
  throw new SpeechVerificationError(attempts, providerCalls);
}

export async function synthesizeSpeech(options: TtsOptions): Promise<TtsResult> {
  const started = Date.now();
  const { key: apiKey, base, model } = config();
  const voice = voiceForRequest(options.voice);
  const style = options.style || styleForRequest(options.hints, options.preset, options.prosody);
  const text = normalizeTtsText(options.text);
  const verifyText = options.fullLineProsody ? stripFullLineTags(text) : text;
  // A clip with no words to compare could never pass verification.
  if (!verifyText || comparableWords(verifyText).length === 0) throw new Error("Nothing to say");

  const keyHash = speechKey(
    text,
    voice,
    style,
    model,
    prosodyKey(options.preset, options.prosody, options.fullLineProsody),
  );
  const hit = cache.get(keyHash);
  if (hit) {
    // Refresh LRU position.
    cache.delete(keyHash);
    cache.set(keyHash, hit);
    return { audio: hit.audio, contentType: hit.contentType, cached: true, latencyMs: 0, providerCalls: 0, attempts: [] };
  }
  if (options.signal?.aborted) throw abortReason(options.signal);

  const existing = inflight.get(keyHash);
  let shared: Promise<VerifiedSpeech>;
  if (existing) {
    shared = existing;
  } else {
    shared = synthesizeUpstream({ keyHash, apiKey, base, model, voice, style, text, verifyText });
    inflight.set(keyHash, shared);
    const report = options.onProviderCalls;
    shared
      .then(
        (speech) => report?.(speech.providerCalls),
        (error: unknown) => report?.(providerCallsOf(error)),
      )
      .finally(() => {
        if (inflight.get(keyHash) === shared) inflight.delete(keyHash);
      })
      .catch(() => {
        // Callers observe this rejection; this keeps the cleanup chain handled.
      });
  }

  const speech = await untilAborted(shared, options.signal);
  return {
    audio: speech.audio,
    contentType: speech.contentType,
    cached: Boolean(existing),
    latencyMs: Date.now() - started,
    providerCalls: existing ? 0 : speech.providerCalls,
    attempts: existing ? [] : speech.attempts,
  };
}
