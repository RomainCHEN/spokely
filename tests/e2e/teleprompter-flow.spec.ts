import { test, expect, type Page } from "@playwright/test";
import { DEMO_SCORE, DEMO_SCRIPT } from "../../src/lib/demo";
import { SAMPLES } from "../../src/lib/samples";
import { buildScore } from "../../src/lib/score/assemble";
import { fallbackGroups } from "../../src/lib/score/fallback";
import { tokenizeScript } from "../../src/lib/score/tokenize";
import { sentenceLines } from "../../src/lib/score/sentence-lines";
import type { Score } from "../../src/lib/score/types";

const TALK = SAMPLES.find((sample) => sample.id === "talk")!;

/** The conference-talk sample scored offline, one paragraph per blank-line block. */
const TALK_SCORE = buildScore(
  TALK.script.split(/\n\s*\n/).map((text, index) => ({
    index,
    paragraph: index,
    text,
    groups: fallbackGroups(tokenizeScript(text).chunks.flatMap((chunk) => chunk.tokens)),
    source: "ai" as const,
  })),
  "natural",
  "us",
);

/** Opens the teleprompter on a saved session, so no annotation request runs. */
async function openWithScore(page: Page, score: Score, script: string) {
  await page.addInitScript(
    ({ score, script }) => {
      if (window.localStorage.getItem("spokely.session.v3")) return;
      window.localStorage.setItem(
        "spokely.session.v3",
        JSON.stringify({
          script,
          preset: "natural",
          accent: "us",
          score,
          scoredScript: script,
          scoredDeep: false,
          deep: false,
          layers: { focus: true, weak: true, chunks: true, links: true, tones: true, pauses: true },
        }),
      );
    },
    { score, script },
  );
  await page.goto("/studio");
  await page.getByRole("button", { name: /Rehearse/i }).click();
  await expect(page.locator(".teleprompter")).toBeVisible();
}

const durationField = (page: Page) => page.getByRole("textbox", { name: "Reading time" });
const paceField = (page: Page) => page.getByRole("textbox", { name: /Reading pace/ });
const scrollTop = (page: Page) =>
  page.evaluate(() => (document.querySelector(".teleprompter [role=region]") as HTMLElement).scrollTop);

test("the reading time takes typed values and shows the matching pace", async ({ page }) => {
  await openWithScore(page, DEMO_SCORE, DEMO_SCRIPT);
  const duration = durationField(page);
  const pace = paceField(page);
  const words = DEMO_SCORE.stats.words;

  await duration.click();
  await duration.fill("1:30");
  await duration.press("Enter");
  await expect(duration).toHaveValue("1:30");
  await expect(pace).toHaveValue(String(Math.round((words * 60) / 90)));

  // Plain seconds mean the same thing.
  await duration.fill("45");
  await duration.blur();
  await expect(duration).toHaveValue("0:45");
  await expect(pace).toHaveValue(String(Math.round((words * 60) / 45)));

  // Esc drops the edit.
  await duration.fill("2:00");
  await duration.press("Escape");
  await expect(duration).toHaveValue("0:45");
  await expect(page.locator(".teleprompter")).toBeVisible();

  // A value that does not parse restores the old one and flags the field.
  await duration.fill("abc");
  await duration.press("Enter");
  await expect(duration).toHaveValue("0:45");
  await expect(duration).toHaveAttribute("aria-invalid", "true");
  await expect(duration).not.toHaveAttribute("aria-invalid", "true", { timeout: 3000 });

  // The range runs from 10 seconds to 30 minutes, independent of the estimate.
  await duration.fill("0:05");
  await duration.press("Enter");
  await expect(duration).toHaveValue("0:10");
  await duration.fill("45:00");
  await duration.press("Enter");
  await expect(duration).toHaveValue("30:00");

  // Typing a pace sets the reading time it implies.
  await pace.fill("74");
  await pace.press("Enter");
  await expect(duration).toHaveValue("0:30");
  await expect(pace).toHaveValue("74");

  // 0 returns to the recommended time.
  await page.locator(".teleprompter [role=region]").focus();
  await page.keyboard.press("0");
  await expect(duration).toHaveValue(`0:${String(Math.max(15, Math.round(DEMO_SCORE.stats.estimatedSeconds))).padStart(2, "0")}`);
});

test("arrow keys change the scroll speed by 5% a press", async ({ page }) => {
  await openWithScore(page, DEMO_SCORE, DEMO_SCRIPT);
  const duration = durationField(page);
  await duration.fill("2:00");
  await duration.press("Enter");
  await page.locator(".teleprompter [role=region]").focus();

  await page.keyboard.press("ArrowUp");
  // 5% faster: 120 / 1.05 = 114.3 s.
  await expect(duration).toHaveValue("1:54");
  await page.keyboard.press("ArrowDown");
  await expect(duration).toHaveValue("2:00");
  await page.keyboard.press("ArrowDown");
  await expect(duration).toHaveValue("2:06");
});

test("changing the reading time while scrolling keeps the place", async ({ page }) => {
  await openWithScore(page, DEMO_SCORE, DEMO_SCRIPT);
  const duration = durationField(page);
  await duration.fill("0:20");
  await duration.press("Enter");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect.poll(() => scrollTop(page), { timeout: 10_000 }).toBeGreaterThan(40);

  await duration.fill("10:00");
  await duration.press("Enter");
  const after = await scrollTop(page);
  expect(after).toBeGreaterThan(40);
  // Still running from the same place, at the slower speed.
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  await page.waitForTimeout(1500);
  const later = await scrollTop(page);
  expect(later).toBeGreaterThanOrEqual(after);
  expect(later - after).toBeLessThan(20);
});

test("the pace, text size and mirror survive a reload", async ({ page }) => {
  await openWithScore(page, DEMO_SCORE, DEMO_SCRIPT);
  const pace = paceField(page);
  await pace.fill("100");
  await pace.press("Enter");
  await page.getByRole("button", { name: "Larger text" }).click();
  await page.getByRole("button", { name: "Mirror text" }).click();

  await page.reload();
  await page.getByRole("button", { name: /Rehearse/i }).click();
  await expect(paceField(page)).toHaveValue("100");
  // 37 words at 100 wpm.
  await expect(durationField(page)).toHaveValue("0:22");
  await expect(page.getByText("110%", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mirror text" })).toHaveAttribute("aria-pressed", "true");
});

test("each sentence reads on one line in the teleprompter", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openWithScore(page, DEMO_SCORE, DEMO_SCRIPT);
  const stage = page.locator(".teleprompter");

  for (const paragraph of DEMO_SCORE.paragraphs) {
    for (const line of sentenceLines(paragraph)) {
      const row = stage.locator(`[data-sentence="${paragraph.index}-${line.startGroup}"]`);
      await expect(row).toHaveCount(1);
      const groups = row.locator(".tp-group");
      await expect(groups).toHaveCount(line.endGroup - line.startGroup + 1);
      const rowBox = (await row.boundingBox())!;
      const lineHeight = await row.evaluate((element) => parseFloat(getComputedStyle(element).lineHeight));
      const tops: number[] = [];
      for (let index = 0; index < (await groups.count()); index += 1) {
        // The group's first word: an inline group that wraps would report the
        // whole wrapped box, so measure where each group starts.
        tops.push((await groups.nth(index).locator(".score-token").first().boundingBox())!.y);
      }
      const wraps = rowBox.height > lineHeight * 1.5;
      if (!wraps) {
        expect(Math.max(...tops) - Math.min(...tops), `sentence ${paragraph.index}-${line.startGroup}`).toBeLessThan(lineHeight);
      }
    }
  }
  // The demo's sentences are short enough to fit at this width.
  const first = stage.locator('[data-sentence="1-0"]');
  const firstHeight = (await first.boundingBox())!.height;
  const lineHeight = await first.evaluate((element) => parseFloat(getComputedStyle(element).lineHeight));
  expect(firstHeight).toBeLessThan(lineHeight * 1.5);

  // The marks keep their attributes in the new layout.
  await expect(stage.locator('.score-token[data-nucleus="true"]').first()).toBeVisible();
  await expect(stage.locator('.score-token[data-stress="0"]').first()).toBeVisible();
  await expect(stage.locator(".score-contour").first()).toBeAttached();
  await expect(stage.locator(".tp-breath").first()).toBeAttached();

  // Cues off hides the weak and joined marks; focus stays.
  await stage.getByRole("button", { name: "Cues", exact: true }).click();
  await expect(stage.locator('.score-token[data-weak="true"]')).toHaveCount(0);
  await expect(stage.locator('.score-token[data-nucleus="true"]').first()).toBeVisible();
});

for (const viewport of [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
]) {
  for (const sample of [
    { name: "demo", script: DEMO_SCRIPT, score: DEMO_SCORE },
    { name: "talk", script: TALK.script, score: TALK_SCORE },
  ]) {
    test(`screenshot: ${sample.name} at ${viewport.width}`, async ({ page }) => {
      test.skip(!process.env.TP_SCREENSHOTS, "screenshots run on request");
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await openWithScore(page, sample.score, sample.script);
      await expect(page.locator(".teleprompter .tp-sentence").first()).toBeVisible();
      await page.waitForTimeout(400);
      await page.screenshot({ path: `.tmp/teleprompter-flow/${sample.name}-${viewport.width}.png` });
    });
  }
}
