'use strict';
// History as a compact log grouped by week, plus a per-exercise history sheet.
const WLog=(()=>{
 let open=new Set();
 const est=s=>e1rm(+s.w,+s.r);
 function stats(w){let sets=0,vol=0;for(const e of w.entries)for(const x of e.sets){sets++;vol+=volumeOf(e,x)}
  let prs=0;for(const e of w.entries){if(!e.sets.length)continue;const prev=bestE1(e,w.id);if(prev>0&&Math.max(...e.sets.map(est))>prev)prs++}
  return{sets,vol,prs,min:w.end?Math.max(1,Math.round((w.end-w.date)/60000)):null}}
 const wkLabel=ws=>{const t=ymd(weekStart()),d=ymd(ws);return d===t?'This week':d===addDays(t,-7)?'Last week':'Week of '+new Date(ws).toLocaleDateString(undefined,{month:'short',day:'numeric'})};
 function draw(){$('#title').textContent='Train';$('#sub').textContent='History';
  const L=[...S.sessions.map(w=>({t:w.date,w})),...S.acts.map(a=>({t:a.date,a}))].sort((x,y)=>y.t-x.t);
  if(!L.length){$('#view').innerHTML=trainSeg('history')+'<div class="card mu">Nothing logged yet.</div>';return}
  const groups=new Map();for(const it of L){const ws=weekStart(it.t);if(!groups.has(ws))groups.set(ws,[]);groups.get(ws).push(it)}
  let h=trainSeg('history')+Records.calendar();
  for(const[ws,items]of groups){const lifts=weekCount(ws);h+=`<div class="wl-wk"><span class="k">${wkLabel(ws)}</span><span class="mu sm">${lifts}/${S.goals.lifts} lifts${items.some(x=>x.a)?' · '+items.filter(x=>x.a).length+' activit'+(items.filter(x=>x.a).length>1?'ies':'y'):''}</span></div><div class="card wl-card">`;
   for(const{w,a}of items){if(a){h+=`<div class="wl-row" data-aid="${a.id}"><div class="wl-main"><b>${esc(a.type)}</b><small>${fmtD(a.date)} · ${actLine(a)}</small></div><button class="mini danger del" aria-label="Delete activity">✕</button></div>`;continue}
    const s=stats(w),isOpen=open.has(w.id);
    h+=`<div class="wl-row ${isOpen?'open':''}" data-id="${w.id}"><button class="wl-main wl-tog"><b>${esc(w.dayName)}${s.prs?` <span class="badge">${s.prs} PR${s.prs>1?'s':''}</span>`:''}</b><small>${fmtD(w.date)}${s.min?' · '+s.min+' min':''} · ${s.sets} sets · ${fmtN(s.vol)} lb</small></button><span class="wl-chev">${isOpen?'▾':'▸'}</span></div>`;
    if(isOpen)h+=`<div class="wl-detail" data-id="${w.id}">${w.entries.filter(e=>e.sets.length).map(e=>`<button class="wl-ex" data-exh="${w.entries.indexOf(e)}"><span>${esc(e.name)}</span><span class="num">${e.sets.map(x=>x.w+'×'+x.r).join('  ')}</span></button>${e.notes?`<div class="mu sm wl-note">${esc(e.notes)}</div>`:''}`).join('')}<div class="row" style="margin-top:10px"><button class="ed" style="flex:1">Edit</button><button class="danger del" style="flex:1">Delete</button></div></div>`}
   h+='</div>'}
  $('#view').innerHTML=h;Records.bindCalendar();
  $('#view').onclick=ev=>{const row=ev.target.closest('[data-aid]');if(row){if(ev.target.closest('.del')&&confirm('Delete this activity?')){S.acts=S.acts.filter(x=>x.id!==row.dataset.aid);save();draw()}return}
   const ex=ev.target.closest('[data-exh]');if(ex){const e=S.sessions.find(x=>x.id===ex.closest('[data-id]').dataset.id)?.entries[ex.dataset.exh];if(e)sheet(e);return}
   const r=ev.target.closest('[data-id]');if(!r)return;const w=S.sessions.find(x=>x.id===r.dataset.id);if(!w)return;
   if(ev.target.closest('.wl-tog')){open.has(w.id)?open.delete(w.id):open.add(w.id);const y=scrollY;draw();scrollTo(0,y);return}
   if(ev.target.closest('.del')){if(confirm('Delete this workout?')){S.sessions=S.sessions.filter(x=>x!==w);save();draw()}return}
   if(ev.target.closest('.ed')){const cp=JSON.parse(JSON.stringify(w));cp.entries.forEach(e=>e.sets.forEach(s=>s.done=true));view='workout';editSess=cp;render()}}}
 // every logged session for one exercise (same equipment setup), newest first
 function sheet(e){const all=hist(e).slice().reverse(),pts=all.slice(0,12).reverse().map(h=>Math.max(...h.sets.map(est)));
  const best=all.length?Math.max(...all.flatMap(h=>h.sets.map(est))):0;
  const comparable=TrainingCoach.comparableLoad(e,all),spark=comparable&&pts.length>1?(()=>{const a=Math.min(...pts),b=Math.max(...pts),r=b-a||1;return`<svg class="wl-spark" viewBox="0 0 100 30" preserveAspectRatio="none"><polyline points="${pts.map((v,i)=>r1(i/(pts.length-1)*100)+','+r1(27-(v-a)/r*24)).join(' ')}" fill="none" stroke="var(--ac)" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`})():'';
  openSheet(`<h3>${esc(e.name)}</h3><div class="mu sm">${esc(equipmentLabel(e))}</div>
  ${all.length?`<div class="row sp" style="margin-top:12px">${comparable?`<div><div class="k">Best est. 1RM</div><div class="stat">${r1(best)}<span class="mu sm"> lb</span></div></div>`:'<span class="mu sm">Manual progression</span>'}<div style="text-align:right"><div class="k">Sessions</div><div class="stat">${all.length}</div></div></div>${spark}${comparable?Records.repTargets(e,best):''}
  <div class="plist" style="max-height:52vh">${all.slice(0,20).map(h=>{const top=Math.max(...h.sets.map(est));return`<div class="kv"><span>${fmtD(h.date)}${comparable&&top>=best-1e-9?' <span class="badge">best</span>':''}</span><span class="num" style="color:var(--tx)">${h.sets.map(x=>x.w+'×'+x.r).join('  ')}</span></div>`}).join('')}</div>`
  :'<div class="mu sm" style="margin-top:12px">No logged sessions for this exercise and setup yet.</div>'}
  <button class="big" id="whOk" style="margin-top:14px">Close</button>`);$('#whOk').onclick=closeSheet}
 return{render:draw,sheet,stats}
})();
