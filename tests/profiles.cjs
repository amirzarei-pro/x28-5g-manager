const {chromium}=require('playwright-core'),path=require('path'),assert=require('assert').strict;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--disable-background-networking']});
 try{
 for(const width of [1150,390,340,810]){
  const p=await b.newPage({viewport:{width,height:1180}});
  p.setDefaultTimeout(3500);
  const errors=[];p.on('pageerror',e=>errors.push(String(e)));
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('unexpected network')});
  const btn=name=>p.getByRole('button',{name,exact:true});
  await p.goto('file://'+path.resolve('dist/X28-5G-Manager-preview.html'));
  await p.evaluate(()=>{
   for(const [i,k] of ['wireguard','tuic','openvpn','openconnect','awg','hysteria2'].entries()){
    vpnState.nodes.push({id:'profile'+i,name:['خانه','برلین','دفتر','شرکت','هلسینکی','آمستردام'][i],protocol:k});
   }
   vpnState.enabled=vpnState.ipv6=vpnState.routing=vpnState.running=true;vpnState.selected='profile0';
   document.querySelector('.simip').click();
  });
  await btn('VPN').click();
  await p.getByText('هستهٔ VPN در حال اجراست').waitFor();
  const search=p.locator('.xbar input'),server=p.locator('#xm-vserver'),upload=p.locator('.xdrop input'),pass=p.locator('#xm-vpass');
  await search.fill('tuic');assert.equal(await server.inputValue(),'profile1');
  await search.fill('missing');assert(await server.isDisabled());
  await search.fill('');assert.equal(await server.inputValue(),'profile0');
  await btn('فایل').click();
  assert(await pass.isHidden());
  await p.mouse.move(0,0);await p.locator('.xm').screenshot({animations:'disabled',path:'dist/multi'+width+'.png'});
  await upload.setInputFiles({name:'oversize.conf',mimeType:'text/plain',buffer:Buffer.alloc(32769)});
  await p.getByText(/حجم فایل/).waitFor();
  await upload.setInputFiles({name:'lab.ovpn',mimeType:'text/plain',buffer:Buffer.from('test')});
  assert(await pass.isVisible());await pass.fill('synthetic-password');
  await btn('ذخیرهٔ کانفیگ').click();await p.getByText(/ذخیره شد/).waitFor();
  assert.equal(await pass.inputValue(),'');assert.equal(await server.inputValue(),'n8');
  await btn('حساب').click();assert.equal(await pass.getAttribute('type'),'password');
  await p.locator('#xm-vlink').fill('vpn.example.org:443');await p.locator('#xm-vuser').fill('unit');await pass.fill('synthetic-password');
  await btn('ذخیرهٔ کانفیگ').click();await p.getByText(/ذخیره شد/).waitFor();
  assert.equal(await pass.inputValue(),'');assert.equal(await server.inputValue(),'n9');
  await btn('کانفیگ تکی').click();
  for(const k of ['hy2','hysteria2','tuic','wireguard']){
   await p.locator('#xm-vlink').fill(k+'://example');await btn('ذخیرهٔ کانفیگ').click();
   await p.getByText(/ذخیره شد/).waitFor();assert.equal(await p.locator('#xm-vlink').inputValue(),'');
  }
  await btn('فایل').click();
  await upload.setInputFiles({name:'example.conf',mimeType:'text/plain',buffer:Buffer.from('[Interface]\n[Peer]\n[Peer]')});
  await btn('ذخیرهٔ کانفیگ').click();await p.getByText(/همهٔ Peerها ذخیره شدند/).waitFor();
  assert.equal(await p.locator('.xchoice b').innerText(),'WireGuard · Multi-peer');
  assert.equal(await p.locator('.vpath b').innerText(),'WireGuard');
  if(width===1150||width===390)await p.locator('.xm').screenshot({animations:'disabled',path:'dist/peers'+width+'.png'});
  assert(await p.evaluate(()=>vpnState.selected==='profile0'&&vpnState.enabled&&!JSON.stringify(localStorage).includes('synthetic')&&document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);console.log(width,'multi UX, import, filtering and no background traffic OK');await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
