import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { TONE_PATHS } from "@/components/score/tone-contour";
import { COPY } from "@/lib/copy";
import { DEMO_SCORE } from "@/lib/demo";
import {
  DIMENSIONS,
  MAX_DIMENSIONS,
  UNCERTAIN_BELOW,
  cuesPerHundredWords,
  dimensionsOf,
  drawnMarks,
  isShownWeak,
  isUncertain,
  lineMarks,
  neverWeak,
  printKey,
  tallyCues,
  tokenCues,
} from "@/lib/score/cues";
import { CLEAR_LAYERS, DEFAULT_LAYERS, FLOW_LAYERS, layersForPreset, type ScoreLayers } from "@/lib/score/layers";
import { isWeakable } from "@/lib/score/lexicon";
import { TONES, type ScoreGroup, type ScoreToken } from "@/lib/score/types";
import { contrast, grey, over, parseColor, type Rgb } from "./helpers/color";
import { contourColor, emOrNumber, papers, resolved, styleOf, variable, type Theme } from "./helpers/css-tokens";
import fixture from "./fixtures/score-samples.json";

const THEMES: Theme[] = ["light", "dark", "print"];
const TEXT_MIN = 4.5;
const NON_TEXT_MIN = 3;

const ALL_OFF: ScoreLayers = { focus: false, weak: false, chunks: false, links: false, tones: false, pauses: false };

/** Captured model output (clear preset) grouped by sample, plus the shipped demo. */
const SAMPLES: Record<string, ScoreGroup[]> = {
  DEMO_SCORE: DEMO_SCORE.paragraphs.flatMap((paragraph) => paragraph.groups),
};
for (const paragraph of fixture.paragraphs as { sample: string; groups: ScoreGroup[] }[]) {
  (SAMPLES[paragraph.sample] ??= []).push(...paragraph.groups);
}

function color(selector: string, prop: string, theme: Theme): Rgb {
  return parseColor(resolved(selector, prop, theme));
}

/** Border color and opacity of the anchor's hollow dot. */
function anchorRing(theme: Theme): { color: Rgb; opacity: number } {
  const selector = '.score-token[data-anchor="true"]::after';
  const style = styleOf(selector, theme);
  const border = style.get("border-color") ?? style.get("border") ?? "";
  const raw = border.split(/\s+/).pop() ?? "";
  const value = raw.startsWith("var(") ? raw : border.includes("var(") ? border.slice(border.indexOf("var(")) : raw;
  return {
    color: parseColor(resolved(selector, style.has("border-color") ? "border-color" : "border", theme).split(/\s+/).pop() ?? value),
    opacity: Number(style.get("opacity") ?? 1),
  };
}

describe("contrast per theme (light page, dark rehearsal stage, print)", () => {
  for (const theme of THEMES) {
    for (const [paperName, paper] of Object.entries(papers(theme))) {
      describe(`${theme} on ${paperName}`, () => {
        it.each([
          ["weak form", '.score-token[data-stress="0"]'],
          ["normal word", '.score-token[data-stress="1"]'],
          ["stressed word", '.score-token[data-stress="2"]'],
          ["punctuation", ".score-token--punct"],
          ["? and ! glyph", ".score-uncertain"],
        ])("%s text is at least 4.5:1", (_name, selector) => {
          expect(contrast(color(selector, "color", theme), paper)).toBeGreaterThanOrEqual(TEXT_MIN);
        });

        it("marks that are not text are at least 3:1", () => {
          const ring = anchorRing(theme);
          const marks: [string, Rgb][] = [
            ["nucleus underline", color('.score-token[data-nucleus="true"]', "text-decoration-color", theme)],
            ["anchor ring", over(ring.color, paper, ring.opacity)],
            ["link arc", color(".score-link", "color", theme)],
            ["merged-link arc", color('.score-link[data-kind="coalescence"]', "color", theme)],
            ...TONES.map((tone): [string, Rgb] => [`contour ${tone}`, contourColor(tone, theme)]),
          ];
          for (const [name, mark] of marks) {
            expect(contrast(mark, paper), `${theme}/${paperName}: ${name}`).toBeGreaterThanOrEqual(NON_TEXT_MIN);
          }
        });
      });
    }
  }
});

describe("weak forms carry a non-color cue", () => {
  for (const theme of THEMES) {
    it(`${theme}: smaller and lighter than a normal word, without opacity`, () => {
      const weak = '.score-token[data-stress="0"]';
      const normal = '.score-token[data-stress="1"]';
      expect(emOrNumber(resolved(weak, "font-size", theme))).toBeLessThanOrEqual(0.9);
      expect(emOrNumber(resolved(weak, "font-weight", theme))).toBeLessThan(emOrNumber(resolved(normal, "font-weight", theme)));
      for (const selector of [weak, ".score-token", ".score"]) {
        expect(styleOf(selector, theme).has("opacity"), `${theme}: ${selector} sets opacity`).toBe(false);
      }
    });
  }

  it("weak words are not drawn at less than 0.8 of the line size", () => {
    expect(emOrNumber(resolved('.score-token[data-stress="0"]', "font-size", "light"))).toBeGreaterThanOrEqual(0.8);
  });
});

describe("no cue lives in hue alone", () => {
  it("the five tone contours have five different shapes", () => {
    expect(new Set(Object.values(TONE_PATHS)).size).toBe(TONES.length);
  });

  it("the stressed-syllable tint is kept when printing and shows as a luminance step", () => {
    expect(styleOf(".score-peak", "print").get("print-color-adjust")).toBe("exact");
    for (const theme of THEMES) {
      const background = styleOf(".score-peak", theme).get("background") ?? "";
      const share = Number(/var\(--score-accent\)\s+(\d+)%/.exec(background)?.[1]) / 100;
      expect(share).toBeGreaterThan(0);
      const accent = parseColor(variable("--score-accent", theme));
      for (const [name, paper] of Object.entries(papers(theme))) {
        expect(contrast(over(accent, paper, share), paper), `${theme}/${name}`).toBeGreaterThanOrEqual(1.2);
      }
    }
  });

  it("keeps a non-colour dotted underline on the printed peak", () => {
    const peak = styleOf(".score-peak", "print");
    expect(peak.get("text-decoration-line")).toBe("underline");
    expect(peak.get("text-decoration-style")).toBe("dotted");
  });

  it("the printed palette separates in greyscale, not by hue alone", () => {
    const paper = papers("print").sheet;
    const greyOf = (selector: string) => grey(color(selector, "color", "print"));
    const weak = greyOf('.score-token[data-stress="0"]');
    const normal = greyOf('.score-token[data-stress="1"]');
    const stressed = greyOf('.score-token[data-stress="2"]');
    expect(grey(paper)).toBeGreaterThan(weak);
    expect(weak - normal).toBeGreaterThan(15);
    expect(normal - stressed).toBeGreaterThan(10);

    const share = Number(/var\(--score-accent\)\s+(\d+)%/.exec(styleOf(".score-peak", "print").get("background") ?? "")?.[1]) / 100;
    const tint = over(parseColor(variable("--score-accent", "print")), paper, share);
    expect(grey(paper) - grey(tint)).toBeGreaterThan(20);
  });
});

describe("words that are never shown weak", () => {
  const MODALS = ["will", "would", "shall", "should", "can", "could", "may", "might", "must", "I'll", "we'd"];
  const NEGATIONS = ["not", "no", "never", "nor", "without", "none", "nothing", "can't", "don't", "ain't", "needn't", "Isn't"];
  const NUMBERS = ["2025", "3", "$5", "10%", "1st", "3.5"];

  it.each([...MODALS, ...NEGATIONS, ...NUMBERS])("%s", (word) => {
    expect(neverWeak(word, "and")).toBe(true);
  });

  it("acronyms and mid-sentence capitalised words are names", () => {
    expect(neverWeak("US", "in")).toBe(true);
    expect(neverWeak("IT,", "the")).toBe(true);
    expect(neverWeak("May", "said")).toBe(true);
    expect(neverWeak("Will", "Mr.")).toBe(true);
  });

  it("ordinary function words and sentence-initial words may be weak", () => {
    for (const [word, previous] of [["the", "and"], ["of", "most"], ["The", "done."], ["The", undefined], ["I'm", "and"], ["a", "I'm"]] as const) {
      expect(neverWeak(word, previous), `${word} after ${previous}`).toBe(false);
    }
  });

  it("covers every modal the closed-class word list treats as weakable", () => {
    for (const modal of MODALS.filter((word) => /^[a-z]+$/.test(word))) {
      expect(neverWeak(modal)).toBe(true);
      const token: ScoreToken = { i: 0, text: modal, stress: 0 };
      expect(isShownWeak(token, FLOW_LAYERS)).toBe(false);
    }
  });

  it("holds on every captured token, including model output that marked a modal weak", () => {
    let markedWeak = 0;
    let hidden = 0;
    for (const groups of Object.values(SAMPLES)) {
      groups.forEach((group, groupIndex) => {
        const previousText = groupIndex > 0 ? groups[groupIndex - 1].tokens.at(-1)?.text : undefined;
        const cues = tokenCues(group, FLOW_LAYERS, previousText);
        group.tokens.forEach((token, index) => {
          const before = index === 0 ? previousText : group.tokens[index - 1].text;
          if (token.stress === 0 && isWeakable(token.text) && neverWeak(token.text, before)) {
            markedWeak += 1;
            if (!cues[index].weak) hidden += 1;
          }
          if (cues[index].weak) expect(neverWeak(token.text, before), token.text).toBe(false);
        });
      });
    }
    expect(markedWeak).toBeGreaterThan(0);
    expect(hidden).toBe(markedWeak);
  });
});

describe("one mark per line, at most two dimensions per word", () => {
  const sets: [string, ScoreLayers][] = [
    ["default layers", DEFAULT_LAYERS],
    ["flow layers", FLOW_LAYERS],
  ];

  for (const [layerName, layers] of sets) {
    for (const [sample, groups] of Object.entries(SAMPLES)) {
      it(`${sample}, ${layerName}`, () => {
        groups.forEach((group, groupIndex) => {
          const previousText = groupIndex > 0 ? groups[groupIndex - 1].tokens.at(-1)?.text : undefined;
          const marks = lineMarks(group, layers, previousText);
          expect(marks.nucleus).toBeLessThanOrEqual(1);
          expect(marks.contour).toBeLessThanOrEqual(1);
          expect(marks.anchor).toBeLessThanOrEqual(1);
          const cues = tokenCues(group, layers, previousText);
          expect(cues.filter((cue) => cue.anchor && cue.nucleus)).toHaveLength(0);
          for (const cue of cues) {
            expect(dimensionsOf(cue).length).toBeLessThanOrEqual(MAX_DIMENSIONS);
          }
        });
      });
    }
  }

  it("a line has at most two bold words: the nucleus and one secondary peak", () => {
    for (const [sample, groups] of Object.entries(SAMPLES)) {
      groups.forEach((group, index) => {
        const bold = tokenCues(group, FLOW_LAYERS).filter((cue) => cue.emphasis || cue.anchor).length;
        expect(bold, `${sample} line ${index}`).toBeLessThanOrEqual(2);
      });
    }
  });

  it("a word with every cue keeps its two strongest dimensions", () => {
    const group: ScoreGroup = {
      tokens: [
        { i: 0, text: "major", stress: 2, peak: "ma", link: "rlink", join: true },
        { i: 1, text: "at", stress: 0 },
      ],
      nucleus: 0,
      tone: "fall",
      pause: "breath",
    };
    const [first] = tokenCues(group, FLOW_LAYERS);
    expect(dimensionsOf(first)).toEqual(["focus", "link"]);
    expect(first.peak).toBe(false);
    expect(first.join).toBe(false);
  });

  it("a weak word keeps its link before its join and its tinted syllable", () => {
    const group: ScoreGroup = {
      tokens: [
        { i: 0, text: "so", stress: 1 },
        { i: 1, text: "and", stress: 0, join: true, link: "liaison", peak: "an" },
        { i: 2, text: "money.", stress: 2 },
      ],
      nucleus: 2,
      tone: "fall",
      pause: "breath",
    };
    expect(dimensionsOf(tokenCues(group, FLOW_LAYERS)[1])).toEqual(["link", "weak"]);
  });

  it("the dimension list is the one the spec names", () => {
    expect([...DIMENSIONS]).toEqual(["focus", "anchor", "link", "weak", "join", "peak"]);
  });

  it("turning every layer off draws no cue", () => {
    for (const groups of Object.values(SAMPLES)) {
      expect(tallyCues(groups, ALL_OFF).cues).toBe(0);
    }
  });
});

describe("cue density (cues per 100 words)", () => {
  // Research gives <= 8 (B1-B2) and <= 12 (C1+) as untested starting
  // hypotheses (research/02 section 5.1). The shipped defaults are far above
  // them; this ceiling only stops the density from growing unnoticed.
  const DEFAULT_CEILING = 80;
  const FLOW_CEILING = 130;

  it("reports the numbers per sample and holds the ceilings", () => {
    const rows = Object.entries(SAMPLES).map(([sample, groups]) => {
      const clear = tallyCues(groups, DEFAULT_LAYERS);
      const flow = tallyCues(groups, FLOW_LAYERS);
      return {
        sample,
        words: clear.words,
        "cpw default": Number(cuesPerHundredWords(clear).toFixed(1)),
        "cpw flow": Number(cuesPerHundredWords(flow).toFixed(1)),
      };
    });
    console.table(rows);
    for (const row of rows) {
      expect(row["cpw default"], row.sample).toBeLessThanOrEqual(DEFAULT_CEILING);
      expect(row["cpw flow"], row.sample).toBeLessThanOrEqual(FLOW_CEILING);
    }
  });
});

describe("defaults", () => {
  it("keeps the layers the owner chose", () => {
    expect(DEFAULT_LAYERS).toEqual({ focus: true, weak: false, chunks: false, links: true, tones: true, pauses: true });
    expect(layersForPreset("clear")).toEqual(CLEAR_LAYERS);
    expect(layersForPreset("clear")).toEqual({ ...DEFAULT_LAYERS, weak: true });
    expect(layersForPreset("executive")).toEqual(DEFAULT_LAYERS);
    expect(layersForPreset("natural")).toEqual(FLOW_LAYERS);
    expect(layersForPreset("story")).toEqual(FLOW_LAYERS);
  });

  it("prints exactly the marks the clear preset draws", () => {
    const key = printKey(COPY.en.studio.printKey, layersForPreset("clear"));
    expect(key).toContain(COPY.en.studio.printKey.weak);
    expect(key).not.toContain(COPY.en.studio.printKey.joins);
  });
});

describe("low confidence is shown", () => {
  const group = (confidence?: number): ScoreGroup => ({
    tokens: [{ i: 0, text: "Maybe.", stress: 2 }],
    nucleus: 0,
    tone: "fall",
    pause: "breath",
    confidence,
  });

  it("marks a line below the threshold, in every layer setting", () => {
    expect(UNCERTAIN_BELOW).toBe(0.55);
    for (const layers of [ALL_OFF, DEFAULT_LAYERS, FLOW_LAYERS]) {
      expect(lineMarks(group(0.54), layers).uncertain).toBe(1);
      expect(lineMarks(group(0.55), layers).uncertain).toBe(0);
    }
    expect(isUncertain(group(undefined))).toBe(false);
  });

  it("has an accessible name and a legend entry in both languages", () => {
    for (const lang of ["en", "zh"] as const) {
      const copy = COPY[lang];
      expect(copy.score.uncertain.length).toBeGreaterThan(10);
      expect(copy.score.unavailableLine.length).toBeGreaterThan(10);
      expect(copy.legend.uncertain.length).toBeGreaterThan(0);
      expect(copy.legend.withheld.length).toBeGreaterThan(0);
    }
  });
});

describe("current line while the voice speaks", () => {
  const gutterRule = ".score--gutter .score-line::before";
  const currentRule = ".score--gutter .score-line--current::before";
  const px = (value: string) => Number(/^(\d+(?:\.\d+)?)px$/.exec(value.trim())?.[1]);
  const stylesheet = fs.readFileSync(path.resolve(import.meta.dirname, "../src/app/globals.css"), "utf8");

  it("differs from the other lines in rule weight, not hue alone", () => {
    expect(px(resolved(currentRule, "width", "light"))).toBeGreaterThanOrEqual(px(resolved(gutterRule, "width", "light")) * 3);
  });

  it("draws its rule at least 3:1 against both papers", () => {
    for (const [name, paper] of Object.entries(papers("light"))) {
      expect(contrast(color(currentRule, "background", "light"), paper), name).toBeGreaterThanOrEqual(NON_TEXT_MIN);
    }
  });

  it("is not printed", () => {
    expect(styleOf(".score-line--current", "print").get("background")).toBe("transparent");
    expect(styleOf(".score-line--current", "print").get("box-shadow")).toBe("none");
    expect(styleOf(gutterRule, "print").get("display")).toBe("none");
  });

  it("uses no opacity", () => {
    expect(styleOf(".score-line--current", "light").has("opacity")).toBe(false);
    expect(styleOf(currentRule, "light").has("opacity")).toBe(false);
  });

  it("moves without animation when the reader prefers reduced motion", () => {
    expect(styleOf(".score-line--current", "light").get("transition")).toBeDefined();
    // The global rule shortens every transition to 0.001 ms.
    expect(stylesheet).toMatch(/prefers-reduced-motion: reduce\)\s*\{[^}]*\*,[^}]*transition-duration: 0\.001ms !important/s);
  });
});

describe("legend and onboarding describe what is drawn", () => {
  const legendSource = fs.readFileSync(path.resolve(import.meta.dirname, "../src/components/score/legend.tsx"), "utf8");
  // dimension on the page -> legend entry
  const ENTRIES: Record<string, keyof typeof COPY.en.legend> = {
    focus: "focus",
    anchor: "anchor",
    link: "linking",
    weak: "weak",
    join: "chunk",
    peak: "peak",
    tone: "tone",
    pause: "pause",
    uncertain: "uncertain",
    withheld: "withheld",
  };

  it("has an entry, with a label in both languages, for every dimension", () => {
    for (const dimension of [...DIMENSIONS, "tone", "pause", "uncertain", "withheld"]) {
      const key = ENTRIES[dimension];
      expect(key, dimension).toBeDefined();
      expect(legendSource, `legend.tsx draws ${key}`).toContain(`t.legend.${key}`);
      for (const lang of ["en", "zh"] as const) {
        expect(COPY[lang].legend[key].trim().length, `${lang}.${key}`).toBeGreaterThan(0);
      }
    }
  });

  it("the printed key lists exactly the marks the layers draw, in both languages", () => {
    const layerSets: Record<string, ScoreLayers> = {
      default: DEFAULT_LAYERS,
      flow: FLOW_LAYERS,
      "focus only": { ...ALL_OFF, focus: true },
      "tones only": { ...ALL_OFF, tones: true },
      "all off": ALL_OFF,
    };
    for (const lang of ["en", "zh"] as const) {
      const text = COPY[lang].studio.printKey;
      const has = (key: string, layers: ScoreLayers) => printKey(text, layers).includes(key);
      for (const [name, layers] of Object.entries(layerSets)) {
        const label = `${lang} ${name}`;
        expect(has(text.uncertain, layers), `${label}: ?`).toBe(true);
        expect(has(text.anchor, layers), `${label}: anchor`).toBe(layers.focus);
        expect(has(text.peak, layers), `${label}: peak`).toBe(layers.focus);
        expect(has(text.weak, layers), `${label}: weak`).toBe(layers.weak);
        expect(has(text.links, layers), `${label}: links`).toBe(layers.links);
        expect(has(text.joins, layers), `${label}: joins`).toBe(layers.chunks);
        expect(has(text.pauses, layers), `${label}: pauses`).toBe(layers.pauses);
        expect(has(text.nucleus, layers), `${label}: bold + contour`).toBe(layers.focus && layers.tones);
        expect(has(text.nucleusUnderline, layers), `${label}: bold + underline`).toBe(layers.focus && !layers.tones);
        expect(has(text.contour, layers), `${label}: contour`).toBe(!layers.focus && layers.tones);
      }
    }
  });

  it("lists only the optional marks this score actually draws", () => {
    const text = COPY.en.studio.printKey;
    const noOptional = drawnMarks(
      [{ tokens: [{ i: 0, text: "Word.", stress: 2 }], nucleus: 0, tone: "fall", pause: "none" }],
      FLOW_LAYERS,
    );
    expect(noOptional).toEqual({ anchor: false, peak: false, weak: false, link: false, join: false, pause: false });
    const sparse = printKey(text, FLOW_LAYERS, noOptional);
    expect(sparse).toContain(text.nucleus);
    expect(sparse).toContain(text.uncertain);
    for (const absent of [text.anchor, text.peak, text.weak, text.links, text.joins, text.pauses]) {
      expect(sparse).not.toContain(absent);
    }

    // The shipped demo has peaks and weak forms, so its key keeps both.
    const demoGroups = DEMO_SCORE.paragraphs.flatMap((paragraph) => paragraph.groups);
    const demoMarks = drawnMarks(demoGroups, FLOW_LAYERS);
    expect(demoMarks.peak).toBe(true);
    expect(demoMarks.weak).toBe(true);
    const full = printKey(text, FLOW_LAYERS, demoMarks);
    expect(full).toContain(text.peak);
    expect(full).toContain(text.weak);
    expect(full).toContain(text.anchor);
  });

  it("onboarding names the marks in English", () => {
    for (const text of [COPY.en.studio.onboardingBody, COPY.en.studio.onboardingBodyCompact]) {
      for (const pattern of [/nucleus/i, /contour/i, /anchor/i, /weak/i, /arcs?/i, /‿/, /bar/i, /breath/i, /One line per sentence/, /\?/]) {
        expect(text).toMatch(pattern);
      }
      expect(text).not.toMatch(/gr[ae]y/i);
    }
  });

  it("onboarding names the marks in Chinese, with 标注 and without the retired nouns", () => {
    expect(COPY.zh.studio.onboardingTitle).toContain("标注");
    for (const text of [COPY.zh.studio.onboardingBody, COPY.zh.studio.onboardingBodyCompact]) {
      for (const pattern of [/调核/, /语调线/, /次峰/, /读轻/, /连读/, /‿/, /竖线/, /换气/, /一句话一行/, /小问号/]) {
        expect(text).toMatch(pattern);
      }
      expect(text).not.toMatch(/灰色|谱面|韵律谱/);
    }
    for (const value of Object.values(COPY.zh.legend)) expect(value).not.toMatch(/谱面|韵律谱/);
  });
});
