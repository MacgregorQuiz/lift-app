// Serve the app on LIFT_URL. All Google responses are intercepted.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const context=await browser.newContext({viewport:{width:320,height:760},timezoneId:'America/Vancouver'});
  const page=await context.newPage(),errors=[];
  page.setDefaultTimeout(6000);
  page.on('pageerror',e=>errors.push(e.message));
  const fake='AIza'+'x'.repeat(35);
  let mode='ready',requests=0;
  await context.route('**/health.json*',r=>r.fulfill({json:{updated:null,days:[]}}));
  await context.route('https://**/*',r=>{
   const url=new URL(r.request().url());
   assert.equal(url.host,'maps.googleapis.com');
   assert.equal(url.searchParams.get('key'),fake);
   assert.equal(url.searchParams.get('libraries'),'places');
   requests++;
   if(mode==='network')return r.abort();
   if(mode==='denied')return r.fulfill({contentType:'application/javascript',body:'window.gm_authFailure()'});
   return r.fulfill({contentType:'application/javascript',body:`
    window.google={maps:{importLibrary:async()=>{
     customElements.define('gmp-place-details',class extends HTMLElement{
      connectedCallback(){
       const popular=this.querySelector('gmp-place-popular-times');
       if(!popular||this.querySelector('gmp-place-details-place-request').getAttribute('place')!=='ChIJidpEJz7L1IkR95dPoBIlBGI')throw Error('Wrong place');
       let isolated=false;
       try{void parent.localStorage.length}catch{isolated=true}
       if(!isolated)throw Error('Storage accessible');
       popular.rendered=${mode==='ready'};
       popular.textContent='Fixture only';
       this.dispatchEvent(new Event('gmp-load'));
      }
     });
    }}};
    window.initClub();`});
  });
  await page.clock.setFixedTime(new Date('2026-12-13T15:20Z'));
  await page.goto(process.env.LIFT_URL||'http://127.0.0.1:8000/');
  await page.waitForFunction(()=>window.LIFT&&storageReady&&navigator.serviceWorker.controller);
  await page.evaluate(()=>{
   const sample=[1,7,8,14,21,28,98].map((d,i)=>({time:Date.now()-d*864e5,rating:i%2===0?'Busy':'Quiet'}));
   sample.push({time:Date.now()-2*864e5,rating:'Moderate'});
   localStorage.setItem('lift.cooper-koo.visits',JSON.stringify(sample));
  });
  assert.ok(await page.isVisible('.club-links a'));
  assert.equal(await page.isVisible('[data-live]'),false);
  await page.click('.club summary');
  // The native details toggle fires asynchronously after the click.
  await page.waitForSelector('[data-hourly] .club-hour');
  assert.match(await page.innerText('[data-hours]'),/10:20 am Toronto/);
  assert.match(await page.innerText('[data-hourly]'),/Sun · 3 quiet, 1 busy/);
  assert.match(await page.innerText('[data-visits]'),/Mostly quiet at 10 am/);
  const fallback=new URL(await page.getAttribute('.club-links a','href'));
  assert.equal(fallback.searchParams.get('query_place_id'),'ChIJidpEJz7L1IkR95dPoBIlBGI');
  await page.click('[data-chart]');
  await page.click('#clubLoad');
  assert.equal(requests,0);
  assert.equal(await page.isChecked('#clubRemember'),false);
  await page.fill('#clubKey',fake);await page.check('#clubRemember');
  await context.setOffline(true);await page.click('#clubLoad');
  assert.match(await page.innerText('#clubResult'),/Offline/);
  assert.equal(requests,0);
  await context.setOffline(false);
  await page.click('#clubLoad');
  await page.waitForFunction(()=>document.querySelector('#clubResult').textContent.includes('Loaded at'));
  assert.equal(requests,1);
  assert.ok(await page.frameLocator('.club-chart iframe').getByText('Fixture only').isVisible());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.querySelector('#sheet').scrollWidth<=innerWidth));
  assert.equal(await page.evaluate(k=>JSON.stringify(S).includes(k)||JSON.stringify(sanitizedCloudState()).includes(k),fake),false);
  await page.click('#clubClose');
  await page.click('.club summary');
  assert.equal(await page.isVisible('.club-links a'),false);
  assert.ok(await page.isVisible('[data-live]'));
  assert.equal(requests,1);
  await page.click('[data-live]');
  await page.waitForFunction(()=>document.querySelector('#clubResult').textContent.includes('Loaded at'));
  assert.equal(requests,2);
  await page.click('#clubClose');
  await context.setOffline(true);
  await page.waitForSelector('.club-links a');
  assert.equal(await page.isVisible('[data-live]'),false);
  await context.setOffline(false);
  await page.waitForSelector('[data-live]');
  await page.click('.club summary');
  for(const [response,pattern] of [['denied',/rejected/],['unavailable',/no chart for this location/],['network',/Couldn’t load/]]){
   mode=response;
   if(response==='denied')await page.click('[data-live]');
   else{
    await page.click('[data-chart]');await page.waitForSelector('#clubForget');
    await page.click('#clubLoad');
   }
   await page.waitForFunction(()=>!document.querySelector('#clubLoad').disabled);
   assert.match(await page.innerText('#clubResult'),pattern);
   assert.equal(await page.locator('.club-chart iframe').count(),0);
   assert.equal(await page.isVisible('#clubSetup'),response!=='unavailable');
   if(response==='denied')assert.match(await page.innerText('#clubForget'),/replace key/i);
   await page.click('#clubClose');
   assert.ok(await page.isVisible('.club-links a'));
  }
  await page.click('[data-chart]');await page.click('#clubForget');await page.waitForSelector('#clubKey');
  assert.equal(await page.evaluate(()=>localStorage.getItem('lift.cooper-koo.maps')),null);
  assert.ok(await page.isVisible('.club-links a'));
  await context.setOffline(true);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForSelector('.club summary');
  // Use a non-loopback test origin under a subpath, as on GitHub Pages.
  const site=await browser.newPage({viewport:{width:375,height:812},serviceWorkers:'block'});
  site.on('pageerror',e=>errors.push(e.message));
  await site.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.hostname!=='lift.test'||!url.pathname.startsWith('/lift-app/'))return route.abort();
   const file=url.pathname.slice('/lift-app/'.length)||'index.html';
   if(file==='health.json')return route.fulfill({json:{updated:null,days:[]}});
   return route.fulfill({path:require('node:path').join(__dirname,'..',file)});
  });
  await site.addInitScript(k=>localStorage.setItem('lift.cooper-koo.maps',k),fake);
  await site.goto('https://lift.test/lift-app/');
  await site.click('.club summary',{timeout:6000});
  assert.equal(await site.locator('[data-live],[data-chart],#clubKey').count(),0);
  assert.ok(await site.isVisible('.club-links a'));
  assert.equal(await site.getAttribute('.club-links a','href'),fallback.href);
  await site.click('[data-crowd=Quiet]');
  assert.equal(await site.getAttribute('[data-crowd=Quiet]','aria-pressed'),'true');
  assert.deepEqual(errors,[]);
  console.log('PASS: Toronto check-ins, time grouping, mobile fit, explicit loading, storage isolation, offline, unavailable, rejected and network cases. Google widget mocked.');
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
