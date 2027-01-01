const {decide,openPreview}=require('./panel.cjs');
const {chromium}=require('playwright-core'),assert=require('assert').strict;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--disable-background-networking']});
 try{for(const w of [1150,390,340]){
  const page=await b.newPage({viewport:{width:w,height:950}});page.setDefaultTimeout(3200);
  const bad=[];page.on('pageerror',e=>bad.push(e.message));
  const btn=(name)=>page.getByRole('button',{name,exact:true});
  await openPreview(page);
  page.on('request',r=>{if(!/^(file:|data:)/.test(r.url()))bad.push('external request')});
  await page.evaluate(()=>{window.n=0;const initial=fs.exec;fs.exec=(...a)=>{window.n++;return initial(...a);};});
  await btn('پیام‌ها').click();await page.locator('.threads button').nth(1).click();
  assert.equal(await page.locator('.bubble').count(),2);
  assert.equal(await page.evaluate(()=>window.n),1);
  await page.locator('textarea').fill('سلام، پیام آزمایشی');
  await decide(page,btn('＋ پیام جدید'),false);
  assert.equal(await page.locator('textarea').inputValue(),'سلام، پیام آزمایشی');
  await page.evaluate(async()=>{await document.fonts.ready;await Promise.all(document.getAnimations().map(a=>a.finished));});
  await page.screenshot({path:'dist/messages'+w+'.png',fullPage:true});
  const click=(name,accept)=>decide(page,btn(name),accept);
  await click('ارسال پیامک',false);assert.equal(await page.evaluate(()=>window.n),1);
  await click('ارسال پیامک',true);await page.getByText('سلام، پیام آزمایشی',{exact:true}).waitFor();assert.equal(await page.locator('.bubble').count(),3);
  await btn('＋ پیام جدید').click();await page.locator('#xm-to').fill('۰۹۱۲۰۰۰۰۰۰۱');await page.locator('textarea').fill('<img onerror=alert()>');await click('ارسال پیامک',true);
  assert.equal(await page.locator('.bubble img').count(),0);assert.equal(await page.locator('.bubble').count(),1);
  await btn('کد USSD').click();const code=page.locator('.replyBox input');
  await code.fill('*۱۲۳#');await click('اجرای کد',false);assert.equal(await code.inputValue(),'*۱۲۳#');
  await click('اجرای کد',true);await btn('ارسال پاسخ').waitFor();
  await page.screenshot({path:'dist/ussd'+w+'.png',fullPage:true});
  await code.fill('۱');await click('ارسال پاسخ',true);await page.getByText(/گیگابایت باقی/).waitFor();
  await code.fill('bad');await btn('اجرای کد').click();await page.getByText(/کد باید/).waitFor();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await btn('شبکه و باندها').click();await btn('آزمایش و اعمال').waitFor();
  assert.deepEqual(bad,[]);await page.close();console.log('SMS/USSD offline UI OK',w);
 }}finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
