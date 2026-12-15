
import { chromium, devices } from 'playwright-core';
import fs from 'fs';
const scen = process.argv[2]; const url = process.argv[3] || 'https://kinkconsentmanager.com/';
const slow = process.argv[4] !== 'fast';
const dev = devices['Pixel 7'];
const b = await chromium.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox'] });
const ctx = await b.newContext({ ...dev, locale:'pt-BR', colorScheme: process.env.SCHEME||'light' });
const p = await ctx.newPage();
const cdp = await ctx.newCDPSession(p);
if (slow) { await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:1.6*1024*1024/8*1.0,uploadThroughput:750*1024/8}); await cdp.send('Emulation.setCPUThrottlingRate',{rate:4}); }
const t0 = Date.now(); const reqs=[]; const logs=[];
p.on('console', m=>logs.push({t:Date.now()-t0,type:m.type(),text:m.text().slice(0,300)}));
p.on('pageerror', e=>logs.push({t:Date.now()-t0,type:'pageerror',text:String(e).slice(0,300)}));
p.on('requestfailed', r=>logs.push({t:Date.now()-t0,type:'reqfailed',text:r.method()+' '+r.url().slice(0,120)+' '+(r.failure()?.errorText)}));
p.on('response', async r=>{ const u=r.url(); let sz=0; try{ sz=(await r.body()).length }catch{}; reqs.push({t:Date.now()-t0,status:r.status(),url:u.slice(0,140),size:sz,type:r.request().resourceType()}); });
if (scen==='block') await p.route('**://api.kinkconsentmanager.com/**', r=>r.abort('failed'));
if (scen==='slow') await p.route('**://api.kinkconsentmanager.com/**', async r=>{ await new Promise(s=>setTimeout(s,15000)); try{await r.continue()}catch{} });
if (scen==='hang') await p.route('**://api.kinkconsentmanager.com/**', async r=>{ /* never answers */ });
if (scen==='chunk') await p.route('**/chunk-BF8wR131.js', r=>r.fulfill({status:404,contentType:'text/html',body:'<html>404</html>'}));
if (scen==='fivexx') await p.route('**://api.kinkconsentmanager.com/**', r=>r.fulfill({status:503,body:'unavailable'}));
await p.addInitScript(()=>{ window.__fp=[]; new PerformanceObserver(l=>{for(const e of l.getEntries()) window.__fp.push([e.name,Math.round(e.startTime)])}).observe({type:'paint',buffered:true}); new PerformanceObserver(l=>{for(const e of l.getEntries()) window.__fp.push(['LCP',Math.round(e.startTime)])}).observe({type:'largest-contentful-paint',buffered:true}); });
p.goto(url,{waitUntil:'commit'}).catch(()=>{});
const marks=[1000,2500,4000,6000,9000,14000,22000]; 
for (const m of marks){ const wait=m-(Date.now()-t0); if(wait>0) await new Promise(s=>setTimeout(s,wait)); try{ await p.screenshot({path:'ev/'+(process.env.SCHEME==='dark'?'dark-':'')+scen+(slow?'-4g':'-fast')+'-t'+m+'.png'}); }catch(e){logs.push({type:'shotfail',text:String(e).slice(0,100)})} }
let info={}; try{ info=await p.evaluate(()=>({fp:window.__fp, bodyText:document.body.innerText.slice(0,200), appRootChildren:document.querySelector('app-root')?.children.length, bg:getComputedStyle(document.body).backgroundColor, url:location.href})); }catch(e){info={err:String(e)}}
fs.writeFileSync('ev/'+(process.env.SCHEME==='dark'?'dark-':'')+scen+(slow?'-4g':'-fast')+'.json', JSON.stringify({info,reqs,logs},null,1));
console.log(scen, JSON.stringify(info), 'reqs',reqs.length, 'api reqs', reqs.filter(r=>r.url.includes('api.kink')).map(r=>r.status+' '+r.url.replace('https://api.kinkconsentmanager.com','')+' t='+r.t).join(' | '));
console.log(logs.slice(0,12).map(l=>l.t+' '+l.type+' '+l.text).join('\n'));
await b.close();
