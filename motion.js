'use strict';
// Presentation only: sliding selection, sheets that drag, the scrolling header and dock,
// celebration, and the glass setting. Nothing here reads or writes training data.
const Motion=(()=>{
 const root=document.documentElement, LOOK='lift.look';
 const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
 const spring=CSS.supports('transition-timing-function','linear(0,1)')?
  'linear(0,.141,.723 13%,1.017,1.121,1.161 27%,1.129 33%,1.017 43%,.975 55%,1.003 77%,1)':'cubic-bezier(.34,1.4,.64,1)';
 // ---- glass setting (this device only) ----
 const wantsSolid=()=>{try{const v=localStorage.getItem(LOOK);if(v)return v==='solid'}catch(e){}return matchMedia('(prefers-reduced-transparency:reduce)').matches};
 function look(v){if(v){try{localStorage.setItem(LOOK,v)}catch(e){}root.classList.toggle('solid',v==='solid')}return root.classList.contains('solid')?'solid':'glass'}
 root.classList.toggle('solid',wantsSolid());
 // ---- the selected lens slides from the old choice to the new one ----
 function slide(el,from){
  if(!el||!from||calm()||!el.animate)return;
  const to=el.getBoundingClientRect(),dx=from.left-to.left;
  if(!to.width||Math.abs(dx)<2)return;
  const w=from.width/to.width, stretch=1+Math.min(.35,Math.abs(dx)/900);
  el.animate([{transform:`translateX(${dx+(from.width-to.width)/2}px) scaleX(${w})`},
   {transform:`translateX(${dx*.4}px) scale(${stretch},.94)`,offset:.16,easing:spring},{transform:'none'}],
   {duration:560,pseudoElement:'::before'});
 }
 // Segmented controls are redrawn by their view, so remember where the lens was before the click.
 window.addEventListener('click',ev=>{
  const seg=ev.target.closest?.('.seg'), on=seg?.querySelector('.on');
  if(!on||!ev.target.closest('button'))return;
  const from=on.getBoundingClientRect(), at=[...document.querySelectorAll('.seg')].indexOf(seg);
  requestAnimationFrame(()=>slide(document.querySelectorAll('.seg')[at]?.querySelector('.on'),from));
 },true);
 // ---- view changes ----
 const order=['today','home','habits','health','more'];
 let tab=null, arriving;
 function arrive(next,isNew){
  const V=$('#view'), nav=[...document.querySelectorAll('#tabs button')], old=nav.find(b=>b.classList.contains('act'));
  const from=old?.getBoundingClientRect();
  nav.forEach(b=>{const on=b.dataset.v===next;b.classList.toggle('act',on);on?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current')});
  if(tab!==next){
   const d=order.indexOf(next)-order.indexOf(tab??next);
   V.style.setProperty('--dx',Math.sign(d)*22+'px');
   document.body.dataset.tab=next;tab=next;
   slide(nav.find(b=>b.dataset.v===next),from);
  }else V.style.setProperty('--dx','0px');
  document.body.classList.toggle('lifting',view==='workout');
  clearTimeout(arriving);V.classList.remove('view-in');
  if(!isNew)return;
  void V.offsetWidth;V.classList.add('view-in');
  // Later redraws of the same view must not replay the entrance.
  arriving=setTimeout(()=>V.classList.remove('view-in'),1400);
 }
 // ---- header and dock follow the scroll ----
 let lastY=0;
 addEventListener('scroll',()=>{
  if(root.classList.contains('lock'))return;
  const y=Math.max(0,scrollY), end=y+innerHeight>root.scrollHeight-40;
  document.body.classList.toggle('scrolled',y>10);
  if(Math.abs(y-lastY)<8)return;
  document.body.classList.toggle('tucked',y>lastY&&y>90&&!end);
  lastY=y;
 },{passive:true});
 // ---- sheets ----
 let returnTo=null;
 const behind=off=>['#top','#view','#dock'].forEach(q=>{$(q).inert=off});
 function sheetIn(sh){
  if(!returnTo?.isConnected)returnTo=document.activeElement;
  sh.setAttribute('role','dialog');sh.setAttribute('aria-modal','true');sh.tabIndex=-1;
  const h=sh.querySelector('h1,h3');if(h)sh.setAttribute('aria-label',h.textContent);
  sh.focus({preventScroll:true});behind(true);
  const grab=sh.querySelector('.grab'), dismiss=()=>$('#sbg')?.click();
  let y0=null,dy=0,t0=0,dragged=false;
  grab.onpointerdown=ev=>{y0=ev.clientY;dy=0;t0=performance.now();dragged=false;grab.setPointerCapture(ev.pointerId);sh.style.transition='none'};
  grab.onpointermove=ev=>{if(y0===null)return;dy=ev.clientY-y0;if(Math.abs(dy)>5)dragged=true;
   sh.style.transform=`translateY(${dy>0?dy:dy/8}px)`;
   const bg=$('#sbg');if(bg)bg.style.opacity=Math.max(.2,1-Math.max(0,dy)/sh.offsetHeight)};
  const end=cancel=>{if(y0===null)return;const v=dy/Math.max(1,performance.now()-t0);y0=null;
   if(!cancel&&dragged&&(dy>110||(dy>30&&v>.55)))return dismiss();
   sh.style.transition='transform .5s '+spring;sh.style.transform='';const bg=$('#sbg');if(bg)bg.style.opacity=''};
  grab.onpointerup=()=>end(false);grab.onpointercancel=()=>end(true);
  grab.onclick=ev=>{ev.stopPropagation();if(!dragged)dismiss()};
 }
 // The ids go first, so the rest of the app sees the sheet as closed immediately.
 function sheetOut(sh,bg){
  behind(false);
  for(const el of [sh,bg]){
   if(!el)continue;
   el.removeAttribute('id');el.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));
   if(calm()){el.remove();continue}
   el.inert=true;
   if(el===sh&&el.style.transform){el.style.transition='transform .24s ease-in';el.style.animation='none';el.style.transform='translateY(105%)'}
   el.classList.add('out');setTimeout(()=>el.remove(),300);
  }
  const back=returnTo;
  setTimeout(()=>{if($('#sheet'))return;returnTo=null;const a=document.activeElement;if(back?.isConnected&&(!a||a===document.body||sh?.contains(a)))back.focus({preventScroll:true})});
 }
 const clearSheets=()=>{const old=document.querySelectorAll('.sheet.out,.sheetbg.out');old.forEach(e=>e.remove());return old.length>0};
 addEventListener('keydown',ev=>{
  const sh=$('#sheet');if(!sh)return;
  if(ev.key==='Escape'){ev.preventDefault();return $('#sbg')?.click()}
  if(ev.key!=='Tab')return;
  const f=[...sh.querySelectorAll('button,a[href],input,select,textarea,summary,iframe')].filter(e=>!e.disabled&&e.offsetParent);
  const first=f[0],last=f.at(-1);if(!first)return;
  if(!sh.contains(document.activeElement)){ev.preventDefault();return first.focus()}
  if(ev.shiftKey&&(document.activeElement===first||document.activeElement===sh)){ev.preventDefault();last.focus()}
  else if(!ev.shiftKey&&document.activeElement===last){ev.preventDefault();first.focus()}
 });
 // ---- a short burst for a new best ----
 function celebrate(){
  if(calm()||$('#confetti'))return;
  const c=document.createElement('canvas');c.id='confetti';c.setAttribute('aria-hidden','true');document.body.append(c);
  const k=Math.min(2,devicePixelRatio||1),W=c.width=innerWidth*k,Hh=c.height=innerHeight*k,x=c.getContext('2d');
  const cols=['#e6c071','#f8e3ae','#b07f2c','#86abf0','#fbf4e4'];
  const bits=Array.from({length:70},(_,i)=>{const a=-Math.PI/2+(Math.random()-.5)*1.7,v=(.55+Math.random()*.75)*Hh*.95;
   return{x:W/2,y:Hh*.62,vx:Math.cos(a)*v,vy:Math.sin(a)*v,s:(4+Math.random()*5)*k,r:Math.random()*6,w:(Math.random()-.5)*14,c:cols[i%cols.length]}});
  const t0=performance.now();let last=t0;
  (function frame(now){
   const t=(now-t0)/1000,dt=Math.min(.04,Math.max(0,(now-last)/1000));last=now;x.clearRect(0,0,W,Hh);
   if(t>1.7)return c.remove();
   for(const b of bits){b.vy+=Hh*1.9*dt;b.vx*=1-1.3*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.r+=b.w*dt;
    x.save();x.globalAlpha=Math.min(1,(1.7-t)*2);x.translate(b.x,b.y);x.rotate(b.r);x.fillStyle=b.c;x.fillRect(-b.s/2,-b.s/4,b.s,b.s/2);x.restore()}
   requestAnimationFrame(frame);
  })(t0);
 }
 return{arrive,returnTo:el=>{if(el)returnTo=el},sheetIn,sheetOut,clearSheets,celebrate,look};
})();
