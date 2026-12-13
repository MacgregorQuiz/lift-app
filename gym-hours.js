'use strict';
// Regular Toronto hours. Google estimates visits across the entire YMCA.
// Only explicit check-ins are kept, outside workout backups and cloud sync.
const GymHours=(()=>{
 const key='lift.cooper-koo.visits';
 const page='https://www.ymcagta.org/find-a-y/cooper-koo-family-ymca';
 const maps='https://www.google.com/maps/search/?api=1&query=Cooper%20Koo%20Family%20YMCA%2C%20461%20Cherry%20St%2C%20Toronto%2C%20ON&query_place_id=ChIJidpEJz7L1IkR95dPoBIlBGI';
 const clock=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',weekday:'short',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const ratings=['Quiet','Moderate','Busy'];
 function slot(now=Date.now()){
  const d=Object.fromEntries(clock.formatToParts(now).map(p=>[p.type,p.value]));
  const weekend=['Sat','Sun'].includes(d.weekday), open=weekend?7:6;
  const hour=Number(d.hour);
  return {day:d.weekday,date:[d.year,d.month,d.day].join('-'),weekend,hour,open,within:hour>=open&&hour<22,
    time:`${hour%12||12}:${d.minute} ${hour<12?'am':'pm'}`};
 }
 function visits(){
  try{return JSON.parse(localStorage.getItem(key)||'[]').filter(v=>ratings.includes(v.rating)&&Number.isFinite(v.time)&&v.time<=Date.now()&&v.time>Date.now()-90*864e5)}
  catch{return []}
 }
 const storageKey='lift.cooper-koo.maps';
 let chartFailed=false;
 const chartURL=new URL('gym-chart.html',location.href);
 const separateOrigin=chartURL.origin!==location.origin;
 // Demo projects are limited to testing. Public builds use the Maps listing.
 const chartEnabled=separateOrigin||['localhost','127.0.0.1','[::1]'].includes(location.hostname);
 function savedKey(){
  try{return localStorage.getItem(storageKey)||''}catch{return ''}
 }
 const messages={
  offline:'Offline. Your saved check-ins still work.',
  auth:'Google rejected this key. Check its permissions or replace it.',
  unavailable:'Google has no chart for this location right now. Your local check-ins are still available.',
  unsupported:'This version of Google Maps cannot show popular times.',
  error:'Couldn’t load Google Maps. Check your connection and key, or open Maps directly.',
  timeout:'Google Maps took too long to respond. Try again or open Maps directly.'
 };
 function chartSheet(loadNow=false){
  if(!chartEnabled)return;
  const saved=savedKey();
  const sheet=openSheet(`<div class="club-chart">
   <div class="row sp"><h3>Google popular times</h3><button id="clubClose">Done</button></div>
   <p class="sm">Cooper Koo Family YMCA · Whole building<br>Look for a live label. Otherwise the bars show typical visits.</p>
   <div id="clubResult" class="sm" role="status"></div><div id="clubFrame"></div>
   <div id="clubSetup">
    ${saved?'<p class="sm">Maps key saved on this device.</p><button id="clubForget">Remove key</button>':
      `<p class="sm">${separateOrigin?'Use a website-restricted Maps browser key for the chart host. Google may charge for requests.':'For this preview, get a <a href="https://developers.google.com/maps/documentation/javascript/demo-key" target="_blank" rel="noopener noreferrer">free Maps Demo Key ↗</a> from Google. The demo is for testing only and requires no billing setup.'}</p>
      <label class="coach-field">Google Maps ${separateOrigin?'browser':'demo'} key<input type="password" id="clubKey" maxlength="64" autocomplete="off" spellcheck="false"></label>
      <label class="coach-consent"><input type="checkbox" id="clubRemember">Remember on this device</label>`}
    <details class="club-policy"><summary>Privacy and terms</summary>
     <p>Loading the chart contacts Google with the venue, Maps key and normal browser information such as your IP address. Lift keeps your workout logs, Health data and check-ins separate. Remembering the key stores it locally outside backups.</p>
     <p>Google Maps features are subject to the <a href="https://www.google.com/intl/en_US/help/terms_maps/" target="_blank" rel="noopener noreferrer">Maps terms</a> and <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Google privacy policy</a>.</p>
    </details>
   </div>
   <button class="big" id="clubLoad">Load chart from Google</button>
   <a class="club-direct" href="${maps}" target="_blank" rel="noopener noreferrer">Open Maps without a key ↗</a>
  </div>`);
  const load=sheet.querySelector('#clubLoad'), result=sheet.querySelector('#clubResult');
  const input=sheet.querySelector('#clubKey'), remember=sheet.querySelector('#clubRemember');
  sheet.querySelector('#clubClose').onclick=closeSheet;
  const forget=sheet.querySelector('#clubForget');
  if(forget)forget.onclick=()=>{
   try{localStorage.removeItem(storageKey);refresh();chartSheet()}catch{result.textContent='Could not remove key. Check browser storage.'}
  };
  load.onclick=()=>{
   const apiKey=saved||input.value.trim();
   if(navigator.onLine===false){result.textContent=messages.offline;return}
   if(!/^AIza[\w-]{35}$/.test(apiKey)){
    result.textContent='Enter a valid Google Maps key, or use the Maps link below.';
    input?.focus();return
   }
   const setup=sheet.querySelector('#clubSetup');
   setup.hidden=true;
   load.disabled=true;
   result.textContent='Checking Cooper Koo on Google Maps…';
   const frame=document.createElement('iframe');
   frame.title='Google Maps popular times at Cooper Koo Family YMCA';
   // Same-site previews need an opaque sandbox to protect Lift's storage.
   // A separately hosted production widget can use referrer-restricted keys.
   frame.sandbox='allow-scripts allow-popups allow-popups-to-escape-sandbox'+(separateOrigin?' allow-same-origin':'');
   frame.allow="camera 'none'; microphone 'none'; geolocation 'none'";
   frame.src=chartURL;
   const channel=new MessageChannel();
   const timeout=setTimeout(()=>finish('timeout'),15000);
   let finished=false;
   function finish(status){
    if(finished)return;
    finished=true;
    clearTimeout(timeout);
    channel.port1.close();
    if(!sheet.isConnected)return;
    load.disabled=false;
    const ok=status==='ready'||status==='unavailable';
    if(status!=='ready'){frame.remove();setup.hidden=ok}
    if(status==='auth'&&forget)forget.textContent='Remove and replace key';
    result.textContent=status==='ready'?'Loaded at '+slot().time+' Toronto time.':messages[status]||messages.error;
    if(ok&&remember?.checked){
     try{localStorage.setItem(storageKey,apiKey)}catch{result.textContent+=' Could not remember the key.'}
    }
    chartFailed=status!=='ready';
    refresh();
    if(ok){
     load.textContent='Chart settings';
     load.onclick=()=>chartSheet();
    }
   }
   let sent=false;
   channel.port1.onmessage=e=>{
    if(!frame.isConnected||finished)return;
    if(e.data==='connected'&&!sent){
     sent=true;
     channel.port1.postMessage(apiKey);
    }else finish(e.data);
   };
   frame.onerror=()=>finish('error');
   frame.addEventListener('load',()=>{
    // Opaque frames require '*'. Transfer only a new port, never the key here.
    if(frame.isConnected)frame.contentWindow.postMessage('club-chart',separateOrigin?chartURL.origin:'*',[channel.port2]);
   },{once:true});
   sheet.querySelector('#clubFrame').replaceChildren(frame);
  };
  if(loadNow&&saved)load.click();
 }
 // One vote per visit hour. Compare the same weekday when we have enough
 // observations, otherwise use weekdays/weekends. Never fill unknown hours.
 function history(now,log){
  const byHour=new Map();
  for(const v of log){
   const at=slot(v.time);
   if(!at.within||at.weekend!==now.weekend)continue;
   if(!byHour.has(at.hour))byHour.set(at.hour,[]);
   byHour.get(at.hour).push({day:at.day,rating:v.rating});
  }
  return [...byHour].sort(([a],[b])=>a-b).map(([hour,hits])=>{
   const same=hits.filter(v=>v.day===now.day);
   const sample=same.length>=3?same:hits;
   const counts=ratings.map(r=>sample.filter(v=>v.rating===r).length);
   return {hour,counts,n:sample.length,group:sample===same?now.day:now.weekend?'Weekends':'Weekdays'};
  });
 }
 const hourText=h=>`${h%12||12} ${h<12?'am':'pm'}`;
 function historyHTML(rows){
  if(!rows.length)return '';
  return `<div class="club-history"><span class="k">Your visits · Last 90 days</span>
   ${rows.map(row=>{
    const text=row.counts.map((n,i)=>n?n+' '+ratings[i].toLowerCase():'').filter(Boolean).join(', ');
    return `<div class="club-hour"><b>${hourText(row.hour)}</b>
     <span>${row.group} · ${text}</span>
     <div class="club-meter" aria-hidden="true">${row.counts.map(n=>`<i style="width:${100*n/row.n}%"></i>`).join('')}</div></div>`
   }).join('')}</div>`;
 }
 function html(){
  return `<section class="card club">
   <div class="club-links">
    <div><b>Cooper Koo YMCA</b><div data-hours></div></div>
    <a href="${maps}" target="_blank" rel="noopener noreferrer" aria-label="Check live busyness in Google Maps">Check live ↗</a>
    ${chartEnabled?'<button data-live hidden aria-label="View chart of popular times with Google">View chart</button>':''}
   </div>
   <details><summary>Busy hours &amp; check-ins</summary>
   <div class="sm">
    <div class="mu">In Google Maps, look for <b>Popular times</b>. Only the Live label shows current traffic for the whole YMCA.</div>
    ${chartEnabled?'<button data-chart>Google chart</button>':''}
    <div class="club-history">
    <b>How busy is the weight room?</b>
    <div class="club-rating">${ratings.map(r=>`<button data-crowd="${r}">${r}</button>`).join('')}</div>
    <div data-visits aria-live="polite"></div>
    <div data-hourly></div>
    <small class="mu">Device only · Tap a selected rating again to remove it.</small>
    </div>
    <p class="club-address"><a href="${page}" target="_blank" rel="noopener noreferrer">461 Cherry St · YMCA hours ↗</a><br>Mon–Fri 6 am–10 pm · Sat–Sun 7 am–10 pm<br>Holiday hours 8 am–4 pm. Check for changes.</p>
   </div></details></section>`;
 }
 function refresh(){
  const root=$('.club');
  if(!root)return;
  const now=slot();
  root.querySelector('[data-hours]').textContent=`${now.time} Toronto · ${now.within?'Regular hours to 10 pm':'Outside regular hours'}`;
  if(chartEnabled){
   const connected=!!savedKey();
   const showChart=connected&&!chartFailed&&navigator.onLine!==false;
   root.querySelector('.club-links a').hidden=showChart;
   root.querySelector('[data-live]').hidden=!showChart;
   root.querySelector('[data-chart]').textContent=connected?'Google chart settings':'Set up in-app Google chart';
  }
  if(!root.querySelector('details').open)return;
  const log=visits(), rows=history(now,log);
  const current=rows.find(r=>r.hour===now.hour);
  const selected=log.find(v=>{const s=slot(v.time);return s.date===now.date&&s.hour===now.hour});
  const quiet=rows.filter(r=>r.n>=3&&r.counts[0]>r.n/2);
  const status=selected?'This hour · 1 '+selected.rating.toLowerCase()+' check-in saved.':current?'See this hour in your visit history.':'No check-ins for this hour yet.';
  root.querySelector('[data-visits]').textContent=status+(quiet.length?' Mostly quiet at '+quiet.map(r=>hourText(r.hour)).join(', ')+'.':'');
  root.querySelector('[data-hourly]').innerHTML=historyHTML(rows);
  root.querySelectorAll('[data-crowd]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.crowd===selected?.rating)));
 }
 document.addEventListener('toggle',event=>{if(event.target.matches?.('.club details'))refresh()},true);
 window.addEventListener('online',refresh);
 window.addEventListener('offline',refresh);
 window.addEventListener('storage',event=>{if(event.key===storageKey)refresh()});
 document.addEventListener('click',event=>{
  if(event.target.closest('.club [data-live]'))return chartSheet(true);
  if(event.target.closest('.club [data-chart]'))return chartSheet();
  const rating=event.target.closest('[data-crowd]')?.dataset.crowd;
  if(!ratings.includes(rating))return;
  const now=slot(), log=visits(), rest=log.filter(v=>{const s=slot(v.time);return s.date!==now.date||s.hour!==now.hour});
  if(!log.some(v=>v.rating===rating&&!rest.includes(v)))rest.push({time:Date.now(),rating});
  try{localStorage.setItem(key,JSON.stringify(rest));refresh()}catch{toast('Could not save this check-in.')}
 });
 return {html,refresh,slot,history};
})();
