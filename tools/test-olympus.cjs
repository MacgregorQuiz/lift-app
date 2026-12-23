// Glory, levels, labours, statue unlocks and the unveiling. Same setup as the other browser tests.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const p=await (await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'})).newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  await p.route('**/health.json*',r=>r.fulfill({contentType:'application/json',body:'{"updated":null,"days":[]}'}));
  const missing=[];p.on('response',r=>{if(r.status()>=400&&r.url().includes('/statues/'))missing.push(r.url())});
  await p.goto(process.env.LIFT_URL||'http://127.0.0.1:8000/');
  await p.waitForFunction(()=>window.LIFT&&storageReady&&!document.querySelector('#tabs button[disabled]'));
  const helpers=()=>p.evaluate(()=>{
   const monday=ymd(weekStart(Date.now()-21*864e5));
   window.at=(day,h=18)=>ymdToT(addDays(monday,day))+h*36e5;
   window.lift=(id,day,sets,x={})=>({id,date:at(day,x.h),end:at(day,x.h)+36e5,dayId:'d'+id,dayName:'Day',entries:[{name:x.name||'Chest press',muscle:x.muscle||'Chest',compound:true,min:6,max:10,inc:5,equipment:x.eq||'machine',basis:x.basis||'total',notes:x.notes||'',sets:sets.map(([w,r])=>({w,r,rir:'2',done:true}))}]});
   window.tally=(sessions,more=()=>{},fresh=true)=>{if(fresh)localStorage.removeItem('lift.olympus');S.sessions=sessions;S.food={};S.manual={};S.goals.lifts=4;S.goals.protein=150;S.goals.sleep=8;more();MEMO.clear();const s=Olympus.state();return{glory:s.glory,level:s.level,...s.c,tiers:Object.fromEntries(s.gods.map(g=>[g.id,g.tier]))}};
  });

  await helpers();

  // ---- levels ----
  assert.deepEqual(await p.evaluate(()=>[0,299,300,899,900,1500].map(Olympus.levelOf)),[1,1,2,2,3,3]);
  assert.ok(await p.evaluate(()=>[...Array(60)].every((_,i)=>Olympus.levelOf(Olympus.floor(i+1))===i+1&&(i<1||Olympus.levelOf(Olympus.floor(i+1)-1)===i))),'every level starts exactly at its threshold');
  assert.deepEqual(await p.evaluate(()=>[1,4,9,14,40,49].map(Olympus.roman)),['I','IV','IX','XIV','XL','XLIX']);

  // ---- glory from real training only ----
  const g=await p.evaluate(()=>({
   none:tally([]),
   one:tally([lift('a',0,[[100,8],[100,8]])]),
   record:tally([lift('a',0,[[100,8]]),lift('b',1,[[105,8]])]),
   same:tally([lift('a',0,[[100,8]]),lift('b',1,[[100,8]])]),
   body:tally([lift('a',0,[[0,8]],{eq:'bodyweight',basis:'bodyweight'}),lift('b',1,[[0,12]],{eq:'bodyweight',basis:'bodyweight'})]),
   help:tally([lift('a',0,[[80,8]],{notes:'80 lb assistance'}),lift('b',1,[[90,8]],{notes:'90 lb assistance'})]),
   marathon:tally([lift('a',0,Array(60).fill([50,8]))]),
   twice:tally([lift('a',0,[[100,8]]),lift('b',0,[[100,8]],{h:20})]),
   legacy:tally([(()=>{const s=lift('a',0,[[80,8]]);s.entries[0].note='dumbbell';return s})(),lift('b',1,[[100,8]])]),
   wasHelped:tally([lift('a',0,[[80,8]],{notes:'80 lb assistance'}),lift('b',1,[[90,8]]),lift('c',2,[[100,8]])]),
   odd:tally([{id:'x',date:at(0)},{id:'y',date:'?',entries:[]},{id:'z',date:at(1),entries:[null,{sets:[{w:5,r:5,done:true}]},{name:'Row',equipment:'machine'}]},lift('b',2,[[100,8]])],()=>{S.food[ymd(at(0))]=[null];S.food.bad=null;S.manual[ymd(at(0))]={}}),
   undone:tally([(()=>{const s=lift('a',0,[[100,8]]);s.entries[0].sets[0].done=false;return s})()]),
   future:tally([{...lift('a',0,[[100,8]]),date:Date.now()+9e8}])}));
  assert.equal(g.none.glory,0);assert.ok(Object.values(g.none.tiers).every(t=>t===0),'a new user has no statues');
  assert.equal(g.one.glory,110);assert.equal(g.one.records,0,'a first visit is a baseline');assert.equal(g.one.tiers.hermes,1);assert.equal(g.one.tiers.nike,0);
  assert.equal(g.record.glory,260);assert.equal(g.record.tiers.nike,1);
  assert.equal(g.same.records,0);assert.equal(g.body.records,0);assert.equal(g.help.records,0,'more assistance is not a record');
  assert.equal(g.marathon.glory,200,'sets past 20 earn nothing extra');
  assert.equal(g.twice.glory,110,'a second workout that day earns its sets only');
  assert.equal(g.marathon.sets,20,'or count towards a statue');assert.equal(g.twice.workouts,1);
  assert.equal(g.legacy.records,0,'a note naming other equipment is not a baseline');assert.equal(g.wasHelped.records,0,'assisted history is not comparable');
  assert.equal(g.odd.workouts,1,'broken old rows are skipped');
  assert.equal(g.undone.workouts,0);assert.equal(g.future.workouts,0);

  // ---- labours: three days is the bar, and a higher goal never takes a week back ----
  const w=await p.evaluate(()=>{const wk=[0,2,4].map(d=>lift('w'+d,d,[[100,8]]));
   const fuel=n=>()=>{for(let i=0;i<n;i++)S.food[ymd(at(i))]=[{label:'x',k:1,p:150}];for(let i=0;i<n;i++)S.manual[ymd(at(i))]={sleep:7.8}};
   return{three:tally(wk),more:tally(wk,()=>S.goals.lifts=6),two:tally(wk.slice(0,2)),low:tally(wk.slice(0,2),()=>S.goals.lifts=2),fed:tally(wk,fuel(5)),short:tally(wk,fuel(4))}});
  assert.equal(w.three.labours,1);assert.equal(w.more.glory,w.three.glory);assert.equal(w.two.labours,0);assert.equal(w.low.labours,1);
  assert.equal(w.fed.labours,3);
  // raising goals later keeps what was earned; the change is noted from today on
  const later=await p.evaluate(()=>{const wk=[0,2].map(d=>lift('w'+d,d,[[100,8]])),food=()=>{for(let i=0;i<5;i++)S.food[ymd(at(i))]=[{label:'x',k:1,p:150}]};
   const a=tally(wk,()=>{food();S.goals.lifts=2}),b=tally(wk,()=>{food();S.goals.lifts=5;S.goals.protein=200},false);return[a.glory,b.glory,b.labours]});
  assert.equal(later[1],later[0]);assert.equal(later[2],2);
  // a year-old night leaving the Health archive still counts, but a night corrected inside it does not
  const nights=await p.evaluate(()=>{const set=(from,h=8)=>()=>{H.days=[0,1,2,3,4,5].slice(from).map(i=>({date:ymd(at(i)),sleepHours:h}))};
   const a=tally([],set(0)),b=tally([],set(1),false),c=tally([],set(1,5),false),d=tally([],()=>{H.days=[]},false);H.days=[];return[a.rest,b.rest,c.rest,d.rest]});
  assert.deepEqual(nights,[6,6,1,0]);assert.equal(w.fed.glory-w.three.glory,150);assert.equal(w.short.labours,1);

  // ---- statues: art exists, every threshold rises, sources are named ----
  assert.deepEqual(await p.evaluate(async()=>{const bad=[];for(const x of Olympus.GODS){const i=new Image();i.src=`statues/${x.id}.webp`;await i.decode().catch(()=>bad.push(x.id));if(!(x.at[0]<x.at[1]))bad.push(x.id+' order')}return bad}),[]);
  assert.ok(await p.evaluate(()=>Olympus.QUOTES.every(q=>q.length===3&&q[1].length>4&&q[2].length>20)&&new Set(Olympus.QUOTES.map(q=>q[0])).size===Olympus.QUOTES.length));
  assert.ok(await p.evaluate(()=>[...Array(40)].every((_,i)=>Olympus.quote('',addDays(ymd(),i-20)))),'every day has a quote');

  // ---- past training counts, and waits to be unveiled ----
  await p.evaluate(()=>{tally([lift('a',0,[[100,8]]),lift('b',2,[[110,8]])]);save();go('today')});
  assert.match(await p.innerText('.olym'),/2 statues are ready to unveil/);
  await p.click('#olGo');assert.equal(await p.locator('.hall button').count(),12);assert.equal(await p.locator('.hall .ready').count(),2);
  await p.click('#olUn');assert.match(await p.innerText('#sheet'),/Hermes/);await p.click('#unNext');
  assert.match(await p.innerText('#sheet'),/Nike/);await p.waitForTimeout(1900);await p.click('#unNext');await p.waitForFunction(()=>!document.querySelector('.sheet'));
  assert.equal(await p.locator('.hall .ready').count(),0);assert.equal(await p.locator('.hall .t1').count(),2);
  await p.click('.hall button:nth-child(12)');assert.match(await p.innerText('#sheet'),/Reach level 12/);await p.click('#godOk');
  assert.equal(await p.evaluate(()=>JSON.stringify(S).includes('olympus')),false,'nothing is added to saved or synced data');

  // ---- closing an unveiling early keeps the rest waiting ----
  await p.evaluate(()=>{localStorage.removeItem('lift.olympus');go('olympus')});await p.click('#olUn');await p.keyboard.press('Escape');
  assert.equal(await p.locator('.hall .ready').count(),1);

  // focus returns to the redrawn button
  assert.equal(await p.evaluate(()=>new Promise(r=>setTimeout(()=>r(document.activeElement?.dataset.god),50))),'0');
  // a statue lost while another is being unveiled is not marked as seen
  await p.evaluate(()=>{tally([lift('a',0,[[100,8]]),lift('b',2,[[110,8]])]);save();go('olympus')});await p.click('#olUn');
  await p.evaluate(()=>{S.sessions.pop();save()});await p.click('#unAll');
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('lift.olympus')).seen.nike),undefined);
  // the light behind the statue never adds scrolling
  await p.evaluate(()=>{localStorage.removeItem('lift.olympus');go('olympus')});await p.click('#olUn');await p.waitForTimeout(1500);
  assert.equal(await p.evaluate(()=>{const s=document.querySelector('.unveil');return s.scrollHeight-s.clientHeight}),0);await p.keyboard.press('Escape');
  // a new day refreshes the week without needing a save
  assert.equal(await p.evaluate(()=>{const a=Olympus.state(),real=Date.now;Date.now=()=>real()+8*864e5;const D=window.ymd;const b=Olympus.state();Date.now=real;return a===b}),await p.evaluate(()=>{const real=Date.now,t=ymd();Date.now=()=>real()+8*864e5;const same=ymd()===t;Date.now=real;return same}));

  // ---- the app works without the game layer ----
  await p.evaluate(()=>{window._s=Olympus.state;window._c=Olympus.card;Olympus.state=Olympus.card=()=>{throw new Error('broken')};S.sessions=[];startWorkout(S.days.find(d=>d.exercises.length));Object.assign(S.active.entries[0].sets[0],{w:50,r:8,rir:'2',done:true});finishWorkout()});
  assert.equal(await p.evaluate(()=>S.sessions.length),1,'the workout is saved');assert.equal(await p.locator('#sdone').count(),1);
  await p.click('#sdone');await p.evaluate(()=>{Olympus.state=window._s;Olympus.card=window._c});

  // ---- finishing a workout shows what it earned ----
  await p.evaluate(()=>{tally([]);localStorage.removeItem('lift.olympus');save();startWorkout(S.days.find(d=>d.exercises.length));const e=S.active.entries[0];Object.assign(e.sets[0],{w:50,r:8,rir:'2',done:true});finishWorkout()});
  assert.match(await p.innerText('.earned'),/\+105 glory[\s\S]*Awake[\s\S]*Unveil Hermes/);assert.equal(await p.locator('#sheet .quote').count(),1);
  await p.click('#sUn');assert.match(await p.innerText('#sheet'),/Hermes/);await p.waitForTimeout(1900);await p.click('#unNext');
  assert.equal(await p.innerText('#title'),'Olympus');
  // deleting the workout takes the statue back
  assert.equal(await p.evaluate(()=>{S.sessions=[];save();go('olympus');return document.querySelectorAll('.hall .t0').length}),12);

  // ---- a quote in every rest, in gym mode and in the list ----
  await p.evaluate(()=>{S.active=null;S.settings.gymMode=true;startWorkout(S.days.find(d=>d.exercises.length));Object.assign(S.active.entries[0].sets[0],{w:50,r:8});save();render()});
  await p.click('#gmLog');const first=await p.innerText('#timerQuote');assert.ok(first.length>20);
  const box=await p.evaluate(()=>{const q=document.querySelector('#timerQuote').getBoundingClientRect(),l=document.querySelector('#gmLog').getBoundingClientRect(),s=document.querySelector('.gm-step button').getBoundingClientRect();return{h:q.height,clear:s.bottom<=l.top}});
  assert.ok(box.h>=44&&box.h<=50&&box.clear,'two lines, a full tap target, and the weight buttons stay clear of Log');
  await p.reload();await p.waitForFunction(()=>window.LIFT&&storageReady&&!document.querySelector('#timer').classList.contains('hidden'));
  assert.equal(await p.innerText('#timerQuote'),first,'a reload keeps the same quote');
  await p.click('#timerQuote');assert.ok((await p.innerText('#sheet .lore')).length>20);assert.match(await p.innerText('#rqBack'),/Back · \d:\d\d left/);
  await p.click('#rqMore');await p.waitForTimeout(300);assert.notEqual(await p.innerText('#timerQuote'),first);
  await p.evaluate(()=>stopTimer());await p.waitForFunction(()=>/Rest is over/.test(document.querySelector('#rqBack').textContent));await p.click('#rqBack');
  assert.equal(await p.evaluate(()=>{const s=new Set();for(let i=0;i<Olympus.QUOTES.length+3;i++){Olympus.nextRest();s.add(Olympus.restQuote()[0])}return s.size-Olympus.QUOTES.length}),3,'every quote comes up before any repeats');await helpers();
  await p.evaluate(()=>{S.active=null;stopTimer();save();go('today')});

  // ---- a small phone, with motion off ----
  await p.emulateMedia({reducedMotion:'reduce'});await p.setViewportSize({width:320,height:640});
  assert.equal(await p.evaluate(()=>{go('olympus');return document.documentElement.scrollWidth-innerWidth}),0);
  await p.evaluate(()=>{tally([lift('a',0,[[100,8]])]);localStorage.removeItem('lift.olympus');go('olympus')});await p.click('#olUn');
  await p.locator('#unNext').scrollIntoViewIfNeeded();assert.ok(await p.evaluate(()=>{const r=document.querySelector('#unNext').getBoundingClientRect();return r.bottom<=innerHeight&&r.top>=0}),'the button is reachable on a short screen');
  assert.deepEqual(missing,[]);assert.deepEqual(errors,[]);
  console.log('PASS: glory, levels, labours, statues, unveiling, finish flow, quotes');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
