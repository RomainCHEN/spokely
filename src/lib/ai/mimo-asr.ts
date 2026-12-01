/**
 * MiMo speech recognition, used to check that a synthesized clip says the
 * text it was asked to say. Same OpenAI-compatible endpoint as synthesis.
 */

export const ASR_MODEL_DEFAULT = "mimo-v2.5-asr";
const ASR_TIMEOUT_MS = 20_000;

export interface AsrOptions {
  apiKey: string;
  base: string;
  audio: Buffer;
  contentType: string;
  model?: string;
  /** Request timeout; defaults to 20 s. */
  timeoutMs?: number;
}

function audioFormat(contentType: string): "mp3" | "wav" {
  return /wav/i.test(contentType) ? "wav" : "mp3";
}

/** Returns the transcript. Throws on a network, HTTP or empty-response failure. */
export async function transcribeSpeech(options: AsrOptions): Promise<string> {
  const mime = audioFormat(options.contentType) === "wav" ? "audio/wav" : "audio/mpeg";
  const body = {
    model: options.model || process.env.ASR_MODEL || ASR_MODEL_DEFAULT,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "input_audio",
            input_audio: {
              data: `data:${mime};base64,${options.audio.toString("base64")}`,
              format: audioFormat(options.contentType),
            },
          },
        ],
      },
    ],
  };
  const response = await fetch(`${options.base}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${options.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(options.timeoutMs ?? ASR_TIMEOUT_MS),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`MiMo ASR ${response.status}: ${detail.slice(0, 240)}`);
  }
  const data = (await response.json()) as { choices?: { message?: { content?: unknown } }[] };
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) throw new Error("MiMo ASR returned no transcript");
  return content.trim();
}
