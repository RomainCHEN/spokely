// Probe: does a screencast return device-pixel frames when the scale factor is
// forced by a Chromium flag instead of by emulation?
import { writeFileSync, mkdirSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const out = join(root, ".tmp/xhs/probe");
mkdirSync(out, { recursive: true });
const mode = process.argv[2] ?? "flag";
const browser = await chromium.launch(
  mode === "flag" ? { args: ["--force-device-scale-factor=3", "--window-size=390,844"] } : {},
);
const context = await browser.newContext(
  mode === "flag"
    ? { viewport: null, locale: "zh-CN" }
    : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: "zh-CN" },
);
const page = await context.newPage();
await page.goto("http://localhost:3000/studio?lang=zh", { waitUntil: "networkidle" });
console.log("inner", await page.evaluate(() => [innerWidth, innerHeight, devicePixelRatio]));
const client = await context.newCDPSession(page);
let n = 0;
client.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
  if (n < 3) writeFileSync(join(out, `${mode}-${n}.jpg`), Buffer.from(data, "base64"));
  if (n === 0) console.log("meta", JSON.stringify(metadata));
  n += 1;
  client.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
});
await client.send("Page.startScreencast", { format: "jpeg", quality: 85, maxWidth: 1170, maxHeight: 2532, everyNthFrame: 1 });
await page.waitForTimeout(1500);
await page.evaluate(() => window.scrollBy(0, 200));
await page.waitForTimeout(800);
await client.send("Page.stopScreencast");
console.log("frames", n);
await browser.close();
