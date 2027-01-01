'use strict';
'require baseclass';
'require rpc';

const read=rpc.declare({object:'x28.manager',method:'devices_status',reject:true,nobatch:true});
const write=rpc.declare({object:'x28.manager',method:'devices',params:['action','mac'],reject:true,nobatch:true});
const errors={
 busy:'تغییر دیگری در حال اجراست. کمی بعد دوباره تلاش کنید.',
 changed:'وضعیت این دستگاه تغییر کرده است. فهرست را تازه کنید.',
 driver:'درایور این نقطهٔ دسترسی فرمان قطع اتصال را نپذیرفت. می‌توانید اینترنت دستگاه را ببندید.',
 verify:'قطع اتصال تأیید نشد. ممکن است دستگاه بلافاصله دوباره وصل شده باشد.',
 firewall:'اعمال محدودیت تأیید نشد. پشتیبانی فایروال مودم از IPv4، IPv6 و فیلتر MAC را بررسی کنید.',
 limit:'برای بیش از ۲۴ دستگاه نمی‌توان هم‌زمان محدودیت گذاشت.',
 failed:'ارتباط یا مجوز مدیریت دستگاه‌ها را بررسی و فهرست را تازه کنید.'
};
return baseclass.extend({
 mount(host,{add,button,writable,ask}){
  host.classList.add('xm-devices');
  add(host,'style').textContent=`
   .xm .xd-stats{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0}
   .xm .xd-stats span{background:var(--panel);color:var(--sub);border-radius:8px;padding:6px 12px;font-size:13px}
   .xm .xd-stats span:first-child{background:var(--positive);color:var(--ok)}
   .xm .xd-line{display:grid;grid-template-columns:1fr 1fr 1fr auto;gap:14px;align-items:center;border-top:1px solid var(--line);padding:14px 0}
   .xm .xd-line>div{min-width:0}
   .xm .xd-line code{display:block;direction:ltr;text-align:right;font:13px/1.8 monospace;background:none;color:var(--sub);padding:0}
   .xm .xd-line .xd-pause,.xm .xd-bad{color:var(--danger)}
   .xm .xd-line .xd-allow{color:var(--ok);background:var(--positive);border-color:transparent}
   .xm .xd-line button{font-size:13px}
   .xm .xd-feedback:not(:empty){padding:10px 12px;background:var(--panel);border-radius:8px;margin:12px 0}
   .xm .xd-filter{width:100%;margin:0 0 12px}
   @container (max-width:850px){.xm .xd-line{grid-template-columns:1fr 1fr}.xm .xd-line .rowx{justify-content:end}}
   @container (max-width:520px){.xm .xd-line{gap:8px;grid-template-columns:minmax(0,1fr) auto}.xm .xd-line .rowx,.xm .xd-line .xd-kind{grid-column:1/-1}.xm .xd-line button{flex:1}.xm .xd-kind{display:flex;gap:8px;flex-wrap:wrap}}
  `;
  const bar=add(host,'div','spread');
  add(bar,'strong','','دستگاه‌های شبکهٔ محلی');
  const refreshBtn=button(bar,'تازه‌سازی دستگاه‌ها',()=>refresh());
  const stats=add(host,'div','xd-stats');
  const info=add(host,'div','muted');
  const feedback=add(host,'div','xd-feedback');feedback.setAttribute('role','status');
  const search=add(host,'input','xd-filter');search.type='search';search.placeholder='جست‌وجو با نام، IP یا MAC';search.setAttribute('aria-label','جست‌وجوی دستگاه');
  const list=add(host,'div');
  add(host,'div','muted','ثبت DHCP یا مشاهده در شبکه، اتصال فعلی را تضمین نمی‌کند. بستن اینترنت بر اساس MAC است و تا رفع محدودیت یا راه‌اندازی دوبارهٔ مودم باقی می‌ماند. دسترسی به پنل محلی حفظ می‌شود.');
  let rows=[],busy=false;
  function tell(text,bad=false){feedback.textContent=text;feedback.classList.toggle('xd-bad',bad);}
  function draw(){
   list.replaceChildren();
   const term=search.value.trim().toLowerCase();
   for(const item of rows){
    if(![item.name,item.ip,item.mac].some(v=>v&&v.toLowerCase().includes(term)))continue;
    const row=add(list,'div','xd-line');
    const who=add(row,'div');
    add(who,'strong','',item.name||'بدون نام').dir='auto';
    add(who,'div',item.paused?'xd-bad':'muted',item.paused?'اینترنت بسته است':item.ap?'متصل به وای‌فای':item.seen?'اخیراً دیده شده':'آخرین اطلاعات');
    const address=add(row,'div');
    add(address,'code','',item.ip||'—');add(address,'code','',item.mac);
    const kind=add(row,'div','xd-kind');
    add(kind,'div','',item.ap?(/^rai\d/.test(item.ap)?'وای‌فای ۵ گیگاهرتز':/^ra\d/.test(item.ap)?'وای‌فای ۲٫۴ گیگاهرتز':'وای‌فای'):item.seen?'شبکهٔ محلی':item.ip?'اجارهٔ DHCP':'محدودیت ثبت‌شده');
    if(item.ap)add(kind,'span','num',item.ap+(item.signal?' · '+item.signal+' dBm':''));
    const actions=add(row,'div','rowx');
    if(item.ap)button(actions,'قطع وای‌فای',()=>change(item,'kick'),'xd-pause').disabled=!writable;
    button(actions,item.paused?'باز کردن اینترنت':'بستن اینترنت',()=>change(item,item.paused?'allow':'pause'),item.paused?'xd-allow':'').disabled=!writable;
   }
   if(!list.childElementCount)add(list,'p','muted',term?'دستگاهی پیدا نشد.':'هنوز دستگاهی شناسایی نشده است.');
  }
  search.oninput=draw;
  async function change(item,action){
   if(busy||!writable)return;
   const [title,body,accept]={
    kick:['قطع اتصال وای‌فای','این دستگاه از وای‌فای جدا می‌شود و ممکن است با رمز ذخیره‌شده دوباره وصل شود. اگر دستگاه فعلی را انتخاب کرده باشید ارتباط شما با پنل قطع می‌شود.','قطع اتصال'],
    pause:['بستن اینترنت دستگاه','دسترسی اینترنت این MAC تا رفع محدودیت یا راه‌اندازی دوبارهٔ مودم متوقف می‌شود. اتصال به شبکهٔ محلی باقی می‌ماند.','بستن اینترنت'],
    allow:['رفع محدودیت دستگاه','محدودیت این دستگاه برداشته می‌شود. برنامهٔ خواب عمومی همچنان اجرا می‌شود.','باز کردن اینترنت']
   }[action];
   if(await ask(title,body,accept,{detail:[item.name,item.ip,item.mac].filter(Boolean).join(' · '),destructive:action!=='allow'}))await refresh(action,item.mac);
  }
  async function refresh(action,key){
   if(busy)return;
   busy=refreshBtn.disabled=list.inert=true;
   tell(action?'در حال اعمال درخواست…':'در حال خواندن فهرست…');
   try{
    let issue;
    if(action){
     const result=await write(action,key);
     if(!result?.ok)issue=result?.error||'failed';
    }
    const data=await read();
    if(!data||data.error)throw Error(data?.error||'failed');
    rows=Array.isArray(data.rows)?data.rows:[];
    stats.replaceChildren();
    for(const label of [rows.filter(r=>r.ap).length+' متصل به وای‌فای',rows.length+' دستگاه شناسایی‌شده',rows.filter(r=>r.paused).length+' محدودیت اینترنت'])add(stats,'span','',label);
    info.textContent=(data.sleep==='internet'?'توقف عمومی اینترنت فعال است. ':data.sleep==='wifi'?'خواب وای‌فای فعال است. ':'')+(data.incomplete?'فهرست اتصال بعضی رادیوها در دسترس نیست.':'');
    draw();
    tell(issue?(errors[issue]||errors.failed):({kick:'اتصال وای‌فای قطع شد.',pause:'اینترنت دستگاه بسته شد.',allow:'محدودیت دستگاه برداشته شد.'})[action]||'',!!issue);
   }catch(e){tell(errors[e.message]||errors.failed,true);}
   finally{busy=refreshBtn.disabled=list.inert=false;}
  }
  return {refresh,leave(){search.value='';}};
 }
});
