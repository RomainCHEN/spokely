import { chromium } from 'playwright';
import fs from 'node:fs';

const fixture = JSON.parse(fs.readFileSync('../.tmp/score-fixture.json', 'utf8'));
const scriptText = fixture.paragraphs.map((p) => p.text).join('\n\n');
const ndjson = [
  { type: 'start', chunks: fixture.paragraphs.length, words: fixture.stats.words, paragraphs: fixture.paragraphs.length, preset: 'natural', accent: 'us' },
  ...fixture.paragraphs.map((p, i) => ({ type: 'paragraph', index: i, text: p.text, groups: p.groups, source: 'ai', total: fixture.paragraphs.length })),
  { type: 'done', stats: fixture.stats, fallbacks: 0, elapsedMs: 1 },
].map(JSON.stringify).join('\n') + '\n';
const tts = fs.readFileSync('/tmp/tts-200.mp3');

const browser = await chromium.launch();
async function basePage(viewport, dpr = 2) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: dpr, isMobile: viewport.width < 600, hasTouch: viewport.width < 600 });
  await page.route('**/api/annotate', (route) => route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: ndjson }));
  await page.route('**/api/tts', (route) => route.fulfill({ status: 200, contentType: 'audio/mpeg', body: tts }));
  return page;
}
async function score(page) {
  await page.goto('http://localhost:3000/studio', { waitUntil: 'networkidle' });
  await page.fill('#script', scriptText);
  await page.getByRole('button', { name: /Score this script/i }).first().click();
  await page.waitForSelector('.score-line', { timeout: 60000 });
  const got = page.getByRole('button', { name: /Got it/i });
  if (await got.count()) await got.click();
  await page.waitForTimeout(300);
}

// Homepage hero
{
  const page = await basePage({ width: 1440, height: 1000 });
  await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'assets/ui/home.png' });
  await page.close();
}

// Desktop studio: scored state, then active playback
{
  const page = await basePage({ width: 1440, height: 1000 });
  await score(page);
  await page.screenshot({ path: 'assets/ui/studio-scored.png' });
  await page.locator('#score').screenshot({ path: 'assets/ui/score-card.png' });
  await page.getByRole('button', { name: /Read the full script/i }).first().click();
  await page.waitForTimeout(750);
  await page.screenshot({ path: 'assets/ui/studio-active.png' });
  await page.locator('#score').screenshot({ path: 'assets/ui/score-active.png' });
  // Teleprompter from the same scored state
  await page.getByRole('button', { name: /^Rehearse$/i }).click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'assets/ui/teleprompter.png' });
  await page.close();
}

// Mobile studio score
{
  const page = await basePage({ width: 390, height: 844 }, 3);
  await score(page);
  await page.screenshot({ path: 'assets/ui/mobile-score.png' });
  await page.close();
}

await browser.close();
console.log('captured');
