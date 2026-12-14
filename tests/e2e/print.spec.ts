import { test, expect, type Page } from "@playwright/test";
import { COPY } from "../../src/lib/copy";
import { DEMO_SCORE } from "../../src/lib/demo";
import { buildScore } from "../../src/lib/score/assemble";
import { fallbackGroups } from "../../src/lib/score/fallback";
import { tokenizeScript } from "../../src/lib/score/tokenize";
import type { Score } from "../../src/lib/score/types";

/** A realistic long sheet: 12 source paragraphs, 4 sentences each, 48 sentence lines. */
const SENTENCES = [
  "Most of us can write the words before we stand up to speak.",
  "The hard part is the delivery when the room goes quiet.",
  "We are not here to erase your accent or your history.",
  "We are here to shape the line and keep the thought whole.",
];
const LONG_SCRIPT = Array.from({ length: 12 }, () => SENTENCES.join(" ")).join("\n\n");

function paragraphOf(script: string, index: number) {
  const tokens = tokenizeScript(script).chunks.flatMap((chunk) => chunk.tokens);
  return { index, paragraph: index, text: script, groups: fallbackGroups(tokens), source: "ai" as const };
}

const LONG_SCORE = buildScore(
  Array.from({ length: 12 }, (_, index) => paragraphOf(SENTENCES.join(" "), index)),
  "clear",
  "us",
);

/** One breath group far longer than a printed line, to prove the wrap. */
const LONG_GROUP_TEXT =
  "When the room goes quiet and the notes are still moving through your hands and you cannot find the first word keep breathing and let the next sentence arrive";
const LONG_GROUP_SCORE = buildScore(
  [
    {
      index: 0,
      paragraph: 0,
      text: LONG_GROUP_TEXT,
      groups: [
        {
          tokens: LONG_GROUP_TEXT.split(" ").map((text, index) => ({
            i: index,
            text,
            stress: index === 0 ? 2 : 1,
          })),
          nucleus: 0,
          tone: "fall",
          pause: "breath",
        },
      ],
      source: "ai",
    },
  ],
  "clear",
  "us",
);

function annotationStream(score: Score): string {
  return (
    [
      {
        type: "start",
        chunks: score.paragraphs.length,
        words: score.stats.words,
        paragraphs: score.paragraphs.length,
        preset: score.preset,
        accent: score.accent,
      },
      ...score.paragraphs.map((paragraph, index) => ({
        type: "paragraph",
        index,
        text: paragraph.text,
        groups: paragraph.groups,
        source: "ai",
        total: score.paragraphs.length,
      })),
      { type: "done", stats: score.stats, fallbacks: 0, elapsedMs: 10 },
    ]
      .map((event) => JSON.stringify(event))
      .join("\n") + "\n"
  );
}

async function scored(page: Page, score: Score, script: string) {
  await page.addInitScript(() => window.localStorage.clear());
  await page.route("**/api/annotate", (route) =>
    route.fulfill({ status: 200, contentType: "application/x-ndjson", body: annotationStream(score) }),
  );
  await page.goto("/studio");
  await page.fill("#script", script);
  await page.getByRole("radio", { name: /Clear & global/i }).click();
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 0);
}

/** The PDF page tree count, from the raw buffer (no pdftotext/qpdf here). */
function pdfPageCount(pdf: Buffer): number {
  const text = pdf.toString("latin1");
  const counts = [...text.matchAll(/\/Count\s+(\d+)/g)].map((match) => Number(match[1]));
  return counts.length ? Math.max(...counts) : [...text.matchAll(/\/Type\s*\/Page\b/g)].length;
}

test("print contract: long scores paginate on a clean full-width sheet with no screen chrome", async ({ page }) => {
  await scored(page, LONG_SCORE, LONG_SCRIPT);
  await expect(page.locator(".score-line")).toHaveCount(48);

  // A4's printable width at 96 dpi with the 14 mm side margins in globals.css.
  await page.setViewportSize({ width: 688, height: 1123 });
  await page.emulateMedia({ media: "print" });

  const layout = await page.evaluate(() => {
    const visible = [...document.querySelectorAll(".no-print")].filter((element) => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
    }).length;
    const root = document.querySelector(".score") as HTMLElement;
    const sheet = document.querySelector(".print-sheet") as HTMLElement;
    const header = document.querySelector(".print-sheet-header") as HTMLElement;
    const key = document.querySelector(".print-key") as HTMLElement;
    const firstLine = document.querySelector(".score-line") as HTMLElement;
    const firstPara = document.querySelector(".score-para") as HTMLElement;
    const skip = document.querySelector(".skip-link") as HTMLElement;
    const overflow = [...document.querySelectorAll(".score-line-text")].filter(
      (element) => element.scrollWidth > element.clientWidth + 1,
    ).length;
    const keyStyle = getComputedStyle(key);
    return {
      noPrintVisible: visible,
      sheetDisplay: getComputedStyle(sheet).display,
      sheetWidth: Math.round(sheet.getBoundingClientRect().width),
      rootWidth: Math.round(root.getBoundingClientRect().width),
      rootScrollWidth: root.scrollWidth,
      rootScrollHeight: root.scrollHeight,
      headerDisplay: getComputedStyle(header).display,
      headerText: header.innerText,
      keyDisplay: getComputedStyle(key).display,
      keyText: key.innerText,
      keyFontSize: parseFloat(keyStyle.fontSize),
      lineBreakInside: getComputedStyle(firstLine).breakInside,
      paraBreakInside: getComputedStyle(firstPara).breakInside,
      overflowLines: overflow,
      skipDisplay: getComputedStyle(skip).display,
    };
  });

  expect(layout.noPrintVisible).toBe(0);
  expect(layout.sheetDisplay).not.toBe("none");
  expect(layout.sheetWidth).toBeGreaterThan(650);
  expect(layout.rootWidth).toBe(layout.sheetWidth);
  expect(layout.rootScrollWidth).toBeLessThanOrEqual(layout.rootWidth + 1);
  expect(layout.rootScrollHeight).toBeGreaterThan(2000);
  expect(layout.overflowLines).toBe(0);
  expect(layout.headerDisplay).toBe("block");
  expect(layout.headerText).toMatch(/Spokely score/i);
  expect(layout.keyDisplay).toBe("block");
  // Clear draws weak forms; this offline long score has no dictionary peaks,
  // so the key must not promise a tint that is absent from the sheet.
  expect(layout.keyText).toContain("small, light = weak");
  expect(layout.keyText).not.toContain("stressed syllable");
  // 9.5 pt at 96 dpi, not the 6 pt screen eyebrow it replaced.
  expect(layout.keyFontSize).toBeGreaterThanOrEqual(12);
  expect(layout.lineBreakInside).toBe("avoid");
  expect(layout.paraBreakInside).toBe("auto");
  expect(layout.skipDisplay).toBe("none");

  const pdf = await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true });
  expect(pdf.byteLength).toBeGreaterThan(10_000);
  const pages = pdfPageCount(pdf);
  // 48 sentence lines at 12 pt / 1.65 on A4: the old layout squeezed the score into
  // the sidebar column; a full-width sheet needs three pages.
  expect(pages).toBeGreaterThanOrEqual(3);
  expect(pages).toBeLessThanOrEqual(5);
  // Every printed line fits inside the page's content area.
  expect(layout.rootScrollHeight).toBeLessThanOrEqual(pages * 994 + 1);

  await page.emulateMedia({ media: "screen" });
});

test("print key: the tint line appears only when a peak is drawn, with a non-colour dotted underline", async ({ page }) => {
  await scored(page, DEMO_SCORE, DEMO_SCORE.paragraphs.map((paragraph) => paragraph.text).join("\n\n"));
  await page.setViewportSize({ width: 688, height: 1123 });
  await page.emulateMedia({ media: "print" });

  const peak = page.locator(".score-peak").first();
  await expect(peak).toBeVisible();
  const peakStyle = await peak.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      decoration: style.textDecorationLine,
      decorationStyle: style.textDecorationStyle,
      colorAdjust: style.printColorAdjust || style.getPropertyValue("-webkit-print-color-adjust"),
    };
  });
  expect(peakStyle.decoration).toContain("underline");
  expect(peakStyle.decorationStyle).toBe("dotted");
  expect(peakStyle.colorAdjust).toBe("exact");

  const key = page.locator(".print-key");
  await expect(key).toBeVisible();
  await expect(key).toContainText("tint + dotted = stressed syllable");
  await expect(key).toContainText("small, light = weak");

  await page.emulateMedia({ media: "screen" });
});

test("a long breath group wraps with the hanging indent and never crosses the right margin", async ({ page }) => {
  await scored(page, LONG_GROUP_SCORE, LONG_GROUP_TEXT);
  await page.setViewportSize({ width: 688, height: 1123 });
  await page.emulateMedia({ media: "print" });

  const wrapped = await page.locator(".score-line-text").first().evaluate((element) => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return {
      textIndent: parseFloat(style.textIndent),
      paddingLeft: parseFloat(style.paddingLeft),
      height: rect.height,
      lineHeight: parseFloat(style.lineHeight),
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
    };
  });
  expect(wrapped.height).toBeGreaterThan(wrapped.lineHeight * 1.9);
  expect(wrapped.textIndent).toBeLessThan(0);
  expect(wrapped.paddingLeft).toBeGreaterThan(0);
  expect(wrapped.scrollWidth).toBeLessThanOrEqual(wrapped.clientWidth + 1);
  await expect(page.locator(".score-line").first()).toHaveCSS("break-inside", "avoid");

  await page.emulateMedia({ media: "screen" });
});

test("print menu item is labelled, at least 44 px tall, and still calls window.print", async ({ page }) => {
  await scored(page, DEMO_SCORE, DEMO_SCORE.paragraphs.map((paragraph) => paragraph.text).join("\n\n"));

  await page.getByLabel(COPY.en.studio.export).click();
  const printButton = page.getByRole("button", { name: COPY.en.studio.print });
  await expect(printButton).toBeVisible();
  await expect(printButton).toBeEnabled();
  const box = await printButton.boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);

  await page.evaluate(() => {
    (window as Window & { __printed?: boolean }).__printed = false;
    window.print = () => {
      (window as Window & { __printed?: boolean }).__printed = true;
    };
  });
  await printButton.click();
  expect(await page.evaluate(() => (window as Window & { __printed?: boolean }).__printed)).toBe(true);
});
