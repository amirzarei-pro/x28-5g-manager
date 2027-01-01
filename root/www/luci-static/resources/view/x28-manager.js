'use strict';
'require view';
'require x28-manager.diagnostics as diagnostics';
'require poll';
'require x28-manager.packages as packages';

var call = {};
['status','signal','trial','keep','undo','tune'].forEach(function(k){
 call[k]=diagnostics.declare({object:'x28.manager',method:k,params:({status:['scores','resources'],trial:['payload'],keep:['id'],undo:['id'],tune:['action']})[k]||[],reject:true});
});
return view.extend({
 handleSaveApply:null,handleSave:null,handleReset:null,
 render:function(){
 const el=(tag,cls,text)=>{let n=document.createElement(tag); if(cls)n.className=cls; if(text!=null)n.textContent=text; return n;};
 const add=(to,tag,cls,text)=>{let n=el(tag,cls,text);to.appendChild(n);return n;};
 const root=el('div','xm'); root.dir='rtl';root.lang='fa';
 const writable=L.hasViewPermission()===true;
 const iconDefs={
  play:'M7 5v14l12-7z',square:'M6 6h12v12H6z',check:'M20 6 9 17l-5-5',undo:'M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3',x:'M6 6l12 12M18 6 6 18',
  save:'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6',activity:'M3 12h4l3-8 4 16 3-8h4',refresh:'M20 11a8 8 0 1 0-2 5M20 5v6h-6',
  wifi:'M2 9a16 16 0 0 1 20 0M5 13a10 10 0 0 1 14 0M8.5 16.5a4.5 4.5 0 0 1 7 0M12 20h.01',
  scan:'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 12a4 4 0 1 1 8 0',zap:'M13 2 4 14h7l-1 8 9-12h-7z',
  signal:'M4 20v-4M9 20v-8M14 20V8M19 20V4',power:'M12 3v9M6.5 6.5a8 8 0 1 0 11 0',powerOff:'M12 3v6M5 5l14 14M18.5 7.5a8 8 0 0 1-11 11',
  send:'M4 12l16-8-6 16-3-7z',inbox:'M4 5h16v14H4zM4 13h5l2 3h2l2-3h5',terminal:'M5 7l5 5-5 5M12 17h7',
  download:'M12 4v11m0 0 5-5m-5 5-5-5M5 20h14',copy:'M9 9h11v11H9zM5 15V4h11',external:'M14 4h6v6M20 4l-9 9M10 6H5v13h13v-5',trash:'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13'
 };
 const buttonIcons={
  'آزمایش و اعمال':'play','لغو ویرایش':'undo','ذخیرهٔ پیش‌نویس':'save','شروع آزمایش':'play','شروع تست':'play','توقف تست':'square','خواندن سیگنال':'activity',
  'شروع آزمون':'play','توقف و بازگشت':'square','بازیابی قبل از آزمون':'undo','ارسال پیامک':'send','دریافت پیام‌ها':'inbox','اسکن وای‌فای':'wifi',
  'اسکن اپراتورها':'scan','آزمایش اتصال':'zap','ذخیره و انتخاب':'check','آزمایش شبکهٔ موبایل':'signal','بررسی وضعیت':'refresh','لغو تغییرات':'undo',
  'اتصال را نگه دار':'check','بازگردانی وای‌فای':'undo','اینترنت را بررسی کردم، نگه دار':'check','بررسی به‌روزرسانی هسته‌ها':'refresh','آزمون دوباره':'refresh',
  'کپی گزارش':'copy','ادامه در GitHub':'external','پاک کردن خطاهای پنل':'trash','تأیید و ارسال':'check','تأیید و اعمال':'check','تأیید و نصب':'check',
  'تأیید و به‌روزرسانی':'check','تأیید و شروع':'check','تأیید و بازیابی':'undo','غیرفعال کردن دسترسی':'powerOff','بستن':'x','انصراف':'x',
  'دانلود گواهی دستگاه':'download','دانلود گواهی اعتماد مودم':'download','نصب افزونهٔ دسترسی از راه دور':'download','تازه‌سازی وضعیت':'refresh',
  'تازه‌سازی وضعیت USB':'refresh','آزمایش اشتراک USB':'play','خاموش کردن USB':'powerOff','بررسی دوباره':'refresh','تلاش دوباره':'refresh',
  'ذخیره و راه‌اندازی دوباره':'save','فعال‌سازی دسترسی از راه دور':'power','حذف افزونهٔ دسترسی از راه دور':'trash','تأیید و فعال‌سازی':'check',
  'تازه‌سازی دستگاه‌ها':'refresh','قطع وای‌فای':'wifi','بستن اینترنت':'powerOff','باز کردن اینترنت':'power',
  'تازه‌سازی برنامه':'refresh','فعال‌سازی برنامه':'power','غیرفعال کردن برنامه':'powerOff','ذخیرهٔ تغییرات':'save',
  'بیدار کردن الآن':'power','برگرداندن نوبت':'undo'
 };
 const svgNS='http://www.w3.org/2000/svg';
 function decorateButton(node,label){
  if(!label||node.querySelector('svg'))return;
  const key=buttonIcons[label.trim()];if(!key)return;
  const n=document.createElementNS(svgNS,'svg');
  n.setAttribute('viewBox','0 0 24 24');n.setAttribute('class','icon');n.setAttribute('aria-hidden','true');
  n.innerHTML='<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="'+iconDefs[key]+'"/>';
  node.prepend(n);
 }
 const button=(to,label,fn,cls='')=>{let b=add(to,'button',cls,label);b.type='button';b.onclick=fn;decorateButton(b,label);return b;};
 const report=()=>diagnostics.open(root,{add,button});
 try{return buildPanel();}
 catch(e){
  diagnostics.exception(e,'panel');
  const style=root.querySelector('style');
  root.replaceChildren();
  if(style)root.appendChild(style);
  add(root,'p','','بارگیری پنل کامل نشد. جزئیات خطا را بررسی کنید.');
  button(root,'گزارش خطا',report);
  return root;
 }
 function buildPanel(){
 const labels={auto:'خودکار', '4g':'فقط 4G','5g':'فقط 5G',sa:'5G SA',nsa:'5G NSA',prefer:'اولویت 5G',both:'بازنشانی NR'};
 const detail={auto:'انتخاب خودکار بین 4G و 5G', '4g':'فقط LTE و LTE Advanced', '5g':'فقط NR، بدون تکیه به 4G',
 sa:'آزمایشی • فقط NR مستقل. تأیید به اتصال NR نیاز دارد.',
 nsa:'آزمایشی • 5G با تکیه به LTE. اتصال فقط 4G هم ممکن است. تأیید به EN-DC نیاز دارد.',
 prefer:'آزمایشی • اولویت NR با امکان بازگشت به LTE. مقدار اولویت باید قابل خواندن باشد.',
 both:'آزمایشی • اجازهٔ هر دو حالت SA و NSA و بازگرداندن اولویت قبلی'};
 const errors={operator:'اپراتور مجاز را از نتایج اسکن انتخاب کنید.',band:'باندهای معتبر را انتخاب کنید.',sdl:'B32 به یک باند اصلی نیاز دارد.',cell:'مقدار EARFCN یا PCI با حالت انتخابی سازگار نیست.',busy:'مودم مشغول است یا تغییر شبکه ذخیره نشده است. کمی بعد امتحان کنید.',unsupported:'این اتصال WAN پشتیبانی نمی‌شود.',changed:'تنظیمات تغییر کرده است. صفحه را تازه کنید.',experimental:'این نسخه برای کنترل آزمایشی تأیید نشده است.',pref:'اولویت قبلی از مودم خوانده نشد. تغییری انجام نشد.',apply:'اعمال ناموفق بود. تنظیمات قبلی بازگردانده شد.',verify:'اتصال یا حالت مورد درخواست هنوز تأیید نشده است. وضعیت را بررسی کنید.',watch:'تایمر بازگشت آغاز نشد.',tune:'عملیات بهینه‌سازی انجام نشد.',restore:'بازگشت کامل نشد. وضعیت WAN را بررسی و بازگشت را دوباره امتحان کنید.',conflict:'تنظیمات WAN بیرون از پنل تغییر کرده است. برای جلوگیری از بازنویسی، بازگشت متوقف شد.',unavailable:'اطلاعات رادیو در دسترس نیست.',backend:'پاسخ معتبر از سرویس دریافت نشد.'};
 const rats={lte:'4G',lte_ca:'4G+',endc:'5G NSA',nr:'5G NR'};
 const bands={lte:[1,3,5,7,8,20,28,32,38,40,41,42,43],nr:[1,3,5,7,8,20,28,38,40,41,77,78]};
 const list=v=>Array.isArray(v)?v.map(String):typeof v==='string'?v.split(/\s+/).filter(Boolean):[];
 const val=(n,u='')=>typeof n==='number'&&Number.isFinite(n)?n+u:'—';
 let lastRadio=0;
 let s={},radio={},draft=null,base=null,prev=null,hist=[],msg,waiting=false,reading=false,polling=false,ready=false;
 // Panel presentation has one owner: tokens, shell, modules, dialogs and advanced panes share this stylesheet.
 const css=add(root,'style');css.textContent=`@keyframes xmspin{to{transform:rotate(360deg)}}
@font-face{font-family:XM;src:url("${L.resource('x28-manager/x28-persian.woff2')}") format("woff2");font-weight:100 900;font-display:swap}
.xm{
 --canvas:#eef3f8;--paper:#fff;--surface:#fff;--surface-2:#f6f9fc;--soft:#eaf1f8;
 --ink:#0d2238;--sub:#52647a;--line:#dbe5ef;--edge:#8799ad;--edge-strong:#63788e;
 --brand:#0b5fd7;--brand-grad:linear-gradient(135deg,#0b5fd7,#0a4eb5);--brand-soft:#e6f0ff;
 --brand-shadow:0 6px 16px rgba(11,95,215,.22);--on-brand:#fff;
 --pond:#0b5db3;--tint:#e6f0ff;--focus:#0b7cf2;--focus-ring:rgba(11,124,242,.22);
 --ok:#0a7a61;--positive:#e3f7f1;--positive-border:#bfeadf;
 --danger:#b42318;--negative:#fdeceb;--negative-border:#f6c9c5;
 --caution:#8a4b06;--warn:#fff3dc;--warn-border:#f1d7a4;
 --lte:#a64b06;--lte-soft:#fff0dd;--nr:#086f69;--nr-soft:#e2f7f4;
 --violet:#6d4bd8;--violet-soft:#ece8ff;--exp:#f59e0b;
 --overlay:rgba(6,20,38,.55);--mark-bg:linear-gradient(135deg,#0e3f6e,#0c7a8f);
 --shadow-xs:0 1px 2px rgba(13,34,56,.05);--shadow-sm:0 2px 8px rgba(13,34,56,.07);--shadow-md:0 12px 32px rgba(13,34,56,.12);--shadow-dialog:0 24px 70px rgba(5,18,34,.35);
 --hero-bg:radial-gradient(900px 320px at 88% -30%,rgba(56,189,248,.30),transparent 60%),radial-gradient(700px 280px at 8% 130%,rgba(20,184,166,.22),transparent 55%),linear-gradient(135deg,#071b33 0%,#0b2947 52%,#0b3c52 100%);
 --hero-ink:#f8fbff;--hero-muted:#a8c2dd;--hero-line:rgba(255,255,255,.13);--hero-lte:#ffbb70;--hero-nr:#54e3d3;
 --hero-tag-bg:rgba(94,234,212,.12);--hero-tag-ink:#7ef0df;--hero-chip:rgba(255,255,255,.09);--hero-chip-border:rgba(255,255,255,.17);
 --meter:linear-gradient(90deg,#0b5fd7,#18a0d8);--meter-nr:linear-gradient(90deg,#0a7f78,#24b8ad);
 --control-h:44px;--radius-sm:8px;--radius-md:10px;--radius-lg:12px;--radius-xl:14px;--radius-2xl:16px;--radius-pill:999px;
 --font-ui:XM,Tahoma,sans-serif;--font-latin:Arial,"Helvetica Neue",sans-serif;--font-mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
 --fs-xs:12px;--fs-sm:13px;--fs-md:14px;--fs-lg:16px;--ease-out:cubic-bezier(.2,.7,.2,1);
 font:14px/1.72 var(--font-ui);font-variant-numeric:tabular-nums;direction:rtl;text-align:right;color:var(--ink);
 background:var(--canvas);color-scheme:light;max-width:1200px;margin:14px auto;isolation:isolate;container-type:inline-size;
 border:1px solid var(--line);border-radius:20px;box-shadow:var(--shadow-md);overflow-wrap:anywhere;padding-bottom:max(0px,env(safe-area-inset-bottom))
}
.xm[data-theme=dark]{
 --canvas:#07111f;--paper:#0f1e32;--surface:#0f1e32;--surface-2:#13263d;--soft:#1a2f48;
 --ink:#edf5ff;--sub:#a7bcd3;--line:#243b55;--edge:#506b87;--edge-strong:#6f8aa7;
 --brand:#4f97ff;--brand-grad:linear-gradient(135deg,#1d64d8,#1a56bd);--brand-soft:#13365c;
 --brand-shadow:0 6px 18px rgba(0,0,0,.35);--on-brand:#fff;
 --pond:#82c4ff;--tint:#153b61;--focus:#6db7ff;--focus-ring:rgba(109,183,255,.25);
 --ok:#63e6cd;--positive:#103a34;--positive-border:#1e5a51;
 --danger:#ff9e91;--negative:#47211f;--negative-border:#6a302b;
 --caution:#ffd28e;--warn:#3c2c15;--warn-border:#5b441f;
 --lte:#ffb86b;--lte-soft:#3a2a16;--nr:#58e3d5;--nr-soft:#153a38;
 --violet:#b9a5ff;--violet-soft:#29234f;--exp:#ffb454;
 --overlay:rgba(2,8,16,.72);--mark-bg:linear-gradient(135deg,#123c66,#0d6a7c);
 --shadow-xs:0 1px 2px rgba(0,0,0,.2);--shadow-sm:0 2px 10px rgba(0,0,0,.28);--shadow-md:0 14px 34px rgba(0,0,0,.35);--shadow-dialog:0 24px 80px rgba(0,0,0,.55);
 --meter:linear-gradient(90deg,#2f7ef5,#39b8ee);--meter-nr:linear-gradient(90deg,#1b9e94,#4fe3d3);color-scheme:dark
}
.xm,.xm *{box-sizing:border-box}
.xm [hidden]{display:none!important}
.xm ::selection{background:var(--tint);color:var(--ink)}
.xm .rowx,.xm .spread{display:flex;align-items:center;gap:9px;flex-wrap:wrap;min-width:0}
.xm .spread{justify-content:space-between}
.xm .muted{color:var(--sub);font-size:13px;line-height:1.72}
.xm .num{font-family:var(--font-latin);display:inline-block;direction:ltr;unicode-bidi:isolate;font-variant-numeric:tabular-nums}
.xm h3{color:var(--ink);font:700 16px/1.5 var(--font-ui);margin:0}
.xm a{color:var(--pond)}

/* Controls */
.xm button,.xm input,.xm select,.xm textarea{
 border:1px solid var(--edge);border-radius:var(--radius-md);margin:0;padding:0 12px;background:var(--paper);box-shadow:none;text-shadow:none;
 font:500 13px/1.6 var(--font-ui);color:var(--ink);cursor:pointer;width:auto;max-width:100%;min-width:0;height:auto;
 transition:border-color .15s,box-shadow .15s,background-color .15s,color .15s
}
.xm button{display:inline-flex;align-items:center;justify-content:center;gap:7px;padding-inline:14px}
.xm button,.xm select,.xm input:not([type=checkbox]):not([type=file]),.xm summary,.xm .xir label,.xm .vactions a{min-height:var(--control-h);min-width:44px}
.xm input,.xm textarea{cursor:text}
.xm input:not([type=checkbox]):not([type=file]){height:var(--control-h)}
.xm select{height:var(--control-h);padding-inline-end:32px;appearance:auto;background-image:none}
.xm textarea{padding:10px 12px;min-height:96px;line-height:1.7;resize:vertical}
.xm select option{background:var(--paper);color:var(--ink)}
.xm input[type=checkbox]{width:18px;height:18px;min-height:0;min-width:0;padding:0;accent-color:var(--brand);cursor:pointer}
.xm input[type=file]{padding:0}
.xm input::placeholder,.xm textarea::placeholder{color:var(--sub);opacity:.82}
.xm :is(button,summary,a):focus-visible,.xm input[type=checkbox]:focus-visible,.xm input[type=file]:focus-visible,.xm .xdrop:focus-within{outline:3px solid var(--focus);outline-offset:2px;position:relative;z-index:1}
.xm input:focus:not([type=checkbox]):not([type=file]),.xm select:focus,.xm textarea:focus{border-color:var(--focus);box-shadow:0 0 0 3px var(--focus-ring);outline:none}
.xm :is(input,select,textarea):hover:not(:disabled):not(:focus){border-color:var(--edge-strong)}
.xm :is(input,select,textarea):disabled{background:var(--soft);color:var(--sub);border-color:var(--line);opacity:.78;cursor:not-allowed}
.xm [aria-invalid=true]{border-color:var(--danger)!important}
.xm button.on,.xm button.primary{background:var(--brand-grad);border-color:transparent;color:var(--on-brand);font-weight:600;box-shadow:var(--brand-shadow)}
.xm button.primary{padding-inline:18px}
.xm button.destructive{background:var(--danger);border-color:transparent;color:var(--on-brand);box-shadow:var(--shadow-sm)}
.xm button:disabled{opacity:.5;cursor:not-allowed;box-shadow:none;filter:none}
.xm button:not(:disabled){transition:background-color .15s,border-color .15s,color .15s,box-shadow .15s,filter .15s}
@media(hover:hover){
 .xm button:not(:disabled):not(.primary):not(.on):not(.destructive):hover{background:var(--surface-2);border-color:var(--brand)}
 .xm button:not(:disabled):is(.primary,.on):hover{filter:brightness(1.07)}
}
@media(prefers-reduced-motion:reduce){.xm *{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
.xm summary{list-style:none;cursor:pointer}
.xm summary::-webkit-details-marker{display:none}

/* Shell header */
.xm .topbar{padding:9px 16px;background:var(--surface);border-bottom:1px solid var(--line);border-radius:19px 19px 0 0;min-height:62px;gap:10px}
.xm .topbar,.xm .topbar .rowx{flex-wrap:nowrap;white-space:nowrap}
.xm .topbar .brand{gap:9px;flex:none;min-width:0}
.xm .mark{width:34px;height:34px;padding:6px;border-radius:10px;color:var(--on-brand);background:var(--mark-bg);box-shadow:0 4px 12px rgba(8,40,70,.24);flex:none}
.xm .titlex{font:700 18px/1.2 var(--font-latin);letter-spacing:-.4px;direction:ltr;color:var(--ink)}
.xm .modelx{font:700 12px/1 var(--font-mono);letter-spacing:.6px;color:var(--sub);background:var(--surface-2);border:1px solid var(--line);padding:5px 7px;border-radius:6px;direction:ltr}
.xm .icon{width:18px;height:18px;vertical-align:middle;flex-shrink:0}
.xm .topbar .tools{min-width:0;gap:2px}
.xm .tools .muted{overflow:hidden;text-overflow:ellipsis;font-size:12px;display:inline-flex;align-items:center;gap:6px;padding-inline-end:6px}
.xm .tools .muted:before{content:"";width:6px;height:6px;border-radius:50%;background:var(--ok);flex:none;box-shadow:0 0 0 3px var(--positive)}
.xm .topbar button,.xm .topbar .brand{flex:none}
.xm .compact-ip{display:none}
.xm .refreshx,.xm .report-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;font-size:13px;font-weight:600;color:var(--sub);border-color:transparent;background:transparent;padding-inline:10px}
.xm .refreshx.spin .icon{animation:xmspin .8s linear infinite}
.xm .exits{flex:none;justify-content:center;gap:6px}
.xm .exitip{background:var(--surface-2);color:var(--ink);border:1px solid var(--line);border-radius:10px;min-height:44px;min-width:132px;padding:3px 10px;display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;transition:border-color .15s,background-color .15s}
.xm .exitip:hover{background:var(--soft);border-color:var(--brand)}
.xm .exitip .source-label{font-size:12px;color:var(--sub);font-weight:600}
.xm .exitip b{font:600 12px/1.35 var(--font-mono);color:var(--ink)}
.xm .tunnelip{color:var(--ok);background:var(--positive);border-color:var(--positive-border)}
.xm .tunnelip .source-label,.xm .tunnelip b{color:inherit}
.xm .tunnelip.same{color:var(--caution);background:var(--warn);border-color:var(--warn-border)}
.xm .theme-btn{display:grid;place-items:center;padding:0;width:44px;min-width:44px;color:var(--pond);border-color:var(--line);background:var(--surface-2)}
.xm .theme-btn:hover{background:var(--soft)}
.xm .theme-btn[aria-pressed=true] .moon,.xm .theme-btn[aria-pressed=false] .sun{display:none}

/* Notices */
.xm .notice{background:var(--warn);color:var(--caution);border:1px solid var(--warn-border);border-radius:12px;padding:12px 14px;font-size:13px;line-height:1.75}
.xm>.notice{margin:12px 16px 0}
.xm .notice.good{color:var(--ok);background:var(--positive);border-color:var(--positive-border)}
.xm .notice.warn{color:var(--danger);background:var(--negative);border-color:var(--negative-border)}
.xm .notice .rowx{margin-top:10px}
.xm .notice strong,.xm .notice b{font-weight:700}

/* Hero cockpit */
.xm .hero{
 display:grid;grid-template-columns:minmax(0,44%) minmax(0,1fr);margin:16px 16px 0;border-radius:18px;overflow:hidden;
 background:var(--hero-bg);color:var(--hero-ink);border:1px solid var(--hero-line);box-shadow:var(--shadow-md);
 --lte:var(--hero-lte);--nr:var(--hero-nr);--sub:var(--hero-muted);--line:var(--hero-line);--ink:var(--hero-ink)
}
.xm .sky,.xm .trend{min-width:0;padding:22px 24px}
.xm .sky{border-inline-end:1px solid var(--hero-line);display:flex;flex-direction:column;justify-content:center}
.xm .tag{font-size:12px;font-weight:600;color:var(--hero-tag-ink);display:inline-flex;gap:8px;align-items:center;background:var(--hero-tag-bg);border:1px solid var(--hero-line);padding:4px 11px;border-radius:999px}
.xm .tag:before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor;box-shadow:0 0 0 3px var(--hero-tag-bg),0 0 12px currentColor;flex:none}
.xm .tag.off{color:var(--danger);background:var(--negative);border-color:var(--negative-border)}
.xm .tag.off:before{box-shadow:0 0 0 3px var(--negative);background:currentColor}
.xm .conn{gap:8px 12px}
.xm .conn>.muted{font-size:12px;color:var(--hero-muted)}
.xm .tech{display:block;font:700 clamp(34px,5cqw,54px)/1.08 var(--font-latin);letter-spacing:-1.8px;text-align:right;margin:12px 0 8px;min-height:1.1em;color:var(--hero-ink)}
.xm .identity .meta{min-height:1.75em;gap:6px 14px;color:var(--hero-muted);font-size:13px}
.xm .identity .meta b{font:600 12px/1.4 var(--font-latin);color:var(--hero-ink);background:var(--hero-chip);border:1px solid var(--hero-chip-border);padding:3px 9px;border-radius:999px}
.xm .identity .ca-line{min-height:1.75em;color:var(--hero-muted);font-size:12px}
.xm .trend{display:flex;flex-direction:column;justify-content:space-between}
.xm .trend>.spread{gap:8px}
.xm .trend b{font-size:13px;font-weight:600;color:var(--hero-muted);letter-spacing:.1px}
.xm .trend .rowx{gap:12px}
.xm .trend .num{font-size:12px;font-weight:600}
.xm .trend canvas{width:100%;height:118px;display:block;margin-top:8px}

/* Stats */
.xm .stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:12px 16px 0;padding:0;background:none;border:0}
.xm .tile{min-width:0;padding:13px 14px;background:var(--surface);border:1px solid var(--line);border-radius:14px;box-shadow:var(--shadow-xs)}
.xm .tile .muted{display:flex;align-items:center;gap:8px;font-size:12px;line-height:1.4}
.xm .tile .icon{width:31px;height:31px;padding:7px;border-radius:9px;background:var(--tint);color:var(--pond)}
.xm .tile:nth-child(1) .icon{background:var(--lte-soft);color:var(--lte)}
.xm .tile:nth-child(2) .icon{background:var(--nr-soft);color:var(--nr)}
.xm .tile:nth-child(3) .icon{background:var(--brand-soft);color:var(--brand)}
.xm .tile:nth-child(4) .icon{background:var(--violet-soft);color:var(--violet)}
.xm .tile b{display:block;font:700 clamp(19px,2.4cqw,25px)/1.3 var(--font-latin);letter-spacing:-.5px;margin:7px 0 1px;text-align:right;color:var(--ink);direction:ltr}
.xm .tile small{display:block;color:var(--sub);font:500 12px/1.5 var(--font-latin);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;direction:ltr}

/* Navigation */
.xm .tabsx{display:flex;gap:4px;margin:14px 16px 0;padding:5px;background:var(--surface);border:1px solid var(--line);border-radius:14px;box-shadow:var(--shadow-xs);overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none}
.xm .tabsx::-webkit-scrollbar{display:none}
.xm .tabsx button,.xm .tabsx button.on{display:flex;align-items:center;justify-content:center;gap:7px;flex:1 0 auto;border:0!important;background:transparent;color:var(--sub);padding:0 10px;border-radius:10px;font-size:13px;font-weight:600;line-height:1.4;white-space:nowrap;min-height:44px;box-shadow:none;overflow-wrap:normal;word-break:normal}
.xm .tabsx button.on{background:var(--brand-grad);color:var(--on-brand);box-shadow:var(--brand-shadow)}
.xm .tabsx.restricted{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}
.xm .tabsx button:not(.on):hover{background:var(--soft);color:var(--brand);box-shadow:none}
.xm .tabsx .icon{width:17px;height:17px;opacity:.9}

/* Panes and editor */
.xm .pane{background:var(--surface);border:1px solid var(--line);border-radius:16px;margin:12px 16px 0;padding:20px;min-width:0;box-shadow:var(--shadow-xs)}
.xm .pane.editor{display:grid;grid-template-columns:minmax(0,1fr) 310px;padding:0;overflow:hidden}
.xm .spectrum,.xm .rail{padding:20px;min-width:0}
.xm .rail{background:var(--surface-2);border-inline-start:1px solid var(--line)}
.xm .labelx{font-weight:700;font-size:16px;line-height:1.5;letter-spacing:-.1px;color:var(--ink)}
.xm .line{height:1px;background:var(--line);margin:18px 0}
.xm .pane>.muted{margin:2px 0 12px}
.xm .pane>.notice{margin:12px 0}

/* Radio modes and bands */
.xm .modes{display:flex;flex-wrap:wrap;gap:4px;margin:12px 0 9px;padding:4px;background:var(--surface-2);border:1px solid var(--line);border-radius:12px}
.xm .modes button{flex:1 1 auto;white-space:nowrap;background:transparent;border:0;color:var(--ink);padding:0 10px;min-height:44px;border-radius:8px;font-size:13px;box-shadow:none}
.xm .modes button.on{background:var(--brand-grad);color:var(--on-brand);box-shadow:var(--brand-shadow)}
.xm .modes button.lab:after,.xm .dotx{display:inline-block;content:'';width:6px;height:6px;background:var(--exp);border-radius:50%;margin-inline-start:5px;vertical-align:middle}
.xm .modes button.on:after{background:var(--on-brand)}
.xm .modes+.muted{min-height:22px;font-size:12px}
.xm .labnote{display:flex;align-items:center;gap:7px;color:var(--sub);font-size:12px;margin-top:4px}
.xm .freq{margin-top:2px;gap:8px}
.xm .freqTitle{display:flex;gap:8px;align-items:center}
.xm .freqTitle small{font:600 12px/1.4 var(--font-mono);color:var(--sub);letter-spacing:.2px}
.xm .freq .rowx{gap:6px}
.xm .freq button,.xm .freq select{font-size:12px;padding-inline:9px;min-height:44px}
.xm .freq button{color:var(--pond);border:0;background:var(--tint);font-weight:600}
.xm .freq select{min-width:150px}
.xm .chips{display:grid;direction:ltr;grid-template-columns:repeat(auto-fit,minmax(48px,1fr));gap:6px;margin:12px 0 6px}
.xm .chips button{display:block;border-radius:9px;background:var(--surface-2);color:var(--ink);font:700 13px/1.25 var(--font-latin);padding:7px 0 5px;border:1px solid var(--line);direction:ltr;min-height:46px}
.xm .chips button:after{content:attr(data-mhz);display:block;color:var(--sub);font:500 12px/1.3 var(--font-latin);margin-top:3px}
.xm .chips button:not(.on):hover{border-color:var(--brand);background:var(--surface)}
.xm .chips button.on{background:var(--brand-grad);border-color:transparent;color:var(--on-brand);box-shadow:var(--shadow-xs)}
.xm .chips button.on:after{color:var(--on-brand)}
.xm .chips.deny button.on{background:var(--danger);border-color:transparent}
.xm .rail .labelx{margin-bottom:8px}
.xm .lockrow{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;margin:10px 0}
.xm .lockrow input{width:100%;text-align:left;font:500 13px/1.6 var(--font-mono);padding-inline:10px}
.xm .recipe{border-top:1px solid var(--line);display:flex;justify-content:space-between;align-items:center;padding:9px 0;gap:8px;font-size:12px;color:var(--sub)}
.xm .recipe strong{color:var(--pond);direction:ltr;font:600 12px/1.5 var(--font-ui);text-align:left;background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:2px 8px;max-width:68%;overflow-wrap:anywhere}
.xm .actionsx{flex-direction:row-reverse;gap:8px}

/* Footer action bar */
.xm .footx{margin:12px 16px 16px;padding:11px 16px;background:var(--surface);border:1px solid var(--line);border-radius:14px;box-shadow:var(--shadow-sm);gap:10px}
.xm .footx .muted{flex:1 1 200px;font-size:12px}

/* Details / accordions */
.xm details{border:1px solid var(--line);border-radius:14px;background:var(--surface);margin-top:14px;padding:0 14px 14px;min-width:0}
.xm details:not([open]){padding-bottom:0}
.xm details>summary{display:flex;align-items:center;gap:8px;margin:0 -14px;padding:11px 14px;font-weight:700;font-size:14px;color:var(--ink);min-height:44px;border-radius:13px;transition:background-color .15s}
.xm details>summary:hover{background:var(--surface-2)}
.xm details>summary::after{content:"";width:7px;height:7px;border-inline-end:2px solid currentColor;border-block-end:2px solid currentColor;transform:rotate(45deg);margin-inline-start:auto;opacity:.65;flex:none;transition:transform .18s}
.xm details[open]>summary{border-radius:13px 13px 0 0;border-bottom:1px solid var(--line);margin-bottom:12px}
.xm details[open]>summary::after{transform:rotate(-135deg)}
.xm details>summary>strong{font-weight:700;font-size:14px}
.xm details>summary>span{margin-inline-start:auto;font-size:12px;font-weight:500;color:var(--sub)}
.xm details>summary>span+::after{margin-inline-start:2px}
.xm .xm-profiles{grid-column:1/-1;margin:0;border:0;border-top:1px solid var(--line);border-radius:0;padding:0 20px 14px;background:transparent}
.xm .xm-profiles:not([open]){padding-bottom:0}
.xm .xm-profiles>summary{margin:0 -20px;padding:11px 20px;color:var(--pond)}
.xm .xm-profiles[open]>summary{margin-bottom:10px}
.xm .xm-profiles>.rowx{margin-top:10px}
.xm .xm-profiles input{flex:1 1 190px;max-width:360px}
.xm .xm-auto>summary{color:var(--caution)}
.xm .xm-auto{margin-top:18px}
.xm .xm-auto .notice{margin:10px 0}
.xm .xm-auto .rowx{margin:12px 0}
.xm .scrollx{min-width:0;overflow-x:auto}
.xm .scrollx pre{font:13px/1.7 var(--font-mono);direction:ltr;white-space:pre-wrap;overflow-wrap:anywhere;background:var(--surface-2);color:var(--ink);padding:12px;border:1px solid var(--line);border-radius:10px}

/* Tables and cells */
.xm table{width:100%;margin:12px 0 2px;border-collapse:separate;border-spacing:0;border:1px solid var(--line);border-radius:12px;overflow:hidden;font-size:13px;background:var(--surface)}
.xm th,.xm td{padding:10px 12px;text-align:center;vertical-align:middle;border-bottom:1px solid var(--line)}
.xm th{background:var(--surface-2);color:var(--sub);font-weight:600;font-size:12px;white-space:nowrap}
.xm td{background:var(--surface);color:var(--ink)}
.xm tr:last-child td{border-bottom:0}
.xm tbody tr:hover td{background:var(--surface-2)}
.xm td button{font-size:12px;padding-inline:12px;min-height:44px}
.xm .cellinfo{color:var(--sub);font-size:12px}

/* Dialogs */
.xm dialog{position:fixed;inset:0;margin:auto;width:min(450px,92vw);max-height:90vh;max-height:90dvh;padding:22px;background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:18px;box-shadow:var(--shadow-dialog);font:inherit;text-align:start;overflow:auto;overflow-wrap:anywhere}
.xm dialog::backdrop{background:var(--overlay)}
.xm dialog[open]{display:flex;flex-direction:column;gap:14px}
.xm dialog strong{font-size:16px;line-height:1.5}
.xm dialog .rowx{gap:8px;flex-wrap:wrap}
.xm dialog .primary{flex:1 1 auto}
.xm .xm-confirm .xm-question{white-space:pre-wrap;overflow:auto;overscroll-behavior:contain;color:var(--sub);font-size:13px;line-height:1.8}
.xm .xm-confirm strong:before{content:'!';display:inline-grid;place-items:center;width:28px;height:28px;margin-inline-end:9px;border-radius:50%;font:700 16px/1 var(--font-latin);color:var(--caution);background:var(--warn);vertical-align:-3px}
.xm .xm-confirm .xm-detail{margin-top:10px;padding:10px 13px;border-radius:10px;background:var(--surface-2);border:1px solid var(--line);color:var(--ink);white-space:pre-wrap;line-height:2;font-size:13px}
.xm .xm-confirm .primary{flex:1 1 auto}
.xm .xm-confirm .destructive{background:var(--danger);border-color:transparent;box-shadow:var(--shadow-sm)}
.xm .xm-confirm.info strong:before{content:'IP';font-size:12px;background:var(--tint);color:var(--pond);width:34px;border-radius:8px}
.xm .xm-report{width:min(660px,94vw);gap:10px}
.xm .xm-report[open]{display:flex;flex-direction:column;max-height:92dvh}
.xm .xm-report>*{flex-shrink:0}
.xm .xm-report .muted{margin:2px 0}
.xm .xm-report .result{margin-top:6px;padding:8px 12px;color:var(--caution);background:var(--warn);border:1px solid var(--warn-border);border-radius:10px;font-size:13px}
.xm .xm-report .result.ok{color:var(--ok);background:var(--positive);border-color:var(--positive-border)}
.xm .xm-report pre{font:12px/1.65 var(--font-mono);direction:ltr;text-align:left;padding:12px;margin:8px 0;max-height:35vh;overflow:auto;flex-shrink:1;min-height:110px;white-space:pre-wrap;background:var(--surface-2);color:var(--ink);border:1px solid var(--line);border-radius:10px;user-select:text}
.xm .xm-report .primary{flex:1 1 158px;white-space:nowrap}
.xm .xm-install{width:min(430px,92vw);gap:8px}
.xm .xm-install .versions{margin:12px 0;padding:10px 13px;border:1px solid var(--line);border-radius:10px;background:var(--surface-2);display:grid;gap:8px}
.xm .xm-install .versions b{color:var(--pond)}
.xm .xm-install .rowx{margin-top:14px}
.xm .xm-install .primary{flex:1}
.xm .xm-install .install-progress{margin-top:8px;color:var(--pond);font-size:13px}
.xm .xm-install .install-progress:empty{display:none}
.xm .xm-install .install-progress.bad{color:var(--danger)}
.xm .xm-install #xm-install-desc{margin-top:8px}

/* Messages and USSD */
.xm .mailtools{background:var(--surface-2);border:1px solid var(--line);border-radius:11px;padding:4px;gap:4px}
.xm .mailtools button{border:0;background:transparent;min-height:44px;padding-inline:14px;border-radius:8px;font-size:13px;color:var(--sub);box-shadow:none}
.xm .mailtools button.on{background:var(--brand-grad);color:var(--on-brand);box-shadow:var(--brand-shadow)}
.xm .mailNote{padding:4px 0;color:var(--pond);font-size:12px;line-height:1.6;margin:0}
.xm .mailNote.problem{color:var(--danger)}
.xm #xm-dial-help{flex-basis:100%;order:3;margin-top:1px}
.xm .mail{display:grid;grid-template-columns:minmax(205px,29%) minmax(0,1fr);border:1px solid var(--line);margin-top:10px;border-radius:14px;overflow:hidden;background:var(--surface)}
.xm .threads{border-inline-end:1px solid var(--line);background:var(--surface-2);max-height:475px;overflow:auto;padding:6px;display:flex;flex-direction:column;gap:2px}
.xm .threads button{display:block;width:100%;text-align:right;border:0;background:transparent;padding:10px 11px;border-radius:10px;min-height:44px;color:var(--ink);box-shadow:none}
.xm .threads button:not(.picked):hover{background:var(--soft)}
.xm .threads .picked{background:var(--tint);box-shadow:inset -3px 0 0 var(--brand)}
.xm .threads strong{font-size:13px;font-weight:600}
.xm .threads small,.xm .bubble small{font-size:12px;color:var(--sub)}
.xm .tease{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--sub);font-size:12px;margin-top:2px}
.xm .letter{min-width:0;padding:15px;display:flex;flex-direction:column;gap:10px}
.xm .letter>.rowx{gap:8px}
.xm .letter label{font-size:12px;color:var(--sub);font-weight:600;white-space:nowrap}
.xm .letter input{flex:1;min-width:130px;direction:ltr;text-align:left}
.xm .letter textarea{font:14px/1.8 var(--font-ui);width:100%;min-height:82px;resize:vertical;color:var(--ink);padding:10px 12px;background:var(--paper);margin:0}
.xm .stream{height:245px;overflow:auto;padding:12px;background:var(--surface-2);border:1px solid var(--line);border-radius:12px;display:flex;flex-direction:column;gap:9px;align-items:flex-start}
.xm .stream>.rowx{order:5;width:100%}
.xm .bubble{white-space:pre-wrap;overflow-wrap:anywhere;background:var(--surface);border:1px solid var(--line);max-width:87%;padding:8px 12px;border-radius:14px 4px 14px 14px;font-size:13px;line-height:1.75}
.xm .bubble.out{background:var(--positive);border-color:var(--positive-border);align-self:flex-end;border-radius:4px 14px 14px 14px}
.xm .bubble.failed{background:var(--negative);border-color:var(--negative-border);color:var(--danger)}
.xm .bubble small{display:block;margin-top:3px}
.xm .mailEmpty{padding:22px 12px;text-align:center;color:var(--sub);margin:auto;font-size:13px}
.xm .replyBox{margin-top:12px;background:var(--surface-2);border:1px solid var(--line);padding:20px;border-radius:14px}
.xm .replyBox input{color:var(--ink);font:700 18px/1.5 var(--font-mono);letter-spacing:1.5px;min-width:120px;flex:1;direction:ltr;text-align:left;height:48px}
.xm .replyBox .answer{white-space:pre-wrap;overflow-wrap:anywhere;color:var(--ink);margin:12px 0 0;font-size:14px;line-height:1.9;background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:11px 13px;min-height:46px}
.xm .codeWrap{max-width:640px;width:100%;margin:8px auto 0}
.xm .codeWrap .labelx{margin-bottom:4px}
.xm .codeWrap .muted{margin-top:10px}

/* Speed test */
.xm .xs-grid{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);gap:20px;align-items:start}
.xm .xs-grid>div{min-width:0}
.xm .xs-grid>aside{padding:18px;background:var(--surface-2);border:1px solid var(--line);border-radius:14px;align-self:start}
.xm .xs-grid>aside .labelx{margin-bottom:4px}
.xm .xs-controls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:14px 0 8px}
.xm .xs-controls label{min-width:0;color:var(--sub);font:600 12px/1.5 var(--font-ui);margin:0}
.xm .xs-controls :is(select,input){display:block;width:100%;margin-top:6px}
.xm .xs-readout{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:14px 0;text-align:center}
.xm .xs-readout>div{background:var(--surface-2);border:1px solid var(--line);border-radius:12px;padding:10px 6px;min-width:0}
.xm .xs-readout span.muted{display:block;font-size:12px;line-height:1.5}
.xm .xs-readout b{display:block;font:700 clamp(19px,2.6cqw,26px)/1.35 var(--font-latin);color:var(--brand);letter-spacing:-.5px;margin:2px 0}
.xm .xs-sample{border:1px solid var(--line);background:var(--surface);border-radius:12px;margin:12px 0;padding:12px 13px}
.xm .xs-sample .rowx{font-size:12px}
.xm .xs-note{min-height:22px;margin-top:8px;color:var(--ok);font-size:13px;line-height:1.7}
.xm .xs-note.bad,.xm #xs-cost.bad{color:var(--danger)}
.xm .xs-result{padding:9px 0;border-top:1px solid var(--line);gap:4px 10px;font-size:12px}
.xm .xs-result b{font-size:12px}
.xm .xs-grid .muted{font-size:12px}
.xm .xs-grid #xs-cost{margin-top:6px;color:var(--sub);min-height:18px}
.xm .xs-grid .xs-note+.muted{min-height:18px}

/* Uplink */
.xm .upl{display:grid;grid-template-columns:minmax(0,1.12fr) minmax(0,1fr);gap:24px;align-items:start}
.xm .upl>div{min-width:0}
.xm .uplan{border-inline-start:1px solid var(--line);padding-inline-start:22px}
.xm .uinfo{background:linear-gradient(135deg,var(--brand-soft),var(--surface));border:1px solid var(--line);color:var(--ink);padding:11px 15px;border-radius:12px;margin:0 0 16px;gap:8px}
.xm .uinfo b{font-size:13px}
.xm .uinfo span{color:var(--ok);font-size:12px}
.xm .uinfo button{background:var(--surface);color:var(--pond);border-color:var(--line);font-size:12px;min-height:44px;padding-inline:12px}
.xm .uchoose{margin:14px 0 10px;display:grid;gap:8px}
.xm .uchoose button{display:flex;align-items:center;gap:10px;border:1px solid var(--line);border-radius:12px;width:100%;text-align:right;padding:11px 13px;background:var(--surface);flex-wrap:wrap;min-height:56px;box-shadow:none}
.xm .uchoose button:not([aria-pressed=true]):hover{border-color:var(--brand);background:var(--surface-2)}
.xm .uchoose button b{flex:1;white-space:nowrap;font-size:13px;font-weight:600}
.xm .uchoose small{font-size:12px;color:var(--sub);line-height:1.5}
.xm .uchoose i{border:2px solid var(--edge);border-radius:50%;width:17px;height:17px;background:var(--paper);flex:none}
.xm .uchoose [aria-pressed=true]{background:var(--brand-soft);border-color:var(--brand);box-shadow:inset -3px 0 0 var(--brand)}
.xm .uchoose [aria-pressed=true] i{border:5px solid var(--brand)}
.xm .umodes{display:inline-flex;background:var(--surface-2);border:1px solid var(--line);border-radius:11px;padding:4px;gap:4px}
.xm .umodes button{background:transparent;border:0;padding:0 14px;min-height:44px;border-radius:8px;font-size:13px;color:var(--sub);display:flex;align-items:center;gap:8px}
.xm .umodes [aria-pressed=true]{background:var(--brand-grad);color:var(--on-brand);box-shadow:var(--brand-shadow)}
.xm .ufield{display:grid;grid-template-columns:minmax(0,1fr);align-items:start;gap:6px;margin:12px 0}
.xm .ufield>span{font-size:13px;color:var(--sub);font-weight:600;line-height:1.5}
.xm .upl select,.xm .upl input:not([type=checkbox]):not([type=file]){min-width:0;width:100%}
.xm .upl .uline{border-top:1px solid var(--line);padding-top:18px;margin-top:20px}
.xm .upl .rowx{margin-top:10px}
.xm .upl .muted{margin:7px 0;font-size:12px}
.xm .ures{max-height:215px;overflow:auto;margin:10px 0;border:1px solid var(--line);border-radius:12px;background:var(--surface)}
.xm .ures:empty{display:none}
.xm .ures button{border:0;border-bottom:1px solid var(--line);border-radius:0;display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;width:100%;padding:10px 12px;background:var(--surface);box-shadow:none;min-height:44px}
.xm .ures button:last-child{border-bottom:0}
.xm .ures button:hover{background:var(--surface-2)}
.xm .ures b,.xm .uform b{overflow-wrap:anywhere}
.xm .ures small{font-size:12px;color:var(--sub)}
.xm .uform{background:var(--surface-2);border:1px solid var(--line);padding:13px 14px;border-radius:12px;margin:10px 0}
.xm .uform> b{display:block;margin-bottom:4px}
.xm .uwarn{color:var(--danger);margin:10px 0;font-size:12px}
.xm .uprompt{background:var(--warn);border:1px solid var(--warn-border);border-radius:12px;margin-bottom:14px;padding:13px 15px;color:var(--caution);font-size:13px}
.xm .uprompt div{margin:6px 0}
.xm .uprompt b{display:block;font-weight:700}
.xm .ustatus{color:var(--ok);margin:0 0 12px;overflow-wrap:anywhere;font-size:13px}
.xm .ustatus.bad{color:var(--danger)}
.xm .upscan{max-width:122px!important}

/* VPN */
.xm .vpgrid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:22px}
.xm .vpgrid>div{min-width:0}
.xm .vpgrid>div+div{padding:17px 18px;background:var(--surface-2);border:1px solid var(--line);border-radius:14px}
.xm .vpgrid strong{font-size:16px;line-height:1.6}
.xm .vpgrid label{display:block;font-weight:600;margin:11px 0 5px;font-size:12px;color:var(--sub)}
.xm .vpgrid input:not([type=file]):not([type=checkbox]),.xm .vpgrid select{width:100%;background:var(--paper)}
.xm .vpgrid input[dir=ltr]{text-align:left;font:500 13px/1.6 var(--font-mono);direction:ltr}
.xm .vpath{display:flex;align-items:center;gap:5px;padding:12px;background:var(--surface-2);border:1px solid var(--line);border-radius:12px;margin:12px 0;font-size:12px;min-width:0}
.xm .vpath i{flex:1;min-width:4px;height:0;border-top:2px dotted var(--edge)}
.xm .vpath b{font:600 12px/1.4 var(--font-latin);border:1px solid var(--line);padding:4px 9px;border-radius:999px;direction:ltr;background:var(--surface);color:var(--sub);white-space:nowrap}
.xm .vpath.live i{border-top:2px solid var(--ok)}
.xm .vpath.live b{background:var(--positive);border-color:var(--positive-border);color:var(--ok)}
.xm .vpath.problem i{border-top-color:var(--caution)}
.xm .vpath.problem b{background:var(--warn);border-color:var(--warn-border);color:var(--caution)}
.xm .vactions{margin-top:14px;gap:8px}
.xm .vactions a{display:inline-flex;align-items:center;color:var(--pond);font-size:12px;text-decoration:none;font-weight:600}
.xm .vactions a:hover{text-decoration:underline}
.xm .vresult{margin:10px 0 0;font-weight:600;color:var(--pond);font-size:13px;line-height:1.7}
.xm .vresult:empty{display:none}
.xm .vresult.bad{color:var(--danger)}
.xm .vpgrid button.vstop{border-color:var(--negative-border);color:var(--danger);background:var(--negative)}
.xm .xkind{display:grid;grid-template-columns:repeat(auto-fit,minmax(78px,1fr));gap:4px;background:var(--soft);border:1px solid var(--line);border-radius:11px;padding:4px;margin:12px 0}
.xm .xkind button{border:0;padding:0 4px;min-height:44px;background:transparent;font-size:12px;white-space:nowrap;color:var(--sub);border-radius:8px}
.xm .xkind button.on{background:var(--brand-grad);color:var(--on-brand);box-shadow:var(--brand-shadow)}
.xm .xdrop{position:relative;cursor:pointer;border:1.5px dashed var(--edge);background:var(--paper);border-radius:12px;padding:20px 10px;text-align:center;color:var(--pond);overflow-wrap:anywhere;font-size:13px;margin-top:10px}
.xm .xdrop:hover{background:var(--tint);border-color:var(--brand)}
.xm .xdrop input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}
.xm .xnote{font-size:12px;margin-top:8px}
.xm .xformat,.xm .xchoice b{font:600 12px/1.4 var(--font-latin);color:var(--pond);direction:ltr}
.xm .xbar,.xm .xchoice{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:10px 0 4px}
.xm .xbar{border-top:1px solid var(--line);padding-top:12px;justify-content:space-between}
.xm .xbar strong{font-size:12px;color:var(--sub);font-weight:600}
.xm .xbar input{width:55%;font-size:12px}
.xm .vpgrid .xbar label.xsearch{display:flex;align-items:center;gap:6px;flex:0 1 55%;min-width:0;color:var(--sub);position:relative;margin:0;font-weight:400;font-size:12px}
.xm .xsearch{display:flex;align-items:center;gap:6px;flex:0 1 55%;min-width:0;color:var(--sub);position:relative}
.xm .xsearch .icon{flex:none;width:16px;height:16px;pointer-events:none}
.xm .xsearch input{flex:1;width:100%;min-width:0;padding-inline:10px}
.xm .xchoice{margin-top:8px}
.xm .xchoice b{background:var(--tint);border-radius:6px;padding:4px 8px}
.xm .xlive{margin-inline-start:auto;font-size:12px;color:var(--pond);font-weight:600}
.xm .xsubrow{border-top:1px solid var(--line);padding:9px 0 2px;margin-top:8px;display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.xm .xsubrow>div{flex:1;min-width:105px;overflow-wrap:anywhere}
.xm .xsubrow b{display:block;font-size:13px}
.xm .xsubrow small{font-size:12px}
.xm .xsubrow button{font-size:12px;padding-inline:10px;min-height:44px}
.xm .xsubrow .xremove{color:var(--danger);border-color:transparent;background:var(--negative)}
.xm .xcores,.xm .xpolicy{margin-top:12px}
.xm .core-tools{margin-bottom:10px}
.xm .core-tools .muted{flex:1 1 190px}
.xm .core-tools button,.xm .core-list button.core-update{background:var(--tint);border-color:transparent;color:var(--pond);font-weight:600;font-size:12px}
.xm .core-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:10px;margin-top:8px}
.xm .core-list>div{background:var(--surface-2);border:1px solid var(--line);border-radius:12px;padding:12px 13px}
.xm .core-list b{font:600 13px var(--font-latin)}
.xm .core-list .installed{color:var(--ok);font-size:12px;font-weight:600}
.xm .core-list .spread{min-height:32px}
.xm .core-list .core-version{margin-top:7px;font-size:12px;overflow-wrap:anywhere;color:var(--sub)}
.xm .core-list .core-version .num{color:var(--ink);font-weight:600}
.xm .core-list .core-update{margin-top:9px;width:100%}
.xm .core-list .bad,.xm .core-tools .bad{color:var(--danger)}
.xm .xpolicy .xir{display:flex;flex-wrap:wrap;gap:10px 22px;margin:8px 0 12px}
.xm .xir label{display:flex;align-items:center;gap:8px;cursor:pointer;margin:0;font-size:13px;color:var(--ink);min-height:44px}
.xm .xsets{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:4px}
.xm .xsets>label{min-width:0;text-align:right;font-weight:600;display:block;margin:0;font-size:12px;color:var(--sub)}
.xm .xsets textarea{display:block;text-align:left;width:100%;max-width:100%;height:116px;resize:vertical;padding:10px 12px;font:12px/1.7 var(--font-mono);border:1px solid var(--edge);border-radius:var(--radius-md);background:var(--paper);margin-top:6px;color:var(--ink);direction:ltr;min-height:0}
.xm .xpolicy .vresult{overflow-wrap:anywhere}
.xm .extras select{background:var(--paper);width:100%;max-width:100%;min-width:0;padding:0 9px;font-size:12px;height:44px;min-height:44px}
.xm .xnettitle{display:flex;align-items:center;gap:8px;margin-top:16px;font-size:13px;font-weight:700}
.xm .xnettitle span{background:var(--tint);color:var(--pond);padding:0 8px;font:600 12px/22px var(--font-latin);border-radius:999px}
.xm .xnets{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:10px;margin:8px 0 10px}
.xm .xnet{min-width:0;border:1px solid var(--line);padding:12px;background:var(--surface-2);border-radius:12px;margin:0!important}
.xm .xnet .xnetwork{display:flex;align-items:center;gap:8px;margin-bottom:9px}
.xm .xnetwork b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0;text-align:right;font-size:13px}
.xm .xnetwork small{color:var(--pond);font:600 12px/1.4 var(--font-latin);direction:ltr;white-space:nowrap}
.xm .xnet.modified{border-color:var(--brand);background:var(--brand-soft)}
.xm .xnetwarn{background:var(--warn);border:1px solid var(--warn-border);padding:9px 12px;color:var(--caution);border-radius:10px;font-size:12px;margin-top:10px}
.xm .xclients{display:grid;grid-template-columns:1fr 1fr;column-gap:24px}
.xm .xclient{display:grid;grid-template-columns:minmax(0,1fr) 45%;gap:10px;align-items:center;padding:9px 0;border-bottom:1px solid var(--line);margin:0;font-size:13px}
.xm .xclient b,.xm .xclient small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;direction:ltr;text-align:right}
.xm .xclient small{font:500 12px/1.5 var(--font-mono);color:var(--sub)}
.xm .xclient select{font-size:12px}
.xm .xtrial{background:var(--warn);border:1px solid var(--warn-border);border-radius:12px;padding:13px 15px;margin:0 0 14px;color:var(--caution);font-size:13px}
.xm .xtrial strong{display:block;margin-bottom:4px}
.xm .xtrial .rowx{margin-top:10px}

/* Resources */
.xm .xmres{font-variant-numeric:tabular-nums}
.xm .xmres .num{letter-spacing:0;white-space:nowrap;margin:0}
.xm .xmres .rtop{padding-bottom:13px;border-bottom:1px solid var(--line)}
.xm .xmres .rtop strong{font-size:16px}
.xm .xmres .rstate{font-size:12px;display:inline-flex;gap:6px;align-items:center;color:var(--sub);background:var(--surface-2);border:1px solid var(--line);border-radius:999px;padding:3px 10px}
.xm .xmres .rstate:before{content:'';height:6px;width:6px;border-radius:50%;background:var(--edge);flex:none}
.xm .xmres .rstate.live:before{background:var(--ok);box-shadow:0 0 0 3px var(--positive)}
.xm .xmres .rgrid{display:grid;grid-template-columns:1.05fr 1fr;gap:24px;margin:18px 0 0}
.xm .xmres .rgrid>div{min-width:0}
.xm .xmres .rhero{padding:15px 17px;border-radius:14px;color:var(--ink);background:var(--surface-2);border:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:12px}
.xm .xmres .rhero .rmain{font:700 32px/1.2 var(--font-latin);display:block;letter-spacing:-1px;margin-top:3px;color:var(--pond)}
.xm .xmres .rhero small{color:var(--sub);font-size:12px}
.xm .xmres .rhero .rfreq{font:700 16px/1.4 var(--font-latin);display:block;color:var(--ink);text-align:left}
.xm .xmres .rheat{display:grid;grid-template-columns:1.2fr 1fr 1fr;border-radius:14px;background:var(--warn);border:1px solid var(--warn-border);color:var(--caution);align-items:center;min-height:94px;padding:11px 0}
.xm .xmres .rheat>div{text-align:center;min-width:0}
.xm .xmres .rheat>div+div{border-inline-start:1px solid var(--warn-border)}
.xm .xmres .rheat>div>span{font-size:12px}
.xm .xmres .rheat .num{display:block;font:700 16px/1.4 var(--font-latin);margin-top:3px}
.xm .xmres .rheat>div:first-child .num{font-size:22px;font-weight:700}
.xm .xmres .rrow{display:grid;grid-template-columns:70px minmax(44px,1fr) 62px 76px;align-items:center;gap:9px;min-height:38px;border-bottom:1px solid var(--line);font-size:12px}
.xm .xmres .rrow .num{text-align:left}
.xm .xmres .rrow:last-child{border-bottom:0}
.xm .xmres .rcols{margin-top:4px;color:var(--sub);font-size:12px;min-height:26px;border-bottom:1px solid var(--line)}
.xm .xmres .rcols>span+span{text-align:left}
.xm .xmres .rtrack{display:block;overflow:hidden;background:var(--soft);height:7px;border-radius:999px;direction:ltr}
.xm .xmres .rtrack>i{display:block;background:var(--meter);height:100%;width:0;border-radius:999px;transition:width .3s ease}
.xm .xmres .rtrack.empty{opacity:.4}
.xm .xmres .rpool{margin-top:16px}
.xm .xmres .rpool .rtrack{height:9px;margin:7px 0 5px}
.xm .xmres .rpool:last-child .rtrack>i{background:var(--meter-nr)}
.xm .xmres .rpool .muted{font-size:12px;display:flex;justify-content:space-between;gap:5px;flex-wrap:wrap;font-weight:400}
.xm .xmres .rpool .muted .num{font-weight:600;color:var(--ink)}
.xm .xmres .rfoot{border-top:1px solid var(--line);padding-top:12px;margin-top:16px;font-size:12px}

/* Container queries: header, layout and mobile */
@container(max-width:1020px){
 .xm .topbar{padding:8px 12px;gap:8px}
 .xm .topbar .rowx{gap:4px}
 .xm .topbar .titlex{font-size:17px}
 .xm .topbar .exitip{min-width:0;padding:3px 8px;gap:6px}
 .xm .topbar .exitip b{font-size:12px}
 .xm .topbar .refreshx,.xm .topbar .report-btn{padding-inline:7px;gap:5px}
 .xm .pane.editor{grid-template-columns:minmax(0,1fr) 280px}
 .xm .spectrum,.xm .rail{padding:17px}
 .xm .xm-profiles{padding-inline:17px}
 .xm .xm-profiles>summary{margin-inline:-17px;padding-inline:17px}
}
@container(max-width:900px){
 .xm .pane.editor{display:block}
 .xm .rail{border-inline-start:0;border-top:1px solid var(--line);display:grid;grid-template-columns:1fr 1fr;gap:18px}
 .xm .rail>.line{display:none}
 .xm .rail>div:last-child{margin-top:0}
}
@container(max-width:1000px){
 .xm .tabsx{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px;overflow:visible}
 .xm .tabsx button,.xm .tabsx button.on{min-height:44px;font-size:12px;padding-inline:5px}
}
@container(max-width:885px){
 .xm .topbar .modelx,.xm .topbar .report-label{display:none}
}
@container(max-width:795px){
 .xm .topbar .refresh-label,.xm .topbar .tools .muted{display:none}
 .xm .hero{grid-template-columns:1fr}
 .xm .sky{border-inline-end:0;border-bottom:1px solid var(--hero-line)}
 .xm .stats{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@container(max-width:675px){
 .xm .rail{display:block}
 .xm .rail>.line{display:block}
 .xm table,.xm tbody{display:block}
 .xm table{border:0;background:transparent;margin-top:8px}
 .xm tr:first-child{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
 .xm tr:not(:first-child){display:grid;grid-template-columns:1fr 1fr;border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin-top:8px;background:var(--surface-2);align-items:center;gap:5px 14px}
 .xm tr:last-child td{border-bottom:0}
 .xm tr td{display:flex;justify-content:space-between;align-items:center;padding:3px 0;background:transparent;border:0;direction:ltr;font:500 12px/1.6 var(--font-ui)}
 .xm tbody tr:hover td{background:transparent}
 .xm tr td:after{content:attr(data-label);font:500 12px/1.6 var(--font-ui);color:var(--sub)}
 .xm tr td:first-child{grid-column:span 2;direction:rtl;justify-content:flex-start;font:700 13px var(--font-ui);color:var(--pond);padding-bottom:5px;border-bottom:1px solid var(--line);margin-bottom:2px}
 .xm tr td:first-child:after,.xm tr td:last-child:after{display:none}
 .xm tr td:last-child{grid-column:span 2;padding-top:6px}
 .xm tr td button{width:100%;min-height:44px}
 .xm .mail{grid-template-columns:minmax(0,1fr)}
 .xm .threads{max-height:170px;border-inline-end:0;border-bottom:1px solid var(--line)}
 .xm .stream{height:220px}
 .xm .pane{padding:14px;margin:10px 10px 0}
 .xm .spectrum,.xm .rail{padding:14px}
 .xm .xm-profiles{padding-inline:14px}
 .xm .xm-profiles>summary{margin-inline:-14px;padding-inline:14px}
 .xm .sky,.xm .trend{padding:16px}
 .xm .hero,.xm .stats,.xm .tabsx{margin-inline:10px}
 .xm>.notice{margin-inline:10px}
 .xm .footx{margin:10px 10px 12px;padding:10px 12px}
 .xm .xs-grid{grid-template-columns:minmax(0,1fr)}
 .xm .xs-grid>aside{padding:14px}
 .xm .modes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}
 .xm .modes button{font-size:12px;padding-inline:4px;min-height:44px}
 .xm .modes button:last-child{grid-column:span 3}
 .xm .freq .rowx{width:100%}
 .xm .freq select{flex:1 1 auto}
 .xm .actionsx{width:100%;justify-content:space-between}
 .xm .actionsx button{flex:1 1 auto}
 .xm input:not([type=checkbox]):not([type=file]),.xm select,.xm textarea{font-size:16px}
}
@container(max-width:660px){
 .xm .topbar{padding:8px;gap:4px}
 .xm .topbar .rowx{gap:3px}
 .xm .brand{gap:5px}
 .xm .mark{width:30px;height:30px;padding:5px;border-radius:9px}
 .xm .topbar .exitip{min-width:44px;padding:3px 6px;justify-content:center}
 .xm .exitip b,.xm .simip .source-label{display:none}
 .xm .compact-ip{display:inline}
 .xm .theme-btn{width:44px;min-width:44px}
 .xm .tabsx button,.xm .tabsx button.on{font-size:12px;padding-inline:10px}
 .xm .xs-controls{grid-template-columns:minmax(0,1fr)}
 .xm .upl,.xm .vpgrid{display:block}
 .xm .uplan{border-inline-start:0;border-top:1px solid var(--line);padding:18px 0 0;margin-top:20px}
 .xm .vpgrid>div+div{margin-top:16px;padding:14px}
 .xm .xclients{display:block}
}
@container(max-width:580px){
 .xm .xmres .rgrid{grid-template-columns:100%;gap:18px}
}
@container(max-width:520px){
 .xm .footx{flex-direction:column;align-items:stretch;gap:8px}
 .xm .footx .muted{flex:none}
 .xm .footx .actionsx{justify-content:stretch}
 .xm .footx .actionsx button{flex:1}
}
@container(max-width:450px){
 .xm .sky,.xm .trend{padding:14px}
 .xm .tech{font-size:34px;letter-spacing:-1.2px}
 .xm .trend canvas{height:84px}
 .xm .stats{gap:8px}
 .xm .tile{padding:10px 11px}
 .xm .tile b{font-size:19px}
 .xm .tabsx{margin:10px 10px 0;padding:4px}
 .xm .tabsx .icon{display:none}
 .xm .tabsx button,.xm .tabsx button.on{font-size:12px;padding-inline:4px;min-height:44px}
 .xm .modes{grid-template-columns:repeat(2,minmax(0,1fr))}
 .xm .modes button:last-child{grid-column:span 2}
 .xm .chips{grid-template-columns:repeat(auto-fit,minmax(44px,1fr));gap:5px}
 .xm .chips button{font-size:12px;min-height:44px}
 .xm .xsets{grid-template-columns:1fr;gap:12px}
 .xm .xkind{grid-template-columns:1fr 1fr}
 .xm .xdrop{padding:16px 8px}
 .xm .vpath{padding:10px 6px;font-size:12px;gap:4px}
 .xm .xbar input{width:100%}
 .xm .xsearch{flex:1 1 100%}
 .xm .xmres .rrow{grid-template-columns:54px minmax(32px,1fr) 50px 64px;gap:6px;font-size:12px}
 .xm .xmres .rheat{font-size:12px;min-height:84px}
 .xm .xmres .rheat .num{font-size:16px}
 .xm .xmres .rheat>div:first-child .num{font-size:18px}
 .xm .xmres .rhero{padding:13px}
 .xm .xmres .rhero .rmain{font-size:28px}
 .xm .xmres .rpool .muted{font-size:12px}
 .xm .xmres .rfoot{font-size:12px}
 .xm .replyBox{padding:14px}
 .xm .stream{height:205px}
 .xm .mail .letter{padding:12px}
 .xm .uchoose button small{flex-basis:100%;padding-inline-start:27px}
 .xm .xs-readout{gap:6px}
 .xm .xs-readout b{font-size:20px}
 .xm .xs-readout>div{padding:8px 4px}
 .xm dialog{padding:16px}
 .xm .xm-report{padding:14px}
 .xm .xm-report .muted{margin:4px 0}
 .xm .xm-report .result{font-size:12px}
 .xm .xm-report .rowx{gap:6px}
 .xm .xm-report .rowx button{padding-inline:8px;font-size:12px}
 .xm .xm-report .primary{flex-basis:100%}
 .xm .xm-report .rowx button:not(.primary){flex:auto}
 .xm .xm-install{padding:18px}
}
@container(max-width:405px){
 .xm .topbar .titlex{font-size:16px;letter-spacing:-.3px}
 .xm .mark{width:28px;height:28px;padding:5px}
 .xm .topbar .exitip{min-width:42px}
 .xm .topbar button{min-width:42px;padding-inline:5px}
 .xm .theme-btn{min-width:42px;width:42px}
}
@container(max-width:375px){
 .xm .topbar .titlex{display:none}
}
@container(min-width:315px) and (max-width:375px){
 .xm .topbar .modelx{display:inline;border:0;background:transparent;padding:0;font-size:12px}
}
@container(max-width:340px){
 .xm .mark{width:26px;height:26px}
 .xm .topbar button{min-width:40px;padding-inline:3px}
 .xm .exitip{min-width:40px}
 .xm .topbar .exitip{padding-inline:4px}
}
@container(max-width:315px){
 .xm .topbar .modelx{display:none}
}
@media(max-width:580px){
 .xm .xm-report{padding:14px}
}
/* Advanced pane: remote access, USB sharing, local devices and sleep hours */
.xm .advanced-nav{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;padding:4px;margin:0 0 16px;width:min(100%,680px);background:var(--surface-2);border:1px solid var(--line);border-radius:12px}
.xm .advanced-nav button{min-width:0;min-height:44px;border:0;background:transparent;color:var(--sub);padding:0 8px;border-radius:9px;font-size:13px;font-weight:600;box-shadow:none;white-space:nowrap}
.xm .advanced-nav button.on{background:var(--brand-grad);color:var(--on-brand);box-shadow:var(--brand-shadow)}
.xm .xm-devices>.spread,.xm .xm-hours>.spread{margin-bottom:4px}
.xm .xm-devices>.spread strong,.xm .xm-hours>.spread strong{font:700 16px/1.6 var(--font-ui);color:var(--ink)}
.xm .xm-devices .xd-stats{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
.xm .xm-devices .xd-stats span{flex:1 1 150px;min-width:0;text-align:center;padding:9px 11px;border-radius:11px;border:1px solid var(--line);background:var(--surface-2);color:var(--sub);font-size:12px;line-height:1.5}
.xm .xm-devices .xd-stats span:first-child{background:var(--positive);border-color:var(--positive-border);color:var(--ok);font-weight:600}
.xm .xm-devices>.muted{margin-top:6px}
.xm .xm-devices .xd-feedback:empty{display:none}
.xm .xm-devices .xd-feedback:not(:empty){margin:12px 0;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--tint);color:var(--pond);font-size:13px;line-height:1.75}
.xm .xm-devices .xd-feedback.xd-bad{background:var(--negative);border-color:var(--negative-border);color:var(--danger)}
.xm .xm-devices .xd-filter{display:block;width:100%;margin:0 0 12px}
.xm .xm-devices .xd-line{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr) minmax(0,.9fr) auto;gap:12px;align-items:center;margin-top:10px;padding:13px 14px;border:1px solid var(--line);border-radius:var(--radius-xl);background:var(--surface-2);transition:border-color .15s,background-color .15s}
.xm .xm-devices .xd-line:hover{border-color:var(--edge-strong)}
.xm .xm-devices .xd-line>div{min-width:0}
.xm .xm-devices .xd-line strong{display:block;font-size:14px;line-height:1.5;color:var(--ink)}
.xm .xm-devices .xd-line .muted{font-size:12px;line-height:1.65}
.xm .xm-devices .xd-line code{display:block;direction:ltr;text-align:right;font:500 12px/1.8 var(--font-mono);background:none;color:var(--sub);padding:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.xm .xm-devices .xd-line .xd-kind{font-size:12px;color:var(--sub);line-height:1.65}
.xm .xm-devices .xd-line .xd-kind .num{display:inline-flex;margin-top:4px;padding:2px 8px;border:1px solid var(--line);border-radius:999px;background:var(--surface);font-size:11px;line-height:1.5;color:var(--sub)}
.xm .xm-devices .xd-line .rowx{gap:6px;justify-content:flex-end;flex-wrap:wrap}
.xm .xm-devices .xd-line button{font-size:12px;padding-inline:10px}
.xm .xm-devices .xd-line .xd-pause,.xm .xm-devices .xd-line .xd-bad{color:var(--danger)}
.xm .xm-devices .xd-line .xd-allow{color:var(--ok);background:var(--positive);border-color:var(--positive-border)}
.xm .xm-devices>div:last-child{margin-top:14px;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--surface-2);font-size:12px;line-height:1.85}
.xm .xm-hours>[role=status]:not(:empty){margin:10px 0;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--tint);color:var(--pond);font-size:13px;line-height:1.75}
.xm .xm-hours>[role=status].xh-bad{background:var(--negative);border-color:var(--negative-border);color:var(--danger)}
.xm .xm-hours .xh-state{margin:12px 0;padding:14px 16px;border:1px solid var(--line);border-radius:var(--radius-xl);background:var(--surface-2)}
.xm .xm-hours .xh-state strong{font-size:14px;color:var(--ink)}
.xm .xm-hours .xh-state .rowx{margin-top:10px;gap:8px}
.xm .xm-hours .xh-state .xh-bad{margin-top:8px;font-size:12px;line-height:1.75}
.xm .xm-hours .xh-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:14px 0}
.xm .xm-hours .xh-box{min-width:0;padding:15px 16px;border:1px solid var(--line);border-radius:var(--radius-xl);background:var(--surface-2)}
.xm .xm-hours .xh-box>strong{display:block;font:700 14px/1.6 var(--font-ui);color:var(--ink);margin-bottom:8px}
.xm .xm-hours .xh-box .muted{font-size:12px;line-height:1.85}
.xm .xm-hours .xh-modes{display:grid;gap:8px;margin:10px 0}
.xm .xm-hours .xh-modes button{display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-start;gap:3px;width:100%;min-height:44px;height:auto;padding:11px 12px;text-align:right;white-space:normal;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink);box-shadow:none}
.xm .xm-hours .xh-modes button strong{font-size:13px;font-weight:700;line-height:1.6;color:var(--ink)}
.xm .xm-hours .xh-modes button .muted{font-size:12px;line-height:1.65;color:var(--sub);white-space:normal}
.xm .xm-hours .xh-modes button[aria-pressed=true]{background:var(--tint);border-color:var(--brand);box-shadow:0 0 0 2px var(--focus-ring)}
.xm .xm-hours .xh-modes button[aria-pressed=true] strong{color:var(--pond)}
.xm .xm-hours .xh-times{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:10px 0}
.xm .xm-hours .xh-times label{display:block;margin:0;font-size:12px;font-weight:600;color:var(--sub)}
.xm .xm-hours .xh-times input{display:block;width:100%;margin-top:6px;min-width:0;padding-inline:8px;direction:ltr;text-align:center;font:600 16px/1.4 var(--font-mono)}
.xm .xm-hours .xh-box .spread{gap:8px;align-items:center}
.xm .xm-hours .xh-box .spread>strong{margin-bottom:0}
.xm .xm-hours .xh-box .spread button{font-size:12px;padding-inline:10px}
.xm .xm-hours .xh-days{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
.xm .xm-hours .xh-days button{flex:1 0 auto;min-height:44px;padding:0 11px;font-size:12px;border:1px solid var(--line);background:var(--surface);color:var(--ink);box-shadow:none}
.xm .xm-hours .xh-days button[aria-pressed=true]{background:var(--tint);border-color:var(--brand);color:var(--pond);font-weight:700;box-shadow:none}
.xm .xm-hours .xh-end{display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin:14px 0 2px}
.xm .xm-hours .xh-end .primary{flex:1 1 190px}
.xm .xm-hours .xh-end button.xh-disable{color:var(--danger);border-color:var(--negative-border);background:var(--negative)}
.xm .xm-hours .xh-end button.xh-disable:hover{background:var(--negative);border-color:var(--danger)}
.xm .xm-hours .xh-notice{margin-top:12px;padding:10px 12px;border:1px solid var(--warn-border);border-radius:10px;background:var(--warn);color:var(--caution);font-size:12px;line-height:1.85}
.xm .xm-remote .xr-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin:14px 0}
.xm .xm-remote .xr-box{padding:16px;border:1px solid var(--line);border-radius:14px;background:var(--surface-2);min-width:0}
.xm .xm-remote h3{font:700 16px/1.6 var(--font-ui);color:var(--ink);margin:0 0 6px}
.xm .xm-remote p{font-size:13px;line-height:1.85;color:var(--sub);margin:8px 0}
.xm .xm-remote .xr-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 12px;margin:10px 0}
.xm .xm-remote label{display:block;margin:0;color:var(--sub);font-size:12px;font-weight:600}
.xm .xm-remote input:not([type=checkbox]){display:block;width:100%;margin-top:5px}
.xm .xm-remote label.xr-check{display:flex;align-items:flex-start;gap:8px;cursor:pointer;margin:8px 0;font-size:13px;font-weight:500;color:var(--ink);min-height:44px;line-height:1.7}
.xm .xm-remote label.xr-check input{flex:none;margin-top:3px}
.xm .xm-remote .xr-note{padding:11px 13px;margin:10px 0;background:var(--tint);color:var(--pond);border:1px solid var(--line);border-radius:12px;font-size:12px;line-height:1.85}
.xm .xm-remote .xr-note strong{display:block;margin-bottom:2px;color:var(--ink)}
.xm .xm-remote .xr-alert{color:var(--danger);background:var(--negative);border-color:var(--negative-border)}
.xm .xm-remote .xr-state{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700;background:var(--surface-2);color:var(--sub);border:1px solid var(--line);white-space:nowrap}
.xm .xm-remote .xr-state.xr-on{background:var(--positive);color:var(--ok);border-color:var(--positive-border)}
.xm .xm-remote .xr-state.xr-alert{background:var(--warn);color:var(--caution);border-color:var(--warn-border)}
.xm .xm-remote code{color:var(--ink);background:var(--surface-2);border:1px solid var(--line);border-radius:7px;padding:3px 7px;user-select:all;direction:ltr;display:inline-block;font:600 12px/1.7 var(--font-mono);overflow-wrap:anywhere;max-width:100%}
.xm .xm-remote .xr-log{padding:9px 0;border-top:1px solid var(--line);font-size:12px;gap:6px}
.xm .xm-remote .xr-log b{color:var(--danger);font-size:12px}
.xm .xm-remote .xr-log b.ok{color:var(--ok)}
.xm .xm-remote .xr-toolbar{margin-top:16px;border-top:1px solid var(--line);padding-top:14px;gap:8px}
.xm .xm-remote .xr-toolbar h3{margin:0}
.xm .xm-remote .xr-toolbar .muted{font-size:12px}
.xm .xm-remote button.xr-remove{color:var(--danger);border-color:var(--negative-border);background:var(--negative)}
.xm .xm-remote button.xr-stop{color:var(--danger);border-color:var(--negative-border);background:var(--surface)}
.xm .xm-remote .spread.xr-box{align-items:center;gap:10px;padding:12px 14px}
.xm .xm-remote .xr-toolbar .spread{gap:8px}
.xm .xu-grid{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:16px;margin-top:4px}
.xm .xu-panel{padding:16px;border:1px solid var(--line);border-radius:14px;background:var(--surface-2);min-width:0}
.xm .xu-panel h3{font:700 16px/1.6 var(--font-ui);color:var(--ink);margin:0}
.xm .xu-panel p,.xm .xu-panel ol{font-size:13px;line-height:1.9;color:var(--sub);margin:10px 0}
.xm .xu-panel ol{padding:0 18px 0 0}
.xm .xu-panel li{margin-bottom:6px}
.xm .xu-panel a{color:var(--pond);text-decoration:underline;text-underline-offset:3px}
.xm .xu-state{display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;font-weight:700;font-size:12px;background:var(--surface);border:1px solid var(--line);color:var(--sub);white-space:nowrap}
.xm .xu-state.live{background:var(--positive);border-color:var(--positive-border);color:var(--ok)}
.xm .xu-state.wait{background:var(--warn);border-color:var(--warn-border);color:var(--caution)}
.xm .xu-stats{display:grid;grid-template-columns:1fr 1fr;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:12px 0;margin:12px 0}
.xm .xu-stats>div{padding:0 14px;min-width:0}
.xm .xu-stats>div+div{border-inline-start:1px solid var(--line)}
.xm .xu-stats b{display:block;font:700 20px/1.5 var(--font-latin);color:var(--ink);margin-top:2px}
.xm .xu-stats .muted{display:block;font-size:12px}
.xm .xu-guide{background:var(--surface)}
.xm .xu-tip{border:1px solid var(--line);padding:10px 12px;background:var(--surface-2);color:var(--ink);border-radius:var(--radius-md);margin-top:14px;font-size:12px;line-height:1.85}
.xm .xu-guide .rowx{margin-top:10px;gap:6px}
.xm .xu-guide .rowx button{flex:1;min-height:44px;font-family:var(--font-latin)}
.xm .xu-guide .muted{padding-top:10px;border-top:1px solid var(--line);margin-top:12px}
.xm .xu-timer{background:var(--warn);border:1px solid var(--warn-border);color:var(--caution);border-radius:10px;padding:9px 12px;margin:10px 0;font-size:12px;font-weight:600}
.xm .xm-usb .notice{margin-top:10px}
.xm .xu-actions{gap:8px;margin-top:14px}
.xm .xu-actions .xu-stop{color:var(--danger);border-color:var(--negative-border);background:var(--negative)}
.xm .core-list button.core-remove{width:100%;margin-top:8px;color:var(--danger);border-color:var(--negative-border);background:var(--negative);font-weight:600;font-size:12px}
@container(max-width:840px){.xm .xm-remote .xr-grid{grid-template-columns:1fr;gap:12px}}
@container(max-width:800px){.xm .xu-grid{grid-template-columns:1fr}}
@container(max-width:850px){.xm .xm-devices .xd-line{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.xm .xm-devices .xd-line .rowx{justify-content:flex-end}}
@container(max-width:820px){.xm .xm-hours .xh-grid{grid-template-columns:1fr;gap:10px}}
@container(max-width:620px){.xm .advanced-nav{grid-template-columns:repeat(2,minmax(0,1fr));width:100%}}
@container(max-width:560px){
 .xm .xm-devices .xd-line{grid-template-columns:minmax(0,1fr) auto;gap:8px 10px}
 .xm .xm-devices .xd-line .xd-kind,.xm .xm-devices .xd-line .rowx{grid-column:1/-1}
 .xm .xm-devices .xd-line .rowx{justify-content:stretch}
 .xm .xm-devices .xd-line button{flex:1 1 auto}
 .xm .xm-devices .xd-line code{white-space:normal;overflow-wrap:anywhere}
}
@container(max-width:480px){
 .xm .xm-remote .xr-fields{grid-template-columns:1fr}.xm .xm-remote .xr-box{padding:12px}.xm .advanced-nav{width:100%}.xm .advanced-nav button{padding:0 6px;font-size:12px;white-space:normal;line-height:1.35}
 .xm .xm-hours .xh-box{padding:12px;border-radius:12px}
 .xm .xm-hours .xh-end button{width:100%}
 .xm .xm-hours .xh-times{grid-template-columns:1fr}
}
@container(max-width:420px){
 .xm .xm-devices .xd-line{grid-template-columns:minmax(0,1fr);gap:7px}
 .xm .xm-devices .xd-line .xd-kind,.xm .xm-devices .xd-line .rowx{grid-column:auto}
 .xm .xm-devices .xd-line code{text-align:right;white-space:normal}
 .xm .xm-devices .xd-line .rowx{justify-content:flex-start}
 .xm .xm-devices .xd-stats{display:grid;grid-template-columns:1fr}
}
@container(max-width:440px){.xm .xu-panel{padding:12px}.xm .xu-actions button{flex:1 1 auto}.xm .xu-stats>div{padding:0 10px}.xm .xu-stats b{font-size:17px}}

/* Motion, loading and shared icon sizing */
@keyframes xmfade{from{opacity:0}to{opacity:1}}
@keyframes xmshine{to{background-position:-200% 0}}
.xm .hero,.xm .stats{animation:xmfade .32s var(--ease-out) both}
.xm .stats{animation-delay:.04s}
.xm .pane:not([hidden]){animation:xmfade .16s var(--ease-out)}
.xm button>.icon{width:16px;height:16px}
.xm .xloading{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;min-height:170px;padding:30px 16px;color:var(--sub);font-size:13px;text-align:center}
.xm .xspinner{width:28px;height:28px;border-radius:50%;border:3px solid var(--soft);border-top-color:var(--brand);animation:xmspin .8s linear infinite;flex:none}
.xm .xloading-text{font-weight:500}
.xm .xskeleton{display:grid;gap:8px;width:min(100%,520px);margin-top:4px}
.xm .xskeleton span{display:block;height:10px;border-radius:var(--radius-pill);background:linear-gradient(90deg,var(--soft) 25%,var(--surface-2) 50%,var(--soft) 75%);background-size:200% 100%;animation:xmshine 1.2s linear infinite}
.xm .xskeleton span:nth-child(2){width:82%}
.xm .xskeleton span:nth-child(3){width:64%}
.xm .xerror{display:flex;flex-direction:column;gap:8px;padding:20px 14px;text-align:center;color:var(--danger);font-size:13px}
@media(prefers-reduced-motion:reduce){
 .xm .hero,.xm .stats,.xm .pane:not([hidden]){animation:none!important}
 .xm .xskeleton span{animation:none!important}
}`;
 function svg(to,cls,box,body){
  const node=document.createElementNS('http://www.w3.org/2000/svg','svg');
  node.setAttribute('viewBox',box);node.setAttribute('class',cls);node.setAttribute('aria-hidden','true');
  node.innerHTML=body;to.appendChild(node);return node;
 }
 const paths=['M2 8h20M2 16h20M8 5v6M16 13v6','M7 21l5-13 5 13M9 17h6M6 4a8 8 0 000 10M18 4a8 8 0 010 10M12 7v2','M2 18a10 10 0 1120 0M12 16l6-7M6 12h1M12 8v1','M20 11a8 8 0 10-2 7M20 4v7h-7','M3 19v-2M9 19v-7M15 19V8M21 19V4','M12 3v17M5 13l7 7 7-7','M12 21V4M5 11l7-7 7 7'];
 function icon(to,i){let n=svg(to,'icon','0 0 24 24','<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="'+paths[i]+'"/>');to.prepend(n);}
 function ask(title,message,action,{detail,destructive=false,info=false}={}){
  if(!root.isConnected||root.querySelector('dialog[open]'))return Promise.resolve(false);
  const dialog=add(root,'dialog',info?'xm-confirm info':'xm-confirm');
  dialog.setAttribute('aria-labelledby','xm-confirm-title');
  dialog.setAttribute('aria-describedby','xm-confirm-body');
  add(dialog,'strong','',title).id='xm-confirm-title';
  const body=add(dialog,'div','xm-question',message);
  body.id='xm-confirm-body';
  if(detail)add(body,'div','xm-detail',detail).dir='auto';
  const row=add(dialog,'div','rowx');
  button(row,action,()=>dialog.close('accept'),destructive?'primary destructive':'primary');
  button(row,info?'بستن':'انصراف',()=>dialog.close()).autofocus=true;
  return new Promise(resolve=>{
   dialog.onclose=()=>{
    dialog.remove();
    resolve(root.isConnected&&dialog.returnValue==='accept');
   };
   dialog.showModal();
  });
 }
 const head=add(root,'div','spread topbar'),brand=add(head,'div','rowx brand');
 brand.setAttribute('aria-label','X28 5G Manager');
 svg(brand,'mark','0 0 32 32','<path fill="currentColor" d="M0 27L7 15h6L6 27zm9 0L20 8h6L15 27zm9 0 8-13h6l-8 13z"/><circle cx="11" cy="8" r="4" fill="#119582"/>');
 add(brand,'div','titlex','5G Manager');add(brand,'span','modelx','X28');
 const exits=add(head,'div','rowx exits');
 function pill(label,cls){
  const b=button(exits,'',async()=>{
   if(!value.getClientRects().length){
    const ips=[sim,tunnelIP].filter(p=>!p.b.hidden).map(p=>
     '\u2068'+p.source.textContent+'\u2069   \u2066'+p.value.textContent+'\u2069'+(p.provider?'  ·  \u2067'+p.provider+'\u2069':''));
    if(tunnelIP.b.classList.contains('same'))ips.push('هر دو مسیر یک IP دارند. قوانین مسیر را بررسی کنید.');
    if(!await ask('آدرس‌های IP عمومی',fresh.textContent,'بررسی دوباره',{detail:ips.join('\n'),info:true}))return;
   }
   checkIP();
  },'exitip '+cls);
  const source=add(b,'span','source-label',label);
  if(cls==='simip')add(b,'span','compact-ip','IP');
  const value=add(b,'b','num','…');value.setAttribute('aria-live','polite');
  b.title='بررسی IP عمومی با Cloudflare و در صورت نیاز IPMYP ایران';
  return {b,value,source,provider:''};
 }
 const srcNames={sim:'سیم‌کارت',wire:'کابل',wifi:'وای‌فای',none:'بدون مسیر'};
 const sim=pill('سیم‌کارت','simip'),tunnelIP=pill('VPN','tunnelip');
 tunnelIP.b.hidden=true;
 let lastSource;
 const publicIP=diagnostics.declare({object:'x28.manager',method:'egress',reject:true,nobatch:true});
 let lookup=0;
 async function checkIP(){
  const seq=++lookup;
  sim.b.disabled=tunnelIP.b.disabled=true;
  sim.value.textContent=tunnelIP.value.textContent='…';
  let data={};
  try{data=await publicIP()||{};}catch(e){}
  if(seq!==lookup)return;
  if(data.source)sim.source.textContent=srcNames[data.source];
  sim.value.textContent=data.sim||'تلاش دوباره';
  tunnelIP.b.hidden=!data.enabled;
  tunnelIP.value.textContent=data.vpn||'نامشخص';
  const same=!!data.vpn&&data.vpn===data.sim;
  tunnelIP.b.classList.toggle('same',same);
  for(const [p,id] of [[sim,data.sim_provider],[tunnelIP,data.vpn_provider]]){
   p.provider=id==='cloudflare'?'Cloudflare':id==='ipmyp'?'IPMYP ایران':'';
   const provider=p.provider?' • منبع تشخیص '+p.provider:'';
   const warning=p===tunnelIP&&same?'هر دو مسیر یک IP دارند. قوانین مسیر را بررسی کنید. ':'';
   p.b.title=warning+'بررسی دوبارهٔ IP عمومی'+(provider||' با Cloudflare و در صورت نیاز IPMYP ایران');
   p.b.setAttribute('aria-label','آدرس IP '+p.source.textContent+' '+p.value.textContent+provider);
  }
  sim.b.disabled=tunnelIP.b.disabled=false;
 }
 checkIP();
 const themeKey='x28.manager.theme';
 let chartColors;
 const tools=add(head,'div','rowx tools'),fresh=add(tools,'span','muted');
 const reload=button(tools,'',()=>{reload.classList.add('spin');checkIP();Promise.resolve(refresh(true)).finally(()=>reload.classList.remove('spin'));},'refreshx');
 reload.title='تازه‌سازی';reload.setAttribute('aria-label','تازه‌سازی');
 icon(reload,3);add(reload,'span','refresh-label','تازه‌سازی');
 const reportButton=button(tools,'',report,'report-btn');
 reportButton.title='گزارش خطا';reportButton.setAttribute('aria-label','گزارش خطا');
 svg(reportButton,'icon','0 0 24 24','<path d="M12 3 2 21h20L12 3zm0 6v5m0 2v2" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>');
 add(reportButton,'span','report-label','گزارش خطا');
 if(L.remote)reportButton.hidden=true;
 const theme=button(tools,'',()=>{
  const value=root.dataset.theme==='dark'?'light':'dark';
  setTheme(value);
  try{localStorage.setItem(themeKey,value);}catch(e){}
  plot();
 },'theme-btn');
 theme.setAttribute('aria-label','حالت تیره');
 svg(theme,'icon moon','0 0 24 24','<path d="M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>');
 svg(theme,'icon sun','0 0 24 24','<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4L19 5"/></g>');
 function setTheme(value){
  const dark=value==='dark';
  root.dataset.theme=dark?'dark':'light';
  theme.setAttribute('aria-pressed',dark);
  theme.setAttribute('aria-label',dark?'حالت روشن':'حالت تیره');
  theme.title=dark?'انتخاب تم روشن':'انتخاب تم تیره';
  chartColors=null;
 }
 let savedTheme;
 try{savedTheme=localStorage.getItem(themeKey);}catch(e){}
 setTheme(savedTheme);
 const hero=add(root,'div','hero'),sky=add(hero,'div','sky'),trend=add(hero,'div','trend');
 const primary=add(sky,'div','identity'),connection=add(primary,'div','spread conn');
 const badge=add(connection,'span','tag off','در حال بررسی WAN…'),source=add(connection,'span','muted');
 badge.setAttribute('role','status');
 const tech=add(primary,'div','tech','—');tech.dir='ltr';
 const desc=add(primary,'div','spread meta','در حال خواندن اطلاعات رادیو…'),ca=add(primary,'div','muted ca-line');
 const chartHead=add(trend,'div','spread');add(chartHead,'b','','روند سیگنال (dBm)');
 const legends=add(chartHead,'div','rowx');add(legends,'span','num','● LTE').style.color='var(--lte)';add(legends,'span','num','● NR').style.color='var(--nr)';
 const canvas=add(trend,'canvas');canvas.setAttribute('role','img');canvas.setAttribute('aria-label','روند تغییر RSRP برحسب dBm');
 const stats=add(root,'div','stats');
 function tile(title,i){const n=add(stats,'div','tile');icon(add(n,'div','muted',title),i);return [add(n,'b','num','—'),add(n,'small','num','')];}
 const lte=tile('سیگنال LTE',4),nr=tile('سیگنال 5G',1),down=tile('دانلود لحظه‌ای',5),up=tile('آپلود لحظه‌ای',6);
 const trialBox=add(root,'div','notice');trialBox.hidden=true;
 const timer=add(trialBox,'div'),trialActions=add(trialBox,'div','rowx');
 const keep=button(trialActions,'اتصال را بررسی کردم، نگه دار',()=>act('keep',s.trial.id),'primary');
 const undo=button(trialActions,'بازگشت فوری',()=>act('undo',s.trial.id));
 msg=add(root,'div','notice');msg.hidden=true;msg.setAttribute('role','status');
 const tell=(text,kind='')=>{msg.className='notice '+kind;msg.textContent=text||'';msg.hidden=!text;if(text&&kind==='warn')msg.scrollIntoView({block:'nearest'});};
 function showLoading(host,text){
  host.replaceChildren();
  const box=add(host,'div','xloading');box.setAttribute('role','status');box.setAttribute('aria-live','polite');
  const spin=add(box,'span','xspinner');spin.setAttribute('aria-hidden','true');
  add(box,'span','xloading-text',text);
  const skeleton=add(box,'div','xskeleton');skeleton.setAttribute('aria-hidden','true');
  for(let i=0;i<3;i++)add(skeleton,'span');
  return box;
 }
 function loadFailed(host,text,retry){
  host.replaceChildren();
  const box=add(host,'div','xerror');box.setAttribute('role','alert');
  add(box,'span','',text);
  if(retry)button(box,'تلاش دوباره',retry);
  return box;
 }
 paths.push('M3 5h18v12H9l-6 4zM4 6l8 6 8-6');
 let mail=null,opening=false;
 async function openMail(){
  if(mail||opening)return;
  opening=true;showLoading(inbox,'در حال آماده‌سازی پیام‌ها…');
  try{
   const module=await L.require('x28-manager.messages');
   inbox.replaceChildren();
   if(!inbox.hidden)mail=module.mount(inbox,{add,button,ask,canWrite:()=>writable&&ready&&!waiting&&!s.trial&&s.tune!=='running'});
  }catch(e){diagnostics.exception(e,'messages');loadFailed(inbox,'بارگیری پیام‌ها انجام نشد. صفحه را تازه کنید.');}
  finally{opening=false;}
 }
 paths.push('M12 2l9 4v5q0 7-9 11-9-4-9-11V6zM8 12l3 3 5-6');
 let vpn=null,openingVPN=false;
 const installer=packages.mount(root,{add,button,writable,
  canInstall:()=>ready&&!waiting&&!s.trial&&!s.switching&&!s.scanning&&s.tune!=='running'&&!vpn?.busy()&&!mail?.busy()&&!speed?.busy()&&!uplink?.busy()});
 async function openVPN(){
  if(vpn){vpn.refresh();return;}
  if(openingVPN)return;
  openingVPN=true;showLoading(tunnel,'در حال دریافت وضعیت VPN…');
  try{
   const module=await L.require('x28-manager.vpn');
   tunnel.replaceChildren();
   if(!tunnel.hidden)vpn=module.mount(tunnel,{add,button,ask,checkIP,installer,canWrite:()=>writable&&ready&&!waiting&&!s.trial&&s.tune!=='running'});
  }catch(e){diagnostics.exception(e,'vpn');loadFailed(tunnel,'بارگیری VPN انجام نشد. صفحه را تازه کنید.');}
  finally{openingVPN=false;}
 }
 const chipIcon=paths.push('M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3')-1;
 let monitor=null,loadingMonitor=false;
 async function openMonitor(){
  if(loadingMonitor)return;
  if(!monitor){
   loadingMonitor=true;showLoading(resources,'در حال دریافت اطلاعات منابع مودم…');
   try{
    const module=await L.require('x28-manager.resources');
    resources.replaceChildren();
    monitor=module.mount(resources,{add});
   }catch(e){diagnostics.exception(e,'resources');loadFailed(resources,'بارگیری بخش منابع انجام نشد. صفحه را تازه کنید.');return;}
   finally{loadingMonitor=false;}
  }
  if(!resources.hidden){monitor.reset();refresh(false);}
 }
 paths.push('M2 12h20M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M12 2q-9 10 0 20q9-10 0-20');
 let uplink=null,openingUp=false;
 async function openUp(){
  if(openingUp)return;
  openingUp=true;
  try{
   if(!uplink){
    showLoading(upstream,'در حال دریافت وضعیت منبع اینترنت…');
    const m=await L.require('x28-manager.uplink');
    upstream.replaceChildren();
    uplink=m.mount(upstream,{add,button,ask,show,cell:()=>({plmn:s.config?.plmn,mode:s.policy?.nr||(s.policy?.original?'prefer':s.config?.netmode)}),radio:()=>radio,
     canWrite:()=>writable&&ready&&!waiting&&!s.trial&&s.tune!=='running',
     changed:()=>{refresh(false);checkIP();},
     applyRadio:async(plmn,mode)=>{
      if(!ready||waiting||s.trial||s.switching||s.scanning||!s.config)return;
      if(!radio.experimental&&['sa','nsa','both','prefer'].includes(mode))return tell(errors.experimental,'warn');
      const old=draft,original=base;loadConfig();draft.plmn=plmn;draft.mode=mode;
      if(mode==='sa'||mode==='5g')draft.celllock='';
      drawForm();
      if(!await start()){draft=old;base=original;drawForm();}
     }});
   }
   if(!upstream.hidden)await uplink.refresh();
  }catch(e){diagnostics.exception(e,'uplink');loadFailed(upstream,'بارگیری منبع اینترنت انجام نشد. صفحه را تازه کنید.');uplink=null;}
  finally{openingUp=false;}
 }
 paths.push('M4 6h3m4 0h9M4 12h9m4 0h3M4 18h3m4 0h9M7 4h4v4H7zM13 10h4v4h-4zM7 16h4v4H7z');
 const sections=[
  {name:'remote',label:'دسترسی راه دور'},
  {name:'usb',label:'اشتراک اینترنت USB'},
  {name:'devices',label:'دستگاه‌ها'},
  {name:'hours',label:'تنظیمات'}
 ];
 let current=sections[0];
 async function openAdvanced(section){
  if(L.remote||advancedPane.hidden)return;
  current=section;
  for(const item of sections){
   const selected=item===current;
   item.btn.classList.toggle('on',selected);
   item.btn.setAttribute('aria-pressed',selected);
   item.panel.hidden=!selected;
   if(!selected)item.view?.leave();
  }
  if(section.loading)return;
  section.loading=true;
  try{
   if(!section.view){
    showLoading(section.panel,'در حال خواندن وضعیت…');
    const m=await L.require('x28-manager.'+section.name);
    section.panel.replaceChildren();
    section.view=m.mount(section.panel,{add,button,ask,installer,writable});
   }
   if(!advancedPane.hidden&&current===section)await section.view.refresh();
  }catch(e){
   section.view?.leave();section.view=null;
   loadFailed(section.panel,'بارگیری این بخش انجام نشد. دوباره تلاش کنید.',()=>openAdvanced(section));
  }finally{section.loading=false;}
 }
 const tabs=add(root,'nav','tabsx'),panes=[],tabBtns=[];
 tabs.setAttribute('aria-label','بخش‌های مدیریت مودم');
 tabs.onkeydown=e=>{
  const visible=tabBtns.filter(b=>!b.hidden),i=visible.indexOf(e.target);if(i<0)return;
  const n=visible.length,j=({ArrowLeft:(i+1)%n,ArrowRight:(i+n-1)%n,Home:0,End:n-1})[e.key];
  if(j!=null){e.preventDefault();visible[j].focus();}
 };
 function tab(title){let i=panes.length,p=add(root,'div','pane');panes.push(p);tabBtns.push(button(tabs,title,()=>show(i)));p.id='xm-pane-'+i;p.setAttribute('role','region');p.setAttribute('aria-label',title);
 tabBtns[i].setAttribute('aria-controls',p.id);icon(tabBtns[i],i>=3?chipIcon+i-5:i);return p;}
 function show(i){
  if(tabBtns[i]?.hidden)return;
  if(mail&&mail.busy()&&panes[i]!==inbox||vpn&&vpn.busy()&&panes[i]!==tunnel)return;
  const fromPane=!!(document.activeElement&&typeof document.activeElement.closest==='function'&&document.activeElement.closest('.pane'));
  panes.forEach((p,j)=>{p.hidden=i!==j;tabBtns[j].classList.toggle('on',i===j);tabBtns[j].setAttribute('aria-pressed',i===j);});if(panes[i]===tuning)openSpeed();else if(speed)speed.stop();if(i===1)drawCells();
  if(mail)mail.visible(panes[i]===inbox);
  if(panes[i]===inbox)openMail();
  if(panes[i]===tunnel)openVPN();else if(vpn)vpn.clear();
  if(panes[i]===resources)openMonitor();
  if(panes[i]===upstream)openUp();else if(uplink)uplink.leave();
  if(panes[i]===advancedPane)openAdvanced(current);else current.view?.leave();
  if(fromPane)tabBtns[i].focus({preventScroll:true});
  foot.hidden=i>=2||!!s.trial||s.tune==='running';
 }
 const editor=tab('شبکه و باندها'),cells=tab('سلول‌های اطراف'),tuning=tab('بهینه‌سازی'),inbox=tab('پیام‌ها'),tunnel=tab('VPN'),resources=tab('منابع'),upstream=tab('منبع اینترنت');
 const advancedPane=tab('پیشرفته');
 if(!L.remote){
  const nav=add(advancedPane,'nav','advanced-nav');
  nav.setAttribute('aria-label','تنظیمات پیشرفته');
  for(const section of sections){
   section.btn=button(nav,section.label,()=>openAdvanced(section));
   section.panel=add(advancedPane,'section');
   section.panel.id='xm-advanced-'+section.name;
   section.panel.setAttribute('aria-label',section.label);
   section.btn.setAttribute('aria-controls',section.panel.id);
  }
 }
 if(L.remote){
  tabs.classList.add('restricted');
  for(const [i,pane] of panes.entries())tabBtns[i].hidden=![editor,cells,resources].includes(pane);
 }
 editor.classList.add('editor');
 const settings=add(editor,'div','spectrum'),rail=add(editor,'aside','rail'),recipe=add(rail,'div');
 const heading=(p,t)=>add(p,'div','labelx',t);
 const line=p=>add(p,'div','line');
 const modeHead=add(settings,'div','spread');heading(modeHead,'حالت شبکه');const applied=add(modeHead,'span','muted');
 const modes=add(settings,'div','modes'),modeBtns={};
 for(const k of Object.keys(labels)){
  modeBtns[k]=button(modes,labels[k],()=>{
   if(!draft)return;draft.mode=k;if(k==='sa'||k==='5g') draft.celllock='';drawForm();
  });
  if(['sa','nsa','prefer','both'].includes(k))modeBtns[k].classList.add('lab');
 }
 const help=add(settings,'div','muted');
 const labNote=add(settings,'div','labnote','گزینه‌های دارای نقطهٔ نارنجی آزمایشی‌اند.');
 labNote.prepend(el('i','dotx'));
 const mhz={1:2100,3:1800,5:850,7:2600,8:900,20:800,28:700,32:1500,38:2600,40:2300,41:2500,42:3500,43:3700,77:3700,78:3500};
 const groups={};
 for(const prefix of ['lte','nr']){
  line(settings);
  const row=add(settings,'div','spread freq'),label=add(row,'div','freqTitle');heading(label,prefix==='lte'?'باندهای 4G':'باندهای 5G');add(label,'small','num',prefix.toUpperCase()+' / MHz');
  const controls=add(row,'div','rowx'),k=prefix+'band_',btns={};
  if(prefix==='lte')for(const duplex of ['FDD','TDD']){
   button(controls,duplex+' فقط',()=>{if(!draft)return;draft.mode='4g';draft.celllock='';draft[k+'mode']='allow';draft[k+'list']=bands.lte.filter(b=>duplex==='FDD'?b<32:b>32).map(String);drawForm();});
  }
  const sel=add(controls,'select');sel.setAttribute('aria-label','نحوهٔ انتخاب باندهای '+prefix.toUpperCase());
  ['بدون محدودیت','فقط باندهای انتخابی','به‌جز باندهای انتخابی'].forEach((v,i)=>add(sel,'option','',v).value=['none','allow','deny'][i]);
  sel.onchange=()=>{if(!draft)return;draft[k+'mode']=sel.value;if(sel.value==='none')draft[k+'list']=[];drawForm();};
  const wrap=add(settings,'div','chips');
  for(const v of bands[prefix].map(String).sort((a,b)=>mhz[a]-mhz[b])){
   btns[v]=button(wrap,(prefix==='lte'?'B':'n')+v,()=>{
    if(!draft)return;const a=draft[k+'list'],i=a.indexOf(v);
    if(i<0)a.push(v);else a.splice(i,1);
    if(!a.length)draft[k+'mode']='none';else if(draft[k+'mode']==='none')draft[k+'mode']='allow';
    drawForm();
   });
   const title=btns[v].textContent;
   btns[v].dataset.mhz=mhz[v];btns[v].title=title+' · '+mhz[v]+' MHz · '+(v==32?'SDL':v<32?'FDD':'TDD');
   btns[v].setAttribute('aria-label',title);btns[v].setAttribute('aria-description',mhz[v]+' مگاهرتز');
  }
  groups[prefix]={sel,btns,wrap};
 }
 add(settings,'div','muted','تجمیع باندها به دکل و مودم بستگی دارد. در حالت NSA یک باند LTE هم لازم است.');
 heading(recipe,'ترکیب انتخابی');
 const picks=['حالت شبکه','باندهای LTE','باندهای NR'].map(label=>{
  const row=add(recipe,'div','recipe');add(row,'span','',label);return add(row,'strong','','—');
 });
 line(rail);
 const cellRow=add(rail,'div');heading(cellRow,'قفل سلول LTE');
 const lockRow=add(cellRow,'div','lockrow'),lock=add(lockRow,'input','num');lock.placeholder='EARFCN:PCI';lock.maxLength=9;lock.setAttribute('aria-label','EARFCN:PCI');
 const lockHint=add(cellRow,'div','muted','شمارهٔ کانال و شناسهٔ سلول را مانند 1500:216 وارد کنید یا از فهرست سلول‌ها انتخاب کنید.');
 lockHint.id='xm-lock-hint';lock.setAttribute('aria-describedby',lockHint.id);lock.dir='ltr';
 const lockText=lockHint.textContent;
 function checkCell(){
  const v=lock.value.trim(),m=/^(0|[1-9]\d{0,4}):(0|[1-9]\d{0,2})$/.exec(v);
  const valid=!v||!!(m&&+m[1]<=46589&&+m[2]<=503);
  if(lock.getAttribute('aria-invalid')===String(!valid))return valid;
  lock.setAttribute('aria-invalid',!valid);
  lockHint.textContent=valid?lockText:'کانال باید بین ۰ و ۴۶۵۸۹ و PCI بین ۰ و ۵۰۳ باشد. نمونه 1500:216';
  lockHint.style.color=valid?'':'var(--danger)';return valid;
 }
 lock.oninput=()=>{if(!draft)return;lock.value=lock.value.replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)&15));draft.celllock=lock.value.trim();if(lock.getAttribute('aria-invalid')==='true')checkCell();};
 lock.onblur=checkCell;
 button(lockRow,'رفع قفل',()=>{if(!draft)return;draft.celllock='';drawForm();});
 
 const foot=add(root,'div','spread footx');
 const summary=add(foot,'span','muted');const actions=add(foot,'div','rowx actionsx');
 button(actions,'لغو ویرایش',()=>{if(s.config){loadConfig();tell('');}});
 const apply=button(actions,'آزمایش و اعمال',()=>start(),'primary');
 function normalize(c){
  const d={mode:c.mode||c.netmode||'auto',plmn:c.plmn||'',celllock:c.celllock||''};
  for(const p of ['lteband_','nrband_']){
   d[p+'mode']=c[p+'mode']||'none';d[p+'list']=d[p+'mode']==='none'?[]:list(c[p+'list']);
  }
  return d;
 }
 function loadConfig(){
  base=s.config;draft=normalize(base);
  if(s.policy.nr||s.policy.original)draft.mode=s.policy.nr||'prefer';
  if(draft.mode==='sa'||draft.mode==='5g')draft.celllock='';
  drawForm();
 }
 function drawForm(){
  if(!draft)return;
  for(const k in modeBtns){
   const b=modeBtns[k];b.classList.toggle('on',draft.mode===k);b.setAttribute('aria-pressed',draft.mode===k);
   b.disabled=!radio.experimental&&['sa','nsa','prefer','both'].includes(k);
  }
  help.textContent=detail[draft.mode];lock.value=draft.celllock;checkCell();lock.disabled=['sa','5g'].includes(draft.mode);
  for(const p in groups){
   const g=groups[p],k=p+'band_';g.sel.value=draft[k+'mode'];g.wrap.classList.toggle('deny',g.sel.value==='deny');
   const names=draft[k+'list'].map(b=>(p==='lte'?'B':'n')+b);
   picks[p==='lte'?1:2].textContent=names.length?(g.sel.value==='deny'?'به‌جز ':'')+names.join(' + '):'آزاد';
   for(const v in g.btns){let a=draft[k+'list'].includes(v);g.btns[v].classList.toggle('on',a);g.btns[v].setAttribute('aria-pressed',a);}
  }
  picks[0].textContent=labels[draft.mode];
  summary.textContent='پس از اعمال، ۱۵۰ ثانیه برای تأیید اتصال فرصت دارید.';
 }
 async function start(){
  if(!draft||!s.config)return;
  if(!checkCell()){show(0);lock.focus();return;}
  const experimental=!!(s.policy.nr||s.policy.original||['sa','nsa','both','prefer'].includes(draft.mode));
  const info=[labels[draft.mode],'اپراتور • '+(draft.plmn||'خودکار')];
  for(const p of ['lte','nr']){
   const how=draft[p+'band_mode'],bands=draft[p+'band_list'];
   if(how!=='none'&&!bands.length)return tell(errors.band,'warn');
   info.push(p.toUpperCase()+' • '+({none:'آزاد',allow:'مجاز',deny:'غیرمجاز'})[how]+' '+bands.join(', '));
  }
  info.push('قفل سلول • '+(draft.celllock||'خاموش'));
  const payload=JSON.stringify({...draft,base,experimental});
  const message='اتصال موقتاً قطع می‌شود. تا ۱۵۰ ثانیه فرصت دارید اینترنت را بررسی و تنظیمات را تأیید کنید. در غیر این صورت پنل برای بازگشت اقدام می‌کند.'+
   (experimental?'\nکنترل آزمایشی روی دستگاه واقعی تست نشده است. ماسک اولیه NR مستقیماً خوانده نمی‌شود. اگر سابقه‌ای در پنل نباشد، بازگشت هر دو حالت را مجاز می‌کند. فقط با دسترسی محلی ادامه دهید.':'');
  if(!await ask('آزمایش تنظیمات شبکه',message,'شروع آزمایش',{detail:info.join('\n')}))return;
  if(apply.disabled||s.switching||s.scanning)return tell(errors.busy,'warn');
  act('trial',payload);
  return true;
 }
 heading(cells,'سلول‌های قابل مشاهده');
 const columnNames=['وضعیت','باند','ARFCN','PCI','RSRP','RSRQ','انتخاب'];
 const cellInfo=add(cells,'div','muted cellinfo'),cellTable=add(cells,'div','scrollx');
 function table(to,heads){to.textContent='';let tab=add(to,'table'),r=add(tab,'tr');heads.forEach(h=>add(r,'th','',h).scope='col');return tab;}
 function drawCells(loading=reading){
  const rows=Array.isArray(radio.cells)?radio.cells:[];
  cellInfo.textContent='قفل فعلی • '+(radio.lock==='off'?'خاموش':radio.lock||'نامشخص')+'   •   باند NR تخمینی است. تنها سلول LTE قابل قفل است.';
  if(!rows.length){cellTable.textContent=loading?'در حال دریافت اطلاعات سلول‌ها…':'سلولی گزارش نشده است. سیگنال شبکه را بررسی کنید.';return;}
  const activeCell=cellTable.contains(document.activeElement)?document.activeElement.dataset.cell:null;
  let t=table(cellTable,columnNames);t.setAttribute('aria-label','سلول‌های قابل مشاهده');
  for(const c of rows){
   let r=add(t,'tr'),isNR=c.kind==='nrcell';
   [isNR?'همسایه NR':c.kind==='serving'?'متصل':'همسایه',isNR?c.band:'B'+c.band,...c.id.split(':'),val(c.p,' dBm'),val(c.q,' dB')].forEach((v,i)=>{const td=add(r,'td','',v);td.dir=i?'ltr':'rtl';td.dataset.label=columnNames[i];});
   const d=add(r,'td');if(!isNR){const choose=button(d,'انتخاب',()=>{if(!draft)return;draft.celllock=c.id;if(['sa','5g'].includes(draft.mode))draft.mode='auto';show(0);drawForm();lock.focus();tell('سلول '+c.id+' در پیش‌نویس انتخاب شد.');});choose.dataset.cell=c.id;choose.setAttribute('aria-description','سلول '+c.id);choose.disabled=!draft;
   if(activeCell===c.id)choose.focus({preventScroll:true});}else d.textContent='فقط نمایش';
  }

 }
 const profiles=add(editor,'details','xm-profiles');
 const profileTitle=add(profiles,'summary','labelx','پروفایل‌های این مرورگر');
 add(profiles,'div','muted','پروفایل شامل حالت رادیو، باندها و قفل سلول است. بارگذاری آن صرفاً پیش‌نویس را تغییر می‌دهد.');
 const storageKey='x28.manager.v1',profileRow=add(profiles,'div','rowx'),name=add(profileRow,'input');name.maxLength=36;name.placeholder='نام پروفایل';name.setAttribute('aria-label',name.placeholder);name.oninput=()=>name.removeAttribute('aria-invalid');
 const saved=add(profiles,'div');
 function readProfiles(){let v=JSON.parse(localStorage.getItem(storageKey)||'[]');return Array.isArray(v)?v:[];}
 function drawProfiles(){
  saved.textContent='';
  try{const entries=readProfiles();if(!entries.length)add(saved,'p','muted','هنوز پروفایلی در این مرورگر ذخیره نشده است.');
  for(const [i,item] of entries.entries()){
   line(saved);let r=add(saved,'div','spread');add(r,'span','',item.name+' • '+labels[item.d.mode]);
   let a=add(r,'div','rowx');button(a,'بارگذاری',()=>{if(!base)return tell("تا دریافت تنظیمات مودم صبر کنید.","warn");draft=normalize(item.d);profiles.open=false;profileTitle.focus();drawForm();tell('پروفایل بارگذاری شد.');});
   button(a,'حذف',()=>{try{let items=readProfiles();items.splice(i,1);localStorage.setItem(storageKey,JSON.stringify(items));drawProfiles();name.focus();}catch(e){tell('حذف پروفایل از مرورگر انجام نشد.','warn');}});
  }}catch(e){tell('ذخیره‌سازی مرورگر در دسترس نیست.','warn');}
 }
 const saveProfile=button(profileRow,'ذخیرهٔ پیش‌نویس',()=>{
  const n=name.value.trim();if(!draft)return tell('تا دریافت تنظیمات مودم صبر کنید.');if(!n){name.setAttribute('aria-invalid','true');name.focus();return tell('نام پروفایل را وارد کنید.','warn');}
  try{let a=readProfiles();if(a.some(p=>p.name===n)){name.setAttribute('aria-invalid','true');name.focus();return tell('این نام قبلاً استفاده شده است. نام دیگری وارد کنید.','warn');}
  a.push({name:n,d:draft});localStorage.setItem(storageKey,JSON.stringify(a));name.value='';drawProfiles();tell('پروفایل در مرورگر ذخیره شد.','good');}catch(e){tell('ذخیره‌سازی مرورگر در دسترس نیست.','warn');}
 },'primary');
 drawProfiles();
 const speedHost=add(tuning,'div');
 let speed,openingSpeed=false;
 async function openSpeed(){
  if(!speed&&!openingSpeed){
   openingSpeed=true;showLoading(speedHost,'در حال بارگیری ابزار سنجش…');
   try{
    const module=await L.require('x28-manager.speed');
    speedHost.replaceChildren();
    speed=module.mount(speedHost,{add,button,writable,refresh:()=>refresh(true),sync:syncTune,
     snapshot:()=>({ready,s,radio,rat:rats[radio.rat],time:lastRadio,source:srcNames[s.source||'sim'],waiting:waiting||reading||polling})});
   }catch(e){diagnostics.exception(e,'speed');loadFailed(speedHost,'ابزار سنجش بارگیری نشد. صفحه را تازه کنید.');}
   finally{openingSpeed=false;}
  }
  if(speed&&!tuning.hidden)speed.paint();
 }
 const advanced=add(tuning,'details','xm-auto');
 add(advanced,'summary','labelx','پیشرفته · آزمون خودکار باندها با مصرف زیاد و تغییر شبکه');
 advanced.ontoggle=()=>{if(advanced.open&&!tuning.hidden&&ready)refresh(false);};
 add(advanced,'div','muted','ابزار داخلی X28 اپراتورها، حالت خودکار، 4G و باندهای تکی و دوتایی LTE را مقایسه و نتیجه را خودکار اعمال می‌کند. باندهای مستقل NR و حالت‌های SA و NSA در این آزمون نیستند.');
 const warning='این آزمون رومینگ را روشن می‌کند، قفل‌ها را پاک می‌کند و چند بار اینترنت را قطع می‌کند. ممکن است تا ۳۰ دقیقه طول بکشد و در هر مرحله حدود ۲۰۰ مگابایت یا بیشتر مصرف کند. تایمر ۱۵۰ ثانیه‌ای شامل این آزمون نمی‌شود.';
 add(advanced,'div','notice',warning);const tuneInfo=add(advanced,'div','muted'),tuneBar=add(advanced,'div','rowx');
 const tuneButtons=['start','stop','restore'].map((k,i)=>button(tuneBar,['شروع آزمون','توقف و بازگشت','بازیابی قبل از آزمون'][i],async()=>{
  const ok=await ask(['آزمون خودکار باندها','توقف آزمون','بازیابی تنظیمات شبکه'][i],
   i?'تنظیمات پیش از آزمون بازیابی و WAN دوباره متصل می‌شود.':warning,i?'تأیید و بازیابی':'تأیید و شروع');
  if(ok&&!tuneButtons[i].disabled)act('tune',k);
 },i?'':'primary'));
 const scores=add(add(advanced,'div','scrollx'),'pre');
 function plot(){
  const w=canvas.clientWidth||400,h=canvas.clientHeight||100,ctx=canvas.getContext('2d');
  const ratio=Math.min(devicePixelRatio||1,2);const pw=Math.round(w*ratio),ph=Math.round(h*ratio);if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);ctx.direction='ltr';ctx.font='12px Arial, sans-serif';ctx.textAlign='left';ctx.textBaseline='middle';
  const y=n=>8+(Math.max(55,Math.min(135,-n))-55)*(h-15)/80;
  if(!chartColors){
   const style=getComputedStyle(hero);
   if(!style.getPropertyValue('--lte'))return;
   chartColors=['--lte','--nr','--sub','--line'].map(k=>style.getPropertyValue(k).trim());
  }
  for(const v of [-60,-90,-120]){ctx.fillStyle=chartColors[2];ctx.fillText(v,1,y(v)+4);ctx.fillStyle=chartColors[3];ctx.fillRect(34,y(v),w-34,1);}
  const xFor=j=>w-4-(hist.length-1-j)*(w-40)/29;
  for(let i=0;i<2;i++){
   const color=chartColors[i],segments=[];let segment=[];
   hist.forEach((pt,j)=>{const v=pt[i];if(typeof v==='number')segment.push([xFor(j),y(v)]);else if(segment.length){segments.push(segment);segment=[];}});
   if(segment.length)segments.push(segment);
   ctx.save();
   for(const points of segments){
    if(points.length>1){
     ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);
     for(let k=1;k<points.length;k++)ctx.lineTo(points[k][0],points[k][1]);
     ctx.lineTo(points[points.length-1][0],h-6);ctx.lineTo(points[0][0],h-6);ctx.closePath();
     ctx.globalAlpha=.13;ctx.fillStyle=color;ctx.fill();ctx.globalAlpha=1;
    }
    ctx.beginPath();ctx.lineWidth=2;ctx.strokeStyle=color;ctx.lineJoin='round';ctx.lineCap='round';
    ctx.moveTo(points[0][0],points[0][1]);
    for(let k=1;k<points.length;k++)ctx.lineTo(points[k][0],points[k][1]);
    ctx.stroke();
    const last=points[points.length-1];
    ctx.beginPath();ctx.arc(last[0],last[1],6,0,Math.PI*2);ctx.globalAlpha=.22;ctx.fillStyle=color;ctx.fill();ctx.globalAlpha=1;
    ctx.beginPath();ctx.arc(last[0],last[1],2.5,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
   }
   ctx.restore();
  }
 }
 if(typeof ResizeObserver==='function'){
  const observer=new ResizeObserver(()=>{if(root.isConnected)plot();else observer.disconnect();});observer.observe(canvas);
 }
 function paintRadio(){
  const a=(Array.isArray(radio.cells)?radio.cells:[]).find(c=>c.kind==='serving')||{};
  const missing=radio.registration==='none';
  tech.textContent=missing?'—':rats[radio.rat]||'—';
  desc.textContent='';
  add(desc,'span','',missing?'ثبت در شبکه انجام نشده است':radio.operator?'اپراتور '+radio.operator:'اپراتور نامشخص');
  if(a.band)add(desc,'b','num','B'+a.band+'  ·  PCI '+a.id.split(':')[1]);
  const aggregate=(radio.ca||'').match(/^(\d+) carriers?\s*[:·]?\s*(.*)$/);
  ca.textContent=missing?'سیم‌کارت و پوشش شبکه را بررسی کنید.':aggregate?aggregate[1]+' حامل · \u2066'+aggregate[2]+'\u2069':radio.ca||'';
  for(const [tile,c] of [[lte,a],[nr,radio]]){tile[0].textContent=val(c.p,' dBm');tile[1].textContent='RSRQ  '+val(c.q,' dB');}
  hist.push([a.p,radio.p]);if(hist.length>30)hist.shift();plot();if(!cells.hidden)drawCells(false);
  if(document.activeElement!==lock)drawForm();
 }
 function paint(){
  const busy=s.tune==='running',t=s.trial;
  foot.hidden=!tuning.hidden||!!t||busy||!inbox.hidden||!tunnel.hidden||!resources.hidden||!upstream.hidden;
  const nextSource=s.source||'sim';
  sim.b.querySelector('span').textContent=srcNames[nextSource];
  if(lastSource&&lastSource!==nextSource)checkIP();
  lastSource=nextSource;
  if(s.switching&&upstream.hidden)tell('تغییر منبع اینترنت در حال آزمایش است. تب «منبع اینترنت» را برای تأیید یا بازگشت باز کنید.','warn');
  source.textContent=nextSource==='none'?'بدون مسیر اینترنت':'ورودی · '+srcNames[nextSource];
  badge.className='tag'+(s.up?'':' off');const wanText=s.up?'WAN متصل':'WAN قطع';if(badge.textContent!==wanText)badge.textContent=wanText;
  if(!s.config){tell(errors.unsupported,'warn');return;}
  if(!base)enableEditor(true);
  if(!draft)loadConfig();
  applied.textContent='تنظیم فعلی • '+(labels[s.config.netmode||'auto']||'—')+(s.policy.nr?' / '+s.policy.nr.toUpperCase():s.policy.original?' / اولویت NR':'');
  for(const [tile,key] of [[down,'rx'],[up,'tx']]){
   const rate=prev&&s.up&&prev.dev===s.dev&&s.clock>prev.clock?(s[key]-prev[key])*8/1e6/(s.clock-prev.clock):NaN;
   tile[0].textContent=Number.isFinite(rate)&&rate>=0?rate.toFixed(2)+' Mbps':'—';tile[1].textContent=val(typeof s[key]==='number'?Math.round(s[key]/1048576):null,' MiB');
  }
  prev=s;
  trialBox.hidden=!t;
  if(t)timer.textContent='آزمایش '+labels[t.mode]+' • '+t.remain+' ثانیه تا بازگشت. قبل از تأیید، دسترسی اینترنت را بررسی کنید.';
  keep.disabled=!writable||waiting||!(s.cellular??s.up)||!t||t.remain<=0||t.wait>0;
  keep.textContent=t&&t.wait>0?'بررسی اتصال پس از '+t.wait+' ثانیه':'اتصال را بررسی کردم، نگه دار';undo.disabled=!writable||waiting;
  apply.disabled=!writable||waiting||!!t||busy||s.switching||s.scanning||!s.config||!ready;
  if(busy)advanced.open=true;
  syncTune();
  tuneInfo.textContent=(s.policy.nr||s.policy.original)?'ابتدا حالت خودکار را اعمال و تأیید کنید.':({running:'در حال اجرا',done:'پایان آزمون',failed:'آزمون ناموفق',idle:'آماده'})[s.tune]||s.tune;
  scores.hidden=!s.scores;scores.textContent=s.scores||'';
 }
 function syncTune(){
  const busy=s.tune==='running',t=s.trial;
  tuneButtons.forEach((b,i)=>b.disabled=!ready||!writable||!!speed?.busy()||waiting||!!t||!!s.policy.nr||!!s.policy.original||(i===1?!busy:busy));
 }
 async function refresh(full){
  if(polling||waiting||document.hidden||mail&&mail.busy())return;
  polling=true;
  try{
   const collect=monitor&&!resources.hidden;
   const data=await call.status(!tuning.hidden&&advanced.open?'yes':'no',collect?'yes':'no');
   if(waiting)return;
   if(!data||data.error||!data.config)throw Error(data&&data.error||'unsupported');
   let started=!s.trial&&data.trial,ended=s.trial&&!data.trial,finished=s.tune==='running'&&data.tune!=='running';
   if(!ready&&badge.textContent==='بدون پاسخ')tell('ارتباط با مودم برقرار شد.','good');
   s=data;ready=true;
   if(collect&&!resources.hidden)monitor.paint(data.resources,data.clock);
   if((ended||finished)&&uplink&&!upstream.hidden)uplink.refresh();
   if(ended||finished){loadConfig();tell(s.last==='restored'?'درخواست بازگشت به تنظیمات قبلی انجام شد.':'وضعیت به‌روز شد.','good');}
   if(['conflict','restore'].includes(s.last)&&s.trial)tell(errors[s.last],'warn');
   paint();
   if(started)trialBox.scrollIntoView({block:'nearest'});
  }catch(e){
   if(e?.name!=='Error')diagnostics.exception(e);
   if(monitor&&!resources.hidden)monitor.failed();ready=false;prev=null;
   for(const [a,b] of [up,down,nr,lte]){a.textContent='—';b.textContent='';}
   radio={};hist.length=0;plot();tech.textContent='—';desc.textContent='ارتباط با مودم برقرار نیست.';ca.textContent='اتصال محلی را بررسی کنید و تازه‌سازی را بزنید.';source.textContent='';fresh.textContent='بدون پاسخ';
   if(!cells.hidden)drawCells();apply.disabled=true;keep.disabled=true;tuneButtons.forEach(b=>b.disabled=true);badge.textContent='بدون پاسخ';badge.className='tag off';tell(errors[e.message]||errors.backend,'warn');}
  finally{polling=false;if(speed&&!tuning.hidden)speed.paint();}
  if(!ready||s.scanning||!full||reading||document.hidden||s.tune==='running')return;
  reading=true;lastRadio=Date.now();
  try{const r=await call.signal();if(r.error)throw Error(r.error);radio=r;paintRadio();fresh.textContent='رادیو • '+new Date().toLocaleTimeString('fa-IR');}
  catch(e){
   if(e?.name!=='Error')diagnostics.exception(e);
   fresh.textContent='رادیو • دادهٔ تازه در دسترس نیست';tech.textContent='—';desc.textContent='اطلاعات رادیو در دسترس نیست.';ca.textContent='سیم‌کارت و آنتن را بررسی کنید.';radio={};hist.length=0;plot();if(!cells.hidden)cellTable.textContent='اطلاعات سلول‌ها در دسترس نیست.';for(const v of [lte,nr]){v[0].textContent='—';v[1].textContent='';}}
  finally{reading=false;if(speed&&!tuning.hidden)speed.paint();}
 }
 async function act(method,arg){
  if(waiting||!writable)return;
  waiting=true;paint();tell('در حال ارسال درخواست…');
  try{
   const r=await call[method](arg);
   if(!r||!r.ok)throw Error(r&&r.error||'backend');
   tell(({trial:'آزمایش شروع شد. اتصال را بررسی کنید.',keep:'تنظیمات تأیید شد.',undo:'تنظیمات قبلی برای اتصال مجدد اعمال شد.',tune:'درخواست به ابزار داخلی X28 ارسال شد.'})[method],'good');
   if(method!=='trial')draft=null;
  }catch(e){tell(errors[e.message]||'نتیجهٔ درخواست مشخص نیست. وضعیت را تازه کنید.','warn');}
  finally{waiting=false;await refresh(true);}
 }
 function enableEditor(enabled){
  for(const el of root.querySelectorAll('.editor button,.editor select,.editor input,.footx button'))el.disabled=!enabled;
  saveProfile.disabled=!enabled;
 }
 show(0);enableEditor(false);tuneButtons.forEach(b=>b.disabled=true);
 if(!writable)tell('دسترسی شما فقط برای مشاهده است.');
 // Keep a visible dashboard live even when nobody touches the screen.
 // Skip a tick instead of queueing requests behind a slow modem read.
 poll.add(()=>{
  if(!root.isConnected||document.hidden||waiting||polling||reading||installer.busy())return;
  if(mail&&!inbox.hidden){
   if(mail.busy())return;
   mail.poll();
  }
  return refresh(true);
 },3);
 refresh(true);
 installer.check();
 return root;
 }
 }
});
