'use strict';
// Screens for telling Lift which weights your gym has (the rules are in gear.js).
const GymSetup=(()=>{
 const gear=()=>Gear.clean(S.settings.gear);
 const chips=(list,on,attr)=>list.map(v=>`<button type="button" class="pill gw ${on.has(v)?'on':''}" data-${attr}="${v}" aria-pressed="${on.has(v)}">${v}</button>`).join('');
 const span=m=>`${m.from}${m.top?'–'+m.top:'+'} lb in steps of ${m.step}`;
 function summary(){
  const g=gear(), n=Object.keys(g.machines).length, out=[];
  if(g.db.length)out.push(`Dumbbells ${g.db[0]}–${g.db.at(-1)} lb`);
  if(g.plates.length)out.push(`Plates from ${g.plates.at(-1)} lb`);
  if(n)out.push(`${n} machine${n===1?'':'s'}`);
  return out.join(' · ');
 }
 // Save new weights and bring the workout in progress into line, leaving logged sets and typed weights alone.
 function apply(next){
  const W=S.active, ask=e=>target({...e,sets:Math.max(1,e.sets.length)},W.id);
  const before=W?W.entries.map(ask):[];
  S.settings.gear=next;save();
  if(W){W.entries.forEach((e,i)=>{
    const t=ask(e), l=gymLoads(e), fresh=!e.sets.some(s=>s.done);
    // lifts Lift doesn't set weights for, such as assisted ones, are left as they are
    if(!l||e.autoLoadProgression===false||t.status==='manual'||t.status==='equipment-review'||ExerciseGuidance.isAssistance(e)||ExerciseGuidance.isAssistance({notes:t.last?.notes}))return;
    e.sets.forEach((s,k)=>{
     if(s.done||Object.hasOwn(s,'fromWeight'))return;
     const was=before[i].sets[k];
     if(fresh&&s.w===was?.w&&s.r===was?.r){s.w=t.sets[k].w;s.r=t.sets[k].r}
     else if(s.w>0&&!l.has(s.w))s.w=l.fit(s.w)??s.w;
    });
   });save()}
 }
 const redraw=()=>{const y=scrollY;render();scrollTo(0,y)};

 function sheet(){
  const from=S, g=gear(), db=new Set(g.db), plates=new Set(g.plates), machines={...g.machines};
  const extra=()=>[...new Set([...Gear.SIZES,...db])].sort((a,b)=>a-b);
  openSheet(`<h3>Your gym’s weights</h3><p class="mu sm">Tap what your gym has. Targets, warm-ups and the − / + buttons then only use weights you can load. Leave a section empty to keep it as it is now.</p>
   <h4 class="gw-h">Dumbbells <span class="mu sm">lb each</span></h4>
   <div class="row wrap gw-fill"><button type="button" class="mini" data-fill="50">5–50 by 5</button><button type="button" class="mini" data-fill="100">5–100 by 5</button><button type="button" class="mini" data-fill="small">+ 2.5 steps to 25</button><button type="button" class="mini" data-fill="0">Clear</button></div>
   <div class="gw-grid" id="gwDb"></div>
   <div class="row gw-add"><input id="gwSize" inputmode="decimal" placeholder="Another size" aria-label="Another dumbbell size in lb"><button type="button" id="gwAdd">Add</button></div>
   <h4 class="gw-h">Barbell plates</h4>
   <div class="row wrap gw-fill"><button type="button" class="mini" data-plates-fill="1">Standard set</button><button type="button" class="mini" data-plates-fill="">Clear</button></div>
   <div class="gw-grid" id="gwPl"></div><p class="mu sm" id="gwJump"></p>
   <div class="f gw-two"><label>Barbell weighs<input id="gwBar" inputmode="decimal" value="${g.bar}"></label><label>EZ bar weighs<input id="gwEz" inputmode="decimal" value="${g.ez}"></label></div>
   <h4 class="gw-h">Machines and cables</h4><div id="gwMc"></div>
   <button type="button" class="big" id="gwSave" style="margin-top:18px">Save</button>`);
  const sh=$('#sheet');
  const jump=()=>{$('#gwJump').textContent=plates.size?`Smallest jump on the bar: ${Math.min(...plates)*2} lb.`:''};
  const draw=()=>{
   $('#gwDb').innerHTML=chips(extra(),db,'db');$('#gwPl').innerHTML=chips(Gear.PLATES,plates,'pl');
   jump();
   const list=Object.entries(machines);
   $('#gwMc').innerHTML=(list.length?list.map(([k,m],i)=>`<div class="row sp gw-mc"><span><b>${esc(m.name||'Machine')}</b><small class="mu">${esc(span(m))}</small></span><button type="button" class="mini" data-mx="${i}" aria-label="Remove ${esc(m.name||'machine')}">Remove</button></div>`).join(''):'')+
    `<p class="mu sm">Each machine is different, so set them one at a time: during a workout, tap <b>Weights</b> on that exercise.</p>`;
  };
  draw();
  sh.onclick=ev=>{const b=ev.target.closest('button');if(!b)return;const d=b.dataset;
   // a tapped size is updated in place, so keyboard focus stays on it
   const flip=(set,v)=>{const on=!set.has(v);on?set.add(v):set.delete(v);b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);jump()};
   if(d.db)return flip(db,+d.db);
   if(d.pl)return flip(plates,+d.pl);
   if(d.fill!==undefined){if(d.fill==='small')Gear.SIZES.filter(v=>v<=25).forEach(v=>db.add(v));else{db.clear();for(let v=5;v<=+d.fill;v+=5)db.add(v)}}
   else if(d.platesFill!==undefined){plates.clear();if(d.platesFill)[45,35,25,10,5,2.5].forEach(v=>plates.add(v))}
   else if(d.mx!==undefined)delete machines[Object.keys(machines)[+d.mx]];
   else if(b.id==='gwAdd'){const v=Gear.clean({db:[$('#gwSize').value]}).db[0];if(!v)return toast('Enter a weight in lb');db.add(v);$('#gwSize').value=''}
   else if(b.id==='gwSave'){
    for(const[id,n]of[['gwBar','barbell'],['gwEz','EZ bar']]){const v=+$('#'+id).value;if(!(v>0&&v<=100))return toast(`Check what the ${n} weighs`)}
    if(S!==from){toast('Newer data arrived from your other device. Check these again.');return sheet()}
    apply(Gear.clean({db:[...db],plates:[...plates],bar:$('#gwBar').value,ez:$('#gwEz').value,machines}));closeSheet();redraw();return toast('Your gym’s weights are saved');
   }else return;
   draw();if(d.mx!==undefined)($('#gwMc button')||$('#gwSave')).focus()};
 }

 // one machine or cable station, opened while standing at it
 function machine(e){
  const g=gear(), key=TrainingCoach.key(e), had=g.machines[key], m=had||{from:'',step:'',top:''};
  openSheet(`<h3>Weights on this machine</h3><p class="mu sm">${esc(e.name)}. Read them off the stack. If it has a small add-on weight, use that as the step.</p>
   <div class="f"><label>Lightest<input id="mcFrom" inputmode="decimal" value="${m.from}" placeholder="10"></label><label>Goes up by<input id="mcStep" inputmode="decimal" value="${m.step}" placeholder="10"></label><label>Heaviest<input id="mcTop" inputmode="decimal" value="${m.top||''}" placeholder="Optional"></label></div>
   <div class="row wrap gw-fill" style="margin-top:10px">${[5,10,15,20].map(v=>`<button type="button" class="mini" data-step="${v}">By ${v}</button>`).join('')}</div>
   <p class="sm" id="mcSee" role="status"></p>
   <button type="button" class="big" id="mcSave">Save for this machine</button>${had?'<button type="button" class="gm-link" id="mcOff">Remove these weights</button>':''}
   <button type="button" class="gm-link" id="mcAll">All of your gym’s weights</button>`);
  const sh=$('#sheet'), val=id=>$('#'+id).value.trim();
  // blank "Lightest" means the stack starts at one step
  const read=()=>{const step=val('mcStep'),raw={name:e.name+(e.variant?' · '+e.variant:''),from:val('mcFrom')||step,step,top:val('mcTop')};
   if(val('mcTop')&&!(+val('mcTop')>0))return null;return Gear.clean({machines:{[key]:raw}}).machines[key]||null};
  const draw=()=>{const r=read(),l=r&&Gear.loads(e,{machines:{[key]:r}}).list;
   $('#mcSee').textContent=l?`${l.slice(0,5).join(', ')}${l.length>5?' …':''}${r.top&&l.length>5?' '+l.at(-1):''} lb`:'Enter what each step adds.'};
  draw();sh.oninput=draw;
  sh.onclick=ev=>{const b=ev.target.closest('button');if(!b)return;
   if(b.dataset.step){$('#mcStep').value=b.dataset.step;return draw()}
   if(b.id==='mcAll')return sheet();
   if(b.id!=='mcSave'&&b.id!=='mcOff')return;
   const next=gear();
   if(b.id==='mcOff')delete next.machines[key];else{const r=read();if(!r)return toast('Check those weights');next.machines[key]=r}
   apply(next);closeSheet();redraw();toast(b.id==='mcOff'?'Removed':'Saved for '+e.name)};
 }
 // the button on each exercise: plates or dumbbells, or this machine's own weights
 const label=e=>Gear.kind(e)==='machine'?'Weights':'Plates';
 function open(e,w){return Gear.kind(e)==='machine'?machine(e):plateSheet(e.name,w,TrainingCoach.equipment(e))}
 return{sheet,machine,summary,label,open};
})();
