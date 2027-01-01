const {decide,openPreview}=require('./panel.cjs');
const {chromium}=require('playwright-core'),assert=require('assert').strict;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--disable-background-networking']});
 try{
 for(const width of [1150,390,340,810]){
  const p=await b.newPage({viewport:{width,height:1200}});
  p.setDefaultTimeout(6000);
  const errors=[];p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
  const btn=name=>p.getByRole('button',{name,exact:true});
  await openPreview(p);
  await btn('منبع اینترنت').click();
  await p.locator('.upl').waitFor();
  assert.deepEqual(await p.evaluate(()=>upCalls),[]);
  await btn('اسکن وای‌فای').click();await p.locator('.ures button').first().click();
  await p.getByLabel('رمز وای‌فای').fill('dummy-only');await btn('ذخیره و انتخاب').click();
  assert.equal(await p.getByLabel('رمز وای‌فای').inputValue(),'');
  await btn('خودکار').click();await p.getByLabel('اولویت سوم').selectOption('wire');
  await p.getByLabel('اولویت اول').selectOption('wire');
  await p.getByLabel('اولویت دوم').selectOption('wifi');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.locator('.xm').screenshot({path:'dist/uplink'+width+'.png'});
  await decide(p,btn('آزمایش اتصال'),false);await decide(p,btn('اسکن اپراتورها'),false);
  assert.deepEqual(await p.evaluate(()=>upCalls),['scan','save']);
  await decide(p,btn('حذف شبکه'),false);
  assert.deepEqual(await p.evaluate(()=>upCalls),['scan','save']);
  if(width===1150){
   await decide(p,btn('آزمایش اتصال'));await btn('اتصال را تأیید می‌کنم').click();
   assert.deepEqual(await p.evaluate(()=>upState.order),['wire','wifi','sim']);
   await btn('دستی').click();await p.locator('.uchoose button').first().click();await decide(p,btn('آزمایش اتصال'));
   await btn('بازگشت به منبع قبلی').click();await p.locator('.uprompt').waitFor({state:'hidden'});
   assert.equal(await p.evaluate(()=>upState.mode),'auto');
   await p.getByLabel('اپراتور',{exact:true}).selectOption('43211');
   await p.getByLabel('حالت شبکه',{exact:true}).selectOption('sa');
   await decide(p,btn('آزمایش شبکهٔ موبایل'));await btn('بازگشت فوری').waitFor();
   assert.equal(await p.evaluate(()=>data.config.plmn),'43211');await btn('بازگشت فوری').click();
  }
  assert.deepEqual(errors,[]);console.log(width,'uplink, saved network, priority and scan OK');await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
