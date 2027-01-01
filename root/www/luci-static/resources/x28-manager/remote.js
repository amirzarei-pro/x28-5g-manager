'use strict';
'require baseclass';
'require rpc';

const manage=rpc.declare({object:'x28.manager',method:'remote',params:['payload'],reject:true,nobatch:true});
const defaults={https:true,port:8443,attempts:5,block:15,idle:10,history:30};
const errors={
 input:'مقادیر و تأیید IP ثابت را بررسی کنید.',password:'رمز تازه با طول ۱۴ تا ۱۲۸ بایت وارد کنید. هنگام تغییر نوع اتصال باید رمز را عوض کنید.',
 address:'این IPv4 عمومی به رابط سیم‌کارت اختصاص نیافته است. آدرس و وضعیت اتصال را از اپراتور بررسی کنید.',
 certificate:'نام IP، اعتبار گواهی، زنجیرهٔ اعتماد و ساعت مودم را بررسی کنید.',
 storage:'ذخیرهٔ تنظیمات انجام نشد. فضای آزاد را بررسی کنید.',busy:'یک درخواست دیگر در حال اجراست.',
 start:'راه‌اندازی تأیید نشد. پورت، فایروال و اتصال سیم‌کارت را بررسی کنید و وضعیت را تازه کنید.',
 stop:'توقف سرویس تأیید نشد. وضعیت را دوباره بررسی کنید.',
 config:'فایل تنظیمات معتبر نیست. دسترسی را غیرفعال کنید.',
 failed:'پاسخ دریافت نشد. مجوز مدیریت دسترسی و وضعیت سرویس را بررسی کنید.'
};
function download(name,data){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
return baseclass.extend({
 mount(host,{add,button,ask,installer,writable}){
  host.classList.add('xm-remote');
  add(host,'style').textContent=`
   .xm .xm-remote .xr-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;margin:16px 0}
   .xm .xm-remote .xr-box{padding:16px;border:1px solid var(--line);border-radius:10px;background:var(--panel);min-width:0}
   .xm .xm-remote h3{font:750 16px/1.7 XM,Tahoma,sans-serif;color:var(--ink);margin:0}
   .xm .xm-remote .xr-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:10px 0}
   .xm .xm-remote label{display:block;margin:0;color:var(--ink);font-size:13px}
   .xm .xm-remote input:not([type=checkbox]){display:block;width:100%;margin-top:5px}
   .xm .xm-remote label.xr-check{display:flex;align-items:center;gap:8px;cursor:pointer;margin:10px 0;font-size:14px}
   .xm .xm-remote input[type=checkbox]{width:18px;height:18px;min-width:18px;accent-color:var(--brand)}
   .xm .xm-remote .xr-note{padding:12px 14px;margin:12px 0;background:var(--surface);color:var(--pond);border-radius:8px}
   .xm .xm-remote .xr-alert{color:var(--danger);background:var(--negative)}
   .xm .xm-remote .xr-on{background:var(--positive);color:var(--ok)}
   .xm .xm-remote .xr-state{padding:4px 12px;border-radius:8px;font-weight:700}
   .xm .xm-remote code{color:var(--ink);background:var(--panel);user-select:all;direction:ltr;display:inline-block}
   .xm .xm-remote .xr-log{padding:8px 0;border-top:1px solid var(--line);font-size:13px}
   .xm .xm-remote .xr-log b{color:var(--danger)}.xm .xm-remote .xr-log b.ok{color:var(--ok)}
   .xm .xm-remote .xr-toolbar{margin-top:16px;border-top:1px solid var(--line);padding-top:14px}
   .xm .xm-remote button.xr-remove{color:var(--danger)}
   @container (max-width:840px){.xm .xm-remote .xr-grid{grid-template-columns:1fr;gap:12px}}
   @container (max-width:480px){.xm .xm-remote .xr-fields{grid-template-columns:1fr}.xm .xm-remote .xr-box{padding:12px}}
  `;
  const bar=add(host,'div','spread'),title=add(bar,'div','rowx');
  add(title,'h3','','دسترسی راه دور');
  const badge=add(title,'span','xr-state','خاموش');
  const refreshBtn=button(bar,'تازه‌سازی وضعیت',()=>refresh());
  add(host,'div','xr-note','این قابلیت به سیم‌کارت با IP ثابت عمومی (IPv4) نیاز دارد. اپراتور باید اتصال ورودی را مجاز کرده باشد. IP خصوصی یا اشتراکی (CGNAT) کافی نیست.');
  const enrollment=add(host,'div'),content=add(host,'div'),message=add(host,'div','xr-note');
  message.setAttribute('role','status');message.hidden=true;
  let running=false;
  function notify(text,bad=false){
   message.className='xr-note'+(bad?' xr-alert':'');message.hidden=!text;message.textContent=text||'';
  }
  function leave(){enrollment.replaceChildren();const pass=content.querySelector('input[type=password]');if(pass)pass.value='';}
  function pair(data){
   enrollment.replaceChildren();
   if(!data.device)return;
   const box=add(enrollment,'div','xr-note');
   add(box,'strong','','گواهی دستگاه را همین حالا ذخیره کنید');
   add(box,'div','','فایل و رمز فقط این بار نمایش داده می‌شوند. آن‌ها را به‌صورت جداگانه و امن به دستگاه خود منتقل کنید. برای جایگزینی، صدور دوباره را انتخاب کنید.');
   const row=add(box,'div','rowx');
   button(row,'دانلود گواهی دستگاه',()=>download('x28-device.p12',Uint8Array.from(atob(data.device),v=>v.charCodeAt(0))));
   add(row,'span','','رمز فایل');add(row,'code','',data.passcode);
   button(row,'بستن',()=>enrollment.replaceChildren());
   box.scrollIntoView({block:'nearest'});
  }
  async function request(data){
   if(running)return;
   running=refreshBtn.disabled=true;notify(data.action==='status'?'در حال خواندن وضعیت…':'در حال اعمال تنظیمات…');
   content.inert=true;
   try{
    const reply=await manage(JSON.stringify(data));
    if(!reply||reply.error)throw Error(reply?.error||'failed');
    notify('');draw(reply);
    if(data.action!=='status'&&!host.closest('[hidden]')){pair(reply);bar.scrollIntoView({block:'nearest'});}
   }catch(e){
    notify(errors[e.message]||errors.failed,true);
    if(data.action==='status'||e.message==='start'){
     badge.textContent='تأیید نشده';
     if(data.action==='status')content.replaceChildren();
     if(writable&&!content.querySelector('.xr-stop'))button(content,'غیرفعال کردن دسترسی',disable,'xr-stop');
    }
   }finally{running=refreshBtn.disabled=false;content.inert=false;}
  }
  async function disable(){
   if(await ask('قطع دسترسی از راه دور','نشست‌های راه دور بسته می‌شوند. دسترسی محلی و تنظیمات ذخیره‌شده حفظ می‌شوند.','غیرفعال کن',{destructive:true}))await request({action:'disable'});
  }
  async function install(){
   if(running||!await ask('نصب افزونهٔ دسترسی از راه دور','بستهٔ اختیاری از انتشار همین نسخه در GitHub دریافت و هش آن بررسی می‌شود. حدود ۷ مگابایت فضای نصب لازم است. نصب به‌تنهایی پورتی باز نمی‌کند.','تأیید و نصب'))return;
   running=refreshBtn.disabled=true;content.inert=true;notify('در حال نصب افزونه…');
   try{await installer.remote();}
   catch(e){notify(installer.explain(e.message),true);return;}
   finally{content.inert=false;running=refreshBtn.disabled=false;}
   await refresh();
  }
  async function uninstall(){
   if(running||!writable||!await ask('حذف افزونهٔ دسترسی از راه دور',
    'سرویس و نشست‌های راه دور بسته می‌شوند. حساب، تنظیمات، کلیدهای تولیدشده و سابقهٔ ورود افزونه پاک می‌شوند. فایل‌های گواهی عمومی که خودتان گذاشته‌اید باقی می‌مانند.',
    'تأیید و حذف',{destructive:true,detail:'برای نگه داشتن تنظیمات، به‌جای حذف، دسترسی را غیرفعال کنید.'}))return;
   running=refreshBtn.disabled=content.inert=true;
   notify('در حال حذف افزونه…');
   try{
    await installer.removeRemote();
    leave();
    draw({installed:false});
    notify('افزونه حذف شد. برای استفادهٔ دوباره آن را نصب و تنظیم کنید.');
    bar.scrollIntoView({block:'nearest'});
   }catch(e){notify(installer.removalError(e.message),true);}
   finally{running=refreshBtn.disabled=content.inert=false;}
   message.scrollIntoView({block:'nearest'});
  }
  function draw(data){
   const s={...defaults,...data.settings};
   content.replaceChildren();
   badge.className='xr-state '+(data.active?'xr-on':s.enabled?'xr-alert':'muted');
   badge.textContent=data.active?'فعال':s.enabled?'در انتظار اتصال':'خاموش';
   if(!data.installed){
    const box=add(content,'div','xr-box');
    add(box,'h3','','افزونهٔ اختیاری');
    add(box,'p','','با نصب این افزونه می‌توانید از طریق IP و پورت وارد داشبورد شوید. تا زمان فعال‌سازی، سرویس ورودی اجرا نمی‌شود. SSH و پنل اصلی LuCI از این مسیر قابل دسترسی نیستند.');
    button(box,'نصب افزونهٔ دسترسی از راه دور',install,'primary').disabled=!writable;
    return;
   }
   if(s.enabled){
    const row=add(content,'div','spread xr-box');
    add(row,'code','',(s.https?'https':'http')+'://'+s.ip+':'+s.port+'/');
    button(row,'غیرفعال کردن دسترسی',disable,'xr-stop').disabled=!writable;
   }
   if(!data.address&&!L.offlinePreview)add(content,'div','xr-note xr-alert','فعلاً روی سیم‌کارت IPv4 عمومی پیدا نشد. تا دریافت آدرس عمومی از اپراتور، سرویس فعال نمی‌شود.');
   const grid=add(content,'div','xr-grid');
   const left=add(grid,'div','xr-box'),right=add(grid,'div','xr-box');
   const fields={};
   function field(where,key,label,type='text',min,max){
    const l=add(where,'label','',label);
    const f=fields[key]=add(l,'input');f.type=type;f.dir='ltr';f.autocomplete=type==='password'?'new-password':'off';
    if(type==='number'){f.min=min;f.max=max;f.step=1;}
    f.value=s[key]??'';f.setAttribute('aria-label',label);return f;
   }
   function check(where,key,label){
    const l=add(where,'label','xr-check'),f=fields[key]=add(l,'input');f.type='checkbox';f.checked=!!s[key];add(l,'span','',label);return f;
   }
   add(left,'h3','','اتصال و حساب ورود');
   const account=add(left,'div','xr-fields');
   const ip=field(account,'ip','IP ثابت سیم‌کارت');ip.value=s.ip||data.address||'';ip.placeholder='IPv4';
   field(account,'port','پورت','number',1024,65535);
   field(account,'user','نام کاربری').placeholder='3–32';
   const pass=field(account,'password','رمز عبور','password');pass.placeholder=data.hasPassword?'بدون تغییر':'حداقل ۱۴ نویسه';
   add(left,'div','muted','برای این حساب رمز مجزا انتخاب کنید. تنظیم رمز و دریافت گواهی را از شبکهٔ محلی مورد اعتماد و ترجیحاً از طریق HTTPS انجام دهید.');
   const https=check(left,'https','اتصال رمزگذاری‌شده (HTTPS)');
   const tls=add(left,'div');
   const custom=check(tls,'custom','استفاده از گواهی عمومی موجود برای IP');
   const caHelp=add(tls,'div','muted');
   check(tls,'mtls','الزام گواهی دستگاه (mTLS)');
   add(tls,'div','muted','برای یک دستگاه فایل رمزدار P12 صادر می‌شود. ورود همچنان به نام کاربری و رمز نیاز دارد.');
   if(s.enabled||data.ca||data.paired)check(tls,'replace','صدور دوباره و بی‌اعتبار کردن گواهی‌های محلی قبلی');
   if(data.ca)button(tls,'دانلود گواهی اعتماد مودم',()=>download('x28-trust.crt',data.ca));
   if(data.expires)add(tls,'div','muted','اعتبار گواهی سرور تا '+new Date(data.expires*1000).toLocaleDateString('fa-IR'));
   const risk=add(left,'div','xr-note xr-alert','HTTP رمز و نشست را بدون رمزگذاری منتقل می‌کند. در این حالت mTLS غیرفعال است. برای استفاده روی اینترنت HTTPS را روشن نگه دارید.');
   function sync(){
    tls.hidden=!https.checked;risk.hidden=https.checked;
    for(const f of tls.querySelectorAll('input'))f.disabled=!https.checked;
    caHelp.textContent=custom.checked?'فایل‌های fullchain.pem و privkey.pem باید در /etc/x28-remote/ باشند. اعتبار زنجیره و IP بررسی می‌شود.':'گواهی محلی برای IP ساخته می‌شود. پس از فعال‌سازی، گواهی اعتماد مودم را از همین‌جا بگیرید و فقط روی دستگاه خود به آن اعتماد کنید.';
   }
   https.onchange=custom.onchange=sync;sync();
   add(right,'h3','','محافظت از ورود');
   const rules=add(right,'div','xr-fields');
   field(rules,'attempts','تلاش ناموفق مجاز','number',3,10);
   field(rules,'block','مسدودسازی (دقیقه)','number',1,120);
   field(rules,'idle','خروج خودکار (دقیقه)','number',1,60);
   field(rules,'history','تعداد سوابق ورود','number',1,100);
   add(right,'div','muted','محدودیت ورود برای هر IP جداگانه است. تازه‌سازی خودکار پنل، نشست را تمدید نمی‌کند.');
   check(right,'radio','اجازهٔ تغییر باندها و حالت شبکه');
   add(right,'div','muted','دسترسی عادی فقط برای مشاهدهٔ شبکه، سلول‌ها و منابع است. تغییر رادیو می‌تواند ارتباط را قطع کند. SSH، سایر بخش‌های LuCI و تنظیمات ورود از این پورت در دسترس نیستند.');
   const fixed=check(right,'static','اپراتور IP ثابت عمومی و دسترسی ورودی را تأیید کرده است.');
   const apply=button(right,s.enabled?'ذخیره و راه‌اندازی دوباره':'فعال‌سازی دسترسی از راه دور',save,'primary');
   apply.disabled=!writable;
   async function save(){
    const p={action:'save'};
    for(const [k,f] of Object.entries(fields)){
     if(!f.checkValidity()||f.type==='number'&&!f.value){notify('مقدار «'+f.getAttribute('aria-label')+'» باید بین '+f.min+' و '+f.max+' باشد.',true);f.focus();return;}
     p[k]=f.type==='checkbox'?f.checked&&!f.disabled:f.type==='number'?Number(f.value):f.value;
    }
    if(!fixed.checked||!/^[a-zA-Z][a-zA-Z0-9_.-]{2,31}$/.test(p.user)||!/^\d{1,3}(\.\d{1,3}){3}$/.test(p.ip)){
     notify('IP ثابت را تأیید کنید. نام کاربری باید با حرف انگلیسی شروع شود و ۳ تا ۳۲ نویسه داشته باشد.',true);return;
    }
    if((!data.hasPassword||p.password||s.https!==p.https)&&(p.password.length<14||new TextEncoder().encode(p.password).length>128)){
     notify(errors.password,true);pass.focus();return;
    }
    const detail=(p.https?'https':'http')+'://'+p.ip+':'+p.port+'/';
    if(!await ask(p.https?'فعال‌سازی دسترسی از راه دور':'هشدار اتصال بدون رمزگذاری',
     (p.https?'فقط پورت انتخابی روی رابط سیم‌کارت باز می‌شود.':'در HTTP رمز عبور و نشست قابل مشاهده و سرقت هستند. گواهی دستگاه هم غیرفعال می‌شود.')+
     ' اتصال‌های TCP ورودی دیگر به خود مودم از سیم‌کارت مسدود می‌شوند. نشست‌های قبلی بسته می‌شوند.',
     p.https?'تأیید و فعال‌سازی':'خطر HTTP را می‌پذیرم',{detail,destructive:!p.https}))return;
    pass.value='';p.allowHTTP=!p.https;
    await request(p);
   }
   const toolbar=add(content,'div','spread xr-toolbar');
   add(toolbar,'h3','','سابقهٔ ورود');add(toolbar,'span','muted','در حافظهٔ موقت تا راه‌اندازی دوبارهٔ مودم');
   if(!data.events?.length)add(content,'p','muted','هنوز ورودی ثبت نشده است.');
   for(const e of data.events||[]){
    const row=add(content,'div','spread xr-log');
    add(row,'b',e.ok?'ok':'',e.ok?'موفق':'ناموفق');add(row,'code','',e.ip);
    add(row,'span','muted',new Date(e.time*1000).toLocaleString('fa-IR'));
   }
   const removal=add(content,'div','spread xr-toolbar');
   add(removal,'span','muted','با حذف افزونه، حساب و تنظیمات دسترسی از راه دور پاک می‌شوند.');
   button(removal,'حذف افزونهٔ دسترسی از راه دور',uninstall,'xr-remove').disabled=!writable;
  }
  function refresh(){return request({action:'status'});}
  return {refresh,leave};
 }
});
