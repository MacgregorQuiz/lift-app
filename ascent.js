'use strict';
// Ascent: a 3D figure who starts as a mortal and changes with the training, sleep, food, habits and
// lessons that were really logged. Everything here is worked out from saved data, like Olympus.
// What has been earned never shrinks. Only posture and light follow the last two weeks.
const Ascent=(()=>{
 const FACE='lift.hero.face', PIC='lift.hero.pic', WEEK=10, DAY=20, FULL=200;
 const TIERS=['Dormant','Awake','Shaped','Carved','Heroic','Godlike'], AT=[1,15,50,110,FULL];
 const tierOf=(n,at)=>at.filter(x=>n>=x).length;
 const TRAITS={
  looks:{name:'Looks',at:[5,20,50,100,200],unit:'good nights and protein days',how:'One for each night you reach your sleep goal and each day you reach your protein goal.',gives:['Rested eyes','Healthy colour','Full, curled hair','A bronzed glow','The face of a god']},
  wealth:{name:'Wealth',at:[10,40,120,250,500],unit:'coins',how:'One coin for each day you keep 80% of your habits, and one for each prepped meal you eat instead of eating out.',gives:['Leather belt and first coins','Bronze bracers','Gold belt and trim','Crimson cape and amphora','Purple cape, gold greaves and a hoard']},
  wisdom:{name:'Wisdom',at:[3,12,25,45,70],unit:'lessons',how:'One for each week you complete the training labour, each lift you set a record on, and each quote whose story you open.',gives:['Three scrolls','Athena’s owl','A philosopher’s beard and more scrolls','A golden owl','The full beard of Zeus']}
 };
 const store=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}};
 const SKINS=[['Fair',1.1,1.1,1.12],['Light',1,1,1],['Olive',.86,.84,.78],['Brown',.66,.60,.54],['Deep',.46,.40,.36]], HAIRS=[['Black',.07,.055,.05],['Brown',.17,.09,.045],['Auburn',.36,.13,.06],['Blond',.62,.45,.22],['Silver',.62,.61,.6]];
 const face=()=>{let f={};try{f=JSON.parse(store(FACE))||{}}catch(e){}return{skin:Number.isInteger(f.skin)&&SKINS[f.skin]?f.skin:1,hair:Number.isInteger(f.hair)&&HAIRS[f.hair]?f.hair:1,beard:f.beard!==false}};

 // ---- what the log says ----
 // Up to ten sets a muscle a week count, inside Olympus's daily limit, so a steady routine is what builds him.
 // Helper muscles get the same share of a set as in recovery: leg presses also wake the glutes.
 function muscles(){
  const week=new Map(),day=new Map(),give=(m,w,n)=>{const k=w+m,had=week.get(k)||0,c=Math.min(n,WEEK-had);if(m in out&&c>0){out[m]+=c;week.set(k,had+c)}},out=Object.fromEntries(MUSCLES.map(m=>[m,0])),now=Date.now();
  for(const s of (S.sessions||[]).filter(s=>s&&Number.isFinite(+s.date)&&s.date<=now).sort((a,b)=>a.date-b.date)){
   const d=ymd(s.date),w=ymd(weekStart(s.date));
   for(const e of s.entries||[]){if(!e||!(e.muscle in out))continue;const n=(e.sets||[]).filter(x=>x&&x.done!==false&&+x.r>0).length,had=day.get(d)||0,c=Math.min(n,DAY-had);if(c<=0)continue;day.set(d,had+c);
    give(e.muscle,w,c);for(const[m,share]of Object.entries(Recovery.HELP[e.muscle]||{}))give(m,w,c*share)}}
  for(const m of MUSCLES)out[m]=Math.floor(out[m]+1e-9);return out}
 const protein=d=>(Array.isArray(S.food?.[d])?S.food[d]:[]).reduce((a,x)=>a+(+x?.p||0),0);
 const stack=d=>{try{return dayStack(d)}catch(e){return{n:0,hit:0}}};
 // A strong day needs at least three tracked habits, or all of them if there are fewer.
 function strongDays(t){
  // Judge a day by the habits that existed then, so adding one today never changes yesterday.
  const need=d=>Math.max(1,Math.min(3,(S.habits||[]).filter(h=>!h.since||h.since<=d).length)),days=new Set([...(S.sessions||[]).map(s=>Number.isFinite(+s?.date)?ymd(s.date):''),...Object.keys(S.manual||{}),...Object.keys(S.screen||{}),...Object.keys(S.hlog||{}),...Object.keys(S.food||{}),...Object.keys(S.meals||{}),...(H.days||[]).map(x=>x?.date)]);
  const good=[...days].filter(d=>/^\d{4}-\d\d-\d\d$/.test(d)&&d<=t&&(s=>s.n>=need(d)&&s.hit/s.n>=.8)(stack(d)));
  // Health forgets nights after a year and habits get edited, so strong days settle for good after a week.
  const v=Olympus.load(),old=Array.isArray(v.strong)?v.strong:[],line=addDays(t,-7),all=[...new Set([...good,...old.filter(d=>d<line)])].sort(),settled=all.filter(d=>d<line);
  if(settled.join()!==old.join())Olympus.keep({...v,strong:settled});
  return all.length}
 // The last fourteen days, using only what is actually being tracked.
 function locked(t){
  const days=Array.from({length:14},(_,i)=>addDays(t,-i)),set=new Set((S.sessions||[]).filter(s=>s&&Number.isFinite(+s.date)&&s.date<=Date.now()&&(s.entries||[]).some(e=>(e?.sets||[]).some(x=>x&&x.done!==false&&+x.r>0))).map(s=>ymd(s.date)));
  const goal=Math.max(1,Math.min(7,S.goals.lifts||3))*2,parts=[];
  const trained=days.filter(d=>set.has(d)).length;parts.push({name:'Training',have:trained,need:goal,unit:'days'});
  if(days.some(d=>(S.food?.[d]||[]).length))parts.push({name:'Protein',have:days.filter(d=>protein(d)>=S.goals.protein).length,need:10,unit:'days'});
  const h=days.map(d=>sleepRec(d).hours);if(h.some(x=>x!==null))parts.push({name:'Sleep',have:h.filter(x=>x!==null&&x>=S.goals.sleep-.25).length,need:10,unit:'nights'});
  // habits nobody is ticking off are not being tracked, so they are left out rather than scored as misses
  const past=days.slice(1),ticked=past.some(d=>Object.keys(S.hlog?.[d]||{}).length),val=(h,d)=>{try{return hv(h,d)}catch(e){return null}};
  const used=(S.habits||[]).filter(h=>h&&(h.auto?h.auto!=='weigh'||past.some(d=>val(h,d)===1):ticked));
  let a=0,b=0;for(const d of past)for(const h of used){const v=val(h,d);if(v!==null){b++;if(hit(h,v))a++}}if(b>=7)parts.push({name:'Habits',have:Math.round(a/b*100),need:80,unit:'%'});
  const v=parts.reduce((q,p)=>q+Math.min(1,p.have/p.need),0)/parts.length;
  return{v,parts,name:v>=.85?'Locked in':v>=.6?'On track':v>=.3?'Warming up':'Resting'}}
 function compute(){
  const t=ymd(),o=Olympus.state(),m=muscles(),sv=Math.max(0,S.settings.eatOutCost-S.settings.prepCost)||0;
  const prep=Object.entries(S.meals||{}).reduce((a,[d,x])=>a+(d<=t?Math.max(0,Math.min(3,+x?.prep||0)):0),0),strong=strongDays(t),read=Olympus.stories().length;
  const n={looks:o.c.rest+o.c.fuel,wealth:strong+prep,wisdom:o.c.weeks+o.c.lifts+read};
  const from={looks:`${o.c.rest} good nights, ${o.c.fuel} protein days`,wealth:`${strong} strong habit days, ${prep} prepped meals${prep*sv>=1?', about $'+fmtN(Math.round(prep*sv))+' saved':''}`,wisdom:`${o.c.weeks} training weeks, ${o.c.lifts} lifts with a record, ${read} stories read`};
  const traits=Object.keys(TRAITS).map(k=>({k,...TRAITS[k],n:n[k],tier:tierOf(n[k],TRAITS[k].at),from:from[k]}));
  return{o,traits,lock:locked(t),muscles:MUSCLES.map(name=>({name,n:m[name],tier:tierOf(m[name],AT),v:Math.min(1,Math.pow(m[name]/FULL,.6))}))}}
 const state=()=>memo('ascent'+ymd()+Olympus.stories().length,compute);

 // ---- what that looks like ----
 function dress({v,looks,wealth,wisdom,lock,level}){
  const f=face(),rank=[3,5,8,11,14,18,22,27].filter(l=>level>=l).length,q=x=>Math.round(x*20)/20,sk=SKINS[f.skin],hr=HAIRS[f.hair];
  return{m:Object.fromEntries(MUSCLES.map(k=>[k,q(v[k]||0)])),looks:q(looks),wealth,wisdom,lock:q(lock),beard:!f.beard?0:wisdom>=5?1:wisdom>=3?.45:0,laurel:level>=14?2:level>=5?1:0,rank,glow:level>=27?1:level>=22?.75:level>=18?.5:0,power:q(MUSCLES.reduce((a,k)=>a+(v[k]||0),0)/MUSCLES.length),skin:sk.slice(1),hair:hr.slice(1)}}
 const part=(n,at)=>{const t=tierOf(n,at);return Math.min(1,(t+(t<at.length?(n-(at[t-1]||0))/(at[t]-(at[t-1]||0)):0))/at.length)};
 const now=st=>dress({v:Object.fromEntries(st.muscles.map(m=>[m.name,m.v])),looks:part(st.traits[0].n,TRAITS.looks.at),wealth:st.traits[1].tier,wisdom:st.traits[2].tier,lock:st.lock.v,level:st.o.level});
 const every=x=>Object.fromEntries(MUSCLES.map(k=>[k,x]));
 const STAGES={start:()=>dress({v:every(0),looks:0,wealth:0,wisdom:0,lock:0,level:1}),now:()=>now(state()),god:()=>dress({v:every(1),looks:1,wealth:5,wisdom:5,lock:1,level:27})};

 // ---- the screen ----
 let stage='now',greet=false;
 const bar=(v,label)=>`<div class="bar" role="img" aria-label="${label}"><i style="width:${Math.max(2,Math.min(100,v*100))}%"></i></div>`;
 const nextAt=(n,at)=>at.find(x=>n<x);
 const story=st=>`Your character, ${st.o.rank}, level ${st.o.level}. ${st.lock.name}. ${st.muscles.filter(m=>m.tier).length} of 10 muscles awake. Drag or use the arrow keys to turn, tap to flex.`;
 function view(){
  const st=state(),o=st.o,pic=store(PIC),plan=new Set(S.days.flatMap(d=>d.exercises.map(e=>e.muscle)));
  $('#title').textContent='Ascent';$('#sub').textContent='Your character';
  $('#topRight').innerHTML='<button class="mini" id="acFace">Customize</button>';$('#acFace').onclick=faceSheet;
  $('#view').innerHTML=segNav([['ascent','Character'],['olympus','Gallery']],'ascent')+`<div class="card stage olym-hero" data-day="${ymd()}">
    <div class="stage-top"><div><div class="k">Level ${o.level}</div><b class="olym-r">${o.rank}</b></div><div class="stage-lock"><b>${Math.round(st.lock.v*100)}%</b><span>${st.lock.name}</span></div></div>
    <div class="stage-box" id="acBox"><div class="stage-wait" id="acWait">${pic?`<img src="${esc(pic)}" alt="">`:''}<span>Sculpting…</span></div></div>
    <div class="stage-acts"><button data-act="flex">Flex</button><button data-act="lift">Lift</button><button data-act="win">Celebrate</button><button id="acZoom" aria-pressed="false">Zoom</button></div>
    <div class="seg" id="acStage">${[['start','Day one'],['now','Now'],['god','Ascended']].map(([k,l])=>`<button data-stage="${k}" class="${k===stage?'on':''}" aria-pressed="${k===stage}">${l}</button>`).join('')}</div>
    ${Olympus.levelBar(o)}<div class="row sp mu sm" style="margin-top:8px"><span>${fmtN(o.glory)} glory</span><span>${fmtN(o.to-o.glory)} to level ${o.level+1}</span></div></div>
   <h2>How locked in you are</h2><div class="card"><div class="row sp"><div><div class="stat">${Math.round(st.lock.v*100)}<span class="mu sm"> %</span></div><div class="mu sm">${st.lock.name} · last 14 days</div></div></div>
    ${st.lock.parts.map(p=>`<div class="lockrow"><span>${p.name}</span>${bar(p.have/p.need,`${p.name}: ${p.have} of ${p.need} ${p.unit}`)}<b>${p.unit==='%'?p.have+'%':p.have+' / '+p.need}</b></div>`).join('')}
    <p class="mu sm" style="margin-top:12px">This sets posture and light. Planned rest days don’t count against you, and nothing you have earned shrinks.</p></div>
   <h2>Body</h2><div class="card body-grid">${st.muscles.map(m=>{const g=nextAt(m.n,AT);return`<div class="t${m.tier}"><div class="row sp"><b>${m.name}</b><span>${TIERS[m.tier]}</span></div>${bar(m.v,`${m.name}, ${TIERS[m.tier]}`)}<small>${!m.tier&&!plan.has(m.name)?'Not in your plan yet':g?`${fmtN(g-m.n)} set${g-m.n===1?'':'s'} to ${TIERS[m.tier+1]}`:'Complete'}</small></div>`}).join('')}</div>
   <h2>Looks, wealth and wisdom</h2>${st.traits.map((x,i)=>{const g=nextAt(x.n,x.at);return`<button class="card trait" data-trait="${i}"><span class="row sp"><b class="olym-r">${x.name}</b><span class="mu sm">${x.tier} of 5</span></span>${bar(part(x.n,x.at),`${x.name}, ${x.tier} of 5 unlocked`)}<small>${g?`Next: ${x.gives[x.tier]} · ${fmtN(x.n)} / ${fmtN(g)} ${x.unit}`:'Everything unlocked'}</small></button>`}).join('')}
   <details class="card"><summary class="k">How your character grows</summary><p class="mu sm">Each completed set grows the muscle it trained, and gives a share to the muscles that help. Up to ${WEEK} sets a muscle a week count, so a steady routine builds faster than marathon sessions. A muscle reaches ${TIERS[5]} after ${FULL} counted sets.</p><p class="mu sm">Looks come from sleep and protein, wealth from habits and prepped meals, wisdom from full training weeks, records and the stories behind the quotes. Level and rank come from glory in the Gallery, and bring the laurel at level 5, a gold one at 14 and the halo at 18.</p><p class="mu sm">It is worked out from your log, so past training already counts. It is a game, not a picture of your real body.</p></details>`;
  document.querySelectorAll('[data-stage]').forEach(b=>b.onclick=()=>{stage=b.dataset.stage;document.querySelectorAll('[data-stage]').forEach(x=>{const on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on)});place()});
  document.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>Figure.play(b.dataset.act));
  $('#acZoom').onclick=e=>{const on=e.target.getAttribute('aria-pressed')!=='true';e.target.setAttribute('aria-pressed',on);e.target.classList.toggle('on',on);Figure.close(on)};
  document.querySelectorAll('[data-trait]').forEach(b=>b.onclick=()=>traitSheet(state().traits[b.dataset.trait]));
  Figure.close(false);place()}
 let turn=0;
 async function place(){
  const box=$('#acBox'),id=++turn,which=stage,w=$('#acWait');if(!box)return;box.classList.add('busy');
  let ok=false;try{ok=await Figure.mount(box,STAGES[which](),story(state()))}catch(e){console.error(e)}
  if(ok===null||id!==turn||!box.isConnected)return;box.classList.remove('busy');
  if(!ok){w.classList.add('none');w.querySelector('span').textContent='3D isn’t available in this browser. Your progress is all here below.';document.querySelectorAll('.stage-acts button,#acStage button').forEach(b=>b.disabled=true);return}
  w.querySelector('img')?.remove();
  if(which==='now')requestAnimationFrame(()=>{if(id!==turn||!box.isConnected)return;const p=Figure.snapshot();if(p.length>2000&&p.length<8e4)store(PIC,p)});
  if(greet){greet=false;Figure.play('win')}}
 function traitSheet(x){
  openSheet(`<div class="k" style="text-align:center">${x.tier} of 5 unlocked</div><h1 style="text-align:center">${x.name}</h1><p class="lore">${x.how}</p>
   <div class="gifts">${x.gives.map((g,i)=>`<div class="labour ${i<x.tier?'ok':''}"><span class="lab-d" aria-hidden="true">${i<x.tier?'✓':''}</span><span><b>${g}</b><small>${i<x.tier?'Unlocked':`${fmtN(Math.min(x.n,x.at[i]))} of ${fmtN(x.at[i])} ${x.unit}`}</small></span></div>`).join('')}</div>
   <p class="mu sm" style="text-align:center">So far: ${esc(x.from)}.</p><button class="big" id="trOk">Done</button>`);$('#trOk').onclick=closeSheet}
 function faceSheet(){
  const f=face(),sw=(k,list)=>`<div class="swatches" role="group">${list.map((c,i)=>`<button data-k="${k}" data-i="${i}" class="${f[k]===i?'on':''}" aria-pressed="${f[k]===i}" aria-label="${c[0]}"><i style="background:rgb(${(k==='skin'?c.slice(1).map((v,j)=>v*[.78,.56,.42][j]):c.slice(1)).map(v=>Math.round(Math.min(1,v)*255)).join()})"></i>${c[0]}</button>`).join('')}</div>`;
  openSheet(`<h3>Make the character yours</h3><div class="k" style="margin-top:14px">Skin</div>${sw('skin',SKINS)}<div class="k" style="margin-top:14px">Hair</div>${sw('hair',HAIRS)}<label class="row" style="margin:16px 0"><input type="checkbox" id="fcBeard" ${f.beard?'checked':''}> Grow a beard with wisdom</label><button class="big" id="fcOk">Done</button>`);
  const set=o=>{store(FACE,JSON.stringify({...face(),...o}))};
  document.querySelectorAll('.swatches button').forEach(b=>b.onclick=()=>{set({[b.dataset.k]:+b.dataset.i});document.querySelectorAll(`.swatches [data-k="${b.dataset.k}"]`).forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',x===b)});place()});
  $('#fcBeard').onchange=e=>{set({beard:e.target.checked});place()};$('#fcOk').onclick=closeSheet}

 // ---- after a workout: what changed ----
 function grown(before){if(!before)return[];const st=state(),out=[];
  for(const m of st.muscles){const b=before.muscles.find(x=>x.name===m.name);if(m.tier>b.tier)out.push(`${m.name} ${m.name.endsWith('s')?'are':'is'} now ${TIERS[m.tier]}`)}
  for(const x of st.traits){const b=before.traits.find(y=>y.k===x.k);for(let i=b.tier;i<x.tier;i++)out.push(`${x.name}: ${x.gives[i]}`)}return out}
 const pic=()=>store(PIC);
 return{view,state,grown,pic,look:k=>STAGES[k](),greet:()=>{greet=true;stage='now'},TRAITS,TIERS}
})();
