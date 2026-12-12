// Gym mode: one exercise at a time, logging, auto-advance, rest timer, PR callout, wake lock, list toggle, finish.
// Run with the site served at LIFT_URL (default http://127.0.0.1:8000).
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});let failed=0;const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,serviceWorkers:'block'});const p=await c.newPage();
const errs=[];p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});p.on('dialog',d=>d.accept());
const ok=(n,v)=>{if(!v)failed++;console.log((v?'PASS ':'FAIL ')+n)};
await p.addInitScript(()=>{Object.defineProperty(navigator,'wakeLock',{configurable:true,value:{request:async()=>{window.__wl=(window.__wl||0)+1;const l=new EventTarget();l.release=async()=>{window.__wl--;l.dispatchEvent(new Event('release'))};return l}}})});
await p.goto(process.env.LIFT_URL||'http://127.0.0.1:8000/');await p.waitForTimeout(900);
// seed one past session of the next day so history/PR logic has something to beat
await p.evaluate(()=>{const S=LIFT.S;const d=LIFT.nextDay();const all=S.days.flatMap(x=>x.exercises);const now=Date.now();S.sessions.push({id:'old',date:now-3*864e5,dayId:d.id,dayName:d.name,end:now-3*864e5+3e6,entries:all.map(e=>({exId:e.id,name:e.name,muscle:e.muscle,compound:e.compound,min:e.min,max:e.max,inc:e.inc,equipment:e.equipment,basis:e.basis,sets:[...Array(Number(e.sets)||2)].map(()=>({w:50,r:e.min,rir:2,done:true}))}))});localStorage.setItem('lift.v1',JSON.stringify(Object.assign(S,{mt:Date.now()})))});
await p.reload();await p.waitForTimeout(900);
await p.click('nav [data-v=home]');await p.click('#start');await p.waitForTimeout(400);
ok('gym mode is default',await p.isVisible('#gmLog'));ok('wake lock held',await p.evaluate(()=>window.__wl===1));
const name0=await p.textContent('.gm-name');const n0=await p.evaluate(()=>LIFT.S.active.entries[0].sets.length);

await p.fill('#gmW','60');await p.click('[data-gr="1"]');await p.click('[data-grir="2"]');await p.click('#gmLog');await p.waitForTimeout(300);
const st=await p.evaluate(()=>{const e=LIFT.S.active.entries[0];return{done:e.sets[0].done,w:e.sets[0].w,rir:e.sets[0].rir,carry:e.sets[1].w}});
ok('set logged with weight/rir and weight carried forward',st.done&&st.w===60&&st.rir==='2'&&st.carry===60);
ok('timer running with next label',await p.isVisible('#timer')&&/Next: set 2/.test(await p.textContent('#timerNext')));
ok('PR toast',/New best/.test(await p.textContent('#toast').catch(()=>'')));

for(let i=1;i<n0;i++){await p.click('#gmLog');await p.waitForTimeout(150)}
ok('auto-advanced to exercise 2',(await p.textContent('.gm-name'))!==name0&&/Exercise 2 of/.test(await p.textContent('.gm-card .k')));
await p.click('[data-gx="0"]');await p.click('[data-gs="0"]');await p.waitForTimeout(150);ok('edit done set shows Update',/Update set 1/.test(await p.textContent('#gmLog')));
await p.click('#gmList');await p.waitForTimeout(200);ok('list view toggle',await p.isVisible('#gmOn')&&await p.locator('.card.ex').count()>3);
await p.click('#gmOn');await p.waitForTimeout(200);ok('back to gym mode',await p.isVisible('#gmLog'));
// add exercise in gym mode
await p.click('#gmAddEx');await p.fill('#exQ','Hammer');await p.click('.prow:has-text("Hammer Curl")');await p.waitForTimeout(200);ok('add exercise jumps to it',(await p.textContent('.gm-name'))==='Hammer Curl');

// finish
await p.click('#fin');await p.waitForTimeout(400);
ok('finish saves session + releases wake lock',await p.evaluate(()=>!LIFT.S.active&&LIFT.S.sessions.length===2&&window.__wl===0)&&await p.isVisible('#sdone'));

if(errs.length){failed++;console.log(errs.join('\n'))}await b.close();if(failed){console.log(failed+' failure(s)');process.exitCode=1}else console.log('PASS: gym mode')})();
