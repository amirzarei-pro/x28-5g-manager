'use strict';
'require baseclass';
'require rpc';

const measure=rpc.declare({object:'x28.manager',method:'speed',params:['kind','mb'],reject:true,nobatch:true});

async function browserProbe(kind,size,controller){
 const upload=kind.endsWith('up'),base='https://speed.cloudflare.com/';
 const request={signal:controller.signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'};
 if(upload)Object.assign(request,{method:'POST',headers:{'Content-Type':'text/plain'},body:new Uint8Array(size)});
 const timer=setTimeout(()=>controller.abort(),8000);
 try{
  const start=performance.now();
  const res=await fetch(base+(upload?'__up':'__down?bytes='+size),request);
  if(res.status!==200)throw Error();
  const expected=upload?0:size;
  let bytes=0;
  if(res.body){
   const reader=res.body.getReader();
   for(;;){
    const chunk=await reader.read();
    if(chunk.done)break;
    bytes+=chunk.value.byteLength;
    if(bytes>expected){controller.abort();throw Error();}
   }
  }
  if(bytes!==expected||upload&&res.headers.get('cf-meta-upload-bytes')!==String(size))throw Error();
  return {bytes:size,ms:performance.now()-start};
 }finally{clearTimeout(timer);}
}

return baseclass.extend({
 mount:function(host,{add,button,writable,snapshot,refresh,sync}){
  add(host,'style').textContent=`
   .xm .xs-grid{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:var(--pad)}
   .xm .xs-grid>aside{padding:16px;background:var(--panel);border-radius:var(--curve);align-self:start}
   .xm .xs-controls{display:flex;flex-wrap:wrap;gap:10px;margin:14px 0 8px}
   .xm .xs-controls label{flex:1 1 130px;min-width:0;color:var(--sub);font:inherit;margin:0}
   .xm .xs-controls select{display:block;width:100%;margin-top:4px}
   .xm .xs-readout{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));background:var(--surface);padding:12px 4px;border-radius:var(--curve);margin:14px 0;text-align:center}
   .xm .xs-readout b{display:block;font-size:clamp(18px,2.4cqi,26px);color:var(--pond);line-height:1.4}
   .xm .xs-readout>div+div{border-inline-start:1px solid var(--line)}
   .xm .xs-sample{border-block:1px solid var(--line);margin:12px 0;padding:12px 0}
   .xm .xs-note{min-height:24px;margin-top:8px;color:var(--ok)}
   .xm .xs-note.bad{color:var(--danger)}
   .xm .xs-result{padding:8px 0;border-top:1px solid var(--line)}
   .xm .xm-auto{margin-top:20px;border-top:1px solid var(--line);padding-top:12px}
   .xm .xm-auto summary{cursor:pointer;color:var(--caution);padding:8px 0}
   .xm .xm-auto .notice,.xm .xm-auto .rowx{margin:12px 0}
   @container(max-width:820px){.xm .xs-grid{grid-template-columns:minmax(0,1fr)}}
   @container(max-width:480px){.xm .xs-controls label:first-child{flex-basis:100%}.xm .xs-controls select{padding-inline:6px}}
  `;
  const grid=add(host,'div','xs-grid'),main=add(grid,'div'),side=add(grid,'aside');
  const title=add(main,'div','spread');
  add(title,'div','labelx','تست سرعت دستی');
  add(title,'span','muted','Cloudflare · تک‌جریان');
  const controls=add(main,'div','xs-controls');
  function select(label,items){
   const parent=add(controls,'label','',label),node=add(parent,'select');
   for(const [value,text] of items)add(node,'option','',text).value=value;
   node.onchange=()=>{clear();status.textContent='';paint();};
   return node;
  }
  const path=select('مسیر تست',[['browser','این مرورگر'],['router','خود مودم']]);
  const mode=select('نوع تست',[['delay','فقط تأخیر'],['both','دانلود و آپلود'],['down','فقط دانلود'],['up','فقط آپلود']]);
  const budget=select('حجم کل',[['0.1','۱۰۰ کیلوبایت'],['1','۱ مگابایت'],['3','۳ مگابایت'],['5','۵ مگابایت']]);
  const hint=add(main,'div','muted'),cost=add(main,'div','muted');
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
   const reason=blocked(),delay=mode.value==='delay';
   if(job&&reason)stop();
   start.disabled=!!job||!!reason;
   cancel.hidden=!job;cancel.disabled=!!job?.stopped;
   path.disabled=mode.disabled=!!job;
   budget.disabled=delay||!!job;
   budget.parentElement.hidden=delay;
   hint.textContent=path.value==='router'?'مسیر خروجی خود مودم با قوانین فعلی آن سنجیده می‌شود.':'وای‌فای یا کابل و VPN این دستگاه روی نتیجه اثر دارند.';
   cost.textContent=delay?'درخواست HTTPS بدون فایل، فقط با سربار ارتباط.':
    'حجم دادهٔ تست '+budget.selectedOptions[0].textContent+(mode.value==='both'?'، ۸۰٪ دانلود و ۲۰٪ آپلود':'')+' است. سربار شبکه جداست.';
   read.disabled=!ready||waiting||!!job||s.scanning||s.tune==='running';
   if(reason||status.dataset.blocked){status.textContent=reason;status.dataset.blocked=reason?'yes':'';}
   signal();
  }
  function clear(){for(const node of Object.values(values))node.textContent='—';}
  function stop(){
   if(!job||job.stopped)return;
   job.stopped=true;job.controller.abort();cancel.disabled=true;
   status.textContent=job.router?'مرحلهٔ جاری مودم تا ۷ ثانیه دیگر پایان می‌یابد.':'در حال توقف…';
  }
  function leave(){if(document.hidden)stop();}
  async function run(){
   if(job||blocked()||document.hidden)return;
   const router=path.value==='router',kind=mode.value,mb=budget.value,total=Number(mb)*1e6;
   const plan=[['delay',0]];
   if(kind==='both')plan.push(['both_down',total*.8],['both_up',total*.2]);
   else if(kind!=='delay')plan.push([kind,total]);
   const route=path.selectedOptions[0].textContent+(router?' · '+snapshot().source:'');
   job={router,controller:new AbortController()};
   clear();status.classList.remove('bad');paint();sync();
   document.addEventListener('visibilitychange',leave);
   window.addEventListener('pagehide',stop);
   try{
    const summary=[];
    for(const [step,size] of plan){
     const key=step.replace('both_','');
     status.textContent=({delay:'در حال سنجش تأخیر…',down:'در حال دانلود…',up:'در حال آپلود…'})[key];
     const res=router?await measure(step,size?mb:'0'):await browserProbe(step,size,job.controller);
     if(job.stopped||!host.isConnected||document.hidden)throw Error();
     if(res?.error==='busy')throw Error('busy');
     if(res?.bytes!==size||!Number.isFinite(res.ms)||res.ms<=0)throw Error();
     const value=size?(size*.008/res.ms).toFixed(2):String(Math.round(res.ms));
     values[key].textContent=value;
     summary.push((key==='down'?'↓ ':key==='up'?'↑ ':'')+value+(size?' Mbps':' ms'));
    }
    const row=add(rows,'div','spread xs-result');
    add(row,'span','muted',new Date().toLocaleTimeString('fa-IR')+' · '+route+(kind==='delay'?'':' · '+budget.selectedOptions[0].textContent));
    add(row,'b','num',summary.join('  ·  '));
    rows.prepend(row);if(rows.childElementCount>3)rows.lastChild.remove();
    history.hidden=false;
    status.textContent='تست تمام شد. تنظیمات شبکه تغییر نکرد.';
   }catch(e){
    status.classList.toggle('bad',!job.stopped);
    status.textContent=job.stopped?'تست متوقف شد.':e.message==='busy'?'مودم مشغول است. کمی بعد امتحان کنید.':'تست کامل نشد. حجم کمتر یا مسیر دیگر را امتحان و دسترسی به Cloudflare را بررسی کنید.';
   }finally{
    document.removeEventListener('visibilitychange',leave);
    window.removeEventListener('pagehide',stop);
    job=null;paint();sync();
   }
  }
  return {paint,stop,busy:()=>!!job};
 }
});
