import { describe, expect, it } from "vitest";
import type { AnnotationEvent } from "@/lib/score/annotate";
import {
  ANNOTATION_VERSION,
  isCacheableRun,
  normalizeScriptForCache,
  RESULT_CACHE_TTL_MS,
  ResultCache,
  resultCacheKey,
} from "@/lib/score/result-cache";
import { CALL_KINDS, type UsageSummary } from "@/lib/ai/usage";

const usage = Object.fromEntries(CALL_KINDS.map((k) => [k, { calls: 0, hitTokens: 0, missTokens: 0 }])) as UsageSummary;
const stats = { words: 4, groups: 1, paragraphs: 1, estimatedSeconds: 2 };

function run(options: { source?: "ai" | "fallback"; fallbacks?: number; contextBrief?: boolean; error?: boolean } = {}) {
  const events: AnnotationEvent[] = [
    { type: "start", chunks: 1, words: 4, paragraphs: 1, preset: "clear", accent: "us" },
    { type: "paragraph", index: 0, paragraph: 0, text: "a b c d", groups: [], source: options.source ?? "ai", total: 1 },
  ];
  if (options.error) events.push({ type: "error", message: "x" });
  events.push({
    type: "done",
    stats,
    fallbacks: options.fallbacks ?? 0,
    elapsedMs: 10,
    server: { usage, contextBrief: options.contextBrief ?? true },
  });
  return events;
}

describe("resultCacheKey", () => {
  const base = {
    script: "Hello there, friends.\nSecond line.",
    preset: "clear",
    accent: "us" as const,
    deep: false,
    variation: false,
  };

  it("hashes the script and appends the settings and the annotation version", () => {
    const key = resultCacheKey(base);
    expect(key).toMatch(new RegExp(`^[0-9a-f]{64}\\|clear\\|us\\|fast\\|v${ANNOTATION_VERSION}$`));
    expect(key).not.toContain("Hello");
  });

  it("gives a variation request no key, so it never reads or fills the cache", () => {
    expect(resultCacheKey({ ...base, variation: true })).toBeNull();
  });

  it("ignores outer whitespace and line-ending style only", () => {
    const key = resultCacheKey(base);
    expect(resultCacheKey({ ...base, script: "\n  Hello there, friends.\r\nSecond line.  \n" })).toBe(key);
    expect(resultCacheKey({ ...base, script: "Hello there, friends.\rSecond line." })).toBe(key);
    expect(resultCacheKey({ ...base, script: "Hello there, friend.\nSecond line." })).not.toBe(key);
    expect(resultCacheKey({ ...base, script: "Hello  there, friends.\nSecond line." })).not.toBe(key);
  });

  it("separates preset, accent and depth", () => {
    const key = resultCacheKey(base);
    expect(resultCacheKey({ ...base, preset: "keynote" })).not.toBe(key);
    expect(resultCacheKey({ ...base, accent: "uk" })).not.toBe(key);
    expect(resultCacheKey({ ...base, deep: true })).not.toBe(key);
  });

  it("normalises without touching words", () => {
    expect(normalizeScriptForCache("  a\r\nb\rc  d \n")).toBe("a\nb\nc  d");
  });
});

describe("isCacheableRun", () => {
  it("accepts a complete AI run", () => {
    expect(isCacheableRun(run())).toBe(true);
  });

  it("refuses a run with a fallback paragraph", () => {
    expect(isCacheableRun(run({ source: "fallback", fallbacks: 1 }))).toBe(false);
    expect(isCacheableRun(run({ source: "fallback" }))).toBe(false);
  });

  it("refuses a run that errored or never finished", () => {
    expect(isCacheableRun(run({ error: true }))).toBe(false);
    expect(isCacheableRun(run().slice(0, 2))).toBe(false);
  });

  it("refuses a run whose whole-script context failed", () => {
    expect(isCacheableRun(run({ contextBrief: false }))).toBe(false);
  });
});

describe("ResultCache", () => {
  it("returns a copy of what was stored", () => {
    const cache = new ResultCache();
    const events = run();
    cache.set("k", events);
    const hit = cache.get("k")!;
    expect(hit).toEqual(events);
    (hit[0] as { chunks: number }).chunks = 99;
    expect(cache.get("k")).toEqual(events);
  });

  it("expires an entry after 24 hours", () => {
    const cache = new ResultCache();
    cache.set("k", run(), 1_000);
    expect(cache.get("k", 1_000 + RESULT_CACHE_TTL_MS - 1)).toBeDefined();
    expect(cache.get("k", 1_000 + RESULT_CACHE_TTL_MS)).toBeUndefined();
    expect(cache.size).toBe(0);
  });

  it("evicts the least recently used entry past 64 entries", () => {
    const cache = new ResultCache();
    for (let i = 0; i < 64; i += 1) cache.set(`k${i}`, run());
    expect(cache.get("k0")).toBeDefined();
    cache.set("k64", run());
    expect(cache.size).toBe(64);
    expect(cache.get("k1")).toBeUndefined();
    expect(cache.get("k0")).toBeDefined();
    expect(cache.get("k64")).toBeDefined();
  });
});
