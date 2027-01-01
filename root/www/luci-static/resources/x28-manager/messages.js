'use strict';
'require baseclass';
'require fs';
'require x28-manager.diagnostics as diagnostics';

const request=diagnostics.declare({object:'x28.manager',method:'ussd',params:['code','token'],reject:true});
function digits(s){
 return s.replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)&15));
}
function dialable(n){return /^\+?[0-9]{3,20}$/.test(n);}
function key(n){return /^(?:\+98|0098|0)9\d{9}$/.test(n)?'+98'+n.slice(-10):n;}
function moment(t){
 return new Date(t*1000).toLocaleString('fa-IR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
}
async function sms(args){
 const r=await fs.exec('/usr/sbin/x28-sms',args);
 let obj;
 try{obj=JSON.parse(r.stdout);}catch(e){throw Error('unknown');}
 if(r.code!==0||!obj||obj.error)throw Error(obj&&obj.error||'unknown');
 return obj;
}
function decode(raw){
 if(!raw||raw.length>2048||!/^(?:[0-9a-f]{2})+$/i.test(raw))return '';
 const bytes=s=>Uint8Array.from(s.match(/../g),n=>parseInt(n,16));
 function decodeBytes(b){
  const utf16=(b.length%2===0&&((b[0]===254&&b[1]===255)||(b[0]===255&&b[1]===254)||
    (b.length>=4&&[0,6].includes(b[0])&&[0,6].includes(b[2]))));
  const enc=utf16?(b[0]===255?'utf-16le':'utf-16be'):'utf-8';
  try{return new TextDecoder(enc,{fatal:true}).decode(b).replace(/\0+$/g,'');}catch(e){return '';}
 }
 const v=decodeBytes(bytes(raw));
 if(/^(?:00|06|feff)(?:[a-f0-9]{2})+$/i.test(v)&&v.length%4===0&&v.length>=8){
  const t=decodeBytes(bytes(v));if(t)return t;
 }
 return v;
}
return baseclass.extend({
 mount:function(host,helpers){
  const {add,button,ask,canWrite}=helpers;
  add(host,'style').textContent=`
  .xm .mail{display:grid;grid-template-columns:minmax(200px,30%) minmax(0,1fr);border:1px solid var(--line);margin-top:16px;border-radius:6px;overflow:hidden}
  .xm .threads{border-left:1px solid var(--line);background:var(--panel);max-height:475px;overflow:auto}
  .xm .threads button{display:block;width:100%;text-align:right;border:0;border-bottom:1px solid var(--line);padding:13px 15px;border-radius:0}
  .xm .threads .picked{background:var(--tint);box-shadow:inset -4px 0 var(--pond)!important}
  .xm .threads small,.xm .bubble small{font-size:11px;color:var(--sub)}.xm .tease{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--sub);font-size:13px}
  .xm .letter{min-width:0;padding:15px;display:flex;flex-direction:column;gap:10px}
  .xm .letter input{flex:1;min-width:135px;direction:ltr;text-align:left}
  .xm .letter textarea{font:14px/1.8 XM,Tahoma,sans-serif;border:1px solid var(--edge);width:100%;min-height:76px;resize:vertical;color:var(--ink);padding:10px;background:var(--paper);box-shadow:none;margin:0;border-radius:5px}
  .xm .stream{height:239px;overflow:auto;padding:10px;background:var(--panel);border-radius:5px;display:flex;flex-direction:column;gap:10px;align-items:flex-start}
  .xm .bubble{white-space:pre-wrap;overflow-wrap:anywhere;background:var(--soft);max-width:89%;padding:9px 14px;border-radius:11px 2px 11px 11px}
  .xm .bubble.out{background:var(--positive);align-self:flex-end;border-radius:2px 11px 11px 11px}.xm .bubble.failed{background:var(--negative)}
  .xm .bubble small{display:block;margin-top:4px}.xm .mailEmpty{padding:25px;text-align:center;color:var(--sub);margin:auto}
  .xm .replyBox{margin-top:16px;background:var(--surface);color:var(--ink);padding:22px;border-radius:6px}
  .xm .replyBox input{color:var(--ink);font:bold 20px monospace;letter-spacing:2px;min-width:120px;flex:1;direction:ltr;text-align:left}
  .xm .replyBox .answer{white-space:pre-wrap;overflow-wrap:anywhere;color:var(--ok);margin:14px 0 0;font-size:16px}
  .xm .mailNote{padding:8px 0;color:var(--pond);font-size:13px}.xm .mailNote.problem{color:var(--danger)}
  .xm .codeWrap{max-width:610px;margin:22px auto}.xm .codeWrap .muted{margin-top:14px}
  @container(max-width:690px){.xm .mail{grid-template-columns:minmax(0,1fr)}.xm .threads{max-height:158px;border:0;border-bottom:1px solid var(--line)}.xm .threads button{padding:7px 13px}.xm .letter,.xm .replyBox{padding:11px}.xm .stream{height:210px}.xm .mailtools button{padding:6px 10px;font-size:13px}}
  `;
  let active=true,section='sms',fetching=false,sending=false,executing=false,selection='',groups=new Map(),limit=30,replyToken='',lastRead=0;
  const top=add(host,'div','spread'),nav=add(top,'div','rowx mailtools');
  const tabSMS=button(nav,'پیامک‌ها',()=>switchTo('sms'),'on');
  const tabCode=button(nav,'کد USSD',()=>switchTo('code'));
  const reload=button(top,'دریافت پیام‌ها',()=>sync(true));
  const feedback=add(host,'div','mailNote');feedback.setAttribute('role','status');
  function note(t,bad=false){feedback.className='mailNote'+(bad?' problem':'');feedback.textContent=t;}
  const box=add(host,'div','mail'),side=add(box,'div','threads'),letter=add(box,'div','letter');
  const line=add(letter,'div','rowx');add(line,'label','','گیرنده').htmlFor='xm-to';
  const to=add(line,'input');to.type='tel';to.maxLength=24;to.autocomplete='off';to.placeholder='09… / +98…';to.id='xm-to';
  const stream=add(letter,'div','stream');
  const text=add(letter,'textarea');text.dir='auto';text.maxLength=1530;text.placeholder='پیام خود را بنویسید…';text.setAttribute('aria-label','متن پیام');text.autocomplete='off';
  const bottom=add(letter,'div','spread'),count=add(bottom,'span','muted');
  const send=button(bottom,'ارسال پیامک',sendSMS,'primary');
  const hint=add(host,'div','muted','پیام‌های دریافتی و ارسالی روی مودم نگهداری می‌شوند. پیام‌های بلند ممکن است چند پیامک حساب شوند.');
  const codeWrap=add(host,'div','codeWrap');codeWrap.hidden=true;
  add(codeWrap,'div','labelx','خدمات سیم‌کارت • آزمایشی');
  add(codeWrap,'div','muted','کد اپراتور را از ستاره تا مربع وارد کنید. بعضی کدها باعث خرید بسته یا تغییر سرویس می‌شوند.');
  const terminal=add(codeWrap,'div','replyBox'),row=add(terminal,'div','rowx');
  const input=add(row,'input');input.type='tel';input.maxLength=64;input.placeholder='*…#';input.autocomplete='off';input.setAttribute('aria-label','کد یا پاسخ USSD');
  const run=button(row,'اجرای کد',runCode,'primary');
  const answer=add(terminal,'div','answer','پاسخ اپراتور اینجا نمایش داده می‌شود.');answer.dir='auto';answer.setAttribute('role','status');
  const help=add(codeWrap,'div','muted','فقط پس از تأیید شما درخواست به اپراتور فرستاده می‌شود.');
  const normalize=()=>digits(to.value).replace(/[ ()-]/g,'');
  function update(){
   count.textContent=text.value.length?text.value.length.toLocaleString('fa-IR')+' واحد متنی':'پیام جدید';
   send.disabled=!canWrite()||sending||executing||!dialable(normalize())||!text.value.trim();
   run.disabled=!canWrite()||executing||sending||!input.value.trim();
   reload.disabled=fetching||sending;to.disabled=text.disabled=sending;input.disabled=executing;
  }
  const issue=add(line,'span','mailNote problem');issue.hidden=true;issue.id='xm-dial-help';
  to.setAttribute('aria-describedby',issue.id);
  to.onblur=()=>{
   issue.hidden=!to.value.trim()||dialable(normalize());
   issue.textContent=issue.hidden?'':'شماره را با ۳ تا ۲۰ رقم و در صورت نیاز با پیش‌شمارهٔ کشور وارد کنید.';
   to.setAttribute('aria-invalid',!issue.hidden);
  };
  text.oninput=update;input.oninput=update;
  to.oninput=()=>{
   issue.hidden=true;to.removeAttribute('aria-invalid');
   const next=key(normalize()),redraw=groups.has(selection)||groups.has(next)||!selection!==!next;
   selection=next;limit=30;if(redraw)draw(true);update();
  };
  async function choose(k){
   if(sending)return;
   if(text.value&&k!==selection&&!await ask('تغییر گفت‌وگو','متن ارسال‌نشدهٔ این گفت‌وگو پاک می‌شود.','پاک کردن متن',{destructive:true}))return;
   if(k&&!groups.has(k))return;
   if(k!==selection)text.value='';
   issue.hidden=true;to.removeAttribute('aria-invalid');selection=k;to.value=k?groups.get(k).number:'';limit=30;draw(true);update();
   if(!k)to.focus();else text.focus();
  }
  function draw(end){
   const prev=side.scrollTop,focus=side.contains(document.activeElement)?document.activeElement.dataset.key:null;side.textContent='';
   button(side,'＋ پیام جدید',()=>choose(''),selection?'':'picked').dataset.key='';
   if(!groups.size)add(side,'div','mailEmpty','گفت‌وگویی نیست');
   for(const [k,t] of groups){
    const b=button(side,'',()=>choose(k),selection===k?'picked':''),last=t.msgs[t.msgs.length-1];
    b.dataset.key=k;b.setAttribute('aria-pressed',selection===k);const title=add(b,'div','spread');add(title,'strong','num',t.number);add(title,'small','',moment(last.time));
    add(b,'div','tease',(last.dir==='out'?'شما • ':'')+last.text).dir='auto';
   }
   if(focus!=null)Array.from(side.children).find(b=>b.dataset.key===focus)?.focus({preventScroll:true});
   side.scrollTop=prev;
   const messages=groups.get(selection)?.msgs||[];
   const oldHeight=stream.scrollHeight,oldTop=stream.scrollTop;
   stream.textContent='';
   if(!messages.length)add(stream,'div','mailEmpty',selection?'برای این شماره پیامی ثبت نشده است.':'یک گفت‌وگو را انتخاب کنید یا شماره بنویسید.');
   if(messages.length>limit)button(stream,'پیام‌های قدیمی‌تر',()=>{limit+=30;draw(false);});
   for(const m of messages.slice(-limit)){
    const sent=m.dir==='out',failed=m.status==='failed';
    const b=add(stream,'div','bubble'+(sent?' out':'')+(failed?' failed':''));
    add(b,'div','',m.text).dir='auto';
    add(b,'small','',moment(m.time)+' • '+(failed?'ارسال ناموفق':sent?'ارسال‌شده':m.complete===false?'ناقص':'دریافتی'));
   }
   stream.scrollTop=end?stream.scrollHeight:oldTop+stream.scrollHeight-oldHeight;
  }
  async function sync(force){
   if(!active||section!=='sms'||fetching||sending||executing||document.hidden||(!force&&Date.now()-lastRead<30000))return;
   lastRead=Date.now();fetching=true;if(force)note('در حال دریافت پیام‌ها…');update();
   try{
    const a=await sms(['list']);if(!Array.isArray(a))throw Error();
    if(section!=='sms'||!active)return;
    const sorted=a.filter(m=>m&&typeof m.number==='string'&&typeof m.text==='string').sort((a,b)=>b.time-a.time);
    const g=new Map();
    for(const m of sorted){
     const k=key(m.number);
     if(!g.has(k))g.set(k,{number:m.number,msgs:[]});
     g.get(k).msgs.push(m);
    }
    for(const t of g.values())t.msgs.reverse();
    const end=stream.scrollHeight-stream.scrollTop-stream.clientHeight<36;
    groups=g;draw(end);
    if(force)note(sorted.length.toLocaleString('fa-IR')+' پیام روی مودم');
   }catch(e){diagnostics.record('sms_list','failed');note('صندوق پیامک در دسترس نیست. دسترسی Telephony را بررسی کنید.',true);}
   finally{fetching=false;update();}
  }
  async function sendSMS(){
   const n=normalize(),body=text.value;
   if(sending||send.disabled||!dialable(n)||!body.trim()||!canWrite())return;
   if(!await ask('ارسال پیامک','هزینهٔ ارسال به شمارهٔ ⁦'+n+'⁩ از سیم‌کارت کسر می‌شود.','تأیید و ارسال',{detail:body}))return;
   if(sending||!canWrite()||send.disabled||n!==normalize()||body!==text.value)return;
   sending=true;update();note('در حال ارسال…');
   try{
    const r=await sms(['send',n,body]);if(!r.ok)throw Error();
    text.value='';selection=key(n);note('مودم پیام را پذیرفت. تحویل به گیرنده هنوز مشخص نیست.');
   }catch(e){
    diagnostics.record('sms_send','failed');
    note(/rate limit/.test(e.message)?'سقف ارسال ساعتی مودم پر شده است.':/too long/.test(e.message)?'پیام برای ارسال طولانی است.':'ارسال تأیید نشد. پیش از تلاش مجدد، پیام‌های ارسالی را بررسی کنید.',true);
   }finally{sending=false;update();await syncSilent();}
  }
  async function syncSilent(){lastRead=0;await sync(false);}
  async function runCode(){
   if(executing||run.disabled||!canWrite())return;
   const code=digits(input.value.trim());
   if(replyToken?!/^\d{1,12}$/.test(code):!/^\*(?=[\d*]*\d)[\d*]+#$/.test(code)){
    note(replyToken?'شمارهٔ گزینه را بنویسید.':'کد باید با ستاره شروع و با مربع تمام شود.',true);return;
   }
   if(!await ask('درخواست USSD','ارسال این درخواست به اپراتور ممکن است هزینه داشته باشد.','تأیید و ارسال',{detail:code}))return;
   if(executing||run.disabled||!canWrite()||code!==digits(input.value.trim()))return;
   executing=true;update();note('');answer.textContent='در انتظار پاسخ شبکه…';
   try{
    const r=await request(code,replyToken);
    if(r.error)throw Error(r.error);
    const result=decode(r.hex);
    const state=['درخواست پایان یافت.','شمارهٔ گزینه را برای ادامه وارد کنید.','اپراتور جلسه را تمام کرد.','شبکه درخواست دیگری را پردازش می‌کند.','شبکه از این خدمت پشتیبانی نمی‌کند.','زمان پاسخ شبکه تمام شد.'];
    replyToken=(r.kind===1&&r.token)||'';
    input.value='';answer.textContent=result||(r.hex?'پاسخ دریافت شد، ولی قالب آن خوانا نیست.':state[r.kind]||'پاسخ متنی دریافت نشد.');
    help.textContent=replyToken?'گزینهٔ عددی را تا ۶۰ ثانیهٔ دیگر پاسخ دهید.':result?state[r.kind]||'':'';
   }catch(e){
    const errors={busy:'رادیو مشغول است.',unsupported:'نسخهٔ مودم پشتیبانی نمی‌شود.',unavailable:'سرویس USSD در دسترس نیست.',session:'یک جلسه باز است. تا پایان مهلت آن صبر کنید.',expired:'مهلت پاسخ تمام شده است.',rejected:'مودم درخواست را رد کرد.',invalid:'قالب کد معتبر نیست.'};
    answer.textContent=errors[e.message]||'پاسخ قطعی دریافت نشد. پیش از تکرار، وضعیت سرویس را بررسی کنید.';
    if(e.message!=='busy')replyToken='';
    help.textContent='';
   }finally{executing=false;input.placeholder=replyToken?'1 …':'*…#';run.textContent=replyToken?'ارسال پاسخ':'اجرای کد';update();}
  }
  function switchTo(v){
   if(sending||executing)return;
   section=v;note('');const ussd=v==='code';
   codeWrap.hidden=!ussd;box.hidden=hint.hidden=reload.hidden=ussd;
   tabSMS.setAttribute('aria-pressed',!ussd);tabCode.setAttribute('aria-pressed',ussd);tabSMS.classList.toggle('on',!ussd);tabCode.classList.toggle('on',ussd);
   if(ussd)input.focus();else sync(true);
  }
  tabSMS.setAttribute('aria-pressed','true');tabCode.setAttribute('aria-pressed','false');
  draw(true);update();sync(true);
  return {
   visible(v){active=v;if(v){update();sync(true);}},
   poll(){if(!active)return;update();return sync(false);},
   busy(){return sending||executing;}
  };
 }
});
