import { chromium } from 'playwright';
import fs from 'node:fs';
const fixture = JSON.parse(fs.readFileSync('../.tmp/score-fixture.json','utf8'));
const scriptText = fixture.paragraphs.map(p=>p.text).join('\n\n');
const ndjson=[{type:'start',chunks:2,words:fixture.stats.words,paragraphs:2,preset:'natural',accent:'us'},...fixture.paragraphs.map((p,i)=>({type:'paragraph',index:i,text:p.text,groups:p.groups,source:'ai',total:2})),{type:'done',stats:fixture.stats,fallbacks:0,elapsedMs:1}].map(JSON.stringify).join('\n')+'\n';
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});
await page.route('**/api/annotate',r=>r.fulfill({status:200,contentType:'application/x-ndjson',body:ndjson}));
await page.goto('http://localhost:3000/studio',{waitUntil:'networkidle'}); await page.fill('#script',scriptText); await page.getByRole('button',{name:/Score this script/i}).first().click(); await page.waitForSelector('.score-line'); const got=page.getByRole('button',{name:/Got it/i}); if(await got.count()) await got.click(); await page.waitForTimeout(300); await page.locator('#score').screenshot({path:'assets/ui/mobile-score-card.png'}); await browser.close(); console.log('ok');
