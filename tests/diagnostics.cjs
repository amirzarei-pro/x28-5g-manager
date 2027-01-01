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
  });
  const body=preview.replace('const diagnostics=(function()',`
   const declare=rpc.declare;
   rpc.declare=options=>async function(...args){
    if(options.method==='diagnostics'){
     reads++;
     if(window.fail)throw Error('private');
     return {panel:'0.16.0-1',openwrt:'23.05.5',kernel:'private',logread:true,
      events:[{source:'kernel',code:'oom',count:2,at:'private'},{source:'private',code:'oom',count:1}]};
    }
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
  await button('بستن').click();
  await page.evaluate(()=>{L.offlinePreview=false;});
  await button('گزارش خطا').click();
  await page.waitForFunction(()=>!document.querySelector('.xm-report .primary').disabled);
  const report=await text.innerText();
  assert.match(report,/vpn_status \/ failed @ policy\.lua:87 \(x2\)/);
  assert.match(report,/TypeError @ vpn\.js:98:14/);
  assert.match(report,/RangeError @ x28-manager\.js:87:5/);
  assert.match(report,/kernel \/ oom \(x2\)/);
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
  assert.deepEqual(errors,[]);
  console.log('Tab-only capture, preview, privacy, confirmation and disconnected modem passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
