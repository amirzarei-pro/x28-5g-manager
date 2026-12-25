'use strict';
'require baseclass';
'require rpc';
'require ui';

const method=name=>rpc.declare({object:'x28.manager',method:name,reject:true,nobatch:true});
const read=method('dns_status'),measure=method('dns_test'),flush=method('dns_flush');
const pending=rpc.declare({object:'uci',method:'changes',reject:true});
const stage=rpc.declare({object:'uci',method:'set',params:['config','section','values'],reject:true});

return baseclass.extend({
 mount(host,{add,button,writable}){
  add(host,'style').textContent=
   '.xm .dnsgrid{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:20px;margin-top:16px}'+
   '.xm .dnsgrid section{min-width:0}.xm .dnsgrid aside{background:var(--panel);padding:var(--gap);border-radius:var(--curve);min-width:0}'+
   '.xm .dnsgrid label{display:grid;gap:5px;flex:1 1 150px;min-width:0;margin:0;color:inherit;font:inherit}'+
   '.xm .dnsgrid :is(input,select){width:100%;min-width:0}.xm .dnsgrid .rowx{margin:12px 0;align-items:flex-end}'+
   '.xm .dnsgrid .recipe{flex-wrap:wrap;gap:6px}.xm .dnsgrid .recipe strong{direction:rtl}.xm .dnsresult .recipe:first-child{border:0}.xm .dnsresult{color:var(--pond);background:var(--surface);padding:10px 14px;border-radius:var(--curve);margin-top:10px}'+
   '.xm .dnsgrid .muted+button{margin-top:12px}.xm .dnsgrid summary{cursor:pointer;padding:10px 0;color:var(--pond)}@container(max-width:690px){.xm .dnsgrid{grid-template-columns:1fr}}';
  const top=add(host,'div','spread');add(top,'div','labelx','DNS و کش');
  button(top,'تازه‌سازی وضعیت',()=>refresh(true));
  const note=add(host,'div','muted');note.setAttribute('role','status');
  const grid=add(host,'div','dnsgrid');
  let locked=false,dirty=false;
  const say=(text,bad=false)=>{note.textContent=text;note.style.color=bad?'var(--danger)':'';};
  const number=n=>Number.isInteger(n)?n.toLocaleString('fa-IR'):'—';
  const label=(box,text)=>add(box,'div','labelx',text);
  const hint=(box,text)=>add(box,'div','muted',text);
  const item=(box,text,value)=>{const row=add(box,'div','recipe');add(row,'span','',text);add(row,'strong','',value);};
  const field=(box,name,tag)=>{
   const wrap=add(box,'label');add(wrap,'span','',name);return add(wrap,tag);
  };
  const select=(box,name,items,value)=>{
   const node=field(box,name,'select');
   items.forEach(([v,text])=>node.add(new Option(text,v)));node.value=value;return node;
  };
  async function run(fn){
   if(locked)return;
   locked=true;host.setAttribute('aria-busy','true');
   const controls=[...host.querySelectorAll('button:enabled,input:enabled,select:enabled')];
   controls.forEach(n=>n.disabled=true);
   try{await fn();}
   catch(e){say('درخواست انجام نشد. دسترسی و اتصال به مودم را بررسی کنید.',true);}
   finally{controls.forEach(n=>n.disabled=false);locked=false;host.removeAttribute('aria-busy');}
  }
  function refresh(force=false){
   if(dirty&&(!force||!confirm('تغییرات ثبت‌نشدهٔ این بخش کنار گذاشته شوند؟')))return;
   return run(async()=>{
    say('در حال خواندن تنظیمات…');
    const s=await read();
    if(!s||s.error||!s.section)throw Error();
    grid.textContent='';dirty=false;render(s);
    say(s.busy?'آزمایش یا تغییر شبکه در جریان است. بعد از پایان، وضعیت را تازه کنید.':
     !writable?'تنظیمات فقط خواندنی است.':'تغییرات را پیش از اعمال در پنجرهٔ LuCI بازبینی کنید.');
   });
  }
  function render(s){
   const main=add(grid,'section'),side=add(grid,'aside'),r=s.remote;
   const editable=writable&&!s.busy;
   const line=box=>add(box,'div','line');
   function save(cfg,section,values){
    if(!Object.keys(values).length){say('مقدار جدید با تنظیمات فعلی یکسان است.');return;}
    if(!confirm((cfg==='dhcp'?'فقط ظرفیت کش':'فقط تنظیمات سرور DNS')+' برای بازبینی به LuCI فرستاده شود؟ تا انتخاب Save & Apply اتصال تغییر نمی‌کند.'))return;
    return run(async()=>{
     const changes=(await pending()).changes;
     if(!changes||Object.values(changes).some(v=>v.length)){
      say('ابتدا تغییرات قبلی را در LuCI اعمال یا لغو کنید.',true);return;
     }
     const latest=await read();
     const before=cfg==='dhcp'?[s.section,s.size]:[r.section,r.protocol,r.address,r.enabled,r.direct];
     const after=cfg==='dhcp'?[latest.section,latest.size]:[latest.remote?.section,latest.remote?.protocol,latest.remote?.address,latest.remote?.enabled,latest.remote?.direct];
     if(latest.error||latest.busy||JSON.stringify(before)!==JSON.stringify(after)){
      say('وضعیت مودم تغییر کرده است. وضعیت را تازه کنید.',true);return;
     }
     await stage(cfg,section,values);
     dirty=false;
     say('تغییرات در انتظار تأیید LuCI است. برای اعمال Save & Apply و برای لغو Revert را بزنید.');
     try{
      await ui.changes.init();
      ui.changes.displayChanges();
     }catch(e){say('تغییر ثبت شد. برای بازبینی، صفحه را تازه کنید و تغییرات ذخیره‌نشدهٔ LuCI را باز کنید.',true);}
    });
   }
   if(r){
    label(main,'سرور DNS در PassWall 2');
    hint(main,r.enabled?(r.direct?'مسیر تنظیم‌شده برای این سرور مستقیم است.':'مسیر تنظیم‌شده برای این سرور VPN است.'):'VPN خاموش است. تنظیمات در اتصال بعدی استفاده می‌شوند.');
    const row=add(main,'div','rowx');
    const choices=[['1.1.1.1','Cloudflare'],['8.8.8.8','Google'],['9.9.9.9','Quad9'],['custom','آدرس دلخواه']];
    const supported=!!r.address&&r.protocol!=='other';
    if(!supported)choices.unshift(['keep','تنظیم خاص فعلی']);
    const provider=select(row,'ارائه‌دهنده',choices,!supported?'keep':choices.some(v=>v[0]===r.address)?r.address:'custom');
    const proto=select(row,'پروتکل',[['tcp','TCP'],['udp','UDP'],['doh','HTTPS (DoH)']],r.protocol==='other'?'tcp':r.protocol);
    const ip=field(row,'آدرس IPv4','input');ip.dir='ltr';ip.maxLength=15;
    ip.placeholder='1.1.1.1';ip.value=provider.value==='custom'?r.address:'';
    const why=hint(main,'');
    const apply=button(main,'بازبینی تغییر DNS',()=>{
     const value=provider.value==='custom'?ip.value.trim():provider.value;
     const parts=value.split('.');
     if(parts.length!==4||parts.some(i=>!/^(0|[1-9]\d{0,2})$/.test(i)||+i>255)||+parts[0]===0||+parts[0]===127||+parts[0]>=224){
      ip.setAttribute('aria-invalid','true');say('آدرس معتبر IPv4 وارد کنید.',true);ip.focus();return;
     }
     const values={};
     if(proto.value!==r.protocol)values.remote_dns_protocol=proto.value;
     if(value!==r.address||proto.value!==r.protocol){
      if(proto.value==='doh')values.remote_dns_doh='https://'+value+'/dns-query';
      else values.remote_dns=value;
     }
     return save('passwall2',r.section,values);
    },'primary');
    function update(){
     const keep=provider.value==='keep';
     ip.parentNode.hidden=provider.value!=='custom';
     ip.removeAttribute('aria-invalid');proto.disabled=apply.disabled=!editable||keep;
     why.textContent=keep?'برای حفظ آدرس یا پورت اختصاصی، از تنظیمات خود PassWall استفاده کنید.':
      (provider.value!=='custom'?'نشانی انتخابی ⁦'+provider.value+'⁩ • ':'')+
      (proto.value==='doh'?'سرور باید با همین IP گواهی معتبر و مسیر ‎/dns-query داشته باشد. ':'')+
      'اعمال تغییر، PassWall را دوباره راه‌اندازی می‌کند و ممکن است VPN لحظه‌ای قطع شود.';
    }
    provider.onchange=proto.onchange=update;
    ip.oninput=()=>ip.removeAttribute('aria-invalid');
    provider.disabled=ip.disabled=!editable;update();
    line(main);
   }else{hint(main,'PassWall 2 در دسترس نیست. فقط کش محلی قابل مدیریت است.');}
   label(main,'ظرفیت کش محلی');
   const row=add(main,'div','rowx');
   const size=field(row,'تعداد رکورد در dnsmasq','input');
   size.dir='ltr';size.inputMode='numeric';size.maxLength=4;size.value=s.size??'';size.placeholder='پیش‌فرض سیستم';
   size.oninput=()=>{size.value=size.value.replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)&15));size.removeAttribute('aria-invalid');};
   const applySize=button(row,'بازبینی ظرفیت',()=>{
    if(!/^(0|[1-9]\d{0,3})$/.test(size.value)||+size.value>4096){
     say('ظرفیت را بین ۰ و ۴۰۹۶ رکورد وارد کنید.',true);size.setAttribute('aria-invalid','true');size.focus();return;
    }
    return save('dhcp',s.section,+size.value===s.size?{}:{cachesize:size.value});
   });
   size.disabled=applySize.disabled=!editable;
   hint(main,'صفر کش محلی را خاموش می‌کند. ظرفیت بالاتر حافظهٔ بیشتری می‌گیرد. تغییر ظرفیت ممکن است DNS را لحظه‌ای قطع کند.');
   if(s.vpnCache)hint(main,'نسخهٔ PassWall ظرفیت جدید را در راه‌اندازی بعدی سرویس می‌گیرد. کش داخلی Xray مستقل است.');
   label(side,'وضعیت کش');
   const status=v=>!v?'شناسایی نشد':v.size===0?'خاموش':v.size==null?'پیش‌فرض':number(v.size)+' رکورد';
   item(side,'ظرفیت محلی',status(s.localCache));
   if(r)item(side,'ظرفیت PassWall',status(s.vpnCache));
   if(s.stats){
    const details=add(side,'details');add(details,'summary','','آمار نمونهٔ محلی');
    hint(details,'شمارنده‌های تجمعی dnsmasq اصلی هستند. آمار PassWall در این اعداد نمی‌آید.');
    for(const [k,name] of [['inserted','ورود به کش'],['evicted','حذف پیش از انقضا'],['forwarded','ارسال به بالادست'],['unanswered','بدون پاسخ']])item(details,name,number(s.stats[k]));
   }
   const clear=button(side,'پاک کردن کش DNS',()=>{
    if(!confirm('کش نمونه‌های فعال dnsmasq پاک شود؟ اولین درخواست‌ها ممکن است کندتر شوند. کش داخلی Xray تغییر نمی‌کند.'))return;
    return run(async()=>{
     const result=await flush();
     const ok=result.found>0&&result.found===result.flushed;
     say(ok?'درخواست پاک‌سازی برای '+number(result.flushed)+' نمونه ارسال شد.':'پاک‌سازی کامل تأیید نشد. وضعیت را تازه کنید.',!ok);
    });
   });
   clear.disabled=!editable||!s.found;
   line(side);
   label(side,'زمان پاسخ DNS');
   hint(side,'دو بار پیاپی www.cloudflare.com از مسیر فعلی مودم پرسیده می‌شود. پاسخ اول هم ممکن است از کش باشد.');
   const times=add(side,'div','dnsresult');times.hidden=true;times.setAttribute('role','status');
   const test=button(add(side,'div','rowx'),'آزمون DNS',()=>run(async()=>{
    times.hidden=false;times.textContent='در حال اندازه‌گیری…';
    try{
     const result=await measure();
     if(!result.ok)throw Error();
     times.textContent='';
     item(times,'درخواست اول',number(result.first)+' میلی‌ثانیه');
     item(times,'تکرار',number(result.second)+' میلی‌ثانیه');
    }catch(e){times.textContent='پاسخ کامل دریافت نشد. اتصال و دسترسی DNS را بررسی کنید.';}
   }));
   test.disabled=!writable;
   grid.oninput=grid.onchange=()=>{dirty=true;};
  }
  return {refresh};
 }
});
