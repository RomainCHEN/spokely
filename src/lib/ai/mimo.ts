import { createHash } from "node:crypto";
import { normalizeTtsText } from "@/lib/speech";
import { isPresetId, type PresetId } from "@/lib/score/presets";
import { buildProsodyClause, type TtsProsody } from "@/lib/score/tts-prosody";

export interface TtsOptions {
  text: string;
  voice?: string;
  style?: string;
  hints?: string[];
  preset?: string;
  prosody?: TtsProsody;
  signal?: AbortSignal;
}

export interface TtsResult {
  audio: Buffer;
  contentType: string;
  cached: boolean;
  latencyMs: number;
}

interface SpeechAudio {
  audio: Buffer;
  contentType: string;
}

const MAX_CACHE_BYTES = 24 * 1024 * 1024;
const cache = new Map<string, SpeechAudio>();
const inflight = new Map<string, Promise<SpeechAudio>>();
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

function config() {
  const key = process.env.MIMO_API_KEY;
  const base = (process.env.MIMO_BASE_URL || "https://api.xiaomimimo.com/v1").replace(/\/$/, "");
  const model = process.env.TTS_MODEL || "mimo-v2.5-tts";
  const voice = process.env.TTS_VOICE || "mimo_default";
  if (!key) throw new Error("MIMO_API_KEY is not configured");
  return { key, base, model, voice };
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

function prosodyKey(preset?: string, prosody?: TtsProsody): string {
  return JSON.stringify({
    preset: isPresetId(preset) ? preset : "natural",
    nucleus: prosody?.nucleus ?? [],
    anchor: prosody?.anchor ?? [],
    weak: prosody?.weak ?? [],
    tone: prosody?.tone ?? null,
    pause: prosody?.pause ?? null,
  });
}

function cacheKeyFor(text: string, voice?: string, hints?: string[], preset?: string, prosody?: TtsProsody): string {
  const model = process.env.TTS_MODEL || "mimo-v2.5-tts";
  const selectedVoice = voice || process.env.TTS_VOICE || "mimo_default";
  return speechKey(
    normalizeTtsText(text),
    selectedVoice,
    styleForRequest(hints, preset, prosody),
    model,
    prosodyKey(preset, prosody),
  );
}

/** Cache hits should not consume the synthesis rate budget. */
export function hasCachedSpeech(
  text: string,
  voice?: string,
  hints?: string[],
  preset?: string,
  prosody?: TtsProsody,
): boolean {
  return cache.has(cacheKeyFor(text, voice, hints, preset, prosody));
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
): boolean {
  return inflight.has(cacheKeyFor(text, voice, hints, preset, prosody));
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

async function synthesizeUpstream(options: {
  keyHash: string;
  apiKey: string;
  base: string;
  model: string;
  voice: string;
  style: string;
  text: string;
}): Promise<SpeechAudio> {
  const body = {
    model: options.model,
    messages: [
      { role: "user", content: options.style },
      { role: "assistant", content: options.text },
    ],
    audio: { format: "mp3", voice: options.voice },
  };

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(`${options.base}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${options.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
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
      const contentType = "audio/mpeg";
      remember(options.keyHash, audio, contentType);
      return { audio, contentType };
    } catch (error) {
      lastError = error;
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 600));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Speech synthesis failed");
}

export async function synthesizeSpeech(options: TtsOptions): Promise<TtsResult> {
  const started = Date.now();
  const { key: apiKey, base, model, voice: defaultVoice } = config();
  const voice = options.voice || defaultVoice;
  const style = options.style || styleForRequest(options.hints, options.preset, options.prosody);
  const text = normalizeTtsText(options.text);
  if (!text) throw new Error("Nothing to say");

  const keyHash = speechKey(
    text,
    voice,
    style,
    model,
    prosodyKey(options.preset, options.prosody),
  );
  const hit = cache.get(keyHash);
  if (hit) {
    // Refresh LRU position.
    cache.delete(keyHash);
    cache.set(keyHash, hit);
    return { audio: hit.audio, contentType: hit.contentType, cached: true, latencyMs: 0 };
  }
  if (options.signal?.aborted) throw abortReason(options.signal);

  const existing = inflight.get(keyHash);
  let shared: Promise<SpeechAudio>;
  if (existing) {
    shared = existing;
  } else {
    shared = synthesizeUpstream({ keyHash, apiKey, base, model, voice, style, text });
    inflight.set(keyHash, shared);
    shared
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
  };
}
