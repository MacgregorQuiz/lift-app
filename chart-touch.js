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
 // canvas charts: points are {x,y,label} in canvas pixels; draws a crosshair, dot and label bubble over a snapshot
 function canvas(c,points,color='#fbf4e4'){if(!c||!points.length)return;const ctx=c.getContext('2d');let base;try{base=ctx.getImageData(0,0,c.width,c.height)}catch(e){return}
  const W=c.width,Hh=c.height;let sel=-1;
  const draw=i=>{ctx.putImageData(base,0,0);if(i<0)return;const p=points[i];ctx.save();
   ctx.strokeStyle='rgba(255,240,212,.55)';ctx.lineWidth=2;ctx.setLineDash([]);ctx.beginPath();ctx.moveTo(p.x,6);ctx.lineTo(p.x,Hh-30);ctx.stroke();
   ctx.fillStyle=color;ctx.strokeStyle='#1e1810';ctx.lineWidth=4;ctx.beginPath();ctx.arc(p.x,p.y,9,0,7);ctx.fill();ctx.stroke();
   ctx.font='600 24px -apple-system,Inter,sans-serif';const tw=ctx.measureText(p.label).width,bw=tw+28,bh=42;let bx=p.x-bw/2;bx=Math.max(2,Math.min(W-bw-2,bx));const by=p.y-bh-22<4?p.y+22:p.y-bh-22;
   ctx.fillStyle='rgba(255,240,212,.96)';ctx.beginPath();ctx.roundRect?ctx.roundRect(bx,by,bw,bh,12):ctx.rect(bx,by,bw,bh);ctx.fill();ctx.fillStyle='#000';ctx.fillText(p.label,bx+14,by+29);ctx.restore()};
  scrub(c,{pick:cx=>{const x=frac(c,cx)*W;let b=0,bd=1e9;points.forEach((p,i)=>{const d=Math.abs(p.x-x);if(d<bd){bd=d;b=i}});if(b!==sel){sel=b;draw(b)}},leave:()=>{sel=-1;draw(-1)}})}
 return{scrub,frac,nearest,canvas}
})();
