const {chromium}=require('playwright-core'),path=require('path'),assert=require('assert').strict;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--disable-background-networking']});
 try{
 for(const width of [1150,390,340,768,945,540]){
  const p=await browser.newPage({viewport:{width,height:1190}});
  const errors=[];p.on('pageerror',e=>errors.push(String(e)));p.setDefaultTimeout(3000);
  await p.addInitScript(()=>{window.fakeTime=1000000;Date.now=()=>fakeTime;window.setInterval=f=>{window.tick=f;return 1;};});
  await p.goto('file://'+path.resolve('dist/X28-5G-Manager-preview.html'));
  const button=name=>p.getByRole('button',{name,exact:true});
  const step=n=>p.evaluate(async n=>{for(let i=0;i<n;i++){fakeTime+=2000;await tick();}},n);
  await p.locator('.xm .tech').waitFor();await step(6);
  assert.equal(await p.evaluate(()=>resourceSamples),0);
  await button('منابع').click();await p.locator('.rsoc_max').waitFor();
  assert.equal(await p.locator('.rmain').innerText(),'—');
  await step(1);await p.waitForFunction(()=>resourceSamples>=2);
  assert.equal(await p.locator('.rmain').innerText(),'19.0%');
  assert.equal(await p.locator('.rsoc_max').innerText(),'79.6 °C');
  assert.equal(await p.locator('.rrow').count(),5);
  assert.equal(await p.locator('.rram .spread .num').innerText(),'65.7%');
  assert.equal(await p.locator('.rflash .spread .num').innerText(),'14.0%');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.mouse.move(0,0);await p.evaluate(()=>document.fonts.ready);
  await p.locator('.xm').screenshot({path:'dist/res'+width+'.png',animations:'disabled'});
  await step(5);assert.equal(await p.evaluate(()=>resourceSamples),3);
  await button('شبکه و باندها').click();await step(10);assert.equal(await p.evaluate(()=>resourceSamples),3);
  await button('منابع').click();await step(65);const count=await p.evaluate(()=>resourceSamples);await step(9);
  assert.equal(await p.evaluate(()=>resourceSamples),count);
  await p.evaluate(()=>Object.defineProperty(document,'hidden',{value:true}));
  await p.evaluate(()=>document.querySelector('.xm').dispatchEvent(new Event('wheel')));await step(10);
  assert.equal(await p.evaluate(()=>resourceSamples),count);
  assert.deepEqual(errors,[]);console.log(width,'resource figures, responsive layout, tab, idle & hidden OK');await p.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
