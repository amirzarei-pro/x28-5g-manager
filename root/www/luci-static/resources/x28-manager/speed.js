'use strict';
'require baseclass';
'require x28-manager.diagnostics as diagnostics';

const measure=diagnostics.declare({object:'x28.manager',method:'speed',params:['kind','mb','source','server'],reject:true,nobatch:true});

// Keep rpcd's per-request ceiling. Multiples of five preserve the combined
// split even when LibreSpeed rounds downloads to whole MiB. Leave >5 units
// for the last request so a fractional remainder is never sent on its own.
function splitSize(total,libre){
 return libre?Math.floor(total/1048576*4/5)*1048576:total*4/5;
}
function* transfers(step,total,libre){
 const unit=libre?1048576:1000000;
 do{
  const chunk=total>20*unit?15*unit:total;
  const down=splitSize(chunk,libre);
  const size=step==='both_down'?down:step==='both_up'?chunk-down:chunk;
  yield {size,mb:String(chunk/unit)};
  total-=chunk;
 }while(total>0);
}

async function browserProbe(kind,size,controller,progress,server){
 const upload=kind.endsWith('up'),libre=server==='fra',my=server==='my';
 const report=my&&(upload||!size);
 const url=my?'https://myipspeed.com/speedtest/'+(upload?'upload':size?'download?size='+size:'ping'):
  libre?'https://fra.speedtest.clouvider.net/backend/'+(upload||!size?'empty.php?cors=true':'garbage.php?cors=true&ckSize='+size/1048576):
  'https://speed.cloudflare.com/'+(upload?'__up':'__down?bytes='+size);
 const request={signal:controller.signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'};
 if(upload)Object.assign(request,{method:'POST',headers:{'Content-Type':'text/plain'},body:new Uint8Array(size)});
 // An active download may outlive the first eight seconds. Never retry a transfer.
 const start=performance.now(),limit=size?30000:8000;
 let timer,expired=false,bytes=0,last=start,painted=start;
 function check(){
  const now=performance.now();
  const remaining=Math.min(start+limit-now,upload?Infinity:last+8000-now);
  if(remaining>0){timer=setTimeout(check,Math.ceil(remaining));return;}
  expired=true;controller.abort();
 }
 check();
 try{
  const res=await fetch(url,request);
  if(res.status===429)throw Error('limit');
  if(res.status!==200)throw Error();
  const expected=upload?0:size;
  let reply='';
  last=performance.now();
  if(res.body){
   const reader=res.body.getReader();
   for(;;){
    const chunk=await reader.read();
    if(chunk.done)break;
    if(!chunk.value.byteLength)continue;
    bytes+=chunk.value.byteLength;
    if(bytes>(report?512:expected)){controller.abort();throw Error();}
    if(report){reply+=new TextDecoder().decode(chunk.value);continue;}
    last=performance.now();
    if(last-painted>=500){progress(bytes);painted=last;}
   }
  }
  if(report){
   if(upload?JSON.parse(reply).bytes!==size:reply.trim()!=='pong')throw Error();
  }else if(bytes!==expected||upload&&!libre&&res.headers.get('cf-meta-upload-bytes')!==String(size))throw Error();
  return {bytes:size,ms:performance.now()-start};
 }catch(e){
  if(!expired)throw e;
  if(!upload&&bytes>=16384&&bytes<size)return {bytes,ms:performance.now()-start,partial:true};
  throw Error('timeout');
 }finally{clearTimeout(timer);}
}

return baseclass.extend({
 mount:function(host,{add,button,writable,snapshot,refresh,sync}){
  add(host,'style').textContent=`
   .xm .xs-grid{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:var(--pad)}
   .xm .xs-grid>aside{padding:16px;background:var(--panel);border-radius:var(--curve);align-self:start}
   .xm .xs-controls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:14px 0 8px}
   .xm .xs-controls label{min-width:0;color:var(--sub);font:inherit;margin:0}
   .xm .xs-controls :is(select,input){display:block;width:100%;margin-top:4px}
   .xm .xs-readout{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));background:var(--surface);padding:12px 4px;border-radius:var(--curve);margin:14px 0;text-align:center}
   .xm .xs-readout b{display:block;font-size:clamp(18px,2.4cqi,26px);color:var(--pond);line-height:1.4}
   .xm .xs-readout>div+div{border-inline-start:1px solid var(--line)}
   .xm .xs-sample{border-block:1px solid var(--line);margin:12px 0;padding:12px 0}
   .xm .xs-note{min-height:24px;margin-top:8px;color:var(--ok)}
   .xm .xs-note.bad,.xm #xs-cost.bad{color:var(--danger)}
   .xm .xs-result{padding:8px 0;border-top:1px solid var(--line)}
   .xm .xm-auto{margin-top:20px;border-top:1px solid var(--line);padding-top:12px}
   .xm .xm-auto summary{cursor:pointer;color:var(--caution);padding:8px 0}
   .xm .xm-auto .notice,.xm .xm-auto .rowx{margin:12px 0}
   @container(max-width:820px){.xm .xs-grid{grid-template-columns:minmax(0,1fr)}}
   @container(max-width:400px){.xm .xs-controls{grid-template-columns:minmax(0,1fr)}}
   @container(max-width:480px){.xm .xs-controls select{padding-inline:6px}}
  `;
  const grid=add(host,'div','xs-grid'),main=add(grid,'div'),side=add(grid,'aside');
  const title=add(main,'div','spread');
  add(title,'div','labelx','تست سرعت دستی');
  add(title,'span','muted','تک‌جریان · بدون تغییر شبکه');
  const controls=add(main,'div','xs-controls');
  function select(label,items){
   const parent=add(controls,'label','',label),node=add(parent,'select');
   for(const [value,text] of items)add(node,'option','',text).value=value;
   node.onchange=change;
   return node;
  }
  const path=select('منبع اینترنت',[['browser','این مرورگر'],['router','مسیر فعلی مودم'],['vpn','VPN مودم'],['sim','سیم‌کارت مستقیم'],['wire','کابل مستقیم'],['wifi','وای‌فای ورودی مستقیم']]);
  const services={cf:'Cloudflare',my:'MyIPSpeed',fra:'LibreSpeed · فرانکفورت',auto:'خودکار · کمترین تأخیر'};
  const server=select('سرویس تست',Object.entries(services));
  const mode=select('نوع تست',[['delay','فقط تأخیر'],['both','دانلود و آپلود'],['down','فقط دانلود'],['up','فقط آپلود']]);
  const budget=select('حجم کل',[]);
  const custom=add(controls,'label'),unit=add(custom,'span'),input=add(custom,'input');
  input.dir='ltr';input.inputMode='decimal';input.maxLength=8;input.autocomplete='off';
  input.oninput=change;
  function change(){
   clear();status.textContent='';status.classList.remove('bad');paint();
  }
  function presets(){
   const libre=server.value==='fra',both=mode.value==='both';
   const signature=libre?(both?'pair':'one'):'cf';
   if(budget.dataset.key===signature)return;
   const old=budget.value;
   budget.dataset.key=signature;budget.textContent='';
   const sizes=libre?[both?2:1,3,5]:[0.1,1,3,5];
   for(const v of sizes)add(budget,'option','',v===0.1?'۱۰۰ کیلوبایت':v.toLocaleString('fa-IR')+(libre?' MiB':' مگابایت')).value=v;
   add(budget,'option','',libre?'۱ گیبی‌بایت (۱۰۲۴ MiB)':'۱ گیگابایت (۱۰۰۰ MB)').value=libre?'1024':'1000';
   add(budget,'option','','دلخواه…').value='custom';
   if(old==='custom'||sizes.includes(Number(old))||old===(libre?'1024':'1000'))budget.value=old;
   unit.textContent=libre?'حجم دلخواه (MiB)':'حجم دلخواه (MB)';
   input.placeholder=libre?'2':'0.5';
  }
  function amount(){
   const libre=server.value==='fra',both=mode.value==='both';
   const raw=budget.value==='custom'?input.value.trim().replace(/[۰-۹٠-٩]/g,d=>d.charCodeAt(0)&15).replace(/[٫,]/,'.'):budget.value;
   const n=Number(raw),min=libre?(both?2:1):0.01;
   if(!/^\d+(?:\.\d{1,3})?$/.test(raw)||n<min||n>(libre?1024:1000)||libre&&!Number.isInteger(n))return null;
   const total=libre?n*1048576:Math.round(n*1e6);
   const down=splitSize(total,libre);
   const label=v=>(v/(libre?1048576:1e6)).toLocaleString('fa-IR',{maximumFractionDigits:4})+(libre?' MiB':' مگابایت');
   return {total,down,title:label(total),detail:both?'دانلود '+label(down)+' و آپلود '+label(total-down):label(total)};
  }
  const hint=add(main,'div','muted'),cost=add(main,'div','muted');
  cost.id='xs-cost';input.setAttribute('aria-describedby',cost.id);
  const readout=add(main,'div','xs-readout');
  const values={};
  for(const [key,name,unit] of [['delay','تأخیر','ms'],['down','دانلود','Mbps'],['up','آپلود','Mbps']]){
   const box=add(readout,'div');
   add(box,'span','muted',name);
   values[key]=add(box,'b','num','—');
   add(box,'span','muted',unit);
  }
  const actions=add(main,'div','rowx');
  const start=button(actions,'شروع تست',run,'primary'),cancel=button(actions,'توقف تست',stop);
  add(actions,'span','muted','نتیجه تقریبی است و زمان پاسخ HTTPS را هم شامل می‌شود.');
  const status=add(main,'div','xs-note');status.setAttribute('role','status');
  const history=add(main,'div');history.hidden=true;
  add(history,'div','muted','آخرین تست‌ها در همین صفحه');
  const rows=add(history,'div');
  add(side,'div','labelx','مقایسهٔ سیگنال');
  add(side,'div','muted','بدون دانلود اینترنتی. یک نمونه ثبت کنید، جای مودم را تغییر دهید و دوباره سیگنال را بخوانید.');
  const sample=add(side,'div','xs-sample');
  const buttons=add(side,'div','rowx');
  const save=button(buttons,'ثبت مبنا',()=>{baseline=sampleNow();paint();});
  const read=button(buttons,'خواندن سیگنال',async()=>{read.disabled=true;await refresh();paint();});
  const comparison=add(side,'div','xs-note');comparison.setAttribute('role','status');
  let job=null,baseline=null,rendered;
  function sampleNow(){
   const {radio,rat,time,ready}=snapshot();
   if(!ready||!rat||radio.registration==='none')return;
   const cell=(radio.cells||[]).find(c=>c.kind==='serving');
   const nr=Number.isFinite(radio.p)&&rat.startsWith('5G');
   const data=nr?radio:cell;
   if(!data||!Number.isFinite(data.p))return;
   return {p:data.p,q:data.q,id:[rat,radio.operator,cell?.id,cell?.band,nr].join('/'),
    name:rat+(nr?' · NR':cell.band?' · B'+cell.band:' · LTE'),time:new Date(time).toLocaleTimeString('fa-IR')};
  }
  function signal(){
   const now=sampleNow();
   save.disabled=!!job||!now;
   const key=JSON.stringify([now,baseline]);
   if(rendered===key)return;
   rendered=key;
   sample.textContent='';
   if(now){
    const top=add(sample,'div','spread');
    add(top,'b','num',now.name);add(top,'span','muted',now.time);
    const info=add(sample,'div','spread');
    add(info,'span','num','RSRP  '+now.p+' dBm');
    if(Number.isFinite(now.q))add(info,'span','num','RSRQ  '+now.q+' dB');
   }else add(sample,'div','muted','نمونهٔ معتبر سیگنال در دسترس نیست.');
   save.textContent=baseline?'جایگزینی مبنا':'ثبت مبنا';
   comparison.textContent='';
   if(!baseline)return;
   add(comparison,'div','muted','مبنا · '+baseline.time+' · ⁦'+baseline.name+' · '+baseline.p+' dBm⁩');
   if(!now)return;
   if(now.id!==baseline.id){add(comparison,'div','muted','شبکه یا سلول تغییر کرده است. مبنای تازه ثبت کنید.');return;}
   const diff=now.p-baseline.p;
   add(comparison,'div','',diff?Math.abs(diff)+' دسی‌بل '+(diff>0?'قوی‌تر':'ضعیف‌تر')+' از مبنا':'قدرت سیگنال تغییری نکرده است.');
  }
  function blocked(){
   const {s,ready}=snapshot();
   if(L.offlinePreview)return 'تست واقعی در پیش‌نمایش آفلاین غیرفعال است.';
   if(!writable)return 'برای تست به دسترسی مدیریتی نیاز دارید.';
   if(!ready||!s.up)return 'اتصال اینترنت مودم را بررسی کنید.';
   if(s.switching||s.scanning||s.tune==='running')return 'ابتدا صبر کنید عملیات شبکه تمام شود.';
   return '';
  }
  function paint(){
   const {s,waiting,ready}=snapshot();
   presets();
   const reason=blocked(),delay=mode.value==='delay';
   if(job&&reason)stop();
   const size=amount(),invalid=!delay&&!size;
   start.disabled=!!job||!!reason||invalid;
   custom.hidden=delay||budget.value!=='custom';
   input.disabled=custom.hidden||!!job;
   input.setAttribute('aria-invalid',String(invalid));
   cancel.hidden=!job;cancel.disabled=!!job?.stopped;
   path.disabled=server.disabled=mode.disabled=!!job;
   budget.disabled=delay||!!job;
   budget.parentElement.hidden=delay;
   hint.textContent=({browser:'وای‌فای یا کابل و VPN این دستگاه روی نتیجه اثر دارند.',router:'مسیر فعلی مودم با قوانین شبکه سنجیده می‌شود.',vpn:'درخواست از خروجی محلی PassWall 2 با قوانین VPN فعلی می‌گذرد.'})[path.value]||
    'فقط از ورودی انتخابیِ متصل استفاده می‌شود. اگر قطع باشد، تست انجام نمی‌شود.';
   if(server.value==='auto')hint.textContent+=' پاسخ Cloudflare و MyIPSpeed را مقایسه می‌کنیم و تست را با سرویس کم‌تأخیرتر ادامه می‌دهیم.';
   cost.classList.toggle('bad',invalid);
   cost.textContent=delay?(server.value==='auto'?'دو درخواست کوتاه HTTPS، بدون دانلود فایل.':'یک درخواست کوتاه HTTPS، بدون دانلود فایل.'):invalid?
    (server.value==='fra'?'عدد صحیح بین '+(mode.value==='both'?'۲':'۱')+' تا ۱۰۲۴ وارد کنید.':'بین ۰٫۰۱ تا ۱۰۰۰ مگابایت، حداکثر سه رقم اعشار وارد کنید.'):
    size.detail+'، به‌علاوهٔ سربار شبکه.'+(size.total>20*(server.value==='fra'?1048576:1000000)?' انتقال‌ها پشت سر هم انجام می‌شوند.':'');
   read.disabled=!ready||waiting||!!job||s.scanning||s.tune==='running';
   if(reason||status.dataset.blocked){status.textContent=reason;status.dataset.blocked=reason?'yes':'';}
   signal();
  }
  function clear(){for(const node of Object.values(values))node.textContent='—';}
  function stop(){
   if(!job||job.stopped)return;
   job.stopped=true;job.controller?.abort();cancel.disabled=true;
   status.textContent=job.router?'مرحلهٔ جاری مودم تا ۷ ثانیه دیگر پایان می‌یابد.':'در حال توقف…';
  }
  function leave(){if(document.hidden)stop();}
  async function run(){
   if(job||blocked()||document.hidden)return;
   const router=path.value!=='browser',kind=mode.value,amounts=amount();
   if(kind!=='delay'&&!amounts)return;
   const libre=server.value==='fra',total=kind==='delay'?0:amounts.total;
   const plan=[];
   if(kind==='both')plan.push(['both_down',amounts.down],['both_up',amounts.total-amounts.down]);
   else if(kind!=='delay')plan.push([kind,amounts.total]);
   const route=path.selectedOptions[0].textContent+(path.value==='router'?' · '+snapshot().source:'');
   job={router,controller:null};
   clear();status.classList.remove('bad');paint();sync();
   document.addEventListener('visibilitychange',leave);
   window.addEventListener('pagehide',stop);
   let stage='',partial='';
   try{
    async function probe(target,step,chunk,progress){
     if(job.stopped||!host.isConnected||document.hidden)throw Error();
     job.controller=new AbortController();
     const res=router?await measure(step,chunk.mb,path.value,target):
      await browserProbe(step,chunk.size,job.controller,progress,target);
     if(job.stopped||!host.isConnected||document.hidden)throw Error();
     if(res?.error)throw Error(res.error);
     if(!Number.isFinite(res?.ms)||res.ms<=0)throw Error();
     return res;
    }
    // Compare only services with identical byte budgets. Pin both transfers
    // to the winning service and never repeat a payload after a failure.
    stage='سنجش تأخیر';
    let target,delay=Infinity;
    const candidates=server.value==='auto'?['cf','my']:[server.value];
    for(const id of candidates){
     status.textContent='در حال سنجش تأخیر '+services[id]+'…';
     try{
      const res=await probe(id,'delay',{mb:'0',size:0});
      if(res.bytes!==0||res.partial)throw Error();
      if(res.ms<delay){target=id;delay=res.ms;}
     }catch(e){
      if(job.stopped||e.message==='busy'||e.message==='route'||(!target&&id===candidates[candidates.length-1]))throw e;
     }
    }
    values.delay.textContent=String(Math.round(delay));
    const summary=[values.delay.textContent+' ms'];
    for(const [step,size] of plan){
     const key=step.replace('both_','');
     stage=key==='down'?'دانلود':'آپلود';
     status.textContent='در حال '+stage+' · '+services[target]+'…';
     let bytes=0,ms=0,estimate=false;
     const progress=n=>{if(!job.stopped&&size)status.textContent='در حال '+stage+' · '+Math.floor(100*(bytes+n)/size)+'٪';};
     for(const chunk of transfers(step,total,libre)){
      const res=await probe(target,step,chunk,progress);
      if(res.partial){
       if(key!=='down'||!Number.isInteger(res.bytes)||res.bytes<16384||res.bytes>=chunk.size)throw Error();
       estimate=true;
      }else if(res.bytes!==chunk.size)throw Error();
      bytes+=res.bytes;ms+=res.ms;
      if(estimate){
       partial='سرعت دانلود بر اساس '+Math.floor(bytes/1000)+' کیلوبایت از '+size/1000+' کیلوبایت تا پایان مهلت محاسبه شد.';
       break;
      }
      if(bytes<size)progress(0);
     }
     const value=(bytes*.008/ms).toFixed(2);
     values[key].textContent=(estimate?'≈ ':'')+value;
     summary.push((key==='down'?'↓ ':'↑ ')+values[key].textContent+' Mbps');
    }
    const row=add(rows,'div','spread xs-result');
    add(row,'span','muted',new Date().toLocaleTimeString('fa-IR')+' · '+route+' · '+services[target]+(kind==='delay'?'':' · '+amounts.title));
    add(row,'b','num',summary.join('  ·  '));
    rows.prepend(row);if(rows.childElementCount>3)rows.lastChild.remove();
    history.hidden=false;
    status.textContent=services[target]+' · '+(partial||'تست تمام شد. تنظیمات شبکه تغییر نکرد.');
   }catch(e){
    status.classList.toggle('bad',!job.stopped);
    status.textContent=job.stopped?'تست متوقف شد.':e.message==='busy'?'مودم مشغول است. کمی بعد امتحان کنید.':
     e.message==='limit'?'سرویس به سقف درخواست رسیده است. کمی بعد امتحان کنید یا سرویس دیگری را انتخاب کنید.':
     e.message==='route'?'منبع انتخابی آماده نیست. وضعیت اتصال آن را بررسی کنید.':
     e.message==='timeout'?'مهلت '+stage+' تمام شد. حجم کمتر یا مسیر دیگر را انتخاب کنید.':
     stage+' کامل نشد. اتصال منبع را بررسی کنید یا سرویس دیگری را امتحان کنید.';
   }finally{
    document.removeEventListener('visibilitychange',leave);
    window.removeEventListener('pagehide',stop);
    job=null;paint();sync();
   }
  }
  return {paint,stop,busy:()=>!!job};
 }
});
