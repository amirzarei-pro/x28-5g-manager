'use strict';
'require baseclass';
'require rpc';

const read=rpc.declare({object:'x28.manager',method:'hours_status',reject:true,nobatch:true});
const save=rpc.declare({object:'x28.manager',method:'hours',params:['payload'],reject:true,nobatch:true});
const days=['یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه','شنبه'];
const errors={
 busy:'به‌دلیل تغییر دیگری در مودم، این نوبت اجرا نشد.',
 changed:'زمان یا برنامه تغییر کرده است. وضعیت را تازه کنید.',
 cron:'زمان‌بند سیستم در دسترس نیست. در System → Startup فعال بودن cron را بررسی کنید.',
 input:'ساعت شروع و پایان باید متفاوت باشد و حداقل یک روز را انتخاب کنید.',
 wifi:'تغییر وضعیت وای‌فای تأیید نشد. رابط‌های وای‌فای را از طریق کابل بررسی کنید.',
 uplink:'مودم برای دریافت اینترنت به وای‌فای متصل است. حالت توقف اینترنت را انتخاب کنید.',
 storage:'ذخیرهٔ برنامه انجام نشد. فضای آزاد مودم را بررسی کنید.',
 clock:'ابتدا تاریخ و ساعت مودم را تنظیم کنید.',
 firewall:'تنظیم فایروال تأیید نشد. فایروال و پشتیبانی IPv6 را بررسی کنید.',
 failed:'خواندن یا اعمال برنامه انجام نشد. وضعیت و دسترسی مدیریت را بررسی کنید.'
};
return baseclass.extend({
 mount(host,{add,button,ask,writable}){
  add(host,'style').textContent=`
   .xm .xh-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:14px 0}
   .xm .xh-box{padding:16px;border:1px solid var(--line);border-radius:10px;min-width:0}
   .xm .xh-box .muted{font-size:13px}
   .xm .xh-modes{display:grid;gap:8px;margin:14px 0}
   .xm .xh-modes button{display:grid;width:100%;text-align:right;gap:3px;white-space:normal;border-color:var(--line);padding:12px}
   .xm .xh-modes button[aria-pressed=true],.xm .xh-days button[aria-pressed=true]{background:var(--tint);color:var(--pond);border-color:var(--pond)}
   .xm .xh-times{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:12px 0}
   .xm .xh-times input{width:100%;margin-top:4px;direction:ltr;text-align:center;font:600 17px monospace;min-width:0}
   .xm .xh-days{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
   .xm .xh-days button{padding:6px 9px;font-size:13px;flex:1 0 auto}
   .xm .xh-state{background:var(--panel);border-radius:10px;padding:14px;margin:14px 0}
   .xm .xh-state .rowx{margin-top:10px}
   .xm .xh-bad,.xm button.xh-disable{color:var(--danger)}
   .xm .xh-notice{margin:10px 0;color:var(--caution)}
   .xm .xh-end{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
   .xm .xh-end .primary{flex:1 1 160px}
   @container(max-width:820px){.xm .xh-grid{grid-template-columns:1fr;gap:10px}}
   @container(max-width:460px){.xm .xh-box{padding:12px}.xm .xh-end button{width:100%}}
  `;
  const top=add(host,'div','spread');
  add(top,'strong','','برنامهٔ خواب شبانه');
  const reload=button(top,'تازه‌سازی برنامه',()=>refresh());
  const message=add(host,'div');message.setAttribute('role','status');
  const body=add(host,'div');
  let busy=false;
  function tell(text,bad=false){message.textContent=text;message.classList.toggle('xh-bad',bad);}
  function draw(data){
   body.replaceChildren();
   const cfg=data.settings||{start:'23:00',finish:'07:00',days:[6,0,1,2,3,4,5],mode:'internet'};
   const state=add(body,'div','xh-state');
   const head=add(state,'div','spread');
   add(head,'strong','',data.active?'در حال خواب':data.enabled?'برنامه فعال است':'برنامه خاموش است');
   const clock=add(head,'span','muted','ساعت مودم ');add(clock,'span','num',data.clock);
   if(data.enabled){
    const label=data.skipped?'نوبت لغوشده':data.active?'شروع نوبت فعلی':'شروع نوبت بعدی';
    const line=add(state,'div','',label+' · '+days[data.day]+' ');
    add(line,'span','num',data.date+'  '+cfg.start);
    add(line,'span','',cfg.mode==='wifi'?' · خاموشی وای‌فای':' · توقف اینترنت');
    const row=add(state,'div','rowx');
    if(!data.skipped||!data.started){
     const action=data.skipped?'resume':'skip';
     const text=data.skipped?'برگرداندن نوبت':data.active?'بیدار کردن الآن':'رد کردن نوبت بعدی';
     button(row,text,()=>confirmChange({action,date:data.date},text,data.skipped?'نوبت بعدی دوباره طبق برنامه اجرا می‌شود.':'این نوبت اجرا نمی‌شود. برنامهٔ روزهای دیگر تغییر نمی‌کند.')).disabled=!writable;
    }
    if(!data.cron)add(state,'div','xh-bad',errors.cron);
   }
   if(data.problem)add(state,'div','xh-bad',errors[data.problem]||errors.failed);
   const grid=add(body,'div','xh-grid');
   const options=add(grid,'div','xh-box'),period=add(grid,'div','xh-box');
   add(options,'strong','','در زمان خواب چه اتفاقی بیفتد؟');
   const modes=add(options,'div','xh-modes');
   let mode=cfg.mode;
   const choices=[['internet','توقف اینترنت دستگاه‌ها','وای‌فای و پنل محلی در دسترس می‌مانند. اینترنت دستگاه‌های شبکهٔ محلی متوقف می‌شود.'],
    ['wifi','خاموش کردن وای‌فای','اتصال بی‌سیم قطع می‌شود. اینترنت از کابل و دسترسی محلی با کابل باقی می‌ماند.']];
   for(const [key,label,desc] of choices){
    const b=button(modes,'',()=>{mode=key;sync();});
    b.setAttribute('aria-label',label);b.dataset.mode=key;
    add(b,'strong','',label);add(b,'span','muted',desc);
   }
   const tip=add(options,'div','muted');
   add(period,'strong','','ساعت خواب و بیداری');
   const times=add(period,'div','xh-times');
   function time(name,value){
    const wrap=add(times,'label','',name),input=add(wrap,'input');
    input.type='time';input.value=value;input.required=true;input.setAttribute('aria-label',name);input.onchange=sync;
    return input;
   }
   const start=time('شروع خواب',cfg.start),finish=time('بیداری',cfg.finish);
   const summary=add(period,'div','muted');
   const dayHead=add(period,'div','spread');
   add(dayHead,'strong','','روزهای شروع خواب');
   const selected=new Set(cfg.days);
   button(dayHead,'همهٔ روزها',()=>{days.forEach((_,i)=>selected.add(i));sync();});
   const week=add(period,'div','xh-days');
   for(const i of [6,0,1,2,3,4,5]){
    const b=button(week,days[i],()=>{if(selected.has(i))selected.delete(i);else selected.add(i);sync();});
    b.dataset.day=i;
   }
   add(period,'div','muted','برنامه با ساعت محلی مودم اجرا می‌شود. منطقهٔ زمانی و ساعت را در تنظیمات سیستم بررسی کنید.');
   const actions=add(body,'div','xh-end');
   const apply=button(actions,data.enabled?'ذخیرهٔ تغییرات':'فعال‌سازی برنامه',()=>{
    const p={action:'save',mode,start:start.value,finish:finish.value,days:[...selected]};
    if(!p.days.length||!p.start||!p.finish||p.start===p.finish)return tell(errors.input,true);
    confirmChange(p,'ذخیرهٔ برنامهٔ خواب',(mode==='wifi'?'در زمان خواب، وای‌فای قطع می‌شود. برای دسترسی زودتر به پنل، کابل شبکه لازم است.':'در زمان خواب، اینترنت همهٔ دستگاه‌های شبکهٔ محلی متوقف می‌شود.')+
     ' برنامه از ساعت شروع بعدی اجرا می‌شود.'+(data.active?' نوبت فعلی پایان می‌یابد.':''),p.start+' — '+p.finish+'\n'+p.days.map(d=>days[d]).join('، '));
   },'primary');
   if(data.enabled)button(actions,'غیرفعال کردن برنامه',()=>confirmChange({action:'disable'},'غیرفعال کردن برنامه','نوبت فعلی پایان می‌یابد و زمان‌بندی هفتگی حذف می‌شود. محدودیت‌های جداگانهٔ دستگاه‌ها حفظ می‌شوند.'),'xh-disable');
   function sync(){
    for(const b of modes.children)b.setAttribute('aria-pressed',mode===b.dataset.mode);
    for(const b of week.children)b.setAttribute('aria-pressed',selected.has(Number(b.dataset.day)));
    tip.textContent=mode==='wifi'?'در صورت استفاده از وای‌فای به‌عنوان منبع اینترنت، این حالت اجرا نمی‌شود.':'برای دوربین‌ها یا دستگاه‌هایی که شب به اینترنت نیاز دارند، زمان توقف را با دقت انتخاب کنید.';
    summary.textContent=!start.value||!finish.value||start.value===finish.value?'ساعت‌ها باید معتبر و متفاوت باشند.':start.value>finish.value?'بیداری در روز بعد است.':'بیداری در همان روز است.';
   }
   sync();
   if(!writable)for(const b of body.querySelectorAll('button,input'))b.disabled=true;
   add(body,'div','muted xh-notice','برق مودم و اتصال سیم‌کارت روشن می‌مانند تا بیداری خودکار ممکن باشد. هنگام تغییرات شبکه ممکن است یک نوبت اجرا نشود.');
  }
  async function confirmChange(p,title,text,detail){
   if(!busy&&writable&&await ask(title,text,'تأیید و اعمال',{detail,destructive:p.action==='disable'||p.mode==='wifi'}))await refresh(p);
  }
  async function refresh(p){
   if(busy)return;
   busy=reload.disabled=body.inert=true;
   tell(p?'در حال اعمال برنامه…':'در حال بررسی زمان‌بندی…');
   try{
    if(p){
     const answer=await save(JSON.stringify(p));
     if(!answer?.ok)throw Error(answer?.error||'failed');
    }
    const data=await read();
    if(!data||data.error)throw Error(data?.error||'failed');
    draw(data);
    tell(p?'درخواست اعمال شد.':'');
   }catch(e){tell(errors[e.message]||errors.failed,true);}
   finally{busy=reload.disabled=body.inert=false;}
  }
  return {refresh,leave(){}};
 }
});
