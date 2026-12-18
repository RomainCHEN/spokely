import { readFileSync } from "node:fs";
import path from "node:path";
import { test, expect, type Locator, type Page } from "@playwright/test";
import { COPY } from "../../src/lib/copy";
import { DEMO_SCORE, DEMO_SCRIPT } from "../../src/lib/demo";
import { buildScore } from "../../src/lib/score/assemble";
import { fallbackGroups } from "../../src/lib/score/fallback";
import { groupChunks, paragraphChunks, passageChunks, pauseGapMs } from "../../src/lib/score/playback";
import { tokenizeScript } from "../../src/lib/score/tokenize";
import type { Score } from "../../src/lib/score/types";
import { presetFullLineProsodyOff } from "../helpers/session";

const LONG_SCORE = buildScore(
  Array.from({ length: 8 }, (_, copy) =>
    DEMO_SCORE.paragraphs.map((paragraph, index) => ({
      ...paragraph,
      index: copy * DEMO_SCORE.paragraphs.length + index,
      paragraph: copy * DEMO_SCORE.paragraphs.length + index,
    })),
  ).flat(),
  "natural",
  "us",
);

/**
 * DEMO_SCRIPT scored as four paragraphs instead of two. Playback sends one
 * request per paragraph, so tests that need three or more clips (prefetch
 * depth, skipping the middle or the end of a read) use this score.
 */
const [DEMO_INTRO, DEMO_BODY] = DEMO_SCORE.paragraphs;
const PASSAGE_SCORE = buildScore(
  [
    DEMO_INTRO,
    { index: 1, text: "Most of us can write the words.", groups: [DEMO_BODY.groups[0]], source: "ai" },
    { index: 2, text: "The hard part is the delivery.", groups: [DEMO_BODY.groups[1]], source: "ai" },
    {
      index: 3,
      text: "We're not here to erase your accent; we're here to shape the line.",
      groups: DEMO_BODY.groups.slice(2),
      source: "ai",
    },
  ],
  "natural",
  "us",
);

/** A script scored as the one paragraph it is, by the offline annotator. */
function singleParagraph(script: string): Score {
  return buildScore([paragraphOf(script, 0)], "clear", "us");
}

function paragraphOf(script: string, index: number) {
  const tokens = tokenizeScript(script).chunks.flatMap((chunk) => chunk.tokens);
  return { index, paragraph: index, text: script, groups: fallbackGroups(tokens), source: "ai" as const };
}

/** The 71-word single paragraph whose full-script playback failed on 2026-12-12. */
const LONG_PARAGRAPH =
  "Hi, I'm Lin. I work in product design, and I've been building mobile apps for about six years. Most of my work is about making complex things feel simple. When I started, I was afraid of speaking in meetings. My manager told me to pick one idea and say it slowly. That advice changed everything for me. What do you think makes a good designer? I'd love to hear your thoughts.";
const LONG_PARAGRAPH_SCORE = singleParagraph(LONG_PARAGRAPH);

/** One short paragraph: four one-line sentences, far from the clip-length cap. */
const SHORT_PARAGRAPH =
  "Most of us can write the words. The hard part is the delivery. We are here to shape the line. Then we rehearse it aloud.";
const SHORT_PARAGRAPH_SCORE = singleParagraph(SHORT_PARAGRAPH);

function clock(seconds: number): string {
  const rounded = Math.max(0, Math.round(seconds));
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, "0")}`;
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

const ndjson = annotationStream(DEMO_SCORE);

/**
 * Records every media element the product calls play() on. The studio assigns
 * audio.src and calls play() in the same tick, so currentSrc is still "" at
 * that moment; callers filter for a blob-backed src once the load algorithm has
 * run instead of filtering inside the wrapper.
 */
const RECORD_MEDIA_PLAY = `
  window.__recordedMedia = [];
  var originalPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (window.__recordedMedia.indexOf(this) < 0) window.__recordedMedia.push(this);
    return originalPlay.call(this);
  };
`;

/** The newest media element the studio started (or tried to start) from a blob. */
function latestPlayedClip(page: Page) {
  return page.evaluateHandle(() => {
    const media = (window as unknown as { __recordedMedia?: HTMLAudioElement[] }).__recordedMedia ?? [];
    return media.filter((element) => element.src.startsWith("blob:")).at(-1) ?? null;
  });
}

/** State of the newest blob-backed clip, or null before the clip has attached. */
async function latestClipState(page: Page) {
  const clip = await latestPlayedClip(page);
  const state = await clip.evaluate((element) =>
    element
      ? { paused: element.paused, currentSrc: element.currentSrc, currentTime: element.currentTime }
      : null,
  );
  await clip.dispose();
  return state;
}

/**
 * Records a continuous read from the first blob-backed clip's `playing` event to
 * the last one's `ended` event. Measuring with button labels instead adds React
 * state-flush and polling latency to the read's wall-clock time.
 */
const RECORD_PLAYBACK_TIMELINE = `
  window.__playbackTimeline = { startedAt: null, endedAt: null };
  var originalPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    var el = this;
    if (!el.__timelineWired) {
      el.__timelineWired = true;
      el.addEventListener("playing", function () {
        if (!el.currentSrc.startsWith("blob:")) return;
        var timeline = window.__playbackTimeline;
        if (timeline.startedAt === null) timeline.startedAt = performance.now();
      });
      el.addEventListener("ended", function () {
        if (!el.currentSrc.startsWith("blob:")) return;
        window.__playbackTimeline.endedAt = performance.now();
      });
    }
    return originalPlay.call(el);
  };
`;

/** Seconds from the first clip starting to the last clip ending, once complete. */
function readPlaybackSeconds(page: Page) {
  return page.evaluate(() => {
    const timeline = (window as unknown as { __playbackTimeline?: { startedAt: number | null; endedAt: number | null } })
      .__playbackTimeline;
    return timeline && timeline.startedAt !== null && timeline.endedAt !== null
      ? (timeline.endedAt - timeline.startedAt) / 1000
      : null;
  });
}

function silentWav(seconds = 2): Buffer {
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

/** A 220 Hz tone with silence on both sides, like a synthesized clip's edges. */
function paddedToneWav(leadSeconds: number, toneSeconds: number, trailSeconds: number): Buffer {
  const rate = 24000;
  const lead = Math.round(leadSeconds * rate);
  const tone = Math.round(toneSeconds * rate);
  const buffer = silentWav(0);
  const samples = lead + tone + Math.round(trailSeconds * rate);
  const wav = Buffer.alloc(44 + samples * 2);
  buffer.copy(wav, 0, 0, 44);
  wav.writeUInt32LE(36 + samples * 2, 4);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < tone; i += 1) {
    wav.writeInt16LE(Math.round(0.3 * 32767 * Math.sin((2 * Math.PI * 220 * i) / rate)), 44 + (lead + i) * 2);
  }
  return wav;
}

async function mockStudio(page: import("@playwright/test").Page, score: Score = DEMO_SCORE) {
  const body = score === DEMO_SCORE ? ndjson : annotationStream(score);
  await page.route("**/api/annotate", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/x-ndjson",
      body,
    }),
  );
}

test("landing, language toggle, and research page", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("Give your");
  await page.getByRole("button", { name: /Switch to Chinese/ }).click();
  await expect(page.locator("h1")).toContainText("读出来");
  await expect(page.locator("header")).toContainText("进入工作台");

  await page.goto("/research");
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator("#references")).toContainText("Fischer");
  await expect(page.locator("body")).toContainText("研究不支持什么");
  await page.goto("/");
  const sources = page.locator("#science a > div:last-child > span");
  await expect(sources).toHaveCount(6);
  for (const source of await sources.all()) {
    await expect(source).not.toHaveText("");
  }

  await page.goto("/privacy");
  await expect(page.locator("h1")).toContainText("稿子怎么处理");
});


test("homepage film is click-to-play with captions", async ({ page }) => {
  await page.goto("/");
  const video = page.locator("#film video");
  await expect(video).toBeVisible();
  await expect(video).toHaveAttribute("controls", "");
  await expect(video).toHaveAttribute("preload", "none");
  expect(await video.evaluate((el: HTMLVideoElement) => el.autoplay)).toBe(false);
  await expect(video.locator("track")).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Play the film" })).toBeVisible();
});

type FilmCaption = { language: string; label: string; mode: TextTrackMode };

function filmVideo(page: Page) {
  return page.locator("#film video");
}

/** The browser's view of the film's caption tracks, keyed by base language. */
async function filmCaptions(page: Page): Promise<FilmCaption[]> {
  return filmVideo(page).evaluate((element: HTMLVideoElement) =>
    Array.from(element.textTracks).map((track) => ({
      language: track.language.toLowerCase().split("-")[0],
      label: track.label,
      mode: track.mode,
    })),
  );
}

/**
 * Track creation can lag hydration, and the film is preload="none", so this
 * waits for both TextTrack objects. If they are still missing, load() starts
 * the track-processing model without playing or moving currentTime. In
 * Chromium both tracks are normally present right after hydration, so this
 * does not call load() in practice.
 */
async function ensureFilmCaptions(page: Page) {
  const video = filmVideo(page);
  if ((await video.evaluate((element: HTMLVideoElement) => element.textTracks.length)) < 2) {
    await video.evaluate((element: HTMLVideoElement) => element.load());
  }
  await expect
    .poll(() => video.evaluate((element: HTMLVideoElement) => element.textTracks.length), { timeout: 15_000 })
    .toBe(2);
}

/** Poll the track modes, since the correcting effect runs after hydration. */
async function expectFilmCaptionMode(page: Page, lang: "en" | "zh") {
  const expected = [`en:${lang === "en" ? "showing" : "disabled"}`, `zh:${lang === "zh" ? "showing" : "disabled"}`].sort();
  await expect
    .poll(
      async () =>
        (await filmCaptions(page))
          .map((track) => `${track.language}:${track.mode}`)
          .sort(),
      { timeout: 10_000 },
    )
    .toEqual(expected);
}

test("film captions follow a direct Chinese page load", async ({ page }) => {
  await page.goto("/?lang=zh");
  await expect(page.locator("h1")).toContainText("读出来");
  // Hydration has applied the URL language (the document lang is only set once
  // the provider's effect has run).
  await expect.poll(() => page.evaluate(() => document.documentElement.lang)).toBe("zh-CN");

  await ensureFilmCaptions(page);
  const captions = await filmCaptions(page);
  expect(captions.map((track) => track.language).sort()).toEqual(["en", "zh"]);
  await expectFilmCaptionMode(page, "zh");
});

test("film captions follow in-page language switches", async ({ page }) => {
  await page.goto("/?lang=zh");
  await expect.poll(() => page.evaluate(() => document.documentElement.lang)).toBe("zh-CN");
  await ensureFilmCaptions(page);
  await expectFilmCaptionMode(page, "zh");

  await page.getByRole("button", { name: /切换到英文/ }).click();
  await expect(page.locator("h1")).toContainText("Give your");
  await expectFilmCaptionMode(page, "en");

  await page.getByRole("button", { name: /Switch to Chinese/ }).click();
  await expect(page.locator("h1")).toContainText("读出来");
  await expectFilmCaptionMode(page, "zh");
});

test("film captions switch without resetting playback", async ({ page }) => {
  await page.goto("/");
  const video = filmVideo(page);
  await page.getByRole("button", { name: "Play the film" }).click();
  await expect
    .poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime), { timeout: 20_000 })
    .toBeGreaterThan(1);
  const before = await video.evaluate((element: HTMLVideoElement) => element.currentTime);
  expect(await video.evaluate((element: HTMLVideoElement) => element.paused)).toBe(false);

  await page.getByRole("button", { name: /Switch to Chinese/ }).click();
  await expect(page.locator("h1")).toContainText("读出来");

  const after = await video.evaluate((element: HTMLVideoElement) => element.currentTime);
  expect(await video.evaluate((element: HTMLVideoElement) => element.paused)).toBe(false);
  // A remount would restart near 0; a mode correction leaves playback running.
  expect(after).toBeGreaterThanOrEqual(before - 0.5);
  await expectFilmCaptionMode(page, "zh");
});

test("studio: score, toggle fusion, rehearse, and localize", async ({ page }) => {
  await mockStudio(page);
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await expect(page.getByRole("radio", { name: /Clear & global/i })).toBeChecked();
  await page.getByRole("radio", { name: /Natural flow/i }).click();
  await page.getByRole("button", { name: /Score this script/i }).click();
  await expect(page.locator(".score-line").first()).toBeVisible();
  await expect(page.locator(".score-token--joined")).toHaveCount(1);
  await expect(page.locator(".score-token--joined")).toHaveText("a");
  // The layer toggles sit behind a "Layers" button, collapsed until it is pressed.
  await expect(page.getByRole("group", { name: COPY.en.studio.layerGroup })).toHaveCount(0);
  await page.getByRole("button", { name: "Layers", exact: true }).click();
  // The toggle buttons are a named group, not bare buttons floating in a div.
  await expect(page.getByRole("group", { name: COPY.en.studio.layerGroup })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Linking$/i })).toHaveAttribute("aria-pressed", "true");
  expect(await page.locator(".score-link").count()).toBeGreaterThan(0);

  await page.getByRole("button", { name: /^Chunks?$/i }).click();
  await expect(page.locator(".score-token--joined")).toHaveCount(0);

  await page.getByRole("button", { name: /Rehearse/i }).click();
  await expect(page.getByText("Rehearsal", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText("Rehearsal", { exact: true })).toBeHidden();

  await page.getByRole("button", { name: /Switch to Chinese/ }).click();
  await expect(page.locator("h1")).toContainText("把稿子标成");
  // The accessible name follows the current language.
  await expect(page.getByRole("group", { name: COPY.zh.studio.layerGroup })).toBeVisible();
});


test("does not publish a truncated annotation stream", async ({ page }) => {
  const truncated = [
    { type: "start", chunks: 2, words: DEMO_SCORE.stats.words, paragraphs: 2, preset: "clear", accent: "us" },
    {
      type: "paragraph",
      index: 0,
      paragraph: 0,
      text: DEMO_SCORE.paragraphs[0].text,
      groups: DEMO_SCORE.paragraphs[0].groups,
      source: "ai",
      total: 2,
    },
  ]
    .map((event) => JSON.stringify(event))
    .join("\n") + "\n";
  await page.route("**/api/annotate", (route) =>
    route.fulfill({ status: 200, contentType: "application/x-ndjson", body: truncated }),
  );
  await page.goto("/studio");
  await page.fill("#script", "One two three four five six seven eight.");
  await page.getByRole("button", { name: /Score this script/i }).click();
  await expect(page.getByText(/score did not come through|cut off|stopped before/i).first()).toBeVisible();
  await expect(page.locator(".score-line")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Download JSON/i })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Rehearse/i })).toHaveCount(0);
});


test("studio hydrates without a locale mismatch", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/studio");
  await page.waitForTimeout(500);
  expect(errors.filter((error) => /hydration|did not match/i.test(error))).toEqual([]);
});

test("marks a score stale when the preset changes", async ({ page }) => {
  await mockStudio(page);
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByRole("radio", { name: /Natural flow/i }).click();
  await expect(page.getByText(/script or settings changed/i)).toBeVisible();
});


test("Chinese deep-read switch stays inside its track", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("spokely.lang.v1", "zh"));
  await page.goto("/studio");
  await page.getByText("更多设置", { exact: true }).click();
  const toggle = page.getByRole("switch", { name: "精读模式" });
  const track = await toggle.boundingBox();
  const knob = await toggle.locator("span").boundingBox();
  expect(track).not.toBeNull();
  expect(knob).not.toBeNull();
  expect(knob!.x).toBeGreaterThanOrEqual(track!.x);
  expect(knob!.x + knob!.width).toBeLessThanOrEqual(track!.x + track!.width);
  await toggle.click();
  const onKnob = await toggle.locator("span").boundingBox();
  expect(onKnob!.x).toBeGreaterThanOrEqual(track!.x);
  expect(onKnob!.x + onKnob!.width).toBeLessThanOrEqual(track!.x + track!.width);
});

test("desktop first-run action is above the fold", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/studio");
  const action = page.getByRole("button", { name: /Score this script/i });
  await expect(action).toBeVisible();
  const box = await action.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.y + box!.height).toBeLessThan(800);
});

test("mobile menu is keyboard-operable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const menu = page.locator("#mobile-nav");
  const openMenu = page.getByRole("button", { name: "Open menu" });
  // The header is server-rendered, so a click dispatched before React hydrates
  // is lost. Poll until the menu really opens, retrying the click; a fixed wait
  // here would still be a guess under 4-worker load.
  await expect
    .poll(
      async () => {
        if (await menu.isVisible()) return true;
        if (await openMenu.count()) await openMenu.click();
        return menu.isVisible();
      },
      { timeout: 10_000, intervals: [100, 250, 500] },
    )
    .toBe(true);
  const method = menu.getByRole("link", { name: "Method", exact: true });
  await expect(method).toBeVisible();
  await expect(method).toBeFocused();
  await expect(menu.getByRole("link", { name: "Research", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#mobile-nav")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Open menu" })).toBeFocused();
});

test("deep read is persisted and marks a completed score stale", async ({ page }) => {
  await mockStudio(page);
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByText("Fine print", { exact: true }).click();
  const deep = page.getByRole("switch", { name: /Deep read/i });
  await expect(deep).not.toBeChecked();
  await deep.click();
  await expect(page.getByText(/script or settings changed/i)).toBeVisible();
  await page.waitForTimeout(700);
  await page.reload();
  await page.getByText("Fine print", { exact: true }).click();
  await expect(page.getByRole("switch", { name: /Deep read/i })).toBeChecked();
});

test("rehearsal focuses its start control when it opens", async ({ page }) => {
  await mockStudio(page);
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByRole("button", { name: /Rehearse/i }).click();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const element = document.activeElement as HTMLElement | null;
        return {
          text: element?.textContent?.replace(/\s+/g, " ").trim() ?? "",
          inDialog: Boolean(element?.closest('[role="dialog"]')),
        };
      }),
    )
    .toEqual({ text: "Start", inDialog: true });
  await page.keyboard.press("Space");
  // The countdown runs before the pane scrolls; poll for the movement instead
  // of guessing how long that takes under load.
  await expect
    .poll(
      () =>
        page.evaluate(
          () => (document.querySelector(".teleprompter [role=region]") as HTMLElement | null)?.scrollTop ?? 0,
        ),
      { timeout: 10_000 },
    )
    .toBeGreaterThan(0);
  await page.keyboard.press("Escape");
});

test("teleprompter scroll pace follows the chosen reading duration", async ({ page }) => {
  await mockStudio(page);
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByRole("button", { name: /Rehearse/i }).click();

  const shorten = page.getByRole("button", { name: "Shorten reading time" });
  const duration = page.getByRole("textbox", { name: "Reading time" });
  await duration.fill("0:10");
  await duration.press("Enter");
  await expect(duration).toHaveValue("0:10");
  // 10 seconds is the floor of the range.
  await expect(shorten).toBeDisabled();
  // One reading time on screen: the header names words and preset, not a rounded duration.
  await expect(page.locator(".teleprompter")).toContainText(/\d+ words · /);
  await expect(page.locator(".teleprompter")).not.toContainText(/about \d+ min/);

  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.waitForFunction(
    () => Array.from(document.querySelectorAll(".teleprompter button")).some((button) => button.textContent?.trim() === "Pause"),
    null,
    { timeout: 5000, polling: 50 },
  );
  const started = Date.now();
  await page.waitForFunction(
    () => Array.from(document.querySelectorAll(".teleprompter button")).some((button) => button.textContent?.trim() === "Start"),
    null,
    { timeout: 20000, polling: 50 },
  );
  const elapsed = Date.now() - started;
  expect(elapsed).toBeGreaterThanOrEqual(7500);
  expect(elapsed).toBeLessThanOrEqual(12500);
});

test("teleprompter shows one reading time, in the stepper", async ({ page }) => {
  await page.addInitScript(
    ({ score, script }) => {
      window.localStorage.setItem(
        "spokely.session.v3",
        JSON.stringify({
          script,
          preset: "clear",
          accent: "us",
          score,
          scoredScript: script,
          scoredDeep: false,
          deep: false,
          layers: { focus: true, weak: true, chunks: true, links: true, tones: true, pauses: true },
        }),
      );
    },
    { score: LONG_SCORE, script: DEMO_SCRIPT },
  );
  await page.goto("/studio");
  await page.getByRole("button", { name: /Rehearse/i }).click();
  const pane = page.locator(".teleprompter");
  const longer = page.getByRole("button", { name: "Lengthen reading time" });
  const duration = page.getByRole("textbox", { name: "Reading time" });

  const initial = Math.max(15, Math.round(LONG_SCORE.stats.estimatedSeconds));
  // The header used to repeat the time rounded to whole minutes, which read
  // "about 1 min" next to a 0:18 clock. The clock is now the only duration.
  const noSecondDuration = async () => {
    await expect(pane).toContainText(`${LONG_SCORE.stats.words} words · `);
    await expect(pane).not.toContainText(/about \d+ min/);
  };
  await expect(duration).toHaveValue(clock(initial));
  await noSecondDuration();

  // Plus adds 5 seconds; with Shift it adds 30.
  for (let i = 0; i < 4; i += 1) await longer.click();
  const firstStep = initial + 20;
  await expect(duration).toHaveValue(clock(firstStep));
  await noSecondDuration();

  for (let i = 0; i < 2; i += 1) await longer.click({ modifiers: ["Shift"] });
  const secondStep = firstStep + 60;
  await expect(duration).toHaveValue(clock(secondStep));
  await noSecondDuration();
});

test("rehearsal plays the reference voice per paragraph, follows the line, and stops when it closes", async ({ page }) => {
  // Full-line prosody starts on; this test asserts the plain request text.
  await presetFullLineProsodyOff(page);
  await mockStudio(page);
  await page.addInitScript(RECORD_MEDIA_PLAY);
  type TtsBody = { text?: string; voice?: string };
  const ttsBodies: TtsBody[] = [];
  await page.route("**/api/tts", async (route) => {
    ttsBodies.push((await route.request().postDataJSON()) as TtsBody);
    // Long enough that the pause/resume/skip steps cannot race the natural end
    // of the paragraph clip; this test stops playback explicitly.
    await route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(30) });
  });
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByRole("button", { name: /Rehearse/i }).click();
  const stage = page.locator(".teleprompter");
  await expect(stage).toBeVisible();

  // The first paragraph goes through the same TTS request shape, in the current voice.
  await stage.getByRole("button", { name: /Play this paragraph/i }).click();
  await expect.poll(() => ttsBodies.length, { timeout: 10_000 }).toBeGreaterThan(0);
  expect(ttsBodies[0]).toMatchObject({ text: DEMO_SCORE.paragraphs[0].text, voice: "Mia" });

  // The line being spoken is highlighted, and the control now pauses.
  await expect(stage.locator(".score-line--current")).toHaveCount(1, { timeout: 10_000 });
  await stage.getByRole("button", { name: /Pause the reference audio/i }).click();
  await expect(stage.getByRole("button", { name: /Resume the reference audio/i })).toBeVisible();
  await stage.getByRole("button", { name: /Resume the reference audio/i }).click();
  await expect(stage.getByRole("button", { name: /Pause the reference audio/i })).toBeVisible();

  // Skipping to the next paragraph asks for that paragraph's text.
  await stage.getByRole("button", { name: /Next paragraph/i }).click();
  await expect
    .poll(() => ttsBodies.at(-1)?.text, { timeout: 10_000 })
    .toBe(DEMO_SCORE.paragraphs[1].text);
  expect(ttsBodies.at(-1)?.voice).toBe("Mia");

  // Stop silences the clip and returns the control to Play.
  // Wait for the second paragraph's clip to actually attach and start: the TTS
  // request proves only that it was asked for, not that play() ran.
  await expect.poll(async () => (await latestClipState(page))?.paused, { timeout: 10_000 }).toBe(false);
  const stoppedClip = await latestPlayedClip(page);
  expect(await stoppedClip.evaluate((clip) => clip !== null && clip.paused === false)).toBe(true);
  await stage.getByRole("button", { name: /Stop the reference audio/i }).click();
  await expect(stage.getByRole("button", { name: /Play this paragraph/i })).toBeVisible();
  // The very element that was playing is the one Stop had to silence.
  await expect.poll(() => stoppedClip.evaluate((clip) => clip?.paused ?? false)).toBe(true);

  // Closing rehearsal stops the voice too.
  await stage.getByRole("button", { name: /Play this paragraph/i }).click();
  await expect(stage.locator(".score-line--current")).toHaveCount(1, { timeout: 10_000 });
  await expect.poll(async () => (await latestClipState(page))?.paused, { timeout: 10_000 }).toBe(false);
  const closingClip = await latestPlayedClip(page);
  expect(await closingClip.evaluate((clip) => clip !== null && clip.paused === false)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(stage).toBeHidden();
  await expect.poll(() => closingClip.evaluate((clip) => clip?.paused ?? false)).toBe(true);
});

test("rehearsal shows the playback failure over the stage", async ({ page }) => {
  await mockStudio(page);
  await page.route("**/api/tts", (route) =>
    route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "down" }) }),
  );
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByRole("button", { name: /Rehearse/i }).click();
  const stage = page.locator(".teleprompter");
  await stage.getByRole("button", { name: /Play this paragraph/i }).click();

  // The studio's own message, inside the dialog and in a live region.
  const notice = stage.getByRole("status").filter({ hasText: COPY.en.studio.ttsUnavailable });
  await expect(notice).toBeVisible();
  await expect(stage.getByRole("button", { name: /Play this paragraph/i })).toBeVisible();

  await stage.getByRole("button", { name: COPY.en.studio.dismiss, exact: true }).click();
  await expect(stage.getByText(COPY.en.studio.ttsUnavailable)).toHaveCount(0);
});

test("offers full, paragraph, and sentence-group playback", async ({ page }) => {
  // Full-line prosody starts on; this test asserts the plain request text.
  await presetFullLineProsodyOff(page);
  await mockStudio(page);
  type TtsBody = { text?: string; hints?: string[]; preset?: string; prosody?: { nucleus?: string[]; tone?: string } };
  const ttsBodies: TtsBody[] = [];
  await page.route("**/api/tts", async (route) => {
    ttsBodies.push((await route.request().postDataJSON()) as TtsBody);
    await route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(0.5) });
  });
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);

  await expect(page.getByRole("button", { name: /Read the full script/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Read this paragraph/i }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Read this sentence group/i }).first()).toBeVisible();

  await page.getByRole("button", { name: /Read the full script/i }).click();
  // One request per paragraph: the voice reads each paragraph as continuous
  // speech and the score's pause is inserted after it.
  const expectedChunks = DEMO_SCORE.paragraphs.flatMap((paragraph) => passageChunks(paragraph.groups, paragraph.index));
  await expect.poll(() => ttsBodies.length, { timeout: 15_000 }).toBe(expectedChunks.length);
  const texts = ttsBodies.map((body) => body.text ?? "");
  expect(texts).toEqual(expectedChunks.map((chunk) => chunk.text));
  expect(new Set(texts).size).toBe(expectedChunks.length);

  for (const body of ttsBodies) {
    expect(body.preset).toBe("clear");
    expect(body.prosody?.nucleus?.length).toBe(1);
  }
  // Every request carries exactly the chunk's hints and prosody.
  ttsBodies.forEach((body, index) => {
    expect(body.hints).toEqual(expectedChunks[index].hints);
    expect(body.prosody).toEqual(JSON.parse(JSON.stringify(expectedChunks[index].prosody)));
  });
  // A multi-group chunk carries its last group's prosody.
  const bodyParagraph = ttsBodies.find((body) => body.text?.startsWith("Most of us can write the words."));
  expect(bodyParagraph?.text).toBe(DEMO_SCORE.paragraphs[1].groups.map((group) => group.tokens.map((token) => token.text).join(" ")).join(" "));
  expect(bodyParagraph?.prosody?.nucleus).toEqual(["line"]);
  expect(bodyParagraph?.prosody?.tone).toBe("fall");
});

test("full-line prosody is on by default and changes only the TTS request text", async ({ page }) => {
  await mockStudio(page);
  type TtsBody = { text?: string; fullLineProsody?: boolean };
  const bodies: TtsBody[] = [];
  await page.route("**/api/tts", async (route) => {
    bodies.push((await route.request().postDataJSON()) as TtsBody);
    await route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(0.3) });
  });
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  const pageText = await page.locator(".score-line-text").allInnerTexts();

  // On by default: the same chunks carry the tags in the request only.
  await page.locator("summary").filter({ hasText: COPY.en.studio.finePrint }).click();
  const toggle = page.getByRole("switch", { name: COPY.en.studio.fullLineProsody });
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: /Read the full script/i }).click();
  const tagged = DEMO_SCORE.paragraphs.flatMap((paragraph) => paragraphChunks(paragraph, true));
  await expect.poll(() => bodies.length, { timeout: 15_000 }).toBe(tagged.length);
  expect(bodies.map((body) => body.text)).toEqual(tagged.map((chunk) => chunk.text));
  expect(bodies.every((body) => body.fullLineProsody === true)).toBe(true);
  expect(bodies.every((body) => (body.text ?? "").includes("(emphasized)"))).toBe(true);
  expect(await page.locator(".score-line-text").allInnerTexts()).toEqual(pageText);
  await expect(page.getByRole("button", { name: /Read the full script/i })).toBeVisible({ timeout: 15_000 });

  // Off: one clean request per paragraph, byte for byte the untagged text.
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  bodies.length = 0;
  await page.getByRole("button", { name: /Read the full script/i }).click();
  const clean = DEMO_SCORE.paragraphs.flatMap((paragraph) => paragraphChunks(paragraph));
  await expect.poll(() => bodies.length, { timeout: 15_000 }).toBe(clean.length);
  expect(bodies.map((body) => body.text)).toEqual(clean.map((chunk) => chunk.text));
  expect(bodies.every((body) => !(body.text ?? "").includes("(emphasized)"))).toBe(true);
  expect(bodies.every((body) => body.fullLineProsody === undefined)).toBe(true);

  // The choice is part of the session and survives a reload.
  await page.waitForFunction(
    () => window.localStorage.getItem("spokely.session.v3")?.includes('"fullLineProsodyOn":false') ?? false,
  );
  await page.reload();
  await page.locator("summary").filter({ hasText: COPY.en.studio.finePrint }).click();
  await expect(page.getByRole("switch", { name: COPY.en.studio.fullLineProsody })).toHaveAttribute(
    "aria-checked",
    "false",
  );

  // Turned back on, the choice survives a reload as well.
  await page.getByRole("switch", { name: COPY.en.studio.fullLineProsody }).click();
  await page.waitForFunction(
    () => window.localStorage.getItem("spokely.session.v3")?.includes('"fullLineProsodyOn":true') ?? false,
  );
  await page.reload();
  await page.locator("summary").filter({ hasText: COPY.en.studio.finePrint }).click();
  await expect(page.getByRole("switch", { name: COPY.en.studio.fullLineProsody })).toHaveAttribute(
    "aria-checked",
    "true",
  );
});

test("a session saved before the default changed starts with full-line prosody on", async ({ page }) => {
  await mockStudio(page);
  await page.addInitScript((script) => {
    // Older sessions saved `fullLineProsody: false` for everyone who never touched the switch.
    window.localStorage.setItem("spokely.session.v3", JSON.stringify({ script, fullLineProsody: false }));
  }, DEMO_SCRIPT);
  await page.goto("/studio");
  await expect(page.locator("#script")).toHaveValue(DEMO_SCRIPT);
  await page.locator("summary").filter({ hasText: COPY.en.studio.finePrint }).click();
  await expect(page.getByRole("switch", { name: COPY.en.studio.fullLineProsody })).toHaveAttribute(
    "aria-checked",
    "true",
  );
});

test("sends the selected reference voice with every clip", async ({ page }) => {
  await mockStudio(page);
  const bodies: { voice?: string }[] = [];
  await page.route("**/api/tts", async (route) => {
    bodies.push((await route.request().postDataJSON()) as { voice?: string });
    await route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(0.5) });
  });
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);

  await page.getByRole("button", { name: /Read the full script/i }).click();
  const paragraphCount = DEMO_SCORE.paragraphs.length;
  await expect.poll(() => bodies.length, { timeout: 15_000 }).toBe(paragraphCount);
  expect(bodies.map((body) => body.voice)).toEqual(Array(paragraphCount).fill("Mia"));

  // The play button's name returns to "Read the full script" when the read
  // ends, so this waits for the first pass before starting a second one.
  await expect(page.getByRole("button", { name: /Read the full script/i })).toBeVisible({ timeout: 15_000 });
  await page.locator('summary[aria-label^="Reference voice"]').click();
  const dean = page.getByRole("button", { name: "Male · Dean" });
  await dean.click();
  // Choosing a voice closes the menu; reopening it shows Dean as the pressed option.
  await page.locator('summary[aria-label^="Reference voice"]').click();
  await expect(dean).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: /Read the full script/i }).click();
  await expect.poll(() => bodies.length, { timeout: 15_000 }).toBe(paragraphCount * 2);
  expect(bodies.slice(paragraphCount).map((body) => body.voice)).toEqual(Array(paragraphCount).fill("Dean"));
});

test("a paragraph button reuses the clip the full script already fetched", async ({ page }) => {
  await mockStudio(page);
  const requested: string[] = [];
  await page.route("**/api/tts", async (route) => {
    requested.push(((await route.request().postDataJSON()) as { text: string }).text);
    await route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(0.5) });
  });
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);

  await page.getByRole("button", { name: /Read the full script/i }).click();
  await expect(page.getByRole("button", { name: /Read the full script/i })).toBeVisible({ timeout: 15_000 });
  expect(requested).toHaveLength(DEMO_SCORE.paragraphs.length);

  // Same text, hints, preset and prosody as the full-script clip: a cache hit.
  await page.getByRole("button", { name: /Read this paragraph/i }).nth(1).click();
  await expect(page.getByRole("button", { name: /Read this paragraph/i }).nth(1)).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(500);
  expect(requested).toHaveLength(DEMO_SCORE.paragraphs.length);
});

test("continuous playback inserts the score's own pauses between chunk clips", async ({ page }) => {
  await mockStudio(page, PASSAGE_SCORE);
  await page.addInitScript(RECORD_PLAYBACK_TIMELINE);
  await page.route("**/api/tts", (route) =>
    route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(1) }),
  );
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);

  // Each mocked clip lasts 1s; the gap after every chunk but the last is the
  // score's own pause for that chunk.
  const chunks = PASSAGE_SCORE.paragraphs.flatMap((paragraph) => passageChunks(paragraph.groups, paragraph.index));
  expect(chunks.length).toBe(4);
  const expectedSeconds =
    chunks.length + chunks.slice(0, -1).reduce((sum, chunk) => sum + pauseGapMs(chunk.pause) / 1000, 0);

  await page.getByRole("button", { name: /Read the full script/i }).click();
  // Wait for the read to finish first; the timeline is measured from the first
  // clip starting to the last clip ending, so React's late label update does not
  // affect the number, only tells us the final clip has ended.
  await expect(page.getByRole("button", { name: /Read the full script/i })).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => readPlaybackSeconds(page), { timeout: 5_000 }).not.toBeNull();
  const elapsedSeconds = (await readPlaybackSeconds(page))!;

  expect(elapsedSeconds).toBeGreaterThanOrEqual(expectedSeconds * 0.75);
  expect(elapsedSeconds).toBeLessThanOrEqual(expectedSeconds * 1.25);
});

test("trims each clip's own edge silence before it plays", async ({ page }) => {
  await mockStudio(page);
  await page.addInitScript(`
    window.__played = [];
    var original = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      var el = this;
      el.addEventListener("playing", function () {
        if (el.currentSrc.startsWith("blob:")) window.__played.push(el.duration);
      }, { once: true });
      return original.call(el);
    };
  `);
  // 0.6s of silence, 1s of tone, 0.6s of silence: 2.2s as delivered.
  await page.route("**/api/tts", (route) =>
    route.fulfill({ status: 200, contentType: "audio/wav", body: paddedToneWav(0.6, 1, 0.6) }),
  );
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByRole("button", { name: /Read this sentence group/i }).first().click();

  await expect.poll(() => page.evaluate("window.__played.length"), { timeout: 10_000 }).toBeGreaterThan(0);
  const [duration] = (await page.evaluate("window.__played")) as number[];
  // The tone plus the short pads kept around speech (0.05s lead, 0.08s trail, one 20 ms window each side).
  expect(duration).toBeGreaterThanOrEqual(1);
  expect(duration).toBeLessThanOrEqual(1.2);
});


test("speed control cycles through five speeds and persists across a reload", async ({ page }) => {
  await mockStudio(page);
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);

  const speed = page.getByRole("button", { name: /^Playback speed:/ });
  await expect(speed).toHaveAttribute("aria-label", "Playback speed: 1×");
  const seen: string[] = [];
  for (let i = 0; i < 5; i += 1) {
    await speed.click();
    seen.push((await speed.getAttribute("aria-label")) ?? "");
  }
  expect(seen).toEqual([
    "Playback speed: 1.15×",
    "Playback speed: 1.3×",
    "Playback speed: 1.5×",
    "Playback speed: 0.85×",
    "Playback speed: 1×",
  ]);

  await speed.click();
  await speed.click();
  await expect(speed).toHaveAttribute("aria-label", "Playback speed: 1.3×");
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("spokely.session.v3") ?? "{}").speed))
    .toBe(1.3);
  await page.reload();
  await expect(page.getByRole("button", { name: /^Playback speed:/ })).toHaveAttribute(
    "aria-label",
    "Playback speed: 1.3×",
  );
});

test("changing speed applies to the clip already playing, with pitch preserved", async ({ page }) => {
  await mockStudio(page);
  await page.addInitScript(`
    window.__audios = [];
    var original = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (window.__audios.indexOf(this) < 0) window.__audios.push(this);
      return original.call(this);
    };
  `);
  await page.route("**/api/tts", (route) =>
    route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(30) }),
  );
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByRole("button", { name: /Read the full script/i }).click();
  await expect(page.getByRole("button", { name: /Pause full script/i })).toHaveAttribute("aria-busy", "false");

  const playing = () =>
    page.evaluate(() => {
      const audio = (window as unknown as { __audios: HTMLAudioElement[] }).__audios.find((el) =>
        el.currentSrc.startsWith("blob:"),
      );
      return audio
        ? { rate: audio.playbackRate, paused: audio.paused, preservesPitch: audio.preservesPitch, time: audio.currentTime }
        : null;
    });
  // aria-busy clears once the clip's play() resolves; still poll the recorded
  // element so the assertions never read a not-yet-attached clip.
  await expect.poll(playing, { timeout: 10_000 }).toMatchObject({ rate: 1, paused: false });
  await expect.poll(async () => (await playing())?.time ?? 0, { timeout: 10_000 }).toBeGreaterThan(0);
  await page.getByRole("button", { name: /^Playback speed:/ }).click();
  await page.getByRole("button", { name: /^Playback speed:/ }).click();
  await page.getByRole("button", { name: /^Playback speed:/ }).click();
  await expect.poll(async () => (await playing())?.rate).toBe(1.5);
  const after = await playing();
  // Same element, still playing, now at 1.5x: no restart and no reload.
  expect(after?.paused).toBe(false);
  expect(after?.preservesPitch).toBe(true);
  expect(after?.time ?? 0).toBeGreaterThan(0);
});

test("1.5× speed shortens both the clips and the inserted pauses", async ({ page }) => {
  await mockStudio(page, PASSAGE_SCORE);
  await page.addInitScript(RECORD_PLAYBACK_TIMELINE);
  await page.route("**/api/tts", (route) =>
    route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(1) }),
  );
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByRole("button", { name: /^Playback speed:/ }).click();
  await page.getByRole("button", { name: /^Playback speed:/ }).click();
  await page.getByRole("button", { name: /^Playback speed:/ }).click();
  await expect(page.getByRole("button", { name: /^Playback speed:/ })).toHaveAttribute(
    "aria-label",
    "Playback speed: 1.5×",
  );

  const chunks = PASSAGE_SCORE.paragraphs.flatMap((paragraph) => passageChunks(paragraph.groups, paragraph.index));
  expect(chunks.length).toBe(4);
  const atOneX =
    chunks.length + chunks.slice(0, -1).reduce((sum, chunk) => sum + pauseGapMs(chunk.pause) / 1000, 0);
  const expectedSeconds = atOneX / 1.5;

  await page.getByRole("button", { name: /Read the full script/i }).click();
  // Wait for the read to finish first; the timeline is measured from the first
  // clip starting to the last clip ending, so React's late label update does not
  // affect the number, only tells us the final clip has ended.
  await expect(page.getByRole("button", { name: /Read the full script/i })).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => readPlaybackSeconds(page), { timeout: 5_000 }).not.toBeNull();
  const elapsedSeconds = (await readPlaybackSeconds(page))!;

  expect(elapsedSeconds).toBeGreaterThanOrEqual(expectedSeconds * 0.75);
  expect(elapsedSeconds).toBeLessThanOrEqual(expectedSeconds * 1.25);
  // Clearly faster than the same playback at 1x.
  expect(elapsedSeconds).toBeLessThan(atOneX * 0.8);
});

test("audio pause resumes the same playback instead of restarting", async ({ page }) => {
  await mockStudio(page);
  await page.addInitScript(RECORD_MEDIA_PLAY);
  await page.route("**/api/tts", (route) =>
    route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(30) }),
  );
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByRole("button", { name: /Read the full script/i }).click();

  // The Pause label appears while the first request is still in flight, so wait
  // for the recorded media element to attach, start, and advance instead of
  // sleeping after the click.
  await expect.poll(async () => (await latestClipState(page))?.paused, { timeout: 10_000 }).toBe(false);
  await expect
    .poll(async () => (await latestClipState(page))?.currentTime ?? 0, { timeout: 10_000 })
    .toBeGreaterThan(1);
  const clip = await latestPlayedClip(page);
  const beforePause = await clip.evaluate((element) => ({
    currentSrc: element!.currentSrc,
    currentTime: element!.currentTime,
  }));

  await page.getByRole("button", { name: /Pause full script/i }).click();
  await expect(page.getByRole("button", { name: /Resume full script/i })).toBeVisible();
  await expect.poll(() => clip.evaluate((element) => element!.paused)).toBe(true);
  const pausedAt = await clip.evaluate((element) => element!.currentTime);
  expect(pausedAt).toBeGreaterThan(0);

  await page.getByRole("button", { name: /Resume full script/i }).click();
  await expect(page.getByRole("button", { name: /Pause full script/i })).toBeVisible();
  // The same element resumes from where it paused. A replacement element, or a
  // restart of this one, would be paused or back near 0 here.
  const resumed = await clip.evaluate((element) => ({
    paused: element!.paused,
    currentSrc: element!.currentSrc,
    currentTime: element!.currentTime,
  }));
  expect(resumed.paused).toBe(false);
  expect(resumed.currentSrc).toBe(beforePause.currentSrc);
  expect(resumed.currentTime).toBeGreaterThanOrEqual(pausedAt);
  await expect.poll(() => clip.evaluate((element) => element!.currentTime)).toBeGreaterThan(pausedAt);
});

test("pausing between chunks stays resumable and continues from the next chunk", async ({ page }) => {
  await mockStudio(page);
  let ttsCalls = 0;
  await page.route("**/api/tts", async (route) => {
    ttsCalls += 1;
    if (ttsCalls > 1) await new Promise((resolve) => setTimeout(resolve, 4000));
    return route.fulfill({
      status: 200,
      contentType: "audio/wav",
      body: silentWav(ttsCalls === 1 ? 0.6 : 30),
    });
  });
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByRole("button", { name: /Read the full script/i }).click();
  await page.bringToFront();

  const progress = page.getByRole("progressbar");
  await expect
    .poll(
      async () => {
        // Headless pages in parallel workers are treated as backgrounded and
        // can suspend media playback; keep this page frontmost while waiting.
        await page.bringToFront();
        return progress.getAttribute("aria-valuenow");
      },
      { timeout: 15_000 },
    )
    .toBe("2");
  // The first chunk has ended and the second TTS response is still in flight:
  // pausing here must not cancel the session or lose the playback position.
  await page.getByRole("button", { name: /Pause full script/i }).click();
  await expect(page.getByRole("button", { name: /Resume full script/i })).toBeVisible();
  await expect(progress).toHaveAttribute("aria-valuenow", "2");

  await page.getByRole("button", { name: /Resume full script/i }).click();
  await page.bringToFront();
  await expect(page.getByRole("button", { name: /Pause full script/i })).toBeVisible();
  await expect
    .poll(
      async () => {
        await page.bringToFront();
        return page.getByRole("button", { name: /Pause full script/i }).getAttribute("aria-busy");
      },
      { timeout: 15_000 },
    )
    .toBe("false");
  // Resuming continues with the second chunk rather than restarting the script.
  await expect(progress).toHaveAttribute("aria-valuenow", "2");
});

test("prefetches two chunks ahead and requests nothing more while paused", async ({ page }) => {
  await mockStudio(page, PASSAGE_SCORE);
  const requestTimes: number[] = [];
  await page.route("**/api/tts", (route) => {
    requestTimes.push(Date.now());
    return route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(1.5) });
  });
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  const chunks = PASSAGE_SCORE.paragraphs.flatMap((paragraph) => passageChunks(paragraph.groups, paragraph.index));
  expect(chunks.length).toBeGreaterThan(3);

  await page.getByRole("button", { name: /Read the full script/i }).click();
  await page.bringToFront();
  // The playing chunk and the two after it are requested up front.
  await expect.poll(() => requestTimes.length, { timeout: 5000 }).toBe(3);
  const button = page.locator('button[aria-label*="full script"]');
  await expect(button).toHaveAttribute("aria-busy", "false", { timeout: 5000 });
  // Pause inside the inserted gap after the first clip, where the next chunk
  // still attaches (paused) and would otherwise widen the prefetch window.
  await expect
    .poll(
      async () => {
        await page.bringToFront();
        return button.getAttribute("aria-busy");
      },
      { timeout: 5000, intervals: [20] },
    )
    .toBe("true");
  await page.getByRole("button", { name: /Pause full script/i }).click();
  await expect(page.getByRole("button", { name: /Resume full script/i })).toBeVisible();
  const pausedAt = Date.now();
  await page.waitForTimeout(2500);
  expect(requestTimes.filter((time) => time >= pausedAt)).toHaveLength(0);
  expect(requestTimes).toHaveLength(3);

  // Resuming catches the window up to two ahead of the playing chunk.
  await page.getByRole("button", { name: /Resume full script/i }).click();
  await page.bringToFront();
  await expect.poll(() => requestTimes.length, { timeout: 5000 }).toBe(4);
});

test("a clip withheld by verification says so instead of reporting an outage", async ({ page }) => {
  await mockStudio(page, PASSAGE_SCORE);
  let ttsCalls = 0;
  await page.route("**/api/tts", (route) => {
    ttsCalls += 1;
    return route.fulfill({
      status: 502,
      contentType: "application/json",
      body: JSON.stringify({ error: "withheld", reason: "verification" }),
    });
  });
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByRole("button", { name: /Read the full script/i }).click();

  // Every clip was withheld, so nothing played: the notice says that rather
  // than reporting a finished read or an outage.
  await expect(
    page.getByText(
      "Nothing played: the reference voice couldn't confirm any of these lines. Try again, or play one line at a time.",
    ),
  ).toBeVisible();
  await expect(page.getByText(/reference voice is unavailable/i)).toHaveCount(0);
  await expect(page.getByText(/^Finished\./)).toHaveCount(0);
  // The failed read must not leave a stale progress bar behind.
  await expect(page.getByRole("progressbar")).toHaveCount(0);
  // Playback stopped at the third skip in a row instead of reading through
  // the whole script.
  await expect(page.getByRole("button", { name: /Read the full script/i })).toBeVisible();
  const callsAtFailure = ttsCalls;
  await page.waitForTimeout(500);
  expect(ttsCalls).toBe(callsAtFailure);
  await expect(page.getByRole("button", { name: "Try again", exact: true })).toBeVisible();
});

/** Counts clips that actually started playing (blob URLs, not the unlock clip). */
const COUNT_PLAYED = `
  window.__played = [];
  var original = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    var el = this;
    el.addEventListener("playing", function () {
      if (el.currentSrc.startsWith("blob:")) window.__played.push(el.currentSrc);
    }, { once: true });
    return original.call(el);
  };
`;

const WITHHELD = { status: 502, contentType: "application/json", body: JSON.stringify({ error: "withheld", reason: "verification" }) };

test("continuous playback skips a withheld clip, marks its line, and the line retries on its own", async ({ page }) => {
  // Full-line prosody starts on; this test asserts the plain request text.
  await presetFullLineProsodyOff(page);
  await mockStudio(page, PASSAGE_SCORE);
  await page.addInitScript(COUNT_PLAYED);
  const chunks = PASSAGE_SCORE.paragraphs.flatMap((paragraph) => passageChunks(paragraph.groups, paragraph.index));
  const skippedText = chunks[1].text; // "Most of us can write the words." = group 1-0, sentence line 1
  const requested: string[] = [];
  let withhold = true;
  await page.route("**/api/tts", async (route) => {
    const text = ((await route.request().postDataJSON()) as { text: string }).text;
    requested.push(text);
    if (text === skippedText && withhold) return route.fulfill(WITHHELD);
    return route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(0.5) });
  });
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByRole("button", { name: /Read the full script/i }).click();

  // Playback continues past the withheld chunk to the end of the script.
  await expect(page.getByText("Finished. 1 line couldn't be confirmed, so it was skipped. It's marked ! in the score.")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("button", { name: /Read the full script/i })).toBeVisible();
  expect(requested).toEqual(chunks.map((chunk) => chunk.text));
  expect(await page.evaluate(() => new Set((window as unknown as { __played: string[] }).__played).size)).toBe(chunks.length - 1);
  // No Try again: the summary is a notice, not a stopped session.
  await expect(page.getByRole("button", { name: "Try again", exact: true })).toHaveCount(0);

  // The marker sits on exactly the withheld line: paragraph 2's one sentence,
  // the second sentence line of the page.
  const lines = page.locator(".score-line");
  await expect(page.locator(".score-unavailable")).toHaveCount(1);
  await expect(lines.nth(1).locator(".score-unavailable")).toHaveAttribute(
    "aria-label",
    "The reference voice couldn't confirm this line, so it was skipped. Play the line to try again.",
  );

  // That line's own play button retries just that line; success clears the mark.
  withhold = false;
  await lines.nth(1).getByRole("button", { name: "Hear this line" }).click();
  await expect.poll(() => requested.length).toBe(chunks.length + 1);
  expect(requested.at(-1)).toBe(skippedText);
  await expect(page.locator(".score-unavailable")).toHaveCount(0);
});

test("a single line whose clip is withheld still stops with the message", async ({ page }) => {
  await mockStudio(page);
  await page.route("**/api/tts", (route) => route.fulfill(WITHHELD));
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.locator(".score-line").nth(2).getByRole("button", { name: "Hear this line" }).click();

  await expect(page.getByText(/couldn't confirm this reference audio said your words correctly/i)).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again", exact: true })).toBeVisible();
  // Nothing was skipped, so nothing is marked.
  await expect(page.locator(".score-unavailable")).toHaveCount(0);
});

test("skips withheld clips at the start and the end of a continuous read", async ({ page }) => {
  // Full-line prosody starts on; this test asserts the plain request text.
  await presetFullLineProsodyOff(page);
  await mockStudio(page, PASSAGE_SCORE);
  await page.addInitScript(COUNT_PLAYED);
  const chunks = PASSAGE_SCORE.paragraphs.flatMap((paragraph) => passageChunks(paragraph.groups, paragraph.index));
  const withheld = new Set([chunks[0].text, chunks[chunks.length - 1].text]);
  await page.route("**/api/tts", async (route) => {
    const text = ((await route.request().postDataJSON()) as { text: string }).text;
    if (withheld.has(text)) return route.fulfill(WITHHELD);
    return route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(0.5) });
  });
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByRole("button", { name: /Read the full script/i }).click();

  // The first chunk reads groups 0-0 and 0-1, the last chunk groups 3-0 and
  // 3-1. The notice counts sentence lines, not groups: 0-0 and 0-1 are one
  // sentence line, 3-0 (closed by its semicolon) and 3-1 are two, so 3 lines.
  await expect(page.getByText("Finished. 3 lines couldn't be confirmed, so they were skipped. They're marked ! in the score.")).toBeVisible({ timeout: 15_000 });
  expect(await page.evaluate(() => new Set((window as unknown as { __played: string[] }).__played).size)).toBe(chunks.length - 2);
  const marked = await page
    .locator(".score-line")
    .evaluateAll((nodes) => nodes.map((node, index) => (node.querySelector(".score-unavailable") ? index : -1)).filter((index) => index >= 0));
  // Sentence lines in order: 0-0..0-1, 1-0, 2-0, 3-0 (closed by its
  // semicolon), 3-1. The first chunk is line 0, the last chunk lines 3 and 4.
  expect(marked).toEqual([0, 3, 4]);
});

test("a withheld paragraph clip is re-read as its sentence groups inside the full script", async ({ page }) => {
  // Full-line prosody starts on; this test asserts the plain request text.
  await presetFullLineProsodyOff(page);
  await mockStudio(page);
  await page.addInitScript(COUNT_PLAYED);
  const chunks = DEMO_SCORE.paragraphs.flatMap((paragraph) => passageChunks(paragraph.groups, paragraph.index));
  expect(chunks.map((chunk) => chunk.lineIds)).toEqual([["0-0", "0-1"], ["1-0", "1-1", "1-2", "1-3"]]);
  const withheldText = chunks[1].text;
  const requested: string[] = [];
  await page.route("**/api/tts", async (route) => {
    const text = ((await route.request().postDataJSON()) as { text: string }).text;
    requested.push(text);
    if (text === withheldText) return route.fulfill(WITHHELD);
    return route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(0.5) });
  });
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByRole("button", { name: /Read the full script/i }).click();

  // The withheld paragraph was asked for once, then its two sentence groups.
  await expect.poll(() => requested.length, { timeout: 15_000 }).toBe(4);
  expect(requested.filter((text) => text === withheldText)).toHaveLength(1);
  expect(new Set(requested)).toEqual(
    new Set([
      chunks[0].text,
      withheldText,
      "Most of us can write the words. The hard part is the delivery.",
      "We're not here to erase your accent; we're here to shape the line.",
    ]),
  );

  // Nothing was skipped: three clips played, in order, and no line is marked.
  await expect(page.getByRole("button", { name: /Read the full script/i })).toBeVisible({ timeout: 15_000 });
  expect(await page.evaluate(() => new Set((window as unknown as { __played: string[] }).__played).size)).toBe(3);
  await expect(page.getByText(/Finished\./)).toHaveCount(0);
  await expect(page.locator(".score-unavailable")).toHaveCount(0);
});

test("a long single paragraph is read as its sentence groups from the start", async ({ page }) => {
  // Full-line prosody starts on; this test asserts the plain request text.
  await presetFullLineProsodyOff(page);
  await mockStudio(page, LONG_PARAGRAPH_SCORE);
  await page.addInitScript(COUNT_PLAYED);
  const expected = paragraphChunks(LONG_PARAGRAPH_SCORE.paragraphs[0]);
  expect(expected).toHaveLength(4);
  const requested: string[] = [];
  await page.route("**/api/tts", async (route) => {
    requested.push(((await route.request().postDataJSON()) as { text: string }).text);
    await route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(0.5) });
  });
  await page.goto("/studio");
  await page.fill("#script", LONG_PARAGRAPH);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByRole("button", { name: /Read the full script/i }).click();

  // The whole 71-word paragraph is never sent as one clip.
  await expect.poll(() => requested.length, { timeout: 15_000 }).toBe(4);
  expect(requested).toEqual(expected.map((chunk) => chunk.text));
  expect(requested).not.toContain(LONG_PARAGRAPH);
  expect(expected.every((chunk) => chunk.text.length < LONG_PARAGRAPH.length)).toBe(true);

  await expect(page.getByRole("button", { name: /Read the full script/i })).toBeVisible({ timeout: 15_000 });
  expect(await page.evaluate(() => new Set((window as unknown as { __played: string[] }).__played).size)).toBe(4);
  await expect(page.locator(".score-unavailable")).toHaveCount(0);

  // The paragraph button reads the same clips, so it costs no new request.
  await page.getByRole("button", { name: /Read this paragraph/i }).first().click();
  await expect(page.getByRole("button", { name: /Read this paragraph/i }).first()).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(500);
  expect(requested).toHaveLength(4);
});

test("a single paragraph withheld as a whole is re-read as its sentence groups", async ({ page }) => {
  // Full-line prosody starts on; this test asserts the plain request text.
  await presetFullLineProsodyOff(page);
  await mockStudio(page, SHORT_PARAGRAPH_SCORE);
  await page.addInitScript(COUNT_PLAYED);
  const [whole] = paragraphChunks(SHORT_PARAGRAPH_SCORE.paragraphs[0]);
  expect(whole.text).toBe(SHORT_PARAGRAPH);
  const groupTexts = [
    "Most of us can write the words. The hard part is the delivery.",
    "We are here to shape the line. Then we rehearse it aloud.",
  ];
  const requested: string[] = [];
  await page.route("**/api/tts", async (route) => {
    const text = ((await route.request().postDataJSON()) as { text: string }).text;
    requested.push(text);
    // The whole paragraph fails verification; the sentence groups pass.
    if (text === whole.text) return route.fulfill(WITHHELD);
    return route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(0.5) });
  });
  await page.goto("/studio");
  await page.fill("#script", SHORT_PARAGRAPH);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByRole("button", { name: /Read the full script/i }).click();

  await expect.poll(() => requested.length, { timeout: 15_000 }).toBe(3);
  expect(requested).toEqual([whole.text, ...groupTexts]);

  // Both sentence groups played, so the read ends without a skip.
  await expect(page.getByRole("button", { name: /Read the full script/i })).toBeVisible({ timeout: 15_000 });
  expect(await page.evaluate(() => new Set((window as unknown as { __played: string[] }).__played).size)).toBe(2);
  await expect(page.getByText(/Finished\./)).toHaveCount(0);
  await expect(page.locator(".score-unavailable")).toHaveCount(0);
});

test("a read in which every clip is withheld does not report that it finished", async ({ page }) => {
  await mockStudio(page, SHORT_PARAGRAPH_SCORE);
  await page.addInitScript(COUNT_PLAYED);
  let ttsCalls = 0;
  await page.route("**/api/tts", (route) => {
    ttsCalls += 1;
    return route.fulfill(WITHHELD);
  });
  await page.goto("/studio");
  await page.fill("#script", SHORT_PARAGRAPH);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByRole("button", { name: /Read the full script/i }).click();

  // Nothing played, so the notice says so; it never claims a finished read.
  await expect(
    page.getByText(
      "Nothing played: the reference voice couldn't confirm any of these lines. Try again, or play one line at a time.",
    ),
  ).toBeVisible();
  await expect(page.getByText(/Finished\./)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Try again", exact: true })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __played: string[] }).__played)).toEqual([]);
  // The whole paragraph, its two sentence groups, then their four sentences.
  // One paragraph counts once toward the skip limit, so the read runs on to
  // its end instead of stopping after three pieces.
  expect(ttsCalls).toBe(7);
  await expect(page.locator(".score-unavailable")).toHaveCount(4);
  const callsAtFailure = ttsCalls;
  await page.waitForTimeout(500);
  expect(ttsCalls).toBe(callsAtFailure);
});

test("a two-sentence paragraph whose every clip is withheld stops instead of reporting a finished read", async ({ page }) => {
  const script = "The hard part is the delivery. Then we rehearse it aloud.";
  await mockStudio(page, singleParagraph(script));
  await page.addInitScript(COUNT_PLAYED);
  let ttsCalls = 0;
  await page.route("**/api/tts", (route) => {
    ttsCalls += 1;
    return route.fulfill(WITHHELD);
  });
  await page.goto("/studio");
  await page.fill("#script", script);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 1);
  await page.getByRole("button", { name: /Read the full script/i }).click();

  // The whole paragraph, then its two lines: only two clips are skipped in a
  // row, so the read runs to its end with nothing played, and the notice says
  // that rather than claiming it finished.
  await expect(
    page.getByText(
      "Nothing played: the reference voice couldn't confirm any of these lines. Try again, or play one line at a time.",
    ),
  ).toBeVisible();
  await expect(page.getByText(/Finished\./)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Try again", exact: true })).toBeVisible();
  expect(ttsCalls).toBe(3);
  expect(await page.evaluate(() => (window as unknown as { __played: string[] }).__played)).toEqual([]);
  await expect(page.locator(".score-unavailable")).toHaveCount(2);
});

test("a withheld sentence group is re-read as its sentences, and only the lines nothing can voice are marked", async ({ page }) => {
  // Full-line prosody starts on; this test asserts the plain request text.
  await presetFullLineProsodyOff(page);
  await mockStudio(page, LONG_PARAGRAPH_SCORE);
  await page.addInitScript(COUNT_PLAYED);
  const paragraph = LONG_PARAGRAPH_SCORE.paragraphs[0];
  // The stub tells a sentence group or a long sentence from a short one by length.
  expect(paragraphChunks(paragraph)).toHaveLength(4);
  expect(paragraphChunks(paragraph).every((chunk) => chunk.text.split(" ").length > 10)).toBe(true);
  expect(paragraph.groups.every((group) => group.tokens.length <= 10)).toBe(true);
  const requested: string[] = [];
  await page.route("**/api/tts", async (route) => {
    const text = ((await route.request().postDataJSON()) as { text: string }).text;
    requested.push(text);
    if (text.split(" ").length > 10) return route.fulfill(WITHHELD);
    return route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(0.2) });
  });
  await page.goto("/studio");
  await page.fill("#script", LONG_PARAGRAPH);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByRole("button", { name: /Read the full script/i }).click();

  // Four sentence groups, then their eight sentences. Five sentences play;
  // three run to several thought groups that share a micro pause or none, so
  // one breath group already reads them and they are skipped as they are:
  // 3 + 2 + 2 thought groups, each marked. The notice counts sentence lines:
  // those 7 groups lie on 3 sentences, so 3 lines (the marked lines below).
  await expect(
    page.getByText("Finished. 3 lines couldn't be confirmed, so they were skipped. They're marked ! in the score."),
  ).toBeVisible({ timeout: 30_000 });
  expect(requested).toHaveLength(12);
  expect(await page.evaluate(() => new Set((window as unknown as { __played: string[] }).__played).size)).toBe(5);
  const marked = await page
    .locator(".score-line")
    .evaluateAll((nodes) => nodes.map((node, index) => (node.querySelector(".score-unavailable") ? index : -1)).filter((index) => index >= 0));
  // Sentence lines 1, 2 and 4 hold the three skipped sentences.
  expect(marked).toEqual([1, 2, 4]);
});

test("a paragraph that loses every piece does not stop the rest of the read", async ({ page }) => {
  // Full-line prosody starts on; this test asserts the plain request text.
  await presetFullLineProsodyOff(page);
  const followUp = "The hard part is the delivery. Then we rehearse it aloud.";
  const score = buildScore([paragraphOf(LONG_PARAGRAPH, 0), paragraphOf(followUp, 1)], "clear", "us");
  expect(score.paragraphs[0].groups).toHaveLength(13);
  expect(score.paragraphs[1].groups).toHaveLength(2);

  await mockStudio(page, score);
  await page.addInitScript(COUNT_PLAYED);
  const requested: string[] = [];
  await page.route("**/api/tts", async (route) => {
    const text = ((await route.request().postDataJSON()) as { text: string }).text;
    requested.push(text);
    // Every piece of the long paragraph is withheld; the short one plays.
    if (LONG_PARAGRAPH.includes(text)) return route.fulfill(WITHHELD);
    return route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(0.3) });
  });
  await page.goto("/studio");
  await page.fill("#script", `${LONG_PARAGRAPH}\n\n${followUp}`);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByRole("button", { name: /Read the full script/i }).click();

  // One bad paragraph counts once toward the skip limit, so the read reaches
  // the next paragraph and plays it. The notice counts sentence lines: the
  // 13 groups of LONG_PARAGRAPH lie on its 8 sentences (Hi, I'm Lin / I work /
  // Most of my work / When I started / My manager / That advice / What do you
  // think / I'd love to hear), so 8 lines, while 13 groups are marked.
  await expect(
    page.getByText("Finished. 8 lines couldn't be confirmed, so they were skipped. They're marked ! in the score."),
  ).toBeVisible({ timeout: 30_000 });
  expect(requested).toContain("The hard part is the delivery. Then we rehearse it aloud.");
  expect(await page.evaluate(() => new Set((window as unknown as { __played: string[] }).__played).size)).toBe(1);
  await expect(page.locator(".score-unavailable")).toHaveCount(13);
});

test("a read spends at most twelve requests re-reading withheld clips", async ({ page }) => {
  // One paragraph of 24 distinct one-line sentences: 12 sentence groups of
  // two sentences each, so every withheld group is re-read as two lines.
  // The lines differ, so none of them is served from an earlier clip.
  const script = Array.from({ length: 24 }, (_, index) => `Line ${index} ends.`).join(" ");
  const score = singleParagraph(script);
  expect(paragraphChunks(score.paragraphs[0])).toHaveLength(12);
  expect(score.paragraphs[0].groups).toHaveLength(24);

  await mockStudio(page, score);
  await page.addInitScript(COUNT_PLAYED);
  let groupCalls = 0;
  let lineCalls = 0;
  await page.route("**/api/tts", async (route) => {
    const text = ((await route.request().postDataJSON()) as { text: string }).text;
    if (text.split(" ").length > 3) {
      groupCalls += 1;
      return route.fulfill(WITHHELD);
    }
    lineCalls += 1;
    // Every other line passes, so a line is never skipped twice in a row.
    if (lineCalls % 2 === 1) return route.fulfill(WITHHELD);
    return route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(0.2) });
  });
  await page.goto("/studio");
  await page.fill("#script", script);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByRole("button", { name: /Read the full script/i }).click();

  // The first six groups are re-read as twelve lines, six of which play. That
  // spends the twelve requests, so the lines of the last six groups are
  // marked and skipped without a request of their own, and the read runs on
  // to its end: a line nothing was asked for is not a sign the voice is down.
  await expect(
    page.getByText("Finished. 18 lines couldn't be confirmed, so they were skipped. They're marked ! in the score."),
  ).toBeVisible({ timeout: 30_000 });
  expect(lineCalls).toBe(12);
  expect(groupCalls).toBe(12);
  expect(await page.evaluate(() => new Set((window as unknown as { __played: string[] }).__played).size)).toBe(6);
  // Six lines that were withheld, then the twelve lines never re-read.
  await expect(page.locator(".score-unavailable")).toHaveCount(18);
});

test("a wait past the scheduled pause says the next line is being checked", async ({ page }) => {
  await mockStudio(page, PASSAGE_SCORE);
  const chunks = PASSAGE_SCORE.paragraphs.flatMap((paragraph) => passageChunks(paragraph.groups, paragraph.index));
  await page.route("**/api/tts", async (route) => {
    const text = ((await route.request().postDataJSON()) as { text: string }).text;
    // Like a verification retry: the second clip takes 4 s to arrive.
    if (text === chunks[1].text) await new Promise((resolve) => setTimeout(resolve, 4_000));
    await route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(0.5) });
  });
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByRole("button", { name: /Read the full script/i }).click();

  const note = page.locator(".score-checking");
  await expect(note).toHaveText("Checking the next line's audio…", { timeout: 6_000 });
  await expect(page.getByRole("status").filter({ hasText: "Checking the next line's audio…" })).toHaveCount(1);
  // Gone once the clip arrives, and absent for the rest of the read.
  await expect(note).toHaveCount(0, { timeout: 6_000 });
  await expect(page.getByRole("button", { name: /Read the full script/i })).toBeVisible({ timeout: 15_000 });
});

test("a scheduled pause alone does not show the checking note", async ({ page }) => {
  await mockStudio(page, PASSAGE_SCORE);
  await page.addInitScript(`
    window.__checking = false;
    new MutationObserver(function () {
      if (document.querySelector(".score-checking")) window.__checking = true;
    }).observe(document, { childList: true, subtree: true });
  `);
  await page.route("**/api/tts", (route) =>
    route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(0.5) }),
  );
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByRole("button", { name: /Read the full script/i }).click();
  await page.waitForFunction(
    () => /Read all/i.test(document.querySelector('button[aria-label*="full script"]')?.getAttribute("aria-label") ?? ""),
    null,
    { timeout: 15_000, polling: 50 },
  );
  expect(await page.evaluate(() => (window as unknown as { __checking: boolean }).__checking)).toBe(false);
});

test("audio failure is visible at the current scroll position", async ({ page }) => {
  await mockStudio(page);
  await page.route("**/api/tts", (route) =>
    route.fulfill({ status: 502, contentType: "application/json", body: JSON.stringify({ error: "nope" }) }),
  );
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByRole("button", { name: /Read the full script/i }).click();
  const retry = page.getByRole("button", { name: "Try again", exact: true });
  await expect(retry).toBeVisible();
  const box = await retry.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.y).toBeGreaterThan(0);
  expect(box!.y + box!.height).toBeLessThan(page.viewportSize()!.height);
});

/**
 * tests/fixtures/lines-4.mp3 reads the second demo paragraph as four tones
 * with known silences: 0.7 s after line 1 (starts 2.42 s into the file), 0.7 s
 * after line 2 (4.92 s), 0.4 s after line 3 (7.12 s). The trimmer drops the
 * first 0.25 s, so the lines start about 2.2, 4.7 and 6.9 s into the clip.
 * Set LINE_FOLLOW_SHOTS to a directory to save a screenshot at each step.
 */
test("the current-line cue follows the voice through a paragraph", async ({ page }) => {
  test.setTimeout(60_000);
  await mockStudio(page);
  const clip = readFileSync(path.resolve(__dirname, "../fixtures/lines-4.mp3"));
  await page.route("**/api/tts", (route) => route.fulfill({ status: 200, contentType: "audio/mpeg", body: clip }));
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);

  const shots = process.env.LINE_FOLLOW_SHOTS;
  const shoot = async (name: string) => {
    if (shots) await page.locator("#score-paragraph-1").screenshot({ path: path.join(shots, `${name}.png`) });
  };
  const second = page.locator("#score-paragraph-1");
  const current = page.locator('.score-line[aria-current="true"]');
  await shoot("0-before");

  await page.getByRole("button", { name: /Read this paragraph/i }).nth(1).click();
  await expect(current).toHaveCount(1);
  await expect(current).toContainText("Most of us can write the words.");
  await shoot("1-first-line");
  // The block keeps its highlight on every line; the cue is on one of them.
  await expect(second.locator(".score-line--block-active")).toHaveCount(4);
  await expect(second.locator(".score-line--current")).toHaveCount(1);
  await expect(page.locator("#score-paragraph-0 .score-line--block-active")).toHaveCount(0);

  const rule = (locator: import("@playwright/test").Locator) =>
    locator.evaluate((element) => getComputedStyle(element, "::before").width);
  expect(await rule(current)).toBe("3px");
  expect(await rule(second.locator(".score-line:not(.score-line--current)").first())).toBe("1px");

  await expect(current).toContainText("The hard part is the delivery.", { timeout: 10_000 });
  await shoot("2-second-line");
  await expect(current).toContainText("erase your accent", { timeout: 10_000 });
  await shoot("3-third-line");
  await expect(current).toContainText("we're here to shape the line.", { timeout: 10_000 });
  await shoot("4-last-line");
  await expect(current).toHaveCount(1);

  // The clip ends: no cue and no block highlight remain.
  await expect(page.locator(".score-line--current")).toHaveCount(0, { timeout: 10_000 });
  await expect(page.locator(".score-line--block-active")).toHaveCount(0);
});

test("the current-line cue holds on pause and does not animate under reduced motion", async ({ page }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockStudio(page);
  const clip = readFileSync(path.resolve(__dirname, "../fixtures/lines-4.mp3"));
  await page.route("**/api/tts", (route) => route.fulfill({ status: 200, contentType: "audio/mpeg", body: clip }));
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);

  const paragraph = page.getByRole("button", { name: /Read this paragraph/i }).nth(1);
  await paragraph.click();
  const current = page.locator('.score-line[aria-current="true"]');
  await expect(current).toContainText("The hard part is the delivery.", { timeout: 10_000 });
  // The global reduced-motion rule in globals.css sets every transition to 0.001 ms.
  const duration = await current.evaluate((element) => getComputedStyle(element).transitionDuration);
  expect(parseFloat(duration)).toBeLessThan(0.001);

  await page.getByRole("button", { name: /^Pause: Paragraph 2/ }).click();
  await page.waitForTimeout(1500);
  await expect(current).toContainText("The hard part is the delivery.");
  await expect(current).toHaveCount(1);
});

test("annotation failures show their own reason instead of one fallback", async ({ page }) => {
  let mode: "budget" | "missing-key" | "network" = "budget";
  await page.route("**/api/annotate", (route) => {
    if (mode === "network") return route.abort("failed");
    if (mode === "budget") {
      return route.fulfill({
        status: 429,
        contentType: "application/json",
        body: JSON.stringify({
          error: "The shared daily demo budget is used up. Please come back tomorrow.",
          reason: "budget",
        }),
      });
    }
    return route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ error: "DEEPSEEK_API_KEY is not configured" }),
    });
  });
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);

  const alert = page.getByRole("alert").first();
  const tryAgain = page.getByRole("button", { name: "Try again", exact: true });

  await page.getByRole("button", { name: /Score this script/i }).first().click();
  await expect(alert).toContainText("The shared daily demo budget is used up. Please come back tomorrow.");

  mode = "missing-key";
  await tryAgain.click();
  await expect(alert).toContainText("Scoring isn't configured on this server right now. Please try again later.");
  await expect(alert).not.toContainText("daily demo budget");

  mode = "network";
  await tryAgain.click();
  await expect(alert).toContainText("The connection dropped while scoring. Check your network and try again.");
  // The browser's raw failure text must never reach the alert.
  await expect(page.getByText(/Failed to fetch/i)).toHaveCount(0);
});

test("a TTS daily-budget 429 says come back tomorrow, separate from the rate limit", async ({ page }) => {
  await mockStudio(page, PASSAGE_SCORE);
  let reason: "budget" | "rate" = "budget";
  await page.route("**/api/tts", (route) =>
    route.fulfill({
      status: 429,
      contentType: "application/json",
      body: JSON.stringify({ error: "Voice preview limit reached.", reason }),
    }),
  );
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);

  await page.getByRole("button", { name: /Read the full script/i }).click();
  await expect(
    page.getByText("The shared daily voice budget is used up. Please come back tomorrow."),
  ).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveCount(0);

  reason = "rate";
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(page.getByText("Too many voice previews. Try again in about a minute.")).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveCount(0);
  await expect(page.getByText(/come back tomorrow/i)).toHaveCount(0);
});

test("a network failure during playback is friendly and clears the progress bar", async ({ page }) => {
  await mockStudio(page, PASSAGE_SCORE);
  await page.route("**/api/tts", (route) => route.abort("failed"));
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);

  await page.getByRole("button", { name: /Read the full script/i }).click();
  await expect(
    page.getByText("The connection dropped while loading audio. Check your network and try again."),
  ).toBeVisible();
  await expect(page.getByText(/Failed to fetch/i)).toHaveCount(0);
  await expect(page.getByRole("progressbar")).toHaveCount(0);
});

test("a read where every clip was withheld says nothing played, not Finished", async ({ page }) => {
  await mockStudio(page);
  await page.route("**/api/tts", (route) => route.fulfill(WITHHELD));
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);

  await page.getByRole("button", { name: /Read the full script/i }).click();
  await expect(
    page.getByText(
      "Nothing played: the reference voice couldn't confirm any of these lines. Try again, or play one line at a time.",
    ),
  ).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/^Finished\./)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Try again", exact: true })).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveCount(0);
});

test("the editor explains a short or Chinese-only script cannot be scored", async ({ page }) => {
  await page.goto("/studio");
  const scoreButton = page.getByRole("button", { name: /Score this script/i }).first();

  await page.fill("#script", "Hello world");
  await expect(page.getByText("Add at least a few words before scoring.")).toBeVisible();
  await expect(scoreButton).toBeDisabled();

  await page.fill("#script", "今天天气很好，我们一起出去散步。");
  await expect(page.getByText(/The studio scores English scripts/i)).toBeVisible();
  await expect(scoreButton).toBeDisabled();
});

test("waiting for the first clip shows a preparing note", async ({ page }) => {
  await mockStudio(page);
  await page.route("**/api/tts", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 5_000));
    return route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(0.5) });
  });
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);

  await page.getByRole("button", { name: /Read the full script/i }).click();
  const note = page.locator(".score-checking");
  await expect(note).toHaveText("Preparing the first clip…", { timeout: 4_000 });
  await expect(note).toHaveCount(0, { timeout: 10_000 });
});

test("Score again stays disabled until the script changes", async ({ page }) => {
  await mockStudio(page);
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);

  const again = page.getByRole("button", { name: "Score again", exact: true }).first();
  await expect(again).toBeDisabled();
  await expect(again).toHaveAttribute("title", COPY.en.studio.scoreAgainHint);

  await page.fill("#script", `${DEMO_SCRIPT} One more sentence.`);
  await expect(page.getByText("The script or settings changed after this score was made.")).toBeVisible();
  await expect(again).toBeEnabled();
});

test("mobile export menu items have 44 px touch targets", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockStudio(page);
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);

  await page.locator('summary[aria-label="Export"]').click();
  for (const name of ["Print / PDF sheet", "Copy original script", "Copy marked score", "Download JSON"]) {
    const item = page.getByRole("button", { name, exact: true });
    await expect(item).toBeVisible();
    const box = await item.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
});

/**
 * The menu panels used to anchor to the trigger's right edge, so a trigger
 * near the left edge pushed the panel off-screen. These widths cover the
 * breakpoint on both sides, the common phone sizes, and desktop.
 */
const STUDIO_MENU_WIDTHS = [320, 360, 375, 390, 430, 600, 640, 700, 768, 1440] as const;

type MenuRect = { left: number; right: number; top: number; bottom: number };

/** Wait until the page has stopped scrolling (the studio smooth-scrolls to its score). */
async function waitForScrollToSettle(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        let last = Number.NaN;
        let stable = 0;
        const tick = () => {
          if (window.scrollY === last) {
            stable += 1;
            if (stable >= 4) {
              resolve();
              return;
            }
          } else {
            last = window.scrollY;
            stable = 0;
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
}

async function expectMenuInsideViewport(panel: Locator, width: number): Promise<MenuRect> {
  await expect(panel).toBeVisible();
  const rect = await panel.evaluate((node) => {
    const box = node.getBoundingClientRect();
    return { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
  });
  expect(rect.left).toBeGreaterThanOrEqual(0);
  expect(rect.right).toBeLessThanOrEqual(width + 1);

  const items = await panel.getByRole("button").evaluateAll((nodes) =>
    nodes.map((node) => {
      const box = node.getBoundingClientRect();
      return { left: box.left, right: box.right };
    }),
  );
  expect(items.length).toBeGreaterThan(0);
  for (const item of items) {
    expect(item.left).toBeGreaterThanOrEqual(0);
    expect(item.right).toBeLessThanOrEqual(width + 1);
  }
  return rect;
}

for (const lang of ["en", "zh"] as const) {
  test(`studio menus stay inside the viewport at every width (${lang})`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.addInitScript(() => {
      (window as unknown as { __printed?: boolean }).__printed = false;
      window.print = () => {
        (window as unknown as { __printed?: boolean }).__printed = true;
      };
    });
    await mockStudio(page);
    await page.goto("/studio");
    await page.fill("#script", DEMO_SCRIPT);
    await page.getByRole("button", { name: /Score this script/i }).click();
    await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);

    if (lang === "zh") {
      await page.getByRole("button", { name: /Switch to Chinese/ }).click();
      await expect(page.locator("h1")).toContainText("把稿子标成");
    }
    const copy = COPY[lang].studio;
    const exportSummary = page.locator(`summary[aria-label="${copy.export}"]`);
    const exportPanel = page.locator(`summary[aria-label="${copy.export}"] + div`);
    const voiceSummary = page.locator(`summary[aria-label^="${copy.voiceModel}:"]`);
    const voicePanel = page.getByRole("group", { name: copy.voiceModel });

    for (const width of STUDIO_MENU_WIDTHS) {
      await test.step(`${width}px`, async () => {
        await page.setViewportSize({ width, height: 844 });

        // Export: the trigger sits near the left edge on narrow screens.
        await exportSummary.click();
        const exportRect = await expectMenuInsideViewport(exportPanel, width);
        console.log(`[${lang} ${width}px] export panel ${JSON.stringify(exportRect)}`);
        await page.evaluate(() => {
          (window as unknown as { __printed?: boolean }).__printed = false;
        });
        await exportPanel.getByRole("button").first().click(); // Print / PDF sheet
        expect(await page.evaluate(() => (window as unknown as { __printed?: boolean }).__printed)).toBe(true);
        await page.keyboard.press("Escape");
        await expect(exportPanel).toBeHidden();
        await expect(exportSummary).toBeFocused();

        // Reference voice: the same panel pattern in the playback toolbar.
        await voiceSummary.click();
        const voiceRect = await expectMenuInsideViewport(voicePanel, width);
        console.log(`[${lang} ${width}px] voice panel ${JSON.stringify(voiceRect)}`);
        await voicePanel.getByRole("button", { name: copy.voices.Dean, exact: true }).click();
        await expect(voiceSummary).toHaveAttribute("aria-label", `${copy.voiceModel}: ${copy.voices.Dean}`);
        await expect(voicePanel).toBeHidden();
      });
    }
  });
}

test("an open studio menu follows its trigger when the page scrolls", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    (window as unknown as { __printed?: boolean }).__printed = false;
    window.print = () => {
      (window as unknown as { __printed?: boolean }).__printed = true;
    };
  });
  await mockStudio(page);
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);

  await page.locator('summary[aria-label="Export"]').click();
  const panel = page.locator('summary[aria-label="Export"] + div');
  await expect(panel).toBeVisible();
  await waitForScrollToSettle(page);

  const measure = () =>
    page.evaluate(() => {
      const summary = document.querySelector('summary[aria-label="Export"]');
      const panel = document.querySelector('summary[aria-label="Export"] + div');
      if (!summary || !panel) throw new Error("export menu is not open");
      const summaryRect = summary.getBoundingClientRect();
      const panelRect = panel.getBoundingClientRect();
      return {
        summaryBottom: summaryRect.bottom,
        panelTop: panelRect.top,
        panelLeft: panelRect.left,
        panelRight: panelRect.right,
      };
    });

  const before = await measure();
  expect(before.panelTop - before.summaryBottom).toBeGreaterThanOrEqual(7);
  expect(before.panelTop - before.summaryBottom).toBeLessThanOrEqual(9);

  await page.evaluate(() => window.scrollBy(0, 200));
  await waitForScrollToSettle(page);
  const after = await measure();
  // The absolute panel moves with the details instead of staying put.
  expect(before.summaryBottom - after.summaryBottom).toBeGreaterThan(150);
  expect(after.panelTop - after.summaryBottom).toBeGreaterThanOrEqual(7);
  expect(after.panelTop - after.summaryBottom).toBeLessThanOrEqual(9);
  expect(after.panelLeft).toBeGreaterThanOrEqual(0);
  expect(after.panelRight).toBeLessThanOrEqual(391);

  // A resize re-places the open panel instead of leaving it off-screen.
  await page.setViewportSize({ width: 320, height: 844 });
  await waitForScrollToSettle(page);
  const resized = await measure();
  expect(resized.panelLeft).toBeGreaterThanOrEqual(0);
  expect(resized.panelRight).toBeLessThanOrEqual(321);

  await page.evaluate(() => {
    (window as unknown as { __printed?: boolean }).__printed = false;
  });
  await panel.getByRole("button").first().click();
  expect(await page.evaluate(() => (window as unknown as { __printed?: boolean }).__printed)).toBe(true);
});
