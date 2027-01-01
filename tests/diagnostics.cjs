const {chromium}=require('playwright-core');
const assert=require('assert').strict;
const fs=require('fs');
const preview=fs.readFileSync('dist/X28-5G-Manager-preview.html','utf8');
const url='http://127.0.0.1/x28-preview';

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try{
  const page=await browser.newPage({viewport:{width:340,height:750}});
  page.setDefaultTimeout(8000);
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{
   window.opens=[];
   window.open=(...args)=>opens.push(args);
   window.reads=0;
   window.probes=[];
   Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text;}}});
  });
  const body=preview.replace('const diagnostics=(function()',`
   const declare=rpc.declare;
   rpc.declare=options=>async function(...args){
    if(options.method==='diagnostics'){
     reads++;
     if(window.fail)throw Error('private');
     return {panel:'0.19.0-1',openwrt:'23.05.5',kernel:'private',logread:true,uptime:725,available_kb:223344,
      events:[{source:'kernel',code:'oom',count:2,at:'private',time:'12:23:45'},{source:'rpcd',code:'dns',count:1,time:'private'},{source:'private',code:'oom',count:1}]};
    }
    if(options.method==='status'&&options.nobatch){
     probes.push(['status',...args]);
     if(window.problem)throw Error(window.problem+' private@example.org');
     if(window.noBus)return {error:'unavailable',stage:'wan_status',ubus:4};
    }
    if(options.method==='update_check'&&window.sample){
     probes.push(['update_check',...args]);
     return window.sample;
    }
    if(options.method==='install_status'&&window.engineFailure)return window.engineFailure;
    if(options.method==='vpn_status')return {error:'failed',location:'policy.lua:87',link:'private'};
    return declare(options)(...args);
   };
   const diagnostics=(function()`);
  await page.route('**/*',route=>{
   assert.equal(route.request().url(),url);
   return route.fulfill({contentType:'text/html',body});
  });
  const button=name=>page.getByRole('button',{name,exact:true});
  const text=page.locator('.xm-report pre');
  await page.goto(url);
  await button('VPN').click();
  await button('بررسی وضعیت').click();
  await page.evaluate(()=>{
   const failure=new TypeError('private vless://token@example.org +989120000000');
   window.dispatchEvent(new ErrorEvent('error',{error:failure,filename:'https://192.0.2.1/x28-manager/vpn.js?token=private',lineno:98,colno:14}));
   const reason=new RangeError('private');
   reason.stack='RangeError: private\n at read (https://192.0.2.1/view/x28-manager.js:87:5)';
   window.dispatchEvent(new PromiseRejectionEvent('unhandledrejection',{promise:Promise.resolve(),reason}));
  });
  assert.equal(await page.evaluate(()=>reads),0);
  await page.reload();
  await button('گزارش خطا').click();
  assert(await button('ادامه در GitHub').isDisabled());
  assert(await button('آزمون دوباره').isDisabled());
  await button('بستن').click();
  await page.evaluate(()=>{L.offlinePreview=false;});
  await button('گزارش خطا').click();
  await page.waitForFunction(()=>!document.querySelector('.xm-report .primary').disabled);
  const report=await text.innerText();
  assert.match(report,/vpn_status \/ failed @ policy\.lua:87 \(x2\)/);
  assert.match(report,/TypeError @ vpn\.js:98:14/);
  assert.match(report,/RangeError @ x28-manager\.js:87:5/);
  assert.match(report,/kernel \/ oom \(x2\)/);
  assert.match(report,/12:23:45 \(modem local\)/);
  assert.match(report,/Uptime 725 s\nMemAvailable 223344 KiB/);
  assert.doesNotMatch(report+await page.evaluate(()=>JSON.stringify(sessionStorage)),/private|vless|192\.0|98912|example\.org/);
  assert.deepEqual(await page.evaluate(()=>[reads,opens]),[2,[]]);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await button('ادامه در GitHub').click();
  const [href,target,flags]=await page.evaluate(()=>opens[0]);
  const issue=new URL(href);
  assert.equal(issue.origin+issue.pathname,'https://github.com/amirzarei-pro/x28-5g-manager/issues/new');
  assert.equal(target,'_blank');
  assert.equal(flags,'noopener,noreferrer');
  assert.equal(issue.searchParams.get('title')+'\n\n'+issue.searchParams.get('body').slice(4,-4),report);
  await button('کپی گزارش').click();
  assert.equal(await page.evaluate(()=>window.copied),report);
  await button('پاک کردن خطاهای پنل').click();
  assert.doesNotMatch(await text.innerText(),/TypeError|RangeError|policy\.lua/);
  await button('بستن').click();
  await page.evaluate(()=>{
   for(let i=1;i<=50;i++)diagnostics.record('panel','TypeError','vpn.js:'+i);
   window.fail=true;
  });
  assert.equal(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('x28.manager.errors')).length),12);
  await button('گزارش خطا').click();
  await page.waitForFunction(()=>!document.querySelector('.xm-report .primary').disabled);
  assert.match(await text.innerText(),/System log unavailable/);
  assert.match(await text.innerText(),/vpn\.js:50/);
  assert.match(await text.innerText(),/diagnostics \/ transport stage=rpc_error/);
  await button('بستن').click();
  await page.evaluate(()=>{
   sessionStorage.setItem('x28.manager.errors',JSON.stringify([
    {source:'update_check',code:'download',count:1,at:'',stage:'private',rpc_ms:'private',engine:'private',token:'private'},
    {source:'status',code:'transport',count:1,at:'',first:'private',ok:'private'}
   ]));
  });
  await page.reload();
  await page.evaluate(()=>{
   L.offlinePreview=false;
   window.problem='XHR request timed out';
   window.sample={error:'download',stage:'timeout',after:'tcp',http:0,curl:28,net_ms:7001,link:'private'};
  });
  await button('گزارش خطا').click();
  const retry=button('آزمون دوباره');
  const run=async()=>{
   await retry.click();
   await page.waitForFunction(()=>!document.querySelector('.xm-report .primary').disabled);
   return text.innerText();
  };
  await page.waitForFunction(()=>!document.querySelector('.xm-report .primary').disabled);
  assert.match(await text.innerText(),/legacy record/);
  assert.deepEqual(await page.evaluate(()=>probes),[]);
  let current=await run();
  assert.deepEqual(await page.evaluate(()=>probes),[['status','no','no'],['update_check']]);
  assert.match(current,/status \/ transport stage=rpc_timeout rpc_ms=\d+/);
  assert.match(current,/update_check \/ download stage=timeout after=tcp curl=28 http=0 net_ms=7001 rpc_ms=\d+/);
  assert.match(current,/last=\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ/);
  assert.match(await page.locator('.xm-report').innerText(),/پس از اتصال TCP/);
  assert.doesNotMatch(current+await page.evaluate(()=>JSON.stringify(sessionStorage)),/private|example\.org/);
  current=await run();
  assert.match(current,/update_check \/ download \(x2\) stage=timeout/);
  assert.match(current,/first=\S+ last=\S+/);
  for(const [problem,pattern] of [
   ['RPC call to x28.manager/status failed with ubus code 7: Timeout',/stage=rpc_ubus ubus=7/],
   ['RPC call to x28.manager/status failed with HTTP error 503: Unavailable',/stage=rpc_http http=503/],
   ['RPC call to x28.manager/status failed with error -32002: Denied',/stage=rpc_json rpc=-32002/],
   ['RPC call to x28.manager/status returned invalid message frame',/stage=rpc_frame/],
   ['XHR request aborted by browser',/stage=rpc_abort/],
   ['unknown reason',/stage=rpc_error/]
  ]){
   await page.evaluate(s=>{window.problem=s;window.sample={error:'download',stage:'http',http:429,curl:22,net_ms:111};},problem);
   current=await run();
   assert.match(current.split('Panel history')[0],pattern);
   assert.match(current,/stage=http curl=22 http=429/);
  }
  await page.evaluate(()=>{window.problem=null;window.noBus=true;});
  assert.match((await run()).split('Panel history')[0],/stage=wan_status ubus=4/);
  await page.evaluate(async()=>{
   window.noBus=false;
   window.sample={current:'0.19.0-1',version:'0.20.0-1',http:200,net_ms:110,digest:'private'};
   window.engineFailure={engines:{mihomo:{error:'download',stage:'dns',curl:6},private:{error:'failed'}}};
   await diagnostics.declare({method:'install_status'})('private');
  });
  current=await run();
  assert.match(current,/status \/ OK rpc_ms=\d+\nupdate_check \/ OK http=200 net_ms=110 rpc_ms=\d+/);
  assert.match(current,/next_OK=/);
  assert.match(current,/engine_check \/ download engine=mihomo stage=dns curl=6/);
  assert.equal(await page.locator('.xm-report .result.ok').count(),2);
  assert.deepEqual(await page.evaluate(()=>[opens,demoInstall.requests]),[[],[]]);
  assert.equal(await page.locator('.xm-install[open]').count(),0);
  await button('ادامه در GitHub').click();
  const next=new URL(await page.evaluate(()=>opens[0][0]));
  assert.equal(next.searchParams.get('title')+'\n\n'+next.searchParams.get('body').slice(4,-4),current);
  assert.doesNotMatch(current+await page.evaluate(()=>JSON.stringify(sessionStorage)),/private|example\.org/);
  assert(await page.locator('.xm-report').evaluate(el=>el.scrollWidth<=el.clientWidth));
  await button('پاک کردن خطاهای پنل').click();
  assert.doesNotMatch(await text.innerText(),/Recheck|transport|update_check|next_OK/);
  assert.deepEqual(errors,[]);
  console.log('Bounded tab capture, privacy, manual probes, RPC codes, recovery, copy and issue preview passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
