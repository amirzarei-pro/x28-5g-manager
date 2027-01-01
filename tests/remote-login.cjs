const {chromium}=require('playwright-core'),assert=require('assert').strict;
(async()=>{
 const origin=process.argv[2];
 assert.match(origin,/^http:\/\/127\.0\.0\.1:\d+$/);
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try{
  const p=await b.newPage({viewport:{width:390,height:800}});
  p.setDefaultTimeout(12000);
  const errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('request',r=>{if(!r.url().startsWith(origin+'/'))errors.push('external URL');});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await p.goto(origin);
  await p.getByLabel('نام کاربری').fill('tester');
  await p.getByLabel('رمز عبور').fill('demonstration-only-password');
  await p.getByRole('button',{name:'ورود به پنل'}).click();
  try{await p.waitForSelector('.xm .tech');}catch(e){throw Error(e+' '+errors.join(' '));}
  await p.waitForFunction(()=>document.querySelector('.tech').textContent==='4G+5G'||document.querySelector('.tech').textContent.includes('5G'));
  assert.deepEqual(await p.locator('.tabsx button:visible').allTextContents(),['شبکه و باندها','سلول‌های اطراف','منابع']);
  assert(await p.getByRole('button',{name:'آزمایش و اعمال'}).isDisabled());
  await p.getByRole('button',{name:'سلول‌های اطراف',exact:true}).click();
  await p.getByRole('button',{name:'منابع',exact:true}).click();
  await p.getByRole('button',{name:'خروج',exact:true}).click();
  await p.getByLabel('نام کاربری').waitFor();
  assert.deepEqual(errors.filter(m=>!m.includes('404')),[]);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
