'use strict';
// Florence cams: live YouTube streams of Florence, embedded with YouTube's own player
// (autoplay + muted, as browsers require for autoplay). Flip between views with the tabs,
// the arrows, a swipe, or the thumbnail grid. Live video of central Florence is scarce on
// YouTube — streams come and go — so the list leads with the one most reliably live and
// each tab shows live video when its broadcaster is up, or YouTube's own notice if not.

// id = YouTube video id. "live" marks the ones confirmed live when this was built.
const FLO_CAMS=[
 {id:'n3dsS2bCPcY',name:'Firenze — centro',by:'webcamfirenze',live:1},
 {id:'E8uXdBu3kxg',name:'Firenze — view 2',by:'webcamfirenze'},
 {id:'x3V8h33ORA4',name:'Piazzale Michelangelo',by:'Loch Bucane'},
 {id:'uIjRsCBuP7w',name:'Piazzale Michelangelo 2',by:'LIVE!'},
 {id:'EhyqUcPjOwY',name:'Florence panorama',by:'SkylineWebcams'},
 {id:'MY0Ald5RWH4',name:'Firenze',by:'Star Florence'},
 {id:'d4WOjWXxmD4',name:'Italy live (Tuscany)',by:'World Live Cam 24',live:1}];
const FLO_EMBED=id=>`https://www.youtube.com/embed/${id}?autoplay=1&mute=1&playsinline=1&rel=0&modestbranding=1`;
const FLO_WATCH=id=>`https://www.youtube.com/watch?v=${id}`;
const FLO_THUMB=id=>`https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
let floSel=Math.min(+(localStorage.getItem('lift-flo-cam')||0),FLO_CAMS.length-1);

function floTime(){const f=o=>new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Rome',...o}).format(new Date());
 const h=+f({hour:'numeric',hour12:false});return{t:f({hour:'2-digit',minute:'2-digit'}),night:h>=20||h<7}}
function floPick(i){const n=(i+FLO_CAMS.length)%FLO_CAMS.length;if(n===floSel)return;floSel=n;localStorage.setItem('lift-flo-cam',floSel);floPaint()}

function florence(){$('#title').textContent='Florence';$('#sub').textContent='Live cams';
 $('#topRight').innerHTML=`<button class="pill alt" id="floRef" aria-label="Reload stream">↻</button>`;
 $('#floRef').onclick=()=>{const f=$('#floFrame');if(f)f.src=FLO_EMBED(FLO_CAMS[floSel].id)};
 floPaint()}

function floPaint(){if(view!=='florence')return;const c=FLO_CAMS[floSel],tm=floTime();
 const V=$('#view');
 V.innerHTML=`<div class="flo-tabs">${FLO_CAMS.map((x,i)=>`<button class="pill ${i===floSel?'on':'alt'}" data-cam="${i}">${esc(x.name)}</button>`).join('')}</div>
 <div class="flo-main" id="floMain">
  <iframe id="floFrame" src="${FLO_EMBED(c.id)}" title="${esc(c.name)} live" frameborder="0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="origin-when-cross-origin"></iframe>
  <div class="flo-tag"><span class="flo-dot"></span>${esc(c.name)}</div>
  <div class="flo-clock">${tm.night?'☾':'☀︎'} ${tm.t} Florence</div>
 </div>
 <div class="flo-row">
  <button class="pill alt" data-step="-1" aria-label="Previous cam">‹ Prev</button>
  <span class="mu sm flo-meta">Cam ${floSel+1} / ${FLO_CAMS.length} · ${esc(c.by)}${c.live?' · <span class="flo-livew">live</span>':''}</span>
  <button class="pill alt" data-step="1" aria-label="Next cam">Next ›</button>
 </div>
 <a class="big flo-live" href="${FLO_WATCH(c.id)}" target="_blank" rel="noopener">▶ Open on YouTube</a>
 <div class="mu sm" style="margin:8px 2px 0">Muted so it autoplays — tap the speaker in the player for sound. If a view shows "offline" or a replay, that broadcaster is down right now; flip to another. <b>${esc(FLO_CAMS[0].name)}</b> is usually the most reliable.</div>
 <h2>All views</h2><div class="flo-wall">${FLO_CAMS.map((x,i)=>`<button class="flo-cell ${i===floSel?'on':''}" data-cam="${i}"><img src="${FLO_THUMB(x.id)}" alt="" loading="lazy">${x.live?'<em class="flo-badge">LIVE</em>':''}<span>${esc(x.name)}</span></button>`).join('')}</div>
 <div class="mu sm" style="margin:10px 2px 0">Live streams from YouTube. Central-Florence street cams come and go, so the lineup may change over time.</div>`;
 V.onclick=e=>{const b=e.target.closest('[data-cam],[data-step]');if(!b)return;
  if(b.dataset.cam!=null){floPick(+b.dataset.cam);if(b.classList.contains('flo-cell'))window.scrollTo({top:0,behavior:'smooth'})}
  else floPick(floSel+ +b.dataset.step)};
 // swipe on the player area (ignore interaction with the iframe itself handled by YouTube)
 let x0=null,y0=null;const m=$('#floMain');
 m.addEventListener('touchstart',e=>{x0=e.touches[0].clientX;y0=e.touches[0].clientY},{passive:true});
 m.addEventListener('touchend',e=>{if(x0==null)return;const t=e.changedTouches[0],dx=t.clientX-x0,dy=t.clientY-y0;x0=null;
  if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5)floPick(floSel+(dx<0?1:-1))},{passive:true})}

document.addEventListener('keydown',e=>{if(typeof view==='undefined'||view!=='florence')return;
 if(e.key==='ArrowRight')floPick(floSel+1);else if(e.key==='ArrowLeft')floPick(floSel-1)});
