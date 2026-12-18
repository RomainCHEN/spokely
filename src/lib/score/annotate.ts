import { callDeepSeek, strictToolsEnabled, type DeepSeekOptions } from "@/lib/ai/deepseek";
import { UsageTally, type CallKind, type UsageSummary } from "@/lib/ai/usage";
import { fallbackGroups } from "./fallback";
import { normalizePlan } from "./normalize";
import { buildStats, mergeParagraphs } from "./assemble";
import { buildReviewSystemPrompt, buildReviewUserPrompt, buildSystemPrompt, buildUserPrompt } from "./prompt";
import { getPreset } from "./presets";
import { parsePlanResponse, PLAN_TOOL, PlanParseError, type RawGroup, type RawPlan } from "./schema";
import { isWeakable } from "./lexicon";
import type { ScriptChunk } from "./tokenize";
import { tokenizeScript } from "./tokenize";
import { buildScriptContext, formatContext } from "./context";
import { auditGroups } from "./audit";
import type { Accent, ParagraphScore, ScoreStats } from "./types";

export type AnnotationEvent =
  | { type: "start"; chunks: number; words: number; paragraphs: number; preset: string; accent: Accent }
  | {
      type: "paragraph";
      index: number;
      paragraph: number;
      text: string;
      groups: ParagraphScore["groups"];
      source: ParagraphScore["source"];
      warning?: string;
      total: number;
    }
  | {
      type: "done";
      stats: ScoreStats;
      fallbacks: number;
      elapsedMs: number;
      /**
       * Server-only run details. The route logs them and strips them before
       * the event reaches the client.
       */
      server?: {
        /** Provider calls and prompt-cache tokens by call kind. */
        usage: UsageSummary;
        /** Whether the whole-script context brief was available to every chunk. */
        contextBrief: boolean;
      };
    }
  | { type: "error"; message: string; code?: string };

export interface AnnotateOptions {
  script: string;
  preset: string;
  accent: Accent;
  deep?: boolean;
  variation?: boolean;
  signal?: AbortSignal;
  concurrency?: number;
}

function draftFromGroups(groups: ParagraphScore["groups"]): RawGroup[] {
  let cursor = 0;
  return groups.map((group) => {
    const start = cursor;
    cursor += group.tokens.length;
    const stress: Record<string, number> = {};
    const weak: number[] = [];
    const join: number[] = [];
    const peaks: Record<string, string> = {};
    const links: { from: number; type?: string; hint?: string }[] = [];
    group.tokens.forEach((token, local) => {
      const global = start + local;
      if (token.stress !== 1) stress[String(global)] = token.stress;
      if (token.stress === 0 && isWeakable(token.text)) weak.push(global);
      if (token.join) join.push(global);
      if (token.peak) peaks[String(global)] = token.peak;
      if (token.link) links.push({ from: global, type: token.link, hint: token.linkHint });
    });
    return {
      start,
      end: cursor - 1,
      nucleus: start + group.nucleus,
      anchor: typeof group.anchor === "number" ? start + group.anchor : undefined,
      tone: group.tone,
      pause: group.pause,
      stress,
      weak,
      peaks,
      links,
      join,
      confidence: group.confidence,
    };
  });
}

/**
 * One plan request. By default the model answers through the strict
 * `submit_plan` function; with DEEPSEEK_STRICT_TOOLS=0 it answers as a
 * `json_object` instead. Both results pass the same zod validation before
 * normalize and audit see them.
 */
async function requestPlan(
  options: Omit<DeepSeekOptions, "tool">,
  kind: CallKind,
  tally: UsageTally,
): Promise<{ plan: RawPlan }> {
  const result = await callDeepSeek({ ...options, tool: strictToolsEnabled() ? PLAN_TOOL : undefined });
  tally.record(kind, result.usage);
  return { plan: parsePlanResponse(result) };
}

async function annotateChunk(
  chunk: ScriptChunk,
  preset: string,
  accent: Accent,
  deep: boolean,
  variation: boolean,
  context: string,
  deadline: number,
  tally: UsageTally,
  signal?: AbortSignal,
): Promise<ParagraphScore> {
  const system = buildSystemPrompt(preset, accent);
  const normalizeOptions = { fuse: preset !== "clear", paragraphContinues: !chunk.lastOfParagraph };
  const user = buildUserPrompt(chunk, context, variation);
  // The pipeline's soft deadline only gates whether a chunk is allowed to
  // *start* (see `startNext` below). Once a chunk has started, its provider
  // calls must themselves be bounded by whatever time is actually left,
  // otherwise a chunk that starts a moment before the deadline can still run
  // its full default timeout (plus retries), pushing the whole request past
  // the route's `maxDuration = 60` and causing an ungraceful mid-stream cut
  // instead of a clean fallback + "done" event.
  const remainingAtStart = deadline - Date.now();
  if (remainingAtStart < 3_000) {
    // Too little budget left to even attempt a call: go straight to the
    // deterministic fallback instead of throwing, so this still resolves to
    // a valid ParagraphScore (same shape `startNext`'s own pre-start check
    // produces) rather than rejecting the chunk's promise with nothing ever
    // landing in `buffer` for its index.
    return {
      index: chunk.index,
      paragraph: chunk.paragraph,
      text: chunk.text,
      groups: fallbackGroups(chunk.tokens),
      source: "fallback",
      warning: `Deadline reached before this chunk could start (${Math.round(remainingAtStart)}ms left); offline rhythm rules used.`,
    };
  }
  const primaryTimeoutMs = Math.max(4_000, Math.min(deep ? 45_000 : 20_000, remainingAtStart - 3_000));
  const primaryAttempts = remainingAtStart < 15_000 ? 1 : undefined;
  try {
    const result = await requestPlan(
      {
        system,
        user,
        signal,
        deep,
        // Thinking mode ignores temperature, so deep chunks send only the effort.
        ...(deep ? { reasoningEffort: "low" as const } : { temperature: variation ? 0.72 : 0.1 }),
        timeoutMs: primaryTimeoutMs,
        attempts: primaryAttempts,
      },
      "annotate",
      tally,
    );
    const raw = result.plan;
    const normalized = normalizePlan(raw.groups, chunk.tokens, normalizeOptions);
    let groups = normalized.groups;
    let issues = auditGroups(groups);
    const reviewedNotes: string[] = [];
    for (let pass = 0; pass < 2 && issues.length > 0 && deadline - Date.now() > 7_000; pass += 1) {
      const before = issues.length;
      try {
        const reviewRemaining = deadline - Date.now();
        const reviewTimeoutMs = Math.max(3_000, Math.min(13_000, reviewRemaining - 4_000));
        const reviewed = await requestPlan(
          {
            system: buildReviewSystemPrompt(),
            user: buildReviewUserPrompt(chunk, context, { groups: draftFromGroups(groups) }, issues),
            signal,
            temperature: pass === 0 ? 0.15 : 0.1,
            timeoutMs: reviewTimeoutMs,
            attempts: 1,
          },
          "review",
          tally,
        );
        const reviewedRaw = reviewed.plan;
        const reviewedPlan = normalizePlan(reviewedRaw.groups, chunk.tokens, normalizeOptions);
        const remaining = auditGroups(reviewedPlan.groups);
        if (remaining.length < issues.length) {
          groups = reviewedPlan.groups;
          issues = remaining;
          reviewedNotes.push(`pass ${pass + 1}: ${before}→${remaining.length}`);
        } else {
          break;
        }
      } catch {
        break;
      }
    }
    const warning = [
      ...normalized.warnings.slice(0, 2),
      ...(reviewedNotes.length ? [`review ${reviewedNotes.join(", ")}`] : []),
    ].join("; ") || undefined;
    return {
      index: chunk.index,
      paragraph: chunk.paragraph,
      text: chunk.text,
      groups,
      source: "ai",
      warning,
    };
  } catch (error) {
    if (signal?.aborted) throw error;
    const firstMessage = error instanceof Error ? error.message : "Unknown annotation error";
    const parseFailure = error instanceof PlanParseError;
    // A malformed model response is usually a one-off generation glitch. Retry
    // once with a short deadline; timeouts and HTTP failures already had their retry.
    if (parseFailure && !deep) {
      try {
        const retryRemaining = deadline - Date.now();
        const retryTimeoutMs = Math.max(3_000, Math.min(15_000, retryRemaining - 3_000));
        const retry = await requestPlan(
          {
            system,
            user: `${user}\n\nReturn only the JSON object. Do not wrap it in prose or markdown.`,
            signal,
            temperature: 0.2,
            timeoutMs: retryTimeoutMs,
            attempts: 1,
          },
          "annotate-retry",
          tally,
        );
        const raw = retry.plan;
        const normalized = normalizePlan(raw.groups, chunk.tokens, normalizeOptions);
        return {
          index: chunk.index,
          paragraph: chunk.paragraph,
          text: chunk.text,
          groups: normalized.groups,
          source: "ai",
          warning: normalized.warnings.length ? normalized.warnings.slice(0, 3).join("; ") : undefined,
        };
      } catch {
        // Fall through to the deterministic plan.
      }
    }
    return {
      index: chunk.index,
      paragraph: chunk.paragraph,
      text: chunk.text,
      groups: fallbackGroups(chunk.tokens),
      source: "fallback",
      warning: parseFailure
        ? "The model's response could not be parsed; offline rhythm rules used."
        : `Offline rhythm rules used: ${firstMessage.slice(0, 160)}`,
    };
  }
}

/**
 * Annotate a script chunk by chunk, streaming paragraphs in order. Up to three
 * chunks are in flight; a failed chunk degrades to the deterministic fallback
 * instead of failing the whole request.
 */
export async function* annotateScript(options: AnnotateOptions): AsyncGenerator<AnnotationEvent> {
  const { chunks, words, paragraphs } = tokenizeScript(options.script);
  if (!chunks.length) {
    yield { type: "error", message: "The script is empty.", code: "empty_script" };
    return;
  }

  const preset = getPreset(options.preset);
  const started = Date.now();
  yield {
    type: "start",
    chunks: chunks.length,
    words,
    paragraphs,
    preset: preset.id,
    accent: options.accent,
  };

  const deadline = started + (options.deep ? 50_000 : 45_000);
  const tally = new UsageTally();
  // One whole-script read before chunking: keeps terminology, speaker stance
  // and paragraph movement consistent across independently annotated chunks.
  const brief = options.signal?.aborted
    ? null
    : await buildScriptContext(options.script, preset.id, options.accent, options.signal, tally, options.deep ?? false);
  const context = formatContext(brief);
  const concurrency = Math.max(1, Math.min(options.concurrency ?? 3, 4));
  const buffer = new Map<number, ParagraphScore>();
  const paragraphsOut: ParagraphScore[] = [];
  const pending = new Map<number, Promise<number>>();
  let startedChunks = 0;
  let yielded = 0;
  let fallbacks = 0;

  const startNext = () => {
    while (startedChunks < chunks.length && pending.size < concurrency) {
      const chunk = chunks[startedChunks];
      startedChunks += 1;
      const promise = (Date.now() > deadline
        ? Promise.resolve({
            index: chunk.index,
            paragraph: chunk.paragraph,
            text: chunk.text,
            groups: fallbackGroups(chunk.tokens),
            source: "fallback" as const,
            warning: "Deadline reached; offline rhythm rules used.",
          })
        : annotateChunk(chunk, preset.id, options.accent, options.deep ?? false, options.variation ?? false, context, deadline, tally, options.signal))
        .then((paragraph) => {
          buffer.set(paragraph.index, paragraph);
          if (paragraph.source === "fallback") fallbacks += 1;
          return paragraph.index;
        })
        .catch(() => {
          // annotateChunk only ever rejects when the shared AbortSignal was
          // aborted (every other failure mode resolves to a fallback
          // ParagraphScore). When the client cancels mid-stream, several
          // chunks can be in flight at once; only the first rejection needs
          // to reach the `Promise.race` below (the generator exits via the
          // `signal.aborted` check at the top of the loop). Without this
          // handler, every *other* pending chunk's rejection becomes an
          // unhandled promise rejection after the generator has already
          // returned, which can crash a warm Node/serverless process and
          // take down unrelated in-flight requests on the same instance.
          return chunk.index;
        })
        .finally(() => {
          pending.delete(chunk.index);
        });
      pending.set(chunk.index, promise);
    }
  };

  startNext();
  while (yielded < chunks.length) {
    if (options.signal?.aborted) return;
    if (!pending.size) {
      throw new Error("Annotation pipeline stalled");
    }
    await Promise.race(pending.values());
    startNext();
    while (buffer.has(yielded)) {
      const paragraph = buffer.get(yielded)!;
      buffer.delete(yielded);
      paragraphsOut.push(paragraph);
      yield {
        type: "paragraph",
        index: paragraph.index,
        paragraph: paragraph.paragraph ?? paragraph.index,
        text: paragraph.text,
        groups: paragraph.groups,
        source: paragraph.source,
        warning: paragraph.warning,
        total: chunks.length,
      };
      yielded += 1;
    }
  }

  yield {
    type: "done",
    stats: buildStats(mergeParagraphs(paragraphsOut)),
    fallbacks,
    elapsedMs: Date.now() - started,
    server: { usage: tally.summary(), contextBrief: brief !== null },
  };
}
