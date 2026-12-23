'use strict';
// Muscle-recovery-aware workout selection.
// Each hard set leaves fatigue on its muscle (and a little on helper muscles) that fades linearly over the
// muscle's recovery window. Only direct work (sets for that muscle, or a sport/cardio session that loads it)
// can mark a muscle as recovering or remove a set; helper work only lowers its percentage a little. The next workout is the program's own next day unless that would load
// muscles that are still recovering and another day in the program is clearly fresher.
const Recovery=(()=>{
 const HOURS={Chest:72,Back:72,Quads:72,Hamstrings:72,Glutes:72,Shoulders:60,Biceps:48,Triceps:48,Calves:48,Abs:48};
 const HELP={Chest:{Triceps:.4,Shoulders:.3},Back:{Biceps:.4,Shoulders:.2},Shoulders:{Triceps:.3},Quads:{Glutes:.4},Hamstrings:{Glutes:.4},Glutes:{Hamstrings:.3}};
 // legs-heavy activities, sets-equivalent per 30 min at moderate effort
 const ACT=[[/hockey|skat|soccer|basketball|run|sprint|hike|stair|ski/i,{Quads:2,Hamstrings:1.5,Glutes:1.5,Calves:1.5}],[/cycl|bike|spin/i,{Quads:2,Glutes:1,Calves:1}],[/row/i,{Back:1.5,Quads:1,Biceps:.5}],[/swim/i,{Back:1,Shoulders:1}],[/box/i,{Shoulders:1}],[/climb/i,{Back:1.5,Biceps:1}]];
 const FULL=5; // residual hard sets that count as fully fatigued
 const MUS=Object.keys(HOURS);
 // 'today' on the same calendar day, otherwise elapsed days (so 50 hours reads '2 days ago', not 3)
 const ago=t=>{if(ymd(t)===ymd())return'today';if(ymd(t)===addDays(ymd(),-1))return'yesterday';return Math.max(2,Math.round((Date.now()-t)/864e5))+' days ago'};
 // a set counts only if it was logged as done with at least one rep and was hard (RIR 4 or less, or not recorded)
 const hardSet=x=>x&&x.done!==false&&Number(x.r)>0&&(x.rir===''||x.rir==null||+x.rir<=4);
 // per muscle: fresh (all work), direct (only direct work), last (latest direct work), src (what contributed)
 function fatigue(now=Date.now(),excludeId){const all={},dir={},last={},src={};
  const add=(m,v,t,s)=>{if(!HOURS[m])return;const h=(now-t)/36e5;if(h<0)return;const left=Math.max(0,1-h/HOURS[m]);if(!left)return;const load=v*left;
   all[m]=(all[m]||0)+load;if(s.kind!=='assist'){dir[m]=(dir[m]||0)+load;if(!last[m]||t>last[m])last[m]=t}(src[m]=src[m]||[]).push({...s,t,load})};
  for(const s of S.sessions){if(excludeId!=null&&s.id===excludeId)continue;const t=Number(s.end||s.date);if(!(now-t<96*36e5))continue;
   for(const e of s.entries||[]){const n=(e.sets||[]).filter(hardSet).length;if(!n)continue;add(e.muscle,n,t,{kind:'direct',label:s.dayName||'Workout',sets:n});
    for(const[m,k]of Object.entries(HELP[e.muscle]||{}))add(m,n*k,t,{kind:'assist',label:s.dayName||'Workout',sets:n,via:e.muscle})}}
  for(const a of S.acts||[]){if(!(a.min>0)||a.date>now)continue;const t=Math.min(now,Number(a.date)+a.min*6e4);if(!(now-t<96*36e5))continue;const hit=ACT.find(([re])=>re.test(a.type));if(!hit)continue;const k=a.min/30*([.5,.75,1,1.2][a.eff??1]??.75);for(const[m,v]of Object.entries(hit[1]))add(m,v*k,t,{kind:'activity',label:a.type,min:a.min})}
  const pct=v=>Math.round(100*Math.max(0,1-(v||0)/FULL)),out={};
  for(const m of MUS){const list=(src[m]||[]).reduce((acc,x)=>{const k=x.kind+'|'+x.label+'|'+x.t;const o=acc.get(k);if(o){o.load+=x.load;o.sets=(o.sets||0)+(x.sets||0)}else acc.set(k,{...x});return acc},new Map());
   out[m]={fresh:pct(all[m]),direct:pct(dir[m]),last:last[m]||null,src:[...list.values()].sort((a,b)=>b.load-a.load)}}return out}
 const recovering=x=>x&&x.direct<60;
 // e.g. "7 hard sets in Upper A, 2 days ago" or "Hockey 75 min, yesterday"
 function why(x){const s=x&&x.src.find(q=>q.kind!=='assist');if(!s)return'';return s.kind==='activity'?`${s.label} ${s.min} min, ${ago(s.t)}`:`${s.sets} hard set${s.sets>1?'s':''} in ${s.label}, ${ago(s.t)}`}
 const word=p=>p>=85?'ready':p>=60?'nearly ready':'recovering';
 // set-weighted freshness of the muscles a day would train, and which of them are still recovering
 function score(day,F){let w=0,sum=0;const bad=new Map();for(const e of day.exercises||[]){const n=Math.max(1,Number(e.sets)||(e.sets&&e.sets.length)||1);const x=F[e.muscle],fr=x?x.fresh:100;w+=n;sum+=n*fr;if(recovering(x))bad.set(e.muscle,x.direct)}
  return{fresh:w?Math.round(sum/w):100,bad:[...bad.entries()].sort((a,b)=>a[1]-b[1]).map(([m])=>m)}}
 // Avoid a recent repeat before ranking by freshness. A short session can leave
 // a high score, and the normal rotation can be interrupted by a manual swap.
 function pick(){
  const core=S.days.filter(d=>!d.optional && d.exercises?.length);
  const now=Date.now(), F=fatigue(now);
  const logs=S.sessions.filter(s=>TrainingCoach.liftTime(s)<=now && TrainingCoach.logged(s))
    .sort((a,b)=>TrainingCoach.liftTime(a)-TrainingCoach.liftTime(b));
  const rot=WorkoutPlan.nextDay(core,logs);
  const last=logs.at(-1), yesterday=addDays(ymd(now),-1);
  const completed=last && ymd(TrainingCoach.liftTime(last))===ymd(now);
  if(!rot)return {day:null,F,last,completed,switched:false,why:'Choose a program or add exercises to a core day.'};
  const wait=new Map(), blocked=new Set(), plans=new Map(core.map(d=>[d,plannedDay(d)]));
  const signature=ex=>JSON.stringify(ex.map(e=>norm(e.name||'')).sort());
  for(const s of logs){
   const d=WorkoutPlan.sessionDay(S.days,s), t=TrainingCoach.liftTime(s);
   if(d && !s.optional)wait.set(d,t);
   if(ymd(t)<yesterday)continue;
   const done=signature((s.entries||[]).filter(e=>(e.sets||[]).some(x=>x.done!==false&&+x.r>0)));
   for(const candidate of core){
    if(d===candidate || signature(plans.get(candidate).exercises)===done)blocked.add(candidate);
   }
  }
  const pool=core.filter(d=>!blocked.has(d));
  const scores=new Map(core.map(d=>[d,score(plans.get(d),F)]));
  const fresh=d=>scores.get(d).fresh, rank=d=>(core.indexOf(d)-core.indexOf(rot)+core.length)%core.length;
  const longest=(a,b)=>(wait.get(a)||0)-(wait.get(b)||0)||rank(a)-rank(b);
  const ready=pool.filter(d=>fresh(d)>=75).sort(longest);
  const value=d=>fresh(d)+1.5*Math.min(7,(now-(wait.get(d)||0))/864e5);
  const day=ready[0]||pool.sort((a,b)=>value(b)-value(a)||longest(a,b))[0]||rot;
  const switched=day!==rot, bad=scores.get(rot).bad;
  let reason='';
  if(!pool.length)reason='All core workouts were logged today or yesterday. Rest today and check the queue next time.';
  else if(switched && blocked.has(rot))reason=rot.name+' was logged today or yesterday. This keeps a different workout in front.';
  else if(switched && bad.length)reason=rot.name+' would train '+list(bad)+' again after '+why(F[bad[0]])+'.';
  else if(switched)reason=fresh(rot)<75?'This workout has less overlap with recent training.':'This workout has waited longer in your rotation.';
  else if(!last)reason='First session in your rotation. Use it to find repeatable working weights.';
  else reason='Next in your rotation after '+(last.dayName||'your last workout')+' '+ago(TrainingCoach.liftTime(last))+'.';
  if(pool.length&&!ready.length)reason+=' Recovery looks limited across your options. Consider resting today.';
  return {day,F,last,completed,blocked,rest:!pool.length,tired:!ready.length,switched,
    from:switched?rot:undefined,score:scores.get(day),why:reason};
 }
 const list=a=>{a=a.slice(0,3).map(m=>m.toLowerCase());return a.length>1?a.slice(0,-1).join(', ')+' and '+a.at(-1):a[0]||''};
 // trim one set from exercises whose muscle is still recovering (never below one set)
 // optional extras for a recovering muscle are skipped for today; other lifts lose one set
 function adjust(W){const F=fatigue(Date.now(),W.id),skipped=[];W.entries=W.entries.filter(e=>{if(!recovering(F[e.muscle]))return true;
   if(e.optionalAccessory&&W.entries.length-skipped.length>1){skipped.push(e.name);return false}
   e.recovering=true;
   if(e.sets.length>1){e.sets.pop();e.plannedSetCount=Math.max(1,(Number(e.plannedSetCount)||e.sets.length+1)-1);e.recoveryNote=`${e.muscle}: ${why(F[e.muscle])} · one set fewer`}return true});
  if(skipped.length)W.recoverySkipped=skipped;
  // poor sleep / HRV / resting HR today: the last set of each small lift comes off too
  let rd=null;try{rd=typeof trainingReadiness==='function'?trainingReadiness():null}catch(e){}
  if(rd&&rd.level==='easy'){W.lowReadiness=true;if(rd.trimAccessories)for(const e of W.entries)if(!e.compound&&!e.recoveryNote&&e.sets.length>1){e.sets.pop();e.plannedSetCount=Math.max(1,(Number(e.plannedSetCount)||e.sets.length+1)-1);e.recoveryNote='Low recovery today · one set fewer'}}
  return W}
 function sheet(){const F=fatigue(),rows=MUS.map(m=>[m,F[m]]).sort((a,b)=>a[1].fresh-b[1].fresh);const p=pick();
  openSheet(`<h3>Muscle recovery</h3><div class="mu sm" style="margin-top:4px">Estimates from logged sets and activities. The model uses 2–3 day windows. Check soreness and how your warm-up feels.</div>
  ${p.why?`<div class="rv-focus" style="margin-top:12px"><span class="ctag" style="color:var(--ac)">Next: ${esc(p.day?p.day.name:'—')}</span><small>${esc(p.why)}</small></div>`:''}
  <div class="body-map">${TrainingDay.bodyMap(m=>!F[m]?'':recovering(F[m])?'var(--bad)':F[m].fresh<85?'var(--warn)':'var(--good)')}</div>
  <div class="row mu sm" style="justify-content:center;gap:14px"><span><span style="color:var(--good)">●</span> Ready</span><span><span style="color:var(--warn)">●</span> Nearly</span><span><span style="color:var(--bad)">●</span> Recovering</span></div>
  <div style="margin-top:10px">${rows.map(([m,x])=>`<div class="mr-row"><span class="mr-m">${m}</span><div class="bar"><i style="width:${x.fresh}%;background:${recovering(x)?'var(--bad)':x.fresh<85?'var(--warn)':'var(--good)'}"></i></div><span class="mr-v">${x.fresh}%</span><small>${x.last?ago(x.last):x.src.length?'indirect':'—'}</small>
   ${x.src.length?`<div class="mr-src">${x.src.slice(0,3).map(s=>s.kind==='activity'?`${esc(s.label)} ${s.min} min · ${ago(s.t)}`:s.kind==='assist'?`helped in ${esc(s.label)} (${s.via.toLowerCase()} work) · ${ago(s.t)}`:`${s.sets} set${s.sets>1?'s':''} in ${esc(s.label)} · ${ago(s.t)}`).join('<br>')}</div>`:''}</div>`).join('')}</div>
  <div class="mu sm" style="margin-top:8px">Only direct work marks a muscle as recovering or removes a set. Help from other lifts (for example triceps in a bench press) only lowers the percentage a little.</div>
  <button class="big" id="mrOk" style="margin-top:14px">Got it</button>`);$('#mrOk').onclick=closeSheet}
 function chips(){const F=fatigue();const r=MUS.filter(m=>recovering(F[m])),n=MUS.filter(m=>!recovering(F[m])&&F[m].last&&F[m].fresh<85);
  return`<button class="mr-chips" id="mrGo">${r.length?`<span class="mr-c bad">Recovering: ${list(r)}</span>`:''}${n.length?`<span class="mr-c warn">Nearly: ${list(n)}</span>`:''}${!r.length&&!n.length?'<span class="mr-c good">No recent high load</span>':''}<span class="mr-more">Muscle recovery ›</span></button>`}
 return{HELP,hardSet,fatigue,pick,adjust,sheet,chips,score,word,why,recovering}
})();
