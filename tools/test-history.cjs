// History log: weekly groups, compact rows, expand, per-exercise history, edit, delete, gym-mode History button.
// Run with the site served at LIFT_URL (default http://127.0.0.1:8000).
const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
 await c.route('**/health.json*',r=>r.fulfill({contentType:'application/json',body:'{"updated":null,"days":[]}'}));
 await p.goto(process.env.LIFT_URL||'http://127.0.0.1:8000/');await p.waitForFunction(()=>window.LIFT&&!document.querySelector('nav button[disabled]'));
 await p.evaluate(()=>{const S=LIFT.S,day=864e5,now=Date.now();let w=0;for(let i=30;i>=1;i-=2){const d=S.days[w%S.days.length];w++;
  S.sessions.push({id:'s'+i,date:now-i*day,dayId:d.id,dayName:d.name,end:now-i*day+3e6,entries:d.exercises.map((e,k)=>({exId:e.id,name:e.name,muscle:e.muscle,compound:e.compound,min:e.min,max:e.max,inc:e.inc,equipment:e.equipment,basis:e.basis,sets:[...Array(Number(e.sets)||2)].map(()=>({w:40+k*5+w*2,r:e.min+1,rir:'2',done:true}))}))})}
  S.acts.push({id:'a1',date:now-2*day,type:'Hockey',min:60,eff:2,kcal:700});localStorage.setItem('lift.v1',JSON.stringify(Object.assign(S,{mt:Date.now()})))});
 await p.reload();await p.waitForFunction(()=>window.LIFT&&!document.querySelector('nav button[disabled]'));
 await p.click('nav [data-v="home"]');await p.click('[data-go="history"]');
 assert.ok(await p.locator('.wl-wk').count()>=4);assert.match(await p.textContent('#view'),/Hockey/);
 assert.equal(await p.locator('.wl-detail').count(),0,'rows start collapsed');
 await p.click('.wl-tog >> nth=0');assert.ok(await p.locator('.wl-detail .wl-ex').count()>2);
 await p.click('.wl-detail .wl-ex >> nth=0');await p.waitForSelector('#whOk');assert.ok(await p.locator('#sheet .kv').count()>=2);await p.click('#whOk');
 await p.click('.wl-detail .ed');await p.waitForSelector('#fin');assert.equal(await p.textContent('#fin'),'Save');await p.click('#fin');await p.waitForSelector('.wl-wk');
 const n=await p.evaluate(()=>LIFT.S.sessions.length);if(!(await p.locator('.wl-detail').count()))await p.click('.wl-tog >> nth=0');await p.click('.wl-detail .del');
 assert.equal(await p.evaluate(()=>LIFT.S.sessions.length),n-1);
 await p.click('[data-go="home"]');await p.click('#start');await p.click('[data-ghist]');await p.waitForSelector('#whOk');
 assert.deepEqual(errs,[]);console.log('PASS: history log, exercise history, edit/delete, gym-mode history');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
