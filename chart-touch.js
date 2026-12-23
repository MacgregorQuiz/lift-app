'use strict';
// Read any chart by hovering (mouse) or touching/sliding (finger). Vertical swipes still scroll the page.
const ChartTouch=(()=>{
 // pick(clientX,clientY) on hover/drag; leave() when the mouse leaves. With tapToOpen, a quick tap is left to the
 // element's own click (e.g. opening a detail view) and only a sideways slide reads values.
 function scrub(el,{pick,leave,tapToOpen,onTap}){if(!el)return;el.style.touchAction='pan-y';let down=null,slid=false;
  el.onpointerdown=ev=>{if(ev.pointerType==='mouse')return;down={x:ev.clientX,y:ev.clientY,t:Date.now()};slid=false;if(!tapToOpen)pick(ev.clientX,ev.clientY)};
  el.onpointermove=ev=>{if(ev.pointerType==='mouse'){pick(ev.clientX,ev.clientY);return}if(!down)return;
   if(!slid&&tapToOpen){if(Math.abs(ev.clientX-down.x)>8&&Math.abs(ev.clientX-down.x)>Math.abs(ev.clientY-down.y)){slid=true;try{el.setPointerCapture(ev.pointerId)}catch(e){}}else return}
   pick(ev.clientX,ev.clientY)};
  // a short, still touch counts as a tap; handled here because browsers can drop the click after a slide
  el.onpointerup=ev=>{if(down&&!slid&&onTap&&Date.now()-down.t<600&&Math.hypot(ev.clientX-down.x,ev.clientY-down.y)<10){el._tapAt=Date.now();onTap()}down=null};
  el.onpointercancel=()=>{down=null};
  el.onpointerleave=ev=>{if(ev.pointerType==='mouse'&&leave)leave()};
  if(tapToOpen)el.addEventListener('click',ev=>{if(slid||(el._tapAt&&Date.now()-el._tapAt<800)){ev.preventDefault();ev.stopPropagation();slid=false}},true)}
 const frac=(el,cx)=>{const r=el.getBoundingClientRect();return Math.max(0,Math.min(1,(cx-r.left)/r.width))};
 // nearest index with a value
 function nearest(vals,i){for(let k=0;k<vals.length;k++){if(vals[i+k]!=null)return i+k;if(vals[i-k]!=null)return i-k}return -1}
 // ---- canvas charts are drawn at the size they are shown, in CSS pixels, and again whenever that size changes ----
 const FONT=n=>`600 ${n}px -apple-system,Inter,"Segoe UI",sans-serif`;
 const sized=new ResizeObserver(l=>{for(const{target:c}of l)if(!c.isConnected)sized.unobserve(c);else if(c.clientWidth&&(c.clientWidth!==c._w||c.clientHeight!==c._h))c._draw()});
 function fit(c,draw){const w=c.clientWidth||320,h=c.clientHeight||150,k=Math.min(3,Math.max(1,devicePixelRatio||1));c.width=Math.round(w*k);c.height=Math.round(h*k);c._w=w;c._h=h;c._draw=draw;sized.observe(c);
  const x=c.getContext('2d');x.setTransform(c.width/w,0,0,c.height/h,0,0);x.font=FONT(12);return{x,W:w,H:h}}
 // round numbers that fall inside the range
 function ticks(lo,hi,n=6){const raw=(hi-lo)/n,m=Math.pow(10,Math.floor(Math.log10(raw))),st=[1,2,5,10].find(q=>q*m>=raw*.999)*m,out=[];for(let i=Math.ceil(lo/st-1e-9);i*st<=hi+1e-9;i++)out.push(+(i*st).toFixed(6));return{list:out,text:v=>v.toLocaleString([],{maximumFractionDigits:st<1?1:0,minimumFractionDigits:st<1?1:0})}}
 // value axis: labels sit right-aligned in a gutter as wide as the longest one. Returns where the plot starts.
 function axis(x,W,t,Y,mute,grid){const g=Math.ceil(Math.max(...t.list.map(v=>x.measureText(t.text(v)).width)))+10;x.lineWidth=1;x.strokeStyle=grid;x.fillStyle=mute;x.textAlign='right';x.textBaseline='middle';
  for(const v of t.list){const y=Math.round(Y(v))+.5;x.beginPath();x.moveTo(g,y);x.lineTo(W,y);x.stroke();x.fillText(t.text(v),g-8,y)}x.textAlign='left';x.textBaseline='alphabetic';return g}
 const day=t=>new Date(t).toLocaleDateString([],{month:'short',day:'numeric'});
 // first and last date, and one between when there is room
 function dates(x,H,list,mute){if(!list.length)return;x.fillStyle=mute;const put=([t,px],al)=>{x.textAlign=al;x.fillText(day(t),px,H-4)},a=list[0],z=list.at(-1);
  if(day(a[0])===day(z[0]))put([a[0],(a[1]+z[1])/2],'center');else{put(a,'left');put(z,'right');const mid=(a[1]+z[1])/2,m=list.reduce((q,e)=>Math.abs(e[1]-mid)<Math.abs(q[1]-mid)?e:q);if(Math.min(m[1]-a[1],z[1]-m[1])>84)put(m,'center')}x.textAlign='left'}
 // points are {x,y,label} in CSS pixels; draws a crosshair, dot and label bubble over a snapshot
 function canvas(c,points,color='#fbf4e4'){if(!c||!points.length)return;const ctx=c.getContext('2d');let base;try{base=ctx.getImageData(0,0,c.width,c.height)}catch(e){return}
  const W=c._w,Hh=c._h;let sel=-1;
  const draw=i=>{ctx.putImageData(base,0,0);if(i<0)return;const p=points[i];ctx.save();
   ctx.strokeStyle='rgba(255,240,212,.55)';ctx.lineWidth=1;ctx.setLineDash([]);ctx.beginPath();ctx.moveTo(p.x,3);ctx.lineTo(p.x,Hh-20);ctx.stroke();
   ctx.fillStyle=color;ctx.strokeStyle='#1e1810';ctx.lineWidth=2;ctx.beginPath();ctx.arc(p.x,p.y,5,0,7);ctx.fill();ctx.stroke();
   ctx.font=FONT(13);ctx.textAlign='left';ctx.textBaseline='middle';const tw=ctx.measureText(p.label).width,bw=Math.min(W-4,tw+20),bh=26;const bx=Math.max(2,Math.min(W-bw-2,p.x-bw/2)),by=p.y-bh-11<2?p.y+11:p.y-bh-11;
   ctx.fillStyle='rgba(255,240,212,.96)';ctx.beginPath();ctx.roundRect?ctx.roundRect(bx,by,bw,bh,8):ctx.rect(bx,by,bw,bh);ctx.fill();ctx.fillStyle='#1c140a';ctx.fillText(p.label,bx+10,by+bh/2+.5,bw-20);ctx.restore()};
  scrub(c,{pick:cx=>{const x=frac(c,cx)*W;let b=0,bd=1e9;points.forEach((p,i)=>{const d=Math.abs(p.x-x);if(d<bd){bd=d;b=i}});if(b!==sel){sel=b;draw(b)}},leave:()=>{sel=-1;draw(-1)}})}
 return{scrub,frac,nearest,canvas,fit,ticks,axis,dates}
})();
