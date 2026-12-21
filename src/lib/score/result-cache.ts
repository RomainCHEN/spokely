import { createHash } from "node:crypto";
import type { AnnotationEvent } from "./annotate";
import type { Accent } from "./types";

/**
 * Bump whenever the prompts, the normalize/audit rules, the call settings or
 * the model change, so results cached under the old behaviour stop matching.
 */
export const ANNOTATION_VERSION = 3;

export const RESULT_CACHE_MAX_ENTRIES = 64;
export const RESULT_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export interface ResultKeyInput {
  script: string;
  preset: string;
  accent: Accent;
  deep: boolean;
  variation: boolean;
}

/** Trims the ends and unifies line endings. Words and inner spacing stay as they are. */
export function normalizeScriptForCache(script: string): string {
  return script.replace(/\r\n?/g, "\n").trim();
}

/**
 * The cache key, or null when the request must not use the cache:
 * `variation` (Try another reading) asks for a different reading on purpose.
 */
export function resultCacheKey(input: ResultKeyInput): string | null {
  if (input.variation) return null;
  const digest = createHash("sha256").update(normalizeScriptForCache(input.script)).digest("hex");
  return `${digest}|${input.preset}|${input.accent}|${input.deep ? "deep" : "fast"}|v${ANNOTATION_VERSION}`;
}

/**
 * Whether a finished event stream may be stored: it reached `done`, carried
 * no error, used no fallback paragraph, and had a whole-script context.
 */
export function isCacheableRun(events: AnnotationEvent[]): boolean {
  const done = events.at(-1);
  if (done?.type !== "done") return false;
  if (events.some((event) => event.type === "error")) return false;
  if (done.fallbacks > 0) return false;
  if (events.some((event) => event.type === "paragraph" && event.source === "fallback")) return false;
  return done.server?.contextBrief === true;
}

interface Entry {
  events: AnnotationEvent[];
  expiresAt: number;
}

/**
 * In-memory LRU of finished annotation streams. Best effort only: on Vercel
 * every serverless instance has its own memory, so a repeat request that lands
 * on another instance, or arrives after a cold start, misses and calls
 * DeepSeek again. There is deliberately no shared external store.
 */
export class ResultCache {
  private readonly entries = new Map<string, Entry>();

  constructor(
    private readonly maxEntries = RESULT_CACHE_MAX_ENTRIES,
    private readonly ttlMs = RESULT_CACHE_TTL_MS,
  ) {}

  get size(): number {
    return this.entries.size;
  }

  get(key: string, now = Date.now()): AnnotationEvent[] | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (now >= entry.expiresAt) {
      this.entries.delete(key);
      return undefined;
    }
    // Re-insert so the Map's insertion order stays least-recently-used first.
    this.entries.delete(key);
    this.entries.set(key, entry);
    return structuredClone(entry.events);
  }

  set(key: string, events: AnnotationEvent[], now = Date.now()): void {
    this.entries.delete(key);
    this.entries.set(key, { events: structuredClone(events), expiresAt: now + this.ttlMs });
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }
}
