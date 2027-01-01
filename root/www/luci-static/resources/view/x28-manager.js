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
 const button=(to,label,fn,cls='')=>{let b=add(to,'button',cls,label);b.type='button';b.onclick=fn;return b;};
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
 const css=add(root,'style');css.textContent=`@font-face{font-family:XM;src:url("${L.resource('x28-manager/x28-persian.woff2')}") format("woff2");font-weight:100 900;font-display:swap}
.xm{
 --paper:#fff;--panel:#f4f7fb;--soft:#e9eff6;--ink:#112a43;--sub:#475e74;--line:#d6e0eb;--edge:#798da2;
 --brand:#1158b4;--pond:#124e9c;--tint:#e2efff;--ok:#08614f;--positive:#dcf6ee;--danger:#a32a19;--negative:#ffebe7;--caution:#774407;--warn:#fff2d6;
 --surface:#edf5ff;--lte:#a34a08;--nr:#00716d;--focus:#0075c4;--gap:16px;--pad:22px;--curve:7px;--shadow:0 2px 5px #0b29430d;
 font:14px/1.75 XM,Tahoma,sans-serif;font-variant-numeric:tabular-nums;direction:rtl;text-align:right;color:var(--ink);background:var(--paper);color-scheme:light;
 max-width:1160px;margin:14px auto;isolation:isolate;container-type:inline-size;border:1px solid var(--line);border-radius:12px;box-shadow:var(--shadow);overflow-wrap:anywhere
}
.xm[data-theme=dark]{
 --paper:#122134;--panel:#182a40;--soft:#203650;--ink:#eef5ff;--sub:#bdcede;--line:#354c64;--edge:#7992ac;
 --brand:#2361b8;--pond:#93c6ff;--tint:#1c3c60;--ok:#86e7cd;--positive:#163f3d;--danger:#ffb6a6;--negative:#4b2929;--caution:#ffda94;--warn:#403324;
 --surface:#0a1c2e;--lte:#ffbd75;--nr:#50e4d1;--focus:#71caff;--shadow:none;color-scheme:dark
}
.xm,.xm *{box-sizing:border-box}
.xm [hidden]{display:none!important}
.xm .rowx,.xm .spread{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.xm .spread{justify-content:space-between}
.xm .muted{color:var(--sub);font-size:13px}
.xm .num{font-family:Arial,sans-serif;display:inline-block;direction:ltr;unicode-bidi:isolate;font-variant-numeric:tabular-nums}
.xm button,.xm input,.xm select,.xm textarea{
 border:1px solid var(--edge);border-radius:var(--curve);margin:0;padding:7px 12px;background:var(--paper);box-shadow:none;text-shadow:none;
 font:500 14px/1.6 XM,Tahoma,sans-serif;color:var(--ink);cursor:pointer;width:auto;max-width:100%;min-width:0;height:auto
}
.xm button,.xm select,.xm input:not([type=checkbox]):not([type=file]),.xm summary,.xm .xir label,.xm .vactions a{min-height:44px;min-width:44px}
.xm input,.xm textarea{cursor:text}
.xm input::placeholder,.xm textarea::placeholder{color:var(--sub);opacity:1}
.xm select{padding-inline-end:28px;appearance:auto;background-image:none}
.xm select option{background:var(--paper);color:var(--ink)}
.xm :is(button,input,select,summary,textarea,a):focus-visible,.xm .xdrop:focus-within{outline:3px solid var(--focus);outline-offset:2px;position:relative;z-index:1}
.xm [aria-invalid=true]{border-color:var(--danger)}
.xm button.on,.xm button.primary{background:var(--brand);border-color:var(--brand);color:white;font-weight:700}
.xm button.primary{padding-inline:18px}
.xm button:disabled{opacity:.63;cursor:default}
.xm dialog.xm-confirm{position:fixed;inset:0;margin:auto;width:min(440px,92vw);max-height:90vh;max-height:90dvh;
 padding:clamp(16px,4vw,24px);background:var(--paper);color:var(--ink);border:1px solid var(--line);
 border-radius:16px;box-shadow:0 18px 60px #07162547;font:inherit;text-align:start;overflow-wrap:anywhere}
.xm .xm-confirm[open]{display:flex;flex-direction:column;gap:16px}
.xm .xm-confirm::backdrop{background:#08192c99}
.xm .xm-confirm strong{font-size:18px;line-height:1.5}
.xm .xm-confirm strong:before{content:'!';display:inline-grid;place-items:center;width:30px;height:30px;
 margin-inline-end:10px;border-radius:50%;font:700 19px Arial;color:var(--caution);background:var(--warn)}
.xm .xm-confirm .xm-question{white-space:pre-wrap;overflow:auto;overscroll-behavior:contain;color:var(--sub)}
.xm .xm-confirm .xm-detail{margin-top:12px;padding:10px 14px;border-radius:var(--curve);background:var(--surface);color:var(--ink)}
.xm .xm-confirm .primary{flex:1 1 auto}
.xm .xm-confirm .destructive{background:#a32a19;border-color:#a32a19}
@media(hover:hover){.xm button:not(:disabled):hover{box-shadow:inset 0 0 0 2px var(--focus)}}
@media(prefers-reduced-motion:no-preference){.xm button{transition:background-color .12s,border-color .12s}}
@media(prefers-reduced-motion:reduce){.xm *{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
.xm .topbar,.xm .topbar .rowx{flex-wrap:nowrap;white-space:nowrap}
.xm .topbar{padding:10px var(--pad)}
.xm .topbar .tools{min-width:0}
.xm .tools .muted{overflow:hidden;text-overflow:ellipsis}
.xm .topbar button,.xm .topbar .brand{flex:none}
.xm .compact-ip{display:none}
.xm .xm-confirm.info strong:before{content:'IP';background:var(--tint);color:var(--pond);font-size:13px}
.xm .xm-confirm.info .xm-detail{font-variant-numeric:tabular-nums;line-height:2.2}
.xm .theme-btn{display:grid;place-items:center;padding:0;width:44px;color:var(--pond);border-color:var(--line);background:var(--panel)}
.xm .theme-btn[aria-pressed=true] .moon,.xm .theme-btn[aria-pressed=false] .sun{display:none}
.xm .titlex{font:700 21px/1.2 Arial;letter-spacing:-.7px;direction:ltr}
.xm .mark{width:27px;height:27px;color:var(--pond)}
.xm .icon{width:18px;height:18px;vertical-align:middle;flex-shrink:0}
.xm .modelx{font:700 13px monospace;letter-spacing:1px;color:var(--sub);border-inline-start:1px solid var(--line);padding-inline-start:12px}
.xm .refreshx,.xm .exitip,.xm .report-btn{display:flex;align-items:center;justify-content:center;gap:7px;font-size:13px;color:var(--pond);border-color:transparent}
.xm .exits{flex:none;justify-content:center;gap:6px}
.xm .exitip{background:var(--panel);color:var(--ink);min-width:155px;padding:6px 10px;justify-content:space-between}
.xm .exitip b{font:600 13px/1.35 monospace}
.xm .tunnelip{color:var(--ok);background:var(--positive)}
.xm .tunnelip.same{color:var(--caution);background:var(--warn)}
.xm .hero{background:var(--surface);color:var(--ink);border-block:1px solid var(--line);display:grid;grid-template-columns:46% minmax(0,1fr)}
.xm .sky,.xm .trend{min-width:0;padding:20px var(--pad)}
.xm .sky{border-inline-end:1px solid var(--line)}
.xm .tag{font-size:13px;color:var(--ok);display:flex;gap:9px;align-items:center}
.xm .tag:before{content:"";width:8px;height:8px;border-radius:50%;background:currentColor;box-shadow:0 0 0 4px var(--positive)}
.xm .tag.off{color:var(--danger)}.xm .tag.off:before{box-shadow:0 0 0 4px var(--negative)}
.xm .tech{display:block;font:700 clamp(30px,4.4cqw,46px)/1.18 Arial;letter-spacing:-1.5px;text-align:right;margin:9px 0 7px;min-height:1.18em}
.xm .identity .muted{min-height:1.75em}
.xm .identity .spread{gap:6px 18px}
.xm .trend b{font-size:14px;color:inherit}
.xm .trend canvas{width:100%;height:110px;display:block;margin-top:7px}
.xm .trend .num{font-size:13px}
.xm .stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));background:var(--panel);border-bottom:1px solid var(--line);padding:var(--gap) 0}
.xm .tile{min-width:0;padding:0 var(--pad);border-inline-end:1px solid var(--line)}
.xm .tile:last-child{border:0}
.xm .tile .muted{display:flex;align-items:center;gap:7px}
.xm .tile .icon{color:var(--pond)}
.xm .tile b{display:block;font-size:clamp(18px,2.3cqw,24px);line-height:1.35;margin:5px 0 2px;letter-spacing:-.4px;text-align:right}
.xm .tile small{color:var(--sub);font:12px/1.5 monospace}
.xm .tabsx{display:grid;grid-template-columns:repeat(8,auto);border-bottom:1px solid var(--line);padding:0 10px}
.xm .advanced-nav{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;padding:4px;margin-bottom:18px;border-radius:10px;background:var(--panel);max-width:100%;width:680px}
.xm .advanced-nav button{border:1px solid transparent;background:transparent;color:var(--sub);padding:7px 6px;white-space:nowrap}
.xm .advanced-nav button.on{border-color:var(--line);background:var(--paper);color:var(--pond);box-shadow:var(--shadow)}
@container (max-width:695px){.xm .advanced-nav{grid-template-columns:repeat(2,1fr);width:100%}.xm .advanced-nav button{padding:6px 2px;font-size:13px;white-space:normal}}
.xm .tabsx.restricted{grid-template-columns:repeat(3,1fr)}
.xm .tabsx button,.xm .tabsx button.on{display:flex;align-items:center;justify-content:center;gap:6px;border:0;background:transparent;color:var(--sub);padding:12px 3px 10px;border-radius:0;border-bottom:3px solid transparent;font-size:14px;overflow-wrap:normal;word-break:normal;line-height:1.5}
.xm .tabsx button.on{border-color:var(--pond);color:var(--pond);font-weight:800}
.xm .tabsx button:hover{background:var(--panel);color:var(--pond)}
.xm .pane,.xm .spectrum,.xm .rail{padding:var(--pad);min-width:0}
.xm .editor{display:grid;grid-template-columns:minmax(0,1fr) 28%;padding:0}
.xm .xm-profiles{grid-column:1/-1;padding:0 var(--pad);border-top:1px solid var(--line);min-width:0}
.xm .xm-profiles summary{cursor:pointer;padding:12px 0;color:var(--pond)}
.xm .xm-profiles[open]{padding-bottom:var(--gap)}
.xm .xm-profiles>.rowx{margin-top:12px}
.xm .xm-profiles input{flex:1 1 190px;max-width:360px}
.xm .rail{background:var(--panel);border-inline-start:1px solid var(--line)}
.xm .labelx{font-weight:800;font-size:16px}
.xm .line{height:1px;background:var(--line);margin:20px 0}
.xm .modes{display:flex;margin:12px 0 9px;gap:5px;flex-wrap:wrap}
.xm .modes button{flex:1 1 auto;white-space:nowrap;background:var(--soft);border:0;color:var(--ink);padding:7px}
.xm .modes button.on,.xm .chips button.on{background:var(--brand);color:white}
.xm .modes button.lab:after,.xm .dotx{display:inline-block;content:'';width:7px;height:7px;background:#df8521;border-radius:50%;margin-inline-start:5px;vertical-align:middle}
.xm .modes button.on:after{background:#ffda82}
.xm .modes+.muted{min-height:24px}
.xm .labnote{display:flex;align-items:center;gap:7px;color:var(--sub);font-size:13px}
.xm .freq button,.xm .freq select{font-size:13px;padding-inline:9px}
.xm .freq button{color:var(--pond);border:0;background:var(--tint)}
.xm .freq .rowx{gap:6px}
.xm .freqTitle{display:flex;gap:10px;align-items:center}
.xm .freqTitle small{font:12px monospace;color:var(--sub)}
.xm .chips{display:grid;direction:ltr;grid-template-columns:repeat(auto-fit,minmax(44px,1fr));gap:5px;margin:12px 0 6px}
.xm .chips button{border-radius:5px;background:var(--panel);color:var(--ink);font:700 14px/1.25 Arial;padding:8px 0 6px;border:1px solid var(--line);direction:ltr}
.xm .chips button:after{content:attr(data-mhz);display:block;color:var(--sub);font:12px/1.4 monospace;margin-top:4px}
.xm .chips button.on{border-color:var(--brand)}
.xm .chips button.on:after{color:#eef6ff}
.xm .chips.deny button.on{background:#9b331e;border-color:#9b331e}
.xm .rail input{width:100%;text-align:left;font-size:15px;padding-inline:7px}
.xm .lockrow{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;margin:12px 0}
.xm .recipe{border-top:1px solid var(--line);display:flex;justify-content:space-between;align-items:baseline;padding:10px 0;gap:8px;font-size:13px}
.xm .recipe strong{color:var(--pond);direction:ltr;font-size:14px;text-align:left;min-width:0}
.xm .rail .labelx{margin-bottom:10px}
.xm .footx{padding:14px var(--pad);background:var(--panel);border-top:1px solid var(--line);border-radius:0 0 12px 12px}
.xm .actionsx{flex-direction:row-reverse}
.xm .notice{background:var(--warn);color:var(--caution);padding:14px var(--pad)}
.xm .notice.good{color:var(--ok);background:var(--positive)}
.xm .notice.warn{color:var(--danger);background:var(--negative)}
.xm .notice .rowx{margin-top:10px}
.xm .scrollx{min-width:0}
.xm table{margin:10px 0 0;width:100%;border-collapse:collapse}
.xm td,.xm th{padding:10px;text-align:center;background:var(--paper);color:var(--ink);border:0;border-bottom:1px solid var(--line)}
.xm th{background:var(--panel);color:var(--sub)}
.xm .scrollx pre{font:13px/1.7 monospace;direction:ltr;white-space:pre-wrap;overflow-wrap:anywhere;background:var(--panel);color:var(--ink);padding:10px}
.xm .pane>.muted{margin:8px 0 16px}.xm .pane>.notice{margin:12px 0}
@container(max-width:1020px){
 .xm .topbar{padding-inline:12px;gap:8px}
 .xm .topbar .rowx{gap:5px}
 .xm .topbar .modelx{padding-inline-start:6px}
 .xm .topbar .exitip{min-width:0;padding:6px 8px;gap:5px}
 .xm .topbar .exitip b{font-size:12px}
 .xm .topbar .refreshx,.xm .topbar .report-btn{padding-inline:6px;gap:5px}
 .xm .topbar .titlex{font-size:18px}
 .xm .editor{grid-template-columns:minmax(0,1fr) 252px}
 .xm .rail,.xm .spectrum{padding:16px}
 .xm .tabsx button,.xm .tabsx button.on{font-size:13px;gap:4px}
 .xm .tabsx .icon{width:16px}
}
@container(max-width:900px){
 .xm .editor{display:block}
 .xm .rail{border:0;border-top:1px solid var(--line);display:grid;grid-template-columns:1fr 1fr;gap:20px}
 .xm .rail>.line{display:none}
 .xm .tabsx{grid-template-columns:repeat(4,1fr);padding:0}
 .xm .tabsx button,.xm .tabsx button.on{padding-block:9px 6px}
 .xm .tile,.xm .sky,.xm .trend{padding-inline:15px}
}
@container(max-width:885px){
 .xm .topbar .modelx,.xm .topbar .report-label{display:none}
}
@container(max-width:795px){
 .xm .topbar .refresh-label,.xm .topbar .muted{display:none}
}
@container(max-width:660px){
 .xm .topbar{padding:8px;gap:4px}
 .xm .topbar .rowx{gap:3px}
 .xm .topbar .exitip{min-width:44px;justify-content:center}
 .xm .exitip b,.xm .simip .source-label{display:none}
 .xm .compact-ip{display:inline}
}
@container(max-width:405px){
 .xm .topbar .titlex{font-size:16px}
 .xm .topbar .mark{width:22px}
}
@container(max-width:375px){
 .xm .topbar .titlex{display:none}
}
@container(min-width:315px) and (max-width:375px){
 .xm .topbar .modelx{display:inline;border:0;padding:0}
}
@container(max-width:675px){
 .xm table,.xm tbody{display:block}
 .xm tr:first-child{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
 .xm tr:not(:first-child){display:grid;grid-template-columns:1fr 1fr;border-block-start:1px solid var(--line);padding:8px 0;align-items:center;gap:5px 12px}
 .xm tr td{display:flex;justify-content:space-between;align-items:center;padding:4px 0;background:transparent;border:0;direction:ltr;font:13px Arial,XM}
 .xm tr td:after{content:attr(data-label);font:12px XM,Arial;color:var(--sub)}
 .xm tr td:first-child{grid-column:span 2;direction:rtl;justify-content:start;font:700 14px XM,Tahoma;color:var(--pond)}
 .xm tr td:first-child:after,.xm tr td:last-child:after{display:none}
 .xm tr td:last-child{grid-column:span 2}.xm tr td button{width:100%}
 .xm .hero{grid-template-columns:100%}
 .xm .sky,.xm .trend{padding:13px 16px;border:0}
 .xm .trend{border-top:1px solid var(--line);padding-block:10px}
 .xm .trend canvas{height:70px;margin-top:3px}
 .xm .stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 0;padding:12px 0}
 .xm .tile:nth-child(2){border:0}
 .xm .rail{display:block}.xm .rail>.line{display:block}
 .xm .tabsx .icon{display:none}
 .xm .pane:not(.editor),.xm .spectrum,.xm .rail,.xm .footx{padding:14px}
 .xm .freq .rowx{width:100%}.xm .freq select{flex:1 1 auto}
 .xm .modes{display:grid;grid-template-columns:repeat(3,1fr)}
 .xm .modes button{font-size:13px;padding:6px 2px}
 .xm .modes button:last-child{grid-column:span 3}
 .xm .actionsx{width:100%;justify-content:space-between}
 .xm input:not([type=checkbox]),.xm select,.xm textarea{font-size:16px}
}
@container(max-width:425px){
 .xm .tabsx button,.xm .tabsx button.on{font-size:12px;min-height:50px;padding:4px 3px 2px}
 .xm .tile .muted{font-size:12px;gap:4px}.xm .tile{padding-inline:10px}
}
`;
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
 const reload=button(tools,'',()=>{checkIP();refresh(true);},'refreshx');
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
  theme.title=dark?'انتخاب تم روشن':'انتخاب تم تیره';
  chartColors=null;
 }
 let savedTheme;
 try{savedTheme=localStorage.getItem(themeKey);}catch(e){}
 setTheme(savedTheme);
 const hero=add(root,'div','hero'),sky=add(hero,'div','sky'),trend=add(hero,'div','trend');
 const primary=add(sky,'div','identity'),connection=add(primary,'div','spread');
 const badge=add(connection,'span','tag off','در حال بررسی WAN…'),source=add(connection,'span','muted');
 badge.setAttribute('role','status');
 const tech=add(primary,'div','tech','—');tech.dir='ltr';
 const desc=add(primary,'div','spread','در حال خواندن اطلاعات رادیو…'),ca=add(primary,'div','muted');
 const chartHead=add(trend,'div','spread');add(chartHead,'b','','روند سیگنال (dBm)');
 const legends=add(chartHead,'div','rowx');add(legends,'span','num','● LTE').style.color='var(--lte)';add(legends,'span','num','● NR').style.color='var(--nr)';
 const canvas=add(trend,'canvas');canvas.setAttribute('role','img');canvas.setAttribute('aria-label','روند تغییر RSRP برحسب dBm');
 const stats=add(root,'div','stats');
 function tile(title,i){const n=add(stats,'div','tile');icon(add(n,'div','muted',title),i);return [add(n,'b','num','—'),add(n,'small','num','')];}
 const lte=tile('سیگنال LTE',4),nr=tile('سیگنال 5G',4),down=tile('دانلود لحظه‌ای',5),up=tile('آپلود لحظه‌ای',6);
 const trialBox=add(root,'div','notice');trialBox.hidden=true;
 const timer=add(trialBox,'div'),trialActions=add(trialBox,'div','rowx');
 const keep=button(trialActions,'اتصال را بررسی کردم، نگه دار',()=>act('keep',s.trial.id),'primary');
 const undo=button(trialActions,'بازگشت فوری',()=>act('undo',s.trial.id));
 msg=add(root,'div','notice');msg.hidden=true;msg.setAttribute('role','status');
 const tell=(text,kind='')=>{msg.className='notice '+kind;msg.textContent=text||'';msg.hidden=!text;if(text&&kind==='warn')msg.scrollIntoView({block:'nearest'});};
 paths.push('M3 5h18v12H9l-6 4zM4 6l8 6 8-6');
 let mail=null,opening=false;
 async function openMail(){
  if(mail||opening)return;
  opening=true;inbox.textContent='در حال آماده‌سازی…';
  try{
   const module=await L.require('x28-manager.messages');
   inbox.textContent='';
   if(!inbox.hidden)mail=module.mount(inbox,{add,button,ask,canWrite:()=>writable&&ready&&!waiting&&!s.trial&&s.tune!=='running'});
  }catch(e){diagnostics.exception(e,'messages');inbox.textContent='بارگیری پیام‌ها انجام نشد. صفحه را تازه کنید.';}
  finally{opening=false;}
 }
 paths.push('M12 2l9 4v5q0 7-9 11-9-4-9-11V6zM8 12l3 3 5-6');
 let vpn=null,openingVPN=false;
 const installer=packages.mount(root,{add,button,writable,
  canInstall:()=>ready&&!waiting&&!s.trial&&!s.switching&&!s.scanning&&s.tune!=='running'&&!vpn?.busy()&&!mail?.busy()&&!speed?.busy()&&!uplink?.busy()});
 async function openVPN(){
  if(vpn){vpn.refresh();return;}
  if(openingVPN)return;
  openingVPN=true;tunnel.textContent='در حال دریافت وضعیت…';
  try{
   const module=await L.require('x28-manager.vpn');
   tunnel.textContent='';
   if(!tunnel.hidden)vpn=module.mount(tunnel,{add,button,ask,checkIP,installer,canWrite:()=>writable&&ready&&!waiting&&!s.trial&&s.tune!=='running'});
  }catch(e){diagnostics.exception(e,'vpn');tunnel.textContent='بارگیری VPN انجام نشد. صفحه را تازه کنید.';}
  finally{openingVPN=false;}
 }
 const chipIcon=paths.push('M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3')-1;
 let monitor=null,loadingMonitor=false;
 async function openMonitor(){
  if(loadingMonitor)return;
  if(!monitor){
   loadingMonitor=true;resources.textContent='در حال دریافت اطلاعات مودم…';
   try{
    const module=await L.require('x28-manager.resources');
    resources.textContent='';
    monitor=module.mount(resources,{add});
   }catch(e){diagnostics.exception(e,'resources');resources.textContent='بارگیری بخش منابع انجام نشد. صفحه را تازه کنید.';return;}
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
    const m=await L.require('x28-manager.uplink');
    upstream.textContent='';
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
  }catch(e){diagnostics.exception(e,'uplink');upstream.textContent='بارگیری منبع اینترنت انجام نشد. صفحه را تازه کنید.';uplink=null;}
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
    section.panel.textContent='در حال خواندن وضعیت…';
    const m=await L.require('x28-manager.'+section.name);
    section.panel.replaceChildren();
    section.view=m.mount(section.panel,{add,button,ask,installer,writable});
   }
   if(!advancedPane.hidden&&current===section)await section.view.refresh();
  }catch(e){
   section.view?.leave();section.view=null;
   section.panel.textContent='بارگیری این بخش انجام نشد. دوباره تلاش کنید.';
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
  panes.forEach((p,j)=>{p.hidden=i!==j;tabBtns[j].classList.toggle('on',i===j);tabBtns[j].setAttribute('aria-pressed',i===j);});if(panes[i]===tuning)openSpeed();else if(speed)speed.stop();if(i===1)drawCells();
  if(mail)mail.visible(panes[i]===inbox);
  if(panes[i]===inbox)openMail();
  if(panes[i]===tunnel)openVPN();else if(vpn)vpn.clear();
  if(panes[i]===resources)openMonitor();
  if(panes[i]===upstream)openUp();else if(uplink)uplink.leave();
  if(panes[i]===advancedPane)openAdvanced(current);else current.view?.leave();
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
 const cellInfo=add(cells,'div','muted'),cellTable=add(cells,'div','scrollx');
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
   openingSpeed=true;speedHost.textContent='در حال بارگیری ابزار سنجش…';
   try{
    const module=await L.require('x28-manager.speed');
    speedHost.textContent='';
    speed=module.mount(speedHost,{add,button,writable,refresh:()=>refresh(true),sync:syncTune,
     snapshot:()=>({ready,s,radio,rat:rats[radio.rat],time:lastRadio,source:srcNames[s.source||'sim'],waiting:waiting||reading||polling})});
   }catch(e){diagnostics.exception(e,'speed');speedHost.textContent='ابزار سنجش بارگیری نشد. صفحه را تازه کنید.';}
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
  const ratio=Math.min(devicePixelRatio||1,2);const pw=Math.round(w*ratio),ph=Math.round(h*ratio);if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);ctx.direction='ltr';ctx.font='11px Arial';ctx.textAlign='left';
  const y=n=>8+(Math.max(55,Math.min(135,-n))-55)*(h-15)/80;
  if(!chartColors){
   const style=getComputedStyle(root);
   if(!style.getPropertyValue('--lte'))return;
   chartColors=['--lte','--nr','--sub','--line'].map(k=>style.getPropertyValue(k).trim());
  }
  for(const v of [-60,-90,-120]){ctx.fillStyle=chartColors[2];ctx.fillText(v,1,y(v)+4);ctx.fillStyle=chartColors[3];ctx.fillRect(34,y(v),w-34,1);}
  for(let i=0;i<2;i++){
   const color=chartColors[i];
   ctx.lineWidth=2;ctx.strokeStyle=color;ctx.fillStyle=color;ctx.beginPath();let last=false;
   hist.forEach((pt,j)=>{let v=pt[i];if(typeof v!=='number'){last=false;return;}
    const x=w-4-(hist.length-1-j)*(w-40)/29;
    if(last)ctx.lineTo(x,y(v));else ctx.moveTo(x,y(v));
    if(!last||j===hist.length-1)ctx.fillRect(x-2,y(v)-2,4,4);last=true;});ctx.stroke();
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
