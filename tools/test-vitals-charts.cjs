// Vitals graphics: tile charts, tappable recovery bars, detail chart with scrub, range switch, weekday pattern.
// Synthetic data only. Run with the site served at LIFT_URL (default http://127.0.0.1:8000).
const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 const now=Date.now(),key=t=>new Date(t).toLocaleDateString('en-CA');
 const days=[...Array(120)].map((_,i)=>{const back=120-i;return{date:key(now-back*864e5),sleepHours:7+(i%3)*.4,hrv:60+(i%7)*2,restingHR:50-(i%4),steps:6000+(i%5)*800}});
 await c.route('**/health.json*',r=>r.fulfill({contentType:'application/json',body:JSON.stringify({updated:new Date(now-36e5).toISOString(),days})}));
 await p.goto(process.env.LIFT_URL||'http://127.0.0.1:8000/');await p.waitForFunction(()=>window.LIFT&&!document.querySelector('nav button[disabled]')&&LIFT.H.days.length>100);
 await p.click('nav [data-v="health"]');await p.click('[data-go="vitals"]');
 assert.ok(await p.locator('.vt-chart').count()>=4);
 assert.ok(await p.evaluate(()=>Math.max(...[...document.querySelectorAll('.vt')].map(e=>e.getBoundingClientRect().right))<=390),'tiles fit the screen');
 await p.click('.rbars i >> nth=-2');assert.match(await p.textContent('#rbTip'),/HRV/);
 await p.click('.vt[data-vk="hrv"]');await p.waitForSelector('#vdSvg');await p.waitForTimeout(600);
 const bx=await p.locator('#vdHit').boundingBox();await p.mouse.move(bx.x+bx.width*.5,bx.y+bx.height/2);await p.mouse.down();await p.mouse.up();
 assert.match(await p.textContent('#vdTip'),/ms/);assert.equal(await p.getAttribute('#vdDot','visibility'),'visible');
 assert.equal(await p.locator('.vd-wd > div').count(),7,'weekday pattern on 1M');
 await p.click('[data-vdr="7"]');assert.equal(await p.textContent('.vd-range .on'),'7D');assert.equal(await p.locator('.vd-wd').count(),0,'no weekday pattern on 7D');
 await p.click('#vdOk');assert.equal(await p.textContent('.vrange .on'),'7D','page follows the detail range');
 await p.click('.vsum [data-vk="sleepHours"]');assert.match(await p.textContent('#sheet h3'),/Sleep/);
 assert.deepEqual(errs,[]);console.log('PASS: vitals tile charts, recovery bar tap, detail chart scrub/range/weekday');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
