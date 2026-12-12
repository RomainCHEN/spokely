import { describe, expect, it } from "vitest";
import { studioStep, type StudioProgress } from "@/lib/studio-steps";

const base: StudioProgress = { words: 0, scoring: false, hasScore: false, played: false, rehearsing: false };
const at = (patch: Partial<StudioProgress>) => studioStep({ ...base, ...patch });

describe("studioStep", () => {
  it("stays on paste until the script has enough words", () => {
    expect(at({})).toBe("paste");
    expect(at({ words: 3 })).toBe("paste");
  });

  it("moves to mark once the script can be scored, and stays there while scoring", () => {
    expect(at({ words: 4 })).toBe("mark");
    expect(at({ words: 40, scoring: true })).toBe("mark");
  });

  it("moves to listen when a score is on the page", () => {
    expect(at({ words: 40, hasScore: true })).toBe("listen");
  });

  it("keeps a restored score on listen even if the script box is empty", () => {
    expect(at({ words: 0, hasScore: true })).toBe("listen");
  });

  it("lights rehearse after a clip has played or the teleprompter opened", () => {
    expect(at({ words: 40, hasScore: true, played: true })).toBe("rehearse");
    expect(at({ words: 40, hasScore: true, rehearsing: true })).toBe("rehearse");
  });

  it("returns to mark while a new score is being made", () => {
    expect(at({ words: 40, hasScore: true, played: true, scoring: true })).toBe("mark");
  });
});
