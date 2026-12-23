'use strict';
// Vitals graphics: tile area charts with your normal range, a full-size interactive detail chart,
// previous-period overlay, weekday pattern, and tappable recovery bars.
const VC=(()=>{
 const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
 const sd=a=>{const m=mean(a);return a.length>1?Math.sqrt(mean(a.map(x=>(x-m)**2))):0};
 const val=(key,d)=>{const x=H.days.find(q=>q.date===d);return x&&metricValue(x,key)!==null?x[key]:null};
 // daily values, or weekly averages for long ranges
 function series(key,lo,n){const days=[...Array(n)].map((_,i)=>addDays(lo,i));if(n<=90)return days.map(d=>({d,v:val(key,d)}));
  const out=[];for(let i=0;i<n;i+=7){const w=days.slice(i,i+7),vs=w.map(d=>val(key,d)).filter(v=>v!==null);out.push({d:w[0],v:vs.length?mean(vs):null})}return out}
 // your normal: mean ± 1 SD over the 90 days before today
 function normal(key){const lo=addDays(ymd(),-90),v=H.days.filter(x=>x.date>=lo&&metricValue(x,key)!==null).map(x=>x[key]);return v.length>=7?{m:mean(v),lo:mean(v)-sd(v),hi:mean(v)+sd(v)}:null}
 const pathOf=(pts,X,Y)=>{let p='',on=false;pts.forEach((q,i)=>{if(q.v===null)return;p+=(on?'L':'M')+X(i).toFixed(1)+' '+Y(q.v).toFixed(1);on=true});return p};
 const TD={}; // per-tile chart data for hover/touch
 const uid=()=>'g'+Math.random().toString(36).slice(2,8);
 // compact tile chart, stretched to its tile. Dots are round line caps, which never stretch.
 const spot=(x,y)=>`M${x.toFixed(1)} ${y.toFixed(1)}h.01`;
 function tile(key,col,lo,n){const pts=series(key,lo,n),vs=pts.filter(p=>p.v!==null).map(p=>p.v);if(vs.length<2)return'<div class="spk mu sm">'+(vs.length?'1 reading':'no readings')+'</div>';
  const nm=normal(key),all=vs.concat(nm?[nm.lo,nm.hi]:[]);let a=Math.min(...all),b=Math.max(...all);if(a===b){a-=1;b+=1}const pad=(b-a)*.12;a-=pad;b+=pad;
  const W=150,Hh=40,X=i=>pts.length===1?W/2:i/(pts.length-1)*W,Y=v=>Hh-2-(v-a)/(b-a)*(Hh-4);const line=pathOf(pts,X,Y),id=uid();TD[key]={pts,X,Y,weekly:n>90};
  const li=pts.map(p=>p.v).lastIndexOf(vs[vs.length-1]),fi=pts.findIndex(p=>p.v!==null);
  return`<svg class="vt-chart" viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${col};stop-opacity:.35"/><stop offset="1" style="stop-color:${col};stop-opacity:0"/></linearGradient></defs>
   ${nm?`<rect x="0" y="${Y(nm.hi).toFixed(1)}" width="${W}" height="${Math.max(1,Y(nm.lo)-Y(nm.hi)).toFixed(1)}" fill="rgba(255,240,212,.06)"/>`:''}
   <path d="${line} L${X(li).toFixed(1)} ${Hh} L${X(fi).toFixed(1)} ${Hh} Z" fill="url(#${id})"/><path d="${line}" fill="none" style="stroke:${col}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
   <g fill="none" stroke-linecap="round"><path d="${spot(X(li),Y(vs[vs.length-1]))}" stroke="#1e1810" stroke-width="9" vector-effect="non-scaling-stroke"/><path d="${spot(X(li),Y(vs[vs.length-1]))}" style="stroke:${col}" stroke-width="6.5" vector-effect="non-scaling-stroke"/></g>
   <line class="vt-cl" x1="0" x2="0" y1="0" y2="${Hh}" stroke="#fff" stroke-opacity=".6" stroke-width="1" vector-effect="non-scaling-stroke" visibility="hidden"/><path class="vt-cd" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" vector-effect="non-scaling-stroke" visibility="hidden"/></svg>`}
 // weekday averages (Mon..Sun) over the range
 function weekdays(key,lo,n){const b=[...Array(7)].map(()=>[]);for(let i=0;i<n;i++){const d=addDays(lo,i),v=val(key,d);if(v!==null)b[(new Date(ymdToT(d)).getDay()+6)%7].push(v)}return b.map(mean)}
 const WDN=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],WDL=['Mondays','Tuesdays','Wednesdays','Thursdays','Fridays','Saturdays','Sundays'];
 function detail(m,n){const[key,label,unit,dp,dir,grp]=m,col=GCOL[grp]||'var(--ac)',t=ymd();n=n||vRange;
  const first=H.days.length?H.days[0].date:t;let lo=addDays(t,-n+1);const plo=addDays(lo,-n);
  const cur=series(key,lo,n),prev=series(key,plo,n),f=v=>v===null?'—':(dp?r1(v):fmtN(v)),vs=cur.filter(p=>p.v!==null).map(p=>p.v),pvs=prev.filter(p=>p.v!==null).map(p=>p.v);
  const daily=[...Array(n)].map((_,i)=>val(key,addDays(lo,i))).filter(v=>v!==null),last=[...H.days].reverse().find(x=>metricValue(x,key)!==null);
  const nm=normal(key),avgC=mean(daily),avgP=mean([...Array(n)].map((_,i)=>val(key,addDays(plo,i))).filter(v=>v!==null));
  // chart geometry
  const W=340,Hh=190,L=34,R=8,T=14,B=22,all=vs.concat(pvs,nm?[nm.lo,nm.hi]:[]);let a=all.length?Math.min(...all):0,b=all.length?Math.max(...all):1;if(a===b){a-=1;b+=1}const pad=(b-a)*.1;a-=pad;b+=pad;
  const X=i=>L+(cur.length===1?0:i/(cur.length-1)*(W-L-R)),Y=v=>T+(1-(v-a)/(b-a))*(Hh-T-B),ticks=[a+(b-a)*.15,(a+b)/2,b-(b-a)*.15];
  const dl=d=>new Date(ymdToT(d)).toLocaleDateString(undefined,{month:'short',day:'numeric'});
  const wd=n>=28?weekdays(key,lo,n):null,wv=wd?wd.filter(v=>v!==null):[],hiI=wd&&wv.length>=5?wd.indexOf(Math.max(...wv)):-1,loI=wd&&wv.length>=5?wd.indexOf(Math.min(...wv)):-1;
  const better=dir>0?hiI:loI,worse=dir>0?loI:hiI;
  const ch=avgC!==null&&avgP?(avgC-avgP)/avgP*100:null,good=ch===null||dir===0?null:(ch>0)===(dir>0);
  openSheet(`<div class="row sp"><div><div class="k" style="color:${col}">${esc(grp)}</div><h3 style="margin-top:2px">${esc(label)}</h3></div><div class="seg tiny vd-range">${VRANGES.map(([v,l])=>`<button data-vdr="${v}" class="${v===n?'on':''}">${l}</button>`).join('')}</div></div>
  <div class="vd-head"><div><div class="stat">${f(avgC)}<small> ${esc(unit)}</small></div><div class="mu sm">${VRANGES.find(r=>r[0]===n)[1]} average</div></div>${ch===null?'':`<span class="vd-pill ${good===null?'':good?'up':'dn'}">${ch>0?'▲':'▼'} ${Math.abs(ch).toFixed(Math.abs(ch)<10?1:0)}% vs previous ${VRANGES.find(r=>r[0]===n)[1]}</span>`}</div>
  <div class="vd-chart"><div class="vd-tip" id="vdTip">${last?`Latest ${f(last[key])} ${esc(unit)} · ${dl(last.date)}`:''}</div>
  <div class="vd-bub" id="vdBub" hidden></div><svg viewBox="0 0 ${W} ${Hh}" id="vdSvg">
   ${nm?`<rect x="${L}" y="${Y(nm.hi).toFixed(1)}" width="${W-L-R}" height="${Math.max(1,Y(nm.lo)-Y(nm.hi)).toFixed(1)}" fill="rgba(255,240,212,.06)" rx="3"/>`:''}
   ${ticks.map(v=>`<line x1="${L}" x2="${W-R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="rgba(255,240,212,.06)"/><text x="${L-6}" y="${(Y(v)+3.5).toFixed(1)}" text-anchor="end" class="vd-ax">${f(v)}</text>`).join('')}
   <path d="${pathOf(prev,X,Y)}" fill="none" stroke="rgba(255,240,212,.28)" stroke-width="1.5" stroke-dasharray="3 3"/>
   ${avgC!==null?`<line x1="${L}" x2="${W-R}" y1="${Y(avgC).toFixed(1)}" y2="${Y(avgC).toFixed(1)}" style="stroke:${col}" stroke-opacity=".5" stroke-dasharray="1 4" stroke-linecap="round" stroke-width="1.5"/>`:''}
   <path d="${pathOf(cur,X,Y)}" fill="none" style="stroke:${col}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
   ${cur.map((p,i)=>p.v===null||cur.length>45?'':`<circle cx="${X(i).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="2.2" style="fill:${col}"/>`).join('')}
   ${[0,Math.floor((cur.length-1)/2),cur.length-1].map((i,k)=>`<text x="${X(i).toFixed(1)}" y="${Hh-6}" text-anchor="${['start','middle','end'][k]}" class="vd-ax">${dl(cur[i].d)}</text>`).join('')}
   <line id="vdCur" x1="0" x2="0" y1="${T}" y2="${Hh-B}" stroke="#fff" stroke-opacity=".5" visibility="hidden"/><circle id="vdDot" r="4" style="fill:${col}" stroke="#1e1810" stroke-width="2" visibility="hidden"/>
   <rect id="vdHit" x="${L}" y="0" width="${W-L-R}" height="${Hh}" fill="transparent"/></svg></div>
  <div class="vd-legend"><span><i style="background:${col}"></i>this ${VRANGES.find(r=>r[0]===n)[1]}</span><span><i class="dash"></i>previous</span>${nm?'<span><i class="band"></i>your normal</span>':''}<span class="mu">${n>90?'weekly averages · ':''}touch or hover the chart</span></div>
  <div class="vd-stats">${[['Low',daily.length?Math.min(...daily):null],['Average',avgC],['High',daily.length?Math.max(...daily):null],['Latest',last?last[key]:null]].map(([l,v])=>`<div><div class="k">${l}</div><b>${f(v)}</b></div>`).join('')}</div>
  ${nm?`<div class="mu sm" style="margin-top:8px">Your normal (90 days): ${f(nm.lo)}–${f(nm.hi)} ${esc(unit)}. ${daily.length?`${daily.filter(v=>v>=nm.lo&&v<=nm.hi).length} of ${daily.length} days in range.`:''}</div>`:''}
  ${wd&&wv.length>=5?`<div class="k" style="margin-top:16px">By day of week</div><div class="vd-wd">${wd.map((v,i)=>{const mn=Math.min(...wv),mx=Math.max(...wv),h=v===null?0:12+(mx===mn?50:(v-mn)/(mx-mn)*88);return`<div><i style="height:${h}%;background:${i===better?'var(--good)':i===worse?'var(--bad)':col};opacity:${i===better||i===worse?1:.45}"></i><span>${WDN[i][0]}</span></div>`}).join('')}</div>
   ${dir!==0&&better>=0&&better!==worse?`<div class="mu sm">Best on ${WDL[better]} (${f(wd[better])}), weakest on ${WDL[worse]} (${f(wd[worse])}).</div>`:''}`:''}
  ${first>lo?`<div class="mu sm" style="margin-top:8px">History starts ${dl(first)}.</div>`:''}
  <button class="big" id="vdOk" style="margin-top:16px">Done</button>`);
  $('#vdOk').onclick=closeSheet;$('#sheet').querySelectorAll('[data-vdr]').forEach(x=>x.onclick=()=>{vRange=+x.dataset.vdr;detail(m,vRange);if(view==='vitals'){const y=scrollY;vitals();scrollTo(0,y)}});
  // read any point: hover with a mouse, touch or slide with a finger; the bubble stays where you leave it
  const svg=$('#vdSvg'),tip=$('#vdTip'),cl=$('#vdCur'),dot=$('#vdDot'),bub=$('#vdBub'),vals=cur.map(p=>p.v);
  const show=cx=>{const r=svg.getBoundingClientRect(),x=(cx-r.left)/r.width*W;let i=Math.round((x-L)/((W-L-R)/Math.max(1,cur.length-1)));i=Math.max(0,Math.min(cur.length-1,i));
   const j=ChartTouch.nearest(vals,i);if(j<0)return;const p=cur[j];
   cl.setAttribute('x1',X(j));cl.setAttribute('x2',X(j));cl.setAttribute('visibility','visible');dot.setAttribute('cx',X(j));dot.setAttribute('cy',Y(p.v));dot.setAttribute('visibility','visible');
   const pv=prev[j]&&prev[j].v,dt=new Date(ymdToT(p.d)).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
   bub.innerHTML=`<b>${f(p.v)} ${esc(unit)}</b><span>${n>90?'week of ':''}${dt}</span>${pv!=null?`<em>previous ${f(pv)}</em>`:''}`;
   bub.style.left=Math.max(14,Math.min(86,X(j)/W*100))+'%';bub.style.top=(Y(p.v)/Hh*100)+'%';bub.classList.toggle('below',Y(p.v)/Hh<.35);bub.hidden=false;
   tip.innerHTML=`<b>${f(p.v)} ${esc(unit)}</b> · ${n>90?'week of ':''}${dt}${pv!=null?` <span class="mu">· previous ${f(pv)}</span>`:''}`};
  ChartTouch.scrub($('#vdHit'),{pick:show})}
 // recovery bars: date labels + tap a bar for that day
 function recBars(clo,cn,bars){const band=v=>v>=67?'var(--good)':v>=34?'var(--warn)':'var(--bad)',dl=d=>new Date(ymdToT(d)).toLocaleDateString(undefined,{month:'short',day:'numeric'});
  return`<div class="rbars">${bars.map((x,i)=>`<i data-rb="${i}" style="height:${x.v===null?0:x.v}%;background:${x.v===null?'none':band(x.v)}"></i>`).join('')}</div>
  <div class="rb-ax"><span>${dl(bars[0].d)}</span><span>${dl(bars[Math.floor((bars.length-1)/2)].d)}</span><span>${dl(bars[bars.length-1].d)}</span></div><div class="rb-tip" id="rbTip">Tap a bar for that ${cn>90?'week':'day'}.</div>`}
 function recTip(bars,cn,i){const x=bars[i];if(!x)return;const el=$('#rbTip');if(!el)return;if(x.v===null){el.textContent='No score for that '+(cn>90?'week':'day')+'.';return}
  const r=cn>90?null:recovery(x.d),sr=cn>90?null:sleepRec(x.d);document.querySelectorAll('.rbars i').forEach((b,k)=>b.classList.toggle('sel',k===i));
  el.innerHTML=`<b>${Math.round(x.v)}%</b> · ${cn>90?'week of ':''}${new Date(ymdToT(x.d)).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})}${r?` <span class="mu">· HRV ${r.hrv?Math.round(r.hrv.v):'—'} · RHR ${r.rhr?Math.round(r.rhr.v):'—'} · sleep ${sr&&sr.hours!==null?hm(sr.hours):'—'}</span>`:''}`}

 function bind(V,list,bars,cn){
  V.querySelectorAll('.vt[data-vk]').forEach(el=>{const key=el.dataset.vk,d=TD[key],m=list.find(x=>x[0]===key);const svg=el.querySelector('.vt-chart');if(!d||!svg||!m)return;
   const foot=el.querySelector('.vt-foot'),orig=foot.innerHTML,cl=svg.querySelector('.vt-cl'),cd=svg.querySelector('.vt-cd'),vals=d.pts.map(p=>p.v),f=v=>m[3]?r1(v):fmtN(v);
   ChartTouch.scrub(el,{tapToOpen:true,onTap:()=>detail(m),pick:cx=>{const r=svg.getBoundingClientRect();if(!r.width)return;let i=Math.round(Math.max(0,Math.min(1,(cx-r.left)/r.width))*(vals.length-1));i=ChartTouch.nearest(vals,i);if(i<0)return;
     const p=d.pts[i];cl.setAttribute('x1',d.X(i));cl.setAttribute('x2',d.X(i));cl.setAttribute('visibility','visible');cd.setAttribute('d',spot(d.X(i),d.Y(p.v)));cd.setAttribute('visibility','visible');
     foot.innerHTML=`<span style="color:var(--tx)">${d.weekly?'wk of ':''}${new Date(ymdToT(p.d)).toLocaleDateString(undefined,{month:'short',day:'numeric'})}</span><b style="color:var(--tx)">${f(p.v)} ${esc(m[2])}</b>`},
    leave:()=>{foot.innerHTML=orig;cl.setAttribute('visibility','hidden');cd.setAttribute('visibility','hidden')}})});
  const rb=V.querySelector('.rbars');if(rb&&bars)ChartTouch.scrub(rb,{pick:cx=>{const i=Math.min(bars.length-1,Math.floor(ChartTouch.frac(rb,cx)*bars.length));recTip(bars,cn,i)}})}
 return{tile,detail,recBars,recTip,series,normal,bind}
})();
