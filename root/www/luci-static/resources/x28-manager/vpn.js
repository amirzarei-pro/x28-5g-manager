'use strict';
'require baseclass';
'require x28-manager.diagnostics as diagnostics';

const read=diagnostics.declare({object:'x28.manager',method:'vpn_status',reject:true});
const write=diagnostics.declare({object:'x28.manager',method:'vpn',params:['action','id','name','link','policy'],reject:true});
const errors={
 profile:'ساختار کانفیگ معتبر نیست. آدرس، کلیدها و نوع اتصال را بررسی کنید.',
 inline:'فایل OpenVPN باید CA و اطلاعات ورود یا گواهی و کلید را داخل خودش داشته باشد. کلید رمزدار پشتیبانی نمی‌شود.',
 directive:'این فایل دستور ناسازگار یا ارجاع به فایل بیرونی دارد. نسخهٔ ساده و یکپارچهٔ آن را بگیرید.',
 peer:'برای هر Peer مقدار PublicKey، Endpoint و AllowedIPs لازم است.',
 peerRoute:'برای مسیر اصلی، یکی از Peerها باید مسیر 0.0.0.0/0 داشته باشد. فایل فقط با مسیرهای محدود پشتیبانی نمی‌شود.',
 peerCIDR:'یکی از مسیرهای AllowedIPs معتبر نیست. آدرس شبکه و طول پیشوند را بررسی کنید.',
 peerConflict:'کلید عمومی یا مسیر یکسان در چند Peer تکرار شده است.',
 awgKey:'کلید HeaderProtectionKey معتبر نیست. فایل اصلی AmneziaWG را بررسی کنید.',
 awgOption:'یکی از بازه‌ها یا گزینه‌های AmneziaWG 3 نامعتبر یا تکراری است.',
 awgPeers:'فایل AmneziaWG فعلاً فقط با یک Peer پشتیبانی می‌شود.',
 account:'برای این اتصال نام کاربری و رمز لازم است.',
 awg:'گزینه‌های AmneziaWG در فایل پیدا نشد.',
 engine:'موتور لازم برای یکی از مسیرهای انتخابی نصب نیست.',
 resources:'برای مصرف کمتر، حداکثر ۴ اتصال کمکی هم‌زمان انتخاب کنید.',
 size:'حجم فایل نباید بیشتر از ۳۲ کیلوبایت باشد.',
 url:'لینک مستقیم HTTPS با دامنهٔ عمومی وارد کنید.',
 fetch:'دریافت نشد. دسترسی اینترنت مودم و اعتبار لینک را بررسی کنید.',
 cert:'گواهی HTTPS سرویس اشتراک تأیید نشد.',
 http:'پاسخ سرور معتبر نبود. لینک مستقیم و بدون تغییر مسیر وارد کنید.',
 format:'سرور سازگار پیدا نشد. فهرست متنی یا Base64 از لینک‌های تکی لازم است.',
 feedlimit:'حداکثر ۵۱۲ کیلوبایت و ۲۵۶ لینک سازگار در هر اشتراک و ۵۱۲ سرور اشتراکی در مجموع مجاز است.',
 duplicatefeed:'این اشتراک ثبت شده است. از دکمهٔ به‌روزرسانی استفاده کنید.',
 unknownfeed:'اشتراک پیدا نشد. وضعیت را تازه کنید.',
 wifi:'تنظیم LAN یا رنج IP برای جداسازی این شبکه مناسب نیست. تنظیمات شبکه را بررسی کنید.',
 networkNode:'سرور انتخاب‌شده برای یکی از شبکه‌ها موجود نیست. مسیر شبکه را دوباره انتخاب کنید.',
 clients:'حداکثر ۲۴ مسیر اختصاصی با سرور معتبر قابل ثبت است.',
 lease:'رزرو IP با اجارهٔ فعلی سازگار نیست. فهرست را تازه کنید یا رزرو قبلی را بررسی کنید.',
 trial:'ابتدا آزمایش وای‌فای را تأیید یا لغو کنید.',
 destination:'دامنه، IP یا بازه نادرست است. در بازه، آدرس ابتدای شبکه را بنویسید.',
 duplicate:'یک مقصد در هر دو فهرست است.',
 limit:'حداکثر ۱۲۸ مقصد در مجموع و ۳۰۰۰ نویسه در هر فهرست مجاز است.',
 geo:'فهرست IP ایران خوانده نشد. گزینهٔ IPهای ایران را بردارید یا دادهٔ GeoIP را در PassWall بررسی کنید.',
 collision:'تنظیمات دیگری در PassWall همین نام را دارند. تغییری اعمال نشد.',
 reload:'صفحه را دوباره بارگیری کنید.',

 missing:'PassWall 2 یا Xray روی مودم پیدا نشد.',
 pending:'در PassWall تغییر ذخیره‌نشده دارید. اول آن را اعمال یا لغو کنید.',
 rules:'قوانین اختصاصی دسترسی فعال‌اند. برای حفظ آن‌ها از تنظیمات PassWall استفاده کنید.',
 busy:'مودم مشغول اعمال تغییر دیگری است. کمی بعد دوباره تلاش کنید.',
 modules:'ماژول‌های لازم برای مسیریابی شبکه آماده نیستند.',
 link:'لینک خوانده نشد. لینک کامل کانفیگ را وارد کنید.',
 name:'نام کوتاه‌تری وارد کنید و علامت‌های < و > را حذف کنید.',
 node:'این سرور در دسترس نیست. فهرست را تازه کنید.',
 restart:'تنظیمات ذخیره شد اما سرویس راه نیفتاد. وضعیت را بررسی کنید.',
 failed:'نتیجه مشخص نیست. پیش از تکرار، وضعیت را تازه کنید.'
};
return baseclass.extend({
 mount:function(host,{add,button,ask,canWrite,checkIP,installer}){
  let state=null,busy=false;
  add(host,'style').textContent=`
   .xm .vpgrid{display:grid;grid-template-columns:minmax(0,1.13fr) minmax(0,1fr);gap:24px}
   .xm .vpgrid>div{min-width:0}
   .xm .vpgrid strong{font-size:17px;line-height:1.6}.xm .vpgrid label{display:block;font-weight:600;margin:12px 0 6px}
   .xm .vpgrid input,.xm .vpgrid select{width:100%;background:var(--paper)}
   .xm .vpgrid input[dir=ltr]{text-align:left;font:14px monospace}
   .xm .vpath{display:flex;align-items:center;gap:5px;padding:16px 12px;background:var(--surface);color:var(--ink);border-radius:var(--curve);margin:14px 0;font-size:13px}
   .xm .vpath i{flex:1;min-width:4px;height:0;border-top:2px dotted var(--edge)}
   .xm .vpath b{font:600 13px XM,Arial;border:1px solid var(--edge);padding:5px 9px;border-radius:15px;direction:ltr;background:var(--paper)}
   .xm .vpath.live i{border-top:2px solid var(--ok)}
   .xm .vactions{margin-top:16px}.xm .vactions a{display:inline-flex;align-items:center;color:var(--pond);font-size:13px;text-decoration:underline}
   .xm .vresult{margin:12px 0 0;font-weight:600;color:var(--pond)}.xm .vresult:empty{display:none}
   .xm .vresult.bad{color:var(--danger)}.xm .vpgrid button.vstop{border-color:#b6512a;color:var(--danger)}
   @container(max-width:740px){.xm .vpgrid{display:block}}
  `;
  const grid=add(host,'div','vpgrid'),route=add(grid,'div'),box=add(grid,'div');
  const head=add(route,'div','spread'),title=add(head,'strong','','در حال بررسی…');
  const renew=button(head,'بررسی وضعیت',()=>{checkIP();refresh();});
  const path=add(route,'div','vpath');
  add(path,'span','','وای‌فای و کابل');add(path,'i');
  const via=add(path,'b','','Xray');add(path,'i');add(path,'span','','اینترنت');
  const desc=add(route,'div','muted');
  function field(parent,label,tag,id){
   const l=add(parent,'label','',label);l.htmlFor=id;
   const input=add(parent,tag);input.id=id;input.autocomplete='off';
   input.onkeydown=e=>{if(e.key==='Enter')e.preventDefault();};
   return input;
  }
  const bar=add(route,'div','xbar');
  const volume=add(bar,'strong');
  const finder=add(bar,'input');finder.type='search';finder.placeholder='جست‌وجوی نام یا پروتکل';finder.setAttribute('aria-label',finder.placeholder);
  const select=field(route,'سرور شبکه','select','xm-vserver');
  const actions=add(route,'div','rowx vactions');
  const start=button(actions,'روشن کردن VPN',()=>apply('on'),'primary');
  const stop=button(actions,'خاموش کردن VPN',()=>apply('off'),'vstop');
  const result=add(route,'div','vresult');result.setAttribute('role','status');
  const note=add(route,'div','muted vactions','اگر سرور پاسخ نداد، برای اتصال مستقیم به اینترنت VPN را خاموش کنید.');
  const choice=add(route,'div','xchoice');route.insertBefore(choice,actions);
  const addHead=add(box,'div','spread');
  add(addHead,'strong','','افزودن کانفیگ');
  const format=add(addHead,'span','xformat');
  const labels={wireguard:'WireGuard',wg_multi:'WireGuard · Multi-peer',awg:'AmneziaWG',openconnect:'OpenConnect',openvpn:'OpenVPN',hysteria2:'Hysteria2',hy2:'Hysteria2',tuic:'TUIC v5',vmess:'VMess',vless:'VLESS',ss:'Shadowsocks',shadowsocks:'Shadowsocks',trojan:'Trojan'};
  const label=k=>labels[k]||k.toUpperCase();
  const engine=k=>['tuic','awg'].includes(k)?'Mihomo':['openvpn','openconnect'].includes(k)?label(k):'Xray';
  function routeInfo(){
   const n=(state?.nodes||[]);
   const item=Array.isArray(n)&&n.find(x=>x.id===select.value);
   choice.hidden=!item;
   if(!item)return;
   choice.textContent='';
   add(choice,'b','',label(item.protocol)).dir='ltr';
   if(state.engines?.[item.protocol]===false){
    button(choice,'نیاز به نصب '+engine(item.protocol),()=>{
     cores.open=true;
     cores.scrollIntoView({block:'center'});
    });
   }else add(choice,'span','muted',item.protocol==='wg_multi'?'چند همتا با مسیرهای مستقل':engine(item.protocol)==='Xray'?'با هستهٔ موجود':'اجرای کمکی هنگام اتصال');
   if(state.selected===item.id&&state.enabled)add(choice,'span','xlive','انتخاب فعلی');
  }
  function servers(list,id){
   const q=finder.value.trim().toLowerCase();
   const items=q?list.filter(n=>(n.name+' '+label(n.protocol)).toLowerCase().includes(q)):list;
   volume.textContent=q?items.length+' از '+list.length+' سرور':list.length+' سرور ذخیره‌شده';
   finder.hidden=list.length<6;
   select.textContent='';
   if(!items.length)option(select,'',q?'سروری پیدا نشد':'هنوز سروری ذخیره نشده');
   for(const n of items)option(select,n.id,n.name+' · '+label(n.protocol)).dir='auto';
   if(items.some(n=>n.id===id))select.value=id;
   routeInfo();
  }
  finder.oninput=()=>{servers(state.nodes,select.value||state.selected);controls();};
  add(box,'style').textContent=`
   .xm .xkind{display:grid;grid-template-columns:repeat(auto-fit,minmax(76px,1fr));gap:4px;background:var(--soft);border-radius:var(--curve);padding:4px;margin:12px 0}
   .xm .xkind button{border:0;padding:5px 3px;background:transparent;font-size:13px;white-space:nowrap}
   .xm .xkind button.on{background:var(--brand);color:white}
   .xm .xsubrow{border-top:1px solid var(--line);padding:12px 0 2px;margin-top:10px;display:flex;align-items:center;gap:7px;flex-wrap:wrap}
   .xm .xsubrow>div{flex:1;min-width:100px;overflow-wrap:anywhere}
   .xm .xsubrow b{display:block}.xm .xsubrow button{font-size:12px;padding:4px 9px}
   .xm .xsubrow .xremove{color:var(--danger);border-color:#d5b9ac}
  `;
  add(host,'style').textContent=`
   .xm .vpgrid>div+div{padding:18px 20px;background:var(--panel);border:1px solid var(--line);border-radius:12px}
   .xm .xformat,.xm .xchoice b{font:600 12px Arial;color:var(--pond);direction:ltr}
   .xm .xbar,.xm .xchoice{display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin:14px 0 4px}
   .xm .xbar{border-top:1px solid var(--line);padding-top:14px;justify-content:space-between}
   .xm .xbar strong{font-size:14px}.xm .xbar input{width:56%;font-size:13px}
   .xm .xchoice{margin-top:8px}.xm .xchoice b{background:var(--tint);border-radius:4px;padding:5px 9px}
   .xm .xlive{margin-inline-start:auto;font-size:12px;color:var(--pond)}
   .xm .vpgrid .vpath.live b{background:#b8f3ca;color:#143f35}
   .xm .vpgrid .vpath.problem b{background:#ffbf80;color:#582400}
   .xm .vpgrid .xdrop{position:relative;cursor:pointer;border:1px dashed var(--edge);background:var(--paper);border-radius:8px;padding:20px 10px;text-align:center;color:var(--pond);overflow-wrap:anywhere}
   .xm .xdrop:focus-within{outline:2px solid var(--pond)}
   .xm .vpgrid .xdrop input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}
   .xm .vpgrid .xnote{font-size:12px;margin-top:10px}
   .xm .vactions button.primary,.xm .vpgrid .vactions button.on{padding-inline:22px}
   @container(max-width:740px){.xm .vpgrid>div+div{padding:16px 12px;margin-top:16px}}
   @container(min-width:741px) and (max-width:860px){.xm .vpgrid .xkind{grid-template-columns:1fr 1fr}}
   @container(max-width:450px){.xm .vpgrid .xkind{grid-template-columns:1fr 1fr}.xm .vpgrid .vpath{padding:14px 7px;font-size:12px}.xm .xbar input{width:100%}}
  `;
  let subscription=false,mode='link',picked=null;
  const kinds=add(box,'div','xkind');
  const single=button(kinds,'کانفیگ تکی',()=>switchMode('link'),'on');
  const multi=button(kinds,'ساب‌لینک',()=>switchMode('sub'));
  const files=button(kinds,'فایل',()=>switchMode('file'));
  const login=button(kinds,'حساب',()=>switchMode('account'));
  const hint=add(box,'div','muted');
  const raw=field(box,'لینک کانفیگ','input','xm-vlink');
  raw.type='text';raw.dir='ltr';raw.autocapitalize='none';raw.setAttribute('autocorrect','off');raw.spellcheck=false;raw.maxLength=8192;
  const drop=add(box,'label','xdrop'),fileTitle=add(drop,'span');
  const file=add(drop,'input');file.type='file';file.accept='.conf,.ovpn';file.setAttribute('aria-label','انتخاب فایل کانفیگ');
  const account=add(box,'div');
  const user=field(account,'نام کاربری','input','xm-vuser'),pass=field(account,'رمز عبور','input','xm-vpass'),group=field(account,'گروه (اختیاری)','input','xm-vgroup');
  for(const o of [user,pass,group]){o.dir='ltr';o.spellcheck=false;o.maxLength=192;o.autocapitalize='none';}
  pass.type='password';pass.autocomplete='new-password';pass.maxLength=512;
  function clearInput(){
   picked=null;file.value=raw.value=user.value=pass.value=group.value='';
   fileTitle.textContent='انتخاب فایل یا رها کردن اینجا';
   if(mode==='file')account.hidden=true;
  }
  function pick(f){
   clearInput();tell(response,'');
   if(!f)return;
   if(!/\.(conf|ovpn)$/i.test(f.name))return tell(response,'پسوند فایل باید conf یا ovpn باشد.',true);
   if(f.size>32768)return tell(response,errors.size,true);
   picked=f;fileTitle.textContent=f.name;
   const ov=/\.ovpn$/i.test(f.name);
   format.textContent=ov?'OpenVPN':'WireGuard / AWG';
   account.hidden=!ov;

  }
  file.onchange=()=>pick(file.files[0]);
  drop.ondragover=e=>e.preventDefault();
  drop.ondrop=e=>{e.preventDefault();if(!busy)pick(e.dataTransfer.files[0]);};
  const name=field(box,'نام دلخواه (اختیاری)','input','xm-vname');
  name.placeholder='مثلاً سرور اول';name.maxLength=40;
  const saveRow=add(box,'div','spread vactions');
  const save=button(saveRow,'ذخیرهٔ کانفیگ',()=>apply(subscription?'subscribe':'add'),'on');
  const more=add(saveRow,'a','','مدیریت در PassWall 2');
  more.href=L.url('admin','services','passwall2','node_list');
  if(more.getAttribute('href')==='#')more.hidden=true;
  const subNote=add(box,'div','muted xnote');
  const response=add(box,'div','vresult');response.setAttribute('role','status');
  const feedList=add(box,'div','xsubs');
  function switchMode(next,automatic=false){
   if(busy||next===mode&&!automatic)return;
   mode=next;subscription=mode==='sub';
   for(const el of [raw,user,pass,file]){el.removeAttribute('aria-invalid');el.removeAttribute('aria-describedby');}
   if(!automatic){clearInput();name.value='';}
   for(const [k,b] of Object.entries({link:single,sub:multi,file:files,account:login})){
    b.classList.toggle('on',k===mode);b.setAttribute('aria-pressed',String(k===mode));
   }
   const acc=mode==='account',upload=mode==='file';
   raw.hidden=raw.previousElementSibling.hidden=upload;drop.hidden=!upload;account.hidden=!acc;
   group.hidden=group.previousElementSibling.hidden=!acc;
   raw.previousElementSibling.textContent=acc?'نشانی سرور':subscription?'لینک اشتراک':'لینک کانفیگ';
   raw.placeholder=acc?'vpn.example.org:443':subscription?'https://…':'vless://…';
   name.placeholder=subscription?'مثلاً اشتراک شخصی':'مثلاً سرور اول';
   format.textContent=acc?'OpenConnect':upload?'.conf / .ovpn':subscription?'HTTPS':'';
   hint.textContent=acc?'حساب AnyConnect با گواهی معتبر و ورود با رمز ثابت':upload?'WireGuard با یک یا چند Peer، ‏AmneziaWG تک‌سرور تا نسخهٔ 3.1 یا OpenVPN با گواهی داخل فایل، تا ۳۲ کیلوبایت':subscription?'لینک مستقیم HTTPS با فهرست متنی یا Base64':'VLESS · VMess · Trojan · Shadowsocks · Hysteria2 · TUIC · WireGuard';
   hint.dir=mode==='link'?'ltr':'rtl';
   subNote.textContent=subscription?'به‌روزرسانی دستی است. لینک خصوصی روی مودم می‌ماند.':upload?'DNS و مسیرها را پنل مدیریت می‌کند. اطلاعات ورود OpenVPN در صورت نیاز است.':'ذخیرهٔ کانفیگ اتصال فعلی را تغییر نمی‌دهد.';
   feedList.hidden=!subscription;save.textContent=subscription?'دریافت سرورها':'ذخیرهٔ کانفیگ';tell(response,'');
  }
  switchMode('link',true);
  raw.oninput=()=>{
   const scheme=raw.value.trim().toLowerCase().split('://')[0];
   if(mode==='link'&&scheme==='https')switchMode('sub',true);
   else if(mode==='link')format.textContent=Object.hasOwn(labels,scheme)?label(scheme):'';
  };
  function showFeeds(s){
   const feeds=Array.isArray(s.feeds)?s.feeds:[];
   multi.textContent='ساب‌لینک'+(feeds.length?' ('+feeds.length+')':'');
   feedList.textContent='';
   for(const f of feeds){
    const line=add(feedList,'div','xsubrow'),detail=add(line,'div');
    add(detail,'b','',f.name).dir='auto';
    add(detail,'small','muted',f.count+' سرور');
    button(line,'به‌روزرسانی',()=>apply('sync',f.id));
    button(line,'حذف',async()=>{
     if(await ask('حذف اشتراک','اشتراک و سرورهای استفاده‌نشدهٔ آن حذف می‌شوند. سرورهای انتخاب‌شده باقی می‌مانند.',
      'حذف اشتراک',{detail:f.name,destructive:true}))await apply('unsubscribe',f.id);
    },'xremove');
   }
  }
  function invalid(field,message){
   field.setAttribute('aria-invalid','true');field.setAttribute('aria-describedby','xm-v-feedback');
   tell(response,message,true);field.focus();
  }
  response.id='xm-v-feedback';
  for(const element of [raw,user,pass,file])element.addEventListener('input',()=>{
   element.removeAttribute('aria-invalid');element.removeAttribute('aria-describedby');
  });
  function tell(where,text,bad=false){where.textContent=text;where.classList.toggle('bad',bad);}
  const cores=add(host,'details','xcores');
  const coreHead=add(cores,'summary');
  add(coreHead,'strong','','هسته‌های VPN');
  const coreCount=add(coreHead,'span','muted');
  const coreTools=add(cores,'div','rowx core-tools');
  const coreCheck=button(coreTools,'بررسی به‌روزرسانی هسته‌ها',checkCoreUpdates);
  const coreStatus=add(coreTools,'span','muted','بررسی دستی مخازن مودم و GitHub، بدون نصب خودکار');
  coreStatus.setAttribute('role','status');
  const coreList=add(cores,'div','core-list');
  let versions={},checkingCores=false,availableCores;
  const coreTypes=[
   {id:'xray',name:'Xray',key:'wg_multi',usage:'هستهٔ اصلی مسیریابی'},
   {id:'openvpn',name:'OpenVPN',key:'openvpn',usage:'فایل‌های ‎.ovpn'},
   {id:'openconnect',name:'OpenConnect',key:'openconnect',usage:'حساب Cisco AnyConnect'},
   {id:'mihomo',name:'Mihomo',key:'tuic',usage:'TUIC و AmneziaWG'}
  ];
  add(cores,'style').textContent=`
   .xm .core-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:10px;margin-top:12px}
   .xm .core-list>div{background:var(--panel);border:1px solid var(--line);border-radius:9px;padding:12px 14px}
   .xm .core-list b{font:600 15px Arial}
   .xm .core-list .installed{color:var(--ok);font-size:13px}
   .xm .core-list .spread{min-height:44px}
   .xm .core-list button,.xm .xchoice button{color:var(--pond);font-size:13px}
   .xm .core-tools{margin-top:12px}
   .xm .core-tools .muted{flex:1 1 190px}
   .xm .core-tools button,.xm .core-list button.core-update{background:var(--tint);border-color:var(--tint);color:var(--pond);font-weight:700}
   .xm .core-list .core-version{margin-top:8px;font-size:13px;overflow-wrap:anywhere}
   .xm .core-list .core-update{margin-top:10px;width:100%}
   .xm .core-list button.core-remove{color:var(--danger);margin-top:10px;width:100%}
   .xm .core-list .bad,.xm .core-tools .bad{color:var(--danger)}
  `;
  async function checkCoreUpdates(){
   if(checkingCores||busy)return;
   checkingCores=true;
   versions={};
   showEngines(availableCores);
   controls();
   tell(coreStatus,'در حال بررسی نسخه‌های نصب‌شده و منابع به‌روزرسانی…');
   try{
    versions=await installer.engineCheck();
    const entries=Object.values(versions);
    const count=entries.filter(v=>v.version).length;
    const failed=entries.some(v=>v.error);
    tell(coreStatus,(count?count+' به‌روزرسانی موجود است.':failed?'':'نسخهٔ جدیدتری در منابع پیدا نشد.')+
     (failed?' بررسی برخی هسته‌ها کامل نشد.':''),failed);
   }catch(e){tell(coreStatus,installer.explain(e.message),true);}
   finally{checkingCores=false;showEngines(availableCores);controls();}
  }
  async function refreshEngines(item,candidate){
   if(candidate)versions[item.id]={current:candidate.version};
   else delete versions[item.id];
   tell(coreStatus,'برای دیدن آخرین نسخه‌ها دوباره بررسی کنید.');
   if(!state)return refresh();
   // Keep the selected server, search and unsaved routing edits.
   const data=await read();
   if(data.error)return refresh();
   state.engines=data.engines;
   showEngines(state);
   routeInfo();
   controls();
  }
  async function removeCore(item){
   if(checkingCores||busy||!canWrite())return;
   const impact={
    xray:'تا نصب دوبارهٔ Xray، اتصال و مدیریت VPN در پنل در دسترس نیست.',
    mihomo:'اتصال‌های TUIC و AmneziaWG هر دو به این هسته نیاز دارند.',
    openvpn:'برای اتصال با فایل‌های ‎.ovpn باید هسته را دوباره نصب کنید.',
    openconnect:'برای اتصال Cisco AnyConnect باید هسته را دوباره نصب کنید.'
   };
   if(!await ask('حذف هستهٔ '+item.name,impact[item.id]+
    ' سرورها و تنظیمات ذخیره‌شدهٔ پنل باقی می‌مانند. برنامه‌های دیگر هم ممکن است به این هسته نیاز داشته باشند.',
    'تأیید و حذف',{destructive:true}))return;
   if(busy||checkingCores||!canWrite())return;
   checkingCores=host.inert=true;
   controls();
   tell(coreStatus,'در حال حذف '+item.name+'…');
   try{
    await installer.removeEngine(item.id);
    try{
     await refreshEngines(item);
     tell(coreStatus,item.name+' حذف شد. برای استفادهٔ دوباره «نصب» را بزنید.');
    }catch(e){tell(coreStatus,'هسته حذف شد. برای تازه‌سازی فهرست، «بررسی وضعیت» را بزنید.');}
   }catch(e){tell(coreStatus,installer.removalError(e.message),true);}
   finally{checkingCores=host.inert=false;controls();}
  }
  function showEngines(s){
   availableCores=s;
   cores.hidden=!s.engines;
   if(cores.hidden)return;
   coreList.textContent='';
   let count=0;
   for(const item of coreTypes){
    const card=add(coreList,'div'),row=add(card,'div','spread');
    add(row,'b','',item.name).dir='ltr';
    if(s.engines[item.key]){
     add(row,'span','installed','نصب شده');
     count++;
    }else{
     const action=button(row,'نصب',()=>installer.engine(item,()=>refreshEngines(item)));
     action.setAttribute('aria-label','نصب '+item.name);
    }
    add(card,'div','muted',item.usage);
    if(s.engines[item.key]){
     const remove=button(card,'حذف هسته',()=>removeCore(item),'core-remove');
     remove.setAttribute('aria-label','حذف '+item.name);
    }
    const v=versions[item.id];
    if(!s.engines[item.key]||!v)continue;
    if(v.current){
     const line=add(card,'div','core-version','نسخهٔ فعلی ');
     add(line,'span','num',v.current);
    }
    if(v.error)add(card,'div','muted bad',installer.explain(v.error));
    else if(v.version){
     const action=button(card,'به‌روزرسانی به ',()=>installer.engine(item,()=>refreshEngines(item,v),v),'core-update');
     add(action,'span','num',v.version);
     action.setAttribute('aria-label','به‌روزرسانی '+item.name+' به '+v.version);
    }else add(card,'div','muted','نسخهٔ جدیدتری یافت نشد');
   }
   coreCount.textContent=count+' از '+coreTypes.length+' هسته نصب شده';
   coreCheck.hidden=count===0;
   if(s.error==='missing')cores.open=true;
  }
  cores.hidden=true;
  const panel=add(host,'details','xpolicy');
  const summary=add(panel,'summary');
  add(summary,'strong','','مسیریابی پیشرفته');
  const badge=add(summary,'span','muted');
  add(panel,'style').textContent=`
   .xm :is(.xpolicy,.xcores){display:block;border-top:1px solid var(--line);margin-top:22px;padding-top:14px}
   .xm :is(.xpolicy,.xcores) summary{font-size:16px;cursor:pointer;color:var(--pond);padding:5px 0}
   .xm :is(.xpolicy,.xcores) summary span{margin-right:14px;display:inline-block}
   .xm .xpolicy .xir{display:flex;flex-wrap:wrap;gap:12px 24px;margin:15px 0 18px}
   .xm .xir label{display:flex;align-items:center;gap:8px;cursor:pointer}
   .xm .xir input{accent-color:var(--pond);width:17px;height:17px;min-height:0;padding:0;cursor:pointer}
   .xm .xsets{display:grid;grid-template-columns:1fr 1fr;gap:20px}
   .xm .xsets>label{min-width:0;text-align:right;font-weight:700;display:block}
   .xm .xsets textarea{display:block;text-align:left;width:100%;max-width:100%;height:112px;resize:vertical;padding:9px 12px;font:14px/1.6 monospace;border:1px solid var(--edge);border-top:3px solid #197760;border-radius:5px;background:var(--paper);margin:7px 0;color:var(--ink);box-sizing:border-box}
   .xm .xsets label+label textarea{border-top-color:#e67242}
   .xm .xpolicy .vresult{overflow-wrap:anywhere}
   @container(max-width:650px){.xm .xsets{grid-template-columns:1fr;gap:12px}.xm :is(.xpolicy,.xcores) summary span{font-size:12px}}
  `;
  const toggles=add(panel,'div','xir');
  function toggle(text){
   const label=add(toggles,'label'),o=add(label,'input');o.type='checkbox';
   add(label,'span','',text);return o;
  }
  const ir=toggle('دامنه‌های ‎.ir مستقیم'),geo=toggle('IPهای ایران مستقیم');
  add(panel,'div','muted','هر خط یک دامنه، IP یا بازهٔ CIDR. دامنه شامل زیردامنه‌ها هم می‌شود. نشانی را بدون https و مسیر بنویسید.');
  const sets=add(panel,'div','xsets');
  function listBox(text,sample){
   const label=add(sets,'label','',text),o=add(label,'textarea');
   o.dir='ltr';o.spellcheck=false;o.autocomplete='off';o.maxLength=3000;o.placeholder=sample;return o;
  }
  const direct=listBox('مستقیم از منبع فعال','example.com\n203.0.113.0/24');
  const proxy=listBox('همیشه از VPN','example.ir\n192.0.2.25');
  add(panel,'div','muted','هنگام روشن بودن VPN، فهرست VPN اولویت دارد، بعد فهرست مستقیم، سپس گزینه‌های ایران. سایر مقصدها از VPN می‌گذرند.');
  const row=add(panel,'div','rowx vactions');
  const commit=button(row,'اعمال مسیرها',()=>apply('on'),'primary');
  const undo=button(row,'لغو ویرایش',()=>{fill(state.policy);controls();tell(feedback,'');});
  const feedback=add(panel,'div','vresult');feedback.setAttribute('role','status');
  const extra=add(host,'details','xpolicy extras');
  const caption=add(extra,'summary');
  add(caption,'strong','','دستگاه‌ها و وای‌فای');
  const counter=add(caption,'span','muted');
  add(extra,'style').textContent=`
   .xm .extras select{background:var(--paper);width:100%;max-width:100%;min-width:0;padding:6px 9px}
   .xm .xnettitle{display:flex;align-items:center;gap:9px;margin-top:19px;font-size:15px}
   .xm .xnettitle span{background:var(--tint);color:var(--pond);padding:0 9px;font:600 12px/22px Arial;border-radius:10px}
   .xm .xnets{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,225px),1fr));gap:12px;margin:10px 0}
   .xm .xnet{min-width:0;border:1px solid var(--line);padding:13px;background:var(--panel);border-radius:9px}
   .xm .xnet .xnetwork{display:flex;align-items:center;gap:8px;margin-bottom:11px}
   .xm .xnetwork b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0;text-align:right}
   .xm .xnetwork small{color:var(--pond);font:600 12px Arial;direction:ltr;white-space:nowrap}
   .xm .xnet select{font-size:13px}.xm .xnet.modified{border-color:var(--pond)}
   .xm .xnetwarn{background:var(--warn);padding:10px 13px;color:var(--caution);border-radius:6px;font-size:13px;margin-top:10px}
   .xm .xclients{display:grid;grid-template-columns:1fr 1fr;column-gap:28px}
   .xm .xclient{display:grid;grid-template-columns:minmax(0,1fr) 45%;gap:10px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line)}
   .xm .xclient b,.xm .xclient small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;direction:ltr;text-align:right}
   .xm .xclient small{font:12px monospace;color:var(--sub)}.xm .xclient select{font-size:13px}
   .xm .xtrial{background:var(--warn);border-right:4px solid #df662f;padding:14px;margin:0 0 14px}
   @container(max-width:780px){.xm .xclients{display:block}}
  `;
  const trial=add(host,'div','xtrial');host.insertBefore(trial,grid);trial.hidden=true;
  add(trial,'strong','','تغییر آزمایشی وای‌فای');
  add(trial,'div','','پس از اتصال مجدد، اینترنت و دسترسی به پنل را بررسی و تا ۱۵۰ ثانیه تغییر را تأیید کنید. بعد از پایان مهلت، پنل برای بازگرداندن تنظیمات قبلی تلاش می‌کند.');
  const confirmRow=add(trial,'div','rowx vactions');
  const keepWiFi=button(confirmRow,'اتصال را نگه دار',()=>run('keep'),'primary');
  const revertWiFi=button(confirmRow,'بازگردانی وای‌فای',()=>run('undo'));
  function groupTitle(text){
   const row=add(extra,'div','xnettitle');
   add(row,'strong','',text);return add(row,'span');
  }
  const netCount=groupTitle('شبکه‌ها');
  add(extra,'div','muted','برای هر وای‌فای و همهٔ درگاه‌های LAN مسیر IPv4 انتخاب کنید. «طبق قوانین» از مسیریابی پیشرفته پیروی می‌کند. «مستقیم» از منبع فعال اینترنت استفاده می‌کند.');
  const networks=add(extra,'div','xnets');
  const notice=add(extra,'div','xnetwarn');
  notice.hidden=true;
  const deviceCount=groupTitle('دستگاه‌ها');
  add(extra,'div','muted','مسیر اختصاصی دستگاه اولویت دارد. با «طبق قوانین» دستگاه از مسیر شبکهٔ خودش پیروی می‌کند. برای دستگاه با مسیر اختصاصی، IP بر اساس MAC رزرو می‌شود.');
  const devices=add(extra,'div','xclients');
  const deviceRow=add(extra,'div','rowx vactions');
  const applyClients=button(deviceRow,'اعمال تغییرات',()=>apply('on'),'primary');
  const undoClients=button(deviceRow,'لغو تغییرات',()=>{fill(state.policy);controls();tell(deviceMsg,'');});
  const deviceMsg=add(extra,'div','vresult');deviceMsg.setAttribute('role','status');
  const deviceList=[],netList=[];
  const asList=v=>Array.isArray(v)?v:[];
  function option(target,key,text){const o=add(target,'option','',text);o.value=key;return o;}
  function clientData(){
   return deviceList.filter(x=>x.el.value).map(x=>({mac:x.mac,ip:x.ip,route:x.el.value}));
  }
  function networkData(){return netList.map(x=>({id:x.id,route:x.el.value}));}
  function normalized(list){return asList(list).map(x=>[x.mac,x.ip,x.route].join('|')).sort().join('/');}
  function deviceEdited(){
   return netList.some(n=>n.el.value!==n.route)||normalized(clientData())!==normalized(state?.policy?.devices);
  }
  function wifiChange(){
   const lan=netList.find(n=>n.id==='lan');
   return lan&&netList.some(n=>n!==lan&&!n.legacy&&!!n.separate!==(n.el.value!==lan.el.value));
  }
  function picker(parent,nodes,route,caption){
   const el=add(parent,'select');el.setAttribute('aria-label',caption);
   option(el,'','طبق قوانین');option(el,'_direct','مستقیم');option(el,'_default','VPN اصلی');
   const fixed=n=>option(el,n.id,'ثابت · '+n.name+' · '+label(n.protocol));
   const selected=nodes.find(n=>n.id===route);
   if(nodes.length<=16)nodes.forEach(fixed);
   else{
    if(selected)fixed(selected);
    const expand=()=>{
     el.removeEventListener('pointerdown',expand);el.removeEventListener('focus',expand);
     for(const n of nodes)if(n!==selected)fixed(n);
    };
    el.addEventListener('pointerdown',expand);el.addEventListener('focus',expand);
   }
   if(route&&!selected&&!route.startsWith('_'))option(el,route,'سرور حذف‌شده');
   el.value=route||'';el.onchange=controls;
   return el;
  }
  function showClients(p){
   const nodes=asList(state.nodes);
   networks.textContent='';netList.length=0;
   for(const n of asList(p.networks)){
    const line=add(networks,'label','xnet'),top=add(line,'div','xnetwork');
    const title=n.id==='lan'?'کابل شبکه':n.name;
    const band=({lan:'LAN','2g':'2.4 GHz','5g':'5 GHz'})[n.band]||n.band;
    const name=add(top,'b','',title);name.dir='auto';name.title=title;
    add(top,'small','',band+(n.disabled?' · خاموش':''));
    const el=picker(line,nodes,n.route,title+' · '+band);
    netList.push({...n,route:n.route||'',el,line});
   }
   netCount.textContent=netList.length;
   if(!netList.length)add(networks,'span','muted','فهرست شبکه‌ها دریافت نشد. وضعیت را تازه کنید.');
   devices.textContent='';deviceList.length=0;
   const rows=new Map();
   for(const v of asList(state.clients))rows.set(v.mac,v);
   for(const v of asList(p.devices))rows.set(v.mac,Object.assign({},rows.get(v.mac),v));
   deviceCount.textContent=rows.size;
   if(!rows.size)add(devices,'div','muted','دستگاهی با اجارهٔ DHCP پیدا نشد.');
   for(const v of rows.values()){
    const line=add(devices,'label','xclient'),name=add(line,'div');
    add(name,'b','',v.name||v.mac);
    add(name,'small','',v.ip+(v.name?' · '+v.mac.slice(-5):''));
    const el=picker(line,nodes,v.route,v.ip);
    deviceList.push({el,ip:v.ip,mac:v.mac});
   }
  }
  function clientControls(locked,dirty){
   const split=!!wifiChange();
   for(const v of netList){v.el.disabled=locked;v.line.classList.toggle('modified',v.el.value!==v.route);}
   for(const v of deviceList)v.el.disabled=locked;
   notice.hidden=!split;
   notice.textContent=split?'با اعمال این تغییر، اتصال وای‌فای لحظه‌ای قطع و IP داخلی بعضی دستگاه‌ها عوض می‌شود. دوباره وصل شوید و تا ۱۵۰ ثانیه تغییر را تأیید کنید.':'';
   applyClients.disabled=locked||!select.value||!dirty;
   applyClients.textContent=split?'آزمایش و اعمال مسیرها':state&&state.enabled?'اعمال تغییرات':'اعمال و روشن کردن VPN';
   undoClients.disabled=locked||!dirty;
   counter.textContent=deviceEdited()?'ویرایش ذخیره نشده':netList.length+' شبکه · '+clientData().length+' دستگاه با مسیر اختصاصی';
   trial.hidden=!(state&&state.trial);
   keepWiFi.disabled=revertWiFi.disabled=busy||!state||state.applying;
  }
  extra.ontoggle=controls;
  const fields=[ir,geo,direct,proxy];
  const policy=()=>({ir:ir.checked,geo:geo.checked,direct:direct.value.trim(),proxy:proxy.value.trim(),networks:networkData(),confirmNetworks:!!wifiChange(),devices:clientData()});
  function fill(p={}){
   showClients(p);ir.checked=!!p.ir;geo.checked=!!p.geo;direct.value=p.direct||'';proxy.value=p.proxy||'';
  }
  function edited(){
   const p=state&&state.policy||{},d=policy();
   return deviceEdited()||!!p.ir!==d.ir||!!p.geo!==d.geo||(p.direct||'')!==d.direct||(p.proxy||'')!==d.proxy;
  }
  fields.forEach(o=>o.addEventListener('input',()=>{o.removeAttribute('aria-invalid');controls();tell(feedback,'');}));
  function controls(){
   const locked=busy||!state||state.applying||state.trial;
   const dirty=edited();
   clientControls(locked,dirty);
   fields.forEach(o=>o.disabled=locked);
   commit.disabled=locked||!select.value||!dirty;
   undo.disabled=locked||!dirty;
   commit.textContent=state&&state.enabled?'اعمال مسیرها':'اعمال و روشن کردن VPN';
   const d=policy();
   badge.textContent=dirty?'ویرایش ذخیره نشده':!state?'':(!d.ir&&!d.geo&&!d.direct&&!d.proxy?'بدون استثنای مقصد':state.enabled?'مسیرهای سفارشی':'مسیرهای ذخیره‌شده');
   renew.disabled=busy;
   coreCheck.disabled=!!(checkingCores||busy||state?.applying||state?.trial);
   coreList.querySelectorAll('button').forEach(b=>b.disabled=coreCheck.disabled||b.classList.contains('core-remove')&&!canWrite());
   select.disabled=locked||!select.value;
   finder.disabled=locked;
   single.disabled=multi.disabled=files.disabled=login.disabled=busy;
   for(const o of [user,pass,group,file])o.disabled=locked;
   save.disabled=name.disabled=raw.disabled=locked;
   feedList.querySelectorAll('button').forEach(b=>b.disabled=locked);
   stop.hidden=(!state||(!state.enabled&&!state.running))&&title.textContent!=='وضعیت نامشخص است';stop.disabled=locked;
   start.textContent=state&&state.enabled?(select.value===state.selected?'راه‌اندازی دوباره':'تغییر سرور'):'روشن کردن VPN';
   const same=state&&state.helperReady!==false&&state.enabled&&state.running&&state.routing&&state.client&&select.value===state.selected;
   start.hidden=dirty?(panel.open||extra.open):!!same;
   start.disabled=locked||!select.value||(!dirty&&same);
  }
  panel.ontoggle=controls;
  select.onchange=()=>{routeInfo();controls();};
  function draw(s,applied=false){
   const keep=state&&edited()&&!applied;
   state=s;showFeeds(s);showEngines(s);
   if(!keep)fill(s.policy);
   const live=s.helperReady!==false&&s.enabled&&s.running&&s.routing&&s.client&&!s.applying,issue=!s.applying&&!live&&(s.enabled||s.running);
   path.className='vpath'+(live?' live':issue?' problem':'');
   title.textContent=s.applying?'در حال اعمال…':live?'هستهٔ VPN در حال اجراست':issue?'مسیر شبکه نیاز به بررسی دارد':'VPN خاموش است';
   via.textContent=s.applying?'…':live?'Xray':issue?'؟':'مستقیم';
   const list=Array.isArray(s.nodes)?s.nodes:[],active=list.find(n=>n.id===s.selected);
   desc.textContent=s.applying?'منتظر راه‌اندازی سرویس بمانید.':live?
    (active?'سرور اصلی «'+active.name+'» است. ':'')+'برای بررسی خروجی، IP بالای صفحه را تازه کنید.'+(s.ipv6?'':' عبور IPv6 غیرفعال است.'):
    s.helperReady===false?'تونل کمکی هنوز آماده نیست. وضعیت را دوباره بررسی کنید یا سرور دیگری انتخاب کنید.':issue?'وضعیت هسته و تنظیمات شبکه هماهنگ نیست. سرویس را بررسی یا خاموش کنید.':
    'اتصال مستقیم است. برای تغییر مسیر شبکه، سرور را انتخاب و VPN را روشن کنید.';
   if(live&&active)via.textContent=active.protocol==='wg_multi'?'WireGuard':label(active.protocol);
   finder.value='';servers(list,s.added||s.selected);
   note.hidden=!s.enabled&&!s.running;
   controls();
  }
  function checked(r){if(!r||r.error)throw Object.assign(Error(r&&r.error||'failed'),{detail:r});return r;}
  async function run(action='',link='',key=''){
   const feed=['subscribe','sync','unsubscribe'].includes(action);
   if(busy)return;
   const modifying=action==='on'&&edited();
   const out=action==='add'||feed?response:modifying?(deviceEdited()?deviceMsg:feedback):result;
   if(modifying){if(deviceEdited())extra.open=true;else panel.open=true;}
   if(action){tell(result,'');if(out!==deviceMsg)tell(deviceMsg,'');if(out!==feedback)tell(feedback,'');}
   busy=true;controls();tell(out,feed?(action==='unsubscribe'?'در حال حذف…':'در حال دریافت سرورها…'):action==='add'?'در حال ذخیره…':'در حال بررسی…');
   try{
    let data=checked(await (action?write(action,feed?key:select.value,action==='add'||action==='subscribe'?name.value.trim():'',link,action==='on'?JSON.stringify(policy()):''):read()));
    if(feed){
     if(action==='subscribe')raw.value=name.value='';
     draw(data);
     const info=data.summary;
     const text=action==='unsubscribe'?'اشتراک حذف شد.':info.imported+' سرور جدید، '+info.removed+' حذف‌شده.'+(info.ignored?' '+info.ignored+' مورد ناسازگار نادیده گرفته شد.':'');
     tell(out,text+(info.retained?' '+info.retained+' سرور انتخاب‌شده جداگانه حفظ شد.':''));
     return;
    }
    if(action==='add'){
     clearInput();name.value='';if(mode==='link')format.textContent='';draw(data);tell(out,data.nodes?.find?.(n=>n.id===data.added)?.protocol==='wg_multi'?'همهٔ Peerها ذخیره شدند. برای اتصال، تغییر سرور را تأیید کنید.':'ذخیره شد. سرور جدید در فهرست انتخاب شده است.');return;
    }
    if(action){title.textContent='در حال اعمال…';tell(out,'در حال تغییر مسیر شبکه…');}
    for(let i=0;data.applying&&i<12;i++){
     await new Promise(resolve=>setTimeout(resolve,1200));data=checked(await read());
    }
    draw(data,action==='on'||action==='undo');
    if(data.trial)trial.scrollIntoView({block:'center'});
    if(action&&action!=='keep'&&!data.applying)checkIP();
    if(data.applying)tell(out,'سرویس هنوز مشغول است. کمی بعد «بررسی وضعیت» را بزنید.');
    else if(action==='on'&&!(data.helperReady!==false&&data.enabled&&data.running&&data.routing&&data.client)||action==='off'&&(data.enabled||data.running))
     tell(out,'تغییر مسیر تأیید نشد. وضعیت سرویس را بررسی کنید.',true);
    else tell(out,modifying?'مسیرهای شبکه اعمال شدند.':'');
   }catch(e){
    if(e?.name!=='Error')diagnostics.exception(e);
    const d=e.detail||{},prefix=d.line?((d.field==='direct'?'مستقیم':'VPN')+'، خط '+d.line+' — '):'';
    if(e.message==='missing'&&d.engines){
     state=null;
     showEngines(d);
     title.textContent=d.passwall?'هستهٔ Xray نصب نیست':'PassWall 2 آماده نیست';
     desc.textContent=d.passwall?'در بخش هسته‌های VPN، گزینهٔ نصب Xray را انتخاب کنید.':'نصب و تنظیمات PassWall 2 را در مودم بررسی کنید.';
     path.className='vpath problem';via.textContent='؟';
     tell(out,'');
     return;
    }
    tell(d.line?feedback:out,prefix+(errors[e.message]||errors.failed),true);
    if(d.line){panel.open=true;const area=d.field==='direct'?direct:proxy;area.setAttribute('aria-invalid','true');
     setTimeout(()=>{area.focus();area.scrollIntoView({block:'nearest'});},0);}
    if(!state||!e.detail||e.message==='failed'||e.message==='restart')title.textContent='وضعیت نامشخص است';
   }
   finally{busy=false;controls();}
  }
  async function apply(action,key=''){
   const feed=['subscribe','sync','unsubscribe'].includes(action);
   const out=action==='add'||feed?response:result;
   if(!canWrite()&&action!=='off')return tell(out,'دسترسی نوشتن و پایان آزمایش شبکه لازم است.',true);
   if(feed){
    if(edited())return tell(out,'اول تغییرات مسیر یا دستگاه‌ها را اعمال یا لغو کنید.',true);
    const url=action==='subscribe'?raw.value.trim():'';
    if(action==='subscribe'&&(!/^https:\/\//.test(url)||url.length>4096))return invalid(raw,errors.url);
    return run(action,url,key);
   }
   if(action==='add'){
    if(edited())return tell(out,'اول تغییرات مسیر یا دستگاه‌ها را اعمال یا لغو کنید.',true);
    if(mode==='account'){
     if(!raw.value.trim()||!user.value||!pass.value)return invalid(!raw.value.trim()?raw:!user.value?user:pass,errors.account);
     return run(action,JSON.stringify({kind:'openconnect',data:raw.value.trim(),user:user.value,pass:pass.value,group:group.value.trim()}));
    }
    if(mode==='file'){
     const f=picked;
     if(!f)return invalid(file,'ابتدا فایل کانفیگ را انتخاب کنید.');
     const kind=/\.ovpn$/i.test(f.name)?'openvpn':'wireguard';
     let data;
     try{data=await f.text();}catch(_){return tell(out,'خواندن فایل ممکن نشد.',true);}
     if(f!==picked||busy)return;
     return run(action,JSON.stringify({kind,data,user:user.value,pass:pass.value}));
    }
    const link=raw.value.trim();
    if(!/^(?:vless|vmess|trojan|ss|hy2|hysteria2|wireguard|tuic):\/\/.+$/i.test(link)||/[\r\n]/.test(link))return invalid(raw,errors.link);
    return run(action,link.replace(/^[A-Za-z0-9]+/,s=>s.toLowerCase()));
   }
   const on=action==='on',id=select.value;
   const message=on?(wifiChange()?'برای جداسازی یا ادغام شبکه‌ها، وای‌فای موقتاً قطع و IP داخلی تغییر می‌کند. پس از اتصال مجدد تا ۱۵۰ ثانیه تغییر را تأیید کنید.\n':'')+
    (edited()?'قوانین جدید روی همهٔ دستگاه‌ها اعمال می‌شود و اتصال ممکن است لحظه‌ای قطع شود.\n':'')+
    'اگر سرور انتخابی کار نکند، اینترنت ممکن است قطع شود.':'دستگاه‌ها دوباره مستقیم به منبع فعال اینترنت وصل می‌شوند.';
   const ok=await ask(on?'اعمال تنظیمات VPN':'خاموش کردن VPN',message,on?'تأیید و اعمال':'خاموش کردن',
    {detail:on?'سرور اصلی • '+select.selectedOptions[0].textContent:'',destructive:!on});
   if(ok&&(!on||(id===select.value&&canWrite())))return run(action);
  }
  function refresh(){return run();}
  refresh();
  return {refresh,busy:()=>busy,clear:()=>{clearInput();name.value='';switchMode(mode,true);}};
 }
});
