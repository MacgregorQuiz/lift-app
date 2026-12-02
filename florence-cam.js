'use strict';
// Florence cams: Skyline Webcams' public snapshot for each Florence cam, refreshed in place,
// with one tap through to Skyline's own live video player.
// Skyline's video stream is tokenised per page view and their pages refuse to be framed,
// so the live video itself plays on skylinewebcams.com, not inside Lift.

const FLO_CAMS=[
 {id:990,name:'Piazza del Duomo',slug:'piazza-duomo-firenze'},
 {id:369,name:'Ponte Vecchio',slug:'ponte-vecchio'},
 {id:3200,name:'Ponte Vecchio · Lungarno',slug:'ponte-vecchio-lungarno'},
 {id:1370,name:'Historic Center',slug:'firenze-centro-storico'},
 {id:982,name:'Santa Maria Novella',slug:'firenze-santa-maria-novella'}];
const FLO_PAGE=c=>`https://www.skylinewebcams.com/en/webcam/italia/toscana/firenze/${c.slug}.html`;
// Skyline's official embed images (what their "Embed" share button hands out). They are renewed
// about every 10 minutes; a per-minute stamp lets a refresh pick up a new frame.
const FLO_IMG=(c,stamp)=>`https://embed.skylinewebcams.com/img/${c.id}.jpg?t=${stamp}`;
const FLO_REFRESH_MS=60000;
let floSel=+(localStorage.getItem('lift-flo-cam')||0)%FLO_CAMS.length,floStamp=0,floTimer=null,floAt=0;

function floTime(){const f=o=>new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Rome',...o}).format(new Date());
 const h=+f({hour:'numeric',hour12:false});return{t:f({hour:'2-digit',minute:'2-digit'}),night:h>=20||h<7}}
function floBump(){floStamp=Math.floor(Date.now()/60000);floAt=Date.now()}
function floPick(i){floSel=(i+FLO_CAMS.length)%FLO_CAMS.length;localStorage.setItem('lift-flo-cam',floSel);floPaint()}

function florence(){$('#title').textContent='Florence';$('#sub').textContent='Webcams';
 if(!floStamp||Date.now()-floAt>FLO_REFRESH_MS)floBump();
 $('#topRight').innerHTML=`<button class="pill alt" id="floRef" aria-label="Refresh cams">↻</button>`;
 $('#floRef').onclick=()=>{floBump();floPaint()};
 floPaint();
 clearInterval(floTimer);floTimer=setInterval(()=>{if(view!=='florence'){clearInterval(floTimer);floTimer=null;return}
  if(document.visibilityState==='visible'){floBump();floPaint()}},FLO_REFRESH_MS)}

function floPaint(){if(view!=='florence')return;const c=FLO_CAMS[floSel],tm=floTime();
 const V=$('#view');
 V.innerHTML=`<div class="flo-tabs">${FLO_CAMS.map((x,i)=>`<button class="pill ${i===floSel?'on':'alt'}" data-cam="${i}">${esc(x.name)}</button>`).join('')}</div>
 <div class="flo-main" id="floMain">
  <img src="${FLO_IMG(c,floStamp)}" alt="${esc(c.name)} webcam" id="floImg" draggable="false">
  <div class="flo-tag"><span class="flo-dot"></span>${esc(c.name)}</div>
  <div class="flo-clock">${tm.night?'☾':'☀︎'} ${tm.t} Florence</div>
  <button class="flo-nav l" data-step="-1" aria-label="Previous cam">‹</button><button class="flo-nav r" data-step="1" aria-label="Next cam">›</button>
 </div>
 <div class="mu sm flo-meta">Cam ${floSel+1} of ${FLO_CAMS.length} · snapshot checked ${new Date(floAt).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})} · swipe to switch, tap for live</div>
 <a class="big flo-live" href="${FLO_PAGE(c)}" target="_blank" rel="noopener">▶ Watch live video</a>
 <h2>All cams</h2><div class="flo-wall">${FLO_CAMS.map((x,i)=>`<button class="flo-cell ${i===floSel?'on':''}" data-cam="${i}"><img src="${FLO_IMG(x,floStamp)}" alt="" loading="lazy"><span>${esc(x.name)}</span></button>`).join('')}</div>
 <div class="mu sm" style="margin:10px 2px 0">Snapshots from <a href="https://www.skylinewebcams.com/en/webcam/italia/toscana/firenze.html" target="_blank" rel="noopener">SkylineWebcams</a>, which renews them about every 10 minutes. Lift checks for a new one every minute while this screen is open. Live video plays on Skyline's site.</div>`;
 const img=$('#floImg');img.onerror=()=>{img.replaceWith(Object.assign(document.createElement('div'),{className:'flo-off',textContent:'Snapshot unavailable right now'}))};
 V.onclick=e=>{const b=e.target.closest('[data-cam],[data-step]');if(!b)return;
  if(b.dataset.cam!=null){floPick(+b.dataset.cam);if(b.classList.contains('flo-cell'))window.scrollTo({top:0,behavior:'smooth'})}else floPick(floSel+ +b.dataset.step)};
 let x0=null;const m=$('#floMain');
 m.onpointerdown=e=>{x0=e.clientX};
 m.onpointerup=e=>{if(x0==null)return;const dx=e.clientX-x0;x0=null;if(Math.abs(dx)>40)floPick(floSel+(dx<0?1:-1));
  else if(Math.abs(dx)<8&&!e.target.closest('button'))window.open(FLO_PAGE(FLO_CAMS[floSel]),'_blank','noopener')};
 m.onpointercancel=()=>{x0=null}}

document.addEventListener('keydown',e=>{if(typeof view==='undefined'||view!=='florence')return;
 if(e.key==='ArrowRight')floPick(floSel+1);else if(e.key==='ArrowLeft')floPick(floSel-1)});
