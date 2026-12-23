// Swapping a lift mid-workout and setting up the gym's weights, on a phone. Synthetic data only.
const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block',hasTouch:true,isMobile:true});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.stack.slice(0,300)));
 await c.route('**/health.json*',r=>r.fulfill({contentType:'application/json',body:'{"updated":null,"days":[]}'}));
 await p.goto(process.env.LIFT_URL||'http://127.0.0.1:8000/');await p.waitForFunction(()=>window.LIFT&&!document.querySelector('nav button[disabled]'));
 const shot=n=>process.env.LIFT_SHOTS?p.waitForTimeout(500).then(()=>p.screenshot({path:`${process.env.LIFT_SHOTS}/${n}.png`})):null;
 const fits=async w=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('#sheet')].every(s=>s.scrollWidth<=s.clientWidth+1)),w+' fits');
 const active=()=>p.evaluate(()=>S.active.entries.map(e=>({name:e.name,min:e.min,max:e.max,w:e.sets.map(s=>s.w),r:e.sets.map(s=>s.r),done:e.sets.filter(s=>s.done).length})));
 await p.evaluate(()=>{const log=(back,name,muscle,compound,w,r,inc)=>{S.sessions.push({id:name+back,date:Date.now()-back*864e5,end:Date.now()-back*864e5+36e5,dayName:'Old',entries:[{...TrainingCoach.equipment({name}),name,muscle,compound,min:8,max:12,inc,plannedSetCount:3,sets:[1,2,3].map(()=>({w,r,rir:2,done:true}))}]})};
  S.sessions=[];log(9,'Incline DB Press','Chest',true,30,12,5);log(12,'Machine Chest Press','Chest',true,90,9,10);log(8,'Cable Fly','Chest',false,20,12,5);
  S.days=[{id:'d',name:'Push',exercises:[E('Lateral Raise',2,12,20,'Shoulders',0,2.5),E('Incline DB Press',3,8,12,'Chest',1),E('Rope Pushdown',2,10,15,'Triceps',0,2.5)]}];S.plan.length='full';save();startWorkout(S.days[0])});
 // ---- gym weights: set up from settings while a workout is open ----
 assert.deepEqual((await active())[1].w,[35,35,35]);
 await p.evaluate(()=>go('data'));await p.click('#gearGo');await p.click('[data-fill="50"]');await p.click('[data-db="35"]');assert.equal(await p.getAttribute('[data-db="35"]','aria-pressed'),'false');
 await p.fill('#gwSize','abc');await p.click('#gwAdd');assert.match(await p.textContent('#toast'),/weight in lb/);await p.fill('#gwSize','33');await p.click('#gwAdd');await p.click('[data-db="33"]');
 await p.click('[data-plates-fill="1"]');assert.match(await p.textContent('#gwJump'),/5 lb/);await fits('gym sheet');await shot('gear');await p.click('#gwSave');
 assert.match(await p.textContent('#view'),/Dumbbells 5–50 lb · Plates from 2.5 lb/);
 assert.deepEqual((await active())[1].w,[40,40,40],'the open workout moves to a dumbbell the gym has');
 await p.evaluate(()=>{go('workout')});await p.click('[data-gx="1"]');
 await p.click('[data-gw="-1"]');assert.equal(await p.inputValue('#gmW'),'30','minus skips the missing 35s');await p.click('[data-gw="1"]');assert.equal(await p.inputValue('#gmW'),'40');
 // ---- swap: closest first, weights from history ----
 await p.click('#gmBusy');const first=p.locator('#exL .prow').first();
 assert.match(await first.innerText(),/Machine Chest Press[\s\S]*90 lb · 10 \/ 10 \/ 10 reps[\s\S]*Same movement/);
 const names=await p.locator('#exL .prow b').allInnerTexts();assert.equal(new Set(names).size,names.length,'each lift is listed once');assert.ok(!names.includes('Incline DB Press'),'not the lift being replaced');
 assert.ok(names.indexOf('Cable Fly')>=0);await fits('swap sheet');await shot('swap');
 await p.fill('#exQ','fly');assert.doesNotMatch(await p.innerText('#exL'),/Closest matches/i);await p.fill('#exQ','');
 await first.click();assert.equal(await p.innerText('.gm-name'),'Machine Chest Press','stays on the swapped lift');
 let a=await active();assert.deepEqual(a.map(x=>x.name),['Lateral Raise','Machine Chest Press','Rope Pushdown']);assert.deepEqual(a[1].w,[90,90,90]);
 await p.click('#toast button');a=await active();assert.equal(a[1].name,'Incline DB Press');assert.equal(await p.innerText('.gm-name'),'Incline DB Press');
 // part-way through: logged sets stay, the rest move, and Undo puts them back
 await p.click('#gmLog');await p.evaluate(()=>document.querySelector('#toast')?.remove());await p.click('#gmBusy');assert.match(await p.innerText('#sheet'),/Your 1 logged set stays/);
 await p.locator('#exL .prow').first().click();a=await active();assert.deepEqual(a.map(x=>[x.name,x.w.length,x.done]),[['Lateral Raise',2,0],['Incline DB Press',1,1],['Machine Chest Press',2,0],['Rope Pushdown',2,0]]);
 await p.click('#toast button');a=await active();assert.deepEqual([a.length,a[1].w.length,a[1].done],[3,3,1]);
 // Undo after logging the new lift keeps it
 await p.click('#gmBusy');await p.locator('#exL .prow').first().click();await p.evaluate(()=>{document.querySelector('#gmLog').click()});
 if(await p.locator('#toast button').count()){await p.click('#toast button');}a=await active();assert.equal(a[2].name,'Machine Chest Press');assert.equal(a[2].done,1,'a logged set is never undone');
 // ---- this machine's own steps ----
 assert.equal(await p.innerText('[data-gplates]'),'Weights');await p.click('[data-gplates]');await p.fill('#mcFrom','10');await p.click('[data-step="15"]');await p.fill('#mcTop','190');
 assert.match(await p.innerText('#mcSee'),/^10, 25, 40, 55, 70 … 190 lb$/);await fits('machine sheet');await shot('machine');await p.click('#mcSave');
 a=await active();assert.deepEqual(a[2].w,[90,85],'the logged set keeps its weight, the next one fits the stack');
 await p.click('[data-gs="1"]');await p.click('[data-gw="1"]');assert.equal(await p.inputValue('#gmW'),'100');
 // do it later
 await p.click('#gmBusy');await p.click('#swLater');assert.notEqual(await p.innerText('.gm-name'),'Machine Chest Press');
 // a new lift takes on the rep range of the one it replaces
 const range=await p.evaluate(()=>{const e={...S.active.entries[1],min:5,max:9,sets:[{w:'',r:5}]};const x=mkEntry({name:'Dips',muscle:'Chest',compound:true,inc:5},S.active,e);return[x.min,x.max]});assert.deepEqual(range,[5,9]);
 // plate helper uses the gym's plates
 const plate=await p.evaluate(()=>{S.settings.gear={...S.settings.gear,plates:[25,10],bar:35};plateSheet('Bench Press',105,{equipment:'barbell',basis:'total'});return document.querySelector('#sheet').innerText});assert.match(plate,/35 lb bar/);assert.match(plate,/25 \+ 10/);
 await p.evaluate(()=>closeSheet());
 await p.reload();await p.waitForFunction(()=>window.LIFT&&!document.querySelector('nav button[disabled]'));assert.equal(await p.evaluate(()=>S.settings.gear.db.includes(35)),false,'saved across reloads');
 // ---- things that change underneath a swap ----
 const setUp=()=>p.evaluate(()=>{S.settings.gear=undefined;S.active=null;S.settings.gymMode=true;S.sessions=S.sessions.filter(s=>s.dayName==='Old');stopTimer();Gym.reset();document.querySelector('#toast')?.remove();save();startWorkout(S.days[0]);Gym.focus(1);workout()});
 await setUp();await p.click('#gmLog');const before=await p.innerText('#timerNext');await p.click('#gmBusy');await p.locator('#exL .prow').first().click();
 const label=await p.innerText('#timerNext');assert.notEqual(label,before);assert.match(label,/90 lb/,'the rest timer names the new weight');assert.equal(await p.evaluate(()=>tSet===S.active.entries[1].sets[0]),true,'and still belongs to the logged set');
 await p.click('[data-gw="1"]');assert.match(await p.innerText('#timerNext'),/95 lb/,'and follows a changed weight');await p.click('[data-gw="-1"]');await p.evaluate(()=>stopTimer());
 await p.evaluate(()=>go('data'));await p.click('#toast button');assert.equal(await p.evaluate(()=>view==='data'&&!!document.querySelector('#gearGo')),true,'Undo does not draw over another page');assert.equal((await active()).length,3);
 // a logged set removed after the swap is not brought back
 await setUp();await p.click('#gmLog');await p.click('[data-gw="1"]');await p.click('#gmLog');await p.evaluate(()=>document.querySelector('#toast')?.remove());await p.click('#gmBusy');await p.locator('#exL .prow').first().click();
 await p.evaluate(()=>{S.active.entries[1].sets.pop()});await p.click('#toast button');a=await active();assert.equal(a.length,4);assert.equal(a[1].w.length,1);assert.match(await p.textContent('#toast'),/swap was kept/);
 // typed weights survive new gym weights; assistance is never reduced
 await setUp();const kept=await p.evaluate(()=>{const e=S.active.entries[1];document.querySelector('#gmW').value='35';document.querySelector('#gmW').dispatchEvent(new Event('input',{bubbles:true}));
  const as={...TrainingCoach.equipment({name:'Assisted Pull-ups',equipment:'machine'}),name:'Assisted Pull-ups',equipment:'machine',basis:'stack',muscle:'Back',min:8,max:12,inc:5,notes:'',sets:[{w:55,r:8,done:true},{w:55,r:8,done:false}]};S.active.entries.push(as);
  S.settings.gear={machines:{[TrainingCoach.key(as)]:{from:10,step:10}}};save();GymSetup.sheet();document.querySelector('[data-fill="50"]').click();document.querySelector('[data-db="35"]').click();document.querySelector('#gwSave').click();return[e.sets.map(s=>s.w),as.sets.map(s=>s.w)]});
 assert.deepEqual(kept,[[35,40,40],[55,55]]);
 // a lift for a recovering muscle holds its weight
 const held=await p.evaluate(()=>{S.settings.gear=undefined;const e={...S.active.entries[1],compound:false,recovering:true,sets:[{w:'',r:8}]};const x=exAll().find(q=>q.name==='Cable Fly');return[mkEntry(x,S.active,{...e,recovering:false}).sets[0].w,mkEntry(x,S.active,e)].map(v=>typeof v==='object'?[v.sets[0].w,v.recovering]:v)});
 assert.deepEqual(held,[25,[20,true]]);
 // a synced copy arriving while a sheet is open closes it and shows the new workout
 await setUp();await p.click('#gmBusy');await p.evaluate(()=>{const o=structuredClone(S);o.mt=Date.now()+1;o.active.id='other';o.active.entries.reverse();adopt(o,'cloud')});await p.waitForTimeout(500);
 assert.equal(await p.locator('#sheet').count(),0);await p.click('#gmLog');assert.equal(await p.evaluate(()=>S.active.id==='other'&&S.active.entries.some(e=>e.sets.some(s=>s.done))),true,'logging goes to the workout on screen');
 await p.evaluate(()=>{const o=structuredClone(S);o.mt=Date.now()+1;o.settings.gymMode=false;adopt(o,'cloud')});assert.equal(await p.locator('#timer').count(),1,'the timer survives a change to list view');await p.locator('.set:not(.done) [data-a=chk]').first().click();assert.equal(await p.isVisible('#timer'),true);await p.evaluate(()=>{S.settings.gymMode=true;save()});
 await p.evaluate(()=>{go('data');GymSetup.sheet();const o=structuredClone(S);o.mt=Date.now()+2;o.settings.gear={db:[12]};adopt(o,'cloud');document.querySelector('#gwSave').click()});assert.deepEqual(await p.evaluate(()=>S.settings.gear.db),[12],'an old settings sheet cannot overwrite newer weights');
 assert.equal(await p.getAttribute('[data-db="12"]','aria-pressed'),'true');await p.focus('[data-db="20"]');await p.keyboard.press('Enter');assert.equal(await p.evaluate(()=>document.activeElement.dataset.db),'20','keyboard focus stays on the size');await p.evaluate(()=>closeSheet());
 // fixing an old workout uses the same picker and saves only that workout
 const old=await p.evaluate(()=>{const s=structuredClone(S.sessions[0]);s.entries[0].sets.forEach((q,i)=>q.done=i===0);const live=JSON.stringify(S.active);editSess=s;view='workout';workout();Swap.open(s,0);document.querySelector('#exL .prow').click();const r=[s.entries.length,s.entries[0].sets.length,JSON.stringify(S.active)===live];editSess=null;return r});assert.deepEqual(old,[2,1,true]);
 await setUp();
 // small phone and damaged data
 await p.setViewportSize({width:320,height:568});await p.evaluate(()=>{S.settings.gear={db:'x',machines:{q:null}};save();go('workout')});await p.waitForSelector('.gm-name');await p.evaluate(()=>GymSetup.sheet());await fits('320 gym sheet');
 await p.evaluate(()=>{closeSheet();Swap.open(S.active,0)});await fits('320 swap sheet');await shot('small');
 // list view and editing an old workout
 await p.evaluate(()=>closeSheet());await p.click('#gmList');await p.click('[data-exm="0"]');await p.click('[data-a=swap]');assert.equal(await p.locator('#swLater').count(),0);
 await p.locator('#exL .prow').first().click();assert.notEqual((await active())[0].name,'Lateral Raise');
 assert.deepEqual(errs,[]);console.log('PASS: gym weights setup, targets, steppers, machine steps, swap ranking, partial swap, undo, do-it-later, small phone and list view');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
