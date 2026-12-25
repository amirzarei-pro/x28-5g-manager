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
  add(host,'style').textContent=`
   .xm .xmres{font-variant-numeric:tabular-nums}
   .xm .xmres .num{letter-spacing:0;white-space:nowrap;margin:0}
   .xm .xmres .rtop{padding-bottom:15px;border-bottom:1px solid var(--line)}
   .xm .xmres .rtop strong{font-size:18px}
   .xm .xmres .rstate{font-size:12px;display:flex;gap:7px;align-items:center;color:var(--sub)}
   .xm .xmres .rstate:before{content:'';height:7px;width:7px;border-radius:50%;background:#b4bdbb}
   .xm .xmres .rstate.live:before{background:#168262}
   .xm .xmres .rgrid{display:grid;grid-template-columns:1.05fr 1fr;gap:30px;margin:20px 0}
   .xm .xmres .rgrid>div{min-width:0}
   .xm .xmres .rhero{padding:17px 19px;border-radius:10px;color:var(--ink);background:var(--surface);display:flex;align-items:center;justify-content:space-between;gap:12px}
   .xm .xmres .rhero .rmain{font:bold 32px/1.28 Arial;display:block;letter-spacing:-1px;margin-top:4px;color:var(--ok)}
   .xm .xmres .rhero small{color:var(--sub);font-size:12px}
   .xm .xmres .rhero .rfreq{font-size:17px;display:block;color:var(--ink);text-align:left}
   .xm .xmres .rheat{display:grid;grid-template-columns:1.2fr 1fr 1fr;border-radius:10px;background:var(--warn);color:var(--caution);align-items:center;min-height:100px;padding:12px 0}
   .xm .xmres .rheat>div{text-align:center}
   .xm .xmres .rheat>div+div{border-right:1px solid var(--line)}
   .xm .xmres .rheat .num{display:block;font-size:18px;margin-top:4px}
   .xm .xmres .rheat>div:first-child .num{color:var(--caution);font-size:23px}
   .xm .xmres .rrow{display:grid;grid-template-columns:64px minmax(48px,1fr) 58px 77px;align-items:center;gap:8px;min-height:40px;border-bottom:1px solid var(--soft);font-size:13px}
   .xm .xmres .rrow .num{text-align:left}.xm .xmres .rrow:last-child{border:0}
   .xm .xmres .rcols{margin-top:5px;color:var(--sub);font-size:12px;}
   .xm .xmres .rcols>span+span{text-align:left}
   .xm .xmres .rtrack{display:block;overflow:hidden;background:var(--soft);height:8px;border-radius:3px;direction:ltr}
   .xm .xmres .rtrack>i{display:block;background:var(--pond);height:100%;width:0;border-radius:3px}
   .xm .xmres .rtrack.empty{opacity:.45}
   .xm .xmres .rpool{margin-top:18px}
   .xm .xmres .rpool .rtrack{height:10px;margin:7px 0 5px}
   .xm .xmres .rpool:last-child .rtrack>i{background:#378f87}
   .xm .xmres .rpool .muted{font-size:12px;display:flex;justify-content:space-between;gap:5px;flex-wrap:wrap}
   .xm .xmres .rpool .muted .num{font-weight:normal}
   .xm .xmres .rfoot{border-top:1px solid var(--line);padding-top:13px;font-size:12px}
   @container(max-width:790px){.xm .xmres .rgrid{grid-template-columns:100%;gap:18px}}
   @container(max-width:430px){.xm .xmres .rrow{grid-template-columns:49px minmax(36px,1fr) 47px 62px;gap:6px;font-size:12px}.xm .xmres .rheat{font-size:12px;min-height:86px}.xm .xmres .rheat .num{font-size:15px}.xm .xmres .rheat>div:first-child .num{font-size:18px}.xm .xmres .rhero{padding:14px}.xm .xmres .rhero .rmain{font-size:28px}.xm .xmres .rtop strong{font-size:16px}.xm .xmres .rpool .muted{font-size:11px}}
  `;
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
  let prev,clock0,warm;
  function reset(){
   prev=null;clock0=null;warm=true;
   state.className='rstate';state.textContent='در حال اندازه‌گیری…';
   total.textContent='—';mhz.textContent='—';uptime.textContent='';
   for(const row of rows.values()){row.use.textContent=row.heat.textContent='—';row.bar(null);}
   for(const node of Object.values(sensors))node.textContent='—';
   ram(null);flash(null);
  }
  function failed(){reset();warm=false;state.textContent='اطلاعات منابع در دسترس نیست';}
  function pause(){if(prev){prev=null;warm=true;state.className='rstate';state.textContent='آخرین نمونه · به‌روزرسانی متوقف است';}}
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
   warm=!prev;
   prev=data.cpu;clock0=clock;
   state.className='rstate live';
   state.textContent=warm?'در حال اندازه‌گیری CPU…':'آخرین خوانش  '+new Date().toLocaleTimeString('fa-IR');
  }
  return {reset,paint,failed,pause,warming:()=>warm};
 }
});
