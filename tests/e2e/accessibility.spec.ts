import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { DEMO_SCORE, DEMO_SCRIPT } from "../../src/lib/demo";
import type { Score } from "../../src/lib/score/types";

/**
 * WCAG 2.0/2.1 A + AA regression guard. `playwright.config.ts` sets
 * `fullyParallel: false`, so these tests share one worker and one browser: each
 * test sets the viewport once and visits each page once.
 */
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const PUBLIC_PATHS = ["/", "/studio", "/research", "/privacy"];
const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
];

type AxeResults = Awaited<ReturnType<InstanceType<typeof AxeBuilder>["analyze"]>>;

function contrastRatio(node: AxeResults["violations"][number]["nodes"][number]): number | null {
  for (const check of [...node.any, ...node.all, ...node.none]) {
    const ratio = (check.data as { contrastRatio?: unknown } | undefined)?.contrastRatio;
    if (typeof ratio === "number") return ratio;
  }
  return null;
}

/** Rule id, impact, target selector, and any measured contrast ratio. */
function compactReport(results: AxeResults): string {
  return results.violations
    .flatMap((violation) => [
      `${violation.id} (${violation.impact ?? "unknown"})`,
      ...violation.nodes.map((node) => {
        const ratio = contrastRatio(node);
        return `  ${node.target.join(" >> ")}${ratio === null ? "" : ` — contrast ${ratio.toFixed(2)}:1`}`;
      }),
    ])
    .join("\n");
}

/**
 * Wait until custom fonts are ready and every finite animation/transition has
 * settled, so axe measures the final painted state instead of a fade-in. One
 * frame first lets animations triggered by the last click or mount start.
 */
async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
  await page.waitForFunction(() =>
    document.getAnimations().every((animation) => {
      const endTime = animation.effect?.getComputedTiming().endTime;
      return animation.playState !== "running" || endTime === Infinity;
    }),
  );
}

async function audit(page: Page, label: string) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const report = compactReport(results);
  if (report) {
    console.error(`\naxe: ${results.violations.length} violation(s) on ${label}\n${report}\n`);
  }
  expect(
    results.violations,
    `${label}: axe found ${results.violations.length} violation(s)\n${report}`,
  ).toEqual([]);
}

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

function silentWav(seconds = 1): Buffer {
  const rate = 8000;
  const samples = rate * seconds;
  const buffer = Buffer.alloc(44 + samples * 2);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + samples * 2, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(rate, 24);
  buffer.writeUInt32LE(rate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(samples * 2, 40);
  return buffer;
}

async function mockStudio(page: Page) {
  await page.route("**/api/annotate", (route) =>
    route.fulfill({ status: 200, contentType: "application/x-ndjson", body: annotationStream(DEMO_SCORE) }),
  );
  await page.route("**/api/tts", (route) =>
    route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav() }),
  );
}

async function scoreDemo(page: Page) {
  await mockStudio(page);
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
}

for (const viewport of VIEWPORTS) {
  test(`axe: public pages are clean at ${viewport.name} ${viewport.width}x${viewport.height}`, async ({ page }) => {
    // A cold dev server compiles each route on the first request; the four-page
    // loop needs more than the 30 s default when four workers start together.
    test.setTimeout(60_000);
    await page.setViewportSize(viewport);
    for (const path of PUBLIC_PATHS) {
      await page.goto(path);
      await settle(page);
      await audit(page, `${path} @ ${viewport.width}x${viewport.height}`);
    }
  });

  test(`axe: the scored studio and teleprompter are clean at ${viewport.name} ${viewport.width}x${viewport.height}`, async ({ page }) => {
    // Same cold-start compile cost as the public-page loop.
    test.setTimeout(60_000);
    await page.setViewportSize(viewport);
    await scoreDemo(page);
    await expect(page.locator(".score-line").first()).toBeVisible();
    await settle(page);
    await audit(page, `/studio (scored) @ ${viewport.width}x${viewport.height}`);

    await page.getByRole("button", { name: /Rehearse/i }).click();
    await expect(page.locator(".teleprompter")).toBeVisible();
    await expect(page.locator(".teleprompter .score-line").first()).toBeVisible();
    await settle(page);
    await audit(page, `/studio (teleprompter) @ ${viewport.width}x${viewport.height}`);
  });
}
