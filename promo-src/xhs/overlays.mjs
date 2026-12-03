// Renders every text overlay of the film (hook, step labels, legend, subtitles, end
// card, callout tags) to transparent PNGs with the site's fonts and colours.
// The compositor places and animates them. Output: .tmp/xhs/overlays/<name>.png and
// index.json with the pixel size of each.
//
// Usage: bin/locked.sh node promo-src/xhs/overlays.mjs
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const out = join(root, ".tmp/xhs/overlays");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const cues = JSON.parse(readFileSync(join(root, ".tmp/xhs/cues.json"), "utf8"));
const fonts = join(here, "assets/fonts");

const KEYWORDS = ["调核", "弱读", "连读", "语调", "意群", "标注稿", "提词器", "Spokely", "AI", "一个字也不会改", "免费", "开源"];
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
function highlight(text) {
  let html = esc(text);
  for (const k of KEYWORDS) html = html.split(k).join(`<b class="kw">${k}</b>`);
  return html;
}

const steps = [
  ["01", "贴上英文稿"],
  ["02", "AI 标注稿"],
  ["03", "听参考音"],
  ["04", "提词器排练"],
  ["05", "打印 / 导出"],
  ["06", "只是初稿，不是评分"],
];
const legend = ["意群", "调核", "弱读", "连读", "语调"];

const items = [];
const add = (name, html) => items.push({ name, html });

steps.forEach(([n, label], i) => add(`step-${i + 1}`, `<div class="step"><span class="num">${n}</span><span class="lab">${esc(label)}</span></div>`));
legend.forEach((_, active) =>
  add(
    `legend-${active}`,
    `<div class="legend">${legend
      .map((l, i) => `<span class="pill${i === active ? " on" : ""}">${i === active ? '<i class="dot"></i>' : ""}${l}</span>`)
      .join("")}</div>`,
  ),
);
add("ref-pill", `<div class="legend"><span class="pill on wide"><i class="dot"></i>参考音 · AI 合成美音 · 只是一种读法</span></div>`);
for (const t of legend) add(`tag-${t}`, `<div class="tag">${t}</div>`);
cues.forEach((c, i) => add(`sub-${i}`, `<div class="sub">${highlight(c.text)}</div>`));

add("hook-1", `<div class="hook">英文稿子写好了，</div>`);
add("hook-2", `<div class="hook">一开口就<span class="dash">——</span></div>`);
add("stamp-ping", `<div class="stamp">平</div>`);
add("stamp-ka", `<div class="stamp">卡</div>`);
add("stamp-zhong", `<div class="stamp wide">没重点</div>`);
add(
  "hook-card",
  `<div class="hcard">
    <div class="en">Thanks for having me. I’ve spent three years building payment tools for small shops.</div>
    <svg width="888" height="40" viewBox="0 0 888 40"><path d="M0 20 H888" stroke="#554c3f" stroke-width="4" stroke-linecap="round" fill="none"/></svg>
    <div class="cap">每个词一样重 · 听不出重点</div>
  </div>`,
);
add(
  "end-top",
  `<div class="endtop">
    <div class="brand"><span class="mark"><svg viewBox="0 0 32 32" width="64" height="64" fill="none"><path d="M4 22c4 0 5-12 10-12s6 10 10 10" stroke="#f4ede0" stroke-width="2.1" stroke-linecap="round"/><circle cx="14" cy="10" r="2.2" fill="#d8462a"/></svg></span><span class="word">spokely</span></div>
    <div class="head">把英文稿子，<br>标成一页能直接读的稿</div>
    <div class="subline">一个字不改 · AI 初稿，不是评分</div>
  </div>`,
);
add("end-url", `<div class="url">spokely.z-chen.dev</div>`);
add("end-tags", `<div class="tags"><span>公测免费</span><span>开源</span></div>`);

const css = `
@font-face{font-family:Geist;font-weight:100 900;src:url(file://${fonts}/geist-latin.woff2) format('woff2')}
@font-face{font-family:'Geist Mono';font-weight:100 900;src:url(file://${fonts}/geist-mono-latin.woff2) format('woff2')}
@font-face{font-family:'Instrument Serif';font-weight:400;src:url(file://${fonts}/instrument-serif-latin.woff2) format('woff2')}
:root{--paper:#f4ede0;--raise:#faf6ee;--ink:#191510;--soft:#554c3f;--muted:#6f6454;--rule:#d9cdb9;--accent:#d8462a;--accent-ink:#a63a22}
*{box-sizing:border-box;margin:0}
html,body{background:transparent}
body{font-family:Geist,"PingFang SC","Hiragino Sans GB",sans-serif;color:var(--ink);-webkit-font-smoothing:antialiased;padding:20px}
.item{display:inline-block;margin:0 0 20px 0;vertical-align:top}
.kw{color:var(--accent);font-weight:inherit}
.step{width:984px;height:56px;display:flex;align-items:center;gap:20px}
.step .num{font-family:'Geist Mono',monospace;font-size:28px;font-weight:600;color:var(--accent);letter-spacing:.08em}
.step .lab{font-size:36px;font-weight:650;letter-spacing:.02em}
.legend{width:984px;height:64px;display:flex;gap:14px;justify-content:center;align-items:center}
.pill{display:inline-flex;align-items:center;gap:10px;height:60px;padding:0 30px;border:2px solid var(--rule);border-radius:999px;background:var(--raise);font-size:30px;font-weight:600;color:var(--muted)}
.pill.on{background:var(--ink);border-color:var(--ink);color:var(--paper)}
.pill.wide{padding:0 36px;font-size:29px}
.dot{width:14px;height:14px;border-radius:50%;background:var(--accent);display:inline-block}
.tag{display:inline-flex;align-items:center;height:48px;padding:0 20px;border-radius:12px;background:var(--accent);color:var(--paper);font-size:28px;font-weight:700;letter-spacing:.04em}
.sub{width:1080px;height:96px;display:flex;align-items:center;justify-content:center;font-size:58px;font-weight:650;letter-spacing:.02em;white-space:nowrap}
.hook{width:984px;font-size:112px;font-weight:800;line-height:1.14;letter-spacing:.01em}
.hook .dash{color:var(--accent)}
.stamp{display:inline-flex;align-items:center;justify-content:center;width:190px;height:190px;border:8px solid var(--accent);border-radius:34px;background:var(--raise);color:var(--accent);font-size:132px;font-weight:800}
.stamp.wide{width:420px}
.hcard{width:984px;padding:48px 48px 40px;border:2px solid var(--rule);border-radius:36px;background:var(--raise);display:flex;flex-direction:column;gap:30px}
.hcard .en{font-size:46px;line-height:1.5;color:var(--soft);font-weight:400}
.hcard .cap{font-family:'Geist Mono',"PingFang SC",monospace;font-size:28px;color:var(--muted);letter-spacing:.04em}
.endtop{width:984px;display:flex;flex-direction:column;gap:40px}
.brand{display:flex;align-items:center;gap:30px}
.mark{width:120px;height:120px;border-radius:34px;background:var(--ink);display:flex;align-items:center;justify-content:center}
.mark svg{width:76px;height:76px}
.word{font-family:'Instrument Serif',serif;font-size:150px;letter-spacing:-.02em;line-height:1}
.head{font-size:78px;font-weight:800;line-height:1.22}
.subline{font-size:40px;color:var(--soft);font-weight:500}
.url{display:inline-flex;align-items:center;padding:0 56px;height:128px;border-radius:999px;background:var(--ink);color:var(--paper);font-family:'Geist Mono',monospace;font-size:62px;font-weight:600;letter-spacing:.01em}
.tags{display:flex;gap:18px}
.tags span{display:inline-flex;align-items:center;height:76px;padding:0 38px;border-radius:999px;border:3px solid var(--ink);font-size:40px;font-weight:700}
`;

const html = `<!doctype html><meta charset="utf-8"><style>${css}</style>${items
  .map((it, i) => `<div class="item" id="i${i}">${it.html}</div>`)
  .join("")}`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 });
// Loaded from a file URL: a page set with setContent cannot read the file:// fonts.
const htmlPath = join(root, ".tmp/xhs/overlays.html");
writeFileSync(htmlPath, html);
await page.goto(`file://${htmlPath}`, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
const fontsOk = await page.evaluate(() => ["Geist", "Geist Mono", "Instrument Serif"].map((f) => [f, document.fonts.check(`16px "${f}"`)]));
console.log(JSON.stringify(fontsOk));
if (fontsOk.some(([, ok]) => !ok)) throw new Error("a site font did not load");
const index = {};
for (let i = 0; i < items.length; i += 1) {
  const el = page.locator(`#i${i}`);
  const box = await el.boundingBox();
  await el.screenshot({ path: join(out, `${items[i].name}.png`), omitBackground: true });
  index[items[i].name] = { w: Math.round(box.width), h: Math.round(box.height) };
}
writeFileSync(join(out, "index.json"), JSON.stringify(index, null, 1));
console.log(`${items.length} overlays`);
await browser.close();
