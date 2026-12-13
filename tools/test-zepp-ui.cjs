// Synthetic phone viewport. Serve the local app at LIFT_URL.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    const now=new Date(),days=Array.from({length:10},(_,i)=>{
      const d=new Date(now);
      d.setDate(now.getDate()-9+i);
      return {date:d.toLocaleDateString('en-CA'),sleepHours:8,restingHR:50,
        zeppSleepHrvMs:i===9?30:50,zeppReadinessAt:d.toISOString(),zeppHrvSdnnMs:67,
        zeppStressAvg:i===9?48:35,zeppStressAt:d.toISOString(),zeppChargeAt:d.toISOString(),
        zeppBioCharge:30,zeppSportAt:d.toISOString(),zeppWeeklyLoad:132,
        zeppLoadOptimalMin:120,zeppLoadOptimalMax:185,zeppAvgHR:65,zeppKcal:2100};
    });
    days[0].zeppSleepHrvMs=240;
    days[0].zeppReadinessAt=days[1].zeppReadinessAt;
    await page.route('**/health.json*',route=>route.fulfill({contentType:'application/json',
      body:JSON.stringify({updated:now.toISOString(),days})}));
    await page.goto(process.env.LIFT_URL||'http://127.0.0.1:8000/');
    await page.waitForFunction(()=>window.LIFT?.H.days.length===10);
    assert.equal(await page.evaluate(()=>LIFT.recovery(ymd()).hrv?.v),30);
    assert.equal(await page.evaluate(()=>LIFT.recovery(addDays(ymd(),-3)).hrv),undefined);
    assert.match(await page.locator('.card.vit').first().textContent(),/Zepp sleep HRV.*30ms/i);
    await page.click('nav [data-v="home"]');
    const advice=await page.locator('#view').textContent();
    assert.match(advice,/Keep today easier/);
    assert.match(advice,/Stress so far 48\/100.*35/);
    assert.match(advice,/BioCharge 30\/100/);
    assert.match(advice,/Weekly load 132.*120.*185/);
    await page.click('nav [data-v="health"]');
    assert.match(await page.locator('#view').textContent(),/Zepp sleep HRV · 30 days/);
    assert.equal(await page.evaluate(()=>Math.round(baseline('zeppSleepHrvMs').mu)),48);
    await page.click('[data-go="vitals"]');
    assert.equal(await page.locator('.vsum [data-vk="zeppSleepHrvMs"]').count(),1);
    assert.match(await page.locator('.vsum [data-vk="zeppSleepHrvMs"]').textContent(),/48ms/);
    for(const [key,label] of [['zeppSleepHrvMs',/Sleep HRV.*ms/i],['zeppHrvSdnnMs',/SDNN.*ms/],
      ['zeppStressAvg',/Stress.*\/100/i],['zeppBioCharge',/BioCharge.*\/100/],
      ['zeppWeeklyLoad',/Weekly load/i],['zeppKcal',/kcal/],['zeppAvgHR',/bpm/]]){
      assert.match(await page.locator('.vt[data-vk="'+key+'"]').textContent(),label);
    }
    assert.equal(await page.locator('.vt[data-vk="zeppChargeAt"]').count(),0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.click('.vt[data-vk="zeppSleepHrvMs"]');
    await page.waitForSelector('#vdSvg');
    assert.match(await page.locator('#sheet h3').textContent(),/Sleep HRV/i);
    assert.deepEqual(errors,[]);
    console.log('PASS: Zepp overnight recovery, contextual recommendations and Vitals');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
