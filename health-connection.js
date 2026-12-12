'use strict';
const HEALTH_SHORTCUT_KEY='lift.health.shortcut',HEALTH_PRIVATE_KEY='lift.health.private',HEALTH_PRIVATE_REPO='MacgregorQuiz/lift-health';
// Private storage: health.json lives in a private GitHub repo and is read through the GitHub API
// with a read-only token that is kept only on this device (never in backups or cloud sync).
function healthPrivate(){try{const o=JSON.parse(localStorage.getItem(HEALTH_PRIVATE_KEY)||'null');return o&&typeof o.token==='string'&&o.token&&/^[\w.-]+\/[\w.-]+$/.test(o.repo||'')?o:null}catch{return null}}
function healthFeedURL(){const p=healthPrivate();return p?`https://api.github.com/repos/${p.repo}/contents/health.json?ref=main&t=${Date.now()}`:'health.json?t='+Date.now()}
async function healthFetch(url,options={}){const p=healthPrivate();if(!p||!url.startsWith('https://api.github.com/'))return fetch(url,options);
 const r=await fetch(url,{...options,headers:{'Authorization':'Bearer '+p.token,'Accept':'application/vnd.github.raw+json','X-GitHub-Api-Version':'2022-11-28'}});
 if(r.status===401)throw new Error('Private storage rejected the token. It may have expired; add a new one in Connection & setup.');
 if(r.status===403||r.status===404)throw new Error('The token can’t read '+p.repo+'. Give it Contents: Read-only access to that repository.');
 return r}
function healthShortcutName(){try{return(localStorage.getItem(HEALTH_SHORTCUT_KEY)||'').trim().slice(0,100)}catch{return''}}
function healthShortcutURL(name){return 'shortcuts://run-shortcut?name='+encodeURIComponent(name)}
function healthSyncStatusHTML(){const st=HealthFeed.status(),latest=st.latestDay||H.days.at(-1)?.date,exported=st.lastExport||H.updated,stamp=Date.parse(exported),age=Number.isFinite(stamp)?Date.now()-stamp:null;
 let title='Waiting for an Apple Health export',detail='Lift reads the file sent by your iPhone exporter. It cannot read Apple Health directly.';
 if(st.checking){title='Checking for a new export…';detail='This checks the latest uploaded file; it does not start a phone export.'}
 else if(st.error){title='Could not check the Health source';detail=st.error+' Your saved readings are kept.'}
 else if(st.cached||st.offline){title='Using saved Health readings';detail='The source could not be reached. Saved readings remain available; their dates have not changed.'}
 else if(healthNeedsKey()){title='Connect your private health data';detail='Your health data now lives in private storage, so Lift needs a read-only key to load it. Tap Connection & setup › Private storage and paste a GitHub token. Readings already on this phone are kept.'}
 else if(st.empty){title='No readings in the current export';detail='Your phone exporter has not sent usable readings in this file. Any previously saved readings are kept.'}
 else if(latest&&latest>ymd()){title='The reading date is in the future';detail='Check the exporter’s date and timezone before relying on these readings.'}
 else if(latest&&latest<ymd()){title='The exporter is behind';detail=`Latest reading date: ${latest}. Send today’s running totals from your phone; refreshing Lift cannot create new readings.`}
 else if(latest&&age!==null&&age>2*36e5){title='Waiting for a newer phone export';detail='Today’s readings are present, but the export timestamp is over two hours old. Check the exporter on your iPhone.'}
 else if(latest){title='Latest export loaded';detail='Lift checks every minute while open and when you return. Apple Watch measurements and phone exports can arrive later.'}
 const time=Number.isFinite(stamp)?new Date(stamp).toLocaleString():'No export yet';
 return `<div class="k">Apple Health sync</div><b class="health-sync-heading">${esc(title)}</b><p class="mu sm">${esc(detail)}</p><div class="kv sm"><span>Export timestamp</span><span>${esc(time)}</span></div><div class="kv sm"><span>Latest reading date</span><span>${esc(latest||'None yet')}</span></div><div class="kv sm"><span>Last successful source check</span><span>${st.lastChecked?esc(ago(st.lastChecked)):'Not checked live yet'}</span></div>`}
function healthPrivateHTML(){const p=healthPrivate();return p?`<div class="kv sm"><span>Source</span><span class="ok">Private · ${esc(p.repo)}</span></div><p class="mu sm">Read with a token saved only on this phone. It is never included in backups or cloud sync.</p><button class="danger" id="hpOff" style="width:100%">Remove token (stop reading private storage)</button>`
 :`<p class="mu sm">Your health data is stored in the private repository <b>${HEALTH_PRIVATE_REPO}</b>. To read it, paste a GitHub fine-grained token with <b>Contents: Read-only</b> access to that repository only. <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">Create a token</a></p><div class="row"><input id="hpTok" type="password" autocomplete="off" placeholder="github_pat_…" style="flex:1;min-width:0"><button id="hpOn">Connect</button></div>`}
// The full status card only matters when sync is actually broken. A one-day lag is how the
// exporter works, so it is not shown as a problem on the everyday screens.
// no key on this phone and the public file is the empty placeholder
function healthNeedsKey(){return !healthPrivate()&&HealthFeed.status().empty}
function healthNeedsAttention(){if(healthNeedsKey())return true;const st=HealthFeed.status(),latest=st.latestDay||H.days.at(-1)?.date,stamp=Date.parse(st.lastExport||H.updated||'');
 if(st.error&&!H.days.length)return true;if(!latest)return true;if(latest>ymd())return true;if(latest<addDays(ymd(),-1))return true;
 return Number.isFinite(stamp)&&Date.now()-stamp>36*36e5}
function healthSyncCardIfNeeded(){return healthNeedsAttention()?healthSyncCard():''}
function healthSyncCard(){return `<section class="card health-connection"><div class="health-sync-status">${healthSyncStatusHTML()}</div><div class="row wrap"><button data-health-refresh="1">Refresh now</button><button data-health-setup="1">Connection & setup</button></div></section>`}
function refreshHealthUI(){document.querySelectorAll('.health-sync-status').forEach(el=>el.innerHTML=healthSyncStatusHTML());document.querySelectorAll('[data-health-refresh]').forEach(b=>{b.disabled=HealthFeed.status().checking;b.textContent=b.disabled?'Checking…':'Refresh now'})}
function healthSetupSheet(){const name=healthShortcutName();openSheet(`<h3>Apple Health connection</h3><div class="health-sync-status" style="margin-top:16px">${healthSyncStatusHTML()}</div><button data-health-refresh="1" style="width:100%;margin:12px 0">Refresh now</button>
 <h3 style="margin-top:16px">Private storage</h3><div id="hpBox">${healthPrivateHTML()}</div>
 <h3 style="margin-top:16px">Run your iPhone exporter</h3><p class="mu sm">If you already have a Shortcut that exports Apple Health to Lift, enter its exact name. Running it opens Apple Shortcuts, where you grant Health access. Return to Lift afterward; it checks for the upload.</p>
 <label class="health-shortcut-label">Existing Shortcut name<input id="healthShortcutName" maxlength="100" value="${esc(name)}" placeholder="e.g. Lift Sync" autocomplete="off"></label><button id="healthShortcutSave" style="margin:10px 0">Save name</button><div id="healthShortcutLaunch">${healthShortcutLink(name)}</div>
 <h3 style="margin-top:20px">Make exports more frequent</h3><ol class="mu sm"><li>On your iPhone, run the exporter once while unlocked and grant its requested Health permissions.</li><li>Configure it to send today’s running totals, plus yesterday’s final readings. Missing measurements should be omitted.</li><li>In Shortcuts → Automation, add suitable Time of Day or App-open triggers and select Run Immediately where offered. iOS may delay or prevent Health reads while locked.</li><li>Check that both the export timestamp and latest reading date above advance. A successful refresh alone does not mean your phone exported new data.</li></ol>
 <p class="mu sm">If you use a Health export app instead, change its export schedule there. This web app cannot grant Health access or run continuously on your iPhone in the background.</p>
 ${healthPrivate()?'':'<p class="setup-warning">Until you connect private storage, Lift reads the old public file, which no longer receives updates.</p>'}
 <div class="row wrap"><a class="health-doc-link" href="SHORTCUT.md" target="_blank" rel="noopener">Shortcut instructions</a><a class="health-doc-link" href="https://support.apple.com/guide/shortcuts/run-a-shortcut-using-a-url-scheme-apd624386f42/ios" target="_blank" rel="noopener">Apple’s guide</a></div>`);
 const hpBind=()=>{if($('#hpOn'))$('#hpOn').onclick=()=>{const t=$('#hpTok').value.trim();if(!t)return $('#hpTok').focus();try{localStorage.setItem(HEALTH_PRIVATE_KEY,JSON.stringify({repo:HEALTH_PRIVATE_REPO,token:t}))}catch{return toast('Could not save the token on this device')}$('#hpBox').innerHTML=healthPrivateHTML();hpBind();toast('Checking private storage…');loadHealth({force:true})};
  if($('#hpOff'))$('#hpOff').onclick=()=>{if(!confirm('Remove the token? Health readings already saved on this phone are kept.'))return;localStorage.removeItem(HEALTH_PRIVATE_KEY);$('#hpBox').innerHTML=healthPrivateHTML();hpBind()}};hpBind();
 $('#healthShortcutSave').onclick=()=>{const value=$('#healthShortcutName').value.trim();try{if(value)localStorage.setItem(HEALTH_SHORTCUT_KEY,value);else localStorage.removeItem(HEALTH_SHORTCUT_KEY);$('#healthShortcutLaunch').innerHTML=healthShortcutLink(value);toast(value?'Shortcut name saved':'Shortcut link removed')}catch{toast('Could not save the Shortcut name on this device')}};
}
function healthShortcutLink(name){return name?`<a class="health-shortcut-run" href="${esc(healthShortcutURL(name))}">Run ${esc(name)} on iPhone</a><p class="mu sm">This opens an existing Shortcut; it does not install one or change its schedule.</p>`:'<p class="mu sm">No Shortcut linked. Enter the name of one you have already installed, or follow the setup instructions.</p>'}
document.addEventListener('click',e=>{const refresh=e.target.closest('[data-health-refresh]');if(refresh){e.preventDefault();loadHealth({force:true});return}if(e.target.closest('[data-health-setup]')){e.preventDefault();healthSetupSheet();if(healthNeedsKey())setTimeout(()=>{const t=$('#hpTok');if(t)t.scrollIntoView({block:'center'})},50)}});
