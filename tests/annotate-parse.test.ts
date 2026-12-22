import { afterEach, describe, expect, it, vi } from "vitest";
import { annotateScript, type AnnotationEvent } from "@/lib/score/annotate";

vi.mock("@/lib/ai/deepseek", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ai/deepseek")>()),
  callDeepSeek: vi.fn(async () => ({ content: "not json at all", latencyMs: 1 })),
}));

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("annotateScript parse failures", () => {
  it("uses a fixed fallback warning instead of echoing raw model output", async () => {
    vi.stubEnv("DEEPSEEK_API_KEY", "test-key");
    const events: AnnotationEvent[] = [];
    for await (const event of annotateScript({
      script: "This is a short rehearsal line for the first paragraph today.",
      preset: "clear",
      accent: "us",
    })) {
      events.push(event);
    }
    const paragraphs = events.filter(
      (event): event is AnnotationEvent & { type: "paragraph" } => event.type === "paragraph",
    );
    expect(paragraphs.length).toBeGreaterThan(0);
    for (const paragraph of paragraphs) {
      expect(paragraph.source).toBe("fallback");
      expect(paragraph.warning).toBe("The model's response could not be parsed; offline rhythm rules used.");
      expect(paragraph.warning).not.toContain("not json");
    }
  });
});
