import { test, expect, type Page } from "@playwright/test";

/**
 * One live smoke that does not stub a provider.
 *
 * Every other Playwright spec stubs `/api/annotate` and `/api/tts`, so a
 * regression in the real annotation or the real reference voice can ship with
 * a green suite (the single-paragraph silent-playback bug did exactly that).
 * This spec scores a two-sentence script on a deployed instance and plays one
 * paragraph through the real providers. It is opt-in: without LIVE_SMOKE_URL
 * it skips, and `playwright.config.ts` (testDir `tests/e2e`) never runs it.
 *
 * Cost: one annotation and one or two voice requests per run.
 */

/** The deployed instance is never the default; a caller must name one. */
const baseUrl = process.env.LIVE_SMOKE_URL?.trim().replace(/\/+$/, "");

const SCRIPT = "Most of us can write the words. The hard part is the delivery.";

interface MediaState {
  src: string;
  paused: boolean;
  currentTime: number;
  readyState: number;
  duration: number;
}

/** The clip the studio attached and played, not the silent unlock clip. */
async function realClipState(page: Page): Promise<MediaState | null> {
  return page.evaluate(() => {
    const media = (window as unknown as { __liveSmokeMedia?: HTMLMediaElement[] }).__liveSmokeMedia ?? [];
    const clip = [...media].reverse().find((element) => element.currentSrc.startsWith("blob:"));
    if (!clip) return null;
    return {
      src: clip.currentSrc,
      paused: clip.paused,
      currentTime: clip.currentTime,
      readyState: clip.readyState,
      duration: clip.duration,
    };
  });
}

function isTts(url: string): boolean {
  return new URL(url).pathname === "/api/tts";
}

test("live smoke: real annotation and reference voice on a deployed studio", async ({ page }) => {
  test.skip(!baseUrl, "set LIVE_SMOKE_URL to run the live smoke");
  const url = baseUrl as string;

  // Record every element play() receives (the silent unlock clip included);
  // filtering happens when the state is read, so no real clip can be missed.
  await page.addInitScript(() => {
    const state = window as unknown as {
      __liveSmokeMedia?: HTMLMediaElement[];
      __liveSmokePlayCalls?: number;
    };
    state.__liveSmokeMedia = [];
    state.__liveSmokePlayCalls = 0;
    const originalPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function play(this: HTMLMediaElement) {
      state.__liveSmokePlayCalls = (state.__liveSmokePlayCalls ?? 0) + 1;
      const media = state.__liveSmokeMedia ?? [];
      if (!media.includes(this)) media.push(this);
      state.__liveSmokeMedia = media;
      return originalPlay.call(this);
    };
  });

  // Record the real /api/tts traffic, request bodies and response headers.
  const ttsRequests: { voice?: string; text?: string }[] = [];
  const ttsResponses: { status: number; contentType: string }[] = [];
  page.on("request", (request) => {
    if (!isTts(request.url())) return;
    let body: { voice?: string; text?: string } = {};
    try {
      body = (request.postDataJSON() ?? {}) as { voice?: string; text?: string };
    } catch {
      // A request without a JSON body is still counted.
    }
    ttsRequests.push(body);
  });
  page.on("response", (response) => {
    if (!isTts(response.url())) return;
    ttsResponses.push({
      status: response.status(),
      contentType: response.headers()["content-type"] ?? "",
    });
  });

  await page.goto(`${url}/studio`);
  const scoreButton = page.getByRole("button", { name: /Score this script/i });
  await expect(scoreButton).toBeVisible();
  await page.waitForLoadState("networkidle");

  // Hydration can restore a controlled textarea to empty after a fill; keep
  // the script in place until the studio itself enables the score button.
  await expect
    .poll(
      async () => {
        if ((await page.inputValue("#script")) !== SCRIPT) {
          await page.fill("#script", SCRIPT);
        }
        return scoreButton.isEnabled();
      },
      { timeout: 30_000, message: "the studio should hydrate and accept the script" },
    )
    .toBe(true);

  await scoreButton.click();
  // The annotation really ran: the score renders from the real stream.
  await expect(page.locator(".score-line").first()).toBeVisible({ timeout: 120_000 });

  const selectedVoice = (
    await page
      .locator('[role="group"][aria-label="Reference voice"] button[aria-pressed="true"]')
      .innerText()
  )
    .split("·")
    .at(-1)!
    .trim();

  // One paragraph, played with the score's own paragraph control.
  const paragraphPlay = page.locator(".score-para").first().locator(".score-block-play").first();
  await expect(paragraphPlay).toBeVisible();
  await page.bringToFront();
  await paragraphPlay.click();

  await expect
    .poll(
      async () => {
        await page.bringToFront();
        const state = await realClipState(page);
        return state !== null && state.paused === false && state.currentTime > 0;
      },
      { timeout: 90_000, message: "the paragraph clip should decode and play" },
    )
    .toBe(true);

  const played = await realClipState(page);
  expect(played).not.toBeNull();
  expect(played!.src.startsWith("blob:")).toBe(true);
  expect(played!.readyState).toBeGreaterThanOrEqual(2);
  expect(played!.paused).toBe(false);
  expect(played!.currentTime).toBeGreaterThan(0);

  // Stop the clip; the test must not leave audio running.
  await page.evaluate(() => {
    const media = (window as unknown as { __liveSmokeMedia?: HTMLMediaElement[] }).__liveSmokeMedia ?? [];
    for (const element of media) element.pause();
  });
  await expect
    .poll(async () => {
      const state = await realClipState(page);
      return state?.paused ?? true;
    })
    .toBe(true);

  // The cost guard: one paragraph means one request, two at most.
  expect(ttsRequests.length).toBeGreaterThanOrEqual(1);
  expect(ttsRequests.length).toBeLessThanOrEqual(2);
  const voices = ttsRequests.map((request) => request.voice);
  expect(voices).toContain(selectedVoice);
  expect(voices).not.toContain(undefined);
  expect(ttsResponses.some((response) => response.status === 200 && response.contentType.startsWith("audio/"))).toBe(
    true,
  );

  // No error toast: the studio's live regions must not report an outage,
  // a budget refusal, or an unverifiable clip.
  const notices = await page.locator('[role="status"], [role="alert"]').allInnerTexts();
  const failures = notices.filter((text) =>
    /unavailable|could not|couldn't|budget|limit|failed|try again/i.test(text),
  );
  expect(failures).toEqual([]);

  console.log(
    `[live-smoke] annotation=1 ttsRequests=${ttsRequests.length} selectedVoice=${selectedVoice} ` +
      `audio=${played!.duration.toFixed(2)}s played=${played!.currentTime.toFixed(2)}s ` +
      `responses=${JSON.stringify(ttsResponses)}`,
  );
});
