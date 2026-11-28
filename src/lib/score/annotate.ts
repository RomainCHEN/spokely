import { callDeepSeek } from "@/lib/ai/deepseek";
import { fallbackGroups } from "./fallback";
import { normalizePlan } from "./normalize";
import { buildStats, mergeParagraphs } from "./assemble";
import { buildSystemPrompt, buildUserPrompt } from "./prompt";
import { getPreset } from "./presets";
import { parseRawPlan } from "./schema";
import type { ScriptChunk } from "./tokenize";
import { tokenizeScript } from "./tokenize";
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
  | { type: "done"; stats: ScoreStats; fallbacks: number; elapsedMs: number }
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

async function annotateChunk(
  chunk: ScriptChunk,
  preset: string,
  accent: Accent,
  deep: boolean,
  variation: boolean,
  signal?: AbortSignal,
): Promise<ParagraphScore> {
  const system = buildSystemPrompt(preset, accent);
  const user = buildUserPrompt(chunk, variation);
  try {
    const result = await callDeepSeek({
      system,
      user,
      signal,
      deep,
      temperature: variation ? 0.72 : 0.3,
    });
    const raw = parseRawPlan(result.content);
    const normalized = normalizePlan(raw.groups, chunk.tokens, { fuse: preset !== "clear" });
    return {
      index: chunk.index,
      paragraph: chunk.paragraph,
      text: chunk.text,
      groups: normalized.groups,
      source: "ai",
      warning: normalized.warnings.length ? normalized.warnings.slice(0, 3).join("; ") : undefined,
    };
  } catch (error) {
    if (signal?.aborted) throw error;
    const firstMessage = error instanceof Error ? error.message : "Unknown annotation error";
    // A malformed JSON body is usually a one-off generation glitch. Retry once
    // with a short deadline; timeouts and HTTP failures already had their retry.
    if (/JSON/i.test(firstMessage) && !deep) {
      try {
        const retry = await callDeepSeek({
          system,
          user: `${user}\n\nReturn only the JSON object. Do not wrap it in prose or markdown.`,
          signal,
          temperature: 0.2,
          timeoutMs: 15000,
          attempts: 1,
        });
        const raw = parseRawPlan(retry.content);
        const normalized = normalizePlan(raw.groups, chunk.tokens, { fuse: preset !== "clear" });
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
      warning: `Offline rhythm rules used: ${firstMessage.slice(0, 160)}`,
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
        : annotateChunk(chunk, preset.id, options.accent, options.deep ?? false, options.variation ?? false, options.signal))
        .then((paragraph) => {
          buffer.set(paragraph.index, paragraph);
          if (paragraph.source === "fallback") fallbacks += 1;
          return paragraph.index;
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
  };
}
