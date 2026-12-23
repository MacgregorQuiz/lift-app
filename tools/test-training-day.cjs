// Synthetic local data and intercepted AI requests only.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},timezoneId:'America/Toronto',serviceWorkers:'block'});
  const errors=[],requests=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(6000);
  await p.route('**/health.json*',r=>r.fulfill({json:{updated:null,days:[]}}));
  await p.route('https://api.anthropic.com/**',async r=>{
   requests.push(JSON.parse(r.request().postDataJSON().messages[0].content));
   await r.fulfill({json:{content:[{type:'text',text:JSON.stringify({summary:'<b>Test</b>',observations:['Check form'],questions:[]})}]}});
  });
  // Friday to Sunday includes the spring daylight-saving transition.
  await p.clock.setFixedTime(new Date('2026-03-08T04:30Z'));
  await p.goto(process.env.LIFT_URL||'http://127.0.0.1:8000/');
  await p.waitForFunction(()=>window.LIFT&&storageReady);
  await p.evaluate(()=>{
   const press={...S.days[0].exercises[0],sets:3}, squat={...S.days[1].exercises[0],sets:3};
   S.days=[{id:'a',name:'Upper',exercises:[press]},{id:'b',name:'Lower',exercises:[squat]}];
   S.plan.days.fill(1);
   S.sessions=[{id:'old',dayId:'a',dayName:'Upper',date:Date.now()-7*864e5,entries:[
    {...press,notes:'private example',plannedSetCount:3,sets:[10,9,8].map((r,i)=>({w:40,r,rir:i===1?1:2,done:true}))}]}];
   S.acts=[{type:'Hockey',min:90,eff:2,date:Date.now()}];
   save();go('today')
  });
  assert.ok(await p.evaluate(()=>Recovery.fatigue().Quads.fresh<30),'an activity just logged already contributes');
  await p.evaluate(()=>{
   const s=structuredClone(S.sessions[0]);s.id='recent';s.date=Date.now()-36e5;s.entries[0].sets=s.entries[0].sets.slice(0,1);
   S.sessions.push(s);go('today')
  });
  assert.match(await p.innerText('#tStart'),/review workout/i);
  await p.clock.setFixedTime(new Date('2026-03-08T07:30Z'));
  await p.evaluate(()=>refreshTrainingDay());
  assert.equal(await p.evaluate(()=>TrainingDay.selection().mode),'rest');
  assert.equal(await p.evaluate(()=>LIFT.nextDay().id),'b','yesterday excluded even when an alternative is more fatigued');
  await p.evaluate(()=>{S.days=S.days.slice(0,1);go('today')});
  assert.equal(await p.evaluate(()=>Recovery.pick().rest),true);
  await p.click('#tStart');
  assert.match(await p.innerText('#start'),/repeat anyway/i);
  p.once('dialog',d=>d.dismiss());await p.click('#start');
  assert.equal(await p.evaluate(()=>!!S.active),false);
  await p.evaluate(()=>{
   S.sessions.pop();S.acts=[];
   S.days.push({id:'blank',name:'Empty',exercises:[]});
   S.sessions.push({...S.sessions[0],id:'empty',date:Date.now()-60000,entries:[]});
   save();go('today')
  });
  assert.equal(await p.evaluate(()=>Recovery.pick().day.id),'a');
  assert.match(await p.innerText('.day-focus'),/10 \/ 9 \/ 9/);
  for(const width of [320,390,768]){
   await p.setViewportSize({width,height:844});
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  const times=await p.evaluate(()=>['2026-03-08T10:59Z','2026-03-08T11:00Z','2026-03-09T10:00Z','2026-03-10T02:00Z'].map(t=>GymHours.slot(new Date(t)).within));
  assert.deepEqual(times,[false,true,true,false]);
  await p.setViewportSize({width:320,height:780});
  await p.click('.club summary');await p.click('[data-crowd=Busy]');
  assert.match(await p.innerText('[data-visits]'),/1 busy/);
  await p.click('[data-crowd=Quiet]');
  assert.doesNotMatch(await p.innerText('[data-visits]'),/busy/);
  assert.doesNotMatch(await p.evaluate(()=>JSON.stringify(sanitizedCloudState())),/Quiet|Busy/);
  await p.click('#tStart');
  assert.deepEqual(await p.evaluate(()=>S.active.entries[0].sets.map(s=>s.r)),[10,9,9]);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'gym mode fits narrow screens');
  await p.evaluate(()=>{localStorage.setItem('lift.ai','mock');S.active.entries[0].sets[2].w=30});
  await p.fill('#gmW','35');await p.click('[data-grir="1"]');await p.click('#gmLog');
  assert.deepEqual(await p.evaluate(()=>S.active.entries[0].sets.map(s=>s.w)),[35,35,30]);
  const before=await p.evaluate(()=>JSON.stringify(S.active));
  await p.click('[data-ai-insights]');
  assert.equal(requests.length,0);
  await p.fill('#aiQuestion','Should I rest longer?');
  await p.click('#aiExplain');await p.waitForSelector('#aiInsightResult h3');
  assert.equal(await p.locator('#aiInsightResult b').count(),0);
  assert.equal(requests[0].question,'Should I rest longer?');
  assert.equal(requests[0].session.lifts[0].sets[0].logged,true);
  assert.equal(requests[0].session.lifts[0].sets[1].logged,false);
  assert.doesNotMatch(JSON.stringify(requests[0]),/private example|Quiet|health|readiness/);
  await p.check('#aiNotes');await p.click('#aiExplain');await p.waitForFunction(()=>!document.querySelector('#aiExplain').disabled);
  assert.match(JSON.stringify(requests[1]),/private example/);
  await p.click('#coachClose');
  assert.equal(await p.evaluate(()=>JSON.stringify(S.active)),before);
  await p.click('[data-gmenu]');await p.click('[data-a=swap]');
  await p.locator('#exL .prow').first().click();
  assert.deepEqual(await p.evaluate(()=>S.active.entries.map(e=>[e.sets.length,e.sets.filter(s=>s.done).length])),[[1,1],[2,0]]);
  await p.click('#fin');await p.click('#sdone');
  assert.equal(await p.evaluate(()=>S.sessions.at(-1).entries[0].sets[0].w),35);
  assert.match(await p.innerText('#tStart'),/review workout/i);
  const data=await p.evaluate(()=>{
   const day=S.days[0], e=day.exercises[0];
   S.sessions=S.sessions.slice(0,1);
   const last=structuredClone(S.sessions[0]);
   last.date=Date.now()-4*864e5;last.id='newer';last.entries[0].sets[2].r=9;S.sessions.push(last);
   day.exercises.push({...e,id:'curl',name:'Incline DB curl',compound:false,muscle:'Biceps'});
   S.manual[ymd()]={sleep:4};go('home');
   const preview=TrainingDay.selection().preview;
   return {count:preview.workout.entries[1].sets.length,estimate:preview.estimate};
  });
  assert.equal(data.count,2);
  assert.match(data.estimate,/5 sets/);
  await p.click('#start');
  assert.equal(await p.evaluate(()=>S.active.entries[1].sets.length),2);
  await p.click('#gmBusy');await p.click('#swLater');assert.match(await p.innerText('.gm-name'),/curl/i);
  await p.click('#gmLog');await p.click('#gmLog');
  assert.match(await p.innerText('.gm-name'),/press/i);
  await p.evaluate(()=>go('progress'));
  assert.match(await p.innerText('.performance'),/27 → 28 total reps/);
  assert.equal(await p.evaluate(()=>{
   const e={name:'Assisted pull-ups',equipment:'machine',basis:'stack',sets:[{w:60,r:10,done:true}]};
   const old={id:'assist',date:Date.now()-3*864e5,entries:[e]};
   S.sessions.push(old);
   const stats=WLog.stats({id:'next',date:Date.now(),entries:[{...e,sets:[{w:90,r:10,done:true}]}]});
   return stats.vol+stats.prs;
  }),0);
  assert.deepEqual(errors,[]);
  console.log('PASS: date rollover, rotation, recovery, gym hours, local crowd notes, targets, AI consent, mixed weights, swap and completion');
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
