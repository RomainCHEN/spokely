import { createHash } from "node:crypto";
import { normalizeTtsText } from "@/lib/speech";

export interface TtsOptions {
  text: string;
  voice?: string;
  style?: string;
  hints?: string[];
  signal?: AbortSignal;
}

export interface TtsResult {
  audio: Buffer;
  contentType: string;
  cached: boolean;
  latencyMs: number;
}

const MAX_CACHE_BYTES = 24 * 1024 * 1024;
const cache = new Map<string, { audio: Buffer; contentType: string }>();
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

export const TTS_STYLE =
  "Warm, confident American English speaker in their late twenties. Natural connected speech, relaxed jaw, clear consonants, conversational rather than announcer-like. Medium pace with honest pauses. Do not over-articulate; let weak forms reduce. Carry a final consonant into a following vowel instead of releasing it (control of, reword and). Hyphenated letter names are one initialism; say them smoothly, without long pauses between letters.";

function styleForHints(hints?: string[]): string {
  const clean = (hints ?? [])
    .map((hint) => hint.replace(/\s+/g, " ").trim())
    .filter((hint) => hint.length > 0 && hint.length <= 48)
    .slice(0, 8);
  if (!clean.length) return TTS_STYLE;
  return `${TTS_STYLE} In this line, connect these word pairs without a pause: ${clean.join("; ")}.`;
}

/** Cache hits should not consume the synthesis rate budget. */
export function hasCachedSpeech(text: string, voice?: string, hints?: string[]): boolean {
  const model = process.env.TTS_MODEL || "mimo-v2.5-tts";
  const selectedVoice = voice || process.env.TTS_VOICE || "mimo_default";
  const key = createHash("sha256")
    .update(`${model}|${selectedVoice}|${styleForHints(hints)}|${normalizeTtsText(text)}`)
    .digest("hex");
  return cache.has(key);
}

export async function synthesizeSpeech(options: TtsOptions): Promise<TtsResult> {
  const started = Date.now();
  const { key, base, model, voice: defaultVoice } = config();
  const voice = options.voice || defaultVoice;
  const style = options.style || styleForHints(options.hints);
  const text = normalizeTtsText(options.text);
  if (!text) throw new Error("Nothing to say");

  const keyHash = createHash("sha256").update(`${model}|${voice}|${style}|${text}`).digest("hex");
  const hit = cache.get(keyHash);
  if (hit) {
    // Refresh LRU position.
    cache.delete(keyHash);
    cache.set(keyHash, hit);
    return { audio: hit.audio, contentType: hit.contentType, cached: true, latencyMs: 0 };
  }

  const body = {
    model,
    messages: [
      { role: "user", content: style },
      { role: "assistant", content: text },
    ],
    audio: { format: "mp3", voice },
  };

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const timeout = AbortSignal.timeout(20_000);
      const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
      const response = await fetch(`${base}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal,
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
      remember(keyHash, audio, contentType);
      return { audio, contentType, cached: false, latencyMs: Date.now() - started };
    } catch (error) {
      lastError = error;
      if (options.signal?.aborted) throw error;
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 600));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Speech synthesis failed");
}
