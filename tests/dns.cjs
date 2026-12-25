const {chromium}=require('playwright-core'),path=require('path'),assert=require('assert').strict;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--disable-background-networking']});
 try{
 for(const width of [1440,768,360]){
  const p=await browser.newPage({viewport:{width,height:1080}}),errors=[];
  p.setDefaultTimeout(3500);
  p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.accept());
  await p.goto('file://'+path.resolve('dist/X28-5G-Manager-preview.html'));
  const b=name=>p.getByRole('button',{name,exact:true});
  await p.evaluate(()=>{
   const declare=rpc.declare;
   window.sent=[];
   rpc.declare=spec=>async(...args)=>{
    sent.push([spec.method,...args]);
    if(spec.method==='changes'&&window.block)return {changes:{network:[['set']]}};
    if(spec.method==='dns_test'&&window.fail)return {ok:false};
    return declare(spec)(...args);
   };
  });
  assert.equal(await p.locator('.xm-profiles summary').count(),1);
  assert.equal(await b('پروفایل‌ها').count(),0);
  await b('DNS و کش').click();
  await p.getByLabel('دامنهٔ آزمون').selectOption('instagram');
  await b('آزمون DNS').click();
  await p.getByText('درخواست اول',{exact:true}).waitFor();
  assert(await p.locator('.footx').isHidden());
  assert.deepEqual(await p.evaluate(()=>sent.map(a=>a[0])),['dns_status','dns_test']);
  assert.deepEqual(await p.evaluate(()=>sent[1]),['dns_test','instagram']);
  assert.equal(await p.locator('#xm-pane-2').getByText(/PassWall|VPN|Xray/i).count(),0);
  for(const theme of ['light','dark']){
   if(theme==='dark')await p.locator('.theme-btn').click();
   await p.evaluate(()=>document.fonts.ready);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await p.locator('#xm-pane-2').screenshot({path:'dist/dns-'+theme+width+'.png'});
  }
  await p.getByLabel('ارائه‌دهنده').selectOption('custom');
  await p.getByLabel('آدرس IPv4').fill('999.3.1.2');
  await b('بازبینی تغییر DNS').click();
  assert.equal(await p.getByLabel('آدرس IPv4').getAttribute('aria-invalid'),'true');
  await p.getByLabel('ارائه‌دهنده').selectOption('9.9.9.9');
  const extra=p.getByLabel('سرور دوم');
  await extra.fill('9.9.9.9');await b('بازبینی تغییر DNS').click();
  assert.equal(await extra.getAttribute('aria-invalid'),'true');
  await extra.fill('۱۴۹.۱۱۲.۱۱۲.۱۱۲');
  await b('بازبینی تغییر DNS').click();
  await p.waitForFunction(()=>sent.some(a=>a[0]==='set'));
  const writes=()=>p.evaluate(()=>sent.filter(a=>a[0]==='set'));
  assert.deepEqual(await writes(),[['set','dhcp','sample',{noresolv:'1',server:['9.9.9.9','149.112.112.112']}]]);
  const cache=p.getByLabel('تعداد رکورد در dnsmasq');
  await cache.fill('۵۰۰۰');await b('بازبینی ظرفیت').click();
  assert.equal(await cache.getAttribute('aria-invalid'),'true');
  await cache.fill('۲۰۴۸');await p.evaluate(()=>window.block=true);await b('بازبینی ظرفیت').click();
  assert.equal((await writes()).length,1);
  await p.evaluate(()=>window.block=false);await b('بازبینی ظرفیت').click();
  assert.deepEqual((await writes())[1],['set','dhcp','sample',{cachesize:'2048'}]);
  await b('پاک کردن کش DNS').click();
  await p.getByText(/درخواست پاک‌سازی برای/).waitFor();
  await p.evaluate(()=>window.fail=true);await b('آزمون DNS').click();
  await p.getByText(/پاسخ کامل دریافت نشد/).waitFor();
  await p.evaluate(()=>{dnsDemo.upstream={mode:'manual',first:'8.8.8.8'};delete dnsDemo.stats;});
  await b('تازه‌سازی وضعیت').click();
  await p.getByLabel('ارائه‌دهنده').selectOption('auto');
  await b('بازبینی تغییر DNS').click();
  assert.deepEqual(await p.evaluate(()=>sent.find(a=>a[0]==='delete')),['delete','dhcp','sample',['server','noresolv']]);
  await p.evaluate(()=>{dnsDemo.upstream={mode:'advanced'};});
  await b('تازه‌سازی وضعیت').click();await p.getByText(/تنظیمات اختصاصی/).waitFor();
  assert.equal(await b('بازبینی تغییر DNS').count(),0);
  assert(await b('بازبینی ظرفیت').isEnabled());
  assert.deepEqual(errors,[]);await p.close();console.log('DNS UI passed',width);
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
