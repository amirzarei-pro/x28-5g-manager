const {decide,openPreview}=require('./panel.cjs');
const {chromium}=require('playwright-core'),assert=require('assert').strict;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--disable-background-networking']});
 try{
  for(const width of [1150,390,340,810]){
   const p=await b.newPage({viewport:{width,height:1200}});
   p.setDefaultTimeout(3500);
   const errors=[],traffic=[];
   p.on('pageerror',e=>errors.push(String(e)));
   await openPreview(p);
   p.on('request',r=>{if(r.url().startsWith('http'))traffic.push(r.url())});
   const ip=p.locator('.simip b'),rules=p.locator('.xpolicy:not(.extras)');
   assert.equal(await ip.innerText(),'192.0.2.15');
   await p.getByRole('button',{name:'VPN',exact:true}).click();
   await rules.locator('summary').click();
   await rules.locator('input').first().check();await rules.locator('input').last().check();
   await rules.locator('textarea').first().fill('example.com\n203.0.113.0/24');
   await rules.locator('textarea').last().fill('example.ir\n192.0.2.25');
   await decide(p,rules.locator('button.primary'),false);
   assert.equal(await p.evaluate(()=>vpnState.enabled),false);
   await decide(p,rules.locator('button.primary'));
   await p.waitForFunction(()=>document.querySelector('.tunnelip b').textContent==='203.0.113.91'&&!document.querySelector('.tunnelip').hidden);
   assert.deepEqual(await p.evaluate(()=>vpnState.policy),{ir:true,geo:true,networks:await p.evaluate(()=>demoNetworks.map(n=>({...n,route:'',separate:false}))),devices:[],direct:'example.com\n203.0.113.0/24',proxy:'example.ir\n192.0.2.25'});
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await p.locator('.xm').screenshot({path:'dist/route'+width+'.png'});
   await rules.locator('textarea').first().fill('');
   await rules.getByText('لغو ویرایش').click();
   assert.equal(await rules.locator('textarea').first().inputValue(),'example.com\n203.0.113.0/24');
   await decide(p,p.getByRole('button',{name:'خاموش کردن VPN',exact:true}));
   await p.waitForFunction(()=>document.querySelector('.simip b').textContent==='192.0.2.15'&&document.querySelector('.tunnelip').hidden);
   assert.deepEqual(errors,[]);assert.deepEqual(traffic,[]);
   console.log('IP display, confirm, rules and responsive test OK',width);await p.close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
