'use strict';
'require baseclass';
'require rpc';

// Every persisted or shared field is reconstructed from an allowlist. Never keep
// error text, stack traces, RPC inputs, response bodies, addresses or log lines.
const storageKey='x28.manager.errors';
const methods=new Set(('status signal trial keep undo tune speed egress vpn vpn_status ussd uplink uplink_status '+
 'update_check install_update install_engine engine_check update_engine install_remote remove_engine remove_remote install_status sms_list sms_send panel messages resources packages remote').split(' '));
const codes=new Set(('failed transport load backend unavailable unsupported conflict apply verify restore watch tune timeout '+
 'busy changed restart missing engine modules pending resources route scan overlap download checksum opkg storage feeds '+
 'fetch cert http limit version session expired rejected invalid input profile link format parse held unmanaged exists prepare '+
 'active remove_failed remove_package experimental name node operator pref reload rules trial access TypeError ReferenceError SyntaxError RangeError URIError Error').split(' '));
const position=/^(?:(?:x28-manager|messages|vpn|uplink|speed|packages|resources|diagnostics)\.js|service|vpn|uplink|speed|packages|(?:profiles|policy|clients|wlan|subscription|model|import|ussd|link|egress|resources|uplink-plan)\.lua):\d{1,4}(?::\d{1,4})?$/;
const stages=new Set(('dns connect partial http write timeout tls redirect cert empty send receive limit ca_store curl_missing curl_result curl '+
 'installed json release tag asset digest ubus_connect wan_status wan_config radio_status rpc_http rpc_ubus rpc_json rpc_frame '+
 'rpc_session rpc_timeout rpc_abort rpc_network rpc_error rpc_empty').split(' '));
const engines=new Set(['xray','mihomo','openvpn','openconnect']);
const jobs=new Set(['install_engine','install_update','update_engine','engine_check','install_remote','remove_engine','remove_remote']);
const milestones=new Set(['start','dns','tcp','tls','first_byte']);
const read=rpc.declare({object:'x28.manager',method:'diagnostics',reject:true,nobatch:true});
const integer=(value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max;
const timestamp=value=>integer(value,1,9999999999999);
const duration=start=>Math.min(600000,Math.max(0,Math.round(performance.now()-start)));
function details(input={}){
 const d={};
 if(stages.has(input.stage))d.stage=input.stage;
 if(milestones.has(input.after))d.after=input.after;
 if(engines.has(input.engine))d.engine=input.engine;
 if(input.target==='file')d.target='file';
 if(input.offline===true)d.offline=true;
 if(integer(input.http,100,599)||input.http===0)d.http=input.http;
 if(integer(input.curl,0,255))d.curl=input.curl;
 if(integer(input.ubus,0,255))d.ubus=input.ubus;
 if(integer(input.rpc,-32768,-32000))d.rpc=input.rpc;
 if(integer(input.net_ms,0,600000))d.net_ms=input.net_ms;
 if(integer(input.rpc_ms,0,600000))d.rpc_ms=input.rpc_ms;
 return d;
}
function entry(source,code,at,input){
 return {source,code:codes.has(code)?code:'failed',at:typeof at==='string'&&position.test(at)?at:'',...details(input)};
}
let history=[];
try{
 const saved=sessionStorage.getItem(storageKey);
 if(saved&&saved.length<=6144){
  const rows=JSON.parse(saved);
  if(Array.isArray(rows))for(const row of rows.slice(0,12)){
   if(!methods.has(row?.source)||!codes.has(row.code)||!integer(row.count,1,999))continue;
   const clean=entry(row.source,row.code,row.at,row);
   clean.count=row.count;
   for(const k of ['first','last','ok'])if(timestamp(row[k]))clean[k]=row[k];
   history.push(clean);
  }
 }
}catch(e){}
function save(){
 try{sessionStorage.setItem(storageKey,JSON.stringify(history));}catch(e){}
}
function record(source,code,location,input){
 if(!methods.has(source))return;
 const e=entry(source,code,location,input),now=Date.now();
 const index=history.findIndex(row=>row.source===source&&row.code===e.code&&row.at===e.at&&row.stage===e.stage&&
  row.engine===e.engine&&row.target===e.target&&row.after===e.after&&row.http===e.http&&row.curl===e.curl&&row.ubus===e.ubus&&row.rpc===e.rpc);
 const prev=index<0?null:history.splice(index,1)[0];
 history.unshift({...e,count:Math.min(999,(prev?.count||0)+1),first:prev?.first||now,last:now});
 if(history.length>12)history.pop();
 save();
 return e;
}
function succeeded(method){
 if(method!=='status'&&method!=='signal'&&method!=='update_check')return;
 let changed=false;
 for(const row of history){
  if(row.source===method&&!row.ok){row.ok=Date.now();changed=true;}
 }
 if(changed)save();
}

function exception(error,fallback,frame){
 const stack=typeof error?.stack==='string'?error.stack.slice(0,2048):'';
 const match=((frame||'')+'\n'+stack).match(/\/(?:view\/(x28-manager)|x28-manager\/(messages|vpn|uplink|speed|packages|resources|diagnostics))\.js(?:\?[^:\s)]*)?:(\d{1,4}):(\d{1,4})\b/);
 if(match){
  const file=match[1]||match[2];
  record(methods.has(file)?file:'panel',error?.name||'Error',file+'.js:'+match[3]+':'+match[4]);
 }else if(fallback)record(fallback,'load');
}
window.addEventListener('error',e=>exception(e.error,null,e.filename+':'+e.lineno+':'+e.colno));
window.addEventListener('unhandledrejection',e=>exception(e.reason));

// LuCI 23.05 embeds codes in RPCError.message. Extract only the documented
// numeric tokens. Unknown failures remain explicitly unidentified.
function transport(error){
 const msg=typeof error?.message==='string'?error.message.slice(0,512):'';
 const d={stage:'rpc_error',offline:navigator.onLine===false};
 const http=msg.match(/failed with HTTP error (\d{3}):/);
 const ubus=msg.match(/failed with ubus code (\d{1,3}):/);
 const rpcCode=msg.match(/failed with error (-\d{5}):/);
 if(error?.name==='SessionError')d.stage='rpc_session';
 else if(http||integer(error?.status,100,599)){d.stage='rpc_http';d.http=http?Number(http[1]):error.status;}
 else if(ubus){d.stage='rpc_ubus';d.ubus=Number(ubus[1]);}
 else if(rpcCode){d.stage='rpc_json';d.rpc=Number(rpcCode[1]);}
 else if(/returned invalid message frame/.test(msg)||error?.name==='SyntaxError')d.stage='rpc_frame';
 else if(/XHR request timed out/.test(msg)||error?.name==='TimeoutError')d.stage='rpc_timeout';
 else if(/XHR request aborted by browser/.test(msg)||error?.name==='AbortError')d.stage='rpc_abort';
 else if(/Failed to fetch|NetworkError/.test(msg)||error?.name==='NetworkError')d.stage='rpc_network';
 return d;
}
async function observe(method,call,args,probe=false){
 const start=performance.now();
 let result;
 try{result=await call(...args);}
 catch(error){
  const failure=record(method,'transport','',{...transport(error),rpc_ms:duration(start)});
  if(probe)return failure;
  throw error;
 }
 const rpc_ms=duration(start);
 let failure;
 if(result?.error){
  const source=method==='install_status'&&jobs.has(result.operation)?result.operation:method;
  failure=record(source,result.error,result.location,{...details(result),rpc_ms});
 }else if(!result||method==='status'&&!result.config||method==='update_check'&&!result.current){
  failure=record(method,'unavailable','',{stage:method==='status'&&result?'wan_config':'rpc_empty',rpc_ms});
 }else{
  if(method==='install_status'&&result.engines){
   for(const engine of engines){
    const item=result.engines[engine];
    if(item?.error)record('engine_check',item.error,item.location,{...details(item),engine});
   }
  }
  succeeded(method);
 }
 if(probe)return failure||{source:method,code:'OK',...details(result),rpc_ms};
 return result;
}
function declare(options){
 const call=rpc.declare(options);
 return (...args)=>observe(options.method,call,args);
}
// No update notification, installation, log stream or extra background polling.
const statusTest=rpc.declare({object:'x28.manager',method:'status',params:['scores','resources'],reject:true,nobatch:true});
const releaseTest=rpc.declare({object:'x28.manager',method:'update_check',reject:true,nobatch:true});
let checking;
function recheck(){
 if(!checking)checking=Promise.all([
  observe('status',statusTest,['no','no'],true),
  observe('update_check',releaseTest,[],true)
 ]).finally(()=>{checking=null;});
 return checking;
}

const components=new Set(('kernel rpcd uhttpd procd netifd pstore x28-manager x28-mipc x28-clock x28-tunnels '+
 'x28-uplink ql_ril_service passwall2 xray mihomo openvpn openconnect').split(' '));
const faults=new Set(('panic oom segfault crash-loop oops lockup watchdog storage-full lua-error timeout failed error fatal '+
 'refused unreachable certificate permission bind dns').split(' '));
const utc=t=>new Date(t).toISOString().replace(/\.\d{3}Z$/,'Z');
function line(e){
 let text=e.source+' / '+e.code+(e.at?' @ '+e.at:'')+(e.count>1?' (x'+e.count+')':'');
 for(const key of ['engine','target','stage','after','curl','http','ubus','rpc','net_ms','rpc_ms']){
  if(e[key]!=null)text+=' '+key+'='+e[key];
 }
 if(e.offline)text+=' browser=offline';
 if(e.last)text+='\n  '+(e.count>1&&e.first?'first='+utc(e.first)+' ':'')+'last='+utc(e.last);
 else if(e.count)text+='\n  legacy record (time unavailable)';
 if(e.ok)text+=' next_OK='+utc(e.ok);
 return text;
}
function format(data,tests,readFailure){
 const version=value=>typeof value==='string'&&/^\d{1,3}\.\d{1,3}\.\d{1,3}(-\d{1,3})?$/.test(value)?value:'?';
 const lines=['X28 Manager '+version(data?.panel)+' | OpenWrt '+version(data?.openwrt)+' | Linux '+version(data?.kernel)];
 const events=Array.isArray(data?.events)?data.events.slice(0,8).filter(e=>components.has(e?.source)&&faults.has(e.code)&&integer(e.count,1,999)):[];
 if(tests){
  lines.push('','Recheck '+utc(tests.time));
  for(const e of tests.results)lines.push(line(e));
 }
 lines.push('','Panel history');
 if(!history.length)lines.push('No recorded errors');
 for(const entry of history)lines.push(line(entry));
 lines.push('','Modem');
 if(integer(data?.uptime,0,2147483647))lines.push('Uptime '+data.uptime+' s');
 if(integer(data?.available_kb,0,67108864))lines.push('MemAvailable '+data.available_kb+' KiB');
 if(readFailure)lines.push(line(readFailure));
 if(!data?.logread)lines.push('System log unavailable');
 else if(!events.length)lines.push('No matching events in recent log sample');
 for(const e of events){
  const time=typeof e.time==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(e.time)?' last='+e.time+' (modem local)':'';
  lines.push(e.source+' / '+e.code+(e.count>1?' (x'+e.count+')':'')+time);
 }
 const first=tests?.results.find(e=>e.code!=='OK')||history.find(e=>!e.ok)||readFailure||history[0]||events[0];
 const title='[X28] '+(first?first.source+' / '+first.code+(first.stage?' / '+first.stage:'')+(first.http?' HTTP '+first.http:''):'5G Manager');
 const url=new URL('https://github.com/amirzarei-pro/x28-5g-manager/issues/new');
 url.searchParams.set('title',title);
 const body=lines.join('\n');
 url.searchParams.set('body','~~~\n'+body+'\n~~~');
 return {body,title,url};
}

function advice(e){
 if(e.code==='OK')return 'پاسخ موفق در '+e.rpc_ms+' میلی‌ثانیه';
 if(e.ok)return 'پس از خطا، پاسخ موفق دریافت شد. زمان‌ها در گزارش آمده‌اند.';
 if(e.offline)return 'مرورگر آفلاین بود. اتصال دستگاه به شبکهٔ مودم را بررسی کنید.';
 if(e.stage==='http'){
  if(e.http===429)return 'تعداد درخواست‌ها زیاد بوده است. کمی بعد دوباره امتحان کنید.';
  if(e.http===403)return 'دسترسی رد شد. محدودیت درخواست‌های GitHub یا مسیر دسترسی را بررسی کنید.';
  if(e.http===404)return 'انتشار پیدا نشد. وجود نسخهٔ عمومی و پایدار را در GitHub بررسی کنید.';
  if(e.http>=500)return 'سرور یا واسطهٔ شبکه پاسخ خطا داد. کمی بعد دوباره امتحان کنید.';
  return 'پاسخ HTTP '+e.http+' دریافت شد. دسترسی مودم به GitHub را بررسی کنید.';
 }
 if(e.stage==='timeout'){
  const step={start:'پیش از ثبت پاسخ DNS',dns:'پس از DNS',tcp:'پس از اتصال TCP',tls:'پس از برقراری TLS',first_byte:'پس از شروع دریافت'};
  return 'مهلت دریافت '+(step[e.after]||'از GitHub')+' تمام شد. مسیر اینترنت مودم را بررسی کنید.';
 }
 if(e.stage==='rpc_http'&&(e.http===401||e.http===403)||e.stage==='rpc_session'||e.stage==='rpc_ubus'&&e.ubus===6)
  return 'نشست یا مجوز دسترسی را بررسی کنید و دوباره وارد LuCI شوید.';
 if(e.stage==='rpc_ubus'&&e.ubus===4)return 'سرویس یافت نشد. ثبت x28.manager در ubus را بررسی کنید.';
 if(e.stage==='rpc_ubus'&&e.ubus===7)return 'مهلت پاسخ ubus تمام شد. بار مودم و رویدادهای rpcd را بررسی کنید.';
 const hints={
  dns:'نام دامنهٔ GitHub به نشانی تبدیل نشد. DNS مودم را بررسی کنید.',
  connect:'اتصال برقرار نشد. دسترسی خروجی مودم به پورت ۴۴۳ را بررسی کنید.',
  cert:'گواهی تأیید نشد. تاریخ و ساعت مودم و گواهی‌های CA را بررسی کنید.',
  ca_store:'فایل گواهی‌های CA روی مودم خوانده نشد. بستهٔ ca-bundle را بررسی کنید.',
  tls:'ارتباط امن برقرار نشد. ساعت مودم و مسیر HTTPS را بررسی کنید.',
  partial:'پاسخ ناقص بود. پایداری اتصال مودم را بررسی کنید.',
  json:'پاسخ GitHub قابل پردازش نبود. مسیر API و فیلترهای شبکه را بررسی کنید.',
  release:'ساختار پاسخ معتبر نیست. انتشار پایدار GitHub را بررسی کنید.',
  installed:'نسخهٔ پنل خوانده نشد. وضعیت بسته را در opkg بررسی کنید.',
  asset:'فایل مناسب این نسخه و معماری در انتشار پیدا نشد.',
  digest:'هش معتبر SHA-256 در انتشار موجود نیست. فایل انتشار را بررسی کنید.',
  limit:'حجم دریافت از سقف مجاز گذشت. اندازهٔ فایل یا پاسخ را بررسی کنید.',
  tag:'برچسب نسخهٔ GitHub معتبر نیست. قالب نسخه را بررسی کنید.',
  empty:'پاسخی از سرور دریافت نشد. اتصال مودم به GitHub را بررسی کنید.',
  curl_missing:'ابزار curl روی مودم در دسترس نیست. نصب بسته را بررسی کنید.',
  curl_result:'نتیجهٔ curl خوانده نشد. نسخه و قابلیت‌های curl را بررسی کنید.',
  ubus_connect:'ارتباط داخلی با ubus برقرار نشد. وضعیت ubusd را بررسی کنید.',
  wan_status:'پاسخ رابط WAN دریافت نشد. وضعیت network.interface.wan را بررسی کنید.',
  wan_config:'تنظیمات WAN موجود نیست. پروتکل x28_mipc را بررسی کنید.',
  radio_status:'دادهٔ رادیو خوانده نشد. وضعیت سیم‌کارت و سرویس رادیو را بررسی کنید.',
  rpc_frame:'پاسخ LuCI معتبر نبود. نشست و رویدادهای uhttpd را بررسی کنید.',
  rpc_empty:'پاسخ ناقص بود. نسخهٔ فایل‌های پنل و سرویس را بررسی کنید.',
  rpc_abort:'درخواست در مرورگر قطع شد. اتصال به مودم و بارگیری دوبارهٔ صفحه را بررسی کنید.',
  rpc_timeout:'پاسخ مودم به‌موقع نرسید. اتصال محلی، بار مودم و رویدادهای rpcd را بررسی کنید.',
  rpc_network:'ارتباط مرورگر با مودم برقرار نشد. شبکهٔ محلی را بررسی کنید.',
  rpc_http:'درخواست LuCI با خطای HTTP مواجه شد. رویدادهای uhttpd را بررسی کنید.',
  rpc_ubus:'فراخوانی ubus ناموفق بود. کد ubus و رویدادهای rpcd را بررسی کنید.',
  rpc_json:'خطای JSON-RPC رخ داد. کد rpc و سازگاری نسخهٔ پنل و سرویس را بررسی کنید.'
 };
 return hints[e.stage]||(!e.stage?'جزئیات کافی در رکورد قبلی نیست. آزمون دوباره را اجرا کنید.':
  'علت دقیق مشخص نشد. کدها و زمان رخداد را با رویدادهای مودم مقایسه کنید.');
}

async function open(root,{add,button}){
 if(root.querySelector('dialog[open]'))return;
 const dialog=add(root,'dialog','xm-report');
 dialog.setAttribute('aria-labelledby','xm-report-title');
 dialog.onclose=()=>dialog.remove();
 add(dialog,'style').textContent=`
  .xm .xm-report{position:fixed;inset:0;margin:auto;padding:22px;width:min(640px,94vw);max-height:92vh;overflow:auto;
   background:var(--paper);color:var(--ink);border:1px solid var(--line);border-radius:14px;font:inherit;text-align:right}
  .xm .xm-report::backdrop{background:#08192c99}
  .xm .xm-report[open]{display:flex;flex-direction:column;max-height:92dvh}
  .xm .xm-report>*{flex-shrink:0}
  .xm .xm-report strong{font-size:18px}
  .xm .xm-report .muted{margin:10px 0}
  .xm .xm-report .result{margin-top:8px;padding:8px 12px;color:var(--caution);background:var(--warn);border-radius:var(--curve)}
  .xm .xm-report .result.ok{color:var(--ok);background:var(--positive)}
  .xm .xm-report pre{font:13px/1.6 monospace;direction:ltr;text-align:left;padding:12px;margin:12px 0;max-height:35vh;overflow:auto;
   flex-shrink:1;min-height:110px;white-space:pre-wrap;background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:var(--curve);user-select:text}
  .xm .xm-report .primary{flex:1 1 158px;white-space:nowrap}
  @media(max-width:580px){
   .xm .xm-report{padding:14px}
   .xm .xm-report .muted{margin:6px 0}
   .xm .xm-report .result{font-size:13px}
   .xm .xm-report .rowx{gap:6px}
   .xm .xm-report .rowx button{padding-inline:6px;font-size:13px}
   .xm .xm-report .primary{flex-basis:100%}
   .xm .xm-report .rowx button:not(.primary){flex:auto}
  }
 `;
 const top=add(dialog,'div','spread');
 add(top,'strong','','گزارش خطا').id='xm-report-title';
 let tests,data,readFailure;
 const retry=button(top,'آزمون دوباره',async()=>{
  retry.disabled=send.disabled=copy.disabled=clear.disabled=true;
  retry.textContent='در حال بررسی…';
  tests={time:Date.now(),results:await recheck()};
  if(!dialog.open)return;
  await collect();
  if(dialog.open)draw();
 });
 retry.disabled=true;
 add(dialog,'div','muted',L.offlinePreview?'پیش‌نمایش آفلاین با داده‌های نمونه':
  'آزمون فقط وضعیت مودم و دسترسی به انتشار GitHub را بررسی می‌کند. چیزی نصب نمی‌شود.');
 const hints=add(dialog,'div');
 hints.setAttribute('aria-live','polite');
 const preview=add(dialog,'pre','','در حال خواندن رویدادهای اخیر…');
 preview.tabIndex=0;
 if(!L.offlinePreview)add(dialog,'div','muted','با ادامه، همین گزارش به فرم GitHub منتقل می‌شود. فقط پس از ثبت نهایی عمومی می‌شود.');
 const actions=add(dialog,'div','rowx');
 const send=button(actions,'ادامه در GitHub',null,'primary');
 send.disabled=true;
 const copy=button(actions,'کپی گزارش',async()=>{
  // Local LuCI often uses HTTP, where the Clipboard API is unavailable.
  const range=document.createRange(),selection=window.getSelection();
  range.selectNodeContents(preview);
  selection.removeAllRanges();
  selection.addRange(range);
  try{
   if(navigator.clipboard)await navigator.clipboard.writeText(preview.textContent);
   else if(!document.execCommand('copy'))return;
   copy.textContent='کپی شد';
   selection.removeAllRanges();
  }catch(e){preview.focus();}
 });
 copy.disabled=true;
 const clear=button(actions,'پاک کردن خطاهای پنل',()=>{
  history=[];
  tests=null;
  try{sessionStorage.removeItem(storageKey);}catch(e){}
  draw();
 });
 clear.disabled=true;
 button(actions,'بستن',()=>dialog.close()).autofocus=true;
 dialog.showModal();
 async function collect(){
  readFailure=null;
  const start=performance.now();
  try{data=await read();}
  catch(e){
   data=null;
   readFailure=entry('diagnostics','transport','',{...transport(e),rpc_ms:duration(start)});
  }
 }
 function draw(){
  hints.replaceChildren();
  for(const [method,label] of [['status','وضعیت مودم'],['update_check','بررسی آپدیت']]){
   const e=(tests?.results||history).find(item=>item.source===method);
   if(!e)continue;
   const box=add(hints,'div','result'+(e.code==='OK'||e.ok?' ok':''));
   add(box,'b','',label+' · ');
   box.append(advice(e));
  }
  const report=format(data,tests,readFailure);
  preview.textContent=report.title+'\n\n'+report.body;
  preview.scrollTop=0;
  copy.disabled=false;
  copy.textContent='کپی گزارش';
  clear.disabled=!history.length;
  retry.textContent='آزمون دوباره';
  if(!L.offlinePreview){
   send.disabled=retry.disabled=false;
   send.onclick=()=>window.open(report.url.href,'_blank','noopener,noreferrer');
  }
 }
 await collect();
 if(dialog.open)draw();
}

return baseclass.extend({declare,record,exception,open});
