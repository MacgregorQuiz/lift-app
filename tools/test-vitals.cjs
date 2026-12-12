// Vitals: one range control (7D/1M/3M/6M/1Y), averages vs the previous period, weekly bars for long ranges,
// and no recovery score from a single lone reading. Synthetic data only.
// Run with the site served at LIFT_URL (default http://127.0.0.1:8000).
const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 const now=Date.now(),key=t=>new Date(t).toLocaleDateString('en-CA');
 // 200 days: the most recent 30 sleep an hour more than the 30 before
 const days=[...Array(200)].map((_,i)=>{const back=200-i;return{date:key(now-back*864e5),sleepHours:back<=29?8:7,hrv:60,restingHR:50,steps:8000}});
 days.push({date:key(now),restingHR:58}); // lone reading today
 await c.route('**/health.json*',r=>r.fulfill({contentType:'application/json',body:JSON.stringify({updated:new Date(now-36e5).toISOString(),days})}));
 await p.goto(process.env.LIFT_URL||'http://127.0.0.1:8000/');await p.waitForFunction(()=>window.LIFT&&!document.querySelector('nav button[disabled]')&&LIFT.H.days.length>150);
 assert.equal(await p.evaluate(d=>recovery(d),key(now)),null,'single reading is not scored');
 await p.click('nav [data-v="health"]');await p.click('[data-go="vitals"]');
 assert.equal(await p.locator('.vrange button').count(),5);assert.equal(await p.textContent('.vrange .on'),'1M');
 const sleep=await p.locator('.vsum > div').nth(1).innerText();assert.match(sleep,/8h 00m/);assert.match(sleep,/▲ 60 min/);
 await p.click('[data-vr="7"]');assert.equal(await p.locator('.rbars i').count(),7);
 await p.click('[data-vr="365"]');const n=await p.locator('.rbars i').count();assert.ok(n>20&&n<40,'weekly bars for long ranges: '+n);
 assert.match(await p.textContent('#view'),/weekly averages/);
 assert.deepEqual(errs,[]);console.log('PASS: vitals ranges, period comparison, weekly bars, lone-reading guard');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
