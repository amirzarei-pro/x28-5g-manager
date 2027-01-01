const {openPreview}=require('./panel.cjs');
const {chromium}=require('playwright-core'),assert=require('assert').strict;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--disable-background-networking']});
 try{
  const page=await browser.newPage();
  await page.addInitScript(()=>{window.fakeTime=1000000;Date.now=()=>fakeTime;window.setInterval=(f,ms)=>{window.delay=ms;window.tick=f;return 1;}});
  await openPreview(page);
  await page.waitForSelector('.xm .tech');
  const stats=await page.evaluate(async()=>{
   const init=data.clock, first=phase;
   const sample=()=>[(data.clock-init)/3,phase-first];
   const step=async n=>{for(let i=0;i<n;i++){fakeTime+=3000;await tick()}};
   await step(20);const minute=sample();
   await step(40);const idle=sample();
   Object.defineProperty(document,'hidden',{value:true,configurable:true});
   await step(60);const hidden=sample();
   Object.defineProperty(document,'hidden',{value:false});
   await Promise.all([tick(),tick(),tick()]);
   return {minute,idle,hidden,wake:sample(),delay,checks:demoInstall.checks,resourceSamples,ipChecks,usbReads,remoteReads,homeReads};
  });
  assert.equal(stats.delay,3000);
  assert.deepEqual(stats.minute,[20,20]);
  assert.deepEqual(stats.idle,[60,60]);
  assert.deepEqual(stats.hidden,stats.idle);
  assert.deepEqual(stats.wake,[61,61]);
  assert.equal(stats.checks,1);
  assert.equal(stats.ipChecks,1);
  assert.equal(stats.remoteReads,0);
  assert.equal(stats.usbReads,0);
  assert.equal(stats.homeReads,0);
  assert.equal(stats.resourceSamples,0);
  console.log('simulated poll counts',stats);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
