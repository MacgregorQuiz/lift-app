// The 3D character: what earns each part of it, the sculpting, the stage, and life without 3D. Same setup as the other browser tests.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
 const open=async(init,size={width:390,height:844})=>{
  const p=await (await browser.newContext({viewport:size,serviceWorkers:'block'})).newPage();p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));p.on('dialog',d=>d.accept());
  await p.route('**/health.json*',r=>r.fulfill({contentType:'application/json',body:'{"updated":null,"days":[]}'}));if(init)await init(p);
  await p.goto(process.env.LIFT_URL||'http://127.0.0.1:8000/');await p.waitForFunction(()=>window.LIFT&&storageReady&&!document.querySelector('#tabs button[disabled]'));
  await p.evaluate(()=>{
   window.day=n=>addDays(ymd(),-n);
   window.lift=(n,muscle,sets,done=true)=>({id:'s'+n+muscle,date:ymdToT(day(n))+36e5,end:ymdToT(day(n))+72e5,dayId:'d',dayName:'Day',entries:[{name:muscle+' lift',muscle,compound:true,min:6,max:10,inc:5,equipment:'machine',basis:'total',notes:'',sets:Array.from({length:sets},()=>({w:100,r:8,rir:'2',done}))}]});
   window.look=(sessions,more=()=>{},fresh=true)=>{if(fresh)localStorage.removeItem('lift.olympus');S.sessions=sessions;S.food={};S.manual={};S.meals={};S.hlog={};S.screen={};H.days=[];S.goals.lifts=4;S.goals.protein=150;S.goals.sleep=8;more();MEMO.clear();const s=Ascent.state();return{m:Object.fromEntries(s.muscles.map(m=>[m.name,m.n])),tier:Object.fromEntries(s.muscles.map(m=>[m.name,m.tier])),lock:s.lock,...Object.fromEntries(s.traits.map(t=>[t.k,t.n]))}};
  });return p};
 const ready=p=>p.waitForFunction(()=>document.querySelector('.fig')&&!document.querySelector('#acBox').classList.contains('busy'),null,{timeout:40000});
 try{
  const p=await open();
  // ---- the body comes from completed sets ----
  const r=await p.evaluate(()=>({
   none:look([]),one:look([lift(1,'Chest',5)]),undone:look([lift(1,'Chest',5,false)]),legs:look([lift(1,'Quads',5)]),
   marathon:look([lift(1,'Chest',60)]),spread:look([lift(1,'Chest',10),lift(8,'Chest',10),lift(15,'Chest',10)]),
   odd:look([null,{id:'x'},{id:'y',date:Date.now()-1,entries:[null,{muscle:'Chest'},{muscle:'Wings',sets:[{r:5,done:true}]}]},lift(1,'Back',2)],()=>{S.food[day(1)]=[null];S.meals[day(1)]=null;S.meals[day(2)]={prep:'x'}}),
   ate:look([],()=>{S.food[day(1)]=[{p:160,k:1}];S.manual[day(1)]={sleep:8};S.meals[day(1)]={prep:2,out:[]}})}));
  assert.equal(r.none.m.Chest,0);assert.equal(r.none.tier.Chest,0);assert.equal(r.none.lock.v,0);
  assert.equal(r.one.m.Chest,5);assert.equal(r.one.tier.Chest,1);assert.equal(r.one.m.Triceps,2,'helpers get a share');assert.equal(r.undone.m.Chest,0);
  assert.equal(r.legs.m.Glutes,2);assert.equal(r.marathon.m.Chest,10,'no reward for piling on sets');assert.equal(r.spread.m.Chest,30);
  assert.equal(r.odd.m.Back,2,'broken rows are skipped');
  assert.equal(r.ate.looks,2);assert.equal(r.ate.wealth,3,'two prepped meals and a strong habit day');
  // ---- habits, lessons, and the last two weeks ----
  const h=await p.evaluate(()=>{const mine=()=>{S.habits=[{id:'a',name:'A',stack:'am',since:day(40)},{id:'b',name:'B',stack:'am',since:day(40)}];for(let i=1;i<12;i++)S.hlog[day(i)]={a:1,b:1}};
   const a=look([],mine),b=look([],()=>{mine();S.habits.push({id:'c',name:'C',stack:'pm',since:day(40)})},false);
   const full=look([1,2,4,5,8,9,11,12].map(n=>lift(n,'Chest',2))),rest=look([lift(1,'Chest',2),lift(30,'Chest',2)]);
   look([]);const w0=Ascent.state().traits[2].n;Olympus.nextRest();paint();const w1=Ascent.state().traits[2].n;paint();closeSheet();return{a:a.wealth,b:b.wealth,full:full.lock,rest:rest.lock.v,w:[w0,w1,Ascent.state().traits[2].n]};
   function paint(){document.querySelector('#timerQuote').onclick()}});
  assert.equal(h.a,11);assert.equal(h.b,4,'days older than a week stay earned when habits change');
  assert.equal(h.full.v,1,'planned rest days cost nothing');assert.equal(h.full.name,'Locked in');assert.ok(h.rest>0&&h.rest<.2);
  assert.deepEqual(h.w,[0,1,1],'each story counts once');
  const k=await p.evaluate(()=>{const two=()=>{S.habits=[{id:'a',name:'A',stack:'am',since:day(40)},{id:'b',name:'B',stack:'am',since:day(40)}];for(let i=1;i<6;i++)S.hlog[day(i)]={a:1,b:1}};
   const a=look([],two).wealth,b=look([],()=>{two();S.habits.push({id:'c',name:'C',stack:'pm',since:day(0)})}).wealth;
   const late=lift(1,'Back',10),early=lift(1,'Chest',20);late.date+=36e5;const order=look([late,early]).m,ahead=look([lift(-2,'Chest',5)]);
   localStorage.setItem('lift.olympus','{"read":{"length":"<img src=x onerror=boom()>"}}');localStorage.setItem('lift.hero.face','{"skin":"length","hair":-1}');MEMO.clear();const w=Ascent.state().traits[2],f=Ascent.look('now');localStorage.removeItem('lift.hero.face');
   return{a,b,back:order.Back,chest:ahead.m.Chest,lock:ahead.lock.v,from:w.from,skin:f.skin.length}});
  assert.equal(k.a,5);assert.equal(k.b,5,'a habit added today changes nothing earned before');
  assert.equal(k.back,0,'the daily limit goes to the earlier workout');assert.equal(k.chest+k.lock,0,'nothing for the future');assert.ok(!k.from.includes('<'));assert.equal(k.skin,3);
  // ---- the sculpture: sound geometry at every stage ----
  const g=await p.evaluate(()=>['start','god'].map(k=>{const m=Sculptor.build(Ascent.look(k));let bad=0,wide=0;for(const v of m.P)if(!Number.isFinite(v))bad++;for(const v of m.N)if(!Number.isFinite(v))bad++;for(const i of m.I)if(i>=m.n)bad++;
   for(let i=0;i<m.n;i++){const s=m.K[i*4]+m.K[i*4+1]+m.K[i*4+2]+m.K[i*4+3];if(Math.abs(s-1)>.01)bad++;if(m.M[i]===0&&m.P[i*3+1]>1.25&&m.P[i*3+1]<1.45)wide=Math.max(wide,m.P[i*3])}return{n:m.n,bad,wide}}));
  assert.equal(g[0].bad+g[1].bad,0);assert.ok(g[1].wide>g[0].wide+.02,'training broadens the shoulders');assert.ok(g[1].n<130000);
  // ---- the stage ----
  await p.evaluate(()=>{look([lift(1,'Chest',5)]);go('ascent')});await ready(p);
  assert.ok(await p.evaluate(()=>(Ascent.pic()||'').length===0||Ascent.pic().startsWith('data:image')));
  const y0=await p.evaluate(()=>Figure.yaw),b=await p.locator('.fig').boundingBox();
  await p.mouse.move(b.x+100,b.y+150);await p.mouse.down();await p.mouse.move(b.x+220,b.y+150,{steps:5});await p.mouse.up();
  assert.ok(await p.evaluate(()=>Figure.yaw)>y0+1,'dragging turns the figure');
  await p.locator('.fig').focus();const y1=await p.evaluate(()=>{Figure.turn(0);return Figure.yaw});await p.keyboard.press('ArrowRight');assert.ok(await p.evaluate(()=>Figure.yaw)>y1);
  for(const a of['flex','lift','win']){await p.click(`[data-act=${a}]`);assert.equal(await p.evaluate(()=>Figure.act),a)}
  await p.click('[data-stage=god]');await ready(p);await p.click('[data-stage=start]');await p.click('[data-stage=now]');await ready(p); // quick changes settle on the last one
  // losing the graphics context, as phones do in the background, while a new look is on its way
  await p.evaluate(()=>{const x=document.querySelector('.fig').getContext('webgl2').getExtension('WEBGL_lose_context');document.querySelector('[data-stage=god]').click();x.loseContext();setTimeout(()=>{document.querySelector('[data-stage=now]').click();x.restoreContext()},300)});
  await p.waitForTimeout(600);await ready(p);await p.waitForFunction(()=>Figure.moving);assert.equal(await p.evaluate(()=>Figure.shown===JSON.stringify(Ascent.look('now'))),true,'the look asked for last is the one restored');
  await p.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));await p.waitForFunction(()=>!Figure.moving);await p.evaluate(()=>scrollTo(0,0));await p.waitForFunction(()=>Figure.moving);
  await p.click('#acFace');await p.click('[data-k=skin][data-i="4"]');await p.click('#fcOk');await ready(p);assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('lift.hero.face')).skin),4);
  await p.click('[data-trait="1"]');assert.match(await p.innerText('#sheet'),/Wealth[\s\S]*Purple cape/);await p.click('#trOk');
  assert.equal(await p.locator('.body-grid>div').count(),10);
  await p.click('[data-go=olympus]');assert.equal(await p.innerText('#title'),'Olympus');await p.waitForTimeout(400);
  assert.equal(await p.evaluate(()=>Figure.moving),false,'drawing stops off the page');
  // ---- after a workout ----
  await p.evaluate(()=>{look([]);S.active=null;save();startWorkout(S.days.find(d=>d.exercises.length));Object.assign(S.active.entries[0].sets[0],{w:50,r:8,rir:'2',done:true});finishWorkout()});
  assert.match(await p.innerText('.earned'),/now Awake/);await p.click('#sYou');assert.equal(await p.innerText('#title'),'Ascent');await ready(p);assert.equal(await p.evaluate(()=>Figure.act),'win');
  assert.deepEqual(p.errors,[]);
  // ---- calm and small ----
  const c=await open(q=>q.emulateMedia({reducedMotion:'reduce'}),{width:320,height:640});await c.evaluate(()=>go('ascent'));await ready(c);await c.waitForTimeout(500);
  assert.equal(await c.evaluate(()=>Figure.moving),false,'nothing moves unasked with motion off');assert.equal(await c.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);assert.deepEqual(c.errors,[]);await c.close();
  // ---- no 3D: the page still says everything ----
  const n=await open(q=>q.addInitScript(()=>{const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return t==='webgl2'?null:g.call(this,t,...a)}}));
  await n.evaluate(()=>go('ascent'));await n.waitForSelector('.stage-wait.none');assert.match(await n.innerText('#view'),/isn’t available[\s\S]*Body[\s\S]*Wisdom/);assert.deepEqual(n.errors,[]);await n.close();
  // ---- no worker: sculpted on the page instead ----
  const w=await open(q=>q.route('**/figure-mesh.js',(r,q)=>q.resourceType()==='script'&&!q.url().includes('?')?r.abort():r.continue()));
  await w.evaluate(()=>go('ascent'));await ready(w);assert.equal(await w.locator('.stage-wait.none').count(),0);await w.close();
  console.log('PASS: character growth, sculpture, stage, finish flow, reduced motion, no-3D fallback');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
