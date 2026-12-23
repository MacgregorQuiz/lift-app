'use strict';
const KEY='lift.v1';
const uid=()=>Math.random().toString(36).slice(2,10);
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MUSCLES=['Chest','Back','Shoulders','Biceps','Triceps','Quads','Hamstrings','Glutes','Calves','Abs'];
// name, sets, min, max, muscle, compound, increment
function E(name,sets,min,max,muscle,compound,inc){return{id:uid(),name,sets,min,max,muscle,compound,inc:inc||5}}
function defaultProgram(){return[
 {id:'ua',name:'Upper A',exercises:[E('Incline DB Press',4,6,10,'Chest',1),E('Lat Pulldown',4,8,12,'Back',1),E('Seated Cable Row',3,10,12,'Back',1),E('Seated DB Shoulder Press',3,8,10,'Shoulders',1),E('Lateral Raise',4,12,20,'Shoulders',0,2.5),E('Incline DB Curl',3,10,15,'Biceps',0,2.5),E('Rope Pushdown',3,10,15,'Triceps',0,2.5),E('Face Pull',2,15,20,'Shoulders',0)]},
 {id:'la',name:'Lower A',exercises:[E('Back Squat',4,6,10,'Quads',1),E('Romanian Deadlift',3,8,10,'Hamstrings',1),E('Leg Press',3,10,15,'Quads',1),E('Leg Curl',3,10,15,'Hamstrings',0),E('Standing Calf Raise',4,10,15,'Calves',0),E('Cable Crunch',3,12,15,'Abs',0)]},
 {id:'ub',name:'Upper B',exercises:[E('Pull-ups',4,6,12,'Back',1),E('Flat DB Press',3,8,12,'Chest',1),E('Chest-Supported Row',3,8,12,'Back',1),E('Cable Fly',3,12,15,'Chest',0),E('Lateral Raise',4,12,20,'Shoulders',0,2.5),E('Rear-Delt Fly',3,15,20,'Shoulders',0),E('EZ Curl',3,8,12,'Biceps',0,2.5),E('Overhead Triceps Extension',3,10,15,'Triceps',0,2.5)]},
 {id:'lb',name:'Lower B',exercises:[E('Hip Thrust',4,8,12,'Glutes',1),E('Walking Lunge',3,10,12,'Quads',1),E('Leg Extension',3,12,15,'Quads',0),E('Leg Curl',3,10,15,'Hamstrings',0),E('Calf Raise',4,10,15,'Calves',0),E('Hanging Leg Raise',3,10,15,'Abs',0)]}]}
let S=load();
let storageReady=false;
const STACKS=[['am','Morning'],['day','Daytime'],['pm','Evening']];
const STC={am:'#c0902f',day:'#4f86dc',pm:'#b0609a'}, STX={am:'var(--ac)',day:'var(--strain)',pm:'#e2a5cf'}; // fills, and the same hues light enough for text
const AUTO={weigh:'weigh-in logged',sleep:'sleep goal from Health',lift:'logged workout',meal:'meal-prep check-in',pro:'protein goal',steps:'step goal',bed:'bedtime from Health',screen:'screen time under your limit'};
function defaultHabits(){return[
 {id:'h_weigh',name:'Weigh in',stack:'am',auto:'weigh'},{id:'h_sleep',name:'Hit sleep goal',stack:'am',auto:'sleep'},{id:'h_creatine',name:'Creatine',stack:'am'},
 {id:'h_lift',name:'Workout',stack:'day',auto:'lift'},{id:'h_meal',name:'Eat prepped meals',stack:'day',auto:'meal'},{id:'h_pro',name:'Protein goal',stack:'day',auto:'pro'},{id:'h_steps',name:'Step goal',stack:'day',auto:'steps'},
 {id:'h_screens',name:'Screens off before bed',stack:'pm'},{id:'h_bed',name:'In bed on time',stack:'pm',auto:'bed'}]}
function migrate(s){s.sessions=s.sessions||[];s.active=s.active||null;s.settings=Object.assign({restCompound:120,restIso:90},s.settings||{});
 s.goals=Object.assign({sleep:8,kcal:2800,protein:165,steps:8000,lifts:4,bed:'22:45',gainLo:0.25,gainHi:0.5,screen:180},s.goals||{});
 s.body=s.body||{};s.body.weights=s.body.weights||[];s.body.meas=s.body.meas||[];
 s.food=s.food||{};s.manual=s.manual||{};s.notes=s.notes||{};
 s.meals=s.meals||{};s.settings.eatOutCost=s.settings.eatOutCost??25;s.settings.prepCost=s.settings.prepCost??6.5;
 if(!s.habits){const d=new Date();const since=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');s.habits=defaultHabits().map(h=>({...h,since}))}
 s.hlog=s.hlog||{};s.screen=s.screen||{};if((s.v||0)<9&&!s.habits.some(h=>h.auto==='screen')){const d=new Date();s.habits.push({id:'h_screen',name:'Screen time under limit',stack:'pm',auto:'screen',since:d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')})}s.cues=Object.assign({am:'I wake up',day:'I sit down for lunch',pm:'I brush my teeth'},s.cues||{});s.rem=Object.assign({gym:'17:30',wake:'07:00',on:{gym:1,bed:1,am:0}},s.rem||{});s.acts=s.acts||[];s.favs=s.favs||[];if(!s.plan||!Array.isArray(s.plan.days))s.plan={tpl:'ul4',days:[1,1,0,1,1,0,0]};s.mt=s.mt||0;s.v=16;s.healthArchive=s.healthArchive||{updated:null,days:[]};s.settings.syncHealth=s.settings.syncHealth===true;return WorkoutPlan.migrate(s)}
// mt = last-modified time; it decides which copy is newest when restoring or syncing
function load(){try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&s.days){s.mt=s.mt||1;return migrate(s)}}catch(e){}return migrate({days:defaultProgram(),sessions:[],active:null,settings:{restCompound:120,restIso:90}})}
const MEMO=new Map();function memo(k,fn){if(MEMO.has(k))return MEMO.get(k);const v=fn();MEMO.set(k,v);return v}
function persist(){MEMO.clear();const j=JSON.stringify(S);let local=false;try{localStorage.setItem(KEY,j);local=true}catch(e){}Store.changed(j,{mt:S.mt,n:S.sessions.length,local})}
function save(){S.mt=Date.now();persist();if(tEnd)keepRest()}
const norm=n=>n.trim().toLowerCase();
const e1rm=(w,r)=>r>0?w*(1+r/30):0; // Epley
const r1=x=>Math.round(x*10)/10;
const fmtD=d=>new Date(d).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
const sorted=()=>[...S.sessions].sort((a,b)=>a.date-b.date);
// all past entries for an exercise name, oldest→newest, only with logged sets
function hist(entry,beforeId){return TrainingCoach.matchingHistory(S.sessions,typeof entry==='string'?{name:entry}:entry,beforeId)}
function bestE1(entry,beforeId){const history=hist(entry,beforeId);if(!TrainingCoach.comparableLoad(entry,history)||TrainingCoach.suggestion(entry.notes,entry))return 0;let b=0;for(const h of history)for(const x of h.sets)b=Math.max(b,e1rm(x.w,x.r));return b}
function target(ex,beforeId){const cue=S.notes[norm(ex.name)]||'';if(!ex.notes&&TrainingCoach.suggestion(cue,ex))ex={...ex,notes:cue};return TrainingCoach.recommend({entry:ex,loads:ExerciseGuidance.isAssistance(ex)?null:gymLoads(ex),sessions:S.sessions,beforeId,health:trainingReadiness(),now:Date.now()})}
const gymLoads=e=>Gear.loads(e,S.settings.gear);
// one press of − or +: the next weight the gym has, or the exercise's own step
function stepWeight(e,w,dir){const l=gymLoads(e),v=+w||0;if(!l)return Math.max(0,r1(v+dir*(e.inc||5)));const n=dir>0?l.up(v):l.down(v)??(v>0&&l.has(0)?0:null);if(n===null)toast(dir>0?'That is the heaviest in your gym’s list':'That is the lightest in your gym’s list');return n===null?v:n}
function weekStart(t=Date.now()){const d=new Date(t);d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d.getTime()}
// next workout: the program's order, adjusted for muscle recovery (recovery-plan.js)
function nextDay(){return typeof Recovery!=='undefined'?Recovery.pick().day:WorkoutPlan.nextDay(S.days,S.sessions)}
function stalled(entry){return TrainingCoach.stalled(entry,hist(entry))}
function isCompound(e){return!!e.compound}

let view='today',editSess=null,healthSel='sleep';
function go(v){if(v!=='workout')Gym.unlock();view=v;editSess=null;closeSheet();render();window.scrollTo(0,0)}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>go(b.dataset.v));
const TABOF={olympus:'today',ascent:'today',workout:'home',progress:'home',history:'home',program:'home',streaks:'habits',sleep:'health',body:'health',vitals:'health',data:'more'};
// The game layer is an extra: if it is missing or fails, training and logging carry on without it.
function game(f,other=''){try{return typeof Olympus==='undefined'?other:f(Olympus)}catch(e){console.error(e);return other}}
function render(){if(view==='more')view='data';if(view==='health')view=healthSel;if(['sleep','body','vitals'].includes(view))healthSel=view;
 const tv=TABOF[view]||view,fresh=lastView!==view;
 const V=$('#view');V.onclick=V.oninput=V.onchange=V.onpointerdown=V.onpointermove=V.onpointerup=V.onpointercancel=null;
 $('#topRight').innerHTML='';$('#sub').textContent='';({today,home,workout,progress,history,program,data,body,sleep:sleepView,streaks,habits,vitals,olympus:()=>{if(game(o=>{o.gallery();return true})!==true){view='today';today()}},ascent:()=>{if(game(()=>{Ascent.view();return true})!==true){view='today';today()}}}[view])();
 Motion.arrive(tv,fresh);Quick.live();lastView=view}
// long program prefixes are dropped where space is tight; the full name stays in the plan and history
const shortName=n=>String(n||'').replace(/^Field Guide\s+(?=\S)/,'');
let lastView=null;
function segNav(items,cur){return`<div class="seg">${items.map(([k,l])=>`<button data-go="${k}" class="${k===cur?'on':''}">${l}</button>`).join('')}</div>`}
const trainSeg=c=>segNav([['home','Workout'],['progress','Progress'],['history','History'],['program','Program']],c);
const healthSeg=c=>segNav([['sleep','Sleep'],['body','Body'],['vitals','Vitals']],c)+healthSyncCardIfNeeded();
const habitSeg=c=>segNav([['habits','Stack'],['streaks','Meal prep']],c);
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-go]');if(b){ev.stopPropagation();go(b.dataset.go)}},true);
// toast('Deleted',{label:'Undo',run}) stays longer so there is time to reach the button
let toastT=null;function toast(msg,action){let t=$('#toast');if(!t){t=document.createElement('div');t.id='toast';$('#toasts').appendChild(t)}t.textContent=msg;
 if(action){const b=document.createElement('button');b.textContent=action.label;b.onclick=()=>{t.remove();action.run()};t.append(b)}
 clearTimeout(toastT);toastT=setTimeout(()=>t.remove(),action?6000:2200)}

function home(){if(S.active){view='workout';return workout()}
 $('#title').textContent='Train';$('#sub').textContent='Next up';
 const state=TrainingDay.selection(),d=state.pick.day,g=S.goals.lifts,n=weekCount(weekStart());
 $('#view').innerHTML=trainSeg('home')+TrainingDay.card(state,true)+GymHours.html()+`
 <div class="card"><div class="k">Other workouts</div>
 <div class="row wrap" style="margin-top:10px">${S.days.filter(x=>x!==d&&x.exercises?.length).map(x=>`<button class="pill alt" data-id="${esc(x.id)}">${esc(x.name)}${state.pick.blocked?.has(x)?' · recent':''}</button>`).join('')}</div>
 <div class="row" style="margin-top:10px"><button id="actAdd" style="flex:1">+ Log activity</button><button id="emptyW" style="flex:1">Empty workout</button></div></div>
 ${TrainingDay.targetsHTML(state.preview)}
 <div class="card"><div class="row sp"><div class="k">This week</div><span class="num"><b id="wk">${n}</b> / ${g} ${S.days.some(d=>d.optional)?'core ':''}lifts</span></div>${weekStrip()}
 ${actsOn(ymd()).concat(S.acts.filter(a=>a.date>=weekStart()&&a.date<ymdToT(ymd()))).sort((a,b)=>b.date-a.date).map(a=>`<div class="kv"><span>${esc(a.type)} <span class="mu sm">${fmtD(a.date)}</span></span><span>${actLine(a)}</span></div>`).join('')}</div>
 ${fieldGuidePrompt()}`;
 TrainingDay.bind(state,true);GymHours.refresh();
 $('#actAdd').onclick=()=>actSheet();$('#emptyW').onclick=startEmpty;
 document.querySelectorAll('.alt').forEach(b=>b.onclick=()=>{
  const alt=S.days.find(x=>x.id===b.dataset.id);
  if(state.pick.blocked?.has(alt)&&!confirm('This workout was logged today or yesterday. Repeat it anyway?'))return;
  startWorkout(alt)
 })}
function startWorkout(d){
 if(S.active)return go('workout');
 const preview=TrainingDay.prepare(d);
 if(!preview?.workout.entries.length)return;
 S.active={program:S.plan.tpl,length:S.plan.length,id:uid(),date:Date.now(),healthContext:healthSnapshot(),...preview.workout};
 // what was asked for today, so the weekly review isn't thrown off by later program changes
 S.active.asked={};for(const e of S.active.entries)if(!e.optionalAccessory&&e.muscle)S.active.asked[e.muscle]=(S.active.asked[e.muscle]||0)+e.sets.length;
 Gym.reset();save();go('workout')
}

function setRow(e,i,ei){const s=e.sets[i];return`<div class="setw"><div class="delbg">Delete</div><div class="set ${s.done?'done':''}" data-e="${ei}" data-i="${i}"><span class="mu">${i+1}</span>
 <div class="stp"><button data-a="w-">−</button><input inputmode="decimal" data-f="w" value="${esc(s.w)}" placeholder="lb"><button data-a="w+">+</button></div>
 <div class="stp"><button data-a="r-">−</button><input inputmode="numeric" data-f="r" value="${esc(s.r)}"><button data-a="r+">+</button></div>
 <select class="rir" data-f="rir"><option value="">–</option>${[0,1,2,3,4,5].map(n=>`<option ${String(s.rir)===String(n)?'selected':''}>${n}</option>`).join('')}</select>
 <button class="chk" data-a="chk">✓</button></div></div>`}
function workout(){const W=editSess||S.active;if(!W)return go('home');const editing=!!editSess;if(!editing&&S.settings.gymMode!==false)return Gym.render();
 $('#title').textContent=shortName(W.dayName);$('#topRight').innerHTML=editing?`<button id="fin">Save</button>`:W.entries.some(e=>e.sets.some(x=>x.done))?`<button id="fin" style="background:var(--ac2);color:var(--on-ac);font-weight:700">Finish</button>`:`<button id="fin" class="fin-cancel">Cancel</button>`;
 const rdy=editing?null:readiness();
 $('#view').innerHTML=(editing?'':'<button id="gmOn" class="gm-link" style="margin:0 0 8px">Switch to gym mode (one exercise at a time)</button>')+(W.optional?'<div class="optional-session">Optional upper-body session · your next A/B workout stays queued</div>':'')+(editing?`<div class="mu">Editing ${fmtD(W.date)}</div>`:rdy.lvl==='light'&&W.entries.length?`<div class="card" style="border-color:rgba(240,110,86,.35)"><span class="ready light">● Go lighter today</span><div class="mu sm" style="margin-top:6px">${esc(rdy.why.join(' · '))}. Keep weights comfortable with a couple of clean reps left. The plan already accounts for recovery.</div></div>`:'')+(W.entries.length?'':`<div class="card mu sm">Empty workout. Add whatever you end up doing.</div>`)+W.entries.map((e,ei)=>{const ex={...e,sets:Math.max(1,e.sets.length)};const t=target(ex,W.id);const prev=bestE1(e,W.id);const cur=Math.max(0,...e.sets.filter(s=>s.done).map(s=>e1rm(+s.w,+s.r)));const pr=prev>0&&cur>prev;
 const wu=editing?'':`<div data-warm="${ei}">${warmups(e,t,warmKind(W,ei,true))}</div>`;
 return`<div class="card ex"><div class="row sp"><h3>${esc(e.name)}${pr?'<span class="badge">PR</span>':''}</h3><span class="row"><button class="mini" data-plates="${ei}">${GymSetup.label(e)}</button><button class="mini" data-exm="${ei}" aria-label="Exercise options">•••</button></span></div>
 ${liftTargetHTML(e)}${equipmentControl(e,ei)}${liftGuideHTML(e)}<div class="last">Last matching setup: ${t.last?t.last.sets.map(s=>`${s.w}×${s.r}`).join(', ')+' · '+fmtD(t.last.date):'—'}</div>
 <div class="tgt">From your history: ${t.status==='equipment-review'?'Confirm setup first':t.last?esc(TrainingDay.setText(e,t.sets)):'—'} <span class="mu sm" style="font-weight:400">${esc(t.note)}</span></div>${t.last?.notes?`<div class="mu sm">Last session note: ${esc(t.last.notes)}</div>`:''}${wu}
 <div class="lbl"><span>#</span><span>lb</span><span>reps</span><span>RIR</span><span></span></div>
 ${e.sets.map((_,i)=>setRow(e,i,ei)).join('')}
 <div class="row" style="margin-top:8px"><button class="sm" data-add="${ei}">+ Set</button><button class="sm" data-rm="${ei}">− Set</button><span class="mu sm" style="margin-left:auto">swipe set ← to delete</span></div>
 <textarea class="note" data-note="${ei}" placeholder="Notes for this workout (equipment, difficulty, discomfort…)" style="margin-top:8px">${esc(e.notes||'')}</textarea></div>`}).join('')+`<button id="wAdd" style="width:100%;margin:4px 0 12px">+ Add exercise</button>`+
 (editing?`<button class="danger" id="delS" style="width:100%">Delete workout</button>`:`<button class="danger" id="discard" style="width:100%">Discard workout</button>`);
 const V=$('#view');
 V.oninput=V.onchange=ev=>{if(ev.target.dataset.note!==undefined){const ei=+ev.target.dataset.note;W.entries[ei].notes=ev.target.value;if(!editing)save();if(ev.type==='change')reWorkout();return}const f=ev.target.dataset.f;if(!f)return;const r=ev.target.closest('.set');const s=W.entries[r.dataset.e].sets[r.dataset.i];if(!editing&&f==='w'&&!Object.hasOwn(s,'fromWeight'))s.fromWeight=s.w;s[f]=f==='rir'?ev.target.value:(ev.target.value===''?'':+ev.target.value);if(!editing){save();nameNext();if(f==='w')redrawWarm(W,+r.dataset.e,true)}};
 // the workout may be finished, swapped or synced between a swipe and its delete, or before Undo
 swipeable(V,(ei,i)=>{const e=W.entries[ei],gone=e?.sets[i],here=()=>W===(editSess||S.active)&&W.entries.includes(e);if(!gone||e.sets.length<=1)return null;
  const redraw=()=>{if(!editing)save();if(view==='workout')reWorkout()};
  return()=>{const at=here()?e.sets.indexOf(gone):-1;if(at<0)return;if(e.sets.length<=1)return redraw();
   const setup=TrainingCoach.key(e);e.sets.splice(at,1);redraw();
   toast('Set deleted',{label:'Undo',run:()=>{if(!here()||TrainingCoach.key(e)!==setup)return toast('This exercise has changed, so that set wasn’t restored');e.sets.splice(at,0,gone);redraw()}})}});
 V.onclick=ev=>{if(swSuppress)return;const b=ev.target.closest('button');if(!b)return;
  if(b.dataset.equipment!==undefined)return equipmentSheet(W,+b.dataset.equipment);
  if(b.id==='wAdd')return exPicker('Add exercise',x=>{W.entries.push(mkEntry(x,W));if(!editing)save();reWorkout();window.scrollTo(0,document.body.scrollHeight)});
  if(b.dataset.exm)return exMenu(W,+b.dataset.exm);
  if(b.dataset.plates){const e=W.entries[b.dataset.plates];const s=e.sets.find(x=>!x.done)||e.sets[0];return GymSetup.open(e,+s.w||0)}
  if(b.dataset.add){const e=W.entries[b.dataset.add];const l=e.sets[e.sets.length-1]||{w:'',r:e.min};e.sets.push({w:l.w,r:l.r,rir:'',done:false});save();return workout()}
  if(b.dataset.rm){const e=W.entries[b.dataset.rm];if(e.sets.length>1)e.sets.pop();save();return workout()}
  const r=b.closest('.set');if(!r)return;const e=W.entries[r.dataset.e];const s=e.sets[r.dataset.i];const a=b.dataset.a;
  if(!editing&&(a==='w+'||a==='w-')&&!Object.hasOwn(s,'fromWeight'))s.fromWeight=s.w;
  if(a==='w+'||a==='w-')s.w=stepWeight(e,s.w,a==='w+'?1:-1);
  if(a==='r+')s.r=(+s.r||0)+1;if(a==='r-')s.r=Math.max(0,(+s.r||0)-1);
  if(a!=='chk'&&!s.done){save();r.querySelector('[data-f=w]').value=s.w;r.querySelector('[data-f=r]').value=s.r;if(!editing){nameNext();redrawWarm(W,+r.dataset.e,true)}return}
  if(a==='chk'){if(!s.done&&(!Number.isInteger(+s.r)||+s.r<=0||!Number.isFinite(+s.w)||+s.w<0))return toast('Check your weight and reps');s.done=!s.done;if(s.done&&navigator.vibrate)navigator.vibrate(18);if(!editing)s.done?startTimer(WorkoutPlan.restSeconds(e,S.settings),s):releaseTimer(s)}
  save();const y=window.scrollY;workout();window.scrollTo(0,y)};
 $('#fin').onclick=()=>{if(editing){const i=S.sessions.findIndex(x=>x.id===W.id);W.entries.forEach(e=>e.sets=e.sets.filter(s=>s.done));W.entries=W.entries.filter(e=>e.sets.length);S.sessions[i]=W;save();return go('history')}
  finishWorkout()};if($('#gmOn'))$('#gmOn').onclick=()=>{S.settings.gymMode=true;save();scrollTo(0,0);workout()};
 if(editing)$('#delS').onclick=()=>{if(confirm('Delete this workout?')){S.sessions=S.sessions.filter(x=>x.id!==W.id);save();go('history')}};
 else $('#discard').onclick=()=>{if(confirm('Discard this workout?')){S.active=null;Gym.reset();Gym.unlock();stopTimer();save();go('today')}}}

// rest timer (timestamp based so it survives background)
// the end time is also kept on the device, so a reload mid-rest picks the countdown back up
// it belongs to the set that started it: it goes when that set is un-logged or its workout is replaced
const REST='lift.rest';let tEnd=0,tInt=null,tLen=0,tSet=null;
const restOwner=()=>{const W=S.active;if(W)for(const[e,x]of W.entries.entries()){const s=x.sets.indexOf(tSet);if(s>=0)return{id:W.id,e,s}}return null};
const keepRest=()=>{try{tEnd?localStorage.setItem(REST,JSON.stringify({end:tEnd,len:tLen,...restOwner()})):localStorage.removeItem(REST)}catch(e){}};
function resumeTimer(){let r=null;try{r=JSON.parse(localStorage.getItem(REST))}catch(e){}
 const s=r&&S.active&&r.id===S.active.id?S.active.entries[r.e]?.sets[r.s]:null;
 if(!s?.done||!(r.end>Date.now()+1000)||!(r.len>0)||r.end>Date.now()+36e5)return stopTimer();
 tEnd=r.end;tLen=r.len;tSet=s;showTimer();
 // sound needs a tap after a reload before the phone will play it
 addEventListener('click',()=>Gym.audio(),{once:true,capture:true})}
function startTimer(sec,set){Gym.audio();if(!(sec>0))return stopTimer();tSet=set;tEnd=Date.now()+sec*1000;tLen=sec*1000;game(o=>o.nextRest());showTimer()}
const releaseTimer=set=>{if(set===tSet)stopTimer()};
// the timer names the next set, so it is refreshed when that changes
function nameNext(){const nl=$('#timerNext');if(nl&&tEnd)nl.textContent=Gym.timerLabel()}
function showTimer(){keepRest();game(o=>o.paintRest());nameNext();$('#timer').classList.remove('hidden','done');clearInterval(tInt);tInt=setInterval(tick,250);tick()}
function stopTimer(){clearInterval(tInt);tEnd=0;tSet=null;keepRest();$('#timer').classList.add('hidden')}
function tick(){const l=Math.ceil((tEnd-Date.now())/1000);Gym.onTick(l);$('#timer').style.setProperty('--p',Math.max(0,Math.min(1,(tEnd-Date.now())/tLen)));if(l<=0){$('#timerTxt').textContent='Go!';$('#timer').classList.add('done');clearInterval(tInt);if(navigator.vibrate)navigator.vibrate([300,150,300]);setTimeout(()=>{if(tEnd&&Date.now()>=tEnd)stopTimer()},8000);return}$('#timerTxt').textContent=Math.floor(l/60)+':'+String(l%60).padStart(2,'0')}
$('#tPlus').onclick=()=>{const over=tEnd<=Date.now();tEnd=Math.max(tEnd,Date.now())+15000;tLen=Math.max(tLen,tEnd-Date.now());if(over){tLen=15000;return showTimer()}keepRest();tick()};$('#tMinus').onclick=()=>{if($('#timer').classList.contains('done'))return;tEnd-=15000;keepRest();tick()};$('#tStop').onclick=stopTimer;

function allNames(){const m=new Map();for(const d of S.days)for(const e of d.exercises)m.set(norm(e.name),e.name);for(const s of S.sessions)for(const e of s.entries)if(!m.has(norm(e.name)))m.set(norm(e.name),e.name);return[...m.values()]}
let progSel=null;
function progress(){$('#title').textContent='Train';$('#sub').textContent='Progress';const variants=exerciseVariants(),names=variants.map(e=>TrainingCoach.key(e));if(!progSel||!names.includes(progSel))progSel=names.find(k=>hist(variants.find(e=>TrainingCoach.key(e)===k)).length)||names[0];
 const ws=weekStart();const cnt={};MUSCLES.forEach(m=>cnt[m]=0);
 for(const s of S.sessions)if(s.date>=ws&&s.date<=Date.now())for(const e of s.entries)cnt[e.muscle||'Other']=(cnt[e.muscle||'Other']||0)+e.sets.filter(Recovery.hardSet).length;
 const st=variants.filter(stalled);
 $('#view').innerHTML=trainSeg('progress')+progressReport(variants)+Records.html()+trainingInsightHTML()+`<div class="card"><select id="exSel" style="width:100%">${variants.map(e=>`<option value="${esc(TrainingCoach.key(e))}" ${TrainingCoach.key(e)===progSel?'selected':''}>${esc(e.name+' · '+equipmentLabel(e))}</option>`).join('')}</select>
 <canvas id="ch"></canvas><div id="chLegend" class="row sm wrap" style="gap:14px"><span><span style="color:#c0902f">●</span> est. 1RM</span><span><span style="color:#4f7fdc">●</span> top weight</span><span id="chInfo" class="mu"></span></div></div>
 ${weeklySetsHTML(cnt)}
 <div class="card"><b>Worth reviewing</b> <span class="mu sm">No total rep gain across four matching sessions at the same loads</span>${st.length?st.map(n=>`<div style="margin-top:8px"><span class="stall">CHECK</span> ${esc(n.name+' · '+equipmentLabel(n))}</div>`).join('')+'<div class="mu sm" style="margin-top:8px">Their next targets adjust to get them moving again. Check rest, technique and reps in reserve before changing volume.</div>':'<div class="mu sm" style="margin-top:6px">None — keep pushing.</div>'}</div>`;
 $('#exSel').onchange=e=>{progSel=e.target.value;progress()};Records.bind();drawChart()}
function drawChart(){const c=$('#ch');if(!c)return;const selected=exerciseVariants().find(e=>TrainingCoach.key(e)===progSel);const h=selected?hist(selected):[];
 if(selected&&!TrainingCoach.comparableLoad(selected,h)){
  c.hidden=true;
  $('#chLegend').innerHTML=`<span class="mu">Manual progression · compare reps at the same assistance or difficulty.</span>`+
   h.slice(-4).reverse().map(s=>`<span>${fmtD(s.date)} · ${s.sets.map(t=>t.r).join(' / ')} reps</span>`).join('');
  return
 }
 const pts=h.map(s=>({d:s.date,e:Math.max(...s.sets.map(t=>e1rm(+t.w,+t.r))),w:Math.max(...s.sets.map(t=>+t.w))}));
 $('#chInfo').textContent=pts.length?`best ${r1(Math.max(...pts.map(p=>p.e)))} lb${selected&&stalled(selected)?' · STALL':''}`:'';
 const{x,W,H}=ChartTouch.fit(c,drawChart),mute=cssv('--mu');
 if(!pts.length){x.fillStyle=mute;x.fillText('No data yet — log a session.',4,H/2);return}
 const vs=pts.flatMap(p=>[p.e,p.w]);let lo=Math.min(...vs),hi=Math.max(...vs);if(hi-lo<10){lo-=5;hi+=5}lo=Math.max(0,lo-(hi-lo)*.06);hi+=(hi-lo)*.06;
 const Y=v=>H-24-(v-lo)/(hi-lo)*(H-32),p=ChartTouch.axis(x,W,ChartTouch.ticks(lo,hi),Y,mute,cssv('--grid')),X=i=>pts.length===1?(p+W)/2:p+6+i*(W-p-13)/(pts.length-1);
 ChartTouch.dates(x,H,pts.map((q,i)=>[q.d,X(i)]),mute);
 for(const[k,col]of[['e','#c0902f'],['w','#4f7fdc']]){x.strokeStyle=col;x.fillStyle=col;x.lineWidth=2;x.lineJoin='round';x.beginPath();pts.forEach((q,i)=>i?x.lineTo(X(i),Y(q[k])):x.moveTo(X(i),Y(q[k])));x.stroke();pts.forEach((q,i)=>{x.beginPath();x.arc(X(i),Y(q[k]),3,0,7);x.fill()})}
 ChartTouch.canvas(c,pts.map((q,i)=>({x:X(i),y:Y(q.e),label:`${new Date(q.d).toLocaleDateString([],{month:'short',day:'numeric'})} · 1RM ${r1(q.e)} · top ${q.w} lb`})),'#c0902f')}
function history(){WLog.render()}

let progDay=0;
// exercise editor rows stay collapsed to a one-line summary until opened
const edOpen=new Set();
function edSummary(e){return`${e.sets} × ${e.min}–${e.max} reps · ${esc(e.muscle||'')} · ${e.compound?'compound':'isolation'} · ${e.restSeconds!==''&&e.restSeconds!=null?e.restSeconds+'s':'default'} rest`}
function program(){$('#title').textContent='Train';$('#sub').textContent='Program';if(progDay>=S.days.length)progDay=0;const d=S.days[progDay];
 $('#view').innerHTML=trainSeg('program')+planHTML()+`<h2>Edit full routine</h2><p class="mu sm">Your full routine stays saved. Shorter sessions use the preview above; choose Full to include every exercise and set.</p><div class="row wrap">${S.days.map((x,i)=>`<button class="pill dsel" data-i="${i}" style="${i===progDay?'background:var(--ac2);color:var(--on-ac)':''}">${esc(x.name)}</button>`).join('')}<button class="pill" id="addDay">+ Day</button></div>
 ${d?`<div class="card"><div class="row"><input id="dName" value="${esc(d.name)}" style="flex:1;min-width:0"><button data-dm="-1">◀</button><button data-dm="1">▶</button><button class="danger" id="delDay">🗑</button></div>
 ${d.exercises.map((e,i)=>`<div class="edrow" data-i="${i}"><input data-k="name" value="${esc(e.name)}"><button data-m="-1">↑</button><button data-m="1">↓</button><button class="danger" data-x="1">✕</button>
 <details class="edx" data-eid="${esc(e.id)}" ${edOpen.has(e.id)?'open':''}><summary>${edSummary(e)}</summary><div class="f"><label>Sets<input data-k="sets" type="number" inputmode="numeric" value="${e.sets}"></label><label>Min reps<input data-k="min" type="number" inputmode="numeric" value="${e.min}"></label><label>Max reps<input data-k="max" type="number" inputmode="numeric" value="${e.max}"></label>
 <label>Muscle<select data-k="muscle">${MUSCLES.map(m=>`<option ${m===e.muscle?'selected':''}>${m}</option>`).join('')}</select></label><label>+lb<select data-k="inc">${[2.5,5,10].map(v=>`<option ${v==e.inc?'selected':''}>${v}</option>`).join('')}</select></label><label>Type<select data-k="compound"><option value="1" ${e.compound?'selected':''}>Compound</option><option value="0" ${!e.compound?'selected':''}>Isolation</option></select></label><label>Rest seconds<input data-k="restSeconds" type="number" min="0" max="600" inputmode="numeric" value="${esc(e.restSeconds??'')}" placeholder="Default"></label></div></details></div>`).join('')}
 <button id="addEx" style="width:100%;margin-top:10px">+ Add exercise</button></div>`:''}
 <div class="card"><b>Default rest timer</b><p class="mu sm">Used when an exercise’s Rest seconds field is blank. Minimalist plans start with their own 120s / 90s rests; edit those per exercise above.</p><div class="f"><label>Compound (s)<input id="rc" type="number" value="${S.settings.restCompound}"></label><label>Isolation (s)<input id="ri" type="number" value="${S.settings.restIso}"></label></div></div>
 <button class="danger" id="resetProg" style="width:100%">Reset this style to default</button>`;
 const V=$('#view');
 V.querySelectorAll('.dsel').forEach(b=>b.onclick=()=>{progDay=+b.dataset.i;program()});
 $('#addDay').onclick=()=>{S.days.push({id:uid(),name:'New Day',exercises:[]});progDay=S.days.length-1;save();program()};
 $('#rc').onchange=e=>{S.settings.restCompound=Math.max(0,Math.min(600,Number(e.target.value)||0));save();program()};$('#ri').onchange=e=>{S.settings.restIso=Math.max(0,Math.min(600,Number(e.target.value)||0));save();program()};
 $('#resetProg').onclick=()=>{if(confirm('Reset this style’s exercises and schedule? Logged history and other styles are kept.')){const t=TEMPLATES[S.plan.tpl]||TEMPLATES.ul4;S.days=t.days();S.plan.days=[...t.sched];if(t.length)S.plan.length=WorkoutPlan.mode(t.length);S.goals.lifts=t.sched.filter(Boolean).length;progDay=0;save();program()}};bindPlan();
 if(!d)return;
 $('#dName').onchange=e=>{d.name=e.target.value||'Day';save();program()};
 $('#delDay').onclick=()=>{if(confirm('Delete '+d.name+'?')){S.days.splice(progDay,1);save();program()}};
 V.querySelectorAll('[data-dm]').forEach(b=>b.onclick=()=>{const j=progDay+ +b.dataset.dm;if(j<0||j>=S.days.length)return;[S.days[progDay],S.days[j]]=[S.days[j],S.days[progDay]];progDay=j;save();program()});
 $('#addEx').onclick=()=>{d.exercises.push(E('New Exercise',3,8,12,'Chest',0));save();program()};
 V.addEventListener('toggle',ev=>{const x=ev.target.closest&&ev.target.closest('.edx');if(!x)return;x.open?edOpen.add(x.dataset.eid):edOpen.delete(x.dataset.eid)},true);
 V.onchange=ev=>{const k=ev.target.dataset.k;if(!k)return;const row=ev.target.closest('.edrow'),e=d.exercises[row.dataset.i];setTimeout(()=>{const sm=row.querySelector('.edx>summary');if(sm)sm.innerHTML=edSummary(e)});let v=ev.target.value;
  if(k==='name')v=v||'Exercise';else if(k==='muscle');else if(k==='restSeconds')v=v===''?'':Math.max(0,Math.min(600,Number(v)||0));else if(k==='compound')v=v==='1';else v=Math.max(k==='inc'?0.5:1,+v||1);e[k]=v;if(e.min>e.max)[e.min,e.max]=[e.max,e.min];save();updatePlanPreview()};
 V.onclick=ev=>{const r=ev.target.closest('.edrow');if(!r)return;const i=+r.dataset.i;
  if(ev.target.dataset.x){d.exercises.splice(i,1);save();program()}
  if(ev.target.dataset.m){const j=i+ +ev.target.dataset.m;if(j<0||j>=d.exercises.length)return;[d.exercises[i],d.exercises[j]]=[d.exercises[j],d.exercises[i]];save();program()}}}

function dl(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}
function toCSV(){const rows=[['date','day','exercise','muscle','set','weight_lb','reps','rir','e1rm','equipment','weight_basis','setup','notes']];for(const s of sorted())for(const e of s.entries)e.sets.forEach((x,i)=>rows.push([new Date(s.date).toISOString(),s.dayName,e.name,e.muscle||'',i+1,x.w,x.r,x.rir,TrainingCoach.comparableLoad(e)?r1(e1rm(+x.w,+x.r)):'',TrainingCoach.equipment(e).equipment,TrainingCoach.equipment(e).basis,e.variant||'',e.notes||'']));return rows.map(r=>r.map(v=>/[",\n]/.test(String(v))?'"'+String(v).replace(/"/g,'""')+'"':v).join(',')).join('\n')}
const ago=t=>{if(!t)return'never';const s=(Date.now()-t)/1000;return s<60?'just now':s<3600?Math.round(s/60)+' min ago':s<86400?Math.round(s/3600)+' h ago':new Date(t).toLocaleDateString([],{month:'short',day:'numeric'})};
function syncChip(){const s=Store.status();const m=s.device==='error'?['var(--bad)','Save failed']:s.device==='saving'?['var(--warn)','Saving…']:!s.linked?['var(--mu)','Saved on device']:s.cloud==='syncing'?['var(--warn)','Syncing']:s.cloud==='error'?['var(--bad)','Sync error']:s.cloud==='pending'?['var(--warn)','Sync not verified']:s.cloud==='offline'?['var(--mu)','Saved · cloud offline']:['var(--ac)','Synced'];
 return`<button class="chip" id="syncChip" data-go="data"><i style="background:${m[0]}"></i>${m[1]}</button>`}
function onStatus(){const c=$('#syncChip');if(c)c.outerHTML=syncChip();if(view==='data'&&!$('#sheet')&&!document.activeElement.matches('input,textarea,select'))data()}
function adopt(o,why){if(why==='cloud')o=preserveLocalHealth(o);S=migrate(o);H=JSON.parse(JSON.stringify(S.healthArchive));S.mt=S.mt||1;persist();toast(why==='cloud'?'Loaded newer data from cloud':why==='device'?'Restored your data on this device':'Restore point loaded');if(tEnd)resumeTimer();if(view==='workout'&&!editSess){closeSheet();Gym.reset();Gym.unlock();return render()}if(!$('#sheet')&&!document.activeElement.matches('input,textarea,select'))render()}
function data(){$('#title').textContent='More';$('#sub').textContent='Memory & settings';const stamp=ymd();const g=S.goals;const s=Store.status();
 $('#view').innerHTML=`<h2 style="margin-top:6px">Training settings</h2><div class="card"><button class="plan-link" data-go="program">${esc(TEMPLATES[S.plan.tpl]?.name||'Custom program')} · ${WorkoutPlan.lengths[S.plan.length].name} ›</button><div class="mu sm">Switch workout styles, choose shorter sessions, and preview your plan.</div><button class="plan-link" id="gearGo">Your gym’s weights ›</button><div class="mu sm">${esc(GymSetup.summary()||'Tell Lift which dumbbells, plates and machine steps your gym has, so every target is one you can load.')}</div></div><h2>Memory</h2><div class="card"><div class="kv"><span>Device storage</span><span class="${s.device==='error'?'err':'ok'}">${s.device==='saved'?'Saved':s.device==='saving'?'Saving…':'Save failed'}</span></div>
 <div class="kv"><span>Protected from auto-clearing</span><span>${s.persisted?'<span class="ok">Yes</span>':'Not guaranteed'}</span></div>
 <div class="kv"><span>Stored</span><span>${S.sessions.length} workouts · ${S.acts.length} activities · ${S.body.weights.length} weigh-ins · ${Object.keys(S.hlog).length} habit days</span></div>
 <div class="k" style="margin-top:12px">Daily restore points</div><div class="row" style="margin-top:6px"><select id="snapSel" style="flex:1;min-width:0"><option>Loading…</option></select><button id="snapGo">Restore</button></div>
 <div class="mu sm" style="margin-top:6px">${esc(s.deviceMessage)}. When device storage is available, daily restore points are kept for 30 days. Export a backup before changing devices or clearing browser data.</div></div>
 <h2>Cloud sync</h2><div class="card">${s.linked?`<div class="kv"><span>Status</span><span class="${s.cloud==='error'?'err':s.cloud==='ok'?'ok':''}">${s.cloud==='syncing'?'Syncing…':s.cloud==='error'?esc(s.msg):s.cloud==='offline'?'Offline, will sync later':s.cloud==='pending'?'Connection not verified yet':'Synced '+ago(s.last)}</span></div>
 <div class="kv"><span>Where</span><span><a href="https://gist.github.com/${esc(s.gistId)}" target="_blank" rel="noopener">Your secret gist</a></span></div>
 <div class="row" style="margin-top:10px"><button id="syNow" style="flex:1">Sync now</button><button class="danger" id="syOff">Disconnect</button></div>
 <div class="mu sm" style="margin-top:8px">Syncs automatically after every change and whenever you open the app. Newest copy wins; the other is kept as a restore point. GitHub also keeps every past revision.</div>`
 :`<div class="mu sm">Optionally keep an off-device copy in a secret GitHub Gist. It is unlisted, but anyone with its link can read it. This is not access-controlled private storage.</div>
 <div class="mu sm" style="margin-top:8px">1. On GitHub: Settings › Developer settings › <a href="https://github.com/settings/tokens/new?scopes=gist&description=Lift%20app%20sync" target="_blank" rel="noopener">create a token</a> with only the <b>gist</b> scope.<br>2. Paste it here.</div>
 <div class="row" style="margin-top:10px"><input id="syTok" type="password" autocomplete="off" placeholder="ghp_…" style="flex:1;min-width:0"><button id="syOn">Connect</button></div><div class="sm err" id="syMsg" style="margin-top:6px"></div>`}</div>
 <h2>Apple Health connection</h2>${healthSyncCard()}<h2>Health history</h2><div class="card"><div class="mu sm">${S.healthArchive.days.length} Health days saved on this device (up to 365). New workouts keep a snapshot of their health context. JSON exports include these readings.</div><label class="row" style="margin-top:10px"><input id="syncHealth" type="checkbox" ${S.settings.syncHealth?'checked':''}> Include imported Health readings and workout health snapshots in Gist sync</label><p class="mu sm">Off by default. Anyone with the Gist link can read included data. Turning this off stops future inclusion; it does not remove older Gist revisions. Workout logs, notes, and other app data are included whenever Gist sync is connected.</p></div>
 <h2>Appearance</h2><div class="card"><div class="row sp"><div><b>Glass</b><div class="mu sm">Reduced uses solid panels. Try it if text is hard to read or scrolling stutters.</div></div><div class="seg tiny" id="lookSeg">${[['glass','Full'],['solid','Reduced']].map(([k,l])=>`<button data-look="${k}" aria-pressed="${Motion.look()===k}" class="${Motion.look()===k?'on':''}">${l}</button>`).join('')}</div></div></div>
	 <h2>Reminders</h2><div class="card"><div class="mu sm">Phone alerts for gym time, wind-down and your morning stack, delivered by your Calendar so they arrive even when Lift is closed.</div><button id="remGo" style="width:100%;margin-top:10px">Set up reminders</button></div>
 <h2>How your scores work</h2><div class="card" style="padding:2px 14px">${[['sleep','Sleep'],['rec','Recovery'],['strain','Strain'],['debt','Sleep debt'],['cons','Bedtime consistency'],['streak','Streaks']].map(([k,l])=>`<button class="kv linkrow" data-ex="${k}"><span>${l}</span><span>›</span></button>`).join('')}</div>
 <h2 id="aiSettings">AI coach &amp; food logging</h2><div class="card">${aiKey()?`<div class="kv"><span>Claude API key</span><span class="ok">Saved on this phone</span></div><button class="danger" id="aiOff" style="width:100%;margin-top:8px">Remove key</button>`:`<div class="mu sm">Ask Claude about your training or estimate a meal from a photo. Use your own Anthropic API key (<a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener">create one</a>). Anthropic bills requests to that key.</div><div class="row" style="margin-top:10px"><input id="aiK" type="password" autocomplete="off" placeholder="sk-ant-…" style="flex:1;min-width:0"><button id="aiOn">Save</button></div>`}<div class="mu sm" style="margin-top:8px">The key is stored only on this device and is never included in backups or cloud sync.</div></div>
 <h2>Goals</h2><div class="card"><div class="f" style="grid-template-columns:repeat(4,1fr)"><label>Lifts / wk<input data-g="lifts" type="number" inputmode="numeric" value="${g.lifts}"></label><label>Protein g<input data-g="protein" type="number" inputmode="numeric" value="${g.protein}"></label><label>Calories<input data-g="kcal" type="number" inputmode="numeric" value="${g.kcal}"></label><label>Steps<input data-g="steps" type="number" inputmode="numeric" value="${g.steps}"></label>
 <label>Sleep h<input data-g="sleep" type="number" inputmode="decimal" step="0.25" value="${g.sleep}"></label><label style="grid-column:span 1">Gain lo<input data-g="gainLo" type="number" inputmode="decimal" step="0.05" value="${g.gainLo}"></label><label>Gain hi<input data-g="gainHi" type="number" inputmode="decimal" step="0.05" value="${g.gainHi}"></label><label>Bedtime<input data-g="bed" type="time" value="${g.bed}" style="padding:0 4px"></label></div>
 <button id="gSave" style="width:100%;margin-top:10px">Save goals</button><div class="mu sm" style="margin-top:6px">Gain = target lb per week. Every score, ring and habit uses these.</div></div>
 <h2>Backup files</h2><div class="card"><div class="row wrap"><button id="xj">Export JSON</button><button id="xc">Workouts CSV</button><button id="cp">Copy CSV</button><button id="xh">Habits CSV</button></div>
 <div class="k" style="margin-top:14px">Import JSON</div><div class="mu sm">Replaces all data on this device.</div><input type="file" id="imp" accept=".json,application/json" style="margin-top:8px;width:100%;padding-top:10px"></div>
 <button class="danger" id="wipe" style="width:100%;margin-top:14px">Erase all workouts</button><div class="mu sm" style="margin-top:14px;text-align:center">Lift v40</div>`;
 $('#gearGo').onclick=GymSetup.sheet;
 Store.snaps().then(l=>{const sel=$('#snapSel');if(!sel||view!=='data')return;sel.innerHTML=l.length?l.map(x=>`<option value="${x.key}">${x.key==='before-restore'?'Before last restore/sync':fmtD(ymdToT(x.key))} · ${x.n} workouts</option>`).join(''):'<option value="">None yet</option>'});
 $('#snapGo').onclick=()=>{const k=$('#snapSel').value;if(!k)return;if(confirm('Replace the data on this device with this restore point? Your current data is kept as "Before last restore".'))Store.restore(k).catch(e=>alert(e.message))};
 if(s.linked){$('#syNow').onclick=()=>Store.sync();$('#syOff').onclick=()=>{if(confirm('Stop syncing? Data stays on this device and in your gist.'))Store.disconnect()}}
 else $('#syOn').onclick=async()=>{const b=$('#syOn');b.disabled=true;b.textContent='Connecting…';try{const r=await Store.connect($('#syTok').value);
   if(r.remote){const useCloud=confirm(`Found a cloud backup with ${r.remote.sessions.length} workouts (saved ${r.remote.mt>1?new Date(r.remote.mt).toLocaleString():'earlier'}).\n\nOK = load the cloud backup onto this device\nCancel = keep this device's data and overwrite the cloud`);await Store.sync(useCloud?'pull':'push')}
   toast('Cloud sync is on')}catch(e){const m=$('#syMsg');if(m)m.textContent=e.message;const b2=$('#syOn');if(b2){b2.disabled=false;b2.textContent='Connect'}}};
 $('#syncHealth').onchange=e=>{if(e.target.checked&&!confirm('Include your imported Health history and workout health snapshots in future Gist backups? Anyone with the Gist link can read them, including older revisions.')){e.target.checked=false;return}S.settings.syncHealth=e.target.checked;save()};
 $('#remGo').onclick=remindSheet;document.querySelectorAll('[data-look]').forEach(b=>b.onclick=()=>{Motion.look(b.dataset.look);document.querySelectorAll('[data-look]').forEach(x=>{const on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on)})});
 if($('#aiOn'))$('#aiOn').onclick=()=>{const k=$('#aiK').value.trim();if(k){localStorage.setItem(AIK,k);toast('AI coach and food logging are ready');data()}};if($('#aiOff'))$('#aiOff').onclick=()=>{localStorage.removeItem(AIK);data()};
 $('#gSave').onclick=()=>{document.querySelectorAll('[data-g]').forEach(i=>{const k=i.dataset.g;if(k==='bed'){if(/^\d\d:\d\d$/.test(i.value))g.bed=i.value}else{const v=+i.value;if(i.value!==''&&v>0)g[k]=k==='lifts'?Math.min(7,Math.round(v)):v}});if(g.gainLo>g.gainHi)[g.gainLo,g.gainHi]=[g.gainHi,g.gainLo];save();toast('Goals saved');data()};
 $('#xj').onclick=()=>dl(`lift-backup-${stamp}.json`,JSON.stringify(S,null,1),'application/json');
 $('#xc').onclick=()=>dl(`lift-${stamp}.csv`,toCSV(),'text/csv');
 $('#xh').onclick=()=>dl(`lift-habits-${stamp}.csv`,habitsCSV(),'text/csv');
 $('#cp').onclick=async()=>{try{await navigator.clipboard.writeText(toCSV());toast('CSV copied')}catch(e){alert('Copy failed')}};
 $('#imp').onchange=e=>{const f=e.target.files[0];if(!f)return;f.text().then(t=>{try{const o=JSON.parse(t);if(!o.days||!o.sessions)throw 0;if(!confirm('Replace all data with this backup?'))return;S=migrate(o);H=JSON.parse(JSON.stringify(S.healthArchive));save();alert('Imported '+o.sessions.length+' workouts');go('today')}catch(_){alert('Invalid backup file')}})};
 $('#wipe').onclick=()=>{if(confirm('Erase ALL logged workouts? Program is kept.')){S.sessions=[];S.active=null;save();go('today')}}}

// ===== v3 additions =====
const cssv=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim()||'#888';
const ymd=(t=Date.now())=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const dayMs=864e5;const ymdToT=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d).getTime()};
const addDays=(s,n)=>{const d=new Date(ymdToT(s));d.setDate(d.getDate()+n);return ymd(d)};
const fmtN=n=>Math.round(n).toLocaleString();
// sheets
// a sheet opened from another sheet replaces it in place
function openSheet(html){closeSheet();const swap=Motion.clearSheets();const bg=document.createElement('div');bg.className='sheetbg';bg.id='sbg';const sh=document.createElement('div');sh.className='sheet';sh.id='sheet';sh.innerHTML='<button type="button" class="grab" aria-label="Close"></button>'+html;bg.onclick=closeSheet;if(swap){bg.classList.add('swap');sh.classList.add('swap')}document.body.append(bg,sh);document.documentElement.classList.add('lock');fitSheet();Motion.sheetIn(sh);return sh}
function closeSheet(){const a=$('#sheet'),b=$('#sbg');if(a||b)Motion.sheetOut(a,b);document.documentElement.classList.remove('lock')}
// keep the sheet above the on-screen keyboard
function fitSheet(){const sh=$('#sheet'),vv=window.visualViewport;if(!sh||!vv)return;const kb=Math.max(0,window.innerHeight-vv.height-vv.offsetTop);sh.style.bottom=kb+'px';sh.style.maxHeight=Math.round(vv.height*.9)+'px'}
if(window.visualViewport){visualViewport.addEventListener('resize',fitSheet);visualViewport.addEventListener('scroll',fitSheet)}
// swipe-to-delete for set rows
let swSuppress=false;
function swipeable(V,onDel){let sw=null;
 V.onpointerdown=ev=>{const r=ev.target.closest('.set');if(!r||ev.target.matches('input,select,textarea'))return;sw={r,x:ev.clientX,y:ev.clientY,dx:0,on:false}};
 V.onpointermove=ev=>{if(!sw)return;const dx=ev.clientX-sw.x,dy=ev.clientY-sw.y;
  if(!sw.on){if(Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.5)sw.on=true;else{if(Math.abs(dy)>12)sw=null;return}}
  sw.dx=Math.min(0,dx);sw.r.parentNode.classList.add('swiping');sw.r.style.transition='none';sw.r.style.transform=`translateX(${sw.dx}px)`};
 V.onpointerup=V.onpointercancel=()=>{if(!sw)return;const{r,dx,on}=sw;sw=null;if(!on)return;swSuppress=true;setTimeout(()=>swSuppress=false,60);r.style.transition='';
  // onDel picks its target now and returns what to run once the row has slid away, or nothing to refuse
  const commit=dx<-90&&onDel(+r.dataset.e,+r.dataset.i);
  if(commit){r.style.transform='translateX(-110%)';setTimeout(commit,180)}else{r.style.transform='';setTimeout(()=>r.parentNode&&r.parentNode.classList.remove('swiping'),350)}}}
// warm-ups for first compound lift
const isDB=n=>/\bDB\b|dumbbell/i.test(n);const isBB=n=>/squat|deadlift|bench|barbell|\bOHP\b|hip thrust|\bEZ\b/i.test(n)&&!isDB(n);
// 'full' before the first big lift, 'short' before a later one whose muscle is still cold, otherwise ''.
// The list shows every lift at once, so there an earlier big lift counts as done.
function warmKind(W,ei,list){const e=W.entries[ei];if(!e.compound||e.sets.some(s=>s.done))return'';
 const before=W.entries.filter((o,i)=>i!==ei&&(o.sets.some(s=>s.done)||(list&&i<ei&&o.compound)));
 if(!before.some(o=>o.compound))return'full';
 return before.some(o=>o.muscle&&o.muscle===e.muscle)?'':'short'}
function warmups(e,t,kind){if(!kind)return'';const short=kind==='short';const g=liftGuidance(e);if(g.progressionKind!=='load'||e.autoLoadProgression===false||t.status==='manual'||ExerciseGuidance.isAssistance({notes:t.last?.notes}))return '<div class="warm">Warm-up: use a few easy practice reps or an easier variation. Keep them well short of failure; assistance is not resistance.</div>';const w=+((e.sets[0]||{}).w)||+((t.sets[0]||{}).w)||0;if(w<20)return`<div class="warm">Warm-up: ${short?'1 light set':'1–2 light sets'} of 10–12 before your first working set.</div>`;
 const gym=gymLoads(e),bar=(gym&&TrainingCoach.equipment(e).equipment==='barbell'?gym.list[0]:45),rd=x=>gym?gym.close(x):Math.round(x/5)*5;let L=[];
 if(TrainingCoach.equipment(e).equipment==='barbell'){L=w>bar?[[bar,short?8:10]]:[];for(const[p,r]of short?[[.7,4]]:[[.5,8],[.7,5],[.85,3]]){const v=rd(w*p);if(v>bar&&v<w)L.push([v,r])}}
 else for(const[p,r]of(TrainingCoach.equipment(e).equipment==='dumbbell'||short?[[.5,short?8:10],[.75,short?4:5]]:[[.5,10],[.7,6],[.85,3]])){const v=rd(w*p);if(v>0&&v<w)L.push([v,r])}
 if(gym)L=L.filter(([v],i)=>!L.slice(0,i).some(([u])=>u===v));
 if(!L.length)return'<div class="warm">Warm-up: 1–2 easy sets with something lighter, such as dumbbells or a light bar.</div>';
 return`<div class="warm">Warm-up: ${L.map(([v,r])=>`${v}×${r}`).join(' → ')} <span class="mu sm">(don't log)</span></div>`}
// the ramp follows today's weight as it is changed
function redrawWarm(W,ei,list){const b=$('[data-warm="'+ei+'"]'),e=W.entries[ei];if(b)b.innerHTML=warmups(e,target({...e,sets:e.sets.length},W.id),warmKind(W,ei,list))}
// plate / dumbbell helper
// what goes on each side, from the plates your gym has
function plates(total,bar=45,have){if(have){const out=total<bar?null:Gear.side(Math.round((total-bar)*50)/100,have);if(out)return{out,rem:0}}let side=(total-bar)/2;const out=[];if(side<0)return null;for(const p of have||[45,35,25,10,5,2.5])while(side>=p-1e-9){out.push(p);side=r1(side-p)}return{out,rem:r1(side)}}
function plateSheet(name,w,setup){if(setup&&(!['dumbbell','barbell'].includes(setup.equipment)||(setup.equipment==='dumbbell'&&setup.basis!=='per-hand')||(setup.equipment==='barbell'&&setup.basis!=='total'))){toast('The helper needs barbell total weight or dumbbell weight per hand. Check your setup.');return}const db=setup?setup.equipment==='dumbbell':isDB(name),gear=Gear.clean(S.settings.gear),bar=Gear.isEZ(name)?(gear.plates.length?gear.ez:45):gear.bar,have=gear.plates.length?gear.plates:null,rack=m=>Gear.rack(m==='db'?'db':Gear.isEZ(name)?'ez':'bar',S.settings.gear);openSheet(`<h3>${esc(name)}</h3><div class="mu sm">${db?'Dumbbell helper (weight per hand)':`Plate helper (${bar} lb bar)`}</div>
 <div class="bigstep"><button data-pw="-5">−</button><input id="pw" inputmode="decimal" value="${w||(db?30:135)}"><button data-pw="5">+</button></div><div class="seg"><button data-pm="bar" class="${db?'':'on'}">Barbell</button><button data-pm="db" class="${db?'on':''}">Dumbbells</button></div><div id="pout"></div><button type="button" class="gm-link" id="pwGym">${S.settings.gear?'Change':'Set up'} your gym’s weights</button>`);
 let mode=db?'db':'bar';const sh=$('#sheet');
 const draw=()=>{const v=+$('#pw').value||0;let h='';
  if(mode==='bar'){const p=plates(v,bar,have);if(!p)h=`<div class="mu">Less than the empty bar (${bar} lb).</div>`;else h=`<div class="plates"><div class="barx"></div>${p.out.map(x=>`<i style="height:${30+x*1.3}px" title="${x}"></i>`).join('')}</div><div style="text-align:center"><b>Each side:</b> ${p.out.length?p.out.join(' + '):'empty bar'}${p.rem?` <span class="mu">(+${p.rem} can't be made)</span>`:''}</div>`}
  else{const st=v<25?2.5:5,l=rack('db');const lo=l?l.fit(v)??l.list[0]:Math.floor(v/st)*st,hi=l?(l.has(v)?v:l.up(v)??lo):Math.ceil(v/st)*st;h=`<div style="text-align:center;margin:16px 0"><div class="stat">${v} lb</div><div class="mu">per hand · ${r1(v*2)} lb total</div>${lo!==hi?`<div class="mu sm">Nearest DBs: ${lo} or ${hi} lb</div>`:lo!==v?`<div class="mu sm">Nearest DB: ${lo} lb</div>`:''}</div>`}
  $('#pout').innerHTML=h};
 sh.onclick=ev=>{const b=ev.target.closest('button');if(!b)return;if(b.id==='pwGym')return GymSetup.sheet();if(b.dataset.pw&&rack(mode)){const l=rack(mode),v=+$('#pw').value||0;$('#pw').value=(+b.dataset.pw>0?l.up(v,mode==='db'?0:5):l.down(v,mode==='db'?0:5))??l.fit(v)??l.list[0]}else if(b.dataset.pw){$('#pw').value=Math.max(0,(+$('#pw').value||0)+ +b.dataset.pw*(mode==='bar'?1:.5)*(mode==='bar'?2:1))}if(b.dataset.pm){mode=b.dataset.pm;sh.querySelectorAll('[data-pm]').forEach(x=>x.classList.toggle('on',x===b))}draw()};
 $('#pw').oninput=draw;draw()}
// Logged external load × reps, in the original weight basis. Never count assistance.
function volumeOf(e,s){return TrainingCoach.comparableLoad(e)?(+s.w||0)*(+s.r||0):0}
// workout summary
function summary(W){const mus={};let vol=0,sets=0;const prs=[];
 for(const e of W.entries){const d=e.sets.filter(s=>s.done);if(!d.length)continue;sets+=d.length;mus[e.muscle||'Other']=(mus[e.muscle||'Other']||0)+d.length;for(const s of d)vol+=volumeOf(e,s);
  const prev=bestE1(e,W.id),cur=Math.max(...d.map(s=>e1rm(+s.w,+s.r)));if(prev>0&&cur>prev)prs.push({name:e.name,e:r1(cur),prev:r1(prev)})}
 // compare with the last time this same workout was done
 const prevS=[...S.sessions].filter(x=>x.id!==W.id&&x.date<W.date&&(x.dayId&&x.dayId===W.dayId||x.dayName===W.dayName)).sort((a,b)=>b.date-a.date)[0];let cmp=null;
 if(prevS){let pv=0;for(const e of prevS.entries)for(const x of e.sets)if(x.done!==false)pv+=volumeOf(e,x);let up=0,same=0,down=0;
  for(const e of W.entries){const d=e.sets.filter(x=>x.done);if(!d.length)continue;const h=hist(e,W.id).find(q=>q.sid===prevS.id);if(!h||!TrainingCoach.comparableLoad(e,[h])||TrainingCoach.suggestion(e.notes,e))continue;const a=Math.max(...d.map(x=>e1rm(+x.w,+x.r))),b=Math.max(...h.sets.map(x=>e1rm(+x.w,+x.r)));if(a>b+.05)up++;else if(a<b-.05)down++;else same++}
  cmp={date:prevS.date,vol:pv,up,same,down}}
 return{name:W.dayName,dur:Math.max(1,Math.round(((W.end||Date.now())-W.date)/60000)),vol,sets,mus,prs,cmp,comparisons:TrainingDay.comparisonHTML(W)}}
function summarySheet(m,won){openSheet(`<div class="k">Workout complete</div><h1 style="font-size:28px">${esc(m.name)}</h1>
 <div class="grid3" style="margin:14px 0"><div><div class="k">Time</div><div class="stat">${m.dur}<span class="mu sm"> min</span></div></div><div><div class="k">Volume</div><div class="stat">${fmtN(m.vol)}<span class="mu sm"> lb</span></div></div><div><div class="k">Sets</div><div class="stat">${m.sets}</div></div></div>
 ${won?game(o=>o.earnedHTML(won)):''}${m.comparisons}
 ${m.cmp?`<div class="sum-cmp"><div class="k">Vs last ${esc(m.name)} · ${fmtD(m.cmp.date)}</div><div class="row wrap" style="gap:6px 16px;margin-top:6px">${m.cmp.vol?`<span class="dlt ${m.vol>=m.cmp.vol?'up':'dn'}" style="font-size:14px">${m.vol>=m.cmp.vol?'▲':'▼'} ${Math.abs(Math.round((m.vol/m.cmp.vol-1)*100))}% volume</span>`:''}<span class="sm"><b style="color:var(--good)">${m.cmp.up}</b> lift${m.cmp.up===1?'':'s'} stronger by est. 1RM · <b>${m.cmp.same}</b> held${m.cmp.down?` · <b style="color:var(--bad)">${m.cmp.down}</b> down`:''}</span></div></div>`:''}
 <div class="k">PRs (est. 1RM)</div>${m.prs.length?m.prs.map(p=>`<div class="row sp" style="margin:6px 0"><span><span class="badge" style="margin:0 6px 0 0">PR</span>${esc(p.name)}</span><span class="num">${p.e} <span class="mu sm">was ${p.prev}</span></span></div>`).join(''):'<div class="mu sm" style="margin:6px 0">None this time. Consistency builds them.</div>'}
 <div class="k" style="margin-top:12px">Sets per muscle</div>${Object.entries(m.mus).map(([k,n])=>`<div class="row" style="margin-top:6px"><span class="sm" style="width:96px">${k}</span><div class="bar"><i style="width:${Math.min(100,n/8*100)}%"></i></div><span class="num" style="width:24px;text-align:right">${n}</span></div>`).join('')}
 ${won?game(o=>o.quoteHTML(o.quote(won.record?'record':''))):''}
 <button class="${won?.won.length?'':'big'}" id="sdone" style="margin-top:18px;width:100%">Done</button>`);$('#sdone').onclick=closeSheet;if(won)game(o=>o.bindEarned(won))}
// ----- health.json -----
let H=JSON.parse(JSON.stringify(S.healthArchive));
const HealthFeed=HealthSync.create({fetcher:(url,options)=>healthFetch(url,options),onStatus:refreshHealthUI});
async function loadHealth(options={}){if(!storageReady)return;const j=await HealthFeed.refresh({url:healthFeedURL(),force:options.force===true});if(!j)return;const merged=mergeHealthArchive(S.healthArchive,j),sig=JSON.stringify(merged);if(sig===JSON.stringify(S.healthArchive)){refreshHealthUI();return}S.healthArchive=merged;H=JSON.parse(sig);persist();if(['today','body','home','sleep','vitals','habits','progress','olympus','ascent'].includes(view)&&!$('#sheet')&&!document.activeElement.matches('input,textarea,select'))render();else refreshHealthUI()}
function refreshTrainingDay(){
 if(!storageReady||document.visibilityState!=='visible')return;
 const card=$('.day-card,.olym-hero');
 if(card&&card.dataset.day!==ymd()&&!$('#sheet')&&!document.activeElement.matches('input,textarea,select')){ovDate=null;render()}
 GymHours.refresh()
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){refreshTrainingDay();loadHealth({force:true})}});
window.addEventListener('online',()=>loadHealth({force:true}));
window.addEventListener('pageshow',()=>{refreshTrainingDay();loadHealth({force:true})});
const hDay=d=>H.days.find(x=>x.date===d)||null;
const hasHealth=()=>H.days.length>0;
const num=v=>typeof v==='number'&&isFinite(v)?v:null;
const metricValue=(x,key)=>key==='zeppSleepHrvMs'&&!TrainingCoach.isZeppSleepHrv(x)?null:num(x[key]);
function healthChip(){return `<button class="chip" data-health-setup="1">Health · ${H.updated?'export '+esc(ago(Date.parse(H.updated))):'connect'}</button>`}
function stepsFor(d){const m=S.manual[d];if(m&&num(m.steps)!==null)return m.steps;const h=hDay(d);return h?num(h.steps):null}
function sleepFor(d){return sleepRec(d).hours}
// ----- weight -----
function weightSeries(){const m=new Map();for(const d of H.days){const w=num(d.weightLb);if(w)m.set(d.date,{date:d.date,lb:w,bf:num(d.bodyFatPct),src:'health'})}
 for(const w of S.body.weights)if(num(w.lb))m.set(w.date,{date:w.date,lb:w.lb,bf:num(w.bf),src:'manual'});return[...m.values()].sort((a,b)=>a.date<b.date?-1:1)}
function withMA(ser){return ser.map(p=>{const lo=addDays(p.date,-6);const win=ser.filter(q=>q.date>=lo&&q.date<=p.date);return{...p,ma:win.reduce((a,q)=>a+q.lb,0)/win.length}})}
function weeklyRate(ser=weightSeries()){const end=ymd(),lo=addDays(end,-21);const pts=ser.filter(p=>p.date>=lo);if(pts.length<4)return null;
 const xs=pts.map(p=>(ymdToT(p.date)-ymdToT(pts[0].date))/dayMs);if(xs[xs.length-1]<7)return null;const ys=pts.map(p=>p.lb);const n=xs.length,mx=xs.reduce((a,b)=>a+b)/n,my=ys.reduce((a,b)=>a+b)/n;
 let nu=0,de=0;xs.forEach((x,i)=>{nu+=(x-mx)*(ys[i]-my);de+=(x-mx)**2});return de?nu/de*7:null}
function rateTip(r){const g=S.goals;if(r===null)return'Log at least 4 weigh-ins over 7+ days to see your weekly rate.';
 if(r<g.gainLo)return`Gaining slower than ${g.gainLo} lb/wk. Add ~200 kcal/day (aim ~${fmtN(g.kcal+200)}).`;
 if(r>g.gainHi)return`Gaining faster than ${g.gainHi} lb/wk, likely extra fat. Cut ~200 kcal/day (aim ~${fmtN(g.kcal-200)}).`;return'Right in the lean-gain band. Keep calories where they are.'}
// one weigh-in per day; returns false when the number can't be a body weight
function logWeight(lb,bf){if(!(lb>50&&lb<500))return false;const d=ymd(),old=S.body.weights.find(w=>w.date===d),e={date:d,lb:r1(lb)};
 if(bf===undefined)bf=old&&num(old.bf)!==null?old.bf:'';if(bf!=='')e.bf=r1(+bf);
 S.body.weights=S.body.weights.filter(w=>w.date!==d);S.body.weights.push(e);save();if(navigator.vibrate)navigator.vibrate(15);return true}
// ----- food -----
const foodDay=d=>S.food[d]||[];
const foodTot=d=>foodDay(d).reduce((a,x)=>({p:a.p+(+x.p||0),k:a.k+(+x.k||0),c:a.c+(+x.c||0),f:a.f+(+x.f||0)}),{p:0,k:0,c:0,f:0});
function addFood(p,k,label){const d=ymd();(S.food[d]=S.food[d]||[]).push({t:Date.now(),p,k,label});save()}
// ----- rings -----
let ringN=0;
function rings(list,size=150,sw=16){const c=size/2;let h=`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><defs>`;const id='r'+(ringN++);
 list.forEach((r,i)=>h+=`<linearGradient id="${id}${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${r.c[0]}"/><stop offset="1" stop-color="${r.c[1]}"/></linearGradient>`);h+='</defs>';
 list.forEach((r,i)=>{const rad=c-sw/2-i*(sw+3);const L=2*Math.PI*rad;const f=Math.max(0,Math.min(1,(r.v||0)/r.max));
  h+=`<circle cx="${c}" cy="${c}" r="${rad}" fill="none" stroke="${r.c[0]}" stroke-opacity=".2" stroke-width="${sw}"/><circle cx="${c}" cy="${c}" r="${rad}" fill="none" stroke="url(#${id}${i})" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${L}" stroke-dashoffset="${L*(1-f)}" style="--L:${L}" transform="rotate(-90 ${c} ${c})" data-ring="${r.k||''}"/>`});
 return h+'</svg>'}
const RC={lift:['#cc4b50','#e07a6a'],pro:['#c0902f','#f0d08a'],steps:['#4f7fdc','#86abf0'],kcal:['#7fa650','#a5cb84']};
// ----- readiness, streak, recap -----
function lastLiftDays(){const s=sorted();if(!s.length)return null;return Math.round((ymdToT(ymd())-ymdToT(ymd(s[s.length-1].date)))/dayMs)}
function readiness(){const r=trainingReadiness();return{lvl:{ready:'hard',steady:'normal',easy:'light',unknown:'normal'}[r.level],label:r.label,why:r.reasons}}
function readyPill(){const r=readiness();return`<span class="ready ${r.lvl}">● ${r.label}</span> <span class="mu sm">${esc(r.why.join(' · '))}</span>`}
function weekCount(ws){const we=new Date(ws);we.setDate(we.getDate()+7);return WorkoutPlan.requiredSessions(S.sessions,S.days).filter(s=>s.date>=ws&&s.date<we.getTime()&&s.date<=Date.now()&&TrainingCoach.logged(s)).length}
function streak(){const g=S.goals.lifts;let n=0;let ws=weekStart();if(weekCount(ws)>=g)n++;for(let i=0;i<520;i++){const d=new Date(ws);d.setDate(d.getDate()-7);ws=d.getTime();if(weekCount(ws)>=g)n++;else break}return n}
function recap(){const t=ymd(),lo=addDays(t,-6),loT=ymdToT(lo);const ss=S.sessions.filter(s=>s.date>=loT);let vol=0,sets=0;for(const s of ss)for(const e of s.entries)for(const x of e.sets){sets++;vol+=volumeOf(e,x)}
 const days=[...Array(7)].map((_,i)=>addDays(lo,i));const pr=days.map(d=>foodDay(d).length?foodTot(d).p:null).filter(x=>x!==null);const st=days.map(stepsFor).filter(x=>x!==null);const sl=days.map(sleepFor).filter(x=>x!==null);
 const ser=withMA(weightSeries());const now=ser[ser.length-1];const then=[...ser].reverse().find(p=>p.date<=addDays(t,-7));
 return{n:ss.length,vol,sets,pro:pr.length?pr.reduce((a,b)=>a+b)/pr.length:null,steps:st.length?st.reduce((a,b)=>a+b)/st.length:null,sleep:sl.length?sl.reduce((a,b)=>a+b)/sl.length:null,dw:now&&then?now.ma-then.ma:null}}
// ----- OVERVIEW -----
let ovDate=null; // null = latest day that has recovery/sleep data (Health usually lands the next morning)
function autoDay(){const t=ymd();for(let i=0;i<3;i++){const d=addDays(t,-i);if(recovery(d)||sleepRec(d).hours!==null)return d}return t}
function dayLabel(d){const t=ymd();return d===t?'Today':d===addDays(t,-1)?'Yesterday':new Date(ymdToT(d)).toLocaleDateString(undefined,{weekday:'long'})}
function dialSvg(pct,col,sw=7){const r=50-sw/2,L=2*Math.PI*r,f=Math.max(0,Math.min(1,(pct||0)/100));
 return`<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="${r}" fill="none" stroke="rgba(255,240,212,.09)" stroke-width="${sw}"/><circle cx="50" cy="50" r="${r}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${L}" stroke-dashoffset="${L*(1-f)}" style="--L:${L}" transform="rotate(-90 50 50)"/></svg>`}
function dial(k,label,v,col,sub){return`<button class="dial" data-dial="${k}" style="--c:${col}"><div class="dw">${dialSvg(v,col)}<div class="dv"><b>${v===null?'—':v}</b>${v===null||k==='strain'?'':'<i>%</i>'}</div></div><span class="dl">${label}</span><span class="ds">${sub||'&nbsp;'}</span></button>`}
function vsBase(key,d,v,dir,b=baseAt(key,d)){if(v===null||!b||!b.mu)return'<span class="dlt">&nbsp;</span>';const p=(v-b.mu)/b.mu*100;if(Math.abs(p)<1)return'<span class="dlt">at baseline</span>';const good=dir===0?null:(p>0)===(dir>0);return`<span class="dlt ${good===null?'':good?'up':'dn'}">${p>0?'▲':'▼'} ${Math.abs(Math.round(p))}% vs 30d</span>`}
function stackMini(d){return STACKS.map(([k,l])=>{const hs=S.habits.filter(h=>h.stack===k);if(!hs.length)return'';return`<div class="smrow"><span class="k">${l}</span><div class="smn" style="--c:${STC[k]}">${hs.map(h=>{const v=hv(h,d);return`<i class="${hit(h,v)&&v>=1?'on':v>0?'half':''}"></i>`}).join('')}</div></div>`}).join('')}
function today(){const g=S.goals,t=ymd(),D=ovDate||autoDay();
 $('#title').textContent='Overview';$('#sub').textContent=new Date().toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'});$('#topRight').innerHTML=syncChip();
 const rec=recovery(D),sp=sleepPerf(D),stn=strain(D),sr=sleepRec(D),h=hDay(D)||{},steps=stepsFor(D),hrv=hrvFor(D);
 const n=weekCount(weekStart()),ft=foodTot(t),session=TrainingDay.selection(),ser=withMA(weightSeries()),lw=ser[ser.length-1],rate=weeklyRate(),rc=recap(),stk=streak(),m=S.manual[t]||{},ds=dayStack(t),ss=stackStreak();
 const hsync=H.updated&&!isNaN(new Date(H.updated))?'Health export '+ago(new Date(H.updated).getTime()):'No Health data yet';
 const vt=(l,val,unit,dl)=>`<div><div class="k">${l}</div><div class="stat">${val===null?'—':val}${val===null?'':`<small>${unit}</small>`}</div>${dl}</div>`;
 $('#view').innerHTML=TrainingDay.card(session)+GymHours.html()+game(o=>o.card())+`<div class="daybar"><button id="dPrev" aria-label="Previous day">‹</button><div><div class="dayname">${dayLabel(D)}</div><div class="mu sm" style="text-align:center">${new Date(ymdToT(D)).toLocaleDateString(undefined,{month:'short',day:'numeric'})} · ${hsync}</div></div><button id="dNext" aria-label="Next day" ${D>=t?'disabled':''}>›</button></div>
 <div class="dials">${dial('sleep','Sleep',sp,'var(--sleep)',sr.hours===null?'no data':hm(sr.hours))}${dial('rec','Recovery',rec?rec.score:null,rec?BAND[rec.band]:'var(--mu)',rec?{g:'primed',y:'steady',r:'run down'}[rec.band]:'no data')}${dial('strain','Strain',stn?stn.score:null,'var(--strain)',stn?stn.label.toLowerCase():'no data')}</div>
 <div class="card vit">${vt(hrv?.label||'HRV',hrv?Math.round(hrv.value):null,'ms',vsBase('hrv',D,hrv?.value??null,1,hrv))}${vt('Resting HR',num(h.restingHR)===null?null:Math.round(h.restingHR),'bpm',vsBase('restingHR',D,num(h.restingHR),-1))}${vt('Sleep',sr.hours===null?null:r1(sr.hours),'h',`<span class="dlt">need ${g.sleep} h</span>`)}
 ${vt('Steps',steps===null?null:fmtN(steps),'',`<span class="dlt ${steps!==null&&steps>=g.steps?'up':''}">goal ${fmtN(g.steps)}</span>`)}${vt('Active',num(h.activeKcal)===null?null:fmtN(h.activeKcal),'kcal',vsBase('activeKcal',D,num(h.activeKcal),1))}${vt('Lifts',n+'/'+g.lifts,'wk',`<span class="dlt ${stk?'up':''}">${stk?stk+'-week streak':'this week'}</span>`)}</div>
 ${healthSyncCardIfNeeded()}
  ${coachHTML()}
 <div class="card linkcard" id="tHab"><div class="row sp"><div class="k">Habit stack</div><span class="num"><b style="font:700 20px/1 var(--num)">${ds.hit}</b><span class="mu sm"> / ${ds.n} today${ss?' · '+ss+'-day streak':''}</span></span></div>${stackMini(t)}</div>
 ${fuelHTML(t)}
 <h2>Body</h2><div class="card" id="tBody"><div class="row sp"><div><div class="k">Weight</div><div class="stat">${lw?r1(lw.lb)+'<span class="mu sm"> lb</span>':'—'}</div><div class="mu sm">${lw?`7-day avg ${r1(lw.ma)} · ${lw.date===t?'today':fmtD(ymdToT(lw.date))}`:'No weigh-ins yet'}</div></div>
 <div style="text-align:right"><div class="k">Trend</div><div class="stat" style="font-size:20px">${rate===null?'—':(rate>=0?'+':'')+r1(rate)+' lb/wk'}</div><div class="mu sm">goal +${g.gainLo}–${g.gainHi}</div></div></div>
 <button style="width:100%;margin-top:12px" id="tW">${lw&&lw.date===t?'Update weigh-in':'Log weigh-in'}</button></div>
 <div class="row sp" style="margin:24px 2px 8px"><h2 style="margin:0">Last 7 days</h2><button class="mini" id="rvGo">Weekly review ›</button></div><div class="card vit" id="recap">${vt('Workouts',rc.n,'','')}${vt('Volume',fmtN(rc.vol),'lb',`<span class="dlt">${rc.sets} sets</span>`)}${vt('Weight',rc.dw===null?null:(rc.dw>=0?'+':'')+r1(rc.dw),'lb','<span class="dlt">7-day avg</span>')}
 ${vt('Avg protein',rc.pro===null?null:Math.round(rc.pro),'g','')}${vt('Avg steps',rc.steps===null?null:fmtN(rc.steps),'','')}${vt('Avg sleep',rc.sleep===null?null:r1(rc.sleep),'h','')}</div>
 <details class="card logm"><summary class="k">Log steps or sleep by hand</summary><div class="f" style="grid-template-columns:1fr 1fr auto;align-items:end"><label>Steps today<input id="mSteps" type="number" inputmode="numeric" value="${num(m.steps)??''}" placeholder="${stepsFor(t)??'0'}"></label><label>Sleep h<input id="mSleep" type="number" inputmode="decimal" step="0.1" value="${num(m.sleep)??''}" placeholder="7.5"></label><button id="mSave">Save</button></div><div class="mu sm" style="margin-top:6px">Manual values override Health for today.</div></details>`;
 $('#dPrev').onclick=()=>{ovDate=addDays(D,-1);today()};$('#dNext').onclick=()=>{const x=addDays(D,1);ovDate=x>=t&&autoDay()===t?null:x;today()};
 document.querySelectorAll('[data-dial]').forEach(b=>b.onclick=()=>explain(b.dataset.dial,D));
 TrainingDay.bind(session);GymHours.refresh();game(o=>o.bindCard());$('#tHab').onclick=()=>go('habits');
 $('#tW').onclick=()=>go('body');
 bindFuel(today);document.querySelectorAll('[data-cgo]').forEach(b=>b.onclick=()=>b.dataset.cgo==='food'?foodSheet(today):b.dataset.cgo==='review'?Review.open():go(b.dataset.cgo));if($('#rvGo'))$('#rvGo').onclick=()=>Review.open();
 $('#mSave').onclick=()=>{const st=$('#mSteps').value,sp=$('#mSleep').value;const o=Object.assign({},S.manual[t]||{});delete o.steps;if(st!=='')o.steps=Math.max(0,+st);if(sp!==''){if(+sp!==o.sleep){o.sleep=Math.max(0,+sp);delete o.bed;delete o.wake}}else{delete o.sleep;delete o.bed;delete o.wake;delete o.score}if(Object.keys(o).length)S.manual[t]=o;else delete S.manual[t];save();today()}}
function fmtBed(b){const[h,m]=b.split(':').map(Number);return new Date(2000,0,1,h,m).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})}
// ----- BODY -----
let measSel='arms';const MEAS=[['arms','Arms'],['chest','Chest'],['waist','Waist'],['shoulders','Shoulders']];
function body(){const g=S.goals;const d=ymd();$('#title').textContent='Health';$('#sub').textContent='Body';$('#topRight').innerHTML=renphoChip()||healthChip();
 const ser=withMA(weightSeries());const lw=ser[ser.length-1];const todayE=S.body.weights.find(w=>w.date===d);const def=todayE?todayE.lb:(lw?lw.lb:175);
 const rate=weeklyRate(weightSeries());const lm=S.body.meas.slice().sort((a,b)=>a.date<b.date?-1:1);const lastM=k=>{for(let i=lm.length-1;i>=0;i--)if(num(lm[i][k]))return lm[i][k];return null};
 const pos=v=>Math.max(0,Math.min(100,(v+0.5)/1.5*100));
 $('#view').innerHTML=healthSeg('body')+`<div class="card"><div class="k">${todayE?'Today’s weigh-in ✓':'Log today’s weigh-in'}</div>
 <div class="bigstep"><button data-ws="-0.2">−</button><input id="wIn" inputmode="decimal" value="${r1(def)}"><button data-ws="0.2">+</button></div><div class="mu sm" style="text-align:center;margin-top:-6px">lb</div>
 <div class="f" style="grid-template-columns:1fr auto;align-items:end"><label>Body fat % (optional)<input id="bfIn" type="number" inputmode="decimal" step="0.1" value="${todayE&&num(todayE.bf)!==null?todayE.bf:''}" placeholder="—"></label><button id="wSave" style="background:var(--btn);color:var(--on-ac);border:0;padding:0 26px">Save</button></div></div>
 <div class="card"><div class="row sp"><div class="k">Weight</div><span class="mu sm">${ser.length} entries</span></div><canvas id="wch"></canvas>
 <div class="row sm" style="gap:14px"><span><span style="color:#4f7fdc">●</span> daily</span><span><span style="color:#cc4b50">●</span> 7-day avg</span><span class="mu">${lw?'avg '+r1(lw.ma)+' lb':''}</span></div></div>
 <div class="card"><div class="row sp"><div class="k">Weekly rate</div><b class="num" id="rate">${rate===null?'—':(rate>=0?'+':'')+r1(rate)+' lb/wk'}</b></div>
 <div style="position:relative;height:14px;border-radius:7px;background:var(--glass2);margin:14px 0 4px"><div style="position:absolute;top:0;bottom:0;left:${pos(g.gainLo)}%;width:${pos(g.gainHi)-pos(g.gainLo)}%;background:rgba(230,192,113,.45);border-radius:7px"></div>${rate===null?'':`<div style="position:absolute;top:-4px;width:6px;height:22px;border-radius:3px;background:var(--tx);left:calc(${pos(rate)}% - 3px);box-shadow:0 0 8px rgba(0,0,0,.4)"></div>`}</div>
 <div class="row sp mu sm"><span>−0.5</span><span>goal ${g.gainLo}–${g.gainHi}</span><span>+1.0</span></div><div style="margin-top:8px" id="tip">${rateTip(rate)}</div></div>
 ${compHTML()}<h2>Measurements</h2><div class="card"><div class="f" style="grid-template-columns:repeat(4,1fr)">${MEAS.map(([k,l])=>`<label>${l} in<input data-m="${k}" type="number" inputmode="decimal" step="0.1" placeholder="${lastM(k)??'—'}"></label>`).join('')}</div>
 <button id="mAdd" style="width:100%;margin-top:10px">Save measurements</button>
 <div class="seg" style="margin-top:12px">${MEAS.map(([k,l])=>`<button data-ms="${k}" class="${k===measSel?'on':''}">${l}</button>`).join('')}</div><canvas id="mch" style="height:150px"></canvas></div>
 <h2>Recent</h2><div class="card">${ser.slice(-10).reverse().map(p=>`<div class="row sp" style="padding:6px 0;border-top:1px solid var(--grid)"><span>${fmtD(ymdToT(p.date))}</span><span class="num"><b>${r1(p.lb)}</b> lb${p.bf!==null?` · ${r1(p.bf)}%`:''} <span class="mu sm">${p.src==='health'?'Health':'manual'}</span>${p.src==='manual'?` <button class="mini danger" data-wdel="${p.date}">✕</button>`:''}</span></div>`).join('')||'<div class="mu">No weigh-ins yet. Step on the Renpho and log it above.</div>'}</div>`;
 const V=$('#view');
 V.onclick=ev=>{const b=ev.target.closest('button');if(!b)return;
  if(b.dataset.ws){$('#wIn').value=r1(Math.max(50,(+$('#wIn').value||def)+ +b.dataset.ws));return}
  if(b.id==='wSave'){if(!logWeight(+$('#wIn').value,$('#bfIn').value))return alert('Enter a valid weight');return body()}
  if(b.dataset.wdel){if(confirm('Delete this weigh-in?')){S.body.weights=S.body.weights.filter(w=>w.date!==b.dataset.wdel);save();body()}return}
  if(b.id==='mAdd'){const e={date:d};let any=false;V.querySelectorAll('[data-m]').forEach(i=>{if(i.value!==''){e[i.dataset.m]=r1(+i.value);any=true}});if(!any)return;const ex=S.body.meas.find(x=>x.date===d);if(ex)Object.assign(ex,e);else S.body.meas.push(e);save();return body()}
  if(b.dataset.ms){measSel=b.dataset.ms;return body()}};
 lineChart($('#wch'),ser.slice(-90).map(p=>({t:ymdToT(p.date),a:p.lb,b:p.ma})),['#4f7fdc','#cc4b50'],'No weigh-ins yet',null,'lb');
 drawLF();lineChart($('#mch'),lm.filter(x=>num(x[measSel])).map(x=>({t:ymdToT(x.date),a:x[measSel]})),['#4f7fdc'],'No '+measSel+' measurements yet',null,'in')}
function lineChart(c,pts,cols,empty,band,unit=''){const{x,W,H:Hh}=ChartTouch.fit(c,()=>lineChart(c,pts,cols,empty,band,unit)),mute=cssv('--mu');
 if(!pts.length){x.fillStyle=mute;x.fillText(empty,4,Hh/2);return}const vs=pts.flatMap(q=>[q.a,q.b].filter(v=>v!=null)).concat(band?[band.lo,band.hi]:[]);let lo=Math.min(...vs),hi=Math.max(...vs);if(hi-lo<2){lo-=1;hi+=1}const pad=(hi-lo)*.1;lo-=pad;hi+=pad;
 const Y=v=>Hh-24-(v-lo)/(hi-lo)*(Hh-32),p=ChartTouch.axis(x,W,ChartTouch.ticks(lo,hi),Y,mute,cssv('--grid'));
 const t0=pts[0].t,t1=pts[pts.length-1].t,X=t=>t1===t0?(p+W)/2:p+6+(t-t0)/(t1-t0)*(W-p-13);
 if(band){x.fillStyle=cols[0]==='#cc4b50'?'rgba(204,75,80,.14)':'rgba(230,192,113,.16)';x.fillRect(p,Y(band.hi),W-p,Y(band.lo)-Y(band.hi))}
 ChartTouch.dates(x,Hh,pts.map(q=>[q.t,X(q.t)]),mute);
 const a=pts.map(q=>[X(q.t),Y(q.a)]);x.fillStyle=cols[0];a.forEach(([u,v])=>{x.beginPath();x.arc(u,v,cols.length>1?2.5:3.5,0,7);x.fill()});
 const ln=(arr,col,w)=>{x.strokeStyle=col;x.lineWidth=w;x.lineJoin='round';x.beginPath();arr.forEach(([u,v],i)=>i?x.lineTo(u,v):x.moveTo(u,v));x.stroke()};
 if(cols.length>1)ln(pts.filter(q=>q.b!=null).map(q=>[X(q.t),Y(q.b)]),cols[1],2.5);else ln(a,cols[0],2);
 ChartTouch.canvas(c,pts.map(q=>({x:X(q.t),y:Y(q.a),label:`${new Date(q.t).toLocaleDateString([],{month:'short',day:'numeric'})} · ${r1(q.a)}${unit?' '+unit:''}${q.b!=null?' · avg '+r1(q.b):''}`})),cols[0])}

// ===== v4: sleep + composition =====
const tod=iso=>{if(!iso)return null;const m=String(iso).match(/T?(\d{1,2}):(\d{2})/);return m?(+m[1])*60+(+m[2]):null}; // minutes after midnight (local wall clock in the ISO string)
const sinceNoon=min=>min===null?null:(min<720?min+1440:min)-720; // bedtime on a continuous scale
const fmtMin=min=>{if(min===null)return'—';min=((Math.round(min)%1440)+1440)%1440;return new Date(2000,0,1,Math.floor(min/60),min%60).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})};
const hm=h=>{if(h===null||h===undefined)return'—';const m=Math.round(h*60);return Math.floor(m/60)+'h '+String(m%60).padStart(2,'0')+'m'};
function sleepRec(d){const h=hDay(d)||{};const m=S.manual[d]||{};const r={hours:num(m.sleep)??num(h.sleepHours),bed:m.bed||h.bedtime||null,wake:m.wake||h.wakeTime||null,score:num(m.score)??num(h.sleepScore),
 deep:num(h.sleepDeepMin),rem:num(h.sleepRemMin),light:num(h.sleepLightMin),awake:num(h.sleepAwakeMin),src:num(m.sleep)!==null?'manual':(num(h.sleepHours)!==null?'health':null)};
 if(r.src==='manual'){r.deep=r.rem=r.light=r.awake=null}return r}
function sleepNights(n,end=ymd()){return[...Array(n)].map((_,i)=>{const d=addDays(end,i-n+1);return{date:d,...sleepRec(d)}})}
// shortfall vs your sleep need over the last 7 nights; nights above need pay it back, untracked nights are ignored
function sleepDebt(){const ns=sleepNights(7).filter(x=>x.hours!==null);return{debt:Math.max(0,ns.reduce((a,x)=>a+(S.goals.sleep-x.hours),0)),n:ns.length,nights:ns}}
function consistency(){const N=sleepNights(14);const sdOf=v=>{if(v.length<3)return null;const mu=v.reduce((a,b)=>a+b)/v.length;return{mu,sd:Math.sqrt(v.reduce((a,b)=>a+(b-mu)**2,0)/v.length)}};
 const B=sdOf(N.map(x=>sinceNoon(tod(x.bed))).filter(x=>x!==null));if(!B)return null;const W=sdOf(N.map(x=>tod(x.wake)).filter(x=>x!==null));
 return{sd:B.sd,wsd:W?W.sd:null,wavg:W?W.mu:null,score:Math.max(0,Math.min(100,Math.round(100-B.sd))),avg:B.mu+720,n:N.filter(x=>x.bed).length,label:B.sd<=30?'Locked in':B.sd<=60?'Fairly steady':'Irregular'}}
function bedLate(bed){const b=sinceNoon(tod(bed)),t=sinceNoon(tod(S.goals.bed));return b===null?null:b-t}
function lastSleep(){for(let i=0;i<90;i++){const d=addDays(ymd(),-i);const r=sleepRec(d);if(r.hours!==null)return{date:d,...r}}return null}
function baseline(key,days=30){const v=H.days.filter(x=>x.date>=addDays(ymd(),-days)&&metricValue(x,key)!==null).map(x=>x[key]);if(v.length<(key==='zeppSleepHrvMs'?7:5))return null;const mu=v.reduce((a,b)=>a+b)/v.length;const sd=Math.sqrt(v.reduce((a,b)=>a+(b-mu)**2,0)/v.length);return{mu,lo:mu-sd,hi:mu+sd}}
let sleepRange=7;
function sleepView(){const g=S.goals;const d=ymd();$('#title').textContent='Health';$('#sub').textContent='Sleep';$('#topRight').innerHTML=healthChip();
 const L=lastSleep();const isToday=L&&L.date===d;const debt=sleepDebt();const con=consistency();const late=L?bedLate(L.bed):null;const m=S.manual[d]||{};
 const st=L&&[L.deep,L.rem,L.light,L.awake].some(x=>x!==null)?[['Deep',L.deep,'#4f5fc4'],['REM',L.rem,'#a55a9c'],['Light',L.light,'#5b9ae0'],['Awake',L.awake,'#c0902f']].filter(x=>x[1]!==null&&x[1]>0):null;const stT=st?st.reduce((a,x)=>a+x[1],0):0;
 const source=latestHrv(addDays(d,-30)),hrvB=baseline(source.key),rhrB=baseline('restingHR');
 $('#view').innerHTML=healthSeg('sleep')+`<div class="card">${L?`<div class="row sp"><div class="k">${isToday?'Last night':'Latest night · '+fmtD(ymdToT(L.date))}</div><span class="mu sm">${L.src==='manual'?'manual':'Health'}</span></div>
 <div class="rings" style="margin-top:8px">${rings([{v:L.hours,max:g.sleep,c:['#7a63c9','#bda9ea']}],110,14)}<div class="legend"><div><div class="t" style="color:var(--sleep)">Asleep</div><b id="slH">${hm(L.hours)}</b> <span class="mu sm">/ ${g.sleep} h</span></div>
 ${L.score!==null?`<div><div class="t" style="color:var(--mu)">Watch score</div><b>${L.score}</b></div>`:''}<div><div class="t" style="color:var(--mu)">Bed → wake</div><b style="font-size:16px">${fmtMin(tod(L.bed))} → ${fmtMin(tod(L.wake))}</b></div></div></div>
 ${late===null?'':`<div style="margin-top:10px"><span class="ready ${late<=15?'hard':late<=60?'normal':'light'}" id="bedPill">● ${late<=15?'Bedtime on time':'Late by '+hm(late/60).replace('0h ','')}</span> <span class="mu sm">target ${fmtBed(g.bed)}</span></div>`}
 ${st?`<div class="k" style="margin-top:14px">Stages</div><div class="hyp">${st.map(x=>`<i style="flex:${x[1]};background:${x[2]}"></i>`).join('')}</div><div class="row wrap sm" style="gap:12px">${st.map(x=>`<span><span style="color:${x[2]}">●</span> ${x[0]} ${hm(x[1]/60)} <span class="mu">${Math.round(x[1]/stT*100)}%</span></span>`).join('')}</div>`:'<div class="mu sm" style="margin-top:10px">No stage data for this night.</div>'}`
 :`<div class="k">Sleep</div><div class="mu" style="margin-top:6px">No sleep data yet. It appears here once your watch syncs through Health, or log a night below.</div>`}</div>
 <div class="grid2"><div class="card"><div class="row sp"><div class="k">Sleep debt</div><button class="info" data-ex="debt">i</button></div><div class="stat" id="debt">${debt.n?hm(debt.debt):'—'}</div><div class="mu sm">${debt.n?`short of your ${g.sleep} h need over the last ${debt.n} tracked night${debt.n>1?'s':''}`:'no nights tracked'}</div></div>
 <div class="card"><div class="row sp"><div class="k">Bedtime</div><button class="info" data-ex="cons">i</button></div><div class="stat" id="cons">${con?'±'+Math.round(con.sd)+'<span class="mu sm"> min</span>':'—'}</div><div class="mu sm">${con?`${con.label} · usually ${fmtMin(con.avg)}${con.wsd!==null?' · wake ±'+Math.round(con.wsd)+' min':''}`:'needs 3+ nights'}</div></div></div>
 <div class="card"><div class="row sp"><div class="k">Duration</div><div class="seg" style="margin:0;width:120px"><button data-sr="7" class="${sleepRange===7?'on':''}">7d</button><button data-sr="30" class="${sleepRange===30?'on':''}">30d</button></div></div><canvas id="sch" style="height:180px"></canvas></div>
 ${hrvB||rhrB?`<div class="card"><div class="k">${source.label} · 30 days</div><canvas id="hrvch" style="height:150px"></canvas><div class="mu sm">${hrvB?`baseline ${Math.round(hrvB.mu)} ms (band = ±1 SD)`:'not enough HRV data'}</div>
 <div class="k" style="margin-top:12px">Resting HR · 30 days</div><canvas id="rhrch" style="height:150px"></canvas><div class="mu sm">${rhrB?`baseline ${Math.round(rhrB.mu)} bpm`:'not enough resting-HR data'}</div></div>`:''}
 <div class="card"><div class="k">Log last night manually</div><div class="mu sm">For nights you didn't wear the watch. Manual entries win over Health for that date.</div>
 <div class="f" style="grid-template-columns:1fr 1fr 1fr;align-items:end"><label>Bedtime<input id="sBed" type="time" value="${m.bed?String(m.bed).slice(11,16):''}"></label><label>Wake<input id="sWake" type="time" value="${m.wake?String(m.wake).slice(11,16):''}"></label><label>Score<input id="sScore" type="number" inputmode="numeric" value="${num(m.score)??''}" placeholder="opt."></label></div>
 <div class="row" style="margin-top:8px"><button id="sSave" style="flex:1;background:var(--btn);color:var(--on-ac);border:0">Save night</button>${num(m.sleep)!==null?'<button class="danger" id="sClr">Clear</button>':''}</div><div class="mu sm" id="sMsg"></div></div>`;
 const V=$('#view');V.onclick=ev=>{const b=ev.target.closest('button');if(!b)return;if(b.dataset.sr){sleepRange=+b.dataset.sr;return sleepView()}
  if(b.id==='sSave'){const bt=$('#sBed').value,wt=$('#sWake').value;if(!bt||!wt){$('#sMsg').textContent='Enter bedtime and wake time.';return}
   const bm=tod(bt),wm=tod(wt);let dur=wm-bm;if(dur<=0)dur+=1440;if(dur>16*60){$('#sMsg').textContent='That is over 16 h, check the times.';return}
   const bedDay=bm>=wm?addDays(d,-1):d;const o=Object.assign({},S.manual[d]||{},{sleep:r1(dur/60),bed:bedDay+'T'+bt+':00',wake:d+'T'+wt+':00'});const sc=$('#sScore').value;if(sc!=='')o.score=Math.max(0,Math.min(100,+sc));else delete o.score;S.manual[d]=o;save();return sleepView()}
  if(b.id==='sClr'){const o=S.manual[d];delete o.sleep;delete o.bed;delete o.wake;delete o.score;if(!Object.keys(o).length)delete S.manual[d];save();return sleepView()}};
 barChart($('#sch'),sleepNights(sleepRange).map(x=>({d:x.date,v:x.hours})),g.sleep);
 if($('#hrvch')){const hs=H.days.filter(x=>x.date>=addDays(d,-30));lineChart($('#hrvch'),hs.filter(x=>metricValue(x,source.key)!==null).map(x=>({t:ymdToT(x.date),a:x[source.key]})),['#c0902f'],'No HRV data',hrvB,'ms');lineChart($('#rhrch'),hs.filter(x=>num(x.restingHR)!==null).map(x=>({t:ymdToT(x.date),a:x.restingHR})),['#cc4b50'],'No resting-HR data',rhrB,'bpm')}}
function barChart(c,pts,goal){const{x,W,H:Hh}=ChartTouch.fit(c,()=>barChart(c,pts,goal)),mute=cssv('--mu');
 if(!pts.some(q=>q.v!==null)){x.fillStyle=mute;x.fillText('No sleep data in this range',4,Hh/2);return}const mx=Math.max(10,...pts.map(q=>q.v||0)),Y=v=>Hh-24-v/mx*(Hh-32);
 const p=ChartTouch.axis(x,W,{list:[0,4,8],text:v=>v+'h'},Y,mute,cssv('--grid')),bw=(W-p)/pts.length;
 pts.forEach((q,i)=>{const w=bw*.64,X=p+i*bw+(bw-w)/2;if(q.v!==null){const gr=x.createLinearGradient(0,Y(q.v),0,Y(0));gr.addColorStop(0,q.v>=goal-.25?'#bda9ea':'#7a63c9');gr.addColorStop(1,'rgba(122,99,201,.35)');x.fillStyle=gr;const h=Y(0)-Y(q.v),r=Math.min(w/2,h,6);x.beginPath();x.roundRect?x.roundRect(X,Y(q.v),w,h,[r,r,1,1]):x.rect(X,Y(q.v),w,h);x.fill()}
  if(pts.length<=7){x.fillStyle=mute;x.textAlign='center';x.fillText(new Date(ymdToT(q.d)).toLocaleDateString([],{weekday:'short'}),X+w/2,Hh-4);x.textAlign='left'}});
 if(pts.length>7)ChartTouch.dates(x,Hh,pts.map((q,i)=>[ymdToT(q.d),i===0?p:i===pts.length-1?W:p+i*bw+bw/2]),mute);
 x.strokeStyle=cssv('--warn');x.setLineDash([5,4]);x.lineWidth=1.25;x.beginPath();x.moveTo(p,Y(goal));x.lineTo(W,Y(goal));x.stroke();x.setLineDash([]);
 ChartTouch.canvas(c,pts.map((q,i)=>q.v===null?null:{x:p+i*bw+bw/2,y:Y(q.v),label:`${new Date(ymdToT(q.d)).toLocaleDateString([],{weekday:'short',month:'short',day:'numeric'})} · ${hm(q.v)}`}).filter(Boolean),'#4f7fdc')}
// composition
function compLatest(){const keys=['weightLb','bodyFatPct','leanMassLb','muscleMassLb','bmi','bodyWaterPct','visceralFat','bmr'];const o={};for(const k of keys)for(let i=H.days.length-1;i>=0;i--){const v=num(H.days[i][k]);if(v!==null){o[k]={v,date:H.days[i].date};break}}return o}
const hasRenpho=()=>H.days.some(x=>num(x.weightLb)!==null||num(x.bodyFatPct)!==null||num(x.leanMassLb)!==null);
function renphoChip(){if(!hasRenpho())return'';const t=new Date(H.updated);return`<span class="chip"><i style="background:#c0902f"></i>Renpho · synced ${isNaN(t)?'':t.toLocaleDateString([],{month:'short',day:'numeric'})}</span>`}
function leanFatSeries(){const out=[];const hm_=new Map(H.days.map(x=>[x.date,x]));for(const p of weightSeries()){const h=hm_.get(p.date)||{};const bf=p.bf??num(h.bodyFatPct);const lean=p.src==='health'&&num(h.leanMassLb)!==null?h.leanMassLb:(bf!==null?p.lb*(1-bf/100):null);if(lean===null)continue;out.push({t:ymdToT(p.date),a:r1(lean),b:r1(p.lb-lean)})}return out}
function compHTML(){const c=compLatest();const F=[['weightLb','Weight','lb'],['bodyFatPct','Body fat','%'],['leanMassLb','Lean mass','lb'],['muscleMassLb','Muscle','lb'],['bmi','BMI',''],['bodyWaterPct','Water','%'],['visceralFat','Visceral fat',''],['bmr','BMR','kcal']].filter(f=>c[f[0]]);
 const lf=leanFatSeries();
 return(F.length?`<h2>Composition</h2><div class="grid3" id="comp">${F.map(([k,l,u])=>`<div class="card" style="margin:0;padding:12px"><div class="k">${l}</div><div class="stat" style="font-size:21px">${k==='bmr'?fmtN(c[k].v):r1(c[k].v)}<span class="mu sm"> ${u}</span></div><div class="mu sm">${fmtD(ymdToT(c[k].date)).replace(/^\w+, /,'')}</div></div>`).join('')}</div>`:
 `<div class="card"><div class="k">Renpho</div><div class="mu sm" style="margin-top:4px">No scale data synced yet. Turn on Renpho → Apple Health (Renpho app › Settings › Apple Health) and body composition will show up here.</div></div>`)+
 `<div class="card"><div class="row sp"><div class="k">Lean vs fat mass</div><span class="mu sm">${lf.length} pts</span></div><canvas id="lfch" style="height:180px"></canvas><div class="row sm" style="gap:14px"><span><span style="color:#c0902f">●</span> lean</span><span><span style="color:#cc4b50">●</span> fat</span><span class="mu">own scales · goal: lean ↑, fat flat</span></div></div>`}
function drawLF(){const c=$('#lfch');if(!c)return;const s=leanFatSeries();if(s.length<1){lineChart(c,[],['#c0902f'],'Needs weigh-ins with body fat %');return}
 // two series on separate scales: lean reads on the left, fat on the right
 const{x,W,H:Hh}=ChartTouch.fit(c,drawLF),mute=cssv('--mu'),t0=s[0].t,t1=s[s.length-1].t;
 const sc=k=>{const v=s.map(q=>q[k]),min=Math.min(...v),max=Math.max(...v);let lo=min,hi=max;if(hi-lo<2){lo-=1;hi+=1}return{ends:max===min?[max]:[max,min],Y:v2=>Hh-34-(v2-lo)/(hi-lo)*(Hh-50)}},A=sc('a'),B=sc('b'),YL=A.Y,YF=B.Y;
 const wide=e=>Math.ceil(Math.max(...e.map(v=>x.measureText(r1(v)).width)))+12,l=wide(A.ends),r=W-wide(B.ends),X=t=>t1===t0?(l+r)/2:l+(t-t0)/(t1-t0)*(r-l);
 x.fillStyle=mute;x.textBaseline='middle';x.textAlign='right';A.ends.forEach(v=>x.fillText(r1(v),l-9,YL(v)));x.textAlign='left';B.ends.forEach(v=>x.fillText(r1(v),r+9,YF(v)));x.textBaseline='alphabetic';ChartTouch.dates(x,Hh,s.map(q=>[q.t,X(q.t)]),mute);
 for(const[k,Y,col]of[['a',YL,'#c0902f'],['b',YF,'#cc4b50']]){x.strokeStyle=col;x.fillStyle=col;x.lineWidth=2;x.lineJoin='round';x.beginPath();s.forEach((q,i)=>i?x.lineTo(X(q.t),Y(q[k])):x.moveTo(X(q.t),Y(q[k])));x.stroke();s.forEach(q=>{x.beginPath();x.arc(X(q.t),Y(q[k]),2.5,0,7);x.fill()})}
 ChartTouch.canvas(c,s.map(q=>({x:X(q.t),y:YL(q.a),label:`${new Date(q.t).toLocaleDateString([],{month:'short',day:'numeric'})} · lean ${q.a} · fat ${q.b} lb`})),'#c0902f')}

// ===== v5: Consistency + meal prep savings =====
const HAB=[['meal','Meal prep','#c0902f'],['lift','Workout','#cc4b50'],['bed','Bed by goal','#4f7fdc'],['pro','Protein goal','#7fa650']];
function mealDay(d){return S.meals[d]||{prep:0,out:[]}}
function setMeal(d,o){if(!o.prep&&!(o.out||[]).length)delete S.meals[d];else S.meals[d]=o;save()}
function habitDay(d){const m=S.meals[d];const lo=ymdToT(d),hi=ymdToT(addDays(d,1));const r={};
 r.meal=m?(m.prep||0)/2:null; // 0, .5, 1 ; null = not logged
 r.lift=S.sessions.some(s=>s.date>=lo&&s.date<hi)?1:0;
 const bed=sleepRec(d).bed;const late=bed?bedLate(bed):null;r.bed=late===null?null:(late<=0?1:0);
 const fd=S.food[d];r.pro=fd&&fd.length?(foodTot(d).p>=S.goals.protein?1:0):null;return r}
function habitStats(k,weeks=12){const t=ymd();const days=[];const start=addDays(ymd(weekStart()),-(weeks-1)*7);for(let d=start;d<=t;d=addDays(d,1))days.push({d,v:habitDay(d)[k]});
 const hit=x=>x.v!==null&&x.v>=(k==='meal'?.5:1);
 // lifts: rest days don't break streak if weekly goal pace; use "days with workout" counts & weekly streak
 let cur=0;for(let i=days.length-1;i>=0;i--){if(hit(days[i]))cur++;else if(i===days.length-1&&days[i].v===null)continue;else break}
 let best=0,run=0;for(const x of days){if(hit(x)){run++;best=Math.max(best,run)}else run=0}
 const pct=lo=>{const s=days.filter(x=>x.d>=lo);const n=k==='lift'?s.length:s.filter(x=>x.v!==null).length;const h=s.filter(hit).length;return{h,n,p:n?Math.round(h/n*100):null}};
 return{days,cur,best,week:pct(ymd(weekStart())),month:pct(t.slice(0,8)+'01'),start}}
function liftWeekStreak(){return streak()}
function savings(){const st=S.settings,per=Math.max(0,st.eatOutCost-st.prepCost);const t=ymd(),ws=ymd(weekStart()),ms=t.slice(0,8)+'01';const z=()=>({prep:0,saved:0,out:0,outN:0});const o={week:z(),month:z(),all:z(),per};
 for(const[d,m]of Object.entries(S.meals)){const pr=m.prep||0,out=(m.out||[]).reduce((a,x)=>a+(+x.amt||0),0),on=(m.out||[]).length;for(const[key,ok]of[['all',1],['month',d>=ms],['week',d>=ws]])if(ok){o[key].prep+=pr;o[key].saved+=pr*per;o[key].out+=out;o[key].outN+=on}}return o}
const $$=n=>'$'+(Math.round(n*100)/100).toLocaleString(undefined,{minimumFractionDigits:n%1?2:0,maximumFractionDigits:2});
function checkinHTML(d){const m=mealDay(d);const outT=(m.out||[]).reduce((a,x)=>a+(+x.amt||0),0);
 return`<div class="card ci"><div class="k">Meal prep today</div>
 <div class="ciRow"><button class="ciB ${m.prep>=1?'on':''}" data-prep="1"><span class="ciDot">${m.prep>=1?'✓':'1'}</span>Prepped meal</button><button class="ciB ${m.prep>=2?'on':''}" data-prep="2"><span class="ciDot">${m.prep>=2?'✓':'2'}</span>Prepped meal</button></div>
 <div class="f" style="grid-template-columns:1fr auto;align-items:end;margin-top:10px"><label>Ate out / ordered in · $ optional<input id="outAmt" type="number" inputmode="decimal" step="0.01" placeholder="e.g. ${S.settings.eatOutCost}"></label><button id="outAdd" class="ciOut">Ate out</button></div>
 <div class="row sp" style="margin-top:8px"><span class="mu sm">${(m.out||[]).length?`${m.out.length} eat-out logged today${outT?' · '+$$(outT):''}`:'No eat-out today'}</span>${(m.out||[]).length?'<button class="mini" id="outUndo">Undo</button>':''}</div></div>`}
function bindCheckin(d,re){const V=$('#view');V.querySelectorAll('[data-prep]').forEach(b=>b.onclick=()=>{const m=Object.assign({out:[]},mealDay(d));const n=+b.dataset.prep;m.prep=(m.prep||0)>=n?n-1:n;setMeal(d,m);if(navigator.vibrate)navigator.vibrate(10);re()});
 $('#outAdd').onclick=()=>{const m=Object.assign({prep:0},mealDay(d));const a=$('#outAmt').value;m.out=[...(m.out||[]),{t:Date.now(),amt:a===''?null:Math.max(0,+a)}];setMeal(d,m);re()};
 if($('#outUndo'))$('#outUndo').onclick=()=>{const m=Object.assign({},mealDay(d));m.out=(m.out||[]).slice(0,-1);setMeal(d,m);re()}}
function streaks(){$('#title').textContent='Habits';$('#sub').textContent='Meal prep & savings';
 const sv=savings(),st=S.settings;const goal=Math.max(1,14*sv.per);const pc=Math.min(1,sv.week.saved/goal);
 $('#view').innerHTML=habitSeg('streaks')+checkinHTML(ymd())+`<div class="card saveCard"><div class="k" style="color:var(--ac)">Saved vs eating out</div><div class="saveTop">${rings([{v:sv.week.saved,max:goal,c:['#c0902f','#c0902f']}],104,9)}<div><div class="bigNum">${$$(sv.week.saved)}</div><div class="mu sm">this week · ${sv.week.prep}/14 prepped meals</div><div class="mu sm">${Math.round(pc*100)}% of max weekly savings</div></div></div>
 <div class="grid3" style="margin-top:14px"><div><div class="k">This month</div><div class="stat" style="font-size:22px">${$$(sv.month.saved)}</div><div class="mu sm">${sv.month.prep} meals</div></div><div><div class="k">All-time</div><div class="stat" style="font-size:22px;color:var(--ac)">${$$(sv.all.saved)}</div><div class="mu sm">${sv.all.prep} meals</div></div><div><div class="k">Eat-out</div><div class="stat" style="font-size:22px;color:var(--bad)">${$$(sv.month.out)}</div><div class="mu sm">month · ${sv.month.outN}×</div></div></div>
 <div class="mu sm" style="margin-top:8px">${$$(sv.per)} saved per prepped meal (${$$(st.eatOutCost)} eat-out − ${$$(st.prepCost)} prep)</div></div>
 <h2>Savings settings</h2><div class="card"><div class="f" style="grid-template-columns:1fr 1fr auto;align-items:end;margin-top:0"><label>Eat-out meal $<input id="sEO" type="number" inputmode="decimal" step="0.01" value="${st.eatOutCost}"></label><label>Prepped meal $<input id="sPC" type="number" inputmode="decimal" step="0.01" value="${st.prepCost}"></label><button id="sSave">Save</button></div></div>`;
 bindCheckin(ymd(),streaks);
 $('#sSave').onclick=()=>{const a=+$('#sEO').value,b=+$('#sPC').value;if(a>=0&&$('#sEO').value!=='')st.eatOutCost=a;if(b>=0&&$('#sPC').value!=='')st.prepCost=b;save();streaks()}}
function mealsCSV(){const t=ymd();const ds=new Set(Object.keys(S.meals));const st=habitStats('meal',12);st.days.forEach(x=>ds.add(x.d));const per=Math.max(0,S.settings.eatOutCost-S.settings.prepCost);
 const rows=[['date','prepped_meals','eat_out_count','eat_out_spend','saved','workout','bed_on_time','protein_hit']];for(const d of[...ds].filter(d=>d<=t).sort()){const m=mealDay(d),h=habitDay(d);if(!S.meals[d]&&!h.lift&&h.bed===null&&h.pro===null)continue;rows.push([d,m.prep||0,(m.out||[]).length,(m.out||[]).reduce((a,x)=>a+(+x.amt||0),0),r1((m.prep||0)*per),h.lift,h.bed??'',h.pro??''])}return rows.map(r=>r.join(',')).join('\n')}

// ===== v6: scores =====
// These are Lift's own simple formulas, built only from what health.json and your logs contain.
const avg=a=>a.reduce((x,y)=>x+y,0)/a.length;const clamp=(v,lo=0,hi=100)=>Math.max(lo,Math.min(hi,v));
const BAND={g:'var(--good)',y:'var(--warn)',r:'var(--bad)'};
// mean/SD of a metric over the 30 days before d (needs 5+ readings)
function baseAt(key,d,days=30){return memo('b'+key+d+days,()=>{const lo=addDays(d,-days);const v=H.days.filter(x=>x.date>=lo&&x.date<d&&metricValue(x,key)!==null).map(x=>x[key]);if(v.length<5)return null;const mu=avg(v);return{mu,sd:Math.sqrt(avg(v.map(x=>(x-mu)**2)))||1,n:v.length}})}
function hrvFor(d){return memo('hrv'+d,()=>{
 const row=hDay(d);if(!row)return null;
 const lo=addDays(d,-30),prior=H.days.filter(x=>x.date>=lo&&x.date<d);
 return TrainingCoach.hrvSignal(row,prior,Date.now(),5);
})}
function latestHrv(since){
 for(let i=H.days.length-1;i>=0&&H.days[i].date>=since;i--){
  const signal=hrvFor(H.days[i].date);if(signal)return signal;
 }
 return {key:'hrv',label:'HRV'};
}
// Sleep: hours asleep as a share of your sleep goal
function sleepPerf(d){const h=sleepRec(d).hours;return h===null?null:Math.round(clamp(h/S.goals.sleep*100))}
// Recovery: HRV vs your 30-day baseline (50%), resting HR vs baseline (20%), sleep (30%).
// A normal day with a normal night lands near 60, so green (67+) means better than your usual. Needs HRV or resting HR.
function recovery(d){return memo('rec'+d,()=>{const h=hDay(d)||{};const parts=[];const o={};
 const signal=hrvFor(d);if(signal?.mu){parts.push([.5,clamp(50+25*(signal.value-signal.mu)/signal.sd)]);o.hrv={v:signal.value,mu:signal.mu,label:signal.label}}
 const rv=num(h.restingHR),rb=baseAt('restingHR',d);if(rv!==null&&rb){parts.push([.2,clamp(50-25*(rv-rb.mu)/rb.sd)]);o.rhr={v:rv,mu:rb.mu}}
 if(!parts.length)return null;
 const sp=sleepPerf(d);if(sp!==null){parts.push([.3,clamp(100-(100-sp)*3)]);o.sleep=sp}
 if(parts.length<2)return null; // one lone reading (a partial sync) is too thin to score a day
 const w=parts.reduce((a,p)=>a+p[0],0);const score=Math.round(parts.reduce((a,p)=>a+p[0]*p[1],0)/w);
 return{score,band:score>=67?'g':score>=34?'y':'r',...o}})}
// Strain: active energy, steps and lifting sets, each with diminishing returns (0–100)
function strain(d){const h=hDay(d)||{};const k=num(h.activeKcal),st=stepsFor(d);const lo=ymdToT(d),hi=ymdToT(addDays(d,1));let sets=0;
 for(const s of S.sessions)if(s.date>=lo&&s.date<hi)for(const e of s.entries)sets+=e.sets.length;
 if(S.active&&S.active.date>=lo&&S.active.date<hi)for(const e of S.active.entries)sets+=e.sets.filter(x=>x.done).length;
 const A=actsOn(d),load=A.reduce((x,q)=>x+q.min*EFF[q.eff][2],0);
 if(k===null&&st===null&&!sets&&!A.length)return null;
 const a=Math.min(1,(k||0)/600),b=Math.min(1,(st||0)/12000),c=Math.min(1,sets/25),e=Math.min(1,load/90);const score=Math.round(100*(1-(1-.6*a)*(1-.35*b)*(1-.5*c)*(1-.55*e)));
 return{score,label:score>=75?'All out':score>=50?'High':score>=25?'Moderate':'Light',kcal:k,steps:st,sets,acts:A,act:A[0]||null}}
// how much to take on today, given recovery
const strainTarget=band=>({g:[50,80],y:[30,55],r:[0,30]}[band]);

// ===== v6: habit stack =====
const hit=(h,v)=>v!==null&&v>=(h.auto==='meal'?.5:1);
// value of a habit on a day: 1 done, 0 missed, .5 half (one prepped meal), null = no data / not applicable
function hv(h,d){switch(h.auto){
 case'weigh':return memo('wd',()=>new Set(weightSeries().map(p=>p.date))).has(d)?1:(h.since&&d<h.since?null:0);
 case'sleep':{const x=sleepRec(d).hours;return x===null?null:(x>=S.goals.sleep-.25?1:0)} // within 15 min counts
 case'lift':return memo('ld',()=>new Set(S.sessions.map(s=>ymd(s.date)))).has(d)?1:null; // rest days never count as a miss
 case'meal':{const m=S.meals[d];return m?Math.min(1,(m.prep||0)/2):null}
 case'pro':{const f=S.food[d];return f&&f.length?(foodTot(d).p>=S.goals.protein?1:0):null}
 case'steps':{const x=stepsFor(d);return x===null?null:(x>=S.goals.steps?1:0)}
 case'bed':{const b=sleepRec(addDays(d,1)).bed;const late=b?bedLate(b):null;return late===null?null:(late<=15?1:0)} // that night's bedtime, known the next morning
 case'screen':{const x=S.screen[d];return x?(x.min<=S.goals.screen?1:0):null}
 default:return h.since&&d<h.since?null:((S.hlog[d]||{})[h.id]?1:0)}}
function hDetail(h,d){const g=S.goals;switch(h.auto){
 case'weigh':{const w=weightSeries().find(p=>p.date===d);return w?r1(w.lb)+' lb':'Step on the scale'}
 case'sleep':{const x=sleepRec(d).hours;return x===null?'Waiting for Health sync':hm(x)+' of '+g.sleep+' h'}
 case'lift':{const s=S.sessions.find(q=>ymd(TrainingCoach.liftTime(q))===d&&TrainingCoach.logged(q));const nd=nextDay();return s?s.dayName+' done':S.active?'In progress':'Up next: '+(nd?nd.name:'—')}
 case'meal':return(mealDay(d).prep||0)+' of 2 prepped meals';
 case'pro':return Math.round(foodTot(d).p)+' / '+g.protein+' g';
 case'steps':{const x=stepsFor(d);return x===null?'Waiting for Health sync':fmtN(x)+' / '+fmtN(g.steps)}
 case'bed':return'Lights out by '+fmtBed(g.bed)+' · confirmed tomorrow';
 case'screen':{const x=S.screen[d];return x?hm(x.min/60)+' of '+hm(g.screen/60)+' limit':'Log today’s total tomorrow morning'}
 default:return(S.hlog[d]||{})[h.id]?'Done':'Tap to check off'}}
// Streaks follow "never miss twice": one missed day is forgiven (it just doesn't count), two in a row ends the run.
function runLen(val){const t=ymd();let n=0,gap=0,missed=false;for(let i=0;i<400&&gap<7;i++){const v=val(addDays(t,-i));if(v===null){gap++;continue}gap=0;if(v){n++;missed=false}else if(i===0)continue;else if(missed)break;else missed=true}return n}
function hStreak(h){if(h.auto==='lift')return streak();return memo('st'+h.id,()=>runLen(d=>{const v=hv(h,d);return v===null?null:hit(h,v)}))}
// days done so far, out of the ~66 it takes on average for a habit to become automatic
function hReps(h){return memo('rp'+h.id,()=>{const t=ymd();let n=0;for(let i=0;i<180;i++){const v=hv(h,addDays(t,-i));if(v!==null&&hit(h,v))n++}return n})}
function dayStack(d){return memo('ds'+d,()=>{const o={hit:0,miss:0,n:0,by:{am:0,day:0,pm:0}};for(const h of S.habits){const v=hv(h,d);if(v===null)continue;o.n++;if(hit(h,v)){o.hit++;o.by[h.stack]++}else o.miss++}return o})}
// consecutive strong days (80%+ of tracked habits done), with the same one-miss forgiveness
function stackStreak(){return memo('sstk',()=>runLen(d=>{const s=dayStack(d);return s.n?s.hit/s.n>=.8:null}))}
function weekRate(off){const ws=addDays(ymd(weekStart()),-7*off),t=ymd();let a=0,b=0;const per={};for(let i=0;i<7;i++){const d=addDays(ws,i);if(d>t)break;for(const h of S.habits){const v=hv(h,d);if(v===null||(d===t&&!hit(h,v)))continue;const p=per[h.id]||(per[h.id]={h,a:0,b:0});p.b++;b++;if(hit(h,v)){p.a++;a++}}}return{a,b,p:b?Math.round(a/b*100):null,per:Object.values(per)}}
function stackDone(k){const t=ymd(),hs=S.habits.filter(x=>x.stack===k&&hv(x,t)!==null);if(hs.length&&hs.every(x=>hit(x,hv(x,t)))){toast((STACKS.find(q=>q[0]===k)||[])[1]+' stack complete');if(navigator.vibrate)navigator.vibrate([20,60,20,60,40])}}
function toggleHabit(h,d){const o=S.hlog[d]||(S.hlog[d]={});if(o[h.id])delete o[h.id];else o[h.id]=1;if(!Object.keys(o).length)delete S.hlog[d];if(!h.since||d<h.since)h.since=d;save();if(navigator.vibrate)navigator.vibrate(10)}
// next-morning recovery on days a habit was done vs missed (needs 5+ of each)
function impact(){return memo('impact',()=>{const t=ymd(),out=[];for(const h of S.habits){if(h.auto==='sleep')continue;const a=[],b=[];for(let i=1;i<=90;i++){const d=addDays(t,-i);const v=hv(h,d);if(v===null)continue;const r=recovery(addDays(d,1));if(!r)continue;(hit(h,v)?a:b).push(r.score)}if(a.length>=7&&b.length>=7&&Math.abs(avg(a)-avg(b))>=4)out.push({h,d:avg(a)-avg(b),a:a.length,b:b.length})}return out.sort((x,y)=>Math.abs(y.d)-Math.abs(x.d))})}
let hRange=14;
function habits(keep){const t=ymd();$('#title').textContent='Habits';$('#sub').textContent='Daily stack';$('#topRight').innerHTML='<button class="mini" id="hEdit">Edit</button>';
 const ds=dayStack(t),ss=stackStreak();const days=[...Array(hRange)].map((_,i)=>addDays(t,i-hRange+1));
 let a=0,b=0;for(let i=0;i<30;i++){const s=dayStack(addDays(t,-i));a+=s.hit;b+=s.n}
 let h=habitSeg('habits')+`<div class="card hsum"><div class="hring">${dialSvg(ds.n?ds.hit/ds.n*100:0,'var(--ac)',8)}<div class="dv"><b>${ds.hit}</b><i>/${ds.n}</i></div></div>
 <div class="hs3"><div><div class="row"><div class="k">Stack streak</div><button class="info" data-ex="streak">i</button></div><div class="stat">${ss}<span class="mu sm"> day${ss===1?'':'s'}</span></div></div><div><div class="k">30-day rate</div><div class="stat">${b?Math.round(a/b*100):'—'}<span class="mu sm">${b?' %':''}</span></div></div></div></div>`;
 for(const[k,l]of STACKS){const hs=S.habits.filter(x=>x.stack===k);if(!hs.length)continue;const dn=hs.filter(x=>hit(x,hv(x,t))).length;
  h+=`<div class="shead"><span class="k" style="color:${STX[k]}">${l}</span><span class="mu sm">${dn} / ${hs.length}</span></div><div class="card stackc" style="--c:${STC[k]}"><div class="hrow cue ${dn?'on':''}"><span class="node"></span><span class="hn"><small>After ${esc(S.cues[k])}</small></span></div>${hs.map(x=>{const v=hv(x,t),on=hit(x,v)&&v>=1,s=hStreak(x);
   return`<button class="hrow ${on?'on':''} ${v>0&&v<1?'half':''}" data-h="${x.id}"><span class="node">${on?'✓':''}</span><span class="hn"><b>${esc(x.name)}</b><small>${esc(hDetail(x,t))}</small></span><span class="hstk">${s||0}<small>${x.auto==='lift'?'wk':'d'}</small>${x.auto==='lift'?'':`<em>${Math.min(66,hReps(x))}/66</em>`}</span></button>`}).join('')}</div>`}
 const w0=weekRate(0),w1=weekRate(1),ranked=w0.per.filter(x=>x.b>=2).sort((x,y)=>y.a/y.b-x.a/x.b),top=ranked[0],low=ranked[ranked.length-1];
 h+=`<h2>This week</h2><div class="card"><div class="row sp"><div><div class="stat">${w0.p===null?'—':w0.p+'<span class="mu sm"> %</span>'}</div><div class="mu sm">of tracked habits done</div></div>${w0.p!==null&&w1.p!==null?`<span class="dlt ${w0.p>=w1.p?'up':'dn'}" style="font-size:13px">${w0.p>=w1.p?'▲':'▼'} ${Math.abs(w0.p-w1.p)} pts vs last week (${w1.p}%)</span>`:''}</div>
 ${top?`<div class="kv" style="margin-top:8px"><span>Strongest</span><span>${esc(top.h.name)} · ${top.a}/${top.b}</span></div>`:''}${low&&low!==top&&low.a<low.b?`<div class="kv"><span>Focus next</span><span>${esc(low.h.name)} · ${low.a}/${low.b}</span></div>`:''}</div>`;
 h+=`<h2>Stacked view</h2><div class="card"><div class="row sp"><div class="mu sm">Each column is a day, built up from morning to evening.</div><div class="seg tiny">${[[14,'2W'],[28,'4W'],[84,'12W']].map(([n,l])=>`<button data-hr="${n}" class="${hRange===n?'on':''}">${l}</button>`).join('')}</div></div>
 <div class="hgrid" id="hgrid"><div class="hg" style="--n:${hRange}"><span class="gl k">Done / day</span>${days.map(d=>{const s=dayStack(d),tot=Math.max(1,S.habits.length);return`<span class="gb">${['am','day','pm'].map(k=>s.by[k]?`<i style="height:${s.by[k]/tot*100}%;background:${STC[k]}"></i>`:'').join('')}</span>`}).join('')}
 <span class="gl"></span>${days.map(d=>{const dt=new Date(ymdToT(d));const lb=hRange===14?dt.toLocaleDateString(undefined,{weekday:'narrow'}):(hRange===28||dt.getDay()===1?dt.getDate():'');return`<span class="gd ${d===t?'now':''}">${lb}</span>`}).join('')}`;
 for(const[k,l]of STACKS){const hs=S.habits.filter(x=>x.stack===k);if(!hs.length)continue;h+=`<span class="gl grp" style="color:${STX[k]}">${l}</span><span class="gsp"></span>`;
  for(const x of hs)h+=`<span class="gl">${esc(x.name)}</span>`+days.map(d=>{const v=hv(x,d);return`<i class="gcell ${v===null?'vn':v>=1?'v1':v>0?'vh':'v0'}${d===t?' now':''}${x.auto?'':' tap'}" style="--c:${STC[k]}" data-h="${x.id}" data-d="${d}"></i>`}).join('')}
 h+=`</div></div><div class="mu sm" style="margin-top:10px">Solid = done · faint = half · grey = missed · outline = no data. Tap a square to fix a past day for habits you check off yourself.</div></div>`;
 const im=impact();h+=`<h2>What moves your recovery</h2><div class="card">${im.length?im.slice(0,6).map(x=>`<div class="imp"><b style="color:${x.d>=0?'var(--good)':'var(--bad)'}">${x.d>=0?'+':''}${Math.round(x.d)}%</b><div><div>${esc(x.h.name)}</div><div class="mu sm">recovery next morning · ${x.a} days done vs ${x.b} missed</div></div></div>`).join('')+'<div class="mu sm" style="margin-top:8px">A pattern in your own last 90 days, not proof of cause.</div>':'<div class="mu sm">Shows up once a habit has a week of done days and a week of missed days, and the gap in next-morning recovery is at least 4 points. Sleep itself is left out because it is already part of the recovery score.</div>'}</div>`;
 const V=$('#view');const y=window.scrollY,gx=keep&&$('#hgrid')?$('#hgrid').scrollLeft:null;V.innerHTML=h;const G=$('#hgrid');G.scrollLeft=gx===null?G.scrollWidth:gx;if(keep)window.scrollTo(0,y);
 $('#hEdit').onclick=habitSheet;
 V.onclick=ev=>{const r=ev.target.closest('[data-hr]');if(r){hRange=+r.dataset.hr;habits();return window.scrollTo(0,y)}
  const c=ev.target.closest('.gcell');if(c){const x=S.habits.find(q=>q.id===c.dataset.h);if(x&&!x.auto){toggleHabit(x,c.dataset.d);habits(1)}return}
  const row=ev.target.closest('.hrow');if(!row)return;const x=S.habits.find(q=>q.id===row.dataset.h);if(!x)return;
  if(!x.auto){toggleHabit(x,t);stackDone(x.stack);return habits(1)}
  if(x.auto==='meal'){const m=Object.assign({out:[]},mealDay(t));m.prep=((m.prep||0)+1)%3;setMeal(t,m);stackDone(x.stack);return habits(1)}
  if(x.auto==='screen')return screenSheet(()=>habits(1));go({weigh:'body',lift:'home',pro:'today',steps:'today',sleep:'sleep',bed:'sleep'}[x.auto])}}
function habitSheet(){openSheet(`<h3>Edit habits</h3><div class="mu sm" style="margin-top:4px">List order is the order you do them. Auto habits tick themselves from your data.</div><div class="k" style="margin-top:12px">Each stack starts after…</div><div class="f" style="grid-template-columns:1fr">${STACKS.map(([k,l])=>`<label>${l}: after<input data-cue="${k}" value="${esc(S.cues[k])}"></label>`).join('')}</div><div class="k" style="margin-top:14px">Habits</div><div id="hl" style="margin-top:2px"></div>
 <div class="k" style="margin-top:16px">Add a habit</div><div class="f" style="grid-template-columns:1fr 1fr"><label style="grid-column:1/-1">Name<input id="hnN" placeholder="e.g. Read 10 pages"></label><label>Stack<select id="hnS">${STACKS.map(([k,l])=>`<option value="${k}">${l}</option>`).join('')}</select></label><label>Tracked by<select id="hnT"></select></label></div>
 <button id="hnAdd" style="width:100%;margin-top:8px">Add habit</button><button class="big" id="hDone" style="margin-top:14px">Done</button>`);
 const sh=$('#sheet');const done=()=>{closeSheet();habits(1)};$('#sbg').onclick=done;$('#hDone').onclick=done;
 const draw=()=>{$('#hl').innerHTML=S.habits.map((x,i)=>`<div class="edrow" data-i="${i}"><input data-k="name" value="${esc(x.name)}"><button data-m="-1">↑</button><button data-m="1">↓</button><button class="danger" data-x="1">✕</button>
  <div class="row" style="grid-column:1/-1"><select data-k="stack" style="min-height:36px">${STACKS.map(([k,l])=>`<option value="${k}" ${k===x.stack?'selected':''}>${l}</option>`).join('')}</select><span class="mu sm">${x.auto?'Auto · '+AUTO[x.auto]:'You check it off'}</span></div></div>`).join('');
  const used=new Set(S.habits.map(x=>x.auto));$('#hnT').innerHTML='<option value="">Me (tap to check)</option>'+Object.entries(AUTO).filter(([k])=>!used.has(k)).map(([k,l])=>`<option value="${k}">Auto · ${l}</option>`).join('')};
 draw();
 sh.onchange=ev=>{if(ev.target.dataset.cue){S.cues[ev.target.dataset.cue]=ev.target.value.trim()||'my usual cue';return save()}const k=ev.target.dataset.k;if(!k)return;const x=S.habits[ev.target.closest('.edrow').dataset.i];x[k]=k==='name'?(ev.target.value.trim()||'Habit'):ev.target.value;save()};
 sh.onclick=ev=>{const b=ev.target.closest('button');if(!b)return;
  if(b.id==='hnAdd'){const n=$('#hnN').value.trim(),a=$('#hnT').value;if(!n&&!a)return;S.habits.push({id:'h_'+uid(),name:n||AUTO[a].replace(/^./,c=>c.toUpperCase()),stack:$('#hnS').value,since:ymd(),...(a?{auto:a}:{})});save();$('#hnN').value='';return draw()}
  const r=b.closest('.edrow');if(!r)return;const i=+r.dataset.i;
  if(b.dataset.x){if(confirm('Remove "'+S.habits[i].name+'"? Its history is kept if you add it back.')){S.habits.splice(i,1);save();draw()}return}
  if(b.dataset.m){const j=i+ +b.dataset.m;if(j<0||j>=S.habits.length)return;[S.habits[i],S.habits[j]]=[S.habits[j],S.habits[i]];save();draw();$(`#hl [data-i="${j}"] [data-m="${b.dataset.m}"]`).focus()}}}
function habitsCSV(){const t=ymd();const rows=[['date',...S.habits.map(h=>h.name),'done','tracked','prepped_meals','eat_out_count','eat_out_spend','recovery','sleep_pct','strain']];
 for(let i=365;i>=0;i--){const d=addDays(t,-i),s=dayStack(d),m=mealDay(d);if(!s.n&&!S.meals[d])continue;const r=recovery(d),sp=sleepPerf(d),sn=strain(d);
  rows.push([d,...S.habits.map(h=>hv(h,d)??''),s.hit,s.n,m.prep||0,(m.out||[]).length,(m.out||[]).reduce((a,x)=>a+(+x.amt||0),0),r?r.score:'',sp??'',sn?sn.score:''])}
 return rows.map(r=>r.map(v=>/[",\n]/.test(String(v))?'"'+String(v).replace(/"/g,'""')+'"':v).join(',')).join('\n')}

// ===== v6: vitals — every metric the Health file contains =====
// key, label, unit, decimals?, better-direction (1 up, -1 down, 0 neutral), group
const METRICS=[['hrv','HRV','ms',0,1,'Recovery'],['restingHR','Resting HR','bpm',0,-1,'Recovery'],['respiratoryRate','Respiratory rate','br/min',1,0,'Recovery'],['spo2','Blood oxygen','%',1,1,'Recovery'],['wristTempDeltaF','Wrist temp','°F',1,0,'Recovery'],['walkingHR','Walking HR','bpm',0,-1,'Recovery'],['vo2max','VO₂ max','',1,1,'Recovery'],
 ['sleepHours','Sleep','h',1,1,'Sleep'],['sleepScore','Sleep score','',0,1,'Sleep'],['sleepDeepMin','Deep sleep','min',0,1,'Sleep'],['sleepRemMin','REM sleep','min',0,1,'Sleep'],['sleepLightMin','Light sleep','min',0,0,'Sleep'],['sleepAwakeMin','Awake','min',0,-1,'Sleep'],
 ['steps','Steps','',0,1,'Activity'],['activeKcal','Active energy','kcal',0,1,'Activity'],['basalKcal','Resting energy','kcal',0,0,'Activity'],['exerciseMin','Exercise','min',0,1,'Activity'],['standHours','Stand hours','h',0,1,'Activity'],['distanceMi','Distance','mi',1,1,'Activity'],['flights','Flights climbed','',0,1,'Activity'],['mindfulMin','Mindful','min',0,1,'Activity'],['daylightMin','Daylight','min',0,1,'Activity'],
 ['dietaryKcal','Calories eaten','kcal',0,0,'Fuel'],['dietaryProteinG','Protein eaten','g',0,1,'Fuel'],['waterOz','Water','oz',0,1,'Fuel'],
 ['weightLb','Weight','lb',1,0,'Body'],['bodyFatPct','Body fat','%',1,0,'Body'],['leanMassLb','Lean mass','lb',1,1,'Body'],['muscleMassLb','Muscle','lb',1,1,'Body'],['bmi','BMI','',1,0,'Body'],['bodyWaterPct','Body water','%',1,0,'Body'],['visceralFat','Visceral fat','',0,-1,'Body'],['bmr','BMR','kcal',0,0,'Body']];
// Vendor metrics are optional. Keep each measurement method on its own trend.
const ZEPP_METRICS=[
 ['zeppSleepHrvMs','Sleep HRV','ms',1],['zeppHrvRmssdMs','Daily RMSSD','ms',1],
 ['zeppHrvSdnnMs','Daily SDNN','ms',1],['zeppReadiness','Zepp readiness','/100'],
 ['zeppSleepRHR','Sleep resting HR','bpm'],['zeppHrvBaselineMs','Zepp HRV baseline','ms',1],
 ['zeppStressAvg','Average stress','/100'],['zeppStressMin','Lowest stress','/100'],
 ['zeppStressMax','Peak stress','/100'],['zeppStressHighPct','High stress','%',1],
 ['zeppStressRelaxedPct','Relaxed','%',1],['zeppStressNormalPct','Normal stress','%',1],
 ['zeppStressMediumPct','Medium stress','%',1],
 ['zeppBioCharge','BioCharge','/100'],['zeppBioChargeMin','Low BioCharge','/100'],
 ['zeppBioChargeMax','Peak BioCharge','/100'],['zeppWeeklyLoad','Weekly load','pts'],
 ['zeppBioChargeMental','Mental charge','/100'],['zeppBioChargePhysical','Physical charge','/100'],
 ['zeppLowZoneMin','Low zone','min'],['zeppMediumZoneMin','Medium zone','min'],
 ['zeppHighZoneMin','High zone','min'],
 ['zeppDailyLoad','Daily load','pts'],['zeppAcuteLoad','Acute load','pts',1],
 ['zeppChronicLoad','Chronic load','pts',1],['zeppLoadBalance','Load balance','pts',1],
 ['zeppLoadOptimalMin','Load range low','pts'],['zeppLoadOptimalMax','Load range high','pts'],
 ['zeppTrimp','Training impulse','TRIMP',1],['zeppDailyPai','Daily PAI','pts'],
 ['zeppTotalPai','Total PAI','pts'],['zeppSpo2Pct','Blood oxygen','%',1],
 ['zeppAvgHR','Average HR','bpm'],['zeppMinHR','Minimum HR','bpm'],['zeppMaxHR','Peak HR','bpm'],
 ['zeppKcal','Zepp calories','kcal'],['zeppRespiratoryRate','Respiratory rate','br/min',1],
 ['zeppVo2Max','VO₂ max','mL/kg/min',1],['zeppActiveMin','Active time','min']
].map(([key,label,unit,dp=0])=>[key,label,unit,dp,0,'Zepp']);
const GCOL={Recovery:'var(--good)',Sleep:'var(--sleep)',Activity:'var(--strain)',Fuel:'var(--orange)',Body:'var(--ac)',Zepp:'var(--ac)',Other:'var(--mu)'};
function spark(pts,k,lo,n,col){if(pts.length<2)return'<div class="spk mu sm">1 reading</div>';const vs=pts.map(p=>p[k]);let a=Math.min(...vs),b=Math.max(...vs);if(a===b){a-=1;b+=1}const t0=ymdToT(lo);
 return`<svg class="spk" viewBox="0 0 100 28" preserveAspectRatio="none"><polyline points="${pts.map(p=>r1(Math.round((ymdToT(p.date)-t0)/dayMs)/(n-1)*100)+','+r1(26-(p[k]-a)/(b-a)*24)).join(' ')}" fill="none" stroke="${col}" stroke-width="1.7" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/></svg>`}
// ----- Vitals: one range control drives every chart, average and comparison -----
const VRANGES=[[7,'7D'],[30,'1M'],[90,'3M'],[180,'6M'],[365,'1Y']];
let vRange=30;
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
function vAvg(key,lo,hi){return mean(H.days.filter(x=>x.date>=lo&&x.date<=hi&&metricValue(x,key)!==null).map(x=>x[key]))}
function vCmp(cur,prev,dir,kind){if(cur===null||prev===null||!prev)return'<span class="dlt">no earlier data</span>';const d=cur-prev;
 const txt=kind==='pts'?`${Math.abs(Math.round(d))} pts`:kind==='min'?`${Math.abs(Math.round(d*60))} min`:`${Math.abs(Math.round(d/prev*100))}%`;
 const tiny=kind==='pts'?Math.abs(d)<1:kind==='min'?Math.abs(d*60)<3:Math.abs(d/prev)<.01;if(tiny)return'<span class="dlt">same as before</span>';
 const good=dir===0?null:(d>0)===(dir>0);return`<span class="dlt ${good===null?'':good?'up':'dn'}">${d>0?'▲':'▼'} ${txt}</span>`}
// long ranges are drawn as weekly averages so the chart stays readable
function vSeries(get,lo,n){const days=[...Array(n)].map((_,i)=>addDays(lo,i));if(n<=90)return days.map(d=>({d,v:get(d)}));
 const out=[];for(let i=0;i<n;i+=7){const vs=days.slice(i,i+7).map(get).filter(v=>v!==null);out.push({d:days[i],v:mean(vs)})}return out}
function vitals(){const t=ymd(),n=vRange,lo=addDays(t,-n+1),plo=addDays(lo,-n),phi=addDays(lo,-1);
 $('#title').textContent='Health';$('#sub').textContent='Trends';$('#topRight').innerHTML=healthChip();
 const first=H.days.length?H.days[0].date:null,short=first&&first>lo;
 const recIn=(a,b)=>{const out=[];for(let d=a;d<=b;d=addDays(d,1)){const r=recovery(d);if(r)out.push(r)}return out};
 const rs=recIn(lo,t),prs=recIn(plo,phi),rAvg=mean(rs.map(r=>r.score)),pAvg=mean(prs.map(r=>r.score)),cnt=k=>rs.filter(r=>r.band===k).length;
 const sl=[];for(let d=lo;d<=t;d=addDays(d,1)){const x=sleepRec(d).hours;if(x!==null)sl.push(x)}
 const lbl=VRANGES.find(r=>r[0]===n)[1],rng=n===7?'7 days':n===30?'month':n===90?'3 months':n===180?'6 months':'year';
 // headline numbers for the range vs the period before it
 const source=latestHrv(lo);
 const head=[['Recovery',rAvg===null?null:Math.round(rAvg),'%',vCmp(rAvg,pAvg,1,'pts')],
  ['Sleep',vAvg('sleepHours',lo,t),'h',vCmp(vAvg('sleepHours',lo,t),vAvg('sleepHours',plo,phi),1,'min'),v=>hm(v)],
  [source.label,vAvg(source.key,lo,t),'ms',vCmp(vAvg(source.key,lo,t),vAvg(source.key,plo,phi),1)],
  ['Resting HR',vAvg('restingHR',lo,t),'bpm',vCmp(vAvg('restingHR',lo,t),vAvg('restingHR',plo,phi),-1)],
  ['Steps',vAvg('steps',lo,t),'',vCmp(vAvg('steps',lo,t),vAvg('steps',plo,phi),1)],
  ['Active',vAvg('activeKcal',lo,t),'kcal',vCmp(vAvg('activeKcal',lo,t),vAvg('activeKcal',plo,phi),1)]];
 const HK={Sleep:'sleepHours',[source.label]:source.key,'Resting HR':'restingHR',Steps:'steps',Active:'activeKcal'};
 const fmtH=([l,v,u,c,f])=>`<div ${HK[l]?`data-vk="${HK[l]}" class="vk"`:''}><div class="k">${l}</div><div class="stat">${v===null?'—':f?f(v):(u==='%'?v:fmtN(v))}${v===null||f?'':`<small>${u}</small>`}</div>${v===null?'':c}</div>`;
 const clo=short?first:lo,cn=Math.round((ymdToT(t)-ymdToT(clo))/864e5)+1,bars=vSeries(d=>{const r=recovery(d);return r?r.score:null},clo,cn),band=v=>v>=67?'var(--good)':v>=34?'var(--warn)':'var(--bad)';
 let h=healthSeg('vitals')+`<div class="seg vrange">${VRANGES.map(([v,l])=>`<button data-vr="${v}" class="${v===n?'on':''}">${l}</button>`).join('')}</div>
 <div class="card"><div class="row sp"><div class="k">Last ${rng} · average</div><span class="mu sm">vs the ${rng} before</span></div>
 <div class="vit vsum">${head.map(fmtH).join('')}</div>
 ${short?`<div class="mu sm" style="margin-top:8px">Your Health history starts ${new Date(ymdToT(first)).toLocaleDateString(undefined,{month:'short',day:'numeric'})}, so this covers less than a full ${rng}.</div>`:''}</div>
 <div class="card"><div class="row sp"><div class="k">Recovery</div><span class="mu sm">${cn>90?'weekly averages':'daily'}</span></div>
 ${rs.length?`${VC.recBars(clo,cn,bars)}
 <div class="row sp mu sm"><span>avg <b style="color:var(--tx)">${Math.round(rAvg)}%</b></span><span><span style="color:var(--good)">●</span> ${cnt('g')} <span style="color:var(--warn)">●</span> ${cnt('y')} <span style="color:var(--bad)">●</span> ${cnt('r')} days</span></div>
 <div class="brk"><div><div class="k">Nights at need</div><div class="stat" style="font-size:20px">${sl.length?sl.filter(x=>x>=S.goals.sleep-.25).length+'<span class="mu sm"> / '+sl.length+'</span>':'—'}</div></div><div><div class="k">Best day</div><div class="stat" style="font-size:20px">${Math.max(...rs.map(r=>r.score))}%</div></div><div><div class="k">Lowest day</div><div class="stat" style="font-size:20px">${Math.min(...rs.map(r=>r.score))}%</div></div></div>
 <div class="mu sm" style="margin-top:10px">How recovery is scored <button class="info" data-ex="rec">i</button></div>`:'<div class="mu sm" style="margin-top:8px">No recovery scores in this range yet.</div>'}</div>`;
 h+=screenHTML();
 const keys=new Set();for(const x of H.days)for(const k in x)if(healthMetricKey(k)&&metricValue(x,k)!==null)keys.add(k);
 const metrics=METRICS.concat(ZEPP_METRICS),known=new Set(metrics.map(m=>m[0]));
 const list=metrics.filter(m=>keys.has(m[0])).concat([...keys].filter(k=>!known.has(k)).map(k=>[k,k.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase()),'',1,0,'Other']));
 const missing=METRICS.filter(m=>!keys.has(m[0])&&m[5]!=='Body').map(m=>m[1]);
 const tile=([k,l,u,dp,dir,grp])=>{const f=v=>dp?r1(v):fmtN(v),cur=vAvg(k,lo,t),prev=vAvg(k,plo,phi),all=H.days.filter(x=>metricValue(x,k)!==null),last=all[all.length-1];
  const pts=vSeries(d=>{const x=H.days.find(q=>q.date===d);return x&&metricValue(x,k)!==null?x[k]:null},clo,cn).filter(p=>p.v!==null).map(p=>({date:p.d,[k]:p.v}));
  return`<button class="card vt" data-vk="${k}"><div class="row sp"><div class="k">${l}</div>${cur===null||prev===null?'':vCmp(cur,prev,dir,k==='sleepHours'?'min':'pct')}</div><div class="stat">${cur===null?'—':f(cur)}<span class="mu sm"> ${cur===null?'':u}</span></div>${VC.tile(k,GCOL[grp],clo,cn)}<div class="row sp mu sm vt-foot"><span>${cur===null?'no data in range':lbl+' avg'}</span><span>latest ${f(last[k])}</span></div></button>`};
 let grp='';for(const m of list){if(m[5]!==grp){if(grp)h+='</div>';grp=m[5];h+=`<h2>${grp}</h2><div class="grid2">`}h+=tile(m)}if(grp)h+='</div>';
 if(!list.length)h+='<div class="card mu sm">No Health data yet. See HEALTH_SYNC.md for how the file is produced.</div>';
 else if(missing.length)h+=`<h2>Not in your export yet</h2><div class="card mu sm">${missing.join(' · ')}<div style="margin-top:8px">Add any of these to the Health export and a tile appears here automatically. Field names are in HEALTH_SYNC.md.</div></div>`;
 const V=$('#view');V.innerHTML=h;$('#scrAdd').onclick=()=>screenSheet(vitals);VC.bind(V,list,bars,cn);
 V.onclick=ev=>{const b=ev.target.closest('[data-vr]');if(b){vRange=+b.dataset.vr;const y=scrollY;vitals();scrollTo(0,y);return}
  const rb=ev.target.closest('[data-rb]');if(rb){VC.recTip(bars,cn,+rb.dataset.rb);return}
  const vk=ev.target.closest('[data-vk]');if(vk){const m=list.find(x=>x[0]===vk.dataset.vk)||METRICS.find(x=>x[0]===vk.dataset.vk);if(m)VC.detail(m,n)}}}

document.addEventListener('click',ev=>{const b=ev.target.closest('[data-ex]');if(b){ev.stopPropagation();explain(b.dataset.ex)}},true);
window.LIFT={habitDay,habitStats,savings,mealsCSV,habitsCSV,get S(){return S},get H(){return H},target,nextDay,stalled,e1rm,toCSV,readiness,recovery,sleepPerf,strain,hv,dayStack,stackStreak,hStreak,runLen,weekRate,impact,weightSeries,sleepRec,sleepDebt,consistency,leanFatSeries,compLatest,weeklyRate,loadHealth};

