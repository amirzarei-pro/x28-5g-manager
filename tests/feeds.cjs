const {chromium}=require('playwright-core'),path=require('path'),assert=require('assert').strict;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--disable-background-networking']});
 try{
 for(const width of [1150,390,340,810]){
  const p=await b.newPage({viewport:{width,height:1180}});
  p.setDefaultTimeout(3500);
  const errors=[],calls=[];p.on('pageerror',e=>errors.push(String(e)));
  p.on('request',r=>{if(/^https?:/.test(r.url()))calls.push(r.url())});
  const btn=name=>p.getByRole('button',{name,exact:true});
  await p.goto('file://'+path.resolve('dist/X28-5G-Manager-preview.html'));
  await p.evaluate(()=>{vpnState.enabled=true;vpnState.ipv6=true;vpnState.routing=true;vpnState.running=true;vpnState.selected='n1';document.querySelector('.simip').click()});
  await btn('VPN').click();await p.getByText('هستهٔ VPN در حال اجراست').waitFor();
  await btn('ساب‌لینک').click();
  const link=p.locator('#xm-vlink'),name=p.locator('#xm-vname');
  async function visible(value){
   assert.equal(await link.inputValue(),value);
   assert.equal(await link.getAttribute('type'),'text');
   assert.equal(await link.getAttribute('autocomplete'),'off');
   assert(await link.evaluate(n=>getComputedStyle(n).webkitTextSecurity==='none'&&n.spellcheck===false));
  }
  await link.fill('http://bad.example.org');
  await visible('http://bad.example.org');
  await btn('دریافت سرورها').click();await p.getByText('لینک مستقیم HTTPS با دامنهٔ عمومی وارد کنید.').waitFor();
  await btn('کانفیگ تکی').click();assert.equal(await link.inputValue(),'');
  const sample='vless://EXamPle@vpn.example.org:443?path=%2Fa#Example';
  await link.fill(sample);await visible(sample);await name.focus();await visible(sample);
  await link.screenshot({path:'dist/plain-single'+width+'.png'});
  await link.fill('https://example.org/sub/secret-test');await name.fill('اشتراک شخصی');
  await visible('https://example.org/sub/secret-test');
  await link.screenshot({path:'dist/plain-feed'+width+'.png'});
  await btn('دریافت سرورها').click();await btn('به‌روزرسانی').waitFor();
  assert.equal(await link.inputValue(),'');
  assert.equal(await p.locator('#xm-vserver').inputValue(),'n1');
  assert.equal(await p.locator('#xm-vserver option').count(),3);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&!JSON.stringify(localStorage).includes('secret-test')&&!document.body.innerText.includes('secret-test')));
  await p.locator('.xm').screenshot({path:'dist/feeds'+width+'.png'});
  await btn('به‌روزرسانی').click();assert.equal(await p.locator('#xm-vserver option').count(),3);
  p.once('dialog',d=>d.dismiss());await btn('حذف').click();assert.equal(await p.locator('.xsubrow').count(),1);
  p.once('dialog',d=>d.accept());await btn('حذف').click();assert.equal(await p.locator('.xsubrow').count(),0);
  assert.equal(await p.locator('#xm-vserver').inputValue(),'n1');
  assert.deepEqual(errors,[]);assert.deepEqual(calls,[]);console.log(width,'subscriptions OK');await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
