'use strict';
// Muscle-recovery-aware workout selection.
// Each hard set leaves fatigue on its muscle (and a little on helpers) that fades linearly over the
// muscle's recovery window. The next workout is the program's own next day unless that would load
// muscles that are still recovering and another day in the program is clearly fresher.
const Recovery=(()=>{
 const HOURS={Chest:72,Back:72,Quads:72,Hamstrings:72,Glutes:72,Shoulders:60,Biceps:48,Triceps:48,Calves:48,Abs:48};
 const HELP={Chest:{Triceps:.4,Shoulders:.3},Back:{Biceps:.4,Shoulders:.2},Shoulders:{Triceps:.3},Quads:{Glutes:.4},Hamstrings:{Glutes:.4,Back:.2},Glutes:{Hamstrings:.3}};
 // legs-heavy activities, sets-equivalent per 30 min at moderate effort
 const ACT=[[/hockey|skat|soccer|basketball|run|sprint|hike|stair|ski/i,{Quads:2,Hamstrings:1.5,Glutes:1.5,Calves:1.5}],[/cycl|bike|spin/i,{Quads:2,Glutes:1,Calves:1}],[/row/i,{Back:1.5,Quads:1,Biceps:.5}],[/swim/i,{Back:1,Shoulders:1}],[/box/i,{Shoulders:1}],[/climb/i,{Back:1.5,Biceps:1}]];
 const FULL=5; // residual hard sets that count as fully fatigued
 const MUS=Object.keys(HOURS);
 function fatigue(now=Date.now(),excludeId){const f={},last={};const add=(m,v,t)=>{if(!HOURS[m])return;const h=(now-t)/36e5;if(h<0)return;const left=Math.max(0,1-h/HOURS[m]);if(!left)return;f[m]=(f[m]||0)+v*left;if(!last[m]||t>last[m])last[m]=t};
  for(const s of S.sessions){if(s.id===excludeId)continue;const t=Number(s.end||s.date);if(!(now-t<96*36e5))continue;for(const e of s.entries||[]){const n=(e.sets||[]).filter(x=>x.done!==false&&(x.rir===''||x.rir==null||+x.rir<=4)).length;if(!n)continue;add(e.muscle,n,t);for(const[m,k]of Object.entries(HELP[e.muscle]||{}))add(m,n*k,t)}}
  for(const a of S.acts||[]){const t=Number(a.date)+a.min*6e4;if(!(now-t<96*36e5))continue;const hit=ACT.find(([re])=>re.test(a.type));if(!hit)continue;const k=a.min/30*[.5,.75,1,1.2][a.eff??1];for(const[m,v]of Object.entries(hit[1]))add(m,v*k,t)}
  const out={};for(const m of MUS){const v=f[m]||0;out[m]={fresh:Math.round(100*Math.max(0,1-v/FULL)),last:last[m]||null}}return out}
 const word=p=>p>=85?'ready':p>=60?'nearly ready':'recovering';
 const ago=t=>{const d=Math.round((ymdToT(ymd())-ymdToT(ymd(t)))/864e5);return d<=0?'today':d===1?'yesterday':d+' days ago'};
 // set-weighted freshness of the muscles a day would train, and which of them are still recovering
 function score(day,F){let w=0,sum=0;const bad=new Map();for(const e of day.exercises||[]){const n=Math.max(1,Number(e.sets)||(e.sets&&e.sets.length)||1);const fr=(F[e.muscle]||{fresh:100}).fresh;w+=n;sum+=n*fr;if(fr<60)bad.set(e.muscle,fr)}
  return{fresh:w?Math.round(sum/w):100,bad:[...bad.entries()].sort((a,b)=>a[1]-b[1]).map(([m])=>m)}}
 function lastDone(day){let t=0;for(const s of S.sessions)if(s.dayId===day.id||s.dayName===day.name)t=Math.max(t,s.date);return t}
 function pick(){const core=S.days.filter(d=>d.optional!==true&&d.exercises&&d.exercises.length);const rot=WorkoutPlan.nextDay(S.days,S.sessions);if(!rot||core.length<2)return{day:rot,why:null,switched:false,F:fatigue()};
  const F=fatigue(),sc=new Map(core.map(d=>[d,score(d,F)])),r=sc.get(rot)||score(rot,F);
  if(r.fresh>=75)return{day:rot,F,switched:false,score:r,why:adjText(rot,F)};
  const now=Date.now();let best=rot,bs=-1;for(const d of core){const s=sc.get(d),waited=Math.min(7,(now-(lastDone(d)||0))/864e5);const v=s.fresh+waited*1.5;if(v>bs){bs=v;best=d}}
  const b=sc.get(best);
  if(best!==rot&&b.fresh-r.fresh>=10)return{day:best,F,switched:true,score:b,from:rot,why:`${rot.name} would hit ${list(r.bad)} again before ${r.bad.length>1?'they have':'it has'} recovered (worked ${ago(F[r.bad[0]].last)}). ${best.name}'s muscles are ${b.fresh>=85?'fresh':'more recovered'}.${b.bad.length?' '+adjText(best,F):''}`};
  return{day:rot,F,switched:false,score:r,tired:b.fresh<55,why:b.fresh<55?`Most muscles are still recovering. If you lift, ${rot.name} is the best fit, trimmed for recovery. A walk or easy cardio is a good alternative today.`:adjText(rot,F)}}
 function effects(day,F){const skip=[],trim=new Set();const ex=day.exercises||[];for(const e of ex){const fr=(F[e.muscle]||{fresh:100}).fresh;if(fr>=60)continue;if(e.optionalAccessory&&ex.length>1)skip.push(e.name);else if((Number(e.sets)||(e.sets&&e.sets.length)||1)>1)trim.add(e.muscle)}return{skip,trim:[...trim]}}
 function adjText(day,F){const x=effects(day,F),out=[];
  if(x.trim.length)out.push(`${cap(list(x.trim))} ${x.trim.length>1?'are':'is'} still recovering, so ${x.trim.length>1?'those lifts get':'that lift gets'} one set fewer today.`);
  if(x.skip.length)out.push(`The optional ${x.skip.join(' and ')} ${x.skip.length>1?'are':'is'} skipped today because ${x.skip.length>1?'their muscles are':'its muscle is'} still recovering.`);
  return out.length?out.join(' '):'Every muscle in it is recovered.'}
 const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
 const list=a=>{a=a.slice(0,3).map(m=>m.toLowerCase());return a.length>1?a.slice(0,-1).join(', ')+' and '+a.at(-1):a[0]||''};
 // trim one set from exercises whose muscle is still recovering (never below one set)
 // optional extras for a recovering muscle are skipped for today; other lifts lose one set
 function adjust(W){const F=fatigue(Date.now(),W.id),skipped=[];W.entries=W.entries.filter(e=>{const fr=(F[e.muscle]||{fresh:100}).fresh;if(fr>=60)return true;
   if(e.optionalAccessory&&W.entries.length>1){skipped.push(e.name);return false}
   if(e.sets.length>1){e.sets.pop();e.recoveryNote=`${e.muscle} worked ${ago(F[e.muscle].last)} · one set fewer`}return true});
  if(skipped.length)W.recoverySkipped=skipped;
  // poor sleep / HRV / resting HR today: the last set of each small lift comes off too
  let rd=null;try{rd=typeof trainingReadiness==='function'?trainingReadiness():null}catch(e){}
  if(rd&&rd.level==='easy'){W.lowReadiness=true;for(const e of W.entries)if(!e.compound&&!e.recoveryNote&&e.sets.length>1){e.sets.pop();e.recoveryNote='Low recovery today · one set fewer'}}
  return W}
 function sheet(){const F=fatigue(),rows=MUS.map(m=>[m,F[m]]).sort((a,b)=>a[1].fresh-b[1].fresh);const p=pick();
  openSheet(`<h3>Muscle recovery</h3><div class="mu sm" style="margin-top:4px">From your logged sets and activities over the last 4 days. Big muscles need about 3 days after hard work, arms, calves and abs about 2.</div>
  ${p.why?`<div class="rv-focus" style="margin-top:12px"><span class="ctag" style="color:var(--ac)">Next: ${esc(p.day?p.day.name:'—')}</span><small>${esc(p.why)}</small></div>`:''}
  <div style="margin-top:10px">${rows.map(([m,x])=>`<div class="mr-row"><span class="mr-m">${m}</span><div class="bar"><i style="width:${x.fresh}%;background:${x.fresh>=85?'var(--good)':x.fresh>=60?'var(--warn)':'var(--bad)'}"></i></div><span class="mr-v">${x.fresh}%</span><small>${x.last?ago(x.last):'—'}</small></div>`).join('')}</div>
  <button class="big" id="mrOk" style="margin-top:14px">Got it</button>`);$('#mrOk').onclick=closeSheet}
 function chips(){const F=fatigue();const r=MUS.filter(m=>F[m].fresh<60),n=MUS.filter(m=>F[m].fresh>=60&&F[m].fresh<85);
  return`<button class="mr-chips" id="mrGo">${r.length?`<span class="mr-c bad">Recovering: ${list(r)}</span>`:''}${n.length?`<span class="mr-c warn">Nearly: ${list(n)}</span>`:''}${!r.length&&!n.length?'<span class="mr-c good">All muscles recovered</span>':''}<span class="mr-more">Muscle recovery ›</span></button>`}
 return{fatigue,pick,adjust,sheet,chips,score,word,effects}
})();
