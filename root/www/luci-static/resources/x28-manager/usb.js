'use strict';
'require baseclass';
'require rpc';

const read=rpc.declare({object:'x28.manager',method:'usb_status',reject:true,nobatch:true});
const change=rpc.declare({object:'x28.manager',method:'usb',params:['action','id'],reject:true,nobatch:true});
const errors={
 firmware:'فریمور یا کنترلر USB با نسخهٔ پشتیبانی‌شدهٔ X28 سازگار نیست.',
 port:'پورت USB آزاد نیست. کابل را جدا کنید و دوباره وضعیت را بخوانید.',
 foreign:'تنظیمات USB با حالت اولیهٔ مودم فرق دارد. برای حفظ تنظیمات فعلی، اشتراک شروع نشد.',
 lan:'شبکهٔ محلی br-lan در حالت پشتیبانی‌شده نیست.',
 driver:'پشتیبانی داخلی RNDIS در کرنل تأیید نشد. پنل درایوری روی مودم نصب نمی‌کند.',
 busy:'مودم در حال اعمال تنظیمات است. کمی بعد دوباره تلاش کنید.',
 storage:'فضای موقت امن در دسترس نیست.',watch:'تایمر بازگشت شروع نشد. USB تغییری نکرد.',
 apply:'راه‌اندازی USB انجام نشد. تنظیمات قبلی برگشت.',
 restore:'بازگشت کامل تأیید نشد. کابل USB را جدا کنید و از طریق شبکهٔ محلی وضعیت را بررسی کنید.',
 changed:'وضعیت USB تغییر کرده است. دوباره وضعیت را بخوانید.',
 verify:'ارتباط دوطرفه با کامپیوتر هنوز تأیید نشده است.',
 failed:'پاسخ معتبر دریافت نشد. مجوز مدیریت USB و وضعیت مودم را بررسی کنید.'
};
function size(value){
 if(!Number.isFinite(value)||value<0)return '—';
 let i=0;
 while(value>=1024&&i<4){value/=1024;i++;}
 return value.toFixed(i?1:0)+' '+['B','KB','MB','GB','TB'][i];
}
return baseclass.extend({
 mount(host,{add,button,ask,writable}){
  host.classList.add('xm-usb');
  add(host,'style').textContent=`
   .xm .xu-grid{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:16px}
   .xm .xu-panel{padding:18px;border:1px solid var(--line);border-radius:10px;min-width:0}
   .xm .xu-panel h3{font:750 16px/1.75 XM,Tahoma,sans-serif;color:var(--ink);margin:0}
   .xm .xu-panel p,.xm .xu-panel ol{font-size:14px;line-height:1.9;color:var(--sub);margin:12px 0}
   .xm .xu-panel ol{padding:0 20px 0 0}.xm .xu-panel li{margin-bottom:6px}
   .xm .xu-panel a{color:var(--pond);text-decoration:underline;text-underline-offset:3px}
   .xm .xu-state{background:var(--soft);color:var(--sub);padding:3px 10px;border-radius:7px;font-weight:700;font-size:13px}
   .xm .xu-state.live{background:var(--positive);color:var(--ok)}
   .xm .xu-state.wait{background:var(--warn);color:var(--caution)}
   .xm .xu-stats{display:grid;grid-template-columns:1fr 1fr;background:var(--panel);border-radius:8px;padding:14px 0;margin:14px 0}
   .xm .xu-stats>div{padding:0 16px}.xm .xu-stats>div+div{border-inline-start:1px solid var(--line)}
   .xm .xu-stats b{font-size:20px;line-height:1.7;color:var(--ink)}
   .xm .xu-stats .muted{display:block}
   .xm .xu-guide{background:var(--panel)}
   .xm .xu-tip{border-inline-start:3px solid var(--pond);padding:9px 12px;background:var(--surface);color:var(--ink);border-radius:6px;margin-top:18px;font-size:13px;line-height:1.85}
   .xm .xu-guide .rowx{margin-top:14px;gap:6px}
   .xm .xu-guide button{flex:1;font-family:Arial,sans-serif}
   .xm .xu-guide .muted{padding-top:12px;border-top:1px solid var(--line)}
   .xm .xu-timer{background:var(--warn);color:var(--caution);border-radius:7px;padding:9px 12px;margin:12px 0}
   .xm .xm-usb .notice{margin-top:12px}
   .xm .xu-actions{gap:8px;margin-top:16px}
   .xm .xu-actions .xu-stop{color:var(--danger)}
   @container(max-width:800px){.xm .xu-grid{grid-template-columns:1fr}}
   @container(max-width:440px){.xm .xu-panel{padding:12px}.xm .xu-actions button{flex:auto}.xm .xu-stats>div{padding:0 10px}.xm .xu-stats b{font-size:17px}}
  `;
  const grid=add(host,'div','xu-grid'),panel=add(grid,'div','xu-panel');
  const head=add(panel,'div','spread');
  add(head,'h3','','خروجی اینترنت USB-C (آزمایشی)');
  const badge=add(head,'span','xu-state','در حال بررسی');
  badge.setAttribute('role','status');
  const desc=add(panel,'p'),stats=add(panel,'div','xu-stats');
  function counter(title){
   const item=add(stats,'div');
   add(item,'span','muted',title);
   return add(item,'b','num','—');
  }
  const down=counter('دانلود کامپیوتر'),up=counter('آپلود کامپیوتر');
  const note=add(panel,'div','muted','آمار این اتصال از زمان فعال‌سازی محاسبه می‌شود و ترافیک محلی را هم در بر می‌گیرد.');
  const clock=add(panel,'div','xu-timer');
  const message=add(panel,'div','notice warn');
  message.setAttribute('role','alert');
  const actions=add(panel,'div','rowx xu-actions');
  const start=button(actions,'آزمایش اشتراک USB',()=>confirm('trial'),'primary');
  const keep=button(actions,'اینترنت را بررسی کردم، نگه دار',()=>confirm('keep'),'primary');
  const stop=button(actions,'خاموش کردن USB',()=>confirm('stop'),'xu-stop');
  const reload=button(actions,'تازه‌سازی وضعیت USB',()=>refresh());
  const tip=add(panel,'div','xu-tip','فقط کامپیوتر مورد اعتماد را وصل کنید. این پورت مثل کابل LAN به شبکهٔ داخلی دسترسی می‌دهد و از قوانین VPN شبکهٔ کابلی پیروی می‌کند.');
  const guide=add(grid,'div','xu-panel xu-guide');
  add(guide,'h3','','اتصال کامپیوتر');
  const os=add(guide,'div','rowx');
  os.setAttribute('role','group');os.setAttribute('aria-label','راهنمای سیستم‌عامل');
  const win=button(os,'Windows',()=>instructions(false));
  const mac=button(os,'macOS',()=>instructions(true));
  const steps=add(guide,'ol');
  const hint=add(guide,'div','muted');
  function instructions(isMac){
   for(const b of [win,mac]){
    const selected=(b===mac)===isMac;
    b.classList.toggle('on',selected);b.setAttribute('aria-pressed',selected);
   }
   hint.textContent=isMac?'اگر مک فقط USB-C دارد، از تبدیل دیتای USB-C به USB-A استفاده کنید. سازگاری با هر مدل مک نیاز به آزمایش دارد.':'اگر آداپتور ظاهر نشد، کابل داده و وضعیت Remote NDIS را در Device Manager بررسی کنید.';
   steps.replaceChildren();
   if(isMac){
    const item=add(steps,'li','','مک درایور داخلی RNDIS ندارد. پیش از آزمایش، یک برنامهٔ سازگار مثل ');
    const a=add(item,'a','','TetherKit');
    a.href='https://github.com/XiaoMiku01/TetherKit';a.target='_blank';a.rel='noopener noreferrer';
    item.append(' را روی مک آماده کنید. این برنامهٔ ثالث برای راه‌اندازی شبکه مجوز مدیر می‌خواهد.');
   }
   add(steps,'li','','از طریق وای‌فای یا LAN وارد پنل شوید. کابل USB را جدا کنید و آزمایش را شروع کنید.');
   add(steps,'li','','وقتی پنل آماده شد، پورت USB-C مودم را با کابل دیتای USB-A به USB-C به کامپیوتر وصل کنید.');
   add(steps,'li','',isMac?'در برنامه دستگاه X28 را انتخاب کنید، اتصال را برقرار کنید و IP را روی DHCP بگذارید.':'در Windows 10 یا 11، آداپتور RNDIS را در تنظیمات شبکه بررسی کنید. دریافت IP و DNS باید خودکار باشد.');
   add(steps,'li','','بدون استفاده از وای‌فای کامپیوتر، یک سایت باز کنید. اگر اینترنت وصل بود، پیش از پایان مهلت اتصال را نگه دارید.');
  }
  instructions(false);
  let state=null,running=false,timer,expires=0;
  const visible=()=>host.isConnected&&!host.closest('[hidden]')&&!document.hidden;
  function countdown(){
   const left=Math.max(0,Math.ceil((expires-Date.now())/1000));
   clock.textContent=left?'تا بازگشت خودکار '+left.toLocaleString('fa-IR')+' ثانیه مانده است.':'در حال بررسی بازگشت خودکار…';
   keep.disabled=running||!state?.ready||!left||!writable;
  }
  function draw(error){
   const active=!!state?.active,trial=!!state?.trial,connected=!!state?.connected;
   badge.textContent=!state?'نامشخص':state.blocked?'نیاز به بررسی':!active?'خاموش':connected?'متصل':'منتظر کامپیوتر';
   badge.className='xu-state'+(connected?' live':active||state?.blocked?' wait':'');
   desc.textContent=!active?'با کابل USB به اینترنت مودم وصل شوید. برای بررسی اتصال و تأیید آن ۱۵۰ ثانیه فرصت دارید.':
    state.blocked?'تنظیمات پورت یا شبکهٔ محلی تغییر کرده است. اتصال USB را متوقف کنید.':
    !connected?'پورت آماده است. کابل داده را وصل کنید و آداپتور شبکه را روی کامپیوتر بررسی کنید.':
    trial?'اتصال USB برقرار است. اینترنت را روی کامپیوتر آزمایش کنید.':'اشتراک تا خاموش کردن آن یا راه‌اندازی دوبارهٔ مودم فعال است.';
   down.textContent=size(state?.download);up.textContent=size(state?.upload);
   note.hidden=!active;tip.hidden=active;
   clock.hidden=!trial;
   message.hidden=!error&&!state?.blocked&&writable;
   message.textContent=errors[error||state?.blocked]||(!writable?'اجازهٔ تغییر تنظیمات را ندارید.':errors.failed);
   start.hidden=active;start.disabled=running||!state||!!state.blocked||!writable;
   keep.hidden=!trial;stop.hidden=!active;stop.disabled=running||!writable;
   reload.disabled=running;
   countdown();
  }
  function leave(){clearInterval(timer);}
  function schedule(){
   leave();
   if(!visible()||!state?.active)return;
   if(!state.trial){timer=setInterval(()=>visible()?refresh():leave(),15000);return;}
   const next=Date.now()+4000;
   timer=setInterval(()=>{
    if(!visible())return leave();
    countdown();
    if(Date.now()>=next&&!running&&!host.closest('.xm')?.querySelector('dialog[open]'))refresh();
   },1000);
  }
  async function request(action,id){
   if(running)return;
   running=true;leave();draw();
   let error;
   try{
    let result=action?await change(action,id):await read();
    if(result?.error&&action){
     error=result.error;
     result=await read();
    }
    if(!result||typeof result.active!=='boolean'||(result.active&&!result.id))throw Error(result?.error||'failed');
    state=result;expires=Date.now()+1000*(state.remaining||0);
   }catch(e){
    state=null;error=error||e.message||'failed';
   }finally{running=false;draw(error);schedule();}
  }
  async function confirm(action){
   if(running||!writable||!state)return;
   const id=state.id||'';
   const prompt={
    trial:['آزمایش اشتراک اینترنت USB','کابل USB را فعلاً جدا کنید. این قابلیت روی مودم واقعی هنوز آزمایش نشده است. یک راه دسترسی جدا از USB نگه دارید و فقط کامپیوتر مورد اعتماد را وصل کنید. بدون تأیید، پس از ۱۵۰ ثانیه مودم برای بازگشت به حالت قبلی تلاش می‌کند.','شروع آزمایش'],
    keep:['نگه داشتن اتصال USB','اینترنت را روی کامپیوتر بررسی کرده‌اید؟ اتصال تا خاموش کردن دستی یا راه‌اندازی دوبارهٔ مودم فعال می‌ماند.','نگه دار'],
    stop:['خاموش کردن اشتراک USB','اتصال کامپیوتر از طریق USB قطع می‌شود. اگر از همین مسیر وارد شده‌اید، از وای‌فای یا LAN دوباره وصل شوید.','خاموش کن']
   }[action];
   leave();
   if(await ask(...prompt,{destructive:action==='stop'})&&visible())await request(action,id);
   else schedule();
  }
  function refresh(){return request();}
  draw();
  document.addEventListener('visibilitychange',function visibility(){
   if(!host.isConnected)document.removeEventListener('visibilitychange',visibility);
   else if(visible()&&state?.active)refresh();else leave();
  });
  return {refresh,leave};
 }
});
