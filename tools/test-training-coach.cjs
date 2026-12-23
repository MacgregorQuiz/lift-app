const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../training-coach.js');
const now=new Date(2026,10,21,12).getTime();
const today='2026-11-21';
const ready={level:'ready',asOf:today};

test('calendar-day lifting holds progression even with a missing or stale Health feed',()=>{
 const workout={...past(),date:now-864e5,end:now-3600000};
 for(const updated of [null,now-40*3600000]){
  const r=C.readiness({now,updated,sessions:[workout]});
  assert.equal(r.level,'easy');
  assert.equal(r.trimAccessories,false);
  assert.equal(rec({health:r}).status,'hold');
 }
 workout.entries[0].sets.forEach(s=>s.done=false);
 assert.equal(C.readiness({now,sessions:[workout]}).level,'unknown');
 assert.equal(C.readiness({now,manualSleep:4}).trimAccessories,true);
 assert.equal(C.readiness({now,manualSleep:8}).level,'unknown');
});
test('holds do not force missed reps and rep cues only name sets with room',()=>{
 const s=past(), sets=s.entries[0].sets;
 sets[2].r=4;sets[2].rir=0;
 assert.equal(rec({sessions:[s]}).sets[2].r,4);
 sets[1].r=9;sets[1].rir=1;sets[2].r=8;sets[2].rir=2;
 const goal=rec({sessions:[s]});
 assert.deepEqual(goal.sets.map(s=>s.r),[10,9,9]);
 assert.match(goal.note,/on set 3 /);
 sets[2].rir=1;
 assert.equal(rec({sessions:[s]}).status,'hold');
 assert.equal(rec({entry:{...entry(),recovering:true}}).up,false);
});
test('later sets count for progress, a different set count or assistance cannot masquerade as a gain',()=>{
 const log=reps=>({plannedSetCount:3,sets:reps.map(r=>({w:50,r}))});
 const series=[6,7,8,9].map(n=>log([10,n,n]));
 assert.equal(C.stalled(entry(),series),false);
 assert.equal(C.stalled(entry(),Array(4).fill(series[0])),true);
 assert.deepEqual(C.change(entry(),series[0],series[1]),{kind:'reps',delta:2,before:22,after:24});
 assert.equal(C.change(entry(),series[2],log([10,10])),null);
 assert.equal(C.change(entry(),series[0],{...series[1],plannedSetCount:4}),null);
 assert.equal(C.change({name:'Assisted pull-ups'},series[0],series[1]),null);
 assert.equal(C.comparableLoad({name:'Pull-ups'}),false);
 assert.equal(C.comparableLoad({name:'Bench press',autoLoadProgression:false}),false);
});
test('only bodyweight reps can enter history without a load',()=>{
 const previous=past({name:'Push-ups',sets:[{r:10,w:'',done:true}]});
 assert.equal(C.matchingHistory([previous],{name:'Push-ups'})[0].sets[0].w,0);
 assert.equal(previous.entries[0].sets[0].w,'');
 previous.entries[0].name='Bench press';
 assert.equal(C.matchingHistory([previous],{name:'Bench press'}).length,0);
});
const entry=()=>({name:'Incline DB Press',sets:3,min:6,max:10,inc:2.5});
const past=(options={})=>({id:'past',date:now-86400000,entries:[{...entry(),plannedSetCount:3,sets:[1,2,3].map(()=>({w:50,r:10,rir:2,done:true})),...options}]});
const rec=(options={})=>C.recommend({entry:entry(),sessions:[past()],health:ready,now,...options});
const health=()=>({updated:new Date(now-3600000).toISOString(),today,now,sleepGoal:8,days:[...Array.from({length:7},(_,i)=>({date:`2026-11-${14+i}`,hrv:60,restingHR:55,sleepHours:8})),{date:today,hrv:62,restingHR:54,sleepHours:8.1}]});

test('manual or assisted movements never receive a resistance-style weight increase',()=>{
 for(const changes of [{name:'Pull-ups',autoLoadProgression:false},{name:'Assisted Pull-ups'},{name:'Pull-ups',variant:'assistance station'}]){
  const e={...entry(),equipment:'machine',basis:'stack',variant:'station',inc:5,...changes};
  const session=past({...e,sets:[1,2,3].map(()=>({w:50,r:10,rir:2,done:true}))});
  const result=rec({entry:e,sessions:[session]});
  assert.equal(result.status,'manual');assert.equal(result.up,false);assert.deepEqual(result.sets.map(s=>s.w),[50,50,50]);
 }
});
test('assistance notes in the current or previous entry suppress load increases for legacy machine logs',()=>{
 const e={...entry(),name:'Pull-ups',equipment:'machine',basis:'stack',variant:'Gym A station',inc:5};
 for(const previousNote of ['', 'Used 50 lb assistance']){
  const current={...e,notes:previousNote?'':'Used 50 lb assistance'};
  const session=past({...e,notes:previousNote,sets:[1,2,3].map(()=>({w:50,r:10,rir:2,done:true}))});
  const result=rec({entry:current,sessions:[session]});
  assert.equal(result.status,'manual');assert.equal(result.up,false);assert.deepEqual(result.sets.map(s=>s.w),[50,50,50]);
 }
});

test('equipment, weight basis and machine identity segregate history without mutating it',()=>{
 const db=past();const machine=past({equipment:'machine',basis:'stack',variant:'gym a'});machine.id='machine';
 const original=structuredClone([db,machine]);
 assert.equal(C.matchingHistory([db,machine],entry()).length,1);
 assert.equal(C.matchingHistory([db,machine],{...entry(),equipment:'machine',variant:'gym a'}).length,1);
 assert.equal(C.matchingHistory([db,machine],{...entry(),equipment:'machine',variant:'gym b'}).length,0);
 assert.equal(C.matchingHistory([db,machine],{...entry(),basis:'total'}).length,0);
 assert.deepEqual([db,machine],original);
 assert.equal(C.equipment({name:'Smith Barbell Press'}).equipment,'machine');
 assert.equal(C.equipment({name:'Some Press'}).equipment,'unknown');
});
test('notes suggest a positive equipment correction and refuse ambiguous or hypothetical alternatives',()=>{
 assert.equal(C.suggestion('Machine not dumbbell or barbell',entry()).equipment,'machine');
 assert.equal(C.suggestion('used machine instead of dumbbells',entry()).equipment,'machine');
 assert.equal(C.suggestion('machine or dumbbell',entry()),null);
 assert.equal(C.suggestion('Maybe machine next time',entry()),null);
 assert.equal(C.suggestion('Machine last time; dumbbell today',entry()),null);
 assert.equal(C.suggestion('not machine',entry()),null);
 assert.equal(rec({entry:{...entry(),notes:'Machine not dumbbell'}}).status,'equipment-review');
});
test('health requires current fresh data and seven unique prior readings of both vitals',()=>{
 assert.equal(C.readiness(health()).level,'ready');
 assert.equal(C.readiness({...health(),updated:new Date(now-31*3600000).toISOString()}).level,'unknown');
 assert.equal(C.readiness({...health(),updated:new Date(now+1).toISOString()}).level,'unknown');
 { // exporter a day behind: yesterday's readings are used and labelled; two days behind is not
  const h=health(),last=h.days.at(-1),y=h.days.at(-2);Object.assign(y,{sleepHours:last.sleepHours,hrv:last.hrv,restingHR:last.restingHR});
  const r=C.readiness({...h,days:[{date:'2026-11-13',hrv:60,restingHR:55,sleepHours:8},...h.days.slice(0,-1)]});assert.notEqual(r.level,'unknown');assert.equal(r.asOf,y.date);assert.match(r.reasons.join(' '),/newest your exporter has sent/);
  assert.equal(C.readiness({...h,days:h.days.slice(0,-2)}).level,'unknown');}
 assert.equal(C.readiness({...health(),days:health().days.slice(-3)}).level,'unknown');
 assert.equal(C.readiness({...health(),days:[...Array(7).fill(health().days[0]),health().days.at(-1)]}).level,'unknown');
 assert.equal(C.readiness({...health(),days:health().days.map(d=>({...d,hrv:null}))}).level,'unknown');
 assert.equal(C.readiness({...health(),days:health().days.map(d=>({...d,restingHR:0}))}).level,'unknown');
});
test('reduced sleep, adverse vitals and lifting already today suppress ready status',()=>{
 for(const changes of [{sleepHours:5},{hrv:40},{restingHR:70}]){
  const h=health();Object.assign(h.days.at(-1),changes);assert.equal(C.readiness(h).level,'easy');
 }
 assert.equal(C.readiness({...health(),sessions:[{...past(),date:now-3600000}]}).level,'easy');
 const h=health();h.days.at(-1).sleepHours=7;assert.equal(C.readiness(h).level,'steady');
});
const zeppDays=()=>health().days.map(({hrv,...day})=>({
 ...day,zeppSleepHrvMs:45,zeppReadinessAt:new Date(day.date+'T10:00:00').toISOString(),
 zeppStressAvg:32,zeppStressAt:new Date(day.date+'T11:00:00').toISOString()
}));
test('Zepp sleep HRV needs seven distinct comparable nights, with no cross-source mixing',()=>{
 const days=zeppDays(),latest=days.at(-1),run=()=>C.readiness({...health(),days});
 assert.equal(run().level,'ready');
 assert.match(run().reasons.join(' '),/Zepp sleep HRV.*45 ms/);
 latest.zeppSleepHrvMs=30;
 assert.equal(run().level,'easy');
 const first=days[0];
 delete first.zeppSleepHrvMs;
 Object.assign(first,{hrv:45,zeppHrvRmssdMs:45,zeppHrvSdnnMs:45});
 assert.equal(run().level,'unknown');
 assert.equal(C.readiness({...health(),days:[...days,days[1]]}).level,'unknown');
 first.zeppSleepHrvMs=45;
 latest.zeppReadinessAt=new Date(now+1000).toISOString();
 assert.equal(run().level,'unknown');
 delete latest.zeppReadinessAt;
 assert.equal(run().level,'unknown');
 const older=zeppDays().slice(0,-1);
 older.unshift({...older[0],date:'2026-11-13',zeppReadinessAt:new Date(2026,10,13,9).toISOString()});
 older.at(-1).zeppReadinessAt=new Date(2026,10,20,1).toISOString();
 assert.equal(C.readiness({...health(),days:older}).level,'unknown','a newer unrelated export cannot refresh old Zepp HRV');
 for(const day of days) Object.assign(day,{hrv:60,zeppReadinessAt:day.zeppStressAt});
 assert.equal(run().level,'ready','existing HRV remains primary');
 for(const day of days) {delete day.hrv;delete day.zeppSleepHrvMs;Object.assign(day,{zeppHrvRmssdMs:45,zeppHrvSdnnMs:45});}
 assert.equal(run().level,'unknown','all-day HRV is not a sleep measurement');
});
test('Zepp context compares personal readings and the vendor load range without changing progression',()=>{
 const days=zeppDays(),latest=days.at(-1),run=()=>C.readiness({...health(),days});
 const stamp=latest.zeppStressAt;
 Object.assign(latest,{zeppStressAvg:50,zeppBioCharge:0,zeppChargeAt:stamp,
  zeppWeeklyLoad:320,zeppLoadOptimalMin:100,zeppLoadOptimalMax:250,zeppSportAt:stamp});
 const r=run(),message=r.reasons.join(' ');
 assert.equal(r.level,'ready');
 assert.match(message,/Stress.*50\/100.*32/i);
 assert.match(message,/BioCharge 0\/100/);
 assert.match(message,/Weekly load 320.*100.*250/i);
 latest.sleepHours=4;
 latest.zeppBioCharge=99;
 assert.equal(run().level,'easy');
 assert.equal(rec({health:run()}).status,'hold');
 latest.zeppChargeAt=days[0].zeppStressAt;
 latest.zeppSportAt=new Date(now+86400000).toISOString();
 delete latest.zeppStressAt;
 const stale=run().reasons.join(' ');
 assert.doesNotMatch(stale,/99\/100|320|50\/100/);
 assert.match(stale,/not current|unavailable/i);
 assert.doesNotMatch(C.readiness({...health(),days,updated:now-31*3600000}).reasons.join(' '),/BioCharge/);
});
test('double progression: weight goes up once every planned set reaches the top of the range',()=>{
 const recommendation=rec();assert.equal(recommendation.up,true);assert.deepEqual(recommendation.sets,[{w:52.5,r:6},{w:52.5,r:6},{w:52.5,r:6}]);
 // health only holds progress on an easier day (today or yesterday's reading, since exports arrive a day late)
 assert.equal(rec({health:{level:'unknown',asOf:today}}).up,true);
 assert.equal(rec({health:{level:'steady',asOf:'2026-11-20'}}).up,true);
 assert.equal(rec({health:{level:'easy',asOf:today}}).status,'hold');
 assert.equal(rec({health:{level:'easy',asOf:'2026-11-20'}}).status,'hold');
 assert.equal(rec({health:{level:'easy',asOf:'2026-11-18'}}).up,true,'an old easy reading does not hold today');
 assert.equal(rec({health:undefined}).up,true);
 // a big increment is still suggested, with a note
 const big=rec({entry:{...entry(),inc:10}});assert.equal(big.up,true);assert.match(big.note,/big jump/);
 // a missing planned-set record counts the logged sets as the plan
 assert.equal(rec({sessions:[past({plannedSetCount:undefined})]}).up,true);
 // reps in reserve: unlogged is allowed (with a reminder); 1 repeats the load; 0 (failure) holds everything
 for(const rir of ['',null]){const s=past();s.entries[0].sets[1].rir=rir;const r=rec({sessions:[s]});assert.equal(r.up,true);assert.match(r.note,/weren’t logged/)}
 {const s=past();s.entries[0].sets[1].rir=1;assert.equal(rec({sessions:[s]}).up,false)}
 {const s=past();s.entries[0].sets[1].rir=0;assert.equal(rec({sessions:[s]}).status,'hold')}
 // below the top: one more rep per set, except a set that was at 1 rep in reserve
 {const s=past();s.entries[0].sets.forEach(x=>x.r=8);s.entries[0].sets[2].rir=1;const r=rec({sessions:[s]});assert.equal(r.status,'reps');assert.deepEqual(r.sets.map(x=>x.r),[9,9,8])}
 // unknown equipment no longer blocks; it adds a reminder
 const u=rec({entry:{...entry(),equipment:'unknown',basis:'unknown'},sessions:[past({equipment:'unknown',basis:'unknown'})]});assert.equal(u.up,true);assert.match(u.note,/equipment/);
 // a recovery trim lowers the planned count, so a deliberately shorter session still counts as complete
 const trimmed=past({plannedSetCount:2});trimmed.entries[0].sets.pop();assert.equal(rec({sessions:[trimmed]}).up,true);
 // bodyweight or no increment: no weight suggestion
 assert.equal(rec({entry:{...entry(),inc:0}}).up,false);
});
test('partial workouts and heterogeneous weights cannot become a blanket weight increase',()=>{
 const partial=past();partial.entries[0].sets.pop();assert.equal(rec({sessions:[partial]}).up,false);
 assert.equal(rec({entry:{...entry(),sets:2},sessions:[partial]}).up,false);
 const mixed=past();mixed.entries[0].sets[1].w=45;const r=rec({sessions:[mixed]});assert.equal(r.up,false);assert.deepEqual(r.sets.map(s=>s.w),[50,45,50]);
 const skipped=past();skipped.entries[0].sets[2].done=false;assert.equal(rec({sessions:[skipped]}).up,false);
});
test('past or current pain/failure notes suppress an increase; no pain does not',()=>{
 for(const notes of ['shoulder pain','failed last rep','struggled today','could not finish'])assert.equal(rec({sessions:[past({notes})]}).status,'caution');
 assert.equal(rec({entry:{...entry(),notes:'Pain today'}}).status,'caution');
 assert.equal(rec({sessions:[past({notes:'No pain. Felt good.'})]}).up,true);
});
test('history edits cannot see future sessions, and stale/future logs cannot justify increases',()=>{
 const older={...past(),id:'older',date:now-3*86400000},editing={...past(),id:'editing',date:now-2*86400000};
 assert.deepEqual(C.matchingHistory([past(),editing,older],entry(),'editing').map(x=>x.sid),['older']);
 assert.equal(rec({sessions:[{...past(),date:now+3600000}]}).up,false);
 assert.equal(rec({sessions:[{...past(),date:now-29*86400000}]}).up,false);
});
test('new setups start without inherited weight; unnamed machines progress with a reminder',()=>{
 const r=rec({entry:{...entry(),equipment:'machine',variant:'Gym B'}});assert.equal(r.status,'new');assert.equal(r.sets[0].w,'');
 const e={...entry(),equipment:'machine',basis:'stack'};
 const un=rec({entry:e,sessions:[past({equipment:'machine',basis:'stack'})]});assert.equal(un.up,true);assert.match(un.note,/Name it/);
 assert.equal(rec({entry:{...e,variant:'Gym A'},sessions:[past({equipment:'machine',basis:'stack',variant:'Gym A'})]}).up,true);
});

test('conflicting historical equipment notes cannot supply weights and high effort cannot trigger rep progression',()=>{
 assert.equal(rec({sessions:[past({notes:'Machine, not dumbbells'})]}).status,'new');
 const s=past();s.entries[0].sets[0].r=8;s.entries[0].sets[0].rir=0;
 const r=rec({sessions:[s]});assert.equal(r.status,'hold');assert.equal(r.sets[0].r,8);
});

test('a current equipment conflict blanks target weights even with past history or no history',()=>{
 for(const sessions of [[],[past()]]){
  const result=rec({entry:{...entry(),notes:'machine not dumbbell or barbell'},sessions});
  assert.equal(result.status,'equipment-review');assert.equal(result.up,false);
  assert.deepEqual(result.sets,[{w:'',r:6},{w:'',r:6},{w:'',r:6}]);
  assert.equal(!!result.last,!!sessions.length);
 }
});
test('an unnamed machine or cable setup still builds reps, with a reminder to name it',()=>{
 for(const equipment of ['machine','cable']){
  const previous=past({equipment,basis:'stack'});previous.entries[0].sets.forEach(s=>s.r=8);
  const result=rec({entry:{...entry(),equipment,basis:'stack'},sessions:[previous]});
  assert.equal(result.status,'reps');assert.deepEqual(result.sets.map(s=>s.r),[9,9,9]);assert.match(result.note,/Name it/);
 }
});

// visits: [[weight,reps,rir],…] per visit, oldest first, the newest `ago` days back
const visits=(list,ago=3,changes={})=>list.map((sets,i)=>({id:'v'+i,date:now-(ago+(list.length-1-i)*4)*864e5,entries:[{...entry(),...changes,plannedSetCount:sets.length,sets:sets.map(([w,r,rir=2])=>({w,r,rir,done:true}))}]}));
const plan=r=>r.sets.map(s=>[s.w,s.r]);
test('missing the rep range earns one more try, then a lighter weight',()=>{
 const go=(list,more)=>rec({entry:{...entry(),inc:5},sessions:visits(list),...more});
 const once=go([[[50,10],[50,10],[50,10]],[[55,5],[55,5],[55,4]]]);
 assert.equal(once.status,'reps');assert.deepEqual(plan(once),[[55,6],[55,6],[55,5]]);
 const twice=go([[[55,5],[55,5],[55,4]],[[55,5],[55,5],[55,4]]]);
 assert.equal(twice.status,'lighter');assert.equal(twice.up,false);assert.deepEqual(plan(twice),[[50,6],[50,6],[50,6]]);
 assert.equal(go([[[55,5],[55,5],[55,4]],[[55,6],[55,5],[55,5]]]).status,'reps','a second miss that gained reps keeps the weight');
 assert.equal(go([[[55,4],[55,4],[55,4]],[[55,5],[55,4],[55,4]],[[55,5],[55,5],[55,4]]]).status,'lighter','three misses are enough even while gaining');
 assert.equal(go([[[55,5],[55,5],[55,4]],[[55,5],[55,5]]]).status,'lighter','a shortened visit still counts');
 assert.equal(go([[[60,5],[60,5],[60,5]],[[55,5],[55,5],[55,5]]]).status,'reps','a different weight starts the count again');
 assert.equal(go([[[55,5],[55,5]],[[55,5],[55,5]]],{health:{level:'easy',asOf:today}}).status,'hold','an easier day comes first');
 // a bar has a minimum, bodyweight has nothing to remove, and a first mixed visit is repeated before it builds
 const bar={...entry(),name:'Bench press',equipment:'barbell',basis:'total',inc:5},bw={...entry(),name:'Push-ups',inc:5};
 const low=rec({entry:bar,sessions:visits([[[45,4]],[[45,4]]],3,bar)});assert.deepEqual([low.status,low.sets[0].w],['hold',45]);assert.match(low.note,/easier variation/);
 const body=rec({entry:bw,sessions:visits([[[0,4]],[[0,4]]],3,bw)});assert.equal(body.status,'hold');assert.doesNotMatch(body.note,/lb lighter/);
 assert.equal(go([[[55,5],[50,7]]]).status,'hold');
 // never below zero, and no invented step when no increment is set
 assert.deepEqual(plan(rec({entry:{...entry(),inc:5},sessions:visits([[[5,4]],[[5,4]]])})).map(x=>x[0]),[5,5,5]);
 assert.deepEqual(plan(rec({entry:{...entry(),inc:0},sessions:visits([[[55,4]],[[55,4]]])})).map(x=>x[0]),[55,55,55]);
});
test('four flat visits lead to a lighter rebuild, but not at the top of the range',()=>{
 const flat=Array(4).fill([[60,8],[60,8],[60,7]]);
 const r=rec({sessions:visits(flat)});assert.equal(r.status,'lighter');assert.deepEqual(plan(r),[[55,8],[55,8],[55,7]]);
 assert.equal(rec({sessions:visits(flat.slice(1))}).status,'reps');
 assert.equal(rec({sessions:visits(Array(4).fill([[60,8,0],[60,8,0],[60,7,0]]))}).status,'lighter','repeated failure does not hold forever');
 const tight=[[60,10,1],[60,10,1],[60,10,1]];
 assert.equal(rec({sessions:visits([tight])}).status,'hold');
 const earned=rec({sessions:visits([tight,tight])});assert.equal(earned.up,true,'one repeat at one rep in reserve is enough');assert.match(earned.note,/twice running/);
 const uneven=[[60,12,0],[60,8,0],[60,10,0]];
 assert.equal(rec({sessions:visits([uneven,uneven,uneven,[[60,10,0],[60,10,0],[60,10,0]]])}).status,'hold','a set under the top does not count');
 const cut=visits([tight,tight]);cut[0].entries[0].sets.pop();assert.equal(rec({sessions:cut}).status,'hold','an unfinished visit does not count');
 const spent=[[60,10,0],[60,10,0],[60,10,0]];
 assert.equal(rec({sessions:visits(Array(3).fill(spent))}).status,'hold');assert.equal(rec({sessions:visits(Array(4).fill(spent))}).up,true);
});
test('more than four weeks away starts about ten percent lighter',()=>{
 const list=[[[100,9],[100,9],[100,8]]],e={...entry(),inc:5};
 const r=rec({entry:e,sessions:visits(list,35)});assert.equal(r.status,'history-stale');assert.deepEqual(plan(r),[[90,9],[90,9],[90,8]]);assert.match(r.note,/5 weeks/);
 assert.equal(rec({entry:e,sessions:visits(list,27)}).status,'reps');
 assert.deepEqual(plan(rec({entry:e,sessions:visits(list,-2)})).map(x=>x[0]),[100,100,100],'a future date changes nothing');
});
test('a repeated heavy-then-lighter pattern progresses set by set',()=>{
 const top=[[100,10],[90,10],[90,10]],e={...entry(),inc:5};
 assert.equal(rec({entry:e,sessions:visits([top])}).status,'hold','one visit may just be a mid-session change');
 const up=rec({entry:e,sessions:visits([top,top])});assert.equal(up.up,true);assert.deepEqual(plan(up),[[105,6],[95,6],[95,6]]);
 const next=rec({entry:e,sessions:visits([top,[[105,6],[95,8],[95,7]]])});assert.equal(next.status,'reps');assert.deepEqual(plan(next),[[105,7],[95,9],[95,8]]);
 assert.equal(rec({entry:e,sessions:visits([[[100,10],[100,10],[100,10]],top])}).status,'hold');
});
test('a lifter who follows the targets keeps moving through misses and resets',()=>{
 const e={name:'Leg press',equipment:'machine',basis:'stack',variant:'a',min:8,max:12,sets:2,inc:5},log=[];let clock=now,best=170;const seen=[];
 for(let i=0;i<40;i++){
  const t=C.recommend({entry:e,sessions:log,now:clock});
  const sets=t.sets.map(s=>{const w=s.w===''?100:s.w,limit=Math.floor(30*(best/w-1)),r=Math.max(1,Math.min(s.r,limit));return{w,r,rir:Math.min(4,limit-r),done:true}});
  seen.push(t.status);log.push({id:'s'+i,date:clock,entries:[{...e,plannedSetCount:2,sets}]});best+=.35;clock+=4*864e5;
 }
 const loads=log.map(s=>s.entries[0].sets[0].w);
 assert.ok(Math.max(...loads)>=125,'load rises: '+loads);
 let run=1,longest=1;for(let i=1;i<log.length;i++){const a=JSON.stringify(log[i-1].entries[0].sets.map(s=>[s.w,s.r])),b=JSON.stringify(log[i].entries[0].sets.map(s=>[s.w,s.r]));run=a===b?run+1:1;longest=Math.max(longest,run)}
 assert.ok(longest<=4,'never the same visit more than four times running: '+longest+' '+seen);
});
