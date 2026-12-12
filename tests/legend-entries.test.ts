import { describe, expect, it } from "vitest";
import { COPY } from "@/lib/copy";
import { DEMO_SCORE } from "@/lib/demo";
import { drawnLegendEntries, LEGEND_ENTRIES, type LegendEntry } from "@/lib/score/cues";
import { DEFAULT_LAYERS, FLOW_LAYERS, type ScoreLayers } from "@/lib/score/layers";
import type { ScoreGroup } from "@/lib/score/types";

const ALL_OFF: ScoreLayers = { focus: false, weak: false, chunks: false, links: false, tones: false, pauses: false };
const demoGroups = DEMO_SCORE.paragraphs.flatMap((paragraph) => paragraph.groups);
const plain: ScoreGroup = {
  tokens: [{ i: 0, text: "Word.", stress: 2 }],
  nucleus: 0,
  tone: "fall",
  pause: "none",
};

// Legend entries whose label lives under a different copy key.
const LABEL_KEY: Record<LegendEntry, keyof typeof COPY.en.legend> = {
  focus: "focus",
  weak: "weak",
  anchor: "anchor",
  chunk: "chunk",
  peak: "peak",
  linking: "linking",
  tone: "tone",
  pause: "pause",
  uncertain: "uncertain",
  withheld: "withheld",
};

describe("drawnLegendEntries", () => {
  it("lists a mark only when the page draws it", () => {
    expect(drawnLegendEntries([plain], DEFAULT_LAYERS, false)).toEqual(["focus", "tone"]);
  });

  it("follows the layers: switching a layer off removes its marks from the key", () => {
    const withFlow = drawnLegendEntries(demoGroups, FLOW_LAYERS, false);
    const focusOnly = drawnLegendEntries(demoGroups, { ...ALL_OFF, focus: true }, false);
    expect(withFlow).toContain("weak");
    expect(focusOnly).not.toContain("weak");
    expect(focusOnly).not.toContain("tone");
    expect(focusOnly).toContain("focus");
    expect(drawnLegendEntries(demoGroups, ALL_OFF, false)).not.toContain("focus");
  });

  it("shows the skipped mark only when a line was skipped", () => {
    expect(drawnLegendEntries(demoGroups, DEFAULT_LAYERS, false)).not.toContain("withheld");
    expect(drawnLegendEntries(demoGroups, DEFAULT_LAYERS, true)).toContain("withheld");
  });

  it("returns entries in the legend's own order", () => {
    const entries = drawnLegendEntries(demoGroups, FLOW_LAYERS, true);
    expect(entries).toEqual(LEGEND_ENTRIES.filter((entry) => entries.includes(entry)));
  });

  it("has a label for every entry in both languages", () => {
    for (const lang of ["en", "zh"] as const) {
      for (const entry of LEGEND_ENTRIES) {
        expect(COPY[lang].legend[LABEL_KEY[entry]].trim().length, `${lang}.${entry}`).toBeGreaterThan(0);
      }
    }
  });
});
