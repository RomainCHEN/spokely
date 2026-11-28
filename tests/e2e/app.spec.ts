import { test, expect } from "@playwright/test";
import { DEMO_SCORE, DEMO_SCRIPT } from "../../src/lib/demo";

const ndjson = [
  { type: "start", chunks: DEMO_SCORE.paragraphs.length, words: DEMO_SCORE.stats.words, paragraphs: DEMO_SCORE.paragraphs.length, preset: "natural", accent: "us" },
  ...DEMO_SCORE.paragraphs.map((paragraph, index) => ({
    type: "paragraph",
    index,
    text: paragraph.text,
    groups: paragraph.groups,
    source: "ai",
    total: DEMO_SCORE.paragraphs.length,
  })),
  { type: "done", stats: DEMO_SCORE.stats, fallbacks: 0, elapsedMs: 10 },
]
  .map((event) => JSON.stringify(event))
  .join("\n") + "\n";

async function mockStudio(page: import("@playwright/test").Page) {
  await page.route("**/api/annotate", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/x-ndjson",
      body: ndjson,
    }),
  );
}

test("landing, language toggle, and research page", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("Give your");
  await page.getByRole("button", { name: /切换到中文/ }).click();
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
  await expect(page.locator("h1")).toContainText("稿子是你的");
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

  await page.getByRole("button", { name: /^Chunks?$/i }).click();
  await expect(page.locator(".score-token--joined")).toHaveCount(0);

  await page.getByRole("button", { name: /Rehearse/i }).click();
  await expect(page.getByText("Rehearsal", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText("Rehearsal", { exact: true })).toBeHidden();

  await page.getByRole("button", { name: /切换到中文/ }).click();
  await expect(page.locator("h1")).toContainText("稿子进来");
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
  await page.getByText("Export").click();
  await expect(page.getByRole("button", { name: /Download JSON/i })).toBeDisabled();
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
