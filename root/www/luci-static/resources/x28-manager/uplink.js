'use strict';
'require baseclass';
'require x28-manager.diagnostics as diagnostics';
const read=diagnostics.declare({object:'x28.manager',method:'uplink_status',reject:true,nobatch:true});
const write=diagnostics.declare({object:'x28.manager',method:'uplink',params:['payload'],reject:true,nobatch:true});
const errors={
 busy:'مودم مشغول است. تغییرات باز یا آزمایش قبلی را تمام کنید.',profile:'شبکه را انتخاب و رمز ۸ تا ۶۳ بایتی را بررسی کنید.',
 layout:'چیدمان شبکه، نام رابط یا تنظیمات رادیو با این انتخاب سازگار نیست. وای‌فای خود مودم را انتخاب نکنید.',
 order:'دو یا سه منبع متفاوت انتخاب کنید.',limit:'حداکثر ۱۲ شبکه ذخیره می‌شود. یک مورد را حذف کنید.',
 verify:'هنوز مسیر انتخابی آماده نیست. وضعیت را تازه کنید و اینترنت را بررسی کنید.',active:'اول به منبع دیگری وصل شوید.',
 scan:'اسکن انجام نشد. دوباره تلاش کنید.',overlap:'بازهٔ IP ورودی با شبکهٔ داخلی یا ورودی دیگر مشترک است. تغییر را برگردانید.',
 unplug:'برای برگرداندن LAN 1 به شبکهٔ داخلی، ابتدا کابل ورودی را جدا کنید.',
 apply:'تنظیمات اعمال نشد. وضعیت بازگشت را بررسی کنید.',failed:'پاسخ مشخصی دریافت نشد. وضعیت را دوباره بررسی کنید.'
};
const names={sim:'سیم‌کارت',wire:'کابل LAN 1',wifi:'وای‌فای'};
const kinds={none:'باز',psk2:'WPA2',sae:'WPA3','sae-mixed':'WPA2/3','psk-mixed':'WPA/WPA2',unsupported:'ناسازگار'};
const list=a=>Array.isArray(a)?a:[];
return baseclass.extend({
 mount(host,{add,button,ask,cell,radio,applyRadio,show,canWrite,changed}){
  let state,locked=false,timer,selected,mode,order=[],chosen='',version=0;
  add(host,'style').textContent=`
   .xm .upl{display:grid;grid-template-columns:minmax(0,1.12fr) minmax(0,1fr);gap:26px;align-items:start}
   .xm .upl>div{min-width:0}.xm .upl h3{color:inherit;font:800 17px/1.6 XM,Tahoma;margin:0}
   .xm .uplan{border-inline-start:1px solid var(--line);padding-inline-start:24px}
   .xm .uchoose{margin:17px 0 10px}.xm .uchoose button,.xm .umodes button{display:flex;align-items:center;gap:10px}
   .xm .uchoose button{border:0;border-bottom:1px solid var(--line);border-radius:0;width:100%;text-align:right;padding:15px 10px;flex-wrap:wrap}
   .xm .uchoose button b{flex:1;white-space:nowrap}.xm .uchoose small{font-size:12px;color:var(--sub)}
   .xm .uchoose i{border:1px solid var(--edge);border-radius:50%;width:15px;height:15px;background:var(--paper)}
   .xm .uchoose [aria-pressed=true]{background:var(--tint);box-shadow:inset -3px 0 var(--pond)!important}
   .xm .uchoose [aria-pressed=true] i{border:5px solid var(--pond)}
   .xm .umodes{display:flex;background:var(--soft);border-radius:7px;padding:3px;gap:4px}
   .xm .umodes button{background:transparent;border:0;padding:3px 14px;transition:none!important}.xm .umodes [aria-pressed=true]{background:var(--brand);color:white}
   .xm .ufield{display:grid;grid-template-columns:90px minmax(0,1fr);align-items:center;gap:9px;margin:12px 0}
   .xm .upl select,.xm .upl input{min-width:0;width:100%}
   .xm .uinfo{background:var(--surface);color:var(--ink);padding:12px 18px;border-radius:7px;margin:0 0 20px;gap:9px}
   .xm .uinfo span{color:var(--ok)}.xm .uinfo button{background:transparent;color:var(--pond);border-color:var(--edge);font-size:12px;}
   .xm .upl .uline{border-top:1px solid var(--line);padding-top:18px;margin-top:20px}
   .xm .ures{max-height:215px;overflow:auto;margin:10px 0}.xm .ures button{border:0;border-bottom:1px solid var(--line);border-radius:0;display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;width:100%;padding:9px 4px}
   .xm .ures b,.xm .uform b{overflow-wrap:anywhere}.xm .ures small{font-size:12px;color:var(--sub)}
   .xm .uform{background:var(--panel);padding:14px;border-radius:6px;margin:10px 0}
   .xm .upl .rowx{margin-top:12px}.xm .upl .muted{margin:8px 0}.xm .uwarn{color:var(--danger);margin:12px 0}
   .xm .uprompt{background:var(--warn);border-inline-start:4px solid #ce5817;margin-bottom:15px;padding:14px}
   .xm .uprompt div{margin:8px 0}.xm .ustatus{color:var(--ok);margin-bottom:14px;overflow-wrap:anywhere}
   .xm .ustatus.bad{color:var(--danger)}.xm .upscan{max-width:130px!important}
   @container(max-width:850px){.xm .upl{grid-template-columns:minmax(0,1fr);gap:20px}.xm .uplan{border:0;border-top:1px solid var(--line);padding:18px 0 0}}
   @container(max-width:430px){.xm .ufield{grid-template-columns:minmax(0,1fr);gap:4px}.xm .uchoose button small{flex-basis:100%;padding-inline-start:25px}}
  `;
  const info=add(host,'div','uinfo spread'),live=add(info,'b','','در حال بررسی منبع اینترنت…'),status=add(info,'span');
  live.setAttribute('role','status');
  button(info,'بررسی وضعیت',()=>refresh(false));
  const notify=add(host,'div','ustatus');notify.setAttribute('role','status');
  const prompt=add(host,'div','uprompt');prompt.hidden=true;
  const layout=add(host,'div','upl'),main=add(layout,'div'),side=add(layout,'div','uplan');layout.hidden=true;
  const title=add(main,'div','spread');add(title,'h3','','انتخاب منبع');
  const modes=add(title,'div','umodes'),manual=button(modes,'دستی',()=>switchMode('manual')),auto=button(modes,'خودکار',()=>switchMode('auto'));
  const sources=add(main,'div','uchoose'),help=add(main,'div','muted'),warn=add(main,'div','uwarn');
  const apply=button(main,'آزمایش اتصال',()=>commit(),'primary');
  const release=button(main,'بازگرداندن LAN 1 به شبکهٔ داخلی',()=>commit(true));
  const header=add(side,'div','spread');add(header,'h3','','وای‌فای ورودی');
  const scans=add(header,'div','rowx');scans.style.marginTop='0';
  function option(sel,id,text){const o=add(sel,'option','',text);o.value=id;return o;}
  function field(parent,text,type='select'){
   const row=add(parent,'label','ufield');add(row,'span','',text);const el=add(row,type);el.setAttribute('aria-label',text);return el;
  }
  const band=add(scans,'select','upscan');band.dir='ltr';band.setAttribute('aria-label','باند جست‌وجو');
  option(band,'5g','5 GHz');option(band,'2g','2.4 GHz');
  const scanBtn=button(scans,'اسکن وای‌فای',scanWifi);
  const saved=field(side,'ذخیره‌شده');saved.onchange=()=>{chosen=saved.value;drawSources();};
  const actions=add(side,'div','rowx');
  const use=button(actions,'انتخاب وای‌فای',()=>chooseWifi());
  const forget=button(actions,'حذف شبکه',async()=>{
   const profile=chosen;
   if(profile&&await ask('حذف شبکهٔ وای‌فای','شبکه و رمز ذخیره‌شدهٔ آن حذف می‌شوند.','حذف شبکه',
    {detail:saved.selectedOptions[0]?.textContent,destructive:true}))await request({action:'forget',profile});
  });
  const hint=add(side,'div','muted','دریافت اینترنت و پخش وای‌فای روی یک باند، کانال مشترک دارند.');
  const results=add(side,'div','ures'),form=add(side,'div','uform');form.hidden=true;
  const ssid=add(form,'b');ssid.dir='auto';
  const password=field(form,'رمز وای‌فای','input');password.type='password';password.dir='ltr';password.autocomplete='new-password';password.maxLength=63;
  password.oninput=()=>password.removeAttribute('aria-invalid');
  const saveRow=add(form,'div','rowx');
  button(saveRow,'ذخیره و انتخاب',async()=>{
   if(!selected)return;
   if(selected.enc!=='none'){
    const bytes=new TextEncoder().encode(password.value).length;
    if(bytes<8||bytes>63){password.setAttribute('aria-invalid','true');say(errors.profile,true);password.focus();return;}
   }
   const r=await request({action:'save',wifi:{...selected,key:password.value}});
   if(r&&r.saved){clear();chosen=r.saved;saved.value=chosen;chooseWifi();say('شبکه ذخیره شد. برای اتصال، «آزمایش اتصال» را بزنید.');}
  },'primary');
  button(saveRow,'انصراف',()=>clear());
  const cellular=add(side,'div','uline'),top=add(cellular,'div','spread');
  add(top,'h3','','شبکهٔ سیم‌کارت');
  button(top,'اسکن اپراتورها',async()=>{
   if(await ask('جست‌وجوی اپراتورها','اسکن ممکن است اینترنت سیم‌کارت را تا چند دقیقه قطع کند.','شروع اسکن'))await request({action:'operators',confirm:true});
  });
  const opSummary=add(cellular,'div','muted'),op=field(cellular,'اپراتور'),rat=field(cellular,'حالت شبکه');
  for(const [k,n] of Object.entries({auto:'خودکار 4G / 5G','4g':'فقط 4G','5g':'فقط 5G',sa:'5G SA',nsa:'5G NSA',both:'بازنشانی NR',prefer:'اولویت 5G'}))option(rat,k,n);
  const tools=add(cellular,'div','rowx');
  button(tools,'آزمایش شبکهٔ موبایل',()=>applyRadio(op.value,rat.value));
  button(tools,'سلول‌ها و قفل LTE',()=>show(1));button(tools,'انتخاب باندها',()=>show(0));
  add(cellular,'div','muted','فهرست از آخرین اسکن است. اتصال به مجوز سیم‌کارت بستگی دارد. 5G NSA ممکن است جداگانه دیده نشود. تغییر رادیو، منبع اینترنت را عوض نمی‌کند.');
  function say(text,bad=false){
   notify.classList.toggle('bad',bad);notify.textContent=text;notify.hidden=!text;
   if(text)notify.scrollIntoView({block:'nearest'});
  }
  function clear(){password.removeAttribute('aria-invalid');password.value='';selected=null;form.hidden=true;}
  function chooseWifi(){
   if(mode==='manual')order=['wifi'];
   else order=['wifi',...order.filter(k=>k!=='wifi')];
   drawSources();apply.scrollIntoView({block:'nearest'});
  }
  function switchMode(m){
   if(mode===m)return;
   mode=m;order=m==='manual'?[order[0]]:order[0]==='sim'?['wire','sim']:[order[0],'sim'];
   drawSources();
  }
  function drawSources(){
   sources.textContent='';
   manual.setAttribute('aria-pressed',mode==='manual');auto.setAttribute('aria-pressed',mode==='auto');
   if(mode==='manual'){
    for(const k of Object.keys(names)){
     const row=button(sources,'',()=>{order=[k];drawSources();sources.children[Object.keys(names).indexOf(k)].focus({preventScroll:true});});
     row.setAttribute('aria-pressed',order[0]===k);add(row,'i');add(row,'b','',names[k]);
     add(row,'small','',k===state.active?'● فعال':k==='wire'?(state.carrier?'کابل وصل است':'کابل وصل نیست'):k==='wifi'?(chosen?saved.selectedOptions[0]?.textContent:'شبکه را انتخاب کنید'):radio().operator||'شبکهٔ موبایل');
    }
   }else{
    ['اولویت اول','اولویت دوم','اولویت سوم'].forEach((label,i)=>{
     const sel=field(sources,label);
     if(i===2)option(sel,'','استفاده نشود');
     for(const k of Object.keys(names))option(sel,k,names[k]);
     sel.value=order[i]||'';
     sel.onchange=()=>{
      const index=order.indexOf(sel.value),prev=order[i];
      if(index>=0)order[index]=prev||Object.keys(names).find(k=>!order.includes(k));
      order[i]=sel.value;order=order.filter(Boolean);drawSources();sources.querySelectorAll('select')[i].focus({preventScroll:true});
     };
    });
   }
   help.textContent=mode==='manual'?'اگر این منبع قطع شود، مودم سراغ منبع دیگری نمی‌رود.':'هر ۳۰ ثانیه دسترسی اینترنت بررسی می‌شود. در صورت اختلال، مودم سراغ منبع بعدی می‌رود و پس از پایداری مسیر بالاتر برمی‌گردد. سیم‌کارت در فهرست می‌تواند مصرف داشته باشد.';
   const missing=order.includes('wifi')&&!chosen;
   warn.textContent=[missing?'یک وای‌فای ورودی را اسکن و ذخیره کنید.':'',order.includes('wire')?'LAN 1 ورودی DHCP می‌شود. مدیریت مودم را از وای‌فای یا پورت دیگری انجام دهید.':'',state.reserved&&!order.includes('wire')?'LAN 1 جدا می‌ماند تا کابل ورودی را جدا و پورت را آزاد کنید.':''].filter(Boolean).join(' ');
   warn.hidden=!warn.textContent;
   apply.disabled=missing||!canWrite();
   release.hidden=!state.reserved||order.includes('wire');release.disabled=state.carrier;
   use.disabled=!chosen;forget.disabled=!chosen||chosen===state.profile;
  }
  function draw(reset){
   layout.hidden=false;
   const trial=state.trial,scanning=state.scan==='running';
   live.textContent='منبع فعال  ·  '+(names[state.active]||'بدون مسیر');
   status.textContent=(state.mode==='auto'?'خودکار':'دستی')+'  ·  '+(state.links?.[state.active]||'بدون آدرس');
   layout.inert=!!trial||scanning||locked;
   prompt.hidden=!trial&&!scanning;prompt.textContent='';
   if(trial){
    add(prompt,'b','',state.stage==='conflict'?'تنظیمات از جای دیگری تغییر کرده است. بازگشت متوقف شد.':'آزمایش اتصال  ·  '+trial.remain+' ثانیه تا بازگشت');
    add(prompt,'div','',state.overlap?errors.overlap:'اینترنت و دسترسی به پنل را بررسی کنید. اگر LAN 1 قبلاً داخلی بوده، پیش از بازگشت کابل ورودی را جدا کنید.');
    const row=add(prompt,'div','rowx');
    button(row,'اتصال را تأیید می‌کنم',()=>request({action:'keep',id:trial.id}),'primary').disabled=state.stage!=='ready'||state.overlap||!state.links?.[state.active];
    button(row,'بازگشت به منبع قبلی',()=>request({action:'undo',id:trial.id}));
   }else if(scanning)add(prompt,'b','','در حال جست‌وجوی اپراتورها… اتصال سیم‌کارت ممکن است موقتاً قطع شود.');
   if(reset||!order.length){mode=state.mode;order=state.order.slice();chosen=state.profile||'';}
   saved.textContent='';option(saved,'','انتخاب شبکه…');
   for(const p of list(state.profiles))option(saved,p.id,p.ssid+' · '+(p.band==='5g'?'5':'2.4')+' GHz · کانال '+p.channel);
   saved.value=chosen;chosen=saved.value;
   const cur=cell(),selectedOp=reset?cur.plmn:op.value;
   op.textContent='';option(op,'','انتخاب خودکار');
   const seen=new Set();
   for(const row of list(state.operators)){
    const key=row.code+'/'+row.act;
    if(seen.has(key))continue;
    seen.add(key);
    const n=({'7':'4G','12':'5G','13':'5G','2':'3G','0':'2G'})[row.act]||'—';
    const text=({'1':'در دسترس','2':'فعلی در اسکن','3':'غیرمجاز'})[row.status]||'نامشخص';
    option(op,row.code,[row.name||row.code,n,text].join(' · ')).disabled=!['1','2'].includes(row.status)||['2G','3G'].includes(n);
   }
   if(cur.plmn&&![...op.options].some(o=>o.value===cur.plmn))option(op,cur.plmn,cur.plmn);
   op.value=selectedOp||'';if(op.selectedIndex<0)op.value='';
   if(reset)rat.value=cur.mode||'auto';
   opSummary.textContent=(radio().operator?'اپراتور فعلی '+radio().operator+'  ·  ':'')+(state.scan==='failed'?'اسکن ناموفق بود. نتایج قبلی نمایش داده می‌شود.':list(state.operators).length+' نتیجه در آخرین اسکن');
   drawSources();
  }
  function again(){
   clearTimeout(timer);
   if(state?.trial||state?.scan==='running')timer=setTimeout(()=>{if(!host.hidden&&!document.hidden)refresh(false);else if(!host.hidden)again();},3000);
  }
  async function refresh(reset=true){
   if(locked||host.hidden)return;
   locked=true;
   try{
    const s=await read();if(!s||s.error)throw Error(s?.error);
    const finished=!!state?.trial&&!s.trial;
    state=s;locked=false;draw(reset||finished);again();
    if(finished){changed();say(s.stage==='restored'?'تنظیمات قبلی بازگردانده شد.':'وضعیت به‌روز شد.');}
   }catch(e){live.textContent='وضعیت منبع نامشخص است';status.textContent='';layout.inert=true;say('وضعیت دریافت نشد. اتصال به مودم را بررسی کنید و «بررسی وضعیت» را بزنید.',true);if(state?.trial||state?.scan==='running')again();}finally{locked=false;}
  }
  async function request(input){
   if(locked||!canWrite())return;
   locked=true;layout.inert=prompt.inert=true;
   if(input.action!=='scan')say(input.action==='save'?'در حال ذخیرهٔ شبکه…':'در حال ارسال درخواست…');
   try{
    const res=await write(JSON.stringify(input));
    if(!res||res.error)throw Error(res?.error);
    if(res.applying||res.scanning){
     say('درخواست ثبت شد. اگر ارتباط قطع شد، پس از اتصال دوباره این تب را باز کنید.');
     clearTimeout(timer);timer=setTimeout(()=>refresh(true),1600);
    }else if(res.mode){say('');state=res;locked=false;draw(input.action==='keep');again();if(input.action==='keep'){changed();say('منبع اینترنت ذخیره شد.');}}
    return res;
   }catch(e){say(errors[e.message]||errors.failed,true);again();}
   finally{locked=false;layout.inert=!!state?.trial||state?.scan==='running';prompt.inert=false;}
  }
  async function scanWifi(){
   const seq=++version,b=band.value;
   clear();results.textContent='';scanBtn.disabled=true;
   try{
    for(let i=0;i<2;i++){
     hint.textContent='جست‌وجوی شبکه‌ها روی باند انتخابی…';
     const data=await request({action:'scan',band:b});
     if(seq!==version||host.hidden)return;if(!data){hint.textContent='جست‌وجو انجام نشد.';return;}
     const rows=list(data.results);
     if(rows.length||i){
      hint.textContent=rows.length?rows.length+' شبکه پیدا شد. شبکهٔ ورودی را انتخاب کنید.':'شبکه‌ای پیدا نشد. باند دیگر را هم بررسی کنید.';
      for(const p of rows){
       const row=button(results,'',()=>{
        clear();selected=p;form.hidden=false;ssid.textContent=p.ssid;
        password.parentNode.hidden=p.enc==='none';if(p.enc!=='none')password.focus();
       });
       row.disabled=p.enc==='unsupported';
       add(row,'b','',p.ssid).dir='auto';add(row,'small','num',p.signal+' dBm · کانال '+p.channel+' · '+kinds[p.enc]);
      }
      return;
     }
     await new Promise(r=>setTimeout(r,b==='5g'?18000:11000));
     if(seq!==version||host.hidden)return;if(document.hidden){hint.textContent='برای دیدن نتایج دوباره اسکن کنید.';return;}
    }
   }finally{if(seq===version)scanBtn.disabled=false;}
  }
  band.onchange=()=>{version++;clear();results.textContent='';hint.textContent='';scanBtn.disabled=false;};
  async function commit(free=false){
   const wire=order.includes('wire')&&!state.reserved;
   const lines=[order.map(k=>names[k]).join(' ← '),'این تغییر ممکن است اتصال را لحظه‌ای قطع کند. ۱۵۰ ثانیه برای تأیید فرصت دارید.'];
   if(wire)lines.push('ابتدا از LAN 1 جدا شوید. پس از جدا شدن این پورت از شبکهٔ داخلی، کابل اینترنت را وصل کنید. قبل از بازگشت، کابل ورودی را بکشید.');
   if(order.includes('wifi'))lines.push('کانال وای‌فای تغییر می‌کند و ممکن است هر دو باند موقتاً قطع شوند.');
   if(mode==='auto'||order[0]!=='sim')lines.push('این حالت برای IPv4 است. مسیر پیش‌فرض IPv6 سیم‌کارت غیرفعال می‌شود.');
   if(free)lines.push('LAN 1 دوباره به شبکهٔ داخلی اضافه می‌شود.');
   const input={action:'apply',mode,order:[...order],profile:chosen,release:free,takePort:wire,confirm:true};
   if(await ask('تغییر منبع اینترنت',lines.slice(1).join('\n'),'شروع آزمایش',{detail:lines[0]}))await request(input);
  }
  return {refresh,leave(){clearTimeout(timer);version++;clear();if(scanBtn.disabled)hint.textContent='';scanBtn.disabled=false;},busy:()=>locked};
 }
});
