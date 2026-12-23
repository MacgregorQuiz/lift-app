// Reading charts by hover and touch: vitals tiles (hover, slide, tap opens), detail bubble, recovery bars,
// and canvas charts (sleep, weight). Synthetic data only. Run with the site served at LIFT_URL (default http://127.0.0.1:8000).
const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block',hasTouch:true});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));const cdp=await c.newCDPSession(p);
 const now=Date.now(),key=t=>new Date(t).toLocaleDateString('en-CA');
 const days=[...Array(60)].map((_,i)=>{const back=60-i;return{date:key(now-back*864e5),sleepHours:6.5+(i%4)*.5,hrv:58+(i%6)*3,restingHR:52-(i%3),steps:5000+(i%5)*900,bedtime:null}});
 await c.route('**/health.json*',r=>r.fulfill({contentType:'application/json',body:JSON.stringify({updated:new Date(now-36e5).toISOString(),days})}));
 await p.goto(process.env.LIFT_URL||'http://127.0.0.1:8000/');await p.waitForFunction(()=>window.LIFT&&!document.querySelector('nav button[disabled]')&&LIFT.H.days.length>50);
 await p.evaluate(()=>{for(let i=10;i>=0;i-=2)LIFT.S.body.weights.push({date:new Date(Date.now()-i*864e5).toLocaleDateString('en-CA'),lb:175+i/10});save()});
 const box=async(s,fx,fy)=>{const r=await p.locator(s).first().boundingBox();return[r.x+r.width*fx,r.y+r.height*fy]};
 const slide=async(x0,y,x1)=>{await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x0,y}]});for(let k=1;k<=6;k++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x0+(x1-x0)*k/6,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})};
 const sig=s=>p.evaluate(s=>{const c=document.querySelector(s);const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let h=0;for(let i=0;i<d.length;i+=97)h=(h*31+d[i])|0;return h},s);
 await p.click('nav [data-v="health"]');await p.click('[data-go="vitals"]');
 await p.evaluate(()=>document.querySelector('.vt[data-vk="hrv"]').scrollIntoView({block:'center'}));await p.waitForTimeout(150);
 let [x,y]=await box('.vt[data-vk="hrv"] .vt-chart',.5,.5);await p.mouse.move(x,y);assert.match(await p.textContent('.vt[data-vk="hrv"] .vt-foot'),/ms/,'hover reads tile');
 await p.mouse.move(2,2);assert.match(await p.textContent('.vt[data-vk="hrv"] .vt-foot'),/avg/,'leave restores tile');
 [x,y]=await box('.vt[data-vk="restingHR"] .vt-chart',.2,.5);await slide(x,y,x+60);assert.match(await p.textContent('.vt[data-vk="restingHR"] .vt-foot'),/bpm/);assert.equal(await p.isVisible('#sheet'),false,'slide does not open');
 [x,y]=await box('.vt[data-vk="hrv"]',.5,.2);await p.touchscreen.tap(x,y);await p.waitForSelector('#vdSvg');await p.waitForTimeout(600);
 [x,y]=await box('#vdHit',.3,.5);await p.touchscreen.tap(x,y);assert.equal(await p.getAttribute('#vdBub','hidden'),null);const b1=await p.textContent('#vdBub');assert.match(b1,/ms/);
 await slide(x,y,x+120);assert.notEqual(await p.textContent('#vdBub'),b1,'slide moves the bubble');await p.click('#vdOk');await p.waitForTimeout(300);
 await p.evaluate(()=>scrollTo(0,0));[x,y]=await box('.rbars',.1,.7);await slide(x,y,x+150);assert.match(await p.textContent('#rbTip'),/HRV/);
 await p.click('[data-go="sleep"]');await p.evaluate(()=>document.querySelector('#sch').scrollIntoView({block:'center'}));await p.waitForTimeout(100);
 const s0=await sig('#sch');[x,y]=await box('#sch',.4,.5);await p.touchscreen.tap(x,y);assert.notEqual(await sig('#sch'),s0,'sleep bars react to tap');
 await p.click('[data-go="body"]');await p.evaluate(()=>document.querySelector('#wch').scrollIntoView({block:'center'}));await p.waitForTimeout(100);
 const w0=await sig('#wch');[x,y]=await box('#wch',.5,.5);await p.mouse.move(x,y);assert.notEqual(await sig('#wch'),w0,'weight chart reacts to hover');
 // charts are drawn at the size shown, so text and dots are never stretched, and redrawn when the phone turns
 const even=async where=>{const l=await p.evaluate(()=>[...document.querySelectorAll('canvas')].filter(c=>c.clientWidth).map(c=>({id:c.id,x:c.width/c.clientWidth,y:c.height/c.clientHeight,d:devicePixelRatio})));assert.ok(l.length,where+' has charts');for(const c of l){assert.ok(Math.abs(c.x-c.y)<.02,`${where} #${c.id} is stretched ${c.x}/${c.y}`);assert.ok(c.x>=c.d-.02,`${where} #${c.id} is blurry`)}};
 for(const[w,h]of[[390,844],[844,390],[320,568],[1280,860]]){await p.setViewportSize({width:w,height:h});await p.waitForTimeout(250);await even('body '+w)}
 await p.setViewportSize({width:390,height:844});await p.click('[data-go="sleep"]');await p.waitForTimeout(200);await even('sleep 390');
 assert.deepEqual(errs,[]);console.log('PASS: hover/touch reading on tiles, detail chart, recovery bars and canvas charts');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
