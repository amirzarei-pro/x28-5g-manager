const {chromium}=require('playwright-core'),path=require('path'),assert=require('assert').strict;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--disable-background-networking']});
 try{
  const page=await browser.newPage();
  await page.addInitScript(()=>{window.fakeTime=1000000;Date.now=()=>fakeTime;window.setInterval=(f)=>{window.tick=f;return 1;}});
  await page.goto('file://'+path.resolve('dist/X28-5G-Manager-preview.html'));
  await page.waitForSelector('.xm .tech');
  const stats=await page.evaluate(async()=>{
   const init=data.clock, first=phase;
   const sample=()=>[(data.clock-init)/3,phase-first];
   const step=async n=>{for(let i=0;i<n;i++){fakeTime+=2000;await tick()}};
   await step(30);const minute=sample();
   await step(30);const idle=sample();await step(40);const later=sample();
   document.querySelector('.xm').dispatchEvent(new Event('wheel'));await new Promise(r=>setTimeout(r,30));
   const wake=sample();Object.defineProperty(document,'hidden',{value:true});await step(60);
   return {minute,idle,later,wake,hidden:sample()};
  });
  assert.deepEqual(stats.minute,[6,1]);assert.deepEqual(stats.idle,stats.later);assert.deepEqual(stats.hidden,stats.wake);
  assert.equal(stats.wake[0],stats.later[0]+1);console.log('simulated poll counts',stats);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
