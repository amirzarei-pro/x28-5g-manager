const {chromium}=require('playwright-core'),assert=require('assert').strict;
const {openPreview}=require('./panel.cjs');

(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try{
  const p=await b.newPage({viewport:{width:1200,height:760}});
  p.setDefaultTimeout(6000);
  const errors=[];
  p.on('dialog',d=>{errors.push('native '+d.type());d.dismiss()});
  p.on('pageerror',e=>errors.push(String(e)));
  await openPreview(p);
  await p.evaluate(async()=>{
   vpnState.enabled=true;
   document.querySelector('.refreshx').click();
   await document.fonts.ready;
  });
  await p.locator('.tunnelip').waitFor();
  assert.match(await p.locator('.simip').getAttribute('title'),/IPMYP ایران/);
  assert.match(await p.locator('.simip').getAttribute('aria-label'),/IPMYP ایران/);
  assert.match(await p.locator('.tunnelip').getAttribute('title'),/Cloudflare/);
  assert.doesNotMatch(await p.locator('.tunnelip').getAttribute('title'),/IPMYP/);
  await p.evaluate(()=>{
   for(const v of document.querySelectorAll('.exitip b'))v.textContent='192.168.112.222';
  });
  for(const width of [1150,1021,1020,920,886,885,796,795,661,660,406,376,375,340,298]){
   const fits=await p.evaluate(w=>{
    document.querySelector('.xm').style.width=(w+2)+'px';
    const bar=document.querySelector('.topbar');
    const controls=[...bar.querySelectorAll('button,.brand')].map(b=>b.getBoundingClientRect());
    return controls.every(c=>Math.abs(c.y+c.height/2-controls[0].y-controls[0].height/2)<1)
      &&bar.scrollWidth<=bar.clientWidth&&bar.offsetHeight<=66
      &&bar.querySelector('.tools').scrollWidth<=bar.querySelector('.tools').clientWidth;
   },width);
   assert(fits,'header overflow at '+width);
  }
  const dialog=p.locator('dialog.xm-confirm[open]');
  await p.locator('.tunnelip').click();
  assert.match(await dialog.innerText(),/192\.168\.112\.222/);
  assert.match(await dialog.innerText(),/IPMYP ایران/);
  assert.match(await dialog.innerText(),/Cloudflare/);
  await p.keyboard.press('Escape');
  await dialog.waitFor({state:'detached'});
  await p.evaluate(()=>document.querySelector('.xm').style.removeProperty('width'));
  await p.setViewportSize({width:360,height:600});
  const btn=name=>p.getByRole('button',{name,exact:true});
  await btn('حالت تیره').click();
  await btn('5G NSA').click();
  const trigger=btn('آزمایش و اعمال');
  await trigger.click();
  assert.match(await dialog.innerText(),/5G NSA/);
  assert.match(await dialog.innerText(),/۱۵۰/);
  assert.equal(await p.evaluate(()=>data.trial),undefined);
  await p.keyboard.press('Escape');
  await dialog.waitFor({state:'detached'});
  assert.equal(await p.evaluate(()=>data.trial),undefined);
  assert(await trigger.evaluate(b=>b===document.activeElement));
  assert.deepEqual(errors,[]);
  console.log('Single-row header, compact IP details and keyboard dismissal passed');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
