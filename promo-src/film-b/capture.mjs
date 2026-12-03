/**
 * Serves the film page at localhost:3000/__film/* and drives it frame by frame.
 * Mocks /api/annotate and /api/tts from local fixtures (0 provider calls).
 * Usage: node promo-src/film-b/capture.mjs [--stills] [--times ...] [--size WxH] [--out file] [--events file] [--dur N] [--fps N] [--start N] [--frames N]
 */
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const FILM_DIR = resolve(ROOT, "promo-src/film-b");
const { chromium } = createRequire(resolve(ROOT, "promo-src/package.json"))("playwright");

const args = process.argv.slice(2);
const opt = (k, d) => {
  const i = args.indexOf("--" + k);
  return i < 0 ? d : (args[i + 1] ?? true);
};
const stills = args.includes("--stills");
const [W, H] = String(opt("size", "1080x1920")).split("x").map(Number);
const out = resolve(ROOT, String(opt("out", "promo-src/film-b/out/draft-1.mp4")));
const eventsOut = resolve(ROOT, String(opt("events", ".tmp/film-b/events.json")));
const stillsDir = resolve(ROOT, String(opt("out-dir", ".tmp/film-b/stills")));
const fps = +opt("fps", 60);
const start = +opt("start", 0);
const durOpt = opt("dur", null);
const framesOpt = +opt("frames", 0);

const annotateNdjson = readFileSync(resolve(ROOT, ".tmp/xhs/capture/annotate-1.ndjson"));
const ttsMp3 = readFileSync(resolve(ROOT, ".tmp/xhs/capture/tts-1.mp3"));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 240)));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().slice(0, 300));
});

await page.route("http://localhost:3000/__film/**", async (route) => {
  const url = new URL(route.request().url());
  const rel = decodeURIComponent(url.pathname.replace(/^\/__film\//, ""));
  await route.fulfill({ path: resolve(FILM_DIR, rel) });
});
await page.route("**/api/annotate", async (route) => {
  await route.fulfill({ status: 200, contentType: "application/x-ndjson", body: annotateNdjson });
});
await page.route("**/api/tts", async (route) => {
  await route.fulfill({ status: 200, contentType: "audio/mpeg", body: ttsMp3 });
});

await page.goto("http://localhost:3000/__film/index.html", { waitUntil: "domcontentloaded" });
try {
  await page.waitForFunction(() => window.READY === true, null, { timeout: 120000 });
} catch (e) {
  console.error("READY timeout; errors:", errors.join(" | "));
  console.error("DBG", await page.evaluate(() => JSON.stringify(window.__dbg || null)).catch(() => "no dbg"));
  mkdirSync(stillsDir, { recursive: true });
  await page.screenshot({ path: resolve(stillsDir, "timeout.png") });
  await browser.close();
  throw e;
}

if (errors.length) {
  console.error("Errors during init:\n" + errors.join("\n"));
  await browser.close();
  process.exit(1);
}

const events = await page.evaluate(() => window.EVENTS || { dur: window.DUR });
mkdirSync(dirname(eventsOut), { recursive: true });
writeFileSync(eventsOut, JSON.stringify(events, null, 2));
console.log("wrote events", eventsOut);

const dur = durOpt !== null ? +durOpt : (events.dur || 54.9);
const frames = framesOpt || Math.round((dur - start) * fps);

if (stills) {
  const times = opt("times", null)
    ? String(opt("times")).split(",").map(Number)
    : [0.2, 1.0, 2.9, 6.5, 11.0, 17.0, 21.5, 24.5, 27.0, 30.5, 36.0, 38.2, 42.0, 47.5, 52.5];
  mkdirSync(stillsDir, { recursive: true });
  for (const t of times) {
    await page.evaluate((tt) => window.seek(tt), t);
    const p = resolve(stillsDir, `t${t.toFixed(2)}.png`);
    await page.screenshot({ path: p });
    console.log("still", t, p);
  }
  await browser.close();
  process.exit(0);
}

mkdirSync(dirname(out), { recursive: true });
const ff = spawn(
  "ffmpeg",
  [
    "-v", "error", "-y",
    "-f", "image2pipe", "-framerate", String(fps), "-i", "-",
    "-vf", "scale=in_range=full:out_range=tv,format=yuv420p", "-color_range", "tv",
    "-c:v", "libx264", "-profile:v", "high", "-pix_fmt", "yuv420p",
    "-crf", "18", "-preset", "fast", "-movflags", "+faststart", "-an",
    out,
  ],
  { stdio: ["pipe", "inherit", "inherit"] }
);

const t0 = Date.now();
for (let i = 0; i < frames; i++) {
  await page.evaluate((tt) => window.seek(tt), start + i / fps);
  const buf = await page.screenshot({ type: "jpeg", quality: 90 });
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
  if (errors.length) console.error("frame", i, errors.splice(0));
  if (i % fps === 0 || i === frames - 1) {
    process.stdout.write(`\rframe ${i + 1}/${frames}  ${((Date.now() - t0) / (i + 1)).toFixed(0)} ms/frame`);
  }
}
ff.stdin.end();
await new Promise((r) => ff.on("close", r));
await browser.close();
console.log(`\nwrote ${out}`);
if (errors.length) process.exit(1);
