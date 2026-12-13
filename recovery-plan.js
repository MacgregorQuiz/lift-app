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
 const ago=t=>{if(ymd(t)===ymd())return'today';const d=Math.max(1,Math.round((Date.now()-t)/864e5));return d===1?'yesterday':d+' days ago'};
 // a set counts only if it was logged as done with at least one rep and was hard (RIR 4 or less, or not recorded)
 const hardSet=x=>x&&x.done!==false&&Number(x.r)>0&&(x.rir===''||x.rir==null||+x.rir<=4);
 // per muscle: fresh (all work), direct (only direct work), last (latest direct work), src (what contributed)
 function fatigue(now=Date.now(),excludeId){const all={},dir={},last={},src={};
  const add=(m,v,t,s)=>{if(!HOURS[m])return;const h=(now-t)/36e5;if(h<0)return;const left=Math.max(0,1-h/HOURS[m]);if(!left)return;const load=v*left;
   all[m]=(all[m]||0)+load;if(s.kind!=='assist'){dir[m]=(dir[m]||0)+load;if(!last[m]||t>last[m])last[m]=t}(src[m]=src[m]||[]).push({...s,t,load})};
  for(const s of S.sessions){if(s.id===excludeId)continue;const t=Number(s.end||s.date);if(!(now-t<96*36e5))continue;
   for(const e of s.entries||[]){const n=(e.sets||[]).filter(hardSet).length;if(!n)continue;add(e.muscle,n,t,{kind:'direct',label:s.dayName||'Workout',sets:n});
    for(const[m,k]of Object.entries(HELP[e.muscle]||{}))add(m,n*k,t,{kind:'assist',label:s.dayName||'Workout',sets:n,via:e.muscle})}}
  for(const a of S.acts||[]){if(!(a.min>0))continue;const t=Number(a.date)+a.min*6e4;if(!(now-t<96*36e5))continue;const hit=ACT.find(([re])=>re.test(a.type));if(!hit)continue;const k=a.min/30*[.5,.75,1,1.2][a.eff??1];for(const[m,v]of Object.entries(hit[1]))add(m,v*k,t,{kind:'activity',label:a.type,min:a.min})}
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
 function lastDone(day){let t=0;for(const s of S.sessions)if(s.dayId===day.id||s.dayName===day.name)t=Math.max(t,s.date);return t}
 // Among workouts whose muscles are recovered (set-weighted ≥ 75%), do the one that has waited longest. Following the
 // program in order this is exactly the normal rotation; after a skipped or swapped day it brings that day back next.
 // If nothing is recovered, pick the freshest (with a small bonus for waiting) and trim it.
 function pick(){const core=S.days.filter(d=>d.optional!==true&&d.exercises&&d.exercises.length);const rot=WorkoutPlan.nextDay(S.days,S.sessions);if(!rot||core.length<2)return{day:rot,why:null,switched:false,F:fatigue()};
  const F=fatigue(),sc=new Map(core.map(d=>[d,score(d,F)])),r=sc.get(rot)||score(rot,F),now=Date.now(),wt=d=>lastDone(d)||0,idx=d=>core.indexOf(d);
  const ready=core.filter(d=>sc.get(d).fresh>=75).sort((a,b)=>wt(a)-wt(b)||((idx(a)-idx(rot)+core.length)%core.length)-((idx(b)-idx(rot)+core.length)%core.length));
  if(ready.length){const best=ready[0],b=sc.get(best);
   if(best===rot)return{day:rot,F,switched:false,score:r,why:adjText(rot,F)};
   const since=wt(best)?`hasn't been done since ${new Date(wt(best)).toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'})}`:'hasn’t been done yet';
   const lead=r.fresh>=75?`${best.name} ${since}, so it goes next and nothing in your program gets skipped.`:`${r.bad.length?`${rot.name} would hit ${list(r.bad)} again before ${r.bad.length>1?'they have':'it has'} recovered (${why(F[r.bad[0]])}).`:`${rot.name}'s muscles are less recovered.`} ${best.name}'s muscles are ${b.fresh>=85?'fresh':'recovered'}.`;
   return{day:best,F,switched:true,score:b,from:rot,why:lead+(b.bad.length?' '+adjText(best,F):'')}}
  let best=rot,bs=-1;for(const d of core){const s=sc.get(d),waited=Math.min(7,(now-wt(d))/864e5);const v=s.fresh+waited*1.5;if(v>bs){bs=v;best=d}}
  const b=sc.get(best);
  return{day:best,F,switched:best!==rot,from:best!==rot?rot:undefined,score:b,tired:true,why:`Most muscles are still recovering. If you lift, ${best.name} is the best fit, trimmed for recovery. A walk or easy cardio is a good alternative today.${b.bad.length?' '+adjText(best,F):''}`}}
 function effects(day,F){const skip=[],trim=new Set();const ex=day.exercises||[];for(const e of ex){if(!recovering(F[e.muscle]))continue;if(e.optionalAccessory&&ex.length>1)skip.push(e.name);else if((Number(e.sets)||(e.sets&&e.sets.length)||1)>1)trim.add(e.muscle)}return{skip,trim:[...trim]}}
 function adjText(day,F){const x=effects(day,F),out=[];
  if(x.trim.length)out.push(`${cap(list(x.trim))} ${x.trim.length>1?'are':'is'} still recovering, so ${x.trim.length>1?'those lifts get':'that lift gets'} one set fewer today.`);
  if(x.skip.length)out.push(`The optional ${x.skip.join(' and ')} ${x.skip.length>1?'are':'is'} skipped today because ${x.skip.length>1?'their muscles are':'its muscle is'} still recovering.`);
  return out.length?out.join(' '):'Every muscle in it is recovered.'}
 const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
 const list=a=>{a=a.slice(0,3).map(m=>m.toLowerCase());return a.length>1?a.slice(0,-1).join(', ')+' and '+a.at(-1):a[0]||''};
 // trim one set from exercises whose muscle is still recovering (never below one set)
 // optional extras for a recovering muscle are skipped for today; other lifts lose one set
 function adjust(W){const F=fatigue(Date.now(),W.id),skipped=[];W.entries=W.entries.filter(e=>{if(!recovering(F[e.muscle]))return true;
   if(e.optionalAccessory&&W.entries.length>1){skipped.push(e.name);return false}
   if(e.sets.length>1){e.sets.pop();e.plannedSetCount=Math.max(1,(Number(e.plannedSetCount)||e.sets.length+1)-1);e.recoveryNote=`${e.muscle}: ${why(F[e.muscle])} · one set fewer`}return true});
  if(skipped.length)W.recoverySkipped=skipped;
  // poor sleep / HRV / resting HR today: the last set of each small lift comes off too
  let rd=null;try{rd=typeof trainingReadiness==='function'?trainingReadiness():null}catch(e){}
  if(rd&&rd.level==='easy'){W.lowReadiness=true;for(const e of W.entries)if(!e.compound&&!e.recoveryNote&&e.sets.length>1){e.sets.pop();e.plannedSetCount=Math.max(1,(Number(e.plannedSetCount)||e.sets.length+1)-1);e.recoveryNote='Low recovery today · one set fewer'}}
  return W}
 function sheet(){const F=fatigue(),rows=MUS.map(m=>[m,F[m]]).sort((a,b)=>a[1].fresh-b[1].fresh);const p=pick();
  openSheet(`<h3>Muscle recovery</h3><div class="mu sm" style="margin-top:4px">From your logged sets and activities over the last 4 days. Big muscles need about 3 days after hard work, arms, calves and abs about 2.</div>
  ${p.why?`<div class="rv-focus" style="margin-top:12px"><span class="ctag" style="color:var(--ac)">Next: ${esc(p.day?p.day.name:'—')}</span><small>${esc(p.why)}</small></div>`:''}
  <div style="margin-top:10px">${rows.map(([m,x])=>`<div class="mr-row"><span class="mr-m">${m}</span><div class="bar"><i style="width:${x.fresh}%;background:${recovering(x)?'var(--bad)':x.fresh<85?'var(--warn)':'var(--good)'}"></i></div><span class="mr-v">${x.fresh}%</span><small>${x.last?ago(x.last):x.src.length?'indirect':'—'}</small>
   ${x.src.length?`<div class="mr-src">${x.src.slice(0,3).map(s=>s.kind==='activity'?`${esc(s.label)} ${s.min} min · ${ago(s.t)}`:s.kind==='assist'?`helped in ${esc(s.label)} (${s.via.toLowerCase()} work) · ${ago(s.t)}`:`${s.sets} set${s.sets>1?'s':''} in ${esc(s.label)} · ${ago(s.t)}`).join('<br>')}</div>`:''}</div>`).join('')}</div>
  <div class="mu sm" style="margin-top:8px">Only direct work marks a muscle as recovering or removes a set. Help from other lifts (for example triceps in a bench press) only lowers the percentage a little.</div>
  <button class="big" id="mrOk" style="margin-top:14px">Got it</button>`);$('#mrOk').onclick=closeSheet}
 function chips(){const F=fatigue();const r=MUS.filter(m=>recovering(F[m])),n=MUS.filter(m=>!recovering(F[m])&&F[m].last&&F[m].fresh<85);
  return`<button class="mr-chips" id="mrGo">${r.length?`<span class="mr-c bad">Recovering: ${list(r)}</span>`:''}${n.length?`<span class="mr-c warn">Nearly: ${list(n)}</span>`:''}${!r.length&&!n.length?'<span class="mr-c good">All muscles recovered</span>':''}<span class="mr-more">Muscle recovery ›</span></button>`}
 return{fatigue,pick,adjust,sheet,chips,score,word,effects,why,recovering}
})();
