import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { test, expect, type Page } from "@playwright/test";
import { DEMO_SCORE, DEMO_SCRIPT } from "../../src/lib/demo";
import { buildScore } from "../../src/lib/score/assemble";
import { paragraphChunks } from "../../src/lib/score/playback";
import type { Score } from "../../src/lib/score/types";
import { presetFullLineProsodyOff } from "../helpers/session";

const TONE = readFileSync(path.join(process.cwd(), "tests", "fixtures", "tone-a.mp3"));

/** A deliberately long, loud WAV so four clips push the SVG past 15 MB. */
function longTone(seconds = 65): Buffer {
  const rate = 24_000;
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
  for (let index = 0; index < samples; index += 1) {
    buffer.writeInt16LE(
      Math.round(0.2 * 32767 * Math.sin((2 * Math.PI * 220 * index) / rate)),
      44 + index * 2,
    );
  }
  return buffer;
}

const LONG_TONE = longTone();
const LARGE_SCRIPT = Array.from({ length: 4 }, () => DEMO_SCORE.paragraphs[0].text).join(" ");
const LARGE_SCORE: Score = buildScore(
  [0, 1, 2, 3].map((index) => ({
    index,
    paragraph: index,
    text: DEMO_SCORE.paragraphs[0].text,
    groups: DEMO_SCORE.paragraphs[0].groups,
    source: "ai" as const,
  })),
  "natural",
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

async function scoreDemo(page: Page, score: Score = DEMO_SCORE, script: string = DEMO_SCRIPT) {
  await page.route("**/api/annotate", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/x-ndjson",
      body: annotationStream(score),
    }),
  );
  await page.goto("/studio");
  await page.fill("#script", script);
  await page.getByRole("radio", { name: /Natural flow/i }).click();
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
}

test("export fetches two clips at a time and retries a rate-limited clip", async ({ page }) => {
  // Full-line prosody starts on; this test is about the export, not the tagged text.
  await presetFullLineProsodyOff(page);
  let active = 0;
  let peak = 0;
  let requests = 0;
  await page.route("**/api/tts", async (route) => {
    requests += 1;
    const attempt = requests;
    active += 1;
    peak = Math.max(peak, active);
    await new Promise((resolve) => setTimeout(resolve, 120));
    active -= 1;
    if (attempt === 1) {
      await route.fulfill({
        status: 429,
        contentType: "application/json",
        headers: { "Retry-After": "1" },
        body: JSON.stringify({ error: "Voice preview limit reached.", reason: "rate" }),
      });
      return;
    }
    await route.fulfill({ status: 200, contentType: "audio/mpeg", body: TONE });
  });
  await scoreDemo(page);
  await page.locator('summary[aria-label="Export"]').click();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Speaking score \(\.svg\)/i }).click();
  const download = await downloadPromise;
  const file = test.info().outputPath("retry-score.svg");
  await download.saveAs(file);

  expect(peak).toBe(2);
  expect(requests).toBe(3);
  expect(readFileSync(file, "utf8")).toContain("data:audio/");
});

test("offers a static download instead of an oversized speaking score", async ({ page }) => {
  // Full-line prosody starts on; this test is about the export, not the tagged text.
  await presetFullLineProsodyOff(page);
  await page.route("**/api/tts", (route) =>
    route.fulfill({ status: 200, contentType: "audio/wav", body: LONG_TONE }),
  );
  await scoreDemo(page, LARGE_SCORE, LARGE_SCRIPT);
  await page.locator('summary[aria-label="Export"]').click();
  await page.getByRole("button", { name: /Speaking score \(\.svg\)/i }).click();

  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible({ timeout: 20_000 });
  await expect(dialog).toContainText("above 15 MB");

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download without audio" }).click();
  const download = await downloadPromise;
  const file = test.info().outputPath("static-score.svg");
  await download.saveAs(file);
  const svg = readFileSync(file, "utf8");
  expect(svg).not.toContain("data:audio/");
  expect(svg).not.toContain("<script");
  expect(svg).toContain("Static score without audio.");
  await expect(dialog).toBeHidden();
});

test("speaking score follows the full-line prosody setting", async ({ page }) => {
  const bodies: { text?: string; fullLineProsody?: boolean }[] = [];
  await page.route("**/api/tts", async (route) => {
    bodies.push(route.request().postDataJSON() as { text?: string; fullLineProsody?: boolean });
    await route.fulfill({ status: 200, contentType: "audio/mpeg", body: TONE });
  });
  await scoreDemo(page);
  await page.locator("summary").filter({ hasText: "Fine print" }).click();
  const toggle = page.getByRole("switch", { name: /Full-line prosody/i });
  await expect(toggle).toHaveAttribute("aria-checked", "true");

  // On by default: the export requests carry the flag and the tags.
  await page.locator('summary[aria-label="Export"]').click();
  let downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Speaking score \(\.svg\)/i }).click();
  await downloadPromise;

  expect(bodies.length).toBeGreaterThan(0);
  expect(bodies.every((body) => body.fullLineProsody === true)).toBe(true);
  expect(bodies.every((body) => (body.text ?? "").includes("(emphasized)"))).toBe(true);
  const tagged = DEMO_SCORE.paragraphs.flatMap((paragraph) => paragraphChunks(paragraph, true)).map((chunk) => chunk.text);
  expect(bodies.map((body) => body.text).sort()).toEqual([...tagged].sort());

  // Off: no flag, and the text is byte for byte the untagged text.
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  bodies.length = 0;
  if (!(await page.getByRole("button", { name: /Speaking score \(\.svg\)/i }).isVisible())) {
    await page.locator('summary[aria-label="Export"]').click();
  }
  downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Speaking score \(\.svg\)/i }).click();
  await downloadPromise;

  const plain = DEMO_SCORE.paragraphs.flatMap((paragraph) => paragraphChunks(paragraph)).map((chunk) => chunk.text);
  expect(bodies.length).toBeGreaterThan(0);
  expect(bodies.every((body) => body.fullLineProsody === undefined)).toBe(true);
  expect(bodies.map((body) => body.text).sort()).toEqual([...plain].sort());
});

test("export menu downloads a self-contained speaking score that plays when opened", async ({ page }) => {
  // Full-line prosody starts on; this test is about the export, not the tagged text.
  await presetFullLineProsodyOff(page);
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
