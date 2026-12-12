import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { test, expect, type Page } from "@playwright/test";
import { DEMO_SCORE, DEMO_SCRIPT } from "../../src/lib/demo";
import type { Score } from "../../src/lib/score/types";

const TONE = readFileSync(path.join(process.cwd(), "tests", "fixtures", "tone-a.mp3"));

function annotationStream(score: Score): string {
  return (
    [
      {
        type: "start",
        chunks: score.paragraphs.length,
        words: score.stats.words,
        paragraphs: score.paragraphs.length,
        preset: "natural",
        accent: "us",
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

async function scoreDemo(page: Page) {
  await page.route("**/api/annotate", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/x-ndjson",
      body: annotationStream(DEMO_SCORE),
    }),
  );
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("radio", { name: /Natural flow/i }).click();
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
}

test("export menu downloads a self-contained speaking score that plays when opened", async ({ page }) => {
  const ttsBodies: { text?: string; preset?: string; voice?: string }[] = [];
  await page.route("**/api/tts", async (route) => {
    ttsBodies.push(route.request().postDataJSON() as { text?: string; preset?: string; voice?: string });
    await route.fulfill({ status: 200, contentType: "audio/mpeg", body: TONE });
  });
  await scoreDemo(page);
  await page.locator('summary[aria-label="Export"]').click();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Speaking score \(\.svg\)/i }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("spokely-speaking-score.svg");
  // `download.path()` has no extension, and Chromium picks the file MIME type
  // from the extension, so save it as .svg before opening it.
  const file = test.info().outputPath("spokely-speaking-score.svg");
  await download.saveAs(file);
  const svg = readFileSync(file, "utf8");

  expect(ttsBodies.length).toBeGreaterThan(0);
  expect(ttsBodies.every((body) => body.preset === "natural")).toBe(true);
  expect(ttsBodies.every((body) => body.voice === "Mia")).toBe(true);
  expect(ttsBodies.every((body) => typeof body.text === "string" && body.text.length > 0)).toBe(true);

  expect(svg).toContain("<svg");
  expect(svg).toContain("Reference voice: Mia");
  expect(svg).toContain(">Hi,</text>");
  expect(svg).toContain(">Maya,</text>");
  expect(svg).toContain(">delivery.</text>");
  expect(svg).toContain("data:audio/");
  expect(svg).toContain(`<script><![CDATA[`);
  expect(svg).toContain(`id="spokely-audio-data"`);
  expect(svg).toContain(`data-audio-ready="false"`);
  expect(svg).not.toMatch(/https?:\/\/(?!www\.w3\.org)/);

  // The file is a working document on its own: scripts run and the first
  // clip highlights its line when opened directly from disk.
  await page.goto(pathToFileURL(file).href);
  await expect(page.locator("svg")).toHaveAttribute("data-audio-ready", "true");
  await page.locator("#spokely-play").click();
  await expect(page.locator(".line.is-current")).toHaveCount(1);
  await expect(page.locator("#spokely-play")).toHaveAttribute("aria-pressed", "true");
});
