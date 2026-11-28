import { chromium } from '@playwright/test';
import fs from 'node:fs';

const demo = JSON.parse(fs.readFileSync('.tmp/score-fixture.json', 'utf8'));
const ndjson = [
  { type: 'start', chunks: demo.paragraphs.length, words: demo.stats.words, paragraphs: demo.paragraphs.length, preset: 'natural', accent: 'us' },
  ...demo.paragraphs.map((p, index) => ({ type: 'paragraph', index, text: p.text, groups: p.groups, source: 'ai', total: demo.paragraphs.length })),
  { type: 'done', stats: demo.stats, fallbacks: 0, elapsedMs: 10 },
].map((e) => JSON.stringify(e)).join('\n') + '\n';

const browser = await chromium.launch();

async function pageFor(viewport, lang = 'en') {
  const context = await browser.newContext({ baseURL: 'http://localhost:3000', viewport });
  const page = await context.newPage();
  await page.route('**/api/annotate', (route) => route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: ndjson }));
  await page.goto('/', { waitUntil: 'networkidle' });
  if (lang === 'zh') {
    await page.getByRole('button', { name: /切换到中文/ }).click();
    await page.waitForTimeout(200);
  }
  return { context, page };
}

{
  const { context, page } = await pageFor({ width: 1440, height: 950 });
  await page.screenshot({ path: 'docs/screenshots/landing.png' });
  await context.close();
}

for (const lang of ['en', 'zh']) {
  const { context, page } = await pageFor({ width: 1440, height: 1200 }, lang);
  await page.goto('/studio', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: lang === 'zh' ? /产品发布/i : /Product launch/i }).click();
  await page.getByRole('radio', { name: lang === 'zh' ? /自然流/i : /Natural flow/i }).click();
  await page.getByRole('button', { name: lang === 'zh' ? /给这段稿子打谱/i : /Score this script/i }).click();
  await page.waitForFunction(() => document.querySelectorAll('.score-line').length > 3);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `docs/screenshots/studio${lang === 'zh' ? '-zh' : ''}.png` });
  if (lang === 'en') {
    await page.getByRole('button', { name: /Rehearse/i }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'docs/screenshots/teleprompter.png' });
    await page.keyboard.press('Escape');
  }
  await context.close();
}

for (const lang of ['en', 'zh']) {
  const { context, page } = await pageFor({ width: 1440, height: 1000 }, lang);
  await page.goto('/research', { waitUntil: 'networkidle' });
  await page.waitForTimeout(200);
  await page.screenshot({ path: `docs/screenshots/research${lang === 'zh' ? '-zh' : ''}.png` });
  await context.close();
}

{
  const { context, page } = await pageFor({ width: 390, height: 844 }, 'zh');
  await page.goto('/studio', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /产品发布/i }).click();
  await page.getByRole('radio', { name: /自然流/i }).click();
  await page.getByRole('button', { name: /给这段稿子打谱/i }).click();
  await page.waitForFunction(() => document.querySelectorAll('.score-line').length > 3);
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/screenshots/mobile-zh.png', fullPage: false });
  await context.close();
}

await browser.close();
console.log('screenshots written');
