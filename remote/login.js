'use strict';
const form=document.querySelector('form'),btn=form.querySelector('button'),msg=form.querySelector('[role=alert]');
if(location.protocol!=='https:')document.querySelector('#warning').textContent='ارتباط HTTP رمزگذاری نشده است. رمز و نشست شما در مسیر قابل مشاهده‌اند.';
form.onsubmit=async e=>{
 e.preventDefault();
 if(btn.disabled)return;
 btn.disabled=true;msg.textContent='در حال بررسی…';
 try{
  const res=await fetch('/login',{method:'POST',headers:{'Content-Type':'application/json','X-X28':'1'},
   body:JSON.stringify({user:document.querySelector('#user').value,password:document.querySelector('#pass').value})});
  if(res.ok){location.replace('/');return;}
  msg.textContent=res.status===429?'ورود موقتاً محدود شده است. کمی بعد دوباره تلاش کنید.':'نام کاربری یا رمز عبور درست نیست.';
 }catch(e){msg.textContent='اتصال به مودم برقرار نشد.';}
 finally{document.querySelector('#pass').value='';btn.disabled=false;}
};
