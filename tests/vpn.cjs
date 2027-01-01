const {decide,openPreview}=require('./panel.cjs');
const {chromium}=require('playwright-core'),assert=require('assert').strict;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--disable-background-networking']});
 try{
 for(const width of [1150,390,340,900]){
  const p=await browser.newPage({viewport:{width,height:1150}});
  p.setDefaultTimeout(4200);
  const errors=[];p.on('pageerror',e=>errors.push(String(e)));
  const btn=(name)=>p.getByRole('button',{name,exact:true});
  await openPreview(p);
  await btn('VPN').click();
  await p.getByText('VPN خاموش است').waitFor();
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.locator('.xm').screenshot({path:'dist/vpn'+width+'.png'});
  if(width===1150||width===340){
   const link=p.locator('#xm-vlink');
   await link.fill('invalid');await btn('ذخیرهٔ کانفیگ').click();
   await p.getByText(/لینک خوانده نشد/).waitFor();
   const dummy='vless://12345678-1234-4234-8234-1234567890ab@vpn.example.org:443';
   await link.fill(dummy);await btn('شبکه و باندها').click();await btn('VPN').click();assert.equal(await link.inputValue(),'');
   await link.fill(dummy);await p.locator('#xm-vname').fill('سرور تست');
   await btn('ذخیرهٔ کانفیگ').click();
   assert.equal(await link.inputValue(),'');assert.equal(await p.locator('#xm-vserver').inputValue(),'n2');
   assert.equal(await p.evaluate(()=>vpnState.enabled),false);
   await decide(p,btn('روشن کردن VPN'),false);assert.equal(await p.evaluate(()=>vpnState.enabled),false);
   await decide(p,btn('روشن کردن VPN'));
   await p.getByText('هستهٔ VPN در حال اجراست').waitFor();
   await decide(p,btn('خاموش کردن VPN'));await p.getByText('VPN خاموش است').waitFor();
   assert.equal(await p.evaluate(()=>JSON.stringify(localStorage).includes('vpn.example.org')),false);
   await p.evaluate(()=>{vpnState.nodes=[];vpnState.enabled=true;vpnState.running=false;});
   await btn('بررسی وضعیت').click();assert(await btn('خاموش کردن VPN').isEnabled());
  }
  assert.deepEqual(errors,[]);console.log(width,'VPN passed');await p.close();
 }
 } finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
