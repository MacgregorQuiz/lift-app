'use strict';
// Weekly review: one screen that grades the week across training, recovery, fuel, body and habits,
// compares it with the week before, and picks a single focus for next week.
const Review=(()=>{
 const avgOf=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
 const span=off=>{const ws=addDays(ymd(weekStart()),-7*off);return{ws,we:addDays(ws,6),days:[...Array(7)].map((_,i)=>addDays(ws,i)).filter(d=>d<=ymd())}};
 function prsIn(ss){const out=[];for(const s of ss)for(const e of s.entries){const d=e.sets.filter(x=>x.done);if(!d.length)continue;const prev=bestE1(e,s.id);const cur=Math.max(...d.map(x=>e1rm(+x.w,+x.r)));if(prev>0&&cur>prev)out.push({name:e.name,cur:r1(cur),prev:r1(prev)})}
  const best=new Map();for(const p of out)if(!best.has(p.name)||best.get(p.name).cur<p.cur)best.set(p.name,p);return[...best.values()]}
 // required sets per muscle, as recorded when each workout started; null when any workout has no such record
 function askedIn(ss){const core=WorkoutPlan.requiredSessions(ss,S.days);if(!core.length||core.some(s=>!s.asked))return null;
  const m={};for(const s of core)for(const[k,n]of Object.entries(s.asked))m[k]=(m[k]||0)+n;return m}
 function week(off){const{ws,we,days}=span(off),lo=ymdToT(ws),hi=ymdToT(addDays(we,1)),g=S.goals;
  const ss=S.sessions.filter(s=>s.date>=lo&&s.date<hi).sort((a,b)=>a.date-b.date);let sets=0,vol=0;const mus={};
  for(const s of ss)for(const e of s.entries)for(const x of e.sets)if(x.done){vol+=volumeOf(e,x);if(Recovery.hardSet(x)){sets++;mus[e.muscle||'Other']=(mus[e.muscle||'Other']||0)+1}}
  const acts=S.acts.filter(a=>a.date>=lo&&a.date<hi);
  const recs=days.map(d=>recovery(d)).filter(Boolean),sl=days.map(d=>sleepRec(d).hours).filter(x=>x!==null);
  const fd=days.filter(d=>foodDay(d).length),pro=fd.filter(d=>foodTot(d).p>=g.protein).length;
  const ser=withMA(weightSeries()),at=d=>[...ser].reverse().find(p=>p.date<=d);const w1=at(we),w0=at(addDays(ws,-1));
  const hr=weekRate(off);
  return{ws,we,n:days.length,lifts:weekCount(lo),asked:askedIn(ss),goal:g.lifts,sets,vol,mus,acts,prs:prsIn(ss),
   rec:avgOf(recs.map(r=>r.score)),recN:recs.length,green:recs.filter(r=>r.band==='g').length,red:recs.filter(r=>r.band==='r').length,
   sleep:avgOf(sl),sleepN:sl.length,sleepHit:sl.filter(h=>h>=g.sleep-.25).length,
   foodDays:fd.length,proHit:pro,kcal:avgOf(fd.map(d=>foodTot(d).k)),
   dw:w1&&w0&&w1.date>ws?w1.ma-w0.ma:null,wEnd:w1?w1.ma:null,habit:hr.p,habitPer:hr.per}}
 // a single, concrete thing to do next week, most important first
 function focus(w,partial){const g=S.goals,under=Object.entries(w.asked||{}).filter(([m,n])=>(w.mus[m]||0)<n*.75).sort((a,b)=>(w.mus[a[0]]||0)/a[1]-(w.mus[b[0]]||0)/b[1]).slice(0,2);
  if(partial&&w.lifts<w.goal){const k=w.goal-w.lifts;return['Train',`${k} more session${k>1?'s':''} by Sunday`,`You've done ${w.lifts} of ${w.goal}. ${k>1?'Book them in':'Book it in'} now so the week closes out complete.`]}
  if(partial)return['Push','Finish the week strong','Sessions are on track. Hit your protein and get to bed on time through Sunday.'];
  if(w.lifts<w.goal)return['Train',`Get all ${w.goal} sessions in`,`You made ${w.lifts} of ${w.goal}. Put next week's sessions in your calendar now (More › Reminders), and if a day falls through, do the next workout the following day rather than skipping it.`];
  if(w.sleepN>=3&&w.sleep<g.sleep-.5)return['Sleep',`Average ${hm(w.sleep)} a night`,`That's ${hm(g.sleep-w.sleep)} short of your ${g.sleep} h need each night. Lights out by ${fmtBed(g.bed)} is the single biggest lever on recovery and on how your lifts move.`];
  if(w.foodDays>=3&&w.proHit<Math.min(5,w.foodDays))return['Fuel',`Protein hit on ${w.proHit} of ${w.foodDays} logged days`,`Aim for 5 days at ${g.protein} g. The easiest fix is a shake with your first meal plus protein at every meal.`];
  if(w.foodDays<3)return['Fuel','Log what you eat on 5 days',`You logged food on ${w.foodDays} day${w.foodDays===1?'':'s'}. Without it the calorie and protein targets are guesses. Saying “chicken bowl, large” in Log food takes ten seconds.`];
  if(under.length)return['Program',`Finish your ${under.map(x=>x[0].toLowerCase()).join(' and ')} sets`,`${under.map(([m,n])=>`${m}: ${w.mus[m]||0} of ${n} planned hard sets`).join(', ')}. Do the sets already in your plan before adding anything new.`];
  const low=(w.habitPer||[]).filter(x=>x.b>=3).sort((a,b)=>a.a/a.b-b.a/b.b)[0];
  if(low&&low.a/low.b<.6)return['Habits',`Make “${low.h.name}” stick`,`Done ${low.a} of ${low.b} days. Tie it to its cue (${S.cues[low.h.stack]||'your routine'}) and don't miss twice in a row.`];
  return['Push','Earn a weight jump',`Everything is on track. Pick your two main lifts and aim to hit the top of the rep range on every set, so they're due an increase next time.`]}
 const pl=(n,u)=>n+' '+u+(Math.abs(n)===1?'':'s');
 const delta=(a,b,fmt,unit='',better=1)=>{if(a===null||b===null||b===undefined)return'';const d=a-b;if(Math.abs(d)<1e-9)return'<span class="dlt">same as last week</span>';const good=(d>0)===(better>0);const v=fmt(Math.abs(d));return`<span class="dlt ${better===0?'':good?'up':'dn'}">${d>0?'▲':'▼'} ${unit===' pts'?pl(v,'pt'):unit===' min'?v+' min':v+unit} vs last week</span>`};
 const tile=(k,v,sub)=>`<div><div class="k">${k}</div><div class="stat">${v}</div>${sub||''}</div>`;
 function open(off=ymd()===ymd(weekStart())?1:0){const w=week(off),p=week(off+1),partial=off===0&&w.n<7,f=focus(w,partial),g=S.goals;
  // an unfinished week isn't compared on totals; per-night averages still are
  const tot=(a,b,fmt,unit)=>partial?'':delta(a,b,fmt,unit);
  const rng=`${new Date(ymdToT(w.ws)).toLocaleDateString(undefined,{month:'short',day:'numeric'})} – ${new Date(ymdToT(w.we)).toLocaleDateString(undefined,{month:'short',day:'numeric'})}`;
  const grade=[w.lifts>=w.goal,w.sleepN<3||w.sleep>=g.sleep-.5,w.foodDays>=3&&w.proHit>=Math.min(5,w.foodDays),w.habit!==null&&w.habit>=70].filter(Boolean).length;
  const mus=Object.entries(w.mus).sort((a,b)=>b[1]-a[1]);
  openSheet(`<div class="row sp"><div><div class="k">Weekly review</div><h3 style="margin-top:2px">${off===0?'This week':'Last week'} · ${rng}</h3></div><div class="seg tiny" style="width:120px"><button data-rv="1" class="${off===1?'on':''}">Last</button><button data-rv="0" class="${off===0?'on':''}">This</button></div></div>
  ${off===0&&w.n<7?`<div class="mu sm" style="margin-top:4px">${w.n} of 7 days so far.</div>`:''}
  ${partial?'':`<div class="rv-score"><b>${grade}</b><span>/ 4 pillars on track</span></div>`}
  <div class="rv-focus"><span class="ctag" style="color:var(--ac)">${partial?'Rest of this week':'Focus next week'} · ${f[0]}</span><b>${esc(f[1])}</b><small>${esc(f[2])}</small></div>
  <div class="k rv-h">Training</div><div class="grid2 rv-g">${tile('Lifts',`${w.lifts}<span class="mu sm"> / ${w.goal}</span>`,tot(w.lifts,p.lifts,x=>x))}${tile('Volume',`${fmtN(w.vol)}<span class="mu sm"> lb</span>`,p.vol?tot(Math.round(w.vol/Math.max(1,p.vol)*100),100,x=>x,'%'):'')}${tile('Hard sets',w.sets,tot(w.sets,p.sets,x=>x))}${tile('Cardio & sport',w.acts.length?`${w.acts.reduce((a,x)=>a+x.min,0)}<span class="mu sm"> min</span>`:'—',w.acts.length?`<span class="dlt">${w.acts.length} session${w.acts.length>1?'s':''}</span>`:'')}</div>
  ${w.prs.length?`<div class="rv-list"><div class="mu sm">New bests · estimated 1-rep max</div>${w.prs.slice(0,5).map(x=>`<div class="kv"><span><span class="badge" style="margin:0 6px 0 0">PR</span>${esc(x.name)}</span><span>${x.cur} lb <span class="mu sm">was ${x.prev}</span></span></div>`).join('')}</div>`:'<div class="mu sm rv-list">No new bests this week.</div>'}
  ${mus.length?`<div class="rv-list">${mus.map(([m,n])=>`<div class="row" style="margin-top:6px"><span class="sm" style="width:92px">${m}</span><div class="bar"><i style="width:${Math.min(100,n/20*100)}%"></i></div><span class="num" style="width:26px;text-align:right">${n}</span></div>`).join('')}<div class="mu sm" style="margin-top:6px">Direct hard sets per muscle. Compare with your plan and recovery.</div></div>`:''}
  <div class="k rv-h">Recovery</div><div class="grid2 rv-g">${tile('Avg recovery',w.rec===null?'—':Math.round(w.rec)+'<span class="mu sm"> %</span>',w.rec!==null&&p.rec!==null?delta(Math.round(w.rec),Math.round(p.rec),x=>x,' pts'):`<span class="dlt">${w.recN} day${w.recN===1?'':'s'} tracked</span>`)}${tile('Avg sleep',w.sleep===null?'—':hm(w.sleep),w.sleep!==null&&p.sleep!==null?delta(w.sleep*60,p.sleep*60,x=>Math.round(x),' min'):'')}${tile('Nights at need',w.sleepN?`${w.sleepHit}<span class="mu sm"> / ${w.sleepN}</span>`:'—','')}${tile('Green days',w.recN?`${w.green}<span class="mu sm"> / ${w.recN}</span>`:'—',w.red?`<span class="dlt dn">${w.red} red</span>`:'')}</div>
  <div class="k rv-h">Fuel & body</div><div class="grid2 rv-g">${tile('Protein days',w.foodDays?`${w.proHit}<span class="mu sm"> / ${w.foodDays}</span>`:'—',`<span class="dlt">goal ${g.protein} g</span>`)}${tile('Avg calories',w.kcal===null?'—':fmtN(w.kcal),`<span class="dlt">goal ${fmtN(g.kcal)}</span>`)}${tile('Weight',w.wEnd===null?'—':r1(w.wEnd)+'<span class="mu sm"> lb</span>',w.dw===null?'':`<span class="dlt ${w.dw>=g.gainLo&&w.dw<=g.gainHi?'up':''}">${w.dw>=0?'+':''}${r1(w.dw)} lb · goal +${g.gainLo}–${g.gainHi}</span>`)}${tile('Habits',w.habit===null?'—':w.habit+'<span class="mu sm"> %</span>',w.habit!==null&&p.habit!==null?delta(w.habit,p.habit,x=>x,' pts'):'')}</div>
  <button class="big" id="rvOk" style="margin-top:18px">Got it</button>`);
  $('#rvOk').onclick=closeSheet;$('#sheet').querySelectorAll('[data-rv]').forEach(b=>b.onclick=()=>open(+b.dataset.rv))}
 return{open,week,focus}
})();
