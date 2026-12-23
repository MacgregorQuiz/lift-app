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
 // the review measures a week against the program, and warm-ups cover each newly trained muscle
 const plan=await p.evaluate(()=>{const S=LIFT.S;WorkoutPlan.switchTo(S,'field4',TEMPLATES.field4);S.active=null;S.plan.length='full';
  const ws=addDays(ymd(weekStart()),-7);for(let i=0;i<7;i++)S.food[addDays(ws,i)]=[{t:1,label:'x',k:2800,p:300}];
  const log=(cut,edit=()=>{})=>{S.sessions=[];S.days.forEach((d,i)=>{S.active=null;startWorkout(d);const w=S.active,at=new Date(addDays(ws,[0,1,3,5][i])+'T18:00').getTime();S.active=null;
    w.date=at;w.end=at+36e5;w.entries=w.entries.filter(e=>!e.optionalAccessory&&e.name!==cut);w.entries.forEach(e=>e.sets.forEach(s=>Object.assign(s,{w:50,r:e.min,rir:'2',done:true})));edit(w);S.sessions.push(w)});MEMO.clear();const w=Review.week(1);w.sleepN=0;return Review.focus(w)};
  const full=log(),missed=log('Leg press'),foreign=log('Leg press',w=>delete w.asked);
  S.sessions=[];S.plan.length='30';const short=log();S.plan.length='full';MEMO.clear();const wk=Review.week(1);wk.sleepN=0;const later=Review.focus(wk);S.active=null;
  const W={entries:['Leg press','Romanian deadlift','Goblet squat','Preacher curl'].map((name,i)=>({name,compound:i<3,muscle:['Quads','Hamstrings','Quads','Biceps'][i],equipment:'machine',basis:'stack',inc:5,min:8,max:12,sets:[{w:100,r:8,done:false}]}))};
  const kinds=list=>W.entries.map((_,i)=>warmKind(W,i,list));const before=kinds(true);W.entries[0].sets[0].done=true;const after=kinds(false);
  const t={sets:[{w:100,r:8}]};
  const tx=(e,st)=>warmups(e,st,'full').replace(/<[^>]*>/g,'');const lift=W.entries[1];lift.sets[0].w=60;const today60=tx(lift,t);
  const helped=tx(lift,{...t,status:'manual'}),noted=tx(lift,{...t,last:{notes:'80 lb assistance'}}),bar=tx({...lift,name:'Bench press',equipment:'barbell',basis:'total',sets:[{w:45}]},{sets:[{w:45}]});lift.sets[0].w=100;
  const iso={entries:[{name:'Curl',muscle:'Quads',sets:[{done:true}]},{name:'Leg press',compound:true,muscle:'Quads',sets:[{done:false}]}]};
  return{full,missed,foreign,short,later,today60,helped,noted,bar,iso:warmKind(iso,1),before,after,text:['full','short',''].map(k=>warmups(W.entries[1],t,k).replace(/<[^>]*>/g,''))}});
 assert.notEqual(plan.full[0],'Program','finishing the required plan never asks for more sets');
 assert.equal(plan.missed[1],'Finish your quads sets');assert.match(plan.missed[2],/Quads: 2 of 4 planned/);
 assert.notEqual(plan.foreign[0],'Program','a workout with no record of its plan is not judged');
 assert.notEqual(plan.short[0],'Program');assert.notEqual(plan.later[0],'Program','switching to a longer session afterwards does not rewrite last week');
 assert.match(plan.today60,/30×10 → 40×6 → 50×3/,'the ramp follows today’s weight');assert.match(plan.helped,/easier variation/);assert.match(plan.noted,/easier variation/);assert.match(plan.bar,/something lighter/);assert.equal(plan.iso,'full');
 assert.deepEqual(plan.before,['full','short','','']);assert.deepEqual(plan.after,['','short','','']);
 assert.match(plan.text[0],/50×10 → 70×6 → 85×3/);assert.match(plan.text[1],/50×8 → 75×4/);assert.equal(plan.text[2],'');
 assert.deepEqual(errs,[]);console.log('PASS: weekly review, plan comparison, warm-ups, day-late readiness, quiet sync card, workout comparison, form link');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
