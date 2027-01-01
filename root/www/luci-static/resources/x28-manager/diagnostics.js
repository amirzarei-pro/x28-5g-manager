'use strict';
'require baseclass';
'require rpc';

// The tab retains only known categories and source positions. Never store RPC args,
// exception messages, URLs, stack text or modem log lines.
const storageKey='x28.manager.errors';
const methods=new Set(('status signal trial keep undo tune speed egress vpn vpn_status ussd uplink uplink_status '+
 'update_check install_update install_engine engine_check update_engine install_status sms_list sms_send panel messages resources packages').split(' '));
const codes=new Set(('failed transport load backend unavailable unsupported conflict apply verify restore watch tune timeout '+
 'busy changed restart missing engine modules pending resources route scan overlap download checksum opkg storage feeds '+
 'fetch cert http limit version session expired rejected invalid input profile link format parse '+
 'TypeError ReferenceError SyntaxError RangeError URIError Error').split(' '));
const position=/^(?:(?:x28-manager|messages|vpn|uplink|speed|packages|resources|diagnostics)\.js|service|vpn|uplink|speed|packages|(?:profiles|policy|clients|wlan|subscription|model|import|ussd|link|egress|resources|uplink-plan)\.lua):\d{1,4}(?::\d{1,4})?$/;
const read=rpc.declare({object:'x28.manager',method:'diagnostics',reject:true,nobatch:true});
let history=[];
try{
 const saved=sessionStorage.getItem(storageKey);
 if(saved&&saved.length<2048){
  const rows=JSON.parse(saved);
  if(Array.isArray(rows))history=rows.slice(0,12).filter(row=>row&&methods.has(row.source)&&codes.has(row.code)&&
   (row.at===''||typeof row.at==='string'&&position.test(row.at))&&Number.isInteger(row.count)&&row.count>0&&row.count<=999);
 }
}catch(e){}

function record(source,code,location){
 if(!methods.has(source))return;
 if(!codes.has(code))code='failed';
 const at=typeof location==='string'&&position.test(location)?location:'';
 const index=history.findIndex(row=>row.source===source&&row.code===code&&row.at===at);
 const count=index<0?1:Math.min(history.splice(index,1)[0].count+1,999);
 history.unshift({source,code,at,count});
 if(history.length>12)history.pop();
 try{sessionStorage.setItem(storageKey,JSON.stringify(history));}catch(e){}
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

function declare(options){
 const call=rpc.declare(options);
 return async function(...args){
  try{
   const result=await call(...args);
   if(result?.error)record(options.method,result.error,result.location);
   else if(!result||options.method==='status'&&!result.config)record(options.method,'unavailable');
   return result;
  }catch(error){
   record(options.method,'transport');
   throw error;
  }
 };
}

const components=new Set(('kernel rpcd uhttpd procd netifd pstore x28-manager x28-mipc x28-clock x28-tunnels '+
 'x28-uplink ql_ril_service passwall2 xray mihomo openvpn openconnect').split(' '));
const faults=new Set('panic oom segfault crash-loop oops lockup watchdog storage-full lua-error timeout failed error fatal'.split(' '));
function format(data){
 const version=value=>typeof value==='string'&&/^\d{1,3}\.\d{1,3}\.\d{1,3}(-\d{1,3})?$/.test(value)?value:'?';
 const lines=['X28 Manager '+version(data?.panel)+' | OpenWrt '+version(data?.openwrt)+' | Linux '+version(data?.kernel)];
 const events=Array.isArray(data?.events)?data.events.slice(0,8).filter(e=>components.has(e?.source)&&faults.has(e.code)&&Number.isInteger(e.count)&&e.count>0&&e.count<1000):[];
 const line=e=>e.source+' / '+e.code+(e.at?' @ '+e.at:'')+(e.count>1?' (x'+e.count+')':'');
 lines.push('','Panel');
 if(!history.length)lines.push('No recorded errors');
 for(const entry of history)lines.push(line(entry));
 lines.push('','Modem');
 if(!data?.logread)lines.push('System log unavailable');
 else if(!events.length)lines.push('No matching events');
 for(const {source,code,count} of events)lines.push(line({source,code,count}));
 const first=history[0]||events[0];
 const title='[X28] '+(first?first.source+' / '+first.code:'5G Manager');
 const url=new URL('https://github.com/amirzarei-pro/x28-5g-manager/issues/new');
 url.searchParams.set('title',title);
 const body=lines.join('\n');
 url.searchParams.set('body','~~~\n'+body+'\n~~~');
 return {body,title,url};
}

async function open(root,{add,button}){
 if(root.querySelector('dialog[open]'))return;
 const dialog=add(root,'dialog','xm-report');
 dialog.setAttribute('aria-labelledby','xm-report-title');
 dialog.onclose=()=>dialog.remove();
 add(dialog,'style').textContent=`
  .xm .xm-report{position:fixed;inset:0;margin:auto;padding:22px;width:min(540px,94vw);max-height:92vh;
   background:var(--paper);color:var(--ink);border:1px solid var(--line);border-radius:14px;font:inherit;text-align:right}
  .xm .xm-report::backdrop{background:#08192c99}
  .xm .xm-report strong{font-size:18px}
  .xm .xm-report .muted{margin:10px 0}
  .xm .xm-report pre{font:13px/1.65 monospace;direction:ltr;text-align:left;padding:12px;max-height:40vh;overflow:auto;
   white-space:pre-wrap;background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:var(--curve);user-select:text}
  .xm .xm-report .primary{flex:1 1 158px;white-space:nowrap}
  @media(max-width:470px){
   .xm .xm-report{padding:16px}
   .xm .xm-report .primary{flex-basis:100%}
   .xm .xm-report button:not(.primary){flex:auto}
  }
 `;
 add(dialog,'strong','','گزارش خطا').id='xm-report-title';
 add(dialog,'div','muted',L.offlinePreview?'پیش‌نمایش آفلاین با داده‌های نمونه':
  'خلاصه را بررسی کنید. در GitHub می‌توانید مراحل تکرار مشکل را بنویسید. با ثبت نهایی، گزارش عمومی می‌شود.');
 const preview=add(dialog,'pre','','در حال خواندن رویدادهای اخیر…');
 preview.setAttribute('aria-live','polite');
 const actions=add(dialog,'div','rowx');
 const send=button(actions,'ادامه در GitHub',null,'primary');
 send.disabled=true;
 const clear=button(actions,'پاک کردن خطاهای پنل',()=>{
  history=[];
  try{sessionStorage.removeItem(storageKey);}catch(e){}
  draw();
 });
 clear.disabled=true;
 button(actions,'بستن',()=>dialog.close()).autofocus=true;
 dialog.showModal();
 const data=await read().catch(()=>null);
 function draw(){
  const report=format(data);
  preview.textContent=report.title+'\n\n'+report.body;
  clear.disabled=!history.length;
  if(!L.offlinePreview){
   send.disabled=false;
   send.onclick=()=>window.open(report.url.href,'_blank','noopener,noreferrer');
  }
 }
 if(dialog.open)draw();
}

return baseclass.extend({declare,record,exception,open});
