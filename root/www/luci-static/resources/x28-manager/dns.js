'use strict';
'require baseclass';
'require rpc';
'require ui';

const method=(name,params=[])=>rpc.declare({object:'x28.manager',method:name,params,reject:true,nobatch:true});
const read=method('dns_status'),measure=method('dns_test',['site']),flush=method('dns_flush');
const pending=rpc.declare({object:'uci',method:'changes',reject:true});
const stage=rpc.declare({object:'uci',method:'set',params:['config','section','values'],reject:true});

const remove=rpc.declare({object:'uci',method:'delete',params:['config','section','options'],reject:true});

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
    if(!s||s.error||!s.section||!s.upstream)throw Error();
    grid.textContent='';dirty=false;render(s);
    say(s.busy?'آزمایش یا تغییر شبکه در جریان است. بعد از پایان، وضعیت را تازه کنید.':
     !writable?'تنظیمات فقط خواندنی است.':'تغییرات را پیش از اعمال در پنجرهٔ LuCI بازبینی کنید.');
   });
  }
  function render(s){
   const main=add(grid,'section'),side=add(grid,'aside'),up=s.upstream;
   const editable=writable&&!s.busy;
   const line=box=>add(box,'div','line');
   function save(values,reset=false){
    if(!reset&&!Object.keys(values).length){say('مقدار جدید با تنظیمات فعلی یکسان است.');return;}
    if(!confirm((values.cachesize!=null?'فقط ظرفیت کش':'فقط تنظیمات سرور DNS')+' برای بازبینی به LuCI فرستاده شود؟ تا انتخاب Save & Apply اتصال تغییر نمی‌کند.'))return;
    return run(async()=>{
     const changes=(await pending()).changes;
     if(!changes||Object.values(changes).some(v=>v.length)){
      say('ابتدا تغییرات قبلی را در LuCI اعمال یا لغو کنید.',true);return;
     }
     const latest=await read();
     const state=v=>[v.section,v.size,v.upstream?.mode,v.upstream?.first,v.upstream?.second];
     if(latest.error||latest.busy||JSON.stringify(state(s))!==JSON.stringify(state(latest))){
      say('وضعیت مودم تغییر کرده است. وضعیت را تازه کنید.',true);return;
     }
     if(reset)await remove('dhcp',s.section,['server','noresolv']);
     else await stage('dhcp',s.section,values);
     dirty=false;
     say('تغییرات در انتظار تأیید LuCI است. برای اعمال Save & Apply و برای لغو Revert را بزنید.');
     try{
      await ui.changes.init();
      ui.changes.displayChanges();
     }catch(e){say('تغییر ثبت شد. برای بازبینی، صفحه را تازه کنید و تغییرات ذخیره‌نشدهٔ LuCI را باز کنید.',true);}
    });
   }
   label(main,'سرور DNS مودم');
   hint(main,'برای هر نام و نوع رکورد، مودم ابتدا کش را بررسی می‌کند. اگر پاسخ معتبر نداشت، از سرور بالادست می‌پرسد.');
   if(up.mode==='advanced'){
    hint(main,'تنظیمات اختصاصی شناسایی شد. برای حفظ قوانین فعلی، سرورها را در بخش DHCP and DNS در LuCI ویرایش کنید.');
   }else{
    const row=add(main,'div','rowx');
    const choices=[['auto','خودکار'],['1.1.1.1','Cloudflare'],['8.8.8.8','Google'],['9.9.9.9','Quad9'],['custom','دلخواه']];
    const selected=up.mode==='auto'?'auto':choices.some(v=>v[0]===up.first)?up.first:'custom';
    const provider=select(row,'ارائه‌دهنده',choices,selected);
    const address=(text,placeholder,value)=>{
     const input=field(row,text,'input');input.dir='ltr';input.maxLength=15;input.placeholder=placeholder;
     input.value=value||'';input.disabled=!editable;
     input.oninput=()=>{input.value=input.value.replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)&15));input.removeAttribute('aria-invalid');};
     return input;
    };
    const ip=address('آدرس IPv4','1.1.1.1',selected==='custom'?up.first:'');
    const extra=address('سرور دوم (اختیاری)','1.0.0.1',up.second);
    const why=hint(main,'');
    const apply=button(main,'بازبینی تغییر DNS',()=>{
     if(provider.value==='auto')return save({},up.mode==='manual');
     const first=provider.value==='custom'?ip.value.trim():provider.value;
     const second=extra.value.trim();
     for(const [box,value] of [[ip,first],[extra,second]]){
      if(box===extra&&!value)continue;
      const parts=value.split('.');
      if(parts.length!==4||parts.some(i=>!/^(0|[1-9]\d{0,2})$/.test(i)||+i>255)||+parts[0]===0||+parts[0]===127||+parts[0]>=224||value===location.hostname||box===extra&&value===first){
       box.setAttribute('aria-invalid','true');say('یک IPv4 معتبر و متفاوت از آدرس مودم و سرور دیگر وارد کنید.',true);box.focus();return;
      }
     }
     if(first===up.first&&second===(up.second||''))return save({});
     return save({noresolv:'1',server:second?[first,second]:[first]});
    },'primary');
    provider.onchange=()=>{
     ip.parentNode.hidden=provider.value!=='custom';extra.parentNode.hidden=provider.value==='auto';
     ip.removeAttribute('aria-invalid');extra.removeAttribute('aria-invalid');
     why.textContent=provider.value==='auto'?'از DNS دریافتی اتصال اینترنت استفاده می‌شود.':
      (provider.value==='custom'?'':'نشانی انتخابی ⁦'+provider.value+'⁩ • ')+'در حالت دستی فقط سرورهای این بخش برای درخواست‌های عمومی dnsmasq استفاده می‌شوند.';
    };
    provider.disabled=apply.disabled=!editable;provider.onchange();
   }
   line(main);
   label(main,'ظرفیت کش محلی');
   const row=add(main,'div','rowx');
   const size=field(row,'تعداد رکورد در dnsmasq','input');
   size.dir='ltr';size.inputMode='numeric';size.maxLength=4;size.value=s.size??'';size.placeholder='پیش‌فرض سیستم';
   size.oninput=()=>{size.value=size.value.replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)&15));size.removeAttribute('aria-invalid');};
   const applySize=button(row,'بازبینی ظرفیت',()=>{
    if(!/^(0|[1-9]\d{0,3})$/.test(size.value)||+size.value>4096){
     say('ظرفیت را بین ۰ و ۴۰۹۶ رکورد وارد کنید.',true);size.setAttribute('aria-invalid','true');size.focus();return;
    }
    return save(+size.value===s.size?{}:{cachesize:size.value});
   });
   size.disabled=applySize.disabled=!editable;
   hint(main,'صفر کش محلی را خاموش می‌کند. ظرفیت بالاتر حافظهٔ بیشتری می‌گیرد. تغییر ظرفیت ممکن است DNS را لحظه‌ای قطع کند.');
   hint(main,'این تنظیمات فقط برای سرویس اصلی مودم است. درخواست‌هایی که به سرویس دیگری هدایت می‌شوند، کش جداگانه دارند.');
   label(side,'وضعیت کش');
   const status=v=>!v?'شناسایی نشد':v.size===0?'خاموش':v.size==null?'پیش‌فرض':number(v.size)+' رکورد';
   item(side,'ظرفیت محلی',status(s.localCache));
   item(side,'تنظیم فعلی',up.mode==='auto'?'خودکار':up.mode==='manual'?'دستی':'اختصاصی');
   if(s.stats){
    const details=add(side,'details');add(details,'summary','','آمار نمونهٔ محلی');
    hint(details,'شمارنده‌های تجمعی سرویس اصلی از آخرین راه‌اندازی');
    for(const [k,name] of [['inserted','ورود به کش'],['evicted','حذف پیش از انقضا'],['forwarded','ارسال به بالادست'],['unanswered','بدون پاسخ']])item(details,name,number(s.stats[k]));
   }
   const clear=button(side,'پاک کردن کش DNS',()=>{
    if(!confirm('فقط کش اصلی مودم پاک شود؟ اولین درخواست‌ها ممکن است کندتر شوند.'))return;
    return run(async()=>{
     const result=await flush();
     const ok=result.found>0&&result.found===result.flushed;
     say(ok?'درخواست پاک‌سازی برای کش اصلی ارسال شد.':'پاک‌سازی کامل تأیید نشد. وضعیت را تازه کنید.',!ok);
    });
   });
   clear.disabled=!editable||!s.found;
   line(side);
   label(side,'زمان پاسخ DNS');
   hint(side,'نام دامنه دو بار از مسیر فعلی مودم پرسیده می‌شود. پاسخ سریع‌تر به‌تنهایی استفاده از کش اصلی را ثابت نمی‌کند.');
   const site=select(add(side,'div','rowx'),'دامنهٔ آزمون',[['cloudflare','www.cloudflare.com'],['google','google.com'],['instagram','instagram.com']],'cloudflare');
   const times=add(side,'div','dnsresult');times.hidden=true;times.setAttribute('role','status');
   const test=button(add(side,'div','rowx'),'آزمون DNS',()=>run(async()=>{
    times.hidden=false;times.textContent='در حال اندازه‌گیری…';
    try{
     const result=await measure(site.value);
     if(!result.ok)throw Error();
     times.textContent='';
     item(times,'درخواست اول',number(result.first)+' میلی‌ثانیه');
     item(times,'تکرار',number(result.second)+' میلی‌ثانیه');
    }catch(e){times.textContent='پاسخ کامل دریافت نشد. اتصال و دسترسی DNS را بررسی کنید.';}
   }));
   test.disabled=!writable;
   site.onchange=()=>{times.hidden=true;};
   main.oninput=main.onchange=()=>{dirty=true;};
  }
  return {refresh};
 }
});
