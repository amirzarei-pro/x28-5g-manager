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
   if(theme==='dark'){await p.locator('.theme-btn').click();await p.waitForTimeout(180);}
   await p.evaluate(()=>document.fonts.ready);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await p.locator('#xm-pane-2').screenshot({path:'dist/dns-'+theme+width+'.png'});
  }
  const fields=p.locator('.drows input'), addresses=()=>fields.evaluateAll(nodes=>nodes.map(n=>n.value));
  const writes=()=>p.evaluate(()=>sent.filter(a=>a[0]==='set'));
  const review=b('بازبینی تغییر DNS');
  assert.deepEqual(await p.locator('.drows bdi').allTextContents(),['192.0.2.53','192.0.2.54']);
  assert.equal(await fields.count(),0);
  await b('ویرایش سرور ۱').click();
  assert(await fields.first().evaluate(el=>el===document.activeElement));
  await fields.first().fill('999.3.1.2');await review.click();
  assert.equal(await fields.first().getAttribute('aria-invalid'),'true');
  await fields.first().fill('192.0.2.54');await review.click();
  assert.equal(await fields.last().getAttribute('aria-invalid'),'true');
  await b('لغو ویرایش').click();
  await b('حذف سرور ۱').click();await b('حذف سرور ۱').click();
  assert(await review.isDisabled());
  await b('افزودن سرور').click();await fields.first().fill('۹.۹.۹.۹');
  await b('افزودن Google 8.8.8.8').click();await b('افزودن Google 8.8.8.8').click();
  await b('افزودن سرور').click();await fields.last().fill('2001:0db8::1');
  assert.deepEqual(await addresses(),['9.9.9.9','8.8.8.8','2001:0db8::1']);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await b('خودکار').click();await b('دستی').click();
  assert.equal(await fields.count(),3);
  assert.deepEqual(await writes(),[]);
  await review.click();
  await p.waitForFunction(()=>sent.some(a=>a[0]==='set'));
  assert.deepEqual(await writes(),[['set','dhcp','sample',{noresolv:'1',server:['9.9.9.9','8.8.8.8','2001:db8::1']}]]);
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
  await p.evaluate(()=>{dnsDemo.upstream={mode:'manual',servers:['8.8.8.8'],automatic:['192.0.2.1','192.0.2.2']};delete dnsDemo.stats;});
  await b('تازه‌سازی وضعیت').click();
  await b('خودکار').click();await b('حذف سرور ۱').click();
  assert.deepEqual(await addresses(),['192.0.2.2']);
  await b('لغو ویرایش').click();await b('خودکار').click();
  await b('بازبینی تغییر DNS').click();
  assert.deepEqual(await p.evaluate(()=>sent.find(a=>a[0]==='delete')),['delete','dhcp','sample',['server','noresolv']]);
  await p.evaluate(()=>{dnsDemo.upstream={mode:'auto',automatic:[]};});
  await b('تازه‌سازی وضعیت').click();await p.getByText(/هنوز آدرسی/).waitFor();
  await b('افزودن سرور').click();await fields.first().fill('1.1.1.1');
  await p.evaluate(()=>dnsDemo.upstream.automatic=['192.0.2.27']);
  await review.click();await p.getByText(/وضعیت مودم تغییر کرده/).waitFor();
  assert.equal((await writes()).length,2);
  await p.evaluate(()=>{dnsDemo.busy=true;dnsDemo.upstream.automatic=['2001:db8:1111:2222:3333:4444:5555:6666'];});
  await b('تازه‌سازی وضعیت').click();
  assert(await b('دستی').isDisabled());
  assert(await p.locator('.drows bdi').first().evaluate(el=>el.scrollWidth<=el.clientWidth));
  assert.equal(await fields.count(),0);
  await p.evaluate(()=>{dnsDemo.busy=false;dnsDemo.upstream={mode:'advanced'};});
  await b('تازه‌سازی وضعیت').click();await p.getByText(/تنظیمات اختصاصی/).waitFor();
  assert.equal(await b('بازبینی تغییر DNS').count(),0);
  assert(await b('بازبینی ظرفیت').isEnabled());
  assert.deepEqual(errors,[]);await p.close();console.log('DNS UI passed',width);
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
