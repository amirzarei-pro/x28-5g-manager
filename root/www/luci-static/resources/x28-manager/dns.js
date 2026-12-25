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
  add(host,'style').textContent=`
.xm .dnsgrid{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:24px;margin-top:16px}
.xm .dnsgrid :is(section,aside,.daddr){min-width:0}
.xm .dnsgrid aside{background:var(--panel);padding:var(--gap);border-radius:var(--curve)}
.xm .dnsgrid label{display:grid;gap:5px;flex:1 1 150px;min-width:0;margin:0;color:inherit;font:inherit}
.xm .dnsgrid :is(input,select){width:100%;min-width:0}
.xm .dnsgrid .rowx{align-items:flex-end}
.xm .dnsgrid .recipe{flex-wrap:wrap;gap:6px}
.xm .dnsgrid .recipe strong{direction:rtl}
.xm .dnsresult .recipe:first-child{border:0}
.xm .dnsresult{background:var(--surface);padding:6px 12px;border-radius:var(--curve)}
.xm .dnsgrid summary{cursor:pointer;padding:10px 0;color:var(--pond)}
.xm .dnsgrid .dcount,.xm .dnsgrid .dindex{align-self:center;line-height:26px;min-width:26px;text-align:center;border-radius:6px;font-weight:700;color:var(--pond);background:var(--tint)}
.xm .dnsgrid .dmodes{display:flex;border-radius:var(--curve);background:var(--soft);padding:3px}
.xm .dmodes button{border:0;background:transparent;min-width:76px}
.xm .dmodes button[aria-pressed=true]{color:var(--pond);background:var(--paper);box-shadow:var(--shadow);font-weight:800}
.xm .dnsgrid section>.muted,.xm .dnsgrid aside>.rowx{margin-block:10px}
.xm .drows{border-block:1px solid var(--line)}
.xm .drows>.muted{padding-block:14px}
.xm .drow{display:flex;align-items:baseline;gap:9px;padding:9px 0}
.xm .drow+.drow{border-top:1px solid var(--line)}
.xm .daddr{flex:1}
.xm .daddr :is(input,bdi){font:600 16px/1.5 ui-monospace,monospace;text-align:right}
.xm .daddr bdi{display:block;overflow-wrap:anywhere;padding-inline:8px}
.xm .drow.long{flex-wrap:wrap}
.xm .drow.long .daddr{flex-basis:calc(100% - 42px)}
.xm .drow.long button:first-of-type{margin-inline-start:auto}
.xm .drow button,.xm .dcontrols .dadd{color:var(--pond);padding-inline:9px}
.xm .drow .dremove{color:var(--danger);border-color:transparent;background:transparent}
.xm .derror{font-size:13px;color:var(--danger)}
.xm .dpresets{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0}
.xm .dpresets button{background:var(--panel);border-color:var(--line);flex:auto;padding:6px 8px;font-size:13px;color:var(--pond)}
.xm .dpresets .num{margin-inline:6px;color:var(--sub)}
.xm .dnsgrid .dcontrols{margin-top:10px}
@container(max-width:840px){.xm .dnsgrid{grid-template-columns:1fr}}
@container(max-width:500px){
 .xm .drow{gap:4px}.xm .drow button{padding-inline:5px}
 .xm .daddr :is(input,bdi){font-size:14px;padding-inline:4px}
 .xm .dnsgrid aside label{flex-basis:190px}
 .xm .drow .dindex{display:none}
 .xm .dpresets{gap:5px}.xm .dpresets button{flex:1;padding-inline:4px;font-size:12px}
 .xm .dpresets .num{display:block;margin:0}
 .xm .dnsgrid .dcontrols .rowx{width:100%}.xm .dcontrols .primary{flex:auto}
}
`;
  const top=add(host,'div','spread');add(top,'div','labelx','DNS و کش');
  button(top,'تازه‌سازی وضعیت',()=>refresh(true));
  const note=add(host,'div','muted');note.setAttribute('role','status');
  const grid=add(host,'div','dnsgrid');
  let locked=false,serverDirty=false,cacheDirty=false;
  const say=(text,bad=false)=>{note.hidden=!text;note.textContent=text;note.style.color=bad?'var(--danger)':'';};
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
   if((serverDirty||cacheDirty)&&(!force||!confirm('تغییرات ثبت‌نشدهٔ این بخش کنار گذاشته شوند؟')))return;
   return run(async()=>{
    say('در حال خواندن تنظیمات…');
    const s=await read();
    if(!s||s.error||!s.section||!s.upstream)throw Error();
    grid.textContent='';serverDirty=cacheDirty=false;render(s);
    say(s.busy?'آزمایش یا تغییر شبکه در جریان است. بعد از پایان، وضعیت را تازه کنید.':
     !writable?'تنظیمات فقط خواندنی است.':'');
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
     const state=v=>[v.section,v.size,v.upstream?.mode,v.upstream?.servers,v.upstream?.automatic];
     if(latest.error||latest.busy||JSON.stringify(state(s))!==JSON.stringify(state(latest))){
      say('وضعیت مودم تغییر کرده است. وضعیت را تازه کنید.',true);return;
     }
     if(reset)await remove('dhcp',s.section,['server','noresolv']);
     else await stage('dhcp',s.section,values);
     if(values.cachesize!=null)cacheDirty=false;else serverDirty=false;
     say('تغییرات در انتظار تأیید LuCI است. برای اعمال Save & Apply و برای لغو Revert را بزنید.');
     try{
      await ui.changes.init();
      ui.changes.displayChanges();
     }catch(e){say('تغییر ثبت شد. برای بازبینی، صفحه را تازه کنید و تغییرات ذخیره‌نشدهٔ LuCI را باز کنید.',true);}
    });
   }
   const head=add(main,'div','spread'),heading=add(head,'div','rowx');
   label(heading,'سرورهای DNS');
   const total=add(heading,'span','dcount');
   const automatic=Array.isArray(up.automatic)?up.automatic:[];
   const stored=Array.isArray(up.servers)?up.servers:[];
   const special=up.mode!=='auto'&&(up.mode!=='manual'||!stored.length);
   const presets=[['Cloudflare','1.1.1.1'],['Google','8.8.8.8'],['Quad9','9.9.9.9']];
   const modes=add(head,'div','dmodes');
   modes.setAttribute('role','group');modes.setAttribute('aria-label','روش انتخاب سرور');
   const autoBtn=button(modes,'خودکار',()=>switchMode('auto'));
   const manualBtn=button(modes,'دستی',()=>switchMode('manual'));
   modes.hidden=special;
   const explanation=hint(main,'');
   const rows=add(main,'div','drows');
   const shortcuts=add(main,'div','dpresets');
   const controls=add(main,'div','spread dcontrols');
   const plus=button(controls,'افزودن سرور',()=>append(''),'dadd');
   const actions=add(controls,'div','rowx');
   const reset=button(actions,'لغو ویرایش',()=>{
    mode=up.mode;draft=initial.slice();draw();(mode==='manual'?manualBtn:autoBtn).focus();
   });
   const review=button(actions,'بازبینی تغییر DNS',submit,'primary');
   const initial=up.mode==='manual'?stored:automatic;
   let mode=up.mode,draft=initial.slice();
   const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
   const changed=()=>mode!==up.mode||mode==='manual'&&!same(draft,stored);
   function normalize(value){
    if(value.includes(':')){
     if(!/^[a-fA-F0-9:]+$/.test(value))return '';
     try{
      const v=new URL('http://['+value+']/').hostname.slice(1,-1);
      return /^(::($|1$|ffff:)|ff|fe[89ab])/.test(v)?'':v;
     }catch(e){return '';}
    }
    const parts=value.split('.');
    return parts.length===4&&parts.every(p=>/^(0|[1-9]\d{0,2})$/.test(p)&&+p<256)&&
     +parts[0]>0&&+parts[0]!==127&&+parts[0]<224?value:'';
   }
   function sync(){
    const modified=changed();
    serverDirty=modified||(!special&&mode==='auto'&&!same(draft,initial));
    reset.hidden=!serverDirty;
    review.hidden=!modified;
    review.disabled=!editable||!modified||(mode==='manual'&&!draft.length);
    explanation.textContent=special?'تنظیمات اختصاصی دارید. برای ویرایش قوانین از DHCP and DNS در LuCI استفاده کنید.':
     mode==='auto'?(up.mode==='manual'?'پس از تأیید، فهرست دستی حذف می‌شود و مودم DNS را از اتصال اینترنت می‌گیرد.':'آدرس‌ها از اتصال اینترنت دریافت شده‌اند. ویرایش، یک فهرست دستی می‌سازد.'):
     !draft.length?'حداقل یک سرور اضافه کنید یا حالت خودکار را انتخاب کنید.':
     modified?'پیش‌نویس دستی است. تا تأیید در LuCI، تنظیمات فعلی حفظ می‌شوند.':'برای ویرایش، آدرس هر سرور را تغییر دهید.';
   }
   function switchMode(next){
    if(next===mode||!editable||special)return;
    mode=next;
    if(next==='manual'&&!draft.length)draft.push('');
    draw();
   }
   function focusAt(index){
    const input=rows.querySelectorAll('input')[index];
    if(input){input.focus();input.select();}else plus.focus();
   }
   function editVisible(){
    if(!editable||special)return false;
    if(mode==='auto'){
     if(!same(draft,initial)&&!same(draft,automatic)&&!confirm('پیش‌نویس دستی با آدرس‌های خودکار جایگزین شود؟'))return false;
     draft=automatic.slice();mode='manual';
    }
    return true;
   }
   function append(value){
    if(!editVisible())return;
    let i=draft.indexOf(value);
    if(i<0){
     i=draft.indexOf('');
     if(i<0)i=draft.length;
     draft[i]=value;
    }
    draw();focusAt(i);
   }
   for(const [name,ip] of presets){
    const b=button(shortcuts,name,()=>append(ip));
    add(b,'span','num',ip);b.setAttribute('aria-label','افزودن '+name+' '+ip);b.disabled=!editable;
   }
   function draw(){
    rows.textContent='';
    const auto=mode==='auto';
    const list=special?[...stored,...(up.usesAuto?automatic:[])]:auto?automatic:draft;
    total.textContent=number(list.length);
    for(const b of [autoBtn,manualBtn]){
     b.setAttribute('aria-pressed',String(auto===(b===autoBtn)));b.disabled=!editable;
    }
    controls.hidden=shortcuts.hidden=special||!editable;
    if(!list.length)hint(rows,auto?'هنوز آدرسی از اتصال اینترنت دریافت نشده است.':special?'آدرس عمومی قابل نمایش نیست.':'فهرست دستی خالی است.');
    list.forEach((value,i)=>{
     const row=add(rows,'div',value.length>15?'drow long':'drow'),n=number(i+1);
     add(row,'span','dindex',n);
     const box=add(row,'div','daddr');
     if(auto||special||!editable){
      const address=add(box,'bdi','',value);
      address.dir='ltr';
     }else{
      const input=add(box,'input');
      input.dir='ltr';input.value=value;input.placeholder='IPv4 / IPv6';input.spellcheck=false;input.autocomplete='off';
      input.setAttribute('aria-label','آدرس سرور '+n);
      const err=add(box,'div','derror');err.setAttribute('role','alert');err.id='xm-dns-error-'+i;
      input.setAttribute('aria-describedby',err.id);
      input.oninput=()=>{
       for(const field of rows.querySelectorAll('[aria-invalid="true"]')){
        field.nextElementSibling.textContent='';field.removeAttribute('aria-invalid');
       }
       input.value=input.value.replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)&15));
       draft[i]=input.value.trim();sync();
      };
     }
     if(special||!editable)return;
     if(auto)button(row,'ویرایش',()=>{if(editVisible()){draw();focusAt(i);}},'dedit').setAttribute('aria-label','ویرایش سرور '+n);
     const del=button(row,'حذف',()=>{
      if(!editVisible())return;
      draft.splice(i,1);draw();focusAt(Math.min(i,draft.length-1));
     },'dremove');
     del.setAttribute('aria-label','حذف سرور '+n);
    });
    sync();
   }
   function submit(){
    if(special||!editable||!changed())return;
    if(mode==='auto')return save({},true);
    if(!draft.length)return;
    const inputs=rows.querySelectorAll('input'),values=draft.map(normalize);
    let invalid;
    inputs.forEach((input,i)=>{
     const value=values[i];
     const message=!value?'یک آدرس IPv4 یا IPv6 معتبر وارد کنید.':
      value===location.hostname.replace(/^\[|\]$/g,'')?'آدرس خود مودم را وارد نکنید.':
      values.indexOf(value)!==i?'این آدرس در ردیف '+number(values.indexOf(value)+1)+' وجود دارد.':'';
     input.nextElementSibling.textContent=message;
     input.setAttribute('aria-invalid',String(!!message));
     if(message&&!invalid)invalid=input;
    });
    if(invalid){invalid.focus();return;}
    if(up.mode==='manual'&&same(values,stored)){draft=values;draw();return;}
    return save({noresolv:'1',server:values});
   }
   draw();
   line(main);
   label(main,'کش محلی');
   const row=add(main,'div','rowx');
   const size=field(row,'تعداد رکورد در dnsmasq','input');
   size.dir='ltr';size.inputMode='numeric';size.maxLength=4;size.value=s.size??'';size.placeholder='پیش‌فرض سیستم';
   size.oninput=()=>{size.value=size.value.replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)&15));size.removeAttribute('aria-invalid');cacheDirty=size.value!==String(s.size??'');};
   const applySize=button(row,'بازبینی ظرفیت',()=>{
    if(!/^(0|[1-9]\d{0,3})$/.test(size.value)||+size.value>4096){
     say('ظرفیت را بین ۰ و ۴۰۹۶ رکورد وارد کنید.',true);size.setAttribute('aria-invalid','true');size.focus();return;
    }
    return save(+size.value===s.size?{}:{cachesize:size.value});
   });
   size.disabled=applySize.disabled=!editable;
   hint(main,'بین ۰ تا ۴۰۹۶ رکورد وارد کنید. صفر کش را خاموش می‌کند.');

   label(side,'وضعیت فعلی مودم');
   const status=v=>!v?'شناسایی نشد':v.size===0?'خاموش':v.size==null?'پیش‌فرض':number(v.size)+' رکورد';
   item(side,'ظرفیت محلی',status(s.localCache));
   item(side,'تنظیم فعلی',up.mode==='auto'?'خودکار':up.mode==='manual'?'دستی':'اختصاصی');
   hint(side,'درخواست‌هایی که به سرویس دیگری هدایت می‌شوند، کش جداگانه دارند.');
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
   hint(side,'آزمون از تنظیمات فعلی مودم استفاده می‌کند.');
   const site=select(add(side,'div','rowx'),'دامنهٔ آزمون',[['cloudflare','www.cloudflare.com'],['google','google.com'],['instagram','instagram.com']],'cloudflare');
   const times=add(side,'div','dnsresult');times.hidden=true;times.setAttribute('role','status');
   const test=button(site.parentNode.parentNode,'آزمون DNS',()=>run(async()=>{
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

  }
  return {refresh};
 }
});
