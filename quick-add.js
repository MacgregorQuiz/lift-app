'use strict';
// One tap from any tab to the things logged most often, plus the running-workout pill.
const Quick=(()=>{
 const icon=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
 const I={lift:'<path d="M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12"/>',food:'<path d="M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 3c-2 1.5-3 4-3 7v3h3zM17 13v8"/>',
  weight:'<rect x="3.5" y="4" width="17" height="16" rx="4"/><path d="M8 10a5.5 5.5 0 0 1 8 0M12 12l1.5-3"/>',move:'<circle cx="14.5" cy="4.5" r="1.8"/><path d="M7 21l3-5 1-5 4 3v6M11 11l-4 1-1 3M11 11l2-3 3 3h3"/>',screen:'<rect x="6" y="3" width="12" height="18" rx="3"/><path d="M11 18h2"/>'};
 const tile=(k,name,sub,col,wide)=>`<button data-qk="${k}" class="${wide?'wide':''}" style="--qc:${col}">${icon(I[k])}<span><b>${esc(name)}</b><small>${esc(sub)}</small></span></button>`;
 function open(){
  const t=ymd(), ft=foodTot(t), next=S.active?null:nextDay(), w=S.body.weights.find(x=>x.date===t);
  const sets=S.active?S.active.entries.flatMap(e=>e.sets):[];
  const own=S.habits.filter(h=>!h.auto);
  openSheet(`<h3>Quick add</h3><div class="qk">
   ${S.active?tile('lift','Resume workout',`${sets.filter(s=>s.done).length} of ${sets.length} sets logged`,'var(--ac)',1):tile('lift',next?'Go to today’s workout':'Set up a workout',next?shortName(next.name):'Choose a program first','var(--ac)',1)}
   ${tile('food','Food',`${fmtN(ft.p)} of ${S.goals.protein} g protein`,'var(--orange)')}${tile('weight','Weigh-in',w?r1(w.lb)+' lb today':'Not logged today','var(--sleep)')}
   ${tile('move','Activity','Cardio, sport, walks','var(--strain)')}${tile('screen','Screen time',S.screen[addDays(t,-1)]?'Yesterday logged':'Add yesterday','var(--purple)')}</div>
   ${own.length?`<div class="k" style="margin-top:20px">Habits today</div><div class="qh">${own.map(h=>`<button data-qh="${esc(h.id)}" aria-pressed="${hv(h,t)===1}">${hv(h,t)===1?'✓ ':''}${esc(h.name)}</button>`).join('')}</div>`:''}`);
  $('#sheet').onclick=ev=>{const b=ev.target.closest('button');if(!b)return;
   if(b.dataset.qh){const h=S.habits.find(x=>x.id===b.dataset.qh);if(!h)return;toggleHabit(h,ymd());const on=hv(h,ymd())===1;b.setAttribute('aria-pressed',on);b.textContent=(on?'✓ ':'')+h.name;if(on)stackDone(h.stack);return refresh()}
   const k=b.dataset.qk;
   if(k==='lift')go(S.active?'workout':next?'home':'program');
   if(k==='food')foodSheet(refresh);if(k==='weight')weighSheet();if(k==='move')actSheet(refresh);if(k==='screen')screenSheet(refresh)};
 }
 // Redraw the tab underneath, unless it holds typed values that a redraw would throw away.
 const typed=e=>e.matches('select')?e.selectedIndex!==Math.max(0,[...e.options].findIndex(o=>o.defaultSelected)):/^(checkbox|radio)$/.test(e.type)?e.checked!==e.defaultChecked:e.type!=='file'&&e.value!==e.defaultValue;
 function refresh(){if(view==='workout'||[...document.querySelectorAll('#view :is(input,textarea,select)')].some(typed))return;const y=scrollY;render();scrollTo(0,y)}
 function weighSheet(){
  const t=ymd(), entry=()=>S.body.weights.find(w=>w.date===t), today=entry(), was=JSON.stringify(today), last=weightSeries().at(-1), start=today?.lb??last?.lb??175;
  openSheet(`<h3>Weigh-in</h3><div class="mu sm" style="margin-top:4px">${today?'Updates today’s entry.':last?`Last: ${r1(last.lb)} lb · ${fmtD(ymdToT(last.date))}`:'Your first entry.'}</div>
   <div class="bigstep"><button data-qw="-0.2" aria-label="Less">−</button><input id="qwIn" inputmode="decimal" aria-label="Weight in pounds" value="${r1(start)}"><button data-qw="0.2" aria-label="More">+</button></div>
   <div class="mu sm" style="text-align:center;margin:-6px 0 14px">lb</div><button class="big" id="qwSave">Save weigh-in</button>`);
  $('#sheet').onclick=ev=>{const b=ev.target.closest('button');if(!b)return;const i=$('#qwIn');
   if(b.dataset.qw)i.value=r1(Math.max(50,(+i.value||start)+ +b.dataset.qw));
   if(b.id==='qwSave'){
    // a sync or midnight can pass while this is open; never overwrite what wasn't shown
    if(ymd()!==t||JSON.stringify(entry())!==was){weighSheet();return toast('Today’s entry changed. Check it, then save.')}
    if(!logWeight(+i.value))return toast('Enter a weight between 50 and 500 lb');closeSheet();refresh();toast(r1(+i.value)+' lb saved')}};
 }
 // ---- workout in progress, shown while you are on another tab ----
 function live(){
  const el=$('#live'), W=S.active, show=!!W&&view!=='workout';
  el.hidden=!show;if(!show)return;
  const sets=W.entries.flatMap(e=>e.sets), min=Math.max(0,Math.floor((Date.now()-W.date)/6e4));
  el.querySelector('b').textContent=shortName(W.dayName||'Workout');
  el.querySelector('span').textContent=`${sets.filter(s=>s.done).length}/${sets.length} sets · ${min>=60?Math.floor(min/60)+'h '+min%60+'m':min+' min'}`;
 }
 $('#quick').onclick=open;$('#live').onclick=()=>go('workout');
 setInterval(()=>{if(storageReady&&document.visibilityState==='visible')live()},15e3);
 return{open,weighSheet,live};
})();
