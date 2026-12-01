import { chromium } from 'playwright'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const dir=process.cwd(); const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{const p=path.join(dir,decodeURIComponent(req.url.split('?')[0])); if(!p.startsWith(dir)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);return res.end();} res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream'}); fs.createReadStream(p).pipe(res);});
await new Promise(r=>server.listen(0,'127.0.0.1',r)); const url=`http://127.0.0.1:${server.address().port}/index.html`;
const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1}); const errs=[]; p.on('pageerror',e=>errs.push(String(e))); await p.goto(url); await p.waitForFunction(()=>window.READY===true,{timeout:120000});
const times=[1.0,2.5,3.2,4.0,4.45,5.8,8.8,9.3,9.55,10.8,12.2,14.0,16.7,17.0,17.35,18.2,21.5,23.9,24.15,26.0,29.9,30.15,31.5,35.2,38.5];
fs.mkdirSync('build/stills',{recursive:true});
for(const t of times){await p.evaluate(async t=>await window.seek(t),t); await p.screenshot({path:`build/stills/t${String(t).replace('.','_')}.png`}); console.log('still',t);}
await b.close(); server.close(); if(errs.length){console.error(errs);process.exit(1)}
