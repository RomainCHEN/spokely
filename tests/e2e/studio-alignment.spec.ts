import { test, expect, type Page } from "@playwright/test";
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

async function scoreDemo(page: Page, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.route("**/api/annotate", (route) =>
    route.fulfill({ status: 200, contentType: "application/x-ndjson", body: annotationStream(DEMO_SCORE) }),
  );
  await page.goto("/studio");
  await page.fill("#script", DEMO_SCRIPT);
  await page.getByRole("button", { name: /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll(".score-line").length > 3);
  await page.evaluate(() => document.fonts.ready);
}

async function openLayers(page: Page) {
  await page.getByRole("button", { name: "Layers", exact: true }).click();
  const panel = page.locator("#layer-panel");
  await expect(panel).toBeVisible();
  // Wait for the reveal to finish before measuring.
  await page.waitForFunction(() => {
    const element = document.getElementById("layer-panel")!;
    return element.getAnimations().length === 0 && element.clientHeight === element.scrollHeight && getComputedStyle(element).opacity === "1";
  });
  return panel;
}

for (const width of [1440, 768, 390]) {
  test(`layer panel lines up with the score toolbar at ${width} px`, async ({ page }) => {
    await scoreDemo(page, width);
    const panel = await openLayers(page);
    const switches = page.getByRole("group", { name: "Score layers" }).getByRole("button");
    await expect(switches).toHaveCount(6);
    const first = (await switches.first().boundingBox())!;
    const viewSwitch = (await page.locator(".view-switch").boundingBox())!;
    expect(Math.abs(first.x - viewSwitch.x)).toBeLessThanOrEqual(1);

    // 12 px above the first row and below the last row. One snapshot, so a
    // scroll in between cannot shift one box against another.
    const { box, boxes } = await panel.evaluate((element) => {
      const rect = (item: Element) => {
        const { x, y, width, height } = item.getBoundingClientRect();
        return { x, y, width, height };
      };
      return { box: rect(element), boxes: [...element.querySelectorAll("button")].map(rect) };
    });
    const top = Math.min(...boxes.map((item) => item.y)) - box.y;
    const bottom = box.y + box.height - Math.max(...boxes.map((item) => item.y + item.height)) - 1; // 1 px bottom border
    expect(Math.abs(top - bottom)).toBeLessThanOrEqual(0.5);
    expect(top).toBeCloseTo(12, 0);

    // Every switch is 36 px tall, and a wrapped row starts on the same left edge.
    for (const item of boxes) expect(item.height).toBeCloseTo(36, 0);
    const rows = [...new Set(boxes.map((item) => Math.round(item.y)))];
    for (const row of rows) {
      const left = Math.min(...boxes.filter((item) => Math.round(item.y) === row).map((item) => item.x));
      expect(Math.abs(left - first.x)).toBeLessThanOrEqual(1);
    }
  });

  test(`every button in the score toolbar is the same height at ${width} px`, async ({ page }) => {
    await scoreDemo(page, width);
    const heights = await page.locator(".score-toolbar").evaluate((toolbar) =>
      [...toolbar.querySelectorAll<HTMLElement>("button, summary")]
        .filter((element) => element.getClientRects().length > 0 && !element.closest(".view-switch"))
        .concat([toolbar.querySelector<HTMLElement>(".view-switch")!])
        .map((element) => element.getBoundingClientRect().height),
    );
    expect(heights.length).toBeGreaterThanOrEqual(3);
    for (const height of heights) expect(height).toBeCloseTo(heights[0], 0);

    const header = await page.locator(".score-actions").evaluate((row) =>
      [...row.querySelectorAll<HTMLElement>(":scope > button, :scope > details > summary")]
        .filter((element) => element.getClientRects().length > 0)
        .map((element) => element.getBoundingClientRect().height),
    );
    expect(header.length).toBe(4);
    for (const height of header) expect(height).toBeCloseTo(44, 0);
  });
}

test("a layer switch keeps its width when it is turned off and on", async ({ page }) => {
  await scoreDemo(page, 1440);
  await openLayers(page);
  const pause = page.getByRole("group", { name: "Score layers" }).getByRole("button", { name: /^Pause$/i });
  const on = (await pause.boundingBox())!;
  await pause.click();
  await expect(pause).toHaveAttribute("aria-pressed", "false");
  const off = (await pause.boundingBox())!;
  expect(off.width).toBeCloseTo(on.width, 1);
  expect(off.x).toBeCloseTo(on.x, 1);
});

test("every glyph sits in a slot of the same width", async ({ page }) => {
  await scoreDemo(page, 1440);
  await openLayers(page);
  const offsets = await page.getByRole("group", { name: "Score layers" }).evaluate((group) =>
    [...group.querySelectorAll("button")].map((button) => {
      const slot = button.querySelector("span")!.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(button.lastChild!);
      return { slot: slot.width, text: range.getBoundingClientRect().left - button.getBoundingClientRect().left };
    }),
  );
  for (const item of offsets) {
    expect(item.slot).toBeCloseTo(offsets[0].slot, 1);
    expect(item.text).toBeCloseTo(offsets[0].text, 1);
  }
});

test("the layer panel folds with a 180 ms height and opacity animation", async ({ page }) => {
  await scoreDemo(page, 1440);
  await page.getByRole("button", { name: "Layers", exact: true }).click();
  const timing = await page.locator("#layer-panel").evaluate((panel) => {
    const [animation] = panel.getAnimations();
    const effect = animation.effect as KeyframeEffect;
    return {
      duration: effect.getTiming().duration,
      easing: effect.getTiming().easing,
      properties: Object.keys(effect.getKeyframes()[0]).filter((key) => key === "height" || key === "opacity").sort(),
    };
  });
  expect(timing).toEqual({ duration: 180, easing: "ease-out", properties: ["height", "opacity"] });

  await page.getByRole("button", { name: "Layers", exact: true }).click();
  await expect(page.locator("#layer-panel")).toHaveAttribute("hidden", "");
});

test("with reduced motion the layer panel folds without an animation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await scoreDemo(page, 1440);
  await page.getByRole("button", { name: "Layers", exact: true }).click();
  await expect(page.locator("#layer-panel")).toBeVisible();
  expect(await page.locator("#layer-panel").evaluate((panel) => panel.getAnimations().length)).toBe(0);
  await page.getByRole("button", { name: "Layers", exact: true }).click();
  await expect(page.locator("#layer-panel")).toHaveAttribute("hidden", "");
});

test("keyboard focus draws the same 2 px accent outline at a 2 px offset", async ({ page }) => {
  await scoreDemo(page, 1440);
  await openLayers(page);
  const targets = [
    page.getByRole("button", { name: "Layers", exact: true }),
    page.getByRole("group", { name: "Score layers" }).getByRole("button").first(),
    page.locator(".view-switch button").first(),
    page.locator(".score-play").first(),
    page.locator("#script"),
  ];
  const styles = [];
  for (const target of targets) {
    // A key press first makes the following focus() a keyboard focus.
    await page.keyboard.press("Shift");
    await target.focus();
    await expect(target).toBeFocused();
    expect(await target.evaluate((element) => element.matches(":focus-visible"))).toBe(true);
    // Wait for the outline-colour transition to end.
    await target.evaluate((element) =>
      Promise.all(element.getAnimations().map((animation) => animation.finished)),
    );
    styles.push(
      await target.evaluate((element) => {
        const style = getComputedStyle(element);
        return [style.outlineStyle, style.outlineWidth, style.outlineOffset, style.outlineColor].join(" ");
      }),
    );
  }
  expect(styles[0]).toBe("solid 2px 2px rgb(216, 70, 42)");
  for (const style of styles) expect(style).toBe(styles[0]);
});

for (const width of [1440, 768, 390]) {
  test(`room cards in one row start their titles at the same height at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/studio");
    const titles = await page.getByRole("radiogroup").evaluate((group) =>
      [...group.querySelectorAll('[role="radio"]')].map((card) => {
        const box = card.getBoundingClientRect();
        const title = card.querySelector("span > span")!.getBoundingClientRect();
        return { row: Math.round(box.top), offset: title.top - box.top };
      }),
    );
    expect(titles).toHaveLength(4);
    for (const item of titles) expect(item.offset).toBeCloseTo(titles[0].offset, 0);
    expect(titles[0].row).toBe(titles[1].row);
    expect(titles[2].row).toBe(titles[3].row);
  });

  test(`each line's play button is centred on the first line of its text at ${width} px`, async ({ page }) => {
    await scoreDemo(page, width);
    const offsets = await page.locator(".score-line").evaluateAll((lines) =>
      lines.map((line) => {
        const play = line.querySelector(".score-play")!.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(line.querySelector(".score-line-text")!);
        const first = range.getClientRects()[0];
        return play.top + play.height / 2 - (first.top + first.height / 2);
      }),
    );
    expect(offsets.length).toBeGreaterThan(3);
    for (const offset of offsets) expect(Math.abs(offset)).toBeLessThanOrEqual(1);
  });
}

test("the sticky script column shows the whole of its last card at 1440x900", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/studio");
  const aside = page.locator("aside").first();
  await aside.evaluate((element) => element.scrollTo(0, element.scrollHeight));
  const { asideBottom, cardBottom } = await aside.evaluate((element) => {
    const sections = element.querySelectorAll(":scope > section");
    return {
      asideBottom: element.getBoundingClientRect().bottom,
      cardBottom: sections[sections.length - 1].getBoundingClientRect().bottom,
    };
  });
  expect(cardBottom).toBeLessThanOrEqual(asideBottom);
});

test("the score toolbar, the layer panel and the score body share one left edge", async ({ page }) => {
  await scoreDemo(page, 1440);
  await openLayers(page);
  const view = (await page.locator(".view-switch").boundingBox())!.x;
  const layer = (await page.getByRole("group", { name: "Score layers" }).getByRole("button").first().boundingBox())!.x;
  const body = (await page.locator(".print-sheet-body .score").first().boundingBox())!.x;
  expect(Math.abs(layer - view)).toBeLessThanOrEqual(1);
  expect(Math.abs(body - view)).toBeLessThanOrEqual(1);
});
