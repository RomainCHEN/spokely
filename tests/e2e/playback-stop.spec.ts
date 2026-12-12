import { test, expect, type Page } from "@playwright/test";
import { DEMO_SCORE, DEMO_SCRIPT } from "../../src/lib/demo";
import { SAMPLES } from "../../src/lib/samples";

function silentWav(seconds: number): Buffer {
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

function annotationStream(): string {
  const { paragraphs, stats } = DEMO_SCORE;
  const events = [
    { type: "start", chunks: paragraphs.length, words: stats.words, paragraphs: paragraphs.length, preset: "natural", accent: "us" },
    ...paragraphs.map((paragraph, index) => ({
      type: "paragraph",
      index,
      text: paragraph.text,
      groups: paragraph.groups,
      source: "ai",
      total: paragraphs.length,
    })),
    { type: "done", stats, fallbacks: 0, elapsedMs: 10 },
  ];
  return events.map((event) => JSON.stringify(event)).join("\n") + "\n";
}

/** Records every clip the studio plays, so a test can ask which ones still run. */
async function trackClips(page: Page) {
  await page.addInitScript(`
    window.__clips = [];
    var originalPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (this.src.startsWith("blob:")) window.__clips.push(this);
      return originalPlay.call(this);
    };
  `);
}

const clipsPlaying = (page: Page) =>
  page.evaluate(
    () =>
      (window as unknown as { __clips: HTMLAudioElement[] }).__clips.filter(
        (clip) => !clip.paused && !clip.ended,
      ).length,
  );

test("a sample script stops the read of the score it replaces", async ({ page }) => {
  await trackClips(page);
  await page.route("**/api/annotate", (route) =>
    route.fulfill({ status: 200, contentType: "application/x-ndjson", body: annotationStream() }),
  );
  await page.route("**/api/tts", (route) =>
    route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(6) }),
  );
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);

  await page.getByRole("button", { name: /Read the full script/i }).click();
  await expect(page.getByRole("button", { name: /Pause full script/i })).toBeVisible({ timeout: 10_000 });
  await expect.poll(() => clipsPlaying(page)).toBe(1);

  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: SAMPLES[0].label }).click();

  await expect(page.locator(".score-line")).toHaveCount(0);
  await expect.poll(() => clipsPlaying(page)).toBe(0);
  await expect(page.getByRole("button", { name: /Pause full script/i })).toHaveCount(0);
  await expect(page.locator("[data-current]")).toHaveCount(0);
});
