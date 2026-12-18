import { NextRequest } from "next/server";
import { z } from "zod";
import { annotateScript, type AnnotationEvent } from "@/lib/score/annotate";
import { isPresetId } from "@/lib/score/presets";
import { ACCENTS } from "@/lib/score/types";
import { tokenizeScript } from "@/lib/score/tokenize";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";
import { isCrossSiteBrowserRequest } from "@/lib/origin-guard";
import { formatUsage } from "@/lib/ai/usage";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const BodySchema = z.object({
  script: z.string().min(1).max(14_000),
  preset: z.string().optional(),
  accent: z.enum(ACCENTS).optional(),
  deep: z.boolean().optional(),
  variation: z.boolean().optional(),
});

const MAX_WORDS = 1000;

function jsonError(message: string, status: number, extra: Record<string, unknown> = {}) {
  return Response.json({ error: message, ...extra }, { status });
}

export async function POST(request: NextRequest) {
  if (isCrossSiteBrowserRequest(request.headers)) {
    return jsonError("Cross-site requests are not allowed.", 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Send a JSON body with a script.", 400);
  }

  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("The script is missing or too long (14,000 character limit).", 400);
  }

  const { script, preset = "clear", accent = "us", deep = false, variation = false } = parsed.data;
  if (!isPresetId(preset)) return jsonError("Unknown preset.", 400);

  const tokenized = tokenizeScript(script);
  if (tokenized.words < 4) return jsonError("Add at least a few words to score.", 422);
  if (tokenized.words > MAX_WORDS) {
    return jsonError(`This beta scores up to ${MAX_WORDS} words at a time.`, 413, {
      words: tokenized.words,
      limit: MAX_WORDS,
    });
  }

  const ip = clientIp(request.headers);
  const limit = checkRateLimit(ip, tokenized.words);
  if (!limit.ok) {
    const message =
      limit.reason === "budget"
        ? "The shared daily demo budget is used up. Please come back tomorrow."
        : "You have reached the beta limit. Take a breath and try again later.";
    return jsonError(message, 429, { retryAfter: limit.retryAfter, reason: limit.reason });
  }

  const abort = new AbortController();
  const onAbort = () => abort.abort();
  request.signal.addEventListener("abort", onAbort);

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: AnnotationEvent) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      try {
        for await (const event of annotateScript({
          script,
          preset,
          accent,
          deep,
          variation,
          signal: abort.signal,
        })) {
          if (event.type === "done") {
            const { usage, ...visible } = event;
            if (usage) console.info(`[annotate] ${formatUsage(usage)}`);
            send(visible);
            continue;
          }
          send(event);
        }
      } catch (error) {
        if (!abort.signal.aborted) {
          console.error("[annotate]", error);
          send({
            type: "error",
            message: "The prosody engine hit a snag. Try again, or shorten the script.",
            code: "annotation_failed",
          });
        }
      } finally {
        request.signal.removeEventListener("abort", onAbort);
        controller.close();
      }
    },
    cancel() {
      abort.abort();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
