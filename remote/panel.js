'use strict';
let allowed=false,expired=false,deadline=0,timeout,limit;
async function post(path,payload={}){
 const res=await fetch(path,{method:'POST',headers:{'X-X28':'1','Content-Type':'application/json'},body:JSON.stringify(payload)});
 if(res.status===401){expire();throw Error('session');}
 if(!res.ok)throw Error('unavailable');
 return res.status===204?null:res.json();
}
function expire(){
 if(expired)return;
 expired=true;
 document.querySelector('main').replaceChildren();
 location.replace('/');
}
async function logout(){
 document.querySelector('main').replaceChildren();
 try{await post('/logout');}finally{expire();}
}
document.querySelector('header button').onclick=logout;
window.addEventListener('pageshow',e=>{if(e.persisted)expire();});
const L={remote:true,resource:()=>'/font',hasViewPermission:()=>allowed,
 require:async name=>{if(name==='x28-manager.resources')return resourcesView;throw Error('access');}};
const poll={add:(cb,t)=>setInterval(cb,t*1000)},view={extend:o=>o},baseclass=view;
const packages={mount:()=>({busy:()=>false,check:()=>{}})};
const rpc={declare:({method,params=[]})=>(...args)=>post('/rpc',{method,params:Object.fromEntries(params.map((k,i)=>[k,args[i]]))})};
async function mount(app){
 const info=await post('/session');
 allowed=info.radio;
 limit=info.idle*60000;
 document.querySelector('header span').textContent=(location.protocol==='https:'?'دسترسی از راه دور':'ارتباط ناامن HTTP')+' · خروج پس از '+info.idle+' دقیقه بی‌فعالیتی';
 let last=0,trailing;
 function arm(){
  deadline=Date.now()+limit;
  clearTimeout(timeout);
  timeout=setTimeout(expire,limit);
 }
 function touch(){
  if(expired||Date.now()>=deadline)return expire();
  last=Date.now();
  post('/activity').then(arm,()=>{});
 }
 arm();
 for(const name of ['pointerdown','keydown','wheel','touchstart'])window.addEventListener(name,e=>{
  if(!e.isTrusted||document.hidden)return;
  clearTimeout(trailing);
  if(Date.now()-last>10000)touch();
  else trailing=setTimeout(touch,1000);
 },{passive:true});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()>=deadline)expire();});
 document.querySelector('main').append(app.render());
}
