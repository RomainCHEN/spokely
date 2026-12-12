import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { DEMO_SCORE, DEMO_SCRIPT } from "../../src/lib/demo";
import type { Score } from "../../src/lib/score/types";

// The `chromium-practice` Playwright project (playwright.config.ts) supplies
// the fake media device and the microphone permission.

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

/** A 1.2 s tone with soft edges: silence-only audio would make correlation meaningless. */
function toneWav(seconds = 1.2): Buffer {
  const rate = 24_000;
  const samples = Math.round(seconds * rate);
  const wav = Buffer.alloc(44 + samples * 2);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + samples * 2, 4);
  wav.write("WAVE", 8);
  wav.write("fmt ", 12);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i += 1) {
    const t = i / rate;
    const fade = Math.min(1, t / 0.08, (seconds - t) / 0.08);
    const value = 0.28 * Math.max(0, fade) * Math.sin(2 * Math.PI * 220 * t);
    wav.writeInt16LE(Math.round(value * 32767), 44 + i * 2);
  }
  return wav;
}

async function mockStudio(page: import("@playwright/test").Page) {
  await page.route("**/api/annotate", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/x-ndjson",
      body: annotationStream(DEMO_SCORE),
    }),
  );
  await page.route("**/api/tts", (route) =>
    route.fulfill({ status: 200, contentType: "audio/wav", body: toneWav() }),
  );
}


/**
 * Chromium's fake audio device stalls getUserMedia on this macOS build (fake
 * video works, fake audio never resolves). A timeout-then-fallback was tried
 * and rejected: while the real request is pending, the audio service stops
 * feeding a synthetic Web Audio stream, so MediaRecorder emits zero bytes.
 * The test therefore injects a recordable Web Audio stream directly;
 * MediaRecorder, decoding, analysis and the timeline still run for real. The
 * `chromium-practice` project keeps the fake-media flags for hosts where they
 * work.
 */
async function installRecordableMic(page: import("@playwright/test").Page) {
  await page.addInitScript(() => {
    const media = navigator.mediaDevices;
    if (!media) return;
    Object.defineProperty(media, "getUserMedia", {
      configurable: true,
      value: async () => {
        const context = new AudioContext();
        await context.resume();
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const destination = context.createMediaStreamDestination();
        oscillator.frequency.value = 220;
        gain.gain.value = 0.2;
        oscillator.connect(gain);
        gain.connect(destination);
        oscillator.start();
        destination.stream.getAudioTracks().forEach((track) => {
          track.addEventListener("ended", () => {
            oscillator.stop();
            void context.close();
          });
        });
        return destination.stream;
      },
    });
  });
}

async function scoreAndOpenPractice(page: import("@playwright/test").Page) {
  await mockStudio(page);
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByRole("button", { name: /Shadow with RSI/i }).click();
  const dialog = page.getByRole("dialog", { name: /Shadow the reference/i });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: /Listen to the example/i })).toBeVisible({ timeout: 15_000 });
  return dialog;
}

test("practice: listen, shadow with a fake mic, analyze, and replay", async ({ page }) => {
  await installRecordableMic(page);
  const dialog = await scoreAndOpenPractice(page);

  await expect(dialog.getByText(/Headphones recommended/i)).toBeVisible();
  await expect(dialog.getByText(/stays in this browser/i)).toBeVisible();

  // Listening highlights the followed line, then advances to the next one.
  await dialog.getByRole("button", { name: /Listen to the example/i }).click();
  await expect(dialog.locator('[data-practice-line][data-active="true"]')).toHaveCount(1);
  await dialog.getByRole("button", { name: /Stop playback/i }).click();

  // The start control takes focus when the clip is ready, so Space begins.
  await expect(dialog.getByRole("button", { name: /Start shadowing/i })).toBeFocused();
  await page.keyboard.press("Space");

  await expect(dialog.getByText("This take", { exact: true }).first()).toBeVisible({ timeout: 20_000 });
  await expect(dialog.getByText("Timing match", { exact: true })).toBeVisible();
  await expect(dialog.getByText(/^\d+%$/)).toBeVisible();
  await expect(dialog.getByText("Timeline", { exact: true })).toBeVisible();
  await expect(dialog.locator("svg[role=img]")).toHaveCount(2);
  await expect(dialog.getByRole("button", { name: /Play both together/i })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /My recording/i })).toBeVisible();
  await expect(dialog.getByText(/Attempt 1/)).toBeVisible();
  await expect(dialog.getByText(/Why this is here/i)).toBeVisible();

  const accessibility = await new AxeBuilder({ page }).include('[role="dialog"]').analyze();
  expect(accessibility.violations).toEqual([]);

  // The signature RSI action starts the reference and the take together.
  await dialog.getByRole("button", { name: /Play both together/i }).click();
  // The primary control becomes Stop playback while both tracks are running.
  await expect(dialog.getByRole("button", { name: /Stop playback/i })).toBeVisible();

  await dialog.getByRole("button", { name: /My recording/i }).click();
  await expect(dialog.getByRole("button", { name: /My recording/i })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("practice: a denied microphone shows a recoverable message", async ({ page }) => {
  await page.addInitScript(() => {
    const media = navigator.mediaDevices;
    if (!media) return;
    Object.defineProperty(media, "getUserMedia", {
      configurable: true,
      value: () => Promise.reject(new DOMException("Permission denied", "NotAllowedError")),
    });
  });
  const dialog = await scoreAndOpenPractice(page);
  await dialog.getByRole("button", { name: /Start shadowing/i }).click();
  await expect(dialog.getByText(/Microphone access was blocked/i)).toBeVisible();
  await expect(dialog.getByRole("button", { name: /Try again/i })).toBeVisible();
});

test("practice: the result fits a 390px phone without sideways scroll", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await installRecordableMic(page);
  const dialog = await scoreAndOpenPractice(page);
  await dialog.getByRole("button", { name: /Start shadowing/i }).click();
  await expect(dialog.getByText("This take", { exact: true }).first()).toBeVisible({ timeout: 20_000 });

  const metrics = await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"] button'));
    return {
      viewport: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      buttons: buttons.map((button) => ({
        height: button.getBoundingClientRect().height,
        text: (button.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 40),
      })),
    };
  });
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.viewport);
  for (const button of metrics.buttons) expect(button.height, button.text).toBeGreaterThanOrEqual(43.5);
});
