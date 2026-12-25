const {chromium}=require('playwright-core'),path=require('path'),assert=require('assert').strict;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try{
  for(const width of [360,768,1440]){
   const page=await browser.newPage({viewport:{width,height:960}});
   const errors=[];page.on('pageerror',e=>errors.push(String(e)));
   page.setDefaultTimeout(3500);
   const btn=name=>page.getByRole('button',{name,exact:true});
   await page.goto('file://'+path.resolve('dist/X28-5G-Manager-preview.html'));
   await page.evaluate(()=>{
    window.calls=[];
    const declare=rpc.declare;
    rpc.declare=opts=>opts.method!=='speed'?declare(opts):async (kind,mb)=>{
     calls.push([kind,mb]);
     if(window.fail)return {error:'busy'};
     return {bytes:Number(mb)*({delay:0,up:1,down:1,both_down:.8,both_up:.2})[kind]*1e6,ms:100};
    };
    window.fetch=async(url,opts)=>{
     const up=opts.method==='POST',size=up?opts.body.length:Number(new URL(url).searchParams.get('bytes'));
     calls.push([up?'up':'down',size]);
     if(window.slow)return new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(Error())));
     await new Promise(r=>setTimeout(r,5));
     return up?new Response(null,{headers:{'cf-meta-upload-bytes':String(size)}}):new Response(new Uint8Array(window.short?1:size));
    };
   });
   await btn('بهینه‌سازی').click();
   const start=btn('شروع تست'),stop=btn('توقف تست'),calls=()=>page.evaluate(()=>calls);
   const controls=page.locator('.xs-controls select'),status=page.locator('.xs-note').first();
   const route=controls.nth(0),kind=controls.nth(1),volume=controls.nth(2);
   await start.waitFor();assert(await start.isDisabled());
   await page.evaluate(()=>{L.offlinePreview=false;});
   await btn('ثبت مبنا').click();await btn('خواندن سیگنال').click();
   assert.deepEqual(await calls(),[]);
   assert(await volume.isHidden());assert(await btn('شروع آزمون').isHidden());
   await start.click();await stop.waitFor({state:'hidden'});assert.deepEqual(await calls(),[['down',0]]);
   await kind.selectOption('both');assert.equal(await volume.inputValue(),'0.1');await volume.selectOption('3');
   await start.click();await stop.waitFor({state:'hidden'});assert.deepEqual((await calls()).slice(-3),[['down',0],['down',2400000],['up',600000]]);
   await route.selectOption('router');await volume.selectOption('1');
   await start.click();await stop.waitFor({state:'hidden'});assert.deepEqual((await calls()).slice(-3),[['delay','0'],['both_down','1'],['both_up','1']]);
   assert.deepEqual(await page.locator('.xs-readout b').allTextContents(),['100','64.00','16.00']);
   if(width===768)await page.locator('.xm').evaluate(e=>e.dataset.theme='dark');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.locator('#xm-pane-3').screenshot({path:'dist/speed'+width+'.png'});
   await page.evaluate(()=>window.fail=true);await start.click();
   assert.match(await status.innerText(),/مشغول/);
   await route.selectOption('browser');await page.evaluate(()=>window.short=true);
   await start.click();await stop.waitFor({state:'hidden'});assert.match(await status.innerText(),/کامل نشد/);
   await page.evaluate(()=>window.slow=true);
   const count=(await calls()).length;
   await start.click();assert(await start.isDisabled());await stop.click();
   assert.match(await status.innerText(),/متوقف/);
   await start.click();await btn('پروفایل‌ها').click();await btn('بهینه‌سازی').click();
   assert(await start.isEnabled());assert.equal((await calls()).length,count+2);
   assert.deepEqual(errors,[]);await page.close();console.log('Manual speed UI OK',width);
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
