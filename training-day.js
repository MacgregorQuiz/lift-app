'use strict';
// The preview and the logger use the same trimmed prescription. A preview
// never writes to state or creates a health snapshot.
const TrainingDay=(()=>{
 function prepare(day) {
  const plan=plannedDay(day);
  if(!plan)return null;
  const entries=plan.exercises.map(e=>{
   const count=Math.max(1,Math.min(50,Math.floor(Number(e.sets)||1)));
   return {
   ...TrainingCoach.equipment(e),...WorkoutPlan.prescription(e),notes:'',exId:e.id,
   name:e.name,muscle:e.muscle,compound:e.compound,min:e.min,max:e.max,inc:e.inc,
   plannedSetCount:count,sets:Array.from({length:count},()=>({}))
  }});
  const workout=Recovery.adjust({dayId:plan.id,dayName:plan.name,optional:!!plan.optional,entries});
  const targets=workout.entries.map(e=>{
   const t=target({...e,sets:e.sets.length});
   e.sets=t.sets.map(s=>({...s,rir:'',done:false}));
   return t;
  });
  const exercises=workout.entries.map(e=>({...e,sets:e.sets.length}));
  return {workout,targets,estimate:workoutEstimate({...plan,exercises})};
 }
 function selection(){
  const pick=Recovery.pick(), preview=prepare(pick.day);
  const mode=S.active?'active':pick.completed?'done':!preview?'empty':
    pick.tired||!isTrainDay()?'rest':'train';
  return {pick,preview,mode};
 }
 function setText(e,sets){
  if(!sets.length)return '';
  const eq=TrainingCoach.equipment(e);
  const loaded=sets.every(s=>s.w!=='' && s.w!=null);
  const unit=eq.basis==='per-hand'?' lb each':eq.basis==='bodyweight'?' lb added':' lb';
  const reps=sets.map(s=>s.r).join(' / ');
  if(!loaded)return `${sets.length} × ${e.min}–${e.max} reps`;
  if(sets.every(s=>s.w===sets[0].w)){
   const load=eq.basis==='bodyweight' && +sets[0].w===0?'Bodyweight':sets[0].w+unit;
   return `${load} · ${reps} reps`;
  }
  return sets.map(s=>s.w+unit+' × '+s.r).join(' · ');
 }
 const actions={increase:'Try more weight',reps:'Build reps',hold:'Hold steady',manual:'Adjust manually',
  caution:'Check last note','history-stale':'Ease back in',lighter:'Go lighter, rebuild','equipment-review':'Check setup',new:'Find your starting weight'};
 function targetsHTML(preview){
  if(!preview)return '';
  const {workout:w,targets}=preview;
  return `<section class="card session-targets"><div class="row sp"><h3>Set targets</h3><span class="mu sm">Tap for reasoning</span></div>
   ${w.entries.map((e,i)=>{
    const t=targets[i];
    return `<details><summary><span class="k">${esc(e.muscle)}${e.optionalAccessory?' · Optional':''}</span>
      <b>${esc(e.name)}</b><span class="target-line">${esc(setText(e,e.sets))}</span></summary>
      <div class="sm"><b>${actions[t.status]}</b> · ${esc(t.note)}
      ${t.last?`<p>Last · ${fmtD(t.last.date)}<br>${esc(setText(e,t.last.sets))}</p>`:''}
      ${esc(equipmentLabel(e))} · ${WorkoutPlan.restSeconds(e,S.settings)} sec rest</div>
      </details>${e.recoveryNote?`<div class="gm-recov">${esc(e.recoveryNote)}</div>`:''}`;
   }).join('')}
   ${w.recoverySkipped?`<p class="sm mu">Skipped for recovery · ${esc(w.recoverySkipped.join(', '))}</p>`:''}
   </section>`;
 }
 // Front and rear primary muscle groups. Text names remain visible alongside.
 function map(entries){
  const trained=new Set(entries.map(e=>e.muscle));
  return bodyMap(m=>trained.has(m)?'var(--ac)':'');
 }
 // colour(muscle) returns a CSS colour, or '' to leave that muscle neutral
 function bodyMap(colour){
  const half=rear=>{
   const region=(m,d)=>`<path style="fill:${colour(m)||'#7d7260'}" d="${d}"/>`;
   const side=`<path fill="#7d7260" d="M0 20L5 19L6 24L17 29L22 40L29 56L33 74L30 82L27 81L27 74L18 56L14 48L11 62L14 76L12 103L11 114L8 134L12 141L3 141L2 134L1 104L0 78Z"/>
   ${region('Shoulders','M14 28Q23 27 23 41L14 38L10 31Z')}
   ${region(rear?'Triceps':'Biceps','M15 39L23 42L26 54L20 57L16 50Z')}
   ${rear?region('Back','M1 25L13 28L13 44L9 56L1 61Z')+
    region('Glutes','M1 63L11 61L14 74L9 79L1 76Z')+
    region('Hamstrings','M2 78L9 81L14 76L12 96L7 103L3 98Z')+
    region('Calves','M3 107L10 105L11 116L6 128L3 119Z'):
    region('Chest','M1 29L11 30L15 39L11 44L1 43Z')+
    region('Abs','M1 45L10 46L8 62L1 70Z')+
    region('Quads','M1 74L11 64L15 79L11 99L6 103L2 94Z')}`;
   return `<g stroke="#1b1610" stroke-width="1.2" stroke-linejoin="round"><path fill="#8e8370" d="M-7 9 Q-7 1 0 1 Q7 1 7 9L5 18L0 21L-5 18Z"/>${side}<g transform="scale(-1 1)">${side}</g></g>`;
  };
  return `<svg aria-hidden="true" class="muscle-map" viewBox="0 0 142 144"><g transform="translate(35 0)">${half(false)}</g><g transform="translate(107 0)">${half(true)}</g></svg>`;
 }
 function focus(preview){
  const {workout:w,targets}=preview;
  if(!targets.length)return '';
  const i=['caution','equipment-review','lighter','increase','reps'].map(status=>targets.findIndex((t,j)=>t.status===status&&!w.entries[j].recovering)).find(i=>i>=0)??0;
  const t=targets[i], e=w.entries[i];
  return `<div class="day-focus"><span class="k">${actions[t.status]} · ${esc(e.name)}</span>
   <strong>${esc(setText(e,e.sets))}</strong>
   <small>${t.status==='new'?'Choose a load that leaves about two clean reps in reserve.':t.status==='increase'||t.status==='reps'?'Last time · '+esc(setText(e,t.last.sets)):esc(t.note)}</small></div>`;
 }
 function card(state,train=false){
  const {pick:p,mode,preview}=state, w=preview?.workout;
  const active=mode==='active', done=mode==='done'&&!train, rest=mode==='rest', empty=!w&&!active&&!done;
  const session=active?S.active:done?p.last:w;
  const entries=session?.entries||[], muscleNames=[...new Set(entries.map(e=>e.muscle).filter(Boolean))];
  const sets=entries.flatMap(e=>e.sets), logged=sets.filter(s=>s.done).length;
  const title=active?'In progress':done?'Completed today':empty?'Your program':rest?(p.tired?'Recovery day':'Scheduled rest'):p.completed?'Next workout':'Today’s workout';
  const name=empty?'Set up a workout':session.dayName||'Workout';
  const progress=active?`${logged} of ${sets.length} sets logged`:done?`${logged} sets · ${entries.length} exercises`:preview?.estimate;
  const action=active?'Resume workout':done?'Review workout':empty?'Edit program':rest?'View workout options':'Start '+shortName(name);
  const chosen=active||done||empty?'':focus(preview);
  const previous=p.last&&!done&&!active?`<div class="day-previous">${p.completed?'Done today':'Last'} · ${esc(p.last.dayName||'Workout')} · ${fmtD(TrainingCoach.liftTime(p.last))}</div>`:'';
  const extra=done&&w?`<div class="day-previous">Up next · ${esc(w.dayName)}${p.rest?' after a rest day':''}</div>`:'';
  const why=!active&&!done&&!empty?`<div class="why-pick ${p.switched?'sw':''}">${p.switched?`<b>Instead of ${esc(p.from.name)}</b>`:''}${esc(p.why)}</div>`:'';
  const details=train?`${why}${Recovery.chips()}
   <details class="day-ready"><summary>Readiness details</summary>${readyPill()}</details>${lengthPicker()}
   <button class="plan-link" data-go="program">${esc(TEMPLATES[S.plan.tpl]?.name||'Custom program')} · Training settings ›</button>`:'';
  return `<section class="card day-card" data-day="${ymd()}">
   <div class="row sp"><span class="k day-eyebrow">${title}</span><span class="day-week">${weekCount(weekStart())} / ${S.goals.lifts} this week</span></div>
   <div class="day-lead"><div>${rest?`<div class="day-previous">${p.tired?'Next in rotation':'Next · '+nextTrainLabel()}</div>`:''}
    <div class="hero">${esc(name)}</div><div class="sm">${esc(muscleNames.join(' · '))}</div></div>${entries.length?map(entries):''}</div>
   ${progress?`<div class="day-meta">${esc(progress)}</div>`:''}${previous}${extra}
   ${active?`<div class="bar"><i style="width:${100*logged/(sets.length||1)}%"></i></div>`:''}
   ${rest&&!train?`<p class="sm">${p.tired?esc(p.why):'Your next session stays queued if you rest today.'}</p>`:chosen}
   ${done?comparisonHTML(session):''}
   ${!train&&!rest&&(p.switched||p.tired)?why:''}
   ${w?.lowReadiness&&!active&&!done?'<p class="easy-day">Keep today easier · Keep loads comfortable. The plan already accounts for recovery.</p>':''}
   ${train?details:''}
   ${train? (w?`<button class="big" id="start">${p.rest?'Repeat anyway · ':p.completed?'Start another · ':rest?'Train anyway · ':'Start '}${esc(shortName(w.dayName))}</button>`:''):
    `<button class="big" id="tStart">${esc(action)}</button>`}
   <div class="day-actions">${!train?`<button data-go="${rest||active?'progress':'home'}">${rest||active?'Progress':'Workout plan'}</button>`:''}
    <button data-ai-insights="1">Ask AI coach</button></div>
   </section>`;
 }
 function bind(state,train=false){
  const begin=()=>{
   if(S.active)return go('workout');
   if($('.day-card')?.dataset.day!==ymd()){render();return}
   if(state.pick.rest&&!confirm('This workout was logged today or yesterday. Repeat it anyway?'))return;
   startWorkout(state.pick.day);
  };
  if(train){
   if($('#start'))$('#start').onclick=begin;
   $('#mrGo').onclick=Recovery.sheet;
   bindLengthPicker(home);
  }else $('#tStart').onclick=()=>state.mode==='done'?summarySheet(summary(state.pick.last)):
   state.mode==='empty'?go('program'):state.mode==='rest'?go('home'):begin();
 }
 function comparisonHTML(w){
  const changes=[];
  for(const e of w.entries){
   const prev=hist(e,w.id).filter(q=>q.date<w.date).at(-1);
   if(TrainingCoach.suggestion(e.notes,e))continue;
   const diff=TrainingCoach.change(e,prev,{...e,sets:e.sets.filter(s=>s.done)});
   if(!diff||diff.delta<=0)continue;
   const label=diff.kind==='reps'?`+${diff.delta} rep${diff.delta===1?'':'s'} at the same load`:
    `${diff.before} → ${diff.after} lb${e.basis==='per-hand'?' each':''}`;
   changes.push(`<div><b>${esc(e.name)}</b> · ${label}</div>`);
  }
  return changes.length?`<div class="day-focus"><span class="k">Vs last matching setup</span>${changes.slice(0,3).join('')}</div>`:'';
 }
 return {prepare,selection,card,bind,bodyMap,targetsHTML,setText,comparisonHTML};
})();
