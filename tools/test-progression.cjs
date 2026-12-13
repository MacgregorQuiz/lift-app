// End-to-end progression: follow the app's own suggestions for 8 weeks (4 days/week) and check that reps build,
// weight goes up at the top of the range, a set to failure holds, recovery trims don't block progress, and
// every program day keeps coming round. Synthetic data, simulated clock. Run with the site at LIFT_URL (default http://127.0.0.1:8000).
const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{const c=await b.newContext({serviceWorkers:'block'});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
 await c.route('**/health.json*',r=>r.fulfill({contentType:'application/json',body:'{"updated":null,"days":[]}'}));
 await p.goto(process.env.LIFT_URL||'http://127.0.0.1:8000/');await p.waitForFunction(()=>window.LIFT&&!document.querySelector('nav button[disabled]'));
 const run=o=>p.evaluate(o=>{const S=LIFT.S;S.sessions=[];S.active=null;const day=864e5,now=Date.now(),dates=[];
  for(let i=o.days;i>=1;i--){const t=new Date(now-i*day);if(o.dow.includes(t.getDay()))dates.push(t.getTime()-6*36e5)}
  const trims=[];let k=0;const real=Date.now;
  try{for(const dt of dates){k++;Date.now=()=>dt;const d=o.force&&o.force[k]?S.days.find(x=>x.name===o.force[k]):nextDay();startWorkout(d);const W=S.active;
   for(const e of W.entries){e.sets.forEach((s,j)=>{if(s.w===''||s.w==null)s.w=e.compound?60:20;s.r=Number(s.r)||e.min;s.rir=o.failAt===k&&j===0?'0':'';s.done=true});if(e.recoveryNote)trims.push(k)}
   W.end=dt+3e6;S.sessions.push(W);S.active=null}}finally{Date.now=real}
  const track=n=>S.sessions.filter(s=>s.entries.some(e=>e.name===n)).map(s=>s.entries.find(x=>x.name===n).sets.map(x=>[+x.w,+x.r]));
  return{order:S.sessions.map(s=>s.dayName),inc:track('Incline DB Press'),lat:track('Lateral Raise'),trims}},o);
 // 8 weeks on a 4-day schedule
 let r=await run({days:56,dow:[1,2,4,5]});
 assert.deepEqual(r.order.slice(0,8),['Upper A','Lower A','Upper B','Lower B','Upper A','Lower A','Upper B','Lower B'],'program order is kept');
 assert.deepEqual(r.inc.slice(0,6).map(s=>s[0]),[[60,6],[60,7],[60,8],[60,9],[60,10],[65,6]],'reps build to the top, then weight goes up and reps reset');
 assert.ok(r.lat.some(s=>s[0][0]>20),'small dumbbell lifts also progress');
 // a set to failure holds the next session
 r=await run({days:21,dow:[1,2,4,5],failAt:5});assert.deepEqual(r.inc.map(s=>s[0]),[[60,6],[60,7],[60,7]]);
 // daily upper/lower: recovery trims happen, but progress continues through them
 r=await run({days:14,dow:[0,1,2,3,4,5,6],force:{1:'Upper A',2:'Upper B'}});
 assert.ok(r.trims.length>0,'trims applied');const reps=r.inc.map(s=>s[0][1]);assert.ok(reps.every((x,i)=>i===0||x>reps[i-1]),'reps keep rising through trims: '+reps);
 // every program day keeps coming round
 assert.deepEqual([...new Set(r.order)].sort(),['Lower A','Lower B','Upper A','Upper B']);
 assert.deepEqual(errs,[]);console.log('PASS: 8-week progression, failure hold, trims do not block, all days rotate');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
