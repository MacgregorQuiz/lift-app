// Recovery-aware workout selection and in-workout adjustment. Synthetic data only.
// Run with the site served at LIFT_URL (default http://127.0.0.1:8000).
const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
 let health={updated:null,days:[]};await c.route('**/health.json*',r=>r.fulfill({contentType:'application/json',body:JSON.stringify(health)}));
 await p.goto(process.env.LIFT_URL||'http://127.0.0.1:8000/');await p.waitForFunction(()=>window.LIFT&&!document.querySelector('nav button[disabled]'));
 const ev=fn=>p.evaluate(fn);
 await ev(()=>{window.__log=(name,h)=>{const S=LIFT.S,d=S.days.find(x=>x.name===name);const t=Date.now()-h*36e5;S.sessions.push({id:'x'+Math.random(),date:t-36e5,end:t,dayId:d.id,dayName:d.name,entries:d.exercises.map(e=>({exId:e.id,name:e.name,muscle:e.muscle,compound:e.compound,min:e.min,max:e.max,inc:e.inc,sets:[...Array(Number(e.sets)||2)].map(()=>({w:50,r:e.min,rir:'2',done:true}))}))})}});
 // program order is kept when its muscles are fresh
 let r=await ev(()=>{LIFT.S.sessions=[];__log('Upper A',22);const k=Recovery.pick();return{day:k.day.name,sw:k.switched}});
 assert.deepEqual(r,{day:'Lower A',sw:false});
 // legs worked hard yesterday (hockey) -> the planned lower day is swapped for an upper day, with a reason
 r=await ev(()=>{LIFT.S.sessions=[];__log('Lower B',100);__log('Upper A',75);LIFT.S.acts=[{id:'h',date:Date.now()-20*36e5,type:'Hockey',min:75,eff:2,kcal:900}];const k=Recovery.pick();return{day:k.day.name,sw:k.switched,from:k.from&&k.from.name,why:k.why}});
 assert.equal(r.sw,true);assert.equal(r.from,'Lower A');assert.match(r.day,/Upper/);assert.match(r.why,/quads/);
 // Train screen explains the switch and links to the recovery sheet
 await ev(()=>save());await p.click('nav [data-v="home"]');assert.match(await p.textContent('.why-pick'),/Switched for recovery/);
 await p.click('#mrGo');await p.waitForSelector('.mr-row');assert.equal(await p.locator('.mr-row').count(),10);await p.click('#mrOk');
 // a muscle worked yesterday loses one set when the workout starts
 await ev(()=>{LIFT.S.acts=[];LIFT.S.sessions=[];__log('Upper A',20);save()});
 await p.evaluate(()=>startWorkout(LIFT.S.days.find(d=>d.name==='Upper B')));
 r=await ev(()=>LIFT.S.active.entries.filter(e=>e.recoveryNote).map(e=>e.muscle));assert.ok(r.includes('Chest')||r.includes('Back'),'recovering muscle trimmed');
 const planned=await ev(()=>{const d=LIFT.S.days.find(x=>x.name==='Upper B');const e=LIFT.S.active.entries.find(q=>q.recoveryNote);return Number(d.exercises.find(x=>x.name===e.name).sets)-e.sets.length});assert.equal(planned,1);
 await ev(()=>{LIFT.S.active=null;save()});
 // a leg day must not mark back as worked: no back trim, no back source, back fully recovered
 r=await ev(()=>{LIFT.S.sessions=[];__log('Lower A',2);const F=Recovery.fatigue();startWorkout(LIFT.S.days.find(d=>d.name==='Upper B'));return{back:F.Back,notes:LIFT.S.active.entries.filter(e=>e.recoveryNote).map(e=>e.muscle)}});
 assert.equal(r.back.fresh,100);assert.equal(r.back.last,null);assert.deepEqual(r.notes,[]);await ev(()=>{LIFT.S.active=null;save()});
 // the trim note names where the fatigue came from
 r=await ev(()=>{LIFT.S.sessions=[];__log('Upper A',30);startWorkout(LIFT.S.days.find(d=>d.name==='Upper B'));return LIFT.S.active.entries.filter(e=>e.muscle==='Back'&&e.recoveryNote).map(e=>e.recoveryNote)});
 assert.ok(r.length>0);assert.match(r[0],/^Back: \d+ hard sets in Upper A, (today|yesterday) · one set fewer$/);await ev(()=>{LIFT.S.active=null;save()});
 // indirect help alone never trims (biceps from back work), and sets that weren't logged don't count
 r=await ev(()=>{LIFT.S.sessions=[];__log('Upper A',20);const s=LIFT.S.sessions[0];s.entries.forEach(e=>{if(e.muscle==='Biceps')e.sets.forEach(x=>x.done=false)});const F=Recovery.fatigue();return{bic:F.Biceps,rec:Recovery.recovering(F.Biceps)}});
 assert.equal(r.rec,false);assert.ok(r.bic.src.every(s=>s.kind==='assist'));
 // starting by accident: Cancel until a set is logged, and cancelling saves nothing
 await ev(()=>{LIFT.S.sessions=[];save()});await p.click('nav [data-v="home"]');await p.click('#start');await p.waitForSelector('#gmLog');
 assert.equal(await p.textContent('#fin'),'Cancel');await p.click('#fin');
 assert.equal(await ev(()=>!!LIFT.S.active),false);assert.equal(await ev(()=>LIFT.S.sessions.length),0);
 assert.deepEqual(errs,[]);console.log('PASS: recovery-aware pick, switch explanation, recovery sheet, set trimming, direct-only trims with sources, cancel saves nothing');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
