import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { DEMO_SCORE, DEMO_SCRIPT } from "../../src/lib/demo";
import type { Score } from "../../src/lib/score/types";

function annotationStream(score: Score): string {
  return (
    [
      { type: "start", chunks: score.paragraphs.length, words: score.stats.words, paragraphs: score.paragraphs.length, preset: "clear", accent: "us" },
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
    route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(3) }),
  );
}

const steps = (page: Page) => page.getByRole("list", { name: "Your progress" });
const current = (page: Page) => steps(page).locator('[aria-current="step"]');

test("the step bar follows the session: paste, mark up, listen, rehearse", async ({ page }) => {
  await mockStudio(page);
  await page.goto("/studio");

  await expect(steps(page).getByRole("listitem")).toHaveText(["1Paste", "2Mark up", "3Listen", "4Rehearse"]);
  await expect(current(page)).toHaveCount(1);
  await expect(current(page)).toContainText("Paste");

  await page.fill("#script", "Hello world");
  await expect(current(page)).toContainText("Paste");

  await page.fill("#script", DEMO_SCRIPT);
  await expect(current(page)).toContainText("Mark up");

  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await expect(current(page)).toContainText("Listen");

  await page.getByRole("button", { name: /Read the full script/i }).click();
  await expect(current(page)).toContainText("Rehearse");
});

test("the step bar does not print a step hint under the strip", async ({ page }) => {
  await mockStudio(page);
  await page.goto("/studio");

  const list = steps(page);
  await expect(list).toBeVisible();
  // The strip only reports progress; the decorative hint paragraph that used
  // to sit immediately below it must not come back.
  expect(
    await list.evaluate((element) => {
      const next = element.nextElementSibling;
      return next === null || next.tagName !== "P";
    }),
  ).toBe(true);
  await expect(page.getByText("Open the teleprompter and read it aloud yourself.")).toHaveCount(0);
});

test("the samples, the fine print and the teleprompter print no grey explanations", async ({ page }) => {
  await mockStudio(page);
  await page.goto("/studio");

  await expect(page.getByRole("button", { name: "Product launch" })).toBeVisible();
  await expect(page.getByText("Fictional examples")).toHaveCount(0);

  await page.getByText("Fine print", { exact: true }).click();
  await expect(page.getByRole("switch", { name: "Deep read" })).toBeVisible();
  await expect(page.getByText("Slower, more deliberate phrasing")).toHaveCount(0);

  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.getByRole("button", { name: "Rehearse", exact: true }).click();
  await expect(page.locator(".teleprompter")).toBeVisible();
  await expect(page.getByText("Scroll to read", { exact: false })).toHaveCount(0);
});

test("the Chinese studio prints none of the removed explanations", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("spokely.lang.v1", "zh"));
  await mockStudio(page);
  await page.goto("/studio");

  await expect(page.getByRole("list", { name: "当前进度" })).toBeVisible();
  await expect(page.getByText("虚构示例，不代表真实客户案例或研究结论。")).toHaveCount(0);
});

test("a failed reference voice leaves the step bar on Listen", async ({ page }) => {
  await mockStudio(page);
  await page.route("**/api/tts", (route) =>
    route.fulfill({
      status: 429,
      contentType: "application/json",
      headers: { "Retry-After": "60" },
      body: JSON.stringify({ error: "Too many voice previews.", reason: "rate" }),
    }),
  );
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);

  await page.getByRole("button", { name: /Read the full script/i }).click();
  await expect(page.getByRole("status").filter({ hasText: "Try again in 60 seconds." })).toBeVisible();
  await expect(current(page)).toContainText("Listen");
});

test("a reference voice that starts playing moves the step bar to Rehearse", async ({ page }) => {
  await mockStudio(page);
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await expect(current(page)).toContainText("Listen");

  await page.getByRole("button", { name: /Read the full script/i }).click();
  await expect(page.getByRole("button", { name: /^Pause/i }).first()).toBeVisible();
  await expect(current(page)).toContainText("Rehearse");
});

test("opening the teleprompter lights the rehearse step", async ({ page }) => {
  await mockStudio(page);
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await expect(current(page)).toContainText("Listen");

  await page.getByRole("button", { name: /Rehearse/i }).click();
  await expect(page.locator(".teleprompter")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(current(page)).toContainText("Rehearse");
});

test("the step bar stays one row without horizontal scroll at 390 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/studio");
  const items = steps(page).getByRole("listitem");
  const boxes = await items.evaluateAll((nodes) =>
    nodes.map((node) => {
      const box = node.getBoundingClientRect();
      return { top: Math.round(box.top), right: box.right, left: box.left };
    }),
  );
  expect(new Set(boxes.map((box) => box.top)).size).toBe(1);
  expect(Math.max(...boxes.map((box) => box.right))).toBeLessThanOrEqual(390);
  expect(Math.min(...boxes.map((box) => box.left))).toBeGreaterThanOrEqual(0);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

async function scoreDemo(page: Page) {
  await mockStudio(page);
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
}

test("accent and the layer switches start folded and work once opened", async ({ page }) => {
  await scoreDemo(page);
  const layers = page.getByRole("group", { name: "Score layers" });
  await expect(page.getByRole("switch", { name: /Deep read/i })).toBeHidden();
  await expect(layers).toHaveCount(0);

  await page.getByText("Fine print", { exact: true }).click();
  const deep = page.getByRole("switch", { name: /Deep read/i });
  await deep.click();
  await expect(deep).toBeChecked();

  const toggle = page.getByRole("button", { name: "Layers", exact: true });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  const pauses = layers.getByRole("button", { name: /^Pause$/i });
  await expect(pauses).toHaveAttribute("aria-pressed", "true");
  await pauses.click();
  await expect(pauses).toHaveAttribute("aria-pressed", "false");
});

test("the layer panel opens from the keyboard and focus stays on its button", async ({ page }) => {
  await scoreDemo(page);
  const toggle = page.getByRole("button", { name: "Layers", exact: true });
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(toggle).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("group", { name: "Score layers" }).getByRole("button").first()).toBeFocused();
});

test("the export menu sits in the score toolbar and still opens", async ({ page }) => {
  await scoreDemo(page);
  await page.locator('summary[aria-label="Export"]').click();
  await expect(page.getByRole("button", { name: "Download JSON", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Download JSON", exact: true })).toBeHidden();
});

test("the first screen has no evidence grades, and the basis note explains them in words", async ({ page }) => {
  await page.goto("/studio");
  await expect(page.getByText(/Evidence\s+[BCD]\b/)).toHaveCount(0);
  await expect(page.getByText(/controlled studies/i)).toBeHidden();
  await page.getByText("What each reading is based on", { exact: true }).click();
  await expect(page.getByText(/Backed by controlled studies/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Read the research" })).toHaveAttribute("href", "/research");
});

test("the key is folded, lists only the marks on the page, and follows the layers", async ({ page }) => {
  await scoreDemo(page);
  const open = page.getByRole("button", { name: "What do these marks mean?" });
  await expect(open).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("#legend-panel")).toHaveAttribute("hidden", "");
  await expect(page.locator("#legend-panel")).toBeHidden();

  await open.click();
  const panel = page.locator("#legend-panel");
  await expect(panel).not.toHaveAttribute("hidden");
  await expect(open).toHaveAttribute("aria-expanded", "true");
  await expect(panel.getByText("Focus", { exact: true })).toBeVisible();
  await expect(panel.getByText("Tone", { exact: true })).toBeVisible();
  // The default Clear reading draws weak forms but no joins and no skipped lines.
  await expect(panel.getByText("Weak form", { exact: true })).toBeVisible();
  await expect(panel.getByText("Chunk", { exact: true })).toHaveCount(0);
  await expect(panel.getByText("Skipped", { exact: true })).toHaveCount(0);

  const layers = page.getByRole("group", { name: "Score layers" });
  await page.getByRole("button", { name: "Layers", exact: true }).click();
  await layers.getByRole("button", { name: /^Chunks$/i }).click();
  await expect(panel.getByText("Chunk", { exact: true })).toBeVisible();
  await layers.getByRole("button", { name: /^Weak form$/i }).click();
  await expect(panel.getByText("Weak form", { exact: true })).toHaveCount(0);
});

test("a folded panel stays in the DOM with `hidden`, so aria-controls always has a target", async ({ page }) => {
  await scoreDemo(page);
  for (const name of ["Layers", "What do these marks mean?"]) {
    const button = page.getByRole("button", { name, exact: true });
    const id = await button.getAttribute("aria-controls");
    expect(id, `${name} names the panel it controls`).toBeTruthy();
    const panel = page.locator(`#${id}`);

    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(panel).toHaveCount(1);
    await expect(panel).toHaveAttribute("hidden", "");

    await button.click();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await expect(panel).toHaveCount(1);
    await expect(panel).not.toHaveAttribute("hidden");
    await expect(panel).toBeVisible();

    await button.click();
    await expect(panel).toHaveAttribute("hidden", "");
  }
  // The layer toggles use aria-pressed, not aria-controls.
  await page.getByRole("button", { name: "Layers", exact: true }).click();
  const toggles = page.getByRole("group", { name: "Score layers" }).getByRole("button");
  for (const toggle of await toggles.all()) {
    await expect(toggle).toHaveAttribute("aria-pressed", /true|false/);
    await expect(toggle).not.toHaveAttribute("aria-controls");
  }
});

test("the main action of each step is at least 44 px tall at 390 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await scoreDemo(page);
  const heights = async (name: RegExp) => {
    const box = await page.getByRole("button", { name }).first().boundingBox();
    expect(box).not.toBeNull();
    return box!.height;
  };
  expect(await heights(/Read the full script|Read all/i)).toBeGreaterThanOrEqual(44);
  expect(await heights(/Rehearse/i)).toBeGreaterThanOrEqual(44);
  expect(await heights(/^Score again$/i)).toBeGreaterThanOrEqual(44);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("the Mark up button is on the first screen at 390 px once there is a script", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  const action = page.getByRole("button", { name: /Score this script/i });
  await expect(action).toBeEnabled();
  const box = await action.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  expect(box!.y + box!.height).toBeLessThanOrEqual(844);
});

test("the empty page explains the marks of its example score", async ({ page }) => {
  await page.goto("/studio");
  await expect(page.getByText("Example score", { exact: true })).toBeVisible();
  const open = page.getByRole("button", { name: "What do these marks mean?" });
  await expect(open).toHaveAttribute("aria-expanded", "false");
  // The panel is always in the DOM so aria-controls has a target; folded, it carries `hidden`.
  await expect(page.locator("#legend-panel")).toHaveAttribute("hidden", "");
  await expect(page.locator("#legend-panel")).toBeHidden();

  await open.click();
  const panel = page.locator("#legend-panel");
  await expect(panel).not.toHaveAttribute("hidden");
  await expect(open).toHaveAttribute("aria-expanded", "true");
  await expect(panel.getByText("Focus", { exact: true })).toBeVisible();
  await expect(panel.getByText("Tone", { exact: true })).toBeVisible();
  await expect(panel.getByText("Linking", { exact: true })).toBeVisible();
  await expect(panel.getByText("Skipped", { exact: true })).toHaveCount(0);

  // A script long enough to mark up replaces the example, and with it the key.
  await page.fill("#script", "Hello there my good friend");
  await expect(open).toHaveCount(0);
});

test("the voice menu sits beside the speed button, shows the current voice, and closes on Escape", async ({ page }) => {
  await scoreDemo(page);
  const menu = page.locator('summary[aria-label^="Reference voice"]');
  await expect(menu).toHaveAttribute("aria-label", "Reference voice: Female · Mia");
  await expect(menu).toContainText("Mia");
  // The voice only matters once there is a score to read, so it lives with the playback controls.
  await expect(page.getByRole("button", { name: "Male · Dean" })).toBeHidden();

  await menu.click();
  for (const name of ["Female · Mia", "Female · Chloe", "Male · Milo", "Male · Dean"]) {
    await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
  }
  await expect(page.getByRole("button", { name: "Female · Mia", exact: true })).toHaveAttribute("aria-pressed", "true");

  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Male · Dean" })).toBeHidden();
  await expect(menu).toBeFocused();

  await menu.click();
  await page.getByRole("button", { name: "Male · Milo", exact: true }).click();
  await expect(menu).toHaveAttribute("aria-label", "Reference voice: Male · Milo");
  await expect(menu).toContainText("Milo");
  await expect(menu).toBeFocused();
});

test("the voice menu is absent before there is a score and the toolbar does not scroll sideways at 390 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/studio");
  await expect(page.locator('summary[aria-label^="Reference voice"]')).toHaveCount(0);
  await scoreDemo(page);
  const menu = page.locator('summary[aria-label^="Reference voice"]');
  await expect(menu).toBeVisible();
  const box = await menu.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  await menu.click();
  const items = await page.getByRole("group", { name: "Reference voice" }).getByRole("button").evaluateAll((nodes) =>
    nodes.map((node) => {
      const rect = node.getBoundingClientRect();
      return { left: rect.left, right: rect.right, height: rect.height };
    }),
  );
  expect(items).toHaveLength(4);
  for (const item of items) {
    expect(item.left).toBeGreaterThanOrEqual(0);
    expect(item.right).toBeLessThanOrEqual(390);
    expect(item.height).toBeGreaterThanOrEqual(44);
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const viewport of [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
]) {
  test(`axe: every folded panel is clean once opened at ${viewport.name}`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize(viewport);
    await scoreDemo(page);
    await page.getByText("What each reading is based on", { exact: true }).click();
    await page.getByText("Fine print", { exact: true }).click();
    await page.getByRole("button", { name: "Layers", exact: true }).click();
    await page.getByRole("button", { name: "What do these marks mean?" }).click();
    await page.locator('summary[aria-label="Export"]').click();
    await page.locator('summary[aria-label^="Reference voice"]').click();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() =>
      document.getAnimations().every((animation) => {
        const endTime = animation.effect?.getComputedTiming().endTime;
        return animation.playState !== "running" || endTime === Infinity;
      }),
    );
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(
      results.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(" | ")}`),
    ).toEqual([]);
  });
}

test("a script too short to score keeps the example score beside it", async ({ page }) => {
  await page.goto("/studio");
  const badge = page.getByText("Example score", { exact: true });
  await expect(badge).toBeVisible();

  await page.fill("#script", "Hello world");
  await expect(page.getByText("Add at least a few words before scoring.")).toBeVisible();
  await expect(badge).toBeVisible();
  await expect(page.getByRole("button", { name: "Use this script" })).toBeVisible();
});

test("a Chinese script keeps the example score beside it", async ({ page }) => {
  await page.goto("/studio");
  await page.fill("#script", "今天天气很好，我们一起出去散步。");
  await expect(page.getByText(/The studio scores English scripts/i)).toBeVisible();
  await expect(page.getByText("Example score", { exact: true })).toBeVisible();
});

test("the example score goes once marking starts", async ({ page }) => {
  await mockStudio(page);
  await page.goto("/studio");
  await page.fill("#script", "Hello world");
  await expect(page.getByText("Example score", { exact: true })).toBeVisible();

  await page.fill("#script", DEMO_SCRIPT);
  await expect(page.getByText("Example score", { exact: true })).toHaveCount(0);

  await page.fill("#script", "Hello world");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await expect(page.getByText("Example score", { exact: true })).toHaveCount(0);
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await expect(page.getByText("Example score", { exact: true })).toHaveCount(0);
});
