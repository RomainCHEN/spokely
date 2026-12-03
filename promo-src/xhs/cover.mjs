// Renders the 3:4 cover (1080x1440) in the site's fonts and colours.
// Usage: python cover_card.py && bin/locked.sh node promo-src/xhs/cover.mjs
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const tmp = join(root, ".tmp/xhs");
const fonts = join(here, "assets/fonts");
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Geist;font-weight:100 900;src:url(file://${fonts}/geist-latin.woff2) format('woff2')}
@font-face{font-family:'Geist Mono';font-weight:100 900;src:url(file://${fonts}/geist-mono-latin.woff2) format('woff2')}
@font-face{font-family:'Instrument Serif';font-weight:400;src:url(file://${fonts}/instrument-serif-latin.woff2) format('woff2')}
:root{--paper:#f4ede0;--raise:#faf6ee;--ink:#191510;--soft:#554c3f;--muted:#6f6454;--rule:#d9cdb9;--accent:#d8462a}
*{box-sizing:border-box;margin:0}
body{width:1080px;height:1440px;overflow:hidden;background:var(--paper);font-family:Geist,"PingFang SC","Hiragino Sans GB",sans-serif;color:var(--ink);-webkit-font-smoothing:antialiased;position:relative}
.grain{position:absolute;inset:0;background-image:url(file://${here}/assets/grain.png);background-size:640px 640px;opacity:.11;mix-blend-mode:multiply}
.brand{position:absolute;left:72px;top:84px;display:flex;align-items:center;gap:18px}
.mark{width:64px;height:64px;border-radius:19px;background:var(--ink);display:flex;align-items:center;justify-content:center}
.mark svg{width:40px;height:40px}
.word{font-family:'Instrument Serif',serif;font-size:76px;letter-spacing:-.02em;line-height:1}
h1{position:absolute;left:72px;top:206px;font-size:150px;line-height:1.08;font-weight:800;letter-spacing:.005em}
h1 .l1{display:block;font-size:84px;font-weight:700;color:var(--soft);margin-bottom:8px}
h1 .hit{color:var(--accent)}
.sub{position:absolute;left:72px;top:610px;font-size:38px;font-weight:500;color:var(--soft)}
.card{position:absolute;left:72px;top:684px;width:936px;height:640px;border-radius:40px;overflow:hidden;box-shadow:0 2px 0 rgba(25,21,16,.04),0 30px 70px -26px rgba(25,21,16,.38);border:2px solid rgba(25,21,16,.12)}
.card img{display:block;width:936px;height:640px}
.foot{position:absolute;left:72px;right:72px;top:1358px;display:flex;align-items:center;justify-content:space-between}
.url{display:inline-flex;align-items:center;height:64px;padding:0 32px;border-radius:999px;background:var(--ink);color:var(--paper);font-family:'Geist Mono',monospace;font-size:31px;font-weight:600}
.tags{display:flex;gap:12px}
.tags span{display:inline-flex;align-items:center;height:48px;padding:0 24px;border-radius:999px;border:2px solid var(--ink);font-size:26px;font-weight:700}
</style>
<div class="grain"></div>
<div class="brand"><span class="mark"><svg viewBox="0 0 32 32" fill="none"><path d="M4 22c4 0 5-12 10-12s6 10 10 10" stroke="#f4ede0" stroke-width="2.1" stroke-linecap="round"/><circle cx="14" cy="10" r="2.2" fill="#d8462a"/></svg></span><span class="word">spokely</span></div>
<h1><span class="l1">英文稿子写好了，</span>一开口就<span class="hit">平</span>？</h1>
<div class="sub">标出重音、连读、语调，一个字不改</div>
<div class="card"><img src="file://${tmp}/cover-card.png"></div>
<div class="foot"><span class="url">spokely.z-chen.dev</span><span class="tags"><span>公测免费</span><span>开源</span></span></div>`;

const path = join(tmp, "cover.html");
writeFileSync(path, html);
mkdirSync(join(here, "out"), { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1440 }, deviceScaleFactor: 1 });
await page.goto(`file://${path}`, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: join(here, "out/spokely-xhs-cover.png") });
await browser.close();
console.log("cover written");
