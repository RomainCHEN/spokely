import { NextRequest } from "next/server";
import { z } from "zod";
import { hasCachedSpeech, hasInflightSpeech, SpeechVerificationError, synthesizeSpeech } from "@/lib/ai/mimo";
import { TTS_REQUEST_MAX } from "@/lib/speech";
import { adjustTtsUsage, checkTtsRate, clientIp } from "@/lib/rate-limit";
import { isCrossSiteBrowserRequest } from "@/lib/origin-guard";
import { isPresetId } from "@/lib/score/presets";
import { PAUSES, TONES } from "@/lib/score/types";
import { normalizeTtsVoice, TTS_VOICE_IDS } from "@/lib/voices";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const BodySchema = z.object({
  text: z.string().min(1).max(TTS_REQUEST_MAX),
  voice: z.string().max(80).optional(),
  hints: z.array(z.string().min(1).max(48)).max(8).optional(),
  preset: z.string().optional(),
  fullLineProsody: z.boolean().optional(),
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
  const requestedVoice = parsed.data.voice;
  const voice = normalizeTtsVoice(requestedVoice) ?? undefined;
  if (requestedVoice !== undefined && !voice) {
    return Response.json(
      { error: `Unknown voice. Choose one of: ${TTS_VOICE_IDS.join(", ")}.` },
      { status: 400 },
    );
  }
  const fullLineProsody = parsed.data.fullLineProsody ?? false;
  const noProviderCall =
    hasCachedSpeech(parsed.data.text, voice, parsed.data.hints, preset, prosody, fullLineProsody) ||
    hasInflightSpeech(parsed.data.text, voice, parsed.data.hints, preset, prosody, fullLineProsody);
  const ip = clientIp(request.headers);
  // Reserve 1 unit up front so an exhausted budget stops work before it
  // starts; the real charge (every synthesis and recognition call) is
  // settled in onProviderCalls once synthesis finishes.
  const limit = noProviderCall ? { ok: true as const } : checkTtsRate(ip);
  const reserved = noProviderCall ? 0 : 1;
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
      voice,
      hints: parsed.data.hints,
      preset,
      prosody,
      fullLineProsody,
      signal: request.signal,
      // Runs only if this request started the provider work, and also when
      // the client disconnects first, so abandoned work is still charged.
      onProviderCalls: (calls) => adjustTtsUsage(ip, calls - reserved),
    });
    // Another request filled the cache or started this synthesis between the
    // budget check and the call, so this one cost nothing: refund it.
    if (result.cached && reserved) adjustTtsUsage(ip, -reserved);
    return new Response(new Uint8Array(result.audio), {
      headers: {
        "Content-Type": result.contentType,
        "Content-Length": String(result.audio.byteLength),
        "Cache-Control": "private, max-age=86400",
        "X-Spokely-Cache": result.cached ? "hit" : "miss",
        "X-Spokely-Latency": String(result.latencyMs),
        // "plain" when the voice misread the styled request and the clip comes
        // from the fallback without linking hints, prosody clause or tags.
        "X-Spokely-Request": result.request,
      },
    });
  } catch (error) {
    if (error instanceof SpeechVerificationError) {
      // Log outcomes and scores only: transcripts contain the user's script.
      console.error(
        "[tts] verification failed",
        error.attempts.map(({ outcome, request: sent, errors, similarity, seconds, maxSeconds }) => ({
          outcome,
          request: sent,
          errors,
          similarity,
          seconds,
          maxSeconds,
        })),
      );
      return Response.json(
        {
          error: "We couldn't confirm the reference audio said your words correctly, so we didn't play it.",
          reason: "verification",
        },
        { status: 502 },
      );
    }
    console.error("[tts]", error);
    return Response.json(
      { error: "The reference voice is unavailable right now. Please try again." },
      { status: 502 },
    );
  }
}
