// Private health storage: token kept on device only, API request shape, data merge, error messages.
// Run with the site served at LIFT_URL (default http://127.0.0.1:8000).
const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
 const day=new Date().toLocaleDateString('en-CA');let mode='ok',last=null,publicHits=0;
 await p.route('**/health.json*',r=>{publicHits++;r.fulfill({contentType:'application/json',body:'{"updated":null,"days":[]}'})});
 await p.route('https://api.github.com/**',r=>{const q=r.request();if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});last={url:q.url(),h:q.headers()};
  if(mode==='401')return r.fulfill({status:401,headers:{'access-control-allow-origin':'*'},body:'{}'});
  r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({updated:new Date(Date.now()-6e4).toISOString().replace('Z','+00:00'),days:[{date:day,steps:4321,hrv:66}]})})});
 await p.goto(process.env.LIFT_URL||'http://127.0.0.1:8000/');await p.waitForFunction(()=>window.LIFT&&!document.querySelector('nav button[disabled]'));
 for(let i=0;i<50&&!publicHits;i++)await p.waitForTimeout(100); // the request can follow the first paint
 assert.ok(publicHits>0,'reads the public placeholder before a token is set');
 await p.click('nav [data-v="more"]');await p.click('[data-health-setup]');
 assert.ok(await p.isVisible('#hpTok'));await p.fill('#hpTok','github_pat_TEST');await p.click('#hpOn');
 await p.waitForFunction(d=>LIFT.H.days.some(x=>x.date===d&&x.steps===4321),day);
 assert.match(last.url,/^https:\/\/api\.github\.com\/repos\/MacgregorQuiz\/lift-health\/contents\/health\.json\?ref=main/);
 assert.equal(last.h.authorization,'Bearer github_pat_TEST');assert.equal(last.h.accept,'application/vnd.github.raw+json');
 assert.ok(await p.isVisible('#hpOff'));
 const leaks=await p.evaluate(()=>{const keys=Object.keys(localStorage).filter(k=>k!=='lift.health.private');return keys.filter(k=>(localStorage.getItem(k)||'').includes('github_pat_TEST')).concat(JSON.stringify(LIFT.S).includes('github_pat_TEST')?['state']:[])});
 assert.deepEqual(leaks,[],'token only in its own key, not in app state or backups');
 mode='401';await p.evaluate(()=>loadHealth({force:true}));await p.waitForFunction(()=>/rejected the token/.test(HealthFeed.status().error));
 assert.ok(await p.evaluate(d=>LIFT.H.days.some(x=>x.date===d),day),'saved readings kept after an error');
 await p.click('#hpOff');assert.ok(await p.isVisible('#hpTok'));assert.equal(await p.evaluate(()=>localStorage.getItem('lift.health.private')),null);
 assert.deepEqual(errs,[]);console.log('PASS: private health storage');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
