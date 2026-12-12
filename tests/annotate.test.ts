import { afterEach, describe, expect, it, vi } from "vitest";
import { annotateScript, type AnnotationEvent } from "@/lib/score/annotate";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function collect(script: string, overrides: Partial<Parameters<typeof annotateScript>[0]> = {}) {
  const events: AnnotationEvent[] = [];
  for await (const event of annotateScript({ script, preset: "clear", accent: "us", ...overrides })) {
    events.push(event);
  }
  return events;
}

describe("annotateScript orchestration", () => {
  it("degrades every chunk to the deterministic fallback and still reconstructs the script exactly when no provider key is configured", async () => {
    vi.stubEnv("DEEPSEEK_API_KEY", "");
    const script =
      "This is a short rehearsal line for the first paragraph today.\n\nHere is a second paragraph with a different sentence to score.";
    const events = await collect(script);

    expect(events[0]?.type).toBe("start");
    const paragraphs = events.filter((event): event is AnnotationEvent & { type: "paragraph" } => event.type === "paragraph");
    expect(paragraphs.length).toBeGreaterThan(0);
    for (const paragraph of paragraphs) {
      expect(paragraph.source).toBe("fallback");
    }

    const done = events.find((event) => event.type === "done");
    expect(done).toBeDefined();
    if (done?.type === "done") expect(done.fallbacks).toBe(paragraphs.length);

    const reconstructed = paragraphs
      .flatMap((paragraph) => paragraph.groups.flatMap((group) => group.tokens.map((token) => token.text)))
      .join(" ");
    const expected = script
      .split(/\n\s*\n+/)
      .map((p) => p.replace(/\n+/g, " ").trim())
      .join(" ");
    expect(reconstructed).toBe(expected);
  });

  it("stops cleanly, with no unhandled promise rejection, when the caller aborts while several chunks are in flight", async () => {
    vi.stubEnv("DEEPSEEK_API_KEY", "test-key");
    // A fetch mock that never resolves on its own and only rejects once its
    // own request signal is aborted -- the same contract a real network
    // fetch has. This puts several `annotateChunk` calls genuinely in
    // flight at once, so aborting mid-stream rejects more than one of them
    // concurrently (the scenario the `.catch()` safety net in `startNext`
    // protects against).
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init?: { signal?: AbortSignal }) => {
        return new Promise((_resolve, reject) => {
          const signal = init?.signal;
          if (!signal) return;
          if (signal.aborted) {
            reject(new DOMException("Aborted", "AbortError"));
            return;
          }
          signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
        });
      }),
    );

    const script = Array.from(
      { length: 8 },
      (_, i) => `This is sentence number ${i + 1} in a longer rehearsal script today.`,
    ).join(" ");
    const controller = new AbortController();
    const unhandled: unknown[] = [];
    const onUnhandledRejection = (reason: unknown) => unhandled.push(reason);
    process.on("unhandledRejection", onUnhandledRejection);

    try {
      const generator = annotateScript({
        script,
        preset: "clear",
        accent: "us",
        signal: controller.signal,
        concurrency: 4,
      });

      const first = await generator.next();
      expect(first.done).toBe(false);
      expect(first.value?.type).toBe("start");

      controller.abort();

      let result = await generator.next();
      while (!result.done) {
        result = await generator.next();
      }

      // Let any already-in-flight (and now-rejecting) chunk promises settle.
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(unhandled).toEqual([]);
    } finally {
      process.off("unhandledRejection", onUnhandledRejection);
    }
  });
});
