// One-time live capture against the running app: real DeepSeek annotation and real
// MiMo reference audio. Saves the exact responses so the film can be recorded later
// by replaying them through the real UI (no further provider calls).
//
// Usage: bin/locked.sh node promo-src/xhs/capture-live.mjs
import { mkdirSync, writeFileSync, appendFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const out = join(root, ".tmp/xhs/capture");
mkdirSync(out, { recursive: true });
const BASE = "http://localhost:3000";

export const SCRIPT_PARAS = [
  "Thanks for having me. I've spent three years building payment tools for small shops.",
  "What I enjoy most is turning a messy problem into something simple. That's why this role excites me.",
];

const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  locale: "zh-CN",
});
await context.addInitScript(() => {
  localStorage.setItem("spokely.lang.v1", "zh");
  localStorage.setItem("spokely.onboarded.v1", "1");
  window.__blobs = [];
  const create = URL.createObjectURL.bind(URL);
  URL.createObjectURL = (obj) => {
    const url = create(obj);
    if (obj instanceof Blob && obj.type.startsWith("audio/")) window.__blobs.push({ url, blob: obj });
    return url;
  };
  window.__plays = [];
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...args) {
    window.__plays.push({ src: this.src, at: performance.now() });
    return play.apply(this, args);
  };
});
const page = await context.newPage();
const counts = { annotate: 0, tts: 0 };

await page.route("**/api/annotate", async (route) => {
  counts.annotate += 1;
  const response = await route.fetch();
  const body = await response.text();
  writeFileSync(join(out, `annotate-${counts.annotate}.ndjson`), body);
  writeFileSync(join(out, `annotate-${counts.annotate}.request.json`), route.request().postData() ?? "");
  await route.fulfill({ response, body });
});
await page.route("**/api/tts", async (route) => {
  counts.tts += 1;
  const n = counts.tts;
  const response = await route.fetch();
  const body = await response.body();
  writeFileSync(join(out, `tts-${n}.request.json`), route.request().postData() ?? "");
  writeFileSync(join(out, `tts-${n}.mp3`), body);
  writeFileSync(join(out, `tts-${n}.headers.json`), JSON.stringify(response.headers(), null, 2));
  appendFileSync(join(out, "live.log"), `tts ${n} status=${response.status()} bytes=${body.length}\n`);
  await route.fulfill({ response, body });
});

await page.goto(`${BASE}/studio?lang=zh`, { waitUntil: "networkidle" });
await page.screenshot({ path: join(out, "01-empty.png") });
await page.fill("#script", SCRIPT_PARAS.join("\n\n"));
await page.screenshot({ path: join(out, "02-pasted.png") });
await page.getByRole("button", { name: "开始标注" }).first().click();
await page.waitForSelector(".score-line", { timeout: 90_000 });
await page.getByRole("button", { name: "重新生成" }).first().waitFor({ timeout: 90_000 });
await page.waitForTimeout(600);
await page.screenshot({ path: join(out, "03-scored.png"), fullPage: true });

const labels = await page.$$eval("button, summary, [role=button]", (els) =>
  els.map((e) => (e.getAttribute("aria-label") || e.textContent || "").trim()).filter(Boolean),
);
writeFileSync(join(out, "buttons.json"), JSON.stringify(labels, null, 2));

// Play the first paragraph with the in-app paragraph button.
const para = page.getByRole("button", { name: /朗读本段/ }).first();
await para.scrollIntoViewIfNeeded();
await para.click();
await page.waitForFunction(() => window.__plays.length > 0, null, { timeout: 90_000 });
await page.waitForTimeout(2500);
await page.screenshot({ path: join(out, "04-playing.png") });
await page.waitForFunction(
  () => [...document.querySelectorAll("audio")].every((a) => a.paused || a.ended) || window.__plays.length > 0,
  null,
  { timeout: 30_000 },
);
await page.waitForTimeout(8000);

// Save the audio blobs the page actually played (already trimmed by the app).
const blobs = await page.evaluate(async () => {
  const list = [];
  for (const { url, blob } of window.__blobs) {
    const buffer = await blob.arrayBuffer();
    let bin = "";
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    list.push({ url, type: blob.type, b64: btoa(bin) });
  }
  return list;
});
blobs.forEach((b, i) => {
  const ext = b.type.includes("wav") ? "wav" : "mp3";
  writeFileSync(join(out, `played-${i + 1}.${ext}`), Buffer.from(b.b64, "base64"));
});
writeFileSync(join(out, "plays.json"), JSON.stringify(await page.evaluate(() => window.__plays), null, 2));
console.log(JSON.stringify({ counts, blobs: blobs.map((b) => [b.type, b.b64.length]) }));
await browser.close();
