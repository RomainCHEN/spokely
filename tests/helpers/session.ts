import type { Page } from "@playwright/test";

/**
 * Full-line prosody starts on. Tests about anything else (segmentation,
 * fallbacks, voice, speed, export) assert the plain request text, so they start
 * from a saved session with the option off. The session is only written when
 * none exists, so a reload keeps whatever the page saved since.
 */
export async function presetFullLineProsodyOff(page: Page) {
  await page.addInitScript(() => {
    if (!window.localStorage.getItem("spokely.session.v3")) {
      window.localStorage.setItem("spokely.session.v3", JSON.stringify({ fullLineProsodyOn: false }));
    }
  });
}
