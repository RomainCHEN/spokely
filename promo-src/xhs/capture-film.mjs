// Records the film's screen footage: the real studio UI at a phone viewport
// (390x844 @3x). The annotation and the reference clip are the real responses
// captured by capture-live.mjs, replayed so the timing is controllable and no
// further provider calls are made. Frames come from a CDP screencast. Every tap
// is scheduled on the plan's video clock (.tmp/xhs/plan.json) so it lands under the
// narration line that names it; taps, element rectangles and the audio start go to
// marks.json.
//
// Usage: bin/locked.sh node promo-src/xhs/capture-film.mjs
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const cap = join(root, ".tmp/xhs/capture");
const framesDir = join(root, ".tmp/xhs/frames");
rmSync(framesDir, { recursive: true, force: true });
mkdirSync(framesDir, { recursive: true });
const BASE = "http://localhost:3000";

const plan = JSON.parse(readFileSync(join(root, ".tmp/xhs/plan.json"), "utf8"));
const S = plan.sched;

const lines = readFileSync(join(cap, "annotate-1.ndjson"), "utf8").trim().split("\n");
const delays = [250, 1150, 2350, 2650];
if (lines.length !== delays.length) throw new Error(`expected ${delays.length} NDJSON lines, got ${lines.length}`);
const script = JSON.parse(readFileSync(join(cap, "annotate-1.request.json"), "utf8")).script;
const ttsRequest = JSON.parse(readFileSync(join(cap, "tts-1.request.json"), "utf8"));
const ttsAudio = readFileSync(join(cap, "tts-1.mp3"));
const TTS_DELAY_MS = 900;

// The scale factor is forced by flag: emulated deviceScaleFactor makes the CDP
// screencast return 1x frames, while the flag returns full 1170x2532 frames.
const browser = await chromium.launch({
  args: ["--autoplay-policy=no-user-gesture-required", "--force-device-scale-factor=3", "--window-size=390,844"],
});
const context = await browser.newContext({ viewport: null, locale: "zh-CN" });
await context.addInitScript(
  ({ lines, delays }) => {
    localStorage.setItem("spokely.lang.v1", "zh");
    localStorage.setItem("spokely.onboarded.v1", "1");
    window.__plays = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
      window.__plays.push({ src: this.src.slice(0, 20), at: performance.timeOrigin + performance.now() });
      return play.apply(this, args);
    };
    const original = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const url = typeof input === "string" ? input : input.url;
      if (url.includes("/api/annotate")) {
        const encoder = new TextEncoder();
        const stream = new ReadableStream({
          start(controller) {
            lines.forEach((line, i) =>
              setTimeout(() => {
                controller.enqueue(encoder.encode(`${line}\n`));
                if (i === lines.length - 1) controller.close();
              }, delays[i]),
            );
          },
        });
        return Promise.resolve(
          new Response(stream, { status: 200, headers: { "Content-Type": "application/x-ndjson" } }),
        );
      }
      return original(input, init);
    };
  },
  { lines, delays },
);
const page = await context.newPage();
await page.route("**/api/tts", async (route) => {
  const sent = JSON.parse(route.request().postData() ?? "{}");
  if (sent.text !== ttsRequest.text) throw new Error(`unexpected /api/tts text: ${sent.text}`);
  await new Promise((r) => setTimeout(r, TTS_DELAY_MS));
  await route.fulfill({ status: 200, contentType: "audio/mpeg", body: ttsAudio });
});

const marks = [];
const mark = (name, extra = {}) => {
  marks.push({ name, t: Date.now() / 1000, ...extra });
  console.log(`${(Date.now() / 1000).toFixed(2)} ${name}`);
};

// Video clock -> wall clock. The prompter countdown is skipped in the film, so
// everything after the cut happens `skip` seconds later in real time.
let t0 = 0;
const wallOf = (v) => t0 + (v - plan.screenStart) + (v >= plan.cut.at ? plan.cut.skip : 0);
async function sleepUntil(v) {
  const wait = (wallOf(v) - Date.now() / 1000) * 1000;
  if (wait < -150) console.warn(`late by ${(-wait).toFixed(0)} ms at v=${v}`);
  if (wait > 0) await page.waitForTimeout(wait);
}

async function tapAt(v, locator, name) {
  await locator.waitFor({ state: "visible", timeout: 20_000 });
  const box = await locator.boundingBox();
  await sleepUntil(v - 0.16);
  mark(name, { x: box.x + box.width / 2, y: box.y + box.height / 2, box, v });
  await page.waitForTimeout(160);
  await locator.click();
}

async function rects(name) {
  const data = await page.evaluate(() => {
    const box = (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height, text: (el.textContent || "").trim().slice(0, 40) };
    };
    const all = (sel) => [...document.querySelectorAll(sel)].map(box).filter((b) => b.w > 0 && b.y > -50 && b.y < 900);
    const one = (sel) => {
      const el = document.querySelector(sel);
      return el ? box(el) : null;
    };
    const byText = (sel, text) => {
      const els = [...document.querySelectorAll(sel)].filter((e) => (e.textContent || "").includes(text));
      const leaf = els.filter((e) => !els.some((o) => o !== e && e.contains(o)));
      return leaf.length ? box(leaf[0]) : null;
    };
    return {
      lines: all(".score-line"),
      nucleus: all(".score-token[data-nucleus='true']"),
      weak: all(".score-token[data-stress='0']"),
      links: all(".score-link"),
      linked: all("[data-link='true']"),
      runs: all(".score-run--linked"),
      joined: all(".score-token[data-joined='true']"),
      tones: all(".score-contour, .score-tone"),
      chips: one('[aria-label="标注图层"]'),
      note: byText("p, div, span", "AI 初稿，不是评分"),
      scrollY: window.scrollY,
    };
  });
  mark(name, { rects: data });
}

async function scrollToTop(selector, top, v, name) {
  await sleepUntil(v);
  await page.evaluate(
    ({ selector, top }) => {
      const el = document.querySelector(selector);
      if (!el) throw new Error(`no element ${selector}`);
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - top, behavior: "smooth" });
    },
    { selector, top },
  );
  mark(name, { v });
  await page.waitForTimeout(1000);
}

const client = await context.newCDPSession(page);
const index = [];
client.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
  const i = index.length;
  writeFileSync(join(framesDir, `${String(i).padStart(5, "0")}.jpg`), Buffer.from(data, "base64"));
  index.push({ i, ts: metadata.timestamp, scrollY: metadata.scrollOffsetY });
  client.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
});

await page.goto(`${BASE}/studio?lang=zh`, { waitUntil: "networkidle" });
await page.waitForTimeout(400);
await client.send("Page.startScreencast", { format: "jpeg", quality: 88, maxWidth: 1170, maxHeight: 2532, everyNthFrame: 1 });
await page.waitForTimeout(300);
t0 = Date.now() / 1000;
mark("ready", { v: plan.screenStart });

// 1. paste the script, then 开始标注
await tapAt(S.tapScript, page.locator("#script"), "tap-script");
await sleepUntil(S.fill);
await page.fill("#script", script);
mark("pasted", { v: S.fill });
await tapAt(S.tapScore, page.getByRole("button", { name: "开始标注" }).first(), "tap-score");
await page.waitForFunction(() => document.querySelectorAll(".score-line").length >= 6, null, { timeout: 30_000 });
mark("lines-complete");
await sleepUntil(S.tapScore + 3.6);
await rects("score-after-stream");

// 2. the marks: layer chips at the top, paragraph 1 below them
await scrollToTop('[aria-label="标注图层"]', 96, S.scrollChips, "scrolled-to-chips");
await rects("targets-chips");

// 3. 弱读 layer on, as the narration names it
await tapAt(S.tapWeak, page.getByRole("button", { name: /弱读/ }).first(), "tap-weak");
await page.waitForTimeout(500);
await rects("after-weak");

// 4. the real reference clip, paragraph 1
await tapAt(S.tapPlay, page.getByRole("button", { name: /朗读本段: 第 1 段/ }), "tap-play");
await page.waitForFunction(() => window.__plays.length >= 2, null, { timeout: 30_000 });
const plays = await page.evaluate(() => window.__plays);
mark("audio-start", { epochMs: plays[plays.length - 1].at });
await rects("playing");
await sleepUntil(plan.ref.end - 0.4);
await rects("play-end");

// 5. rehearsal
await sleepUntil(S.scrollToolbar);
await page.evaluate(() => {
  const el = [...document.querySelectorAll("button")].find((b) => (b.textContent || "").trim() === "排练");
  if (!el) throw new Error("no 排练 button");
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 330, behavior: "smooth" });
});
mark("toolbar-scroll", { v: S.scrollToolbar });
await page.waitForTimeout(1000);
await rects("toolbar");
await tapAt(S.tapRehearse, page.getByRole("button", { name: "排练", exact: true }).first(), "tap-rehearse");
await tapAt(S.tapStart, page.getByRole("button", { name: /^开始$/ }).first(), "tap-prompter-start");
await sleepUntil(plan.cut.at);
mark("countdown-cut", { v: plan.cut.at });
await sleepUntil(S.escape);
mark("rehearsal-running", { v: S.escape });
await page.keyboard.press("Escape");

// 6. export menu
await page.waitForTimeout(200);
await tapAt(S.tapExport, page.locator("summary[aria-label=导出]").first(), "tap-export");
await page.waitForTimeout(450);
await rects("export-menu");
await sleepUntil(S.closeExport);
await page.keyboard.press("Escape");

// 7. the AI-draft note at the bottom of the score
await sleepUntil(S.scrollNote);
await page.evaluate(() => {
  const note = [...document.querySelectorAll("p, div, span")]
    .filter((e) => (e.textContent || "").includes("AI 初稿，不是评分") && e.children.length <= 2)
    .pop();
  if (!note) throw new Error("no AI-draft note found");
  window.scrollTo({ top: note.getBoundingClientRect().top + window.scrollY - 420, behavior: "smooth" });
});
mark("note-scroll", { v: S.scrollNote });
await page.waitForTimeout(1000);
await rects("note");
await sleepUntil(S.screenEnd);
mark("screen-end", { v: S.screenEnd });

await client.send("Page.stopScreencast");
// The plan this footage was recorded against; compose.py reads it to follow later narration changes.
writeFileSync(join(cap, "plan-captured.json"), JSON.stringify(plan, null, 2));
writeFileSync(join(cap, "frames-index.json"), JSON.stringify(index));
writeFileSync(join(cap, "marks.json"), JSON.stringify(marks, null, 2));
console.log(`frames=${index.length} span=${(index.at(-1).ts - index[0].ts).toFixed(1)}s`);
await browser.close();
