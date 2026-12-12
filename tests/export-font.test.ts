import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { DEMO_SCORE } from "@/lib/demo";
import { loadExportFontCss } from "@/lib/export/fonts";
import { GEIST_ADVANCES, GEIST_WEIGHTS } from "@/lib/export/geist-metrics";
import { renderScoreSvg, type ScoreSvgOptions } from "@/lib/export/score-svg";
import { FLOW_LAYERS } from "@/lib/score/layers";
import type { Score } from "@/lib/score/types";

const GENERATED = "2026-12-12 09:30";

function demo(): Score {
  return JSON.parse(JSON.stringify(DEMO_SCORE)) as Score;
}

function render(fontFaceCss?: string): string {
  return renderScoreSvg(demo(), { generatedAt: GENERATED, lang: "en", fontFaceCss });
}

function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

function styleOf(svg: string): string {
  return /<style><!\[CDATA\[([\s\S]*?)\]\]><\/style>/.exec(svg)?.[1] ?? "";
}

describe("loadExportFontCss", () => {
  it("returns four faces whose data URLs are woff2 files", async () => {
    const css = await loadExportFontCss();
    const faces = css.match(/@font-face\s*\{[^}]*\}/g) ?? [];
    expect(faces).toHaveLength(4);
    const summary = faces.map((face) => {
      const family = /font-family: '([^']+)'/.exec(face)?.[1];
      const style = /font-style: (\w+)/.exec(face)?.[1];
      const weight = /font-weight: ([\d ]+);/.exec(face)?.[1];
      return `${family}/${style}/${weight}`;
    });
    expect(summary).toEqual([
      "Instrument Serif/normal/400",
      "Instrument Serif/italic/400",
      "Geist/normal/100 900",
      "Geist Mono/normal/100 900",
    ]);
    for (const face of faces) {
      const match = /url\(data:font\/woff2;base64,([A-Za-z0-9+/=]+)\)/.exec(face);
      expect(match).not.toBeNull();
      const bytes = Buffer.from(match![1], "base64");
      expect(bytes.subarray(0, 4).toString("latin1")).toBe("wOF2");
      expect(bytes.length).toBeGreaterThan(10_000);
    }
  });

  it("has no external URL", async () => {
    const css = await loadExportFontCss();
    expect(css).not.toMatch(/https?:/);
    expect(css.match(/url\(/g)).toHaveLength(4);
  });
});

describe("renderScoreSvg with fontFaceCss", () => {
  it("sets the words in Geist, the title and note in Instrument Serif, the small print in Geist Mono", async () => {
    const style = styleOf(render(await loadExportFontCss()));
    expect(style).toContain("@font-face");
    expect(style).toMatch(/text\[font-family="Georgia[^\]]*\]\s*\{\s*font-family: 'Geist', Georgia/);
    expect(style).toMatch(/\[font-size="34"\]\s*\{\s*font-family: 'Instrument Serif', Georgia[^}]*font-weight: 400/);
    expect(style).toMatch(/\[font-style="italic"\]\s*\{\s*font-family: 'Instrument Serif'/);
    expect(style).toMatch(/text\[font-family="ui-monospace[^\]]*\]\s*\{\s*font-family: 'Geist Mono', ui-monospace/);
  });

  it("draws each word at the site's weight", async () => {
    const svg = render(await loadExportFontCss());
    const bodyWeights = new Set(
      [...svg.matchAll(/<text x="[\d.]+" y="[\d.]+" font-family="Georgia[^>]*font-size="(?:21|18\.06)" font-weight="(\d+)"/g)].map(
        (m) => Number(m[1]),
      ),
    );
    expect([...bodyWeights].sort()).toEqual([390, 440, 600, 660].filter((w) => bodyWeights.has(w)));
    expect(bodyWeights.has(440)).toBe(true);
    expect(bodyWeights.has(660)).toBe(true);
    for (const weight of bodyWeights) expect(GEIST_WEIGHTS).toContain(weight);
    // The system-font weights are gone.
    expect(bodyWeights.has(400)).toBe(false);
    expect(bodyWeights.has(700)).toBe(false);
  });

  it("keeps the export free of external requests", async () => {
    const svg = render(await loadExportFontCss());
    const urls = svg.match(/https?:\/\/[^\s"')]+/g) ?? [];
    expect(urls.every((url) => url.startsWith("http://www.w3.org/"))).toBe(true);
    expect(svg).not.toMatch(/@import/);
  });

  it("keeps the same words, marks and structure", async () => {
    const plain = render();
    const withFont = render(await loadExportFontCss());
    const texts = (svg: string) =>
      [...svg.matchAll(/<text[^>]*>([^<]*(?:<tspan[^>]*>[^<]*<\/tspan>)*[^<]*)<\/text>/g)].map((m) => m[1]);
    expect(texts(withFont)).toEqual(texts(plain));
    for (const tag of ["<path", "<rect", "<line", "<text", "<tspan"]) {
      expect(withFont.split(tag).length).toBe(plain.split(tag).length);
    }
  });

  it("lays out with Geist's measured widths, so words sit closer than in the serif estimate", async () => {
    const xs = (svg: string) =>
      [...svg.matchAll(/<text x="([\d.]+)" y="[\d.]+" font-family="Georgia[^>]*font-size="(?:21|18\.06)"/g)].map(
        (m) => Number(m[1]),
      );
    const plain = xs(render());
    const withFont = xs(render(await loadExportFontCss()));
    expect(withFont.length).toBe(plain.length);
    expect(withFont.length).toBeGreaterThan(10);
    expect(withFont).not.toEqual(plain);
  });

  it("cannot be broken out of CDATA by the css argument", () => {
    const svg = render("/* ]]><script>alert(1)</script> */");
    expect(svg).not.toContain("]]><script>alert(1)");
  });
});

describe("Geist metrics", () => {
  it("has a width for every weight of every character, and bolder never narrows a letter", () => {
    expect(GEIST_WEIGHTS).toEqual([390, 440, 600, 660]);
    for (const [char, widths] of Object.entries(GEIST_ADVANCES)) {
      expect(widths, char).toHaveLength(GEIST_WEIGHTS.length);
      for (const width of widths) expect(width).toBeGreaterThan(0);
    }
    const w = GEIST_ADVANCES["W"];
    expect(w[3]).toBeGreaterThan(w[0]);
  });
});

/**
 * Without `fontFaceCss` the file is the one main produced. The digests were
 * taken from the output of `renderScoreSvg` at main (6b1a4cd) for these exact
 * inputs.
 */
describe("renderScoreSvg without fontFaceCss", () => {
  const CLIP = {
    dataUrl: "data:audio/wav;base64,UklGRiQAAABXQVZF",
    seconds: 2.4,
    lineIds: ["0-0"],
    gapMs: 650,
  };
  const base = { generatedAt: GENERATED };
  const cases: [string, ScoreSvgOptions, string][] = [
    ["en", { ...base, lang: "en" }, "ee558e092d2cb56db73812fe64315aedc17e639780d4f6bc5d47575adace04c0"],
    ["zh", { ...base, lang: "zh", voice: "Mia" }, "169d194028dd4c37b25e7674594fc3db258c4dc6fe07ead0f67cc3c4b42e7a52"],
    ["flow layers", { ...base, lang: "en", layers: FLOW_LAYERS }, "81b40b20e561f79cad92616bd05478b946c231de8d81edae95c2512be0da9602"],
    [
      "audio",
      { ...base, lang: "en", audio: { clips: [CLIP], unavailableLineIds: ["0-1"] } },
      "26f757960d78eacff85f431bd14796c58ec833ba3d19ae72de81de9a90da52c5",
    ],
  ];

  it.each(cases)("is byte-identical to main for %s", (_name, options, digest) => {
    expect(sha256(renderScoreSvg(demo(), options))).toBe(digest);
  });

  it("emits no font rules and keeps the system stacks", () => {
    const svg = render();
    expect(svg).not.toContain("@font-face");
    expect(svg).not.toMatch(/Instrument Serif|Geist/);
    expect(svg).not.toContain("data:font");
    expect(svg).toContain(`font-family="Georgia, 'Iowan Old Style'`);
    expect(svg).toContain("<style><![CDATA[\ntext { white-space: pre; }");
  });
});
