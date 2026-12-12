import { test, expect, type Locator, type Page } from "@playwright/test";
import { DEMO_SCORE, DEMO_SCRIPT } from "../../src/lib/demo";
import type { Score } from "../../src/lib/score/types";
import { contrast, parseColor } from "../helpers/color";

/** DEMO_SCORE with one line the model is unsure about, so the "?" mark is on the page. */
const SCORE: Score = JSON.parse(JSON.stringify(DEMO_SCORE));
SCORE.paragraphs[1].groups[1].confidence = 0.42;

function annotationStream(score: Score): string {
  return (
    [
      { type: "start", chunks: score.paragraphs.length, words: score.stats.words, paragraphs: score.paragraphs.length, preset: "natural", accent: "us" },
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

interface Painted {
  color: string;
  background: string;
  fontSize: number;
  fontWeight: number;
  opacity: number;
}

/** Computed text color, the first opaque background behind it, size, weight, and effective opacity. */
async function painted(locator: Locator): Promise<Painted> {
  return locator.evaluate((element) => {
    const own = getComputedStyle(element);
    let background = "rgba(0, 0, 0, 0)";
    let opacity = 1;
    for (let node: Element | null = element; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      opacity *= Number(style.opacity);
      if (background === "rgba(0, 0, 0, 0)" && style.backgroundColor !== "rgba(0, 0, 0, 0)") {
        background = style.backgroundColor;
      }
    }
    return {
      color: own.color,
      background,
      fontSize: parseFloat(own.fontSize),
      fontWeight: Number(own.fontWeight),
      opacity,
    };
  });
}

async function scoreDemo(page: Page) {
  await page.route("**/api/annotate", (route) =>
    route.fulfill({ status: 200, contentType: "application/x-ndjson", body: annotationStream(SCORE) }),
  );
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("radio", { name: /Natural flow/i }).click();
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
}

function expectWeakCues(weak: Painted, normal: Painted, label: string) {
  expect(contrast(parseColor(weak.color), parseColor(weak.background)), `${label}: weak text contrast`).toBeGreaterThanOrEqual(4.5);
  expect(weak.opacity, `${label}: weak form must not rely on opacity`).toBe(1);
  expect(weak.fontSize, `${label}: weak form is smaller`).toBeLessThan(normal.fontSize);
  expect(weak.fontWeight, `${label}: weak form is lighter`).toBeLessThan(normal.fontWeight);
}

test("visual grammar: weak forms and the low-confidence mark hold up in light, print, and the dark rehearsal stage", async ({ page }) => {
  await scoreDemo(page);

  // Light page.
  const weakLight = page.locator('.score-line .score-token[data-stress="0"]').first();
  const normalLight = page.locator('.score-line .score-token[data-stress="1"]:not(.score-token--punct)').first();
  expectWeakCues(await painted(weakLight), await painted(normalLight), "light");

  // Low confidence: named, listed in the legend, and still there when printing.
  const unsure = page.locator(".score-line .score-uncertain:not(.score-unavailable)");
  await expect(unsure).toHaveCount(1);
  await expect(unsure).toHaveAttribute("role", "img");
  expect(((await unsure.getAttribute("aria-label")) ?? "").length).toBeGreaterThan(10);
  // The key is folded away until the reader asks what the marks mean.
  await page.getByRole("button", { name: "What do these marks mean?" }).click();
  await expect(page.getByText("Unsure", { exact: true })).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(unsure).toBeVisible();
  await page.emulateMedia({ media: "screen" });

  // Dark rehearsal stage.
  await page.getByRole("button", { name: /Rehearse/i }).click();
  const stage = page.locator(".teleprompter");
  const weakDark = stage.locator('.score-token[data-stress="0"]').first();
  const normalDark = stage.locator('.score-token[data-stress="1"]:not(.score-token--punct)').first();
  await expect(weakDark).toBeVisible();
  await expect.poll(async () => (await painted(weakDark)).opacity).toBe(1);
  const weak = await painted(weakDark);
  expect(weak.background).toBe("rgb(15, 13, 10)");
  expectWeakCues(weak, await painted(normalDark), "dark");

  const darkUnsure = await painted(stage.locator(".score-uncertain:not(.score-unavailable)"));
  expect(contrast(parseColor(darkUnsure.color), parseColor(weak.background)), "dark: ? mark contrast").toBeGreaterThanOrEqual(4.5);
});
