const {chromium}=require('playwright-core'),path=require('path'),assert=require('assert').strict;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--disable-background-networking']});
 try{
 for(const width of [1220,390,980,768,340]){
 const page=await browser.newPage({viewport:{width,height:1050}});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>d.accept());
 page.setDefaultTimeout(3000);
 const btn=(name)=>page.getByRole('button',{name,exact:true});
 await page.goto('file://'+path.resolve('dist/X28-5G-Manager-preview.html'));
 await page.waitForSelector('.xm .tech');
 assert.deepEqual(await page.locator('.tabsx button').allTextContents(),['شبکه و باندها','سلول‌های اطراف','بهینه‌سازی','پیام‌ها','VPN','منابع','منبع اینترنت']);
 assert(await page.locator('.tabsx button').evaluateAll(buttons=>buttons.every(b=>b.querySelector('path')?.getAttribute('d')?.startsWith('M')&&document.getElementById(b.getAttribute('aria-controls'))?.getAttribute('aria-label')===b.textContent)));
 await page.evaluate(async()=>{for(let i=0;i<30;i++){document.querySelector('.xm .refreshx').click();await new Promise(r=>setTimeout(r,12));}});
 await btn('B3').click();await btn('B7').click();await btn('n78').click();
 await page.evaluate(async()=>{await document.fonts.ready;await Promise.all(document.getAnimations().map(a=>a.finished));});
 assert(await page.evaluate(()=>[...document.fonts].some(f=>f.family==='XM'&&f.status==='loaded'))); await page.screenshot({path:'dist/view'+width+'.png',fullPage:true});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await btn('5G NSA').click(); await page.locator('.xm-profiles summary').click();await page.locator('input[placeholder="نام پروفایل"]').fill('آزمایش <b>');await btn('ذخیرهٔ پیش‌نویس').click();
 await btn('بارگذاری').click();await btn('آزمایش و اعمال').click();await btn('بازگشت فوری').click();
 await btn('5G SA').click();await btn('آزمایش و اعمال').click();await btn('اتصال را بررسی کردم، نگه دار').click();
 await btn('بازنشانی NR').click();await btn('آزمایش و اعمال').click();await btn('اتصال را بررسی کردم، نگه دار').click();
 await btn('سلول‌های اطراف').click();await btn('انتخاب').first().click(); assert.equal(await page.locator('input[aria-label="EARFCN:PCI"]').inputValue(),'1500:216');
 await btn('بهینه‌سازی').click();await page.locator('.xm-auto summary').click();await btn('شروع آزمون').click();await btn('توقف و بازگشت').click();
 assert.deepEqual(errors,[]); console.log('UI OK',width); await page.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
