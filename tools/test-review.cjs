// Weekly review, day-late readiness, quiet sync card, workout comparison and form link. Synthetic data only.
// Run with the site served at LIFT_URL (default http://127.0.0.1:8000).
const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
 const now=Date.now(),key=t=>new Date(t).toLocaleDateString('en-CA');
 // exporter one day behind: newest reading is yesterday
 const days=[...Array(30)].map((_,i)=>{const d=key(now-(30-i)*864e5);return{date:d,sleepHours:7.6+(i%3)*.2,hrv:60+(i%5),restingHR:52-(i%2),steps:7000,activeKcal:300}});
 await c.route('**/health.json*',r=>r.fulfill({contentType:'application/json',body:JSON.stringify({updated:new Date(now-2*36e5).toISOString(),days})}));
 await p.goto(process.env.LIFT_URL||'http://127.0.0.1:8000/');await p.waitForFunction(()=>window.LIFT&&!document.querySelector('nav button[disabled]'));
 await p.evaluate(()=>{const S=LIFT.S,day=864e5,now=Date.now();let w=0;for(let i=20;i>=1;i--){if(i%2)continue;const d=S.days[w%S.days.length];w++;
  S.sessions.push({id:'s'+i,date:now-i*day,dayId:d.id,dayName:d.name,end:now-i*day+3e6,entries:d.exercises.map((e,k)=>({exId:e.id,name:e.name,muscle:e.muscle,compound:e.compound,min:e.min,max:e.max,inc:e.inc,equipment:e.equipment,basis:e.basis,sets:[...Array(Number(e.sets)||2)].map(()=>({w:40+k*5+w*2,r:e.min+1,rir:'2',done:true}))}))})}
  localStorage.setItem('lift.v1',JSON.stringify(Object.assign(S,{mt:Date.now()})))});
 await p.reload();await p.waitForFunction(()=>window.LIFT&&!document.querySelector('nav button[disabled]')&&LIFT.H.days.length>20);
 const r=await p.evaluate(()=>trainingReadiness());assert.notEqual(r.level,'unknown');assert.match(r.reasons[0],/newest your exporter has sent/);
 assert.equal(await p.locator('#view .health-connection').count(),0,'no sync card when only a day behind');
 await p.click('#rvGo');await p.waitForSelector('.rv-focus');
 const partial=await p.evaluate(()=>new Date().getDay()!==0);
 assert.equal(await p.locator('.rv-score').count(),partial?0:1,'unfinished weeks are not graded');
 await p.click('[data-rv="1"]');await p.waitForSelector('.rv-score');assert.match(await p.textContent('#sheet h3'),/Last week/);
 const w=await p.evaluate(()=>{const x=Review.week(1);return{lifts:x.lifts,sets:x.sets,f:Review.focus(x)}});assert.ok(w.lifts>=1&&w.sets>0&&w.f[1].length>0);
 await p.click('#rvOk');
 await p.click('nav [data-v="home"]');await p.click('#start');await p.waitForSelector('#gmLog');
 assert.match(await p.getAttribute('.gm-form','href'),/youtube\.com\/results\?search_query=/);
 const n=await p.evaluate(()=>LIFT.S.active.entries[0].sets.length);for(let i=0;i<n;i++)await p.click('#gmLog');
 await p.click('#fin');await p.waitForSelector('#sdone');assert.match(await p.textContent('.sum-cmp'),/stronger/);
 assert.deepEqual(errs,[]);console.log('PASS: weekly review, day-late readiness, quiet sync card, workout comparison, form link');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
