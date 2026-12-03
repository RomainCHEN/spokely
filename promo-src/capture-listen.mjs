// Captures the score card while the reference voice reads paragraph 1: once with line 1
// as the current line, once with line 2. Same viewport, scoring flow and element crop as
// capture-assets.mjs ("Read the full script", #score), so the framing matches score-active.png.
// The /api/tts response is the clip in assets/audio/demo-short.mp3 for paragraph 1 and
// assets/audio/demo.mp3 for anything else, so the page runs its own line-following on a real clip.
import { chromium } from 'playwright';
import fs from 'node:fs';

const fixture = JSON.parse(fs.readFileSync('../.tmp/score-fixture.json', 'utf8'));
const scriptText = fixture.paragraphs.map((p) => p.text).join('\n\n');
const ndjson = [
  { type: 'start', chunks: fixture.paragraphs.length, words: fixture.stats.words, paragraphs: fixture.paragraphs.length, preset: 'natural', accent: 'us' },
  ...fixture.paragraphs.map((p, i) => ({ type: 'paragraph', index: i, text: p.text, groups: p.groups, source: 'ai', total: fixture.paragraphs.length })),
  { type: 'done', stats: fixture.stats, fallbacks: 0, elapsedMs: 1 },
].map(JSON.stringify).join('\n') + '\n';
const paragraphOne = fs.readFileSync('assets/audio/demo-short.mp3');
const other = fs.readFileSync('assets/audio/demo.mp3');
const SETTLE_MS = 800;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
  await page.route('**/api/annotate', (route) => route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: ndjson }));
  await page.route('**/api/tts', (route) => {
    const { text } = JSON.parse(route.request().postData());
    return route.fulfill({ status: 200, contentType: 'audio/mpeg', body: text.startsWith("Hi, I'm Maya") ? paragraphOne : other });
  });
  await page.goto('http://localhost:3000/studio', { waitUntil: 'networkidle' });
  await page.fill('#script', scriptText);
  await page.getByRole('button', { name: /Score this script/i }).first().click();
  await page.waitForSelector('.score-line', { timeout: 60000 });
  const got = page.getByRole('button', { name: /Got it/i });
  if (await got.count()) await got.click();
  await page.waitForTimeout(300);

  const currentIndex = () =>
    page.evaluate(() => [...document.querySelectorAll('.score-line')].findIndex((el) => el.classList.contains('score-line--current')));

  // Poll the page's own current-line marker and record when each line first becomes current.
  await page.getByRole('button', { name: /Read the full script/i }).first().click();
  const started = Date.now();
  const firstSeen = new Map();
  const taken = new Set();
  const shots = [
    { line: 0, path: 'assets/ui/score-line1.png' },
    { line: 1, path: 'assets/ui/score-line2.png' },
  ];
  while (Date.now() - started < 12000 && taken.size < shots.length) {
    const index = await currentIndex();
    if (shots.some((s) => s.line === index) && !firstSeen.has(index)) firstSeen.set(index, Date.now());
    for (const shot of shots) {
      if (taken.has(shot.line) || !firstSeen.has(shot.line)) continue;
      if (Date.now() - firstSeen.get(shot.line) < SETTLE_MS) continue;
      if ((await currentIndex()) !== shot.line) throw new Error(`line ${shot.line + 1} stopped being current before its shot`);
      await page.locator('#score').screenshot({ path: shot.path });
      taken.add(shot.line);
      console.log(`line ${shot.line + 1}: current from ${firstSeen.get(shot.line) - started} ms, shot at ${Date.now() - started} ms`);
    }
    await page.waitForTimeout(30);
  }
  if (taken.size < shots.length) throw new Error('the page never showed both lines as current');
} finally {
  await browser.close();
}
