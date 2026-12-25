const {chromium}=require('playwright-core'),path=require('path'),assert=require('assert').strict;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--disable-background-networking']});
 try{
 for(const width of [1150,390,340,810]){
  const p=await b.newPage({viewport:{width,height:1300}});
  p.setDefaultTimeout(5000);
  const errors=[];p.on('pageerror',e=>errors.push(String(e)));
  const btn=name=>p.getByRole('button',{name,exact:true});
  p.on('dialog',d=>d.accept());
  await p.goto('file://'+path.resolve('dist/X28-5G-Manager-preview.html'));
  assert(await p.locator('.tunnelip').isHidden());
  await btn('VPN').click();
  const box=p.locator('.extras'),nets=box.locator('.xnet select');
  await box.locator('summary').click();
  assert.equal(await nets.count(),3);
  assert.equal(await box.locator('input[type=checkbox]').count(),0);
  assert(!(await box.innerText()).includes('پشتیبان'));
  await p.locator('#xm-vlink').fill('vless://12345678-1234-4234-8234-1234567890ab@vpn.example.org:443');
  await p.locator('#xm-vname').fill('سرور دوم');
  await btn('ذخیرهٔ کانفیگ').click();
  await p.locator('#xm-vserver').selectOption('n1');
  await nets.nth(0).selectOption('_direct');
  await nets.nth(1).selectOption('n2');
  await nets.nth(2).selectOption('_default');
  await box.locator('.xclient select').nth(0).selectOption('_direct');
  await box.locator('.xclient select').nth(1).selectOption('n2');
  await box.locator('.xclient select').nth(2).selectOption('_default');
  assert(await box.locator('.xnetwarn').isVisible());
  await box.locator('button.primary').click();
  await p.locator('.xtrial').waitFor();
  assert(await p.locator('.tunnelip').isVisible());
  assert.equal(await p.locator('.simip b').textContent(),'192.0.2.15');
  assert.equal(await p.locator('.tunnelip b').textContent(),'203.0.113.91');
  await btn('اتصال را نگه دار').click();await p.locator('.xtrial').waitFor({state:'hidden'});
  assert.deepEqual(await p.evaluate(()=>vpnState.policy.networks.map(x=>x.route)),['_direct','n2','_default']);
  assert(!await p.evaluate(()=>'backup' in vpnState.policy));
  assert(await box.locator('.xnetwarn').isHidden());
  assert.deepEqual(await p.evaluate(()=>vpnState.policy.devices.map(x=>x.route)),['_direct','n2','_default']);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.locator('.xm').screenshot({path:'dist/networks'+width+'.png'});
  await nets.nth(0).selectOption('_default');
  await box.locator('button.primary').click();await btn('بازگردانی وای‌فای').click();
  await p.locator('.xtrial').waitFor({state:'hidden'});assert.equal(await nets.nth(0).inputValue(),'_direct');
  assert.deepEqual(errors,[]);console.log(width,'device/SSID/LAN/dual-IP controls OK');await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
