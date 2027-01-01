'use strict';
'require baseclass';

return baseclass.extend({
 mount:function(host,{add}){
  const finite=Number.isFinite;
  const num=(p,cls='')=>add(p,'b','num '+cls,'—');
  const temp=x=>finite(x)?x.toFixed(1)+' °C':'—';
  const percent=x=>finite(x)?x.toFixed(1)+'%':'—';
  const size=x=>finite(x)?(x/1024).toFixed(1)+' MiB':'—';
  const usage=(a,b)=>{
   if(!a||!b)return null;
   const ticks=b.total-a.total,idle=b.idle-a.idle;
   return ticks>0&&idle>=0&&idle<=ticks?100*(ticks-idle)/ticks:null;
  };
  const section=add(host,'div','xmres'),head=add(section,'div','spread rtop');
  add(head,'strong','','منابع مودم');
  const state=add(head,'span','rstate');state.setAttribute('role','status');
  const grid=add(section,'div','rgrid'),compute=add(grid,'div'),side=add(grid,'div');
  const hero=add(compute,'div','rhero'),summary=add(hero,'div'),freq=add(hero,'div');
  add(summary,'span','','مصرف پردازنده');
  const total=num(summary,'rmain');
  add(freq,'small','','فرکانس فعلی');
  const mhz=num(freq,'rfreq');
  const columns=add(compute,'div','rrow rcols');
  for(const s of ['هسته','','مصرف','دما'])add(columns,'span','',s);
  const cores=add(compute,'div'),rows=new Map();
  function meter(parent){
   const track=add(parent,'span','rtrack'),fill=add(track,'i');
   track.setAttribute('aria-hidden','true');
   return value=>{
    track.classList.toggle('empty',!finite(value));
    fill.style.width=(finite(value)?Math.max(0,Math.min(100,value)):0)+'%';
   };
  }
  function core(id){
   if(!rows.has(id)){
    const line=add(cores,'div','rrow');
    add(line,'span','num','CPU '+id.slice(3));
    rows.set(id,{line,bar:meter(line),use:num(line),heat:num(line)});
   }
   return rows.get(id);
  }
  const heat=add(side,'div','rheat'),sensors={};
  for(const [k,label] of [['soc_max','دمای تراشه'],['md_4g','مودم 4G'],['md_5g','مودم 5G']]){
   const item=add(heat,'div');
   add(item,'span','',label);sensors[k]=num(item,'r'+k);
  }
  function pool(label,key){
   const item=add(side,'div','rpool '+key),title=add(item,'div','spread');
   add(title,'b','',label);
   const pct=num(title),bar=meter(item),detail=add(item,'div','muted');
   const used=add(detail,'span','','مصرف '),consumed=num(used);
   used.append(' از ');const capacity=num(used);
   const free=num(add(detail,'span','','در دسترس '));
   return data=>{
    const ratio=data&&data.total>0?100*data.used/data.total:null;
    pct.textContent=percent(ratio);bar(ratio);
    consumed.textContent=size(data?.used);capacity.textContent=size(data?.total);free.textContent=size(data?.available);
   };
  }
  const ram=pool('حافظهٔ موقت · RAM','rram'),flash=pool('فضای ذخیره‌سازی · Overlay','rflash');
  const foot=add(section,'div','spread muted rfoot'),uptime=add(foot,'span');
  add(foot,'span','','مصرف CPU میانگین فاصلهٔ بین دو خوانش است.');
  let prev,clock0;
  function reset(){
   prev=null;clock0=null;
   state.className='rstate';state.textContent='در حال اندازه‌گیری…';
   total.textContent='—';mhz.textContent='—';uptime.textContent='';
   for(const row of rows.values()){row.use.textContent=row.heat.textContent='—';row.bar(null);}
   for(const node of Object.values(sensors))node.textContent='—';
   ram(null);flash(null);
  }
  function failed(){reset();state.textContent='اطلاعات منابع در دسترس نیست';}
  function paint(data,clock){
   if(!data?.cpu?.cpu){failed();return;}
   if(clock<clock0||clock-clock0>30)prev=null;
   const pct=usage(prev?.cpu,data.cpu.cpu);
   total.textContent=percent(pct);
   mhz.textContent=finite(data.mhz)?data.mhz+' MHz':'—';
   const th=data.thermal||{};
   for(const k of Object.keys(sensors))sensors[k].textContent=temp(th[k]);
   for(const [id,row] of rows)if(!data.cpu[id])row.line.hidden=true;
   for(const id of Object.keys(data.cpu).filter(k=>/^cpu\d+$/.test(k)).sort()){
    const obj=core(id),load=usage(prev?.[id],data.cpu[id]);
    obj.line.hidden=false;obj.use.textContent=percent(load);obj.bar(load);
    obj.heat.textContent=temp(th['cpu_little'+id.slice(3)]);
   }
   ram(data.ram);flash(data.flash);
   uptime.textContent=finite(clock)?'زمان روشن بودن مودم  '+Math.floor(clock/86400)+' روز و '+Math.floor(clock/3600)%24+' ساعت و '+Math.floor(clock/60)%60+' دقیقه':'';
   const warm=!prev;
   prev=data.cpu;clock0=clock;
   state.className='rstate live';
   state.textContent=warm?'در حال اندازه‌گیری CPU…':'آخرین خوانش  '+new Date().toLocaleTimeString('fa-IR');
  }
  return {reset,paint,failed};
 }
});
