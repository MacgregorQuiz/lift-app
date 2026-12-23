// Quick add, undo, records, calendar, sheets, rest-timer recovery and the glass setting.
// Run with Playwright installed and the app served at LIFT_URL (default localhost:8000).
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  const p=await context.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  await p.route('**/health.json*',r=>r.fulfill({contentType:'application/json',body:'{"updated":null,"days":[]}'}));
  const ready=()=>p.waitForFunction(()=>window.LIFT&&storageReady&&!document.querySelector('#tabs button[disabled]'));
  const nav=v=>p.click(`#tabs [data-v="${v}"]`), gone=()=>p.waitForFunction(()=>!document.querySelector('.sheet'));
  await p.goto(process.env.LIFT_URL||'http://127.0.0.1:8000/');await ready();
  // two visits to the same setup: the second is a record. A bodyweight lift must never appear.
  await p.evaluate(()=>{
   const visit=(id,ago,w,r)=>({id,date:Date.now()-ago*864e5,end:Date.now()-ago*864e5+36e5,dayId:'ua',dayName:'Upper A',entries:[
    {name:'Incline DB Press',muscle:'Chest',compound:true,inc:5,equipment:'dumbbell',basis:'per-hand',sets:[{w,r,done:true,rir:'2'},{w,r:r-1,done:true,rir:'2'}]},
    {name:'Pull-ups',muscle:'Back',compound:true,equipment:'bodyweight',basis:'bodyweight',sets:[{w:0,r:8,done:true,rir:'2'}]}]});
   S.sessions=[visit('a',9,60,10),visit('b',3,65,10)];
   S.acts=[{id:'x',date:Date.now()-4*864e5,type:'Hockey',min:60,eff:1,kcal:500}];
   S.food[ymd()]=[{t:1,label:'Eggs',k:300,p:25},{t:2,label:'Shake',k:200,p:30}];save();render()});

  // ---- records ----
  await nav('home');await p.click('[data-go="progress"]');
  const rec=await p.evaluate(()=>Records.list().map(x=>[x.e.name,r1(x.best.v),x.best.w,x.best.r,x.fresh]));
  assert.deepEqual(rec,[['Incline DB Press',86.7,65,10,true]],'best set wins; bodyweight work is excluded');
  await p.click('[data-rec="0"]');
  assert.match(await p.innerText('#sheet .reps'),/70\s*× 5 reps[\s\S]*65\s*× 8 reps[\s\S]*65\s*× 10 reps[\s\S]*60\s*× 12 reps/,'rep targets round down to the plate step');
  await p.click('#whOk');await gone();

  // ---- calendar ----
  await p.click('[data-go="history"]');
  assert.equal(await p.locator('#cal i').count(),112);
  assert.equal(await p.locator('#cal i:is(.l1,.l2,.l3,.l4)').count(),2);
  assert.equal(await p.locator('#cal i.act').count(),1);
  await p.locator('#cal i.act').hover();assert.match(await p.innerText('#calTip'),/Hockey 60 min/);
  await p.locator('#cal i:is(.l1,.l2,.l3,.l4)').last().hover();assert.match(await p.innerText('#calTip'),/Upper A, 3 sets/);

  // ---- undo a food delete, back in its original place ----
  await nav('today');await p.click('[data-fdel="0"]');
  assert.deepEqual(await p.evaluate(()=>S.food[ymd()].map(x=>x.label)),['Shake']);
  await p.click('#toast button');
  assert.deepEqual(await p.evaluate(()=>S.food[ymd()].map(x=>x.label)),['Eggs','Shake']);

  // ---- quick add ----
  await p.click('#quick');
  const habit=p.locator('[data-qh]').first(),id=await habit.getAttribute('data-qh');
  await habit.click();assert.equal(await habit.getAttribute('aria-pressed'),'true');
  assert.equal(await p.evaluate(id=>S.hlog[ymd()][id],id),1);assert.ok(await p.isVisible('#sheet'),'checking a habit keeps the sheet open');
  await habit.click();assert.equal(await habit.getAttribute('aria-pressed'),'false');
  await p.click('[data-qk="weight"]');
  await p.fill('#qwIn','20');await p.click('#qwSave');assert.equal(await p.evaluate(()=>S.body.weights.length),0,'an impossible weight is refused');
  await p.fill('#qwIn','176.4');await p.click('[data-qw="0.2"]');await p.click('#qwSave');await gone();
  assert.deepEqual(await p.evaluate(()=>S.body.weights),[{date:await p.evaluate(()=>ymd()),lb:176.6}]);
  await p.evaluate(()=>{S.body.weights[0].bf=15.2;Quick.weighSheet()});await p.fill('#qwIn','177');await p.click('#qwSave');
  assert.deepEqual(await p.evaluate(()=>S.body.weights.map(w=>[w.lb,w.bf])),[[177,15.2]],'one entry a day, body fat kept');

  // ---- sheets close by Escape, handle and drag, and give focus back ----
  await p.focus('#quick');await p.keyboard.press('Enter');assert.equal(await p.getAttribute('#sheet','aria-modal'),'true');
  await p.keyboard.press('Escape');await gone();assert.equal(await p.evaluate(()=>document.activeElement.id),'quick');
  await p.click('#quick');await p.click('#sheet .grab');await gone();
  await p.click('#quick');await p.waitForTimeout(700);
  const g=await p.locator('#sheet .grab').boundingBox(),x=g.x+g.width/2,y=g.y+10;
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x,y+25,{steps:12});await p.waitForTimeout(150);await p.mouse.up();
  assert.ok(await p.isVisible('#sheet'),'a small nudge springs back');await p.waitForTimeout(650);
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x,y+220,{steps:6});await p.mouse.up();await gone();
  assert.equal(await p.evaluate(()=>document.documentElement.classList.contains('lock')),false);

  // ---- gym mode: log, un-log, running pill, timer after a reload ----
  await p.evaluate(()=>startWorkout(S.days[0]));await p.fill('#gmW','70');await p.fill('#gmR','8');await p.click('#gmLog');
  const done=()=>p.evaluate(()=>S.active.entries[0].sets.filter(s=>s.done).length);
  assert.equal(await done(),1);
  await p.click('[data-gs="0"]');await p.click('#gmUndo');assert.equal(await done(),0);
  assert.equal(await p.isVisible('#timer'),false,'un-logging stops the rest timer');
  await p.click('#gmLog');assert.equal(await done(),1);
  const box=await p.locator('#gmLog').boundingBox(),dock=await p.locator('.dockbar').boundingBox();
  assert.ok(box.y+box.height<=dock.y,'Log set is never under the tab bar');
  await p.reload();await ready();
  assert.match(await p.innerText('#timerTxt'),/^1:\d\d$|^2:00$/,'rest continues after a reload');
  await p.click('#tStop');assert.equal(await p.evaluate(()=>localStorage.getItem('lift.rest')),null);
  assert.match(await p.innerText('#live'),/1\/\d+ sets/);await p.click('#live');assert.ok(await p.isVisible('.gm-card'));
  assert.equal(await p.isVisible('#live'),false);

  // ---- undo a swiped set in the list view ----
  await p.click('#gmList');const before=await p.evaluate(()=>JSON.stringify(S.active.entries[0].sets));
  const row=await p.locator('.set').first().boundingBox();
  await p.mouse.move(row.x+row.width-20,row.y+row.height/2);await p.mouse.down();await p.mouse.move(row.x+row.width-200,row.y+row.height/2,{steps:8});await p.mouse.up();
  await p.waitForSelector('#toast button');assert.notEqual(await p.evaluate(()=>JSON.stringify(S.active.entries[0].sets)),before);
  await p.click('#toast button');assert.equal(await p.evaluate(()=>JSON.stringify(S.active.entries[0].sets)),before);

  // ---- a delete or Undo that arrives late never touches the wrong set ----
  const swipe=async()=>{const r=await p.locator('.set').first().boundingBox(),y=r.y+r.height/2;await p.mouse.move(r.x+r.width-20,y);await p.mouse.down();await p.mouse.move(r.x+r.width-200,y,{steps:8});await p.mouse.up()};
  await swipe();await p.waitForSelector('#toast button');
  await p.evaluate(()=>{Object.assign(S.active.entries[0],{equipment:'cable',basis:'stack'});save()});
  const relabelled=await p.evaluate(()=>S.active.entries[0].sets.length);await p.click('#toast button');
  assert.equal(await p.evaluate(()=>S.active.entries[0].sets.length),relabelled,'Undo is refused once the setup changed');
  await p.evaluate(()=>{const e=S.active.entries[0];e.sets=[1,2,3].map(i=>({w:70+i,r:8,rir:'2',done:i>1}));save();workout()});
  await swipe();await p.evaluate(()=>finishWorkout());await p.waitForTimeout(400);
  assert.deepEqual(await p.evaluate(()=>S.sessions.at(-1).entries[0].sets.map(s=>s.w)),[72,73],'finishing during the swipe keeps every logged set');
  await p.evaluate(()=>closeSheet());await gone();

  // ---- the rest timer belongs to one set of one workout ----
  await p.evaluate(()=>{S.settings.gymMode=true;startWorkout(S.days[0]);const s=S.active.entries[0].sets;s[0].done=s[1].done=true;s.forEach(x=>{x.w=70;x.r=8});save();startTimer(90,s[1]);render()});
  await p.click('[data-gs="0"]');await p.click('#gmUndo');assert.ok(await p.isVisible('#timer'),'un-logging an earlier set keeps the current rest');
  await p.click('[data-gs="1"]');await p.click('#gmUndo');assert.equal(await p.isVisible('#timer'),false);
  await p.evaluate(()=>{const s=S.active.entries[0].sets[0];s.done=true;save();startTimer(90,s);const o=JSON.parse(JSON.stringify(S));o.active.id='other';adopt(o,'cloud')});
  assert.equal(await p.isVisible('#timer'),false,'another workout does not inherit the rest');
  await p.evaluate(()=>{const s=S.active.entries[0].sets[0];startTimer(1,s)});await p.waitForSelector('#timer.done');await p.click('#tPlus');
  const t1=await p.innerText('#timerTxt');await p.waitForTimeout(1300);assert.notEqual(await p.innerText('#timerTxt'),t1,'+15 restarts a finished countdown');
  await p.evaluate(()=>discardWorkout());

  // ---- lists and forms that change underneath a sheet ----
  await p.evaluate(()=>{S.food[ymd()]=[{t:1,label:'Eggs',k:300,p:25},{t:2,label:'Shake',k:200,p:30}];save();go('today')});
  await p.click('[data-fdel="0"]');await p.evaluate(()=>Quick.open());await p.click('#toast button');await p.keyboard.press('Escape');await gone();
  await p.click('[data-fdel="1"]');assert.deepEqual(await p.evaluate(()=>S.food[ymd()].map(x=>x.label)),['Eggs']);
  await p.evaluate(()=>{S.food[ymd()].unshift({t:3,label:'Synced',k:1,p:1})});await p.click('[data-fdel="0"]');
  assert.deepEqual(await p.evaluate(()=>S.food[ymd()].map(x=>x.label)),['Synced'],'the tapped food goes, whatever its position now');
  await p.evaluate(()=>{Quick.weighSheet();S.body.weights=[{date:ymd(),lb:178}]});await p.fill('#qwIn','175');await p.click('#qwSave');
  assert.equal(await p.evaluate(()=>S.body.weights[0].lb),178,'a newer weigh-in is not overwritten');assert.equal(await p.inputValue('#qwIn'),'178');
  await p.keyboard.press('Escape');await gone();
  await nav('more');const goal=p.locator('#view input[type=number]').first();await goal.fill('7');
  await p.click('#quick');await p.locator('[data-qh]').first().click();await p.keyboard.press('Escape');await gone();
  assert.equal(await goal.inputValue(),'7','quick add keeps what was typed in a form');

  // ---- two setups of one lift, a note naming other equipment, and a workout across midnight ----
  await p.evaluate(()=>{const s=(w,r)=>({w,r,rir:'2',done:true}),e=(equipment,basis,w,notes='')=>({name:'Test press',muscle:'Chest',inc:5,equipment,basis,notes,sets:[s(w,10)]});
   const sun=addDays(ymd(weekStart()),-1),at=new Date(sun+'T23:30:00').getTime();
   S.sessions=[{id:'m',date:at-7*864e5,end:at-7*864e5+36e5,dayName:'Late',entries:[e('barbell','total',150),e('dumbbell','per-hand',60)]},{id:'n',date:at,end:at+36e5,dayName:'Late',entries:[e('barbell','total',155,'used dumbbells')]}];S.acts=[];save();go('history')});
  assert.equal(await p.evaluate(()=>Records.days().filter(d=>d.sets).at(-1).d),await p.evaluate(()=>addDays(ymd(weekStart()),-1)),'the calendar uses the start date, as History does');
  assert.deepEqual(await p.evaluate(()=>Records.list().map(x=>x.best.w).sort()),[150,60].sort());
  await p.click('.wl-row[data-id="m"] .wl-tog');await p.click('[data-exh="1"]');assert.match(await p.innerText('#sheet'),/Dumbbells[\s\S]*80\s*lb/);await p.click('#whOk');await gone();
  await p.click('.wl-row[data-id="n"] .wl-tog');await p.locator('.wl-detail[data-id="n"] [data-exh="0"]').click();assert.equal(await p.locator('#sheet .reps').count(),0,'no targets until the setup is confirmed');
  assert.ok(await p.evaluate(()=>document.querySelector('#view').inert),'the page behind a sheet is out of reach');await p.click('#whOk');await gone();
  assert.equal(await p.evaluate(()=>document.querySelector('#view').inert),false);
  await nav('habits');await p.evaluate(()=>habitSheet());await p.locator('#hl [data-i="0"] [data-m="1"]').focus();await p.keyboard.press('Enter');
  assert.equal(await p.evaluate(()=>document.activeElement.closest('.edrow')?.dataset.i),'1','focus follows a moved habit');await p.click('#hDone');await gone();

  // ---- appearance is a device setting, never part of the saved data ----
  await nav('more');await p.click('[data-look="solid"]');
  assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.dockbar')).backdropFilter),'none');
  await p.reload();await ready();assert.equal(await p.evaluate(()=>Motion.look()),'solid');
  assert.doesNotMatch(await p.evaluate(()=>JSON.stringify(S)),/solid/);

  // ---- nothing scrolls sideways, and reduced motion removes animation ----
  await p.emulateMedia({reducedMotion:'reduce'});
  for(const width of [320,390,1024]){await p.setViewportSize({width,height:800});
   for(const v of ['today','progress','history','program','habits','streaks','sleep','body','vitals','data','workout']){await p.evaluate(v=>go(v),v);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${v} fits ${width}px`)}}
  await p.click('#quick');await p.keyboard.press('Escape');
  assert.equal(await p.locator('.sheet').count(),0,'reduced motion closes at once');
  assert.deepEqual(errors,[]);
  console.log('PASS: records, calendar, undo, late edits, quick add, sheets, gym mode, rest-timer ownership and recovery, appearance and layout.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
