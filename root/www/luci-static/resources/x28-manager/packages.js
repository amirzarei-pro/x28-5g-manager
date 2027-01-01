'use strict';
'require baseclass';
'require rpc';
'require x28-manager.diagnostics as diagnostics';

const access=rpc.declare({object:'session',method:'access',params:['scope','object','function'],reject:true});
const checkRelease=diagnostics.declare({object:'x28.manager',method:'update_check',nobatch:true,reject:true});
const update=diagnostics.declare({object:'x28.manager',method:'install_update',params:['version','digest'],reject:true});
const install=diagnostics.declare({object:'x28.manager',method:'install_engine',params:['engine'],reject:true});
const installRemote=diagnostics.declare({object:'x28.manager',method:'install_remote',reject:true});
const removeEngine=diagnostics.declare({object:'x28.manager',method:'remove_engine',params:['engine'],reject:true});
const removeRemote=diagnostics.declare({object:'x28.manager',method:'remove_remote',reject:true});
const checkEngines=diagnostics.declare({object:'x28.manager',method:'engine_check',nobatch:true,reject:true});
const upgrade=diagnostics.declare({object:'x28.manager',method:'update_engine',params:['engine','current','version','package','digest'],reject:true});
const status=diagnostics.declare({object:'x28.manager',method:'install_status',params:['id'],nobatch:true,reject:true});
const messages={
 busy:'مودم مشغول است. ابتدا آزمایش یا تغییر در حال اجرا را تمام کنید.',
 prepare:'ابتدا تونل‌های کمکی VPN را متوقف کنید. تنظیمات آن‌ها حفظ می‌شود.',
 changed:'نسخه یا فایل انتشار تغییر کرده است. برای بررسی دوباره صفحه را تازه کنید.',
 download:'دانلود انجام نشد. اینترنت و ساعت مودم و دسترسی به GitHub را بررسی کنید.',
 checksum:'هش فایل با انتشار مطابقت ندارد. نصب متوقف شد.',
 feeds:'دریافت فهرست بسته‌ها انجام نشد. اینترنت و مخازن نرم‌افزار مودم را بررسی کنید.',
 access:'مجوز لازم برای این عملیات را ندارید. با حساب مدیر وارد شوید.',
 active:'این هسته در حال استفاده است. ابتدا اتصال یا سرویس وابسته به آن را متوقف کنید.',
 remove_package:'مدیر بسته حذف را نپذیرفت. وابستگی سایر برنامه‌ها و وضعیت بسته را در بخش نرم‌افزار LuCI بررسی کنید.',
 remove_failed:'حذف کامل تأیید نشد. پیش از تلاش دوباره، وضعیت را تازه و بسته را در LuCI بررسی کنید.',
 held:'این بسته روی نسخهٔ فعلی قفل شده است.',
 unmanaged:'پنل نتوانست مالکیت فایل را تأیید کند. بسته را در بخش نرم‌افزار LuCI بررسی کنید.',
 version:'نسخهٔ هسته شناسایی نشد.',
 missing:'این مورد دیگر نصب نیست. وضعیت را تازه کنید.',
 opkg:'نصب تأیید نشد. موجود بودن بسته و وابستگی‌ها و فضای آزاد را در بخش نرم‌افزار LuCI بررسی کنید.',
 storage:'فضای آزاد و امکان نوشتن روی حافظهٔ مودم را بررسی کنید.',
 exists:'یک فایل غیرقابل اجرا در مسیر هسته وجود دارد. مسیر نصب را بررسی کنید.',
 verify:'فایل اجرایی یا نسخهٔ هسته تأیید نشد. وضعیت نصب را بررسی کنید.',
 failed:'نتیجهٔ نصب مشخص نیست. پیش از تکرار، صفحه را تازه و وضعیت نصب را بررسی کنید.'
};

async function waitForInstall(start){
 if(start?.error)throw Error(start.error);
 if(!start?.id)throw Error('failed');
 // An IPK upgrade reloads rpcd. Retry only the status read during that interval.
 let failures=0;
 for(let i=0;i<300;i++){
  await new Promise(resolve=>setTimeout(resolve,1000));
  let result;
  try{result=await status(start.id);failures=0;}
  catch(e){if(++failures<8)continue;throw e;}
  if(result?.error)throw Error(result.error);
  if(result?.id!==start.id)throw Error('failed');
  if(result.ok===true)return result;
  if(!result.running)throw Error('failed');
 }
 throw Error('failed');
}

return baseclass.extend({
 mount:function(root,{add,button,writable,canInstall}){
  const dialog=add(root,'dialog','xm-install');
  dialog.setAttribute('aria-labelledby','xm-install-title');
  dialog.setAttribute('aria-describedby','xm-install-desc');
  add(root,'style').textContent=`
   .xm dialog.xm-install{position:fixed;inset:0;margin:auto;width:min(420px,92vw);max-height:90vh;padding:24px;
    background:var(--paper);color:var(--ink);border:1px solid var(--line);border-radius:14px;box-shadow:0 18px 60px #07162547;font:inherit;text-align:right}
   .xm .xm-install::backdrop{background:#08192c99}
   .xm .xm-install strong{font-size:19px;line-height:1.6}
   .xm .xm-install .versions{margin:16px 0;padding:10px 14px;border-radius:var(--curve);background:var(--surface)}
   .xm .xm-install .versions b{color:var(--pond)}
   .xm .xm-install .rowx{margin-top:22px}
   .xm .xm-install .primary{flex:1}
   .xm .xm-install .install-progress{margin-top:12px;color:var(--pond)}
   .xm .xm-install .install-progress:empty{display:none}
   .xm .xm-install .install-progress.bad{color:var(--danger)}
   .xm .xm-install #xm-install-desc{margin-top:10px}
  `;
  const title=add(dialog,'strong');title.id='xm-install-title';
  const versions=add(dialog,'div','versions');
  const desc=add(dialog,'div','muted');desc.id='xm-install-desc';
  const progress=add(dialog,'div','install-progress');progress.setAttribute('role','status');
  const actions=add(dialog,'div','rowx');
  const accept=button(actions,'',null,'primary');
  const cancel=button(actions,'',()=>dialog.close());
  cancel.autofocus=true;
  let running=false,checking=false;
  const permitted=method=>writable&&access('ubus','x28.manager',method).then(r=>r?.access===true,()=>false);
  dialog.oncancel=e=>{if(running)e.preventDefault();};

  async function showInstall(release,engine,refresh,candidate){
   const method=release?'install_update':candidate?'update_engine':'install_engine';
   const allowed=await permitted(method);
   if(checking||running||!root.isConnected||root.querySelector('dialog[open]'))return;
   title.textContent=release?'به‌روزرسانی جدید پنل در دسترس است':(candidate?'به‌روزرسانی ':'نصب هستهٔ ')+engine.name;
   const change=release||candidate;
   versions.hidden=!change;
   versions.textContent='';
   if(change){
    for(const [label,value] of [['نسخهٔ فعلی',change.current],['نسخهٔ جدید',change.version]]){
     const row=add(versions,'div','spread');
     add(row,'span','',label);
     add(row,'b','num',value);
    }
    if(release)desc.textContent='بستهٔ پنل از GitHub دریافت می‌شود. تنظیمات ذخیره‌شده، از جمله حالت NR، حفظ می‌شوند. پیش از ارتقا پشتیبان بگیرید.';
    else desc.textContent=(engine.id==='mihomo'?'فایل ARM64 از GitHub دریافت و هش آن بررسی می‌شود. حجم دانلود حدود '+Math.ceil(candidate.size/1048576)+' مگابایت است.':
     'بستهٔ '+candidate.package+' از مخازن مودم به‌روز می‌شود.')+' اتصال VPN ممکن است موقتاً قطع شود. برای استفاده از نسخهٔ جدید ممکن است نیاز به اتصال مجدد باشد.';
   }else{
    desc.textContent=engine.id==='mihomo'?'نسخهٔ 1.19.36 از GitHub دریافت و روی مودم نصب شود؟ حجم دانلود حدود ۲۳ مگابایت است.':
     'هستهٔ '+engine.name+' و وابستگی‌های آن از مخازن نرم‌افزار مودم دریافت و نصب شوند؟';
   }
   progress.textContent=allowed?'':'برای نصب به دسترسی مدیریت بسته‌ها نیاز دارید.';
   progress.className='install-progress';
   accept.hidden=!allowed;accept.disabled=false;
   accept.textContent=release?'همین حالا به‌روزرسانی کن':candidate?'تأیید و به‌روزرسانی':'تأیید و نصب';
   cancel.textContent=release?'بعداً':'انصراف';
   accept.onclick=async()=>{
    if(!allowed||running)return;
    if(!canInstall()){progress.textContent=messages.busy;return;}
    running=accept.disabled=cancel.disabled=true;
    progress.textContent='در حال دریافت و نصب روی مودم…';
    try{
     const start=await (release?update(release.version,release.digest):candidate?
      upgrade(engine.id,candidate.current,candidate.version,candidate.package||'',candidate.digest||''):install(engine.id));
     await waitForInstall(start);
     if(release){
      title.textContent='پنل به‌روز شد';
      versions.hidden=true;
      desc.textContent='برای استفاده از نسخهٔ جدید، صفحه را دوباره بارگیری کنید.';
      progress.textContent='';
      accept.textContent='بارگیری دوبارهٔ پنل';
      accept.onclick=()=>location.reload();
      accept.disabled=false;
     }else{
      accept.hidden=true;
      desc.textContent='';
      progress.textContent=engine.name+(candidate?' به نسخهٔ \u2066'+candidate.version+'\u2069 به‌روز شد. برای اعمال تغییر، در صورت نیاز VPN را دوباره وصل کنید.':' نصب شد.');
      try{await refresh();}
      catch(e){desc.textContent='برای تازه‌سازی فهرست هسته‌ها، «بررسی وضعیت» را بزنید.';}
     }
    }catch(e){
     progress.textContent=candidate&&e.message==='changed'?'نسخه تغییر کرده است. دوباره به‌روزرسانی هسته‌ها را بررسی کنید.':messages[e.message]||messages.failed;
     progress.classList.add('bad');
     accept.hidden=true;
    }finally{
     running=cancel.disabled=false;
     cancel.textContent='بستن';
     cancel.focus();
    }
   };
   dialog.showModal();
  }
  async function manage(method,execute){
   if(running||checking||!canInstall())throw Error('busy');
   running=true;
   try{
    if(!await permitted(method))throw Error('access');
    await waitForInstall(await execute());
   }finally{running=false;}
  }
  return {
   busy:()=>running,
   remote:()=>manage('install_remote',installRemote),
   removeRemote:()=>manage('remove_remote',removeRemote),
   removeEngine:id=>manage('remove_engine',()=>removeEngine(id)),
   removalError:code=>code==='failed'||!messages[code]?messages.remove_failed:messages[code],
   async check(){
    const release=await checkRelease().catch(()=>null);
    if(release?.version&&release.digest&&release.current)await showInstall(release);
   },
   async engineCheck(){
    if(checking||running||!canInstall())throw Error('busy');
    checking=true;
    try{
     if(!await permitted('engine_check'))throw Error('access');
     const result=await waitForInstall(await checkEngines());
     return result.engines||{};
    }finally{checking=false;}
   },
   explain:code=>messages[code]||messages.failed,
   engine:(engine,refresh,candidate)=>showInstall(null,engine,refresh,candidate)
  };
 }
});
