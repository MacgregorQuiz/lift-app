'use strict';
// Personal records and the training calendar. Both are read from logged sets and never stored.
const Records=(()=>{
 const WEEKS=16, NEW=14*864e5;
 const est=s=>e1rm(+s.w,+s.r);
 const lbs=e=>TrainingCoach.equipment(e).basis==='per-hand'?'lb each':'lb';
 // Best estimated 1RM per matching setup. Assisted, bodyweight and manual lifts have no comparable load.
 function list(){
  const out=[];
  for(const x of exerciseVariants()){
   // hist() already drops visits whose note names other equipment, so one such note can't hide the rest
   const e={...x,notes:''}, h=hist(e);
   if(!h.length||!TrainingCoach.comparableLoad(e,h))continue;
   let best=null;
   for(const day of h)for(const s of day.sets){const v=est(s);if(v>0&&(!best||v>best.v+1e-9))best={v,w:+s.w,r:+s.r,date:day.date}}
   // One visit sets a baseline; it takes a second to break a record.
   if(best)out.push({e,best,n:h.length,fresh:h.length>1&&best.date>h[0].date&&Date.now()-best.date<NEW});
  }
  return out.sort((a,b)=>b.best.date-a.best.date||b.best.v-a.best.v);
 }
 function html(){
  const L=list();
  if(!L.length)return'';
  const row=(x,i)=>`<button class="rec-row" data-rec="${i}"><span><b>${esc(x.e.name)}${x.fresh?' <span class="badge">New</span>':''}</b>
   <small>${x.best.w} ${lbs(x.e)} × ${x.best.r} · ${fmtD(x.best.date)}</small></span><strong>${r1(x.best.v)} <small class="mu">lb</small></strong></button>`;
  return `<div class="card records"><div class="row sp"><h3>Personal records</h3><span class="mu sm">Est. 1-rep max</span></div>
   <p class="mu sm" style="margin:6px 0 10px">Most recent first. Tap a lift for its history and rep targets.</p>
   ${L.slice(0,5).map(row).join('')}${L.length>5?`<details><summary class="plan-link">Show ${L.length-5} more</summary>${L.slice(5).map((x,i)=>row(x,i+5)).join('')}</details>`:''}</div>`;
 }
 function bind(){const L=list();document.querySelectorAll('[data-rec]').forEach(b=>b.onclick=()=>WLog.sheet(L[b.dataset.rec].e))}
 // What the same estimate implies at other rep counts, rounded down to a loadable step.
 function repTargets(e,best){
  if(!(best>0)||TrainingCoach.suggestion(e.notes,e))return'';
  const step=e.inc>0?+e.inc:5;
  const gym=gymLoads(e),at=r=>{const w=best/(1+r/30);return gym?(gym.list[0]<=w?gym.fit(w):0):Math.floor(w/step+1e-9)*step};
  if(at(12)<=0)return'';
  return `<div class="k" style="margin-top:14px">What that best suggests you could lift · ${lbs(e)}</div>
   <div class="reps">${[5,8,10,12].map(r=>`<div><b>${r1(at(r))}</b><span class="mu sm">× ${r} reps</span></div>`).join('')}</div>
   <div class="mu sm">Near-maximal estimates (Epley). Your set targets stay lighter to leave reps in reserve.</div>`;
 }
 // ---- calendar ----
 const level=n=>n>=16?4:n>=11?3:n>=6?2:n>0?1:0;
 function days(){
  const start=addDays(ymd(weekStart()),-7*(WEEKS-1)), t=ymd(), by=new Map();
  const at=d=>{if(!by.has(d))by.set(d,{sets:0,names:[],acts:[]});return by.get(d)};
  for(const s of S.sessions){const n=s.entries.reduce((a,e)=>a+e.sets.filter(x=>x.done!==false&&+x.r>0).length,0);if(!n)continue;const o=at(ymd(s.date));o.sets+=n;o.names.push(s.dayName||'Workout')}
  for(const a of S.acts)at(ymd(a.date)).acts.push(a);
  return[...Array(WEEKS*7)].map((_,i)=>{const d=addDays(start,i);return{d,future:d>t,...(by.get(d)||{sets:0,names:[],acts:[]})}});
 }
 function calendar(){
  const D=days(), past=D.filter(x=>!x.future), trained=past.filter(x=>x.sets).length;
  if(!trained&&!past.some(x=>x.acts.length))return'';
  const weeks=[...Array(WEEKS)].map((_,w)=>D.slice(w*7,w*7+7));
  let last='';
  const months=weeks.map((w,i)=>{const m=new Date(ymdToT(w[0].d)).toLocaleDateString(undefined,{month:'short'});const show=m!==last&&i<WEEKS-1;last=m;return`<span class="mo">${show?m:''}</span>`}).join('');
  const rows=[0,1,2,3,4,5,6].map(r=>`<span>${['Mon','','Wed','','Fri','','Sun'][r]}</span>`+weeks.map((w,c)=>{const x=w[r];
   return`<i data-c="${c*7+r}" class="${x.future?'fut':'l'+level(x.sets)}${x.acts.length?' act':''}"></i>`}).join('')).join('');
  return `<div class="card"><div class="row sp"><h3>Training calendar</h3><span class="mu sm">${WEEKS} weeks</span></div>
   <div class="cal" id="cal" style="--n:${WEEKS}" role="img" aria-label="${trained} training days in the last ${WEEKS} weeks. Every session is listed below."><span></span>${months}${rows}</div>
   <div class="cal-tip" id="calTip" role="status">${trained} training day${trained===1?'':'s'} · touch a square for that day</div>
   <div class="cal-key"><span>Sets</span><i></i>0<i class="l1"></i>1–5<i class="l2"></i>6–10<i class="l3"></i>11–15<i class="l4"></i>16+<i class="act"></i>Activity</div></div>`;
 }
 function bindCalendar(){
  const el=$('#cal');if(!el)return;
  const D=days(), cells=[...el.querySelectorAll('i')];
  const pick=(x,y)=>{
   const c=cells.reduce((b,i)=>{if(i.classList.contains('fut'))return b;const r=i.getBoundingClientRect(),d=Math.hypot(r.left+r.width/2-x,r.top+r.height/2-y);return!b||d<b.d?{i,d}:b},null);
   if(!c||c.i.classList.contains('sel'))return;
   cells.forEach(i=>i.classList.toggle('sel',i===c.i));
   const o=D[c.i.dataset.c], parts=[...(o.sets?[`${o.names.join(' + ')}, ${o.sets} set${o.sets===1?'':'s'}`]:[]),...o.acts.map(a=>`${a.type} ${a.min} min`)];
   $('#calTip').textContent=fmtD(ymdToT(o.d))+' · '+(parts.join(' · ')||'Rest');
  };
  ChartTouch.scrub(el,{pick});
 }
 return{list,html,bind,repTargets,calendar,bindCalendar,days};
})();
