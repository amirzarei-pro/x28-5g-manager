const {chromium}=require('playwright-core'),assert=require('assert').strict;
const {openPreview,decide}=require('./panel.cjs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try{
  const p=await b.newPage({viewport:{width:1120,height:1000}});
  p.setDefaultTimeout(12000);
  const errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('dialog',d=>{errors.push(d.type());d.dismiss();});
  await openPreview(p);
  const btn=name=>p.getByRole('button',{name,exact:true});
  const field=name=>p.getByLabel(name,{exact:true});
  assert.equal(await p.evaluate(()=>remoteReads),0);
  await btn('دسترسی از راه دور').click();
  const root=p.locator('.xm-remote');
  const https=field('اتصال رمزگذاری‌شده (HTTPS)'),mtls=field('الزام گواهی دستگاه (mTLS)');
  assert(await https.isChecked());
  assert.equal(await field('پورت').inputValue(),'8443');
  assert.equal(await field('تلاش ناموفق مجاز').inputValue(),'5');
  assert.equal(await field('خروج خودکار (دقیقه)').inputValue(),'10');
  assert.match(await root.innerText(),/IP ثابت عمومی/);
  await p.evaluate(()=>document.fonts.ready);
  await root.screenshot({path:'dist/remote-desktop.png'});
  for(const width of [1150,920,830,767,540,390,340]){
   await p.setViewportSize({width,height:850});
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('.tabsx').scrollWidth<=document.querySelector('.tabsx').clientWidth),String(width));
  }
  await root.screenshot({path:'dist/remote-mobile.png'});
  await https.uncheck();assert(await mtls.isDisabled());
  assert.match(await root.innerText(),/بدون رمزگذاری/);
  await field('نام کاربری').fill('tester');
  await field('رمز عبور').fill('demonstration-only-password');
  await field('اپراتور IP ثابت عمومی و دسترسی ورودی را تأیید کرده است.').check();
  const save=btn('فعال‌سازی دسترسی از راه دور');
  await decide(p,save,false);
  assert.equal(await p.evaluate(()=>remoteDemo.active),false);
  await decide(p,save);
  await btn('غیرفعال کردن دسترسی').waitFor();
  assert.equal(await p.evaluate(()=>remoteDemo.settings.https),false);
  assert.equal(await field('رمز عبور').inputValue(),'');
  await https.check();await mtls.check();
  await field('رمز عبور').fill('another-demonstration-password');
  await field('اپراتور IP ثابت عمومی و دسترسی ورودی را تأیید کرده است.').check();
  await decide(p,btn('ذخیره و راه‌اندازی دوباره'));
  assert(await p.evaluate(()=>remoteDemo.paired&&remoteDemo.settings.https));
  assert.equal(await root.locator('.xr-log').count(),2);
  await decide(p,btn('غیرفعال کردن دسترسی'));
  assert.equal(await p.evaluate(()=>remoteDemo.active),false);
  assert.doesNotMatch(await p.evaluate(()=>JSON.stringify([sessionStorage,localStorage,remoteDemo])),/demonstration/);
  await btn('شبکه و باندها').click();
  await p.evaluate(()=>remoteDemo.installed=false);
  await btn('دسترسی از راه دور').click();
  await decide(p,btn('نصب افزونهٔ دسترسی از راه دور'),false);
  assert.deepEqual(errors,[]);
  console.log('Remote tab, responsive layout, static IP, TLS/HTTP confirmations, no secret retention and opt-in install passed');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
