import { NextRequest } from "next/server";
import { z } from "zod";
import { hasCachedSpeech, hasInflightSpeech, synthesizeSpeech } from "@/lib/ai/mimo";
import { TTS_REQUEST_MAX } from "@/lib/speech";
import { checkTtsRate, clientIp } from "@/lib/rate-limit";
import { isCrossSiteBrowserRequest } from "@/lib/origin-guard";
import { isPresetId } from "@/lib/score/presets";
import { PAUSES, TONES } from "@/lib/score/types";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const BodySchema = z.object({
  text: z.string().min(1).max(TTS_REQUEST_MAX),
  voice: z.string().max(80).optional(),
  hints: z.array(z.string().min(1).max(48)).max(8).optional(),
  preset: z.string().optional(),
  prosody: z
    .object({
      nucleus: z.array(z.string().min(1).max(40)).max(6).optional(),
      anchor: z.array(z.string().min(1).max(40)).max(6).optional(),
      weak: z.array(z.string().min(1).max(40)).max(12).optional(),
      tone: z.enum(TONES).optional(),
      pause: z.enum(PAUSES).optional(),
    })
    .optional(),
});

export async function POST(request: NextRequest) {
  if (isCrossSiteBrowserRequest(request.headers)) {
    return Response.json({ error: "Cross-site requests are not allowed." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send a JSON body with text." }, { status: 400 });
  }
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: `Text must be between 1 and ${TTS_REQUEST_MAX} characters.` }, { status: 400 });
  }

  const preset = isPresetId(parsed.data.preset) ? parsed.data.preset : "natural";
  const prosody = parsed.data.prosody;
  const noProviderCall =
    hasCachedSpeech(parsed.data.text, parsed.data.voice, parsed.data.hints, preset, prosody) ||
    hasInflightSpeech(parsed.data.text, parsed.data.voice, parsed.data.hints, preset, prosody);
  const limit = noProviderCall
    ? { ok: true as const }
    : checkTtsRate(clientIp(request.headers));
  if (!limit.ok) {
    const message =
      limit.reason === "budget"
        ? "The shared daily voice budget is used up. Please come back tomorrow."
        : "Voice preview limit reached. Try again later.";
    return Response.json(
      { error: message, reason: limit.reason },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter ?? 3600) } },
    );
  }

  try {
    const result = await synthesizeSpeech({
      text: parsed.data.text,
      voice: parsed.data.voice,
      hints: parsed.data.hints,
      preset,
      prosody,
      signal: request.signal,
    });
    return new Response(new Uint8Array(result.audio), {
      headers: {
        "Content-Type": result.contentType,
        "Content-Length": String(result.audio.byteLength),
        "Cache-Control": "private, max-age=86400",
        "X-Spokely-Cache": result.cached ? "hit" : "miss",
        "X-Spokely-Latency": String(result.latencyMs),
      },
    });
  } catch (error) {
    console.error("[tts]", error);
    return Response.json(
      { error: "The reference voice is unavailable right now. Please try again." },
      { status: 502 },
    );
  }
}
