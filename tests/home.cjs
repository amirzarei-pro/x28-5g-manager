const {chromium}=require('playwright-core'),assert=require('assert').strict;
const {openPreview,decide}=require('./panel.cjs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try{
  const p=await b.newPage({viewport:{width:1130,height:1050}});
  p.setDefaultTimeout(7000);
  const errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('dialog',d=>{errors.push(d.type());d.dismiss()});
  await openPreview(p);
  const btn=name=>p.getByRole('button',{name,exact:true});
  const field=name=>p.getByLabel(name,{exact:true});
  const root=p.locator('#xm-pane-7');
  await btn('پیشرفته').click();
  assert.equal(await p.evaluate(()=>homeReads),0);
  await btn('دستگاه‌ها').click();
  const row=p.locator('.xd-line').filter({hasText:'Laptop'});
  await row.waitFor();
  assert.equal(await p.locator('.xd-line').count(),3);
  await p.evaluate(()=>document.fonts.ready);
  await root.screenshot({path:'dist/devices-desktop.png'});
  for(const width of [1050,850,715,540,390,340,320]){
   await p.setViewportSize({width,height:900});
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width));
  }
  await root.screenshot({path:'dist/devices-mobile.png'});
  await field('جست‌وجوی دستگاه').fill('laptop');
  assert.equal(await p.locator('.xd-line').count(),1);
  await decide(p,btn('قطع وای‌فای'),false);
  assert.deepEqual(await p.evaluate(()=>homeActions),[]);
  await decide(p,btn('بستن اینترنت'));
  await decide(p,btn('باز کردن اینترنت'));
  await decide(p,btn('قطع وای‌فای'));
  assert.equal(await btn('قطع وای‌فای').count(),0);
  await btn('تنظیمات').click();
  const start=field('شروع خواب'),finish=field('بیداری');
  assert.equal(await start.inputValue(),'23:00');
  await finish.fill('23:00');await btn('فعال‌سازی برنامه').click();
  await p.getByText(/ساعت شروع و پایان باید/).waitFor();
  await finish.fill('07:15');
  await btn('جمعه').click();
  await btn('خاموش کردن وای‌فای').click();
  await decide(p,btn('فعال‌سازی برنامه'),false);
  await decide(p,btn('فعال‌سازی برنامه'));
  await btn('رد کردن نوبت بعدی').waitFor();
  assert.deepEqual(await p.evaluate(()=>homeDemo.settings),{action:'save',start:'23:00',finish:'07:15',mode:'wifi',days:[6,0,1,2,3,4]});
  await root.screenshot({path:'dist/hours-mobile.png'});
  for(const width of [320,340,390,520,710,858,920,1120]){
   await p.setViewportSize({width,height:980});
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('.xh-box,.advanced-nav')].every(e=>e.scrollWidth<=e.clientWidth)),String(width));
  }
  await root.screenshot({path:'dist/hours-desktop.png'});
  await decide(p,btn('رد کردن نوبت بعدی'));
  await decide(p,btn('برگرداندن نوبت'));
  await btn('توقف اینترنت دستگاه‌ها').click();
  await decide(p,btn('ذخیرهٔ تغییرات'));
  assert.equal(await p.evaluate(()=>homeDemo.settings.mode),'internet');
  await p.evaluate(()=>{homeDemo.active='internet';homeDemo.started=true;});
  await btn('تازه‌سازی برنامه').click();
  await decide(p,btn('بیدار کردن الآن'));
  await decide(p,btn('غیرفعال کردن برنامه'));
  assert.deepEqual(await p.evaluate(()=>homeActions),['pause','allow','kick','save','skip','resume','save','skip','disable']);
  assert.deepEqual(errors,[]);
  console.log('Devices, filter, local confirmations, both schedule modes, days, skip, wake, disable and mobile layout passed');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
