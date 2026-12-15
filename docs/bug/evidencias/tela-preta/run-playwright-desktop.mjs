
import { chromium } from 'playwright-core';
import fs from 'fs';
const scen = process.argv[2]; const path = process.argv[3] || '/checklist/export';
const b = await chromium.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox'] });
const ctx = await b.newContext({ viewport:{width:1366,height:768}, deviceScaleFactor:1, locale:'pt-BR', colorScheme:'dark' });
const p = await ctx.newPage();
const t0 = Date.now(); const reqs=[]; const logs=[];
p.on('console', m=>logs.push({t:Date.now()-t0,type:m.type(),text:m.text().slice(0,250)}));
p.on('pageerror', e=>logs.push({t:Date.now()-t0,type:'pageerror',text:String(e).slice(0,250)}));
p.on('requestfailed', r=>logs.push({t:Date.now()-t0,type:'reqfailed',text:r.method()+' '+r.url().slice(0,120)+' '+(r.failure()?.errorText)}));
p.on('response', async r=>{ let sz=0; try{ sz=(await r.body()).length }catch{}; reqs.push({t:Date.now()-t0,status:r.status(),url:r.url().slice(0,150),size:sz,type:r.request().resourceType()}); });
if (scen==='slow') await p.route('**://api.kinkconsentmanager.com/**', async r=>{ await new Promise(s=>setTimeout(s,15000)); try{await r.continue()}catch{} });
if (scen==='hang') await p.route('**://api.kinkconsentmanager.com/**', async r=>{});
await p.addInitScript(()=>{ window.__fp=[]; new PerformanceObserver(l=>{for(const e of l.getEntries()) window.__fp.push([e.name,Math.round(e.startTime)])}).observe({type:'paint',buffered:true}); new PerformanceObserver(l=>{for(const e of l.getEntries()) window.__fp.push(['LCP',Math.round(e.startTime)])}).observe({type:'largest-contentful-paint',buffered:true}); });
p.goto('https://kinkconsentmanager.com'+path,{waitUntil:'commit'}).catch(()=>{});
const marks=[1000,2500,4000,6000,9000,14000,22000];
for (const m of marks){ const w=m-(Date.now()-t0); if(w>0) await new Promise(s=>setTimeout(s,w)); await p.screenshot({path:'ev/desk-'+scen+'-'+path.replace(/\//g,'_')+'-t'+m+'.png'}).catch(()=>{}); }
let info={}; try{ info=await p.evaluate(()=>({fp:window.__fp, bodyText:document.body.innerText.slice(0,160), appRootChildren:document.querySelector('app-root')?.children.length, bg:getComputedStyle(document.body).backgroundColor, url:location.pathname})); }catch(e){info={err:String(e)}}
fs.writeFileSync('ev/desk-'+scen+'-'+path.replace(/\//g,'_')+'.json', JSON.stringify({info,reqs,logs},null,1));
console.log(scen, path, JSON.stringify(info), 'reqs',reqs.length);
console.log('scripts:', reqs.filter(r=>r.type==='script'&&!r.url.includes('cdn-cgi')&&!r.url.includes('cloudflare')).map(r=>r.t+' '+r.status+' '+r.url.replace('https://kinkconsentmanager.com','')+' '+r.size).join(' | '));
console.log('workers:', reqs.filter(r=>/worker/i.test(r.url)).map(r=>r.t+' '+r.url+' '+r.size).join(' | '));
console.log('api:', reqs.filter(r=>r.url.includes('api.kink')).map(r=>r.t+' '+r.status+' '+r.url.replace('https://api.kinkconsentmanager.com','')).join(' | '));
const i18=reqs.filter(r=>r.url.includes('/assets/i18n/')); console.log('i18n n',i18.length,'last',Math.max(0,...i18.map(x=>x.t)));
console.log(logs.slice(0,10).map(l=>l.t+' '+l.type+' '+l.text).join('\n'));
await b.close();
