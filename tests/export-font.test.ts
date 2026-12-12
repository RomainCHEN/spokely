import { describe, expect, it } from "vitest";
import { DEMO_SCORE } from "@/lib/demo";
import { loadExportFontCss } from "@/lib/export/fonts";
import { renderScoreSvg } from "@/lib/export/score-svg";
import type { Score } from "@/lib/score/types";

const GENERATED = "2026-12-12 09:30";

function demo(): Score {
  return JSON.parse(JSON.stringify(DEMO_SCORE)) as Score;
}

function render(fontFaceCss?: string): string {
  return renderScoreSvg(demo(), { generatedAt: GENERATED, lang: "en", fontFaceCss });
}

describe("loadExportFontCss", () => {
  it("returns normal and italic faces whose data URLs are woff2 files", async () => {
    const css = await loadExportFontCss();
    const faces = css.match(/@font-face\s*\{[^}]*\}/g) ?? [];
    expect(faces).toHaveLength(2);
    expect(faces[0]).toContain("font-style: normal");
    expect(faces[1]).toContain("font-style: italic");
    for (const face of faces) {
      expect(face).toContain("font-family: 'Instrument Serif'");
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
    expect(css.match(/url\(/g)).toHaveLength(2);
  });
});

describe("renderScoreSvg with fontFaceCss", () => {
  it("writes the faces into the style block and puts Instrument Serif first", async () => {
    const css = await loadExportFontCss();
    const svg = render(css);
    const style = /<style><!\[CDATA\[([\s\S]*?)\]\]><\/style>/.exec(svg)?.[1] ?? "";
    expect(style).toContain("@font-face");
    expect(style).toMatch(/font-family: 'Instrument Serif', Georgia/);
    expect(style).toContain("data:font/woff2;base64,");
  });

  it("keeps the export free of external requests", async () => {
    const svg = render(await loadExportFontCss());
    const urls = svg.match(/https?:\/\/[^\s"')]+/g) ?? [];
    expect(urls.every((url) => url.startsWith("http://www.w3.org/"))).toBe(true);
    expect(svg).not.toMatch(/@import/);
  });

  it("keeps the same words, marks and structure; only the style block and widths change", async () => {
    const plain = render();
    const withFont = render(await loadExportFontCss());
    const texts = (svg: string) =>
      [...svg.matchAll(/<text[^>]*>([^<]*(?:<tspan[^>]*>[^<]*<\/tspan>)*[^<]*)<\/text>/g)].map((m) => m[1]);
    expect(texts(withFont)).toEqual(texts(plain));
    for (const tag of ["<path", "<rect", "<line", "<text", "<tspan"]) {
      expect(withFont.split(tag).length).toBe(plain.split(tag).length);
    }
  });

  it("lays out with the font's measured widths, so words sit closer than in the system stack", async () => {
    const xs = (svg: string) =>
      [...svg.matchAll(/<text x="([\d.]+)" y="[\d.]+" font-family="Georgia[^>]*font-size="(?:21|18\.06)"/g)].map(
        (m) => Number(m[1]),
      );
    const plain = xs(render());
    const withFont = xs(render(await loadExportFontCss()));
    expect(withFont.length).toBe(plain.length);
    expect(withFont.length).toBeGreaterThan(10);
    const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
    expect(sum(withFont)).toBeLessThan(sum(plain));
  });

  it("cannot be broken out of CDATA by the css argument", () => {
    const svg = render("/* ]]><script>alert(1)</script> */");
    expect(svg).not.toContain("]]><script>alert(1)");
  });
});

describe("renderScoreSvg without fontFaceCss", () => {
  it("emits no font rules and keeps the system serif stack", () => {
    const svg = render();
    expect(svg).not.toContain("@font-face");
    expect(svg).not.toContain("Instrument Serif");
    expect(svg).not.toContain("data:font");
    expect(svg).toContain(`font-family="Georgia, 'Iowan Old Style'`);
    expect(svg).toContain("<style><![CDATA[\ntext { white-space: pre; }");
  });

  it("matches the output of passing undefined explicitly", () => {
    expect(render(undefined)).toBe(
      renderScoreSvg(demo(), { generatedAt: GENERATED, lang: "en" }),
    );
  });
});
