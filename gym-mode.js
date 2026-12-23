'use strict';
// Gym mode: one exercise at a time, big controls, auto-advance, rest timer with sound,
// screen kept awake, live PR callouts. The list view stays available as a fallback.
const Gym=(()=>{
 let ei=null,si=null,shown=null,barAt=0,just=null,wake=null,ac=null,beeped=-1,clockInt=null;
 const W=()=>S.active;
 const doneSets=x=>x.entries.reduce((n,e)=>n+e.sets.filter(s=>s.done).length,0);
 const allSets=x=>x.entries.reduce((n,e)=>n+e.sets.length,0);
 const nextOpen=(x,from=0)=>{for(let k=0;k<x.entries.length;k++){const i=(from+k)%x.entries.length;if(x.entries[i].sets.some(s=>!s.done))return i}return -1};
 const curSet=e=>{const i=e.sets.findIndex(s=>!s.done);return i<0?e.sets.length-1:i};
 const mmss=ms=>{const t=Math.max(0,Math.floor(ms/1000)),h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=t%60;return(h?h+':'+String(m).padStart(2,'0'):m)+':'+String(s).padStart(2,'0')};
 // ---- sound (Web Audio; respects the phone's silent switch) ----
 function audio(){try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume()}catch(e){ac=null}return ac}
 function beep(freq=880,dur=.12,vol=.25,at=0){const a=ac;if(!a||S.settings.gymSound===false)return;const o=a.createOscillator(),g=a.createGain();o.type='sine';o.frequency.value=freq;const t=a.currentTime+at;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+dur+.02)}
 function onTick(left){if(left===beeped)return;if(left<=3&&left>=1){beeped=left;beep(660,.09,.18)}else if(left<=0&&beeped!==0){beeped=0;beep(990,.18,.3);beep(1320,.28,.3,.2)}}
 // ---- keep the screen on during a workout ----
 let pending=false;
 async function lock(){if(!('wakeLock'in navigator)||S.settings.gymAwake===false||wake||pending||document.visibilityState!=='visible')return;pending=true;try{wake=await navigator.wakeLock.request('screen');wake.addEventListener('release',()=>{wake=null});if(view!=='workout'||!S.active)unlock()}catch(e){wake=null}pending=false}
 function unlock(){document.body.classList.remove('gym');document.body.appendChild($('#timer'));if(wake){wake.release().catch(()=>{});wake=null}}
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&view==='workout'&&S.active)lock()});
 // ---- live PR check for one set ----
 function prFor(x,e,s){const prev=bestE1(e,x.id);if(!(prev>0))return null;const cur=e1rm(+s.w,+s.r);const earlier=Math.max(0,...e.sets.filter(q=>q.done&&q!==s).map(q=>e1rm(+q.w,+q.r)));return cur>prev&&cur>earlier?{cur:r1(cur),prev:r1(prev)}:null}
 // Give immediate feedback on a logged set before asking for another.
 function setCue(e,t){
  const previous=e.sets[si-1];
  if(t.status==='equipment-review'||t.status==='caution')return t.note;
  if(previous?.done&&String(previous.rir)==='0')return 'No reps left last set. Rest longer and lower the load or stop if form slips.';
  if(previous?.done&&String(previous.rir)==='1')return 'One rep left last set. Keep a little more in reserve this time.';
  if(!t.last)return 'Start light enough to leave about two clean reps. Log the weight you use.';
  if(t.last.sets[si] && t.status==='reps' && t.sets[si].r>t.last.sets[si].r)
    return 'Try one more rep at the same weight if form stays steady.';
  if(t.status==='reps')return 'Match this set. Save the extra rep for a set with more in reserve.';
  return t.note;
 }
 function render(){const x=W();if(!x)return go('home');clearInterval(clockInt);lock();document.body.classList.add('gym');document.body.appendChild($('#timer'));
  if(ei===null||ei>=x.entries.length){const n=nextOpen(x);ei=n<0?Math.max(0,x.entries.length-1):n;si=null}
  $('#title').textContent=shortName(x.dayName);const d=doneSets(x),tot=allSets(x),pct=tot?d/tot*100:0;
  // nothing logged yet: the top button cancels (nothing is saved); after the first set it finishes
  $('#topRight').innerHTML=d?`<button id="fin" style="background:var(--ac2);color:var(--on-ac);font-weight:700">Finish</button>`:`<button id="fin" class="fin-cancel">Cancel</button>`;
  if(!x.entries.length){$('#view').innerHTML=`<div class="gm-top"><span class="gm-clock" id="gmClock">${mmss(Date.now()-x.date)}</span><div id="gmTimerSlot"></div></div><div class="card mu sm">Empty workout. Add whatever you end up doing.</div><button class="big" id="gmAddEx">+ Add exercise</button><button id="gmList" class="gm-link">List view</button><button class="danger" id="discard" style="width:100%;margin-top:16px">Discard workout</button>`;$('#gmTimerSlot').appendChild($('#timer'));return bind()}
  const e=x.entries[ei];if(si===null||si>=e.sets.length)si=curSet(e);const s=e.sets[si];const t=target({...e,sets:Math.max(1,e.sets.length)},x.id);
  const allDone=d===tot,exDone=e.sets.every(q=>q.done),nx=nextOpen(x,ei+1),nxt=nx>=0&&nx!==ei?x.entries[nx]:null;
  const lastFor=t.last?.sets[si];
  const rdy=readiness();
  $('#view').innerHTML=`<div class="gm-top"><div class="gm-bar"><i style="width:${barAt}%"></i></div><div class="row sp"><span class="mu sm">${d} of ${tot} sets</span><span class="gm-clock" id="gmClock">${mmss(Date.now()-x.date)}</span></div>
  <div id="gmTimerSlot"></div><div class="gm-dots">${x.entries.map((q,i)=>`<button data-gx="${i}" class="${i===ei?'on':''} ${q.optionalAccessory?'opt':''} ${q.sets.every(z=>z.done)?'done':q.sets.some(z=>z.done)?'part':''}" aria-label="${esc(q.name)}${q.optionalAccessory?' (optional)':''}"></button>`).join('')}</div></div>
  ${x.recoverySkipped&&!d?`<div class="gm-note">Skipped for recovery today: ${esc(x.recoverySkipped.join(', '))}. Add ${x.recoverySkipped.length>1?'them':'it'} back with + Exercise if you feel good.</div>`:''}
  ${rdy.lvl==='light'&&!d?`<div class="gm-note bad">Go lighter today: keep the weights, stop two reps short.</div>`:''}
  <div class="card gm-card ${shown===null||shown===ei?'':ei>shown?'next':'prev'}"><div class="row sp"><span class="k">Exercise ${ei+1} of ${x.entries.length}</span><span class="row"><button class="mini" data-ghist="1">History</button><button class="mini" data-gplates="1">${GymSetup.label(e)}</button><button class="mini" data-gmenu="1" aria-label="Exercise options">•••</button></span></div>
  <h2 class="gm-name">${esc(e.name)}</h2>${liftTargetHTML(e)}
  ${equipmentControl(e,ei)}
  <div class="gm-last">${lastFor?`Last time, set ${si+1} · <b>${esc(TrainingDay.setText(e,[lastFor]))}</b>`:''}
    <small>${esc(setCue(e,t))}</small></div>
  ${e.recoveryNote?`<div class="gm-recov">↓ ${esc(e.recoveryNote)}</div>`:''}
  ${t.last?.notes?`<div class="gm-lastnote">📝 Last time: ${esc(t.last.notes)}</div>`:''}
  <div data-warm="${ei}">${warmups(e,t,warmKind(x,ei))}</div>
  <div class="gm-sets">${e.sets.map((q,i)=>`<button data-gs="${i}" class="${i===si?'on':''} ${q.done?'done':''} ${q===just?'just':''}"><small>Set ${i+1}</small><b>${q.done?`${q.w||0}×${q.r}`:i===si?'now':(q.w!==''?q.w+'×'+q.r:'—')}</b></button>`).join('')}<button data-gadd="1" class="add" aria-label="Add a set">+</button></div>
  <div class="gm-edit"><div class="gm-step"><button data-gw="-1" aria-label="Less weight">−</button><label><input id="gmW" inputmode="decimal" value="${esc(s.w)}" placeholder="0"><small>lb${(e.basis==='per-hand')?' each':''}</small></label><button data-gw="1" aria-label="More weight">+</button></div>
  <div class="gm-step"><button data-gr="-1" aria-label="One rep fewer">−</button><label><input id="gmR" inputmode="numeric" value="${esc(s.r)}" placeholder="0"><small>reps</small></label><button data-gr="1" aria-label="One rep more">+</button></div>
  <div class="gm-rir"><span class="k">Reps left in the tank</span><div>${[0,1,2,3,4].map(n=>`<button data-grir="${n}" class="${String(s.rir)===String(n)?'on':''}">${n===4?'4+':n}</button>`).join('')}</div></div></div>
  ${allDone?`<button class="big" id="gmFinish">All sets done · Finish workout</button>`:s.done?`<button class="big gm-alt" id="gmLog">Update set ${si+1}</button>`:`<button class="big" id="gmLog">Log set ${si+1}</button>`}
  ${s.done?`<button class="gm-undo" id="gmUndo">Set ${si+1} wasn’t done? Un-log it</button>`:''}
  ${exDone&&nxt&&!allDone?`<button class="gm-next" data-gx="${nx}">Next: ${esc(nxt.name)} ›</button>`:nxt&&!allDone?`<div class="mu sm gm-up">Up next: ${esc(nxt.name)}</div>`:''}
  <div class="row gm-links">${exDone?'':'<button id="gmBusy">Busy? Swap</button>'}<button data-ai-insights="1" data-lift="${ei}">Ask AI coach</button><a class="gm-form" href="https://www.youtube.com/results?search_query=${encodeURIComponent(e.name+' proper form')}" target="_blank" rel="noopener">▶ Watch form</a></div>
  <details class="gm-more"><summary>How to approach this lift</summary>${liftGuideHTML(e)}</details>
  <textarea class="note" id="gmNote" placeholder="Notes (seat height, grip, how it felt…)">${esc(e.notes||'')}</textarea></div>
  <div class="row" style="margin-top:4px"><button id="gmPrev" style="flex:1" ${ei===0?'disabled':''}>‹ Prev</button><button id="gmAddEx" style="flex:1">+ Exercise</button><button id="gmNext" style="flex:1" ${ei>=x.entries.length-1?'disabled':''}>Next ›</button></div>
  <button id="gmList" class="gm-link">List view</button><button class="danger" id="discard" style="width:100%;margin-top:6px">Discard workout</button>`;
  $('#gmTimerSlot').appendChild($('#timer'));nameNext();
  // redraws start from the last drawn state, so the bar grows and only a change of lift slides
  shown=ei;just=null;if(barAt!==pct){barAt=pct;requestAnimationFrame(()=>{const b=$('.gm-bar i');if(b)b.style.width=pct+'%'})}
  bind()}
 function bind(){const x=W();const V=$('#view');V.oninput=V.onchange=null;
  clockInt=setInterval(()=>{const c=$('#gmClock');if(!c||view!=='workout'||!S.active)return clearInterval(clockInt);c.textContent=mmss(Date.now()-S.active.date)},1000);
  $('#fin').onclick=finishWorkout;$('#discard').onclick=()=>{if(confirm('Discard this workout?')){unlock();Gym.reset();S.active=null;stopTimer();save();go('today')}};
  $('#gmList').onclick=()=>{S.settings.gymMode=false;document.body.classList.remove('gym');document.body.appendChild($('#timer'));save();workout()};
  $('#gmAddEx').onclick=()=>exPicker('Add exercise',q=>{x.entries.push(mkEntry(q,x));ei=x.entries.length-1;si=null;save();render()});
  if(!x.entries.length)return;const e=x.entries[ei];
  const sync=ev=>{const s=e.sets[si];if(ev.target.id==='gmW'){if(!Object.hasOwn(s,'fromWeight'))s.fromWeight=s.w;s.w=ev.target.value===''?'':+ev.target.value}
   else s.r=ev.target.value===''?'':+ev.target.value;save();nameNext();if(ev.target.id==='gmW')redrawWarm(x,ei)};
  $('#gmW').oninput=$('#gmR').oninput=sync;
  $('#gmNote').oninput=ev=>{e.notes=ev.target.value;save()};
  if($('#gmPrev'))$('#gmPrev').onclick=()=>{ei=Math.max(0,ei-1);si=null;render();scrollTo(0,0)};
  if($('#gmNext'))$('#gmNext').onclick=()=>{ei=Math.min(x.entries.length-1,ei+1);si=null;render();scrollTo(0,0)};
  if($('#gmFinish'))$('#gmFinish').onclick=()=>{unlock();finishWorkout()};
  if($('#gmLog'))$('#gmLog').onclick=()=>logSet();
  if($('#gmUndo'))$('#gmUndo').onclick=()=>{const s=e.sets[si];s.done=false;releaseTimer(s);save();render()};
  V.onclick=ev=>{const b=ev.target.closest('button');if(!b)return;const s=e.sets[si];
   if(b.id==='gmBusy')return Swap.open(x,ei);
   if(b.dataset.gx!==undefined){ei=+b.dataset.gx;si=null;render();return scrollTo(0,0)}
   if(b.dataset.gs!==undefined){si=+b.dataset.gs;return render()}
   if(b.dataset.gadd){const l=e.sets[e.sets.length-1]||{w:'',r:e.min};e.sets.push({w:l.w,r:l.r,rir:'',done:false});si=e.sets.length-1;save();return render()}
   if(b.dataset.gw){if(!Object.hasOwn(s,'fromWeight'))s.fromWeight=s.w;s.w=stepWeight(e,s.w,+b.dataset.gw);save();nameNext();$('#gmW').value=s.w;return redrawWarm(x,ei)}
   if(b.dataset.gr){s.r=Math.max(0,(+s.r||0)+ +b.dataset.gr);save();nameNext();$('#gmR').value=s.r;return}
   if(b.dataset.grir!==undefined){s.rir=String(s.rir)===b.dataset.grir?'':b.dataset.grir;save();V.querySelectorAll('[data-grir]').forEach(q=>q.classList.toggle('on',String(s.rir)===q.dataset.grir));return}
   if(b.dataset.equipment!==undefined)return equipmentSheet(x,ei);
   if(b.dataset.ghist)return WLog.sheet(e);
   if(b.dataset.gplates){return GymSetup.open(e,+s.w||0)}
   if(b.dataset.gmenu)return exMenu(x,ei)}}
 function logSet(){audio();const x=W(),e=x.entries[ei],s=e.sets[si];if(!Number.isInteger(+s.r)||+s.r<=0){toast('Enter your reps first');return $('#gmR').focus()}
  if(!Number.isFinite(+s.w)||+s.w<0){toast('Check your weight');return $('#gmW').focus()}
  const was=s.done;s.done=true;just=s;const pr=!was&&prFor(x,e,s);
  // carry this set's weight forward to the next unlogged sets that still match the old plan
  if(!was&&Object.hasOwn(s,'fromWeight')&&s.w!==''){
   for(const q of e.sets.slice(si+1)){
    if(!q.done&&!Object.hasOwn(q,'fromWeight')&&q.w===s.fromWeight)q.w=s.w;
   }
  }
  delete s.fromWeight;
  save();if(navigator.vibrate)navigator.vibrate(18);
  if(pr){toast(`New best on ${e.name}: est. 1RM ${pr.cur} lb (was ${pr.prev})`);beep(1046,.12,.25);beep(1318,.12,.25,.13);beep(1568,.25,.25,.26);Motion.celebrate()}
  const left=e.sets.findIndex(q=>!q.done);
  if(!was){const all=x.entries.every(q=>q.sets.every(z=>z.done));if(!all){beeped=-1;startTimer(WorkoutPlan.restSeconds(e,S.settings),s)}else stopTimer()}
  if(left>=0){si=left}else{const n=nextOpen(x,ei+1);if(n>=0&&n!==ei){ei=n;si=null;scrollTo(0,0)}}
  render()}
 // timer label shows what's coming
 function timerLabel(){const x=W();if(!x||!x.entries.length)return'';const n=nextOpen(x,ei||0);if(n<0)return'Last set done';const e=x.entries[n],i=e.sets.findIndex(q=>!q.done),s=e.sets[i];return`Next: ${n===ei?'set '+(i+1):e.name}${s&&s.w!==''?' · '+s.w+' lb × '+s.r:''}`}
 // leave this lift for now; the workout returns to it once the others are done
 function later(){const x=W(),e=x?.entries[ei],next=x?nextOpen(x,ei+1):-1;if(!e||next<0||next===ei)return;ei=next;si=null;render();scrollTo(0,0);toast('Moved on. We’ll come back to '+e.name+'.')}
 return{later,focus:i=>{ei=i;si=null},render,onTick,timerLabel,unlock,reset:()=>{ei=null;si=null;shown=null;barAt=0;just=null},audio}
})();
// shared finish (list view and gym mode)
function discardWorkout(){S.active=null;Gym.reset();Gym.unlock();stopTimer();save();go('today');toast('Workout cancelled. Nothing was saved.')}
// a workout with no logged sets is never saved, so it can't affect history, streaks or muscle recovery
function finishWorkout(){const W=S.active;if(!W)return;const done=W.entries.reduce((n,e)=>n+e.sets.filter(s=>s.done&&Number(s.r)>0).length,0);
 if(!done){if(confirm('Cancel this workout? Nothing has been logged, so nothing will be saved.'))discardWorkout();return}
 W.entries.forEach(e=>{e.sets=e.sets.filter(s=>s.done&&Number(s.r)>0);for(const s of e.sets)delete s.fromWeight});W.entries=W.entries.filter(e=>e.sets.length);let sum=null;const was=game(o=>o.before(),null);if(done){W.end=Date.now();sum=summary(W);S.sessions.push(W)}S.active=null;Gym.reset();Gym.unlock();stopTimer();save();go('today');if(sum){summarySheet(sum,was&&game(o=>o.earned(was),null));if(sum.prs.length)Motion.celebrate()}}
