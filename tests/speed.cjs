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
    rpc.declare=opts=>opts.method!=='speed'?declare(opts):async (kind,mb,source,server)=>{
     calls.push([kind,mb]);
     window.lastRoute=[source,server];
     if(window.targets)targets.push([kind,server]);
     if(window.unavailable===server)return {error:'failed'};
     if(kind==='delay'&&server==='my')return {bytes:0,ms:50};
     if(window.partial&&kind==='both_down')return {bytes:495278,ms:7000,partial:true};
     if(window.fail)return {error:'busy'};
     const total=server==='fra'?Number(mb)*1048576:Math.round(Number(mb)*1e6);
     const down=server==='fra'?Math.floor(Number(mb)*4/5)*1048576:total*4/5;
     const bytes=({delay:0,up:total,down:total,both_down:down,both_up:total-down})[kind];
     if(window.batch){
      batch.push([kind,Number(mb),bytes]);
      if(window.hold&&kind!=='delay')await new Promise(r=>window.release=r);
     }
     return {bytes,ms:100};
    };
    window.fetch=async(url,opts)=>{
     if(url.startsWith('https://myipspeed.com/speedtest/')){
      await new Promise(r=>setTimeout(r,5));
      if(url.endsWith('ping'))return new Response('pong');
      if(url.endsWith('upload'))return new Response(JSON.stringify({bytes:opts.body.length-(window.badAck?1:0)}));
      return new Response(new Uint8Array(Number(new URL(url).searchParams.get('size'))));
     }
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
   const route=controls.nth(0),server=controls.nth(1),kind=controls.nth(2),volume=controls.nth(3);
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
   await page.getByRole('region',{name:'بهینه‌سازی',exact:true}).screenshot({path:'dist/speed'+width+'.png'});
   await server.selectOption('auto');
   await page.evaluate(()=>window.targets=[]);
   await start.click();await stop.waitFor({state:'hidden'});
   assert.deepEqual(await page.evaluate(()=>targets),[['delay','cf'],['delay','my'],['both_down','my'],['both_up','my']]);
   assert.match(await status.innerText(),/MyIPSpeed/);
   await page.evaluate(()=>{window.unavailable='my';window.targets=[];});
   await start.click();await stop.waitFor({state:'hidden'});
   assert.deepEqual(await page.evaluate(()=>targets),[['delay','cf'],['delay','my'],['both_down','cf'],['both_up','cf']]);
   await page.evaluate(()=>{window.unavailable='';window.targets=null;});
   await route.selectOption('browser');await server.selectOption('my');
   await start.click();await stop.waitFor({state:'hidden'});
   assert.match(await status.innerText(),/تست تمام شد/);
   await page.evaluate(()=>window.badAck=true);await start.click();await stop.waitFor({state:'hidden'});
   assert.match(await status.innerText(),/آپلود کامل نشد/);
   await server.selectOption('cf');
   await route.selectOption('vpn');await volume.selectOption('custom');
   const custom=page.locator('.xs-controls input');
   for(const bad of ['1000.001','۱۰۰۱','-1','0','1e5','۰٫۰۰۱']){await custom.fill(bad);assert(await start.isDisabled());}
   if(width===360){
    // The fixture returns counts only. No gigabyte buffer or network request.
    for(const [provider,limit,unit] of [['cf',1000,1e6],['fra',1024,1048576]]){
     await server.selectOption(provider);await volume.selectOption('custom');
     await custom.fill(String(limit+1));assert(await start.isDisabled());
     await custom.fill(provider==='cf'?'۱۰۰۰':'۱۰۲۴');assert(await start.isEnabled());
     await volume.selectOption(String(limit));
     for(const direction of ['down','up','both']){
      await kind.selectOption(direction);
      await page.evaluate(()=>window.batch=[]);await start.click();
      await stop.waitFor({state:'hidden'});
      assert.match(await status.innerText(),/تست تمام شد/);
      const transfers=await page.evaluate(()=>batch.slice(1));
      assert(transfers.length>1&&transfers.every(([,mb])=>mb<=20&&mb>0));
      assert.equal(transfers.reduce((sum,[,,bytes])=>sum+bytes,0),limit*unit);
      for(const key of new Set(transfers.map(t=>t[0]))){
       const parts=transfers.filter(t=>t[0]===key);
       const expected=parts.reduce((sum,[,,bytes])=>sum+bytes,0)*.008/(100*parts.length);
       assert.equal(await page.locator('.xs-readout b').nth(key.endsWith('down')?1:2).innerText(),expected.toFixed(2));
      }
     }
    }
    await server.selectOption('cf');await volume.selectOption('custom');
    await custom.fill('۲۰٫۰۰۱');await page.evaluate(()=>window.batch=[]);await start.click();
    assert.equal(await page.evaluate(()=>batch.reduce((v,t)=>v+t[2],0)),20001000);
    await custom.fill('۱۰۰۰');await page.evaluate(()=>{window.batch=[];window.hold=true;});
    await start.click();await page.waitForFunction(()=>!!window.release);
    await stop.click();await page.evaluate(()=>{window.hold=false;window.release();});
    await stop.waitFor({state:'hidden'});assert.equal(await page.evaluate(()=>batch.length),2);
    assert.match(await status.innerText(),/متوقف/);
   }
   await custom.fill('۱٫۲۵');
   await page.evaluate(()=>window.partial=true);await start.click();
   assert.deepEqual(await page.evaluate(()=>lastRoute),['vpn','cf']);
   assert.deepEqual((await calls()).slice(-2),[['both_down','1.25'],['both_up','1.25']]);
   assert.match(await status.innerText(),/495/);
   assert.match(await page.locator('.xs-readout b').nth(1).innerText(),/≈ 0.57/);
   await server.selectOption('fra');assert(await start.isDisabled());
   await custom.fill('۲');assert(await start.isEnabled());
   await route.selectOption('wifi');await start.click();
   assert.deepEqual(await page.evaluate(()=>lastRoute),['wifi','fra']);
   await server.selectOption('cf');await volume.selectOption('1');
   await page.evaluate(()=>window.fail=true);await start.click();
   assert.match(await status.innerText(),/مشغول/);
   await route.selectOption('browser');await page.evaluate(()=>window.short=true);
   await start.click();await stop.waitFor({state:'hidden'});assert.match(await status.innerText(),/کامل نشد/);
   await page.evaluate(()=>window.slow=true);
   const count=(await calls()).length;
   await start.click();assert(await start.isDisabled());await stop.click();
   assert.match(await status.innerText(),/متوقف/);
   await start.click();await btn('شبکه و باندها').click();await btn('بهینه‌سازی').click();
   assert(await start.isEnabled());assert.equal((await calls()).length,count+2);
   if(width===360){
    // Advance a throttled stream past the original 8 s cutoff without external traffic.
    await page.evaluate(()=>{
     window.slow=window.short=false;
     const old=window.fetch;
     window.fetch=(url,opts)=>{
      if(!url.endsWith('bytes=800000'))return old(url,opts);
      return Promise.resolve(new Response(new ReadableStream({start(c){
       opts.signal.addEventListener('abort',()=>c.error(Error()));
       setTimeout(()=>c.enqueue(new Uint8Array(495278)),4000);
       setTimeout(()=>{if(!opts.signal.aborted){c.enqueue(new Uint8Array(304722));c.close();}},8500);
      }})));
     };
    });
    await start.click();await stop.waitFor({state:'hidden',timeout:12000});
    assert.match(await status.innerText(),/تست تمام شد/);
    assert.notEqual(await page.locator('.xs-readout b').nth(2).innerText(),'—');
   }
   assert.deepEqual(errors,[]);await page.close();console.log('Manual speed UI OK',width);
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
