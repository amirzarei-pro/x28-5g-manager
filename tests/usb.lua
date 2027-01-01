-- Run with Lua 5.1 + lua-cjson. No real configfs, shell commands or processes.
local json=require 'cjson'
local src=assert(io.open('root/usr/libexec/x28-manager/usb')):read('*a')
src=src:match('^[^\n]+\n(.*)local ok,result=pcall%(main%)')
local g='/config/usb_gadget/g1'
local c=g..'/configs/b.1'
local f=g..'/functions/rndis.x28'
local a=g..'/functions/acm.gs0'
local o=g..'/os_desc'
local mode='/sys/devices/platform/11201000.usb/cmode'
local udc='11201000.usb'
local status='/sys/class/udc/'..udc..'/state'
local kernel='/proc/sys/kernel/osrelease'
local state='/tmp/x28-usb/session'
local net='/sys/class/net/'
local lan=net..'br-lan/'
local function noop()end
local function fresh()
 local t={writes=0,ready='1',dev='rndis0',driver=true}
 local files={
  [kernel]='4.19.205',[mode]='1',[status]='not attached',[g..'/UDC']=udc,
  [g..'/idVendor']='0x2c7c',[g..'/idProduct']='0x7003',[g..'/bDeviceClass']='0x00',
  [g..'/bDeviceSubClass']='0x00',[g..'/bDeviceProtocol']='0x00',
  [o..'/use']='0',[o..'/b_vendor_code']='0x00',[o..'/qw_sign']='',
  [c]=true,[a]=true,['/dev/ttyGS0']=true,[lan..'bridge']=true,
  [lan..'address']='00:11:22:33:44:55',[lan..'bridge/vlan_filtering']='0',
  ['/proc/uptime']='1000.23 17.54',['/proc/sys/kernel/random/uuid']='ab-123',
 }
 local links={[c..'/f1']=a}
 local function write(p,v)
  if p:match('^/tmp/') then files[p]=v;return true end
  assert(p:sub(1,#g)==g or p==mode,p)
  t.writes=t.writes+1
  if t.bad==t.writes then return false end
  assert(not v:find('%z'))
  v=v:gsub('[%z\n]+$','')
  if p==g..'/UDC' and v=='' then files[status]='not attached' end
  if p==g..'/UDC' and v==udc then
   assert(files[p]=='')
   if links[c..'/x28'] then
    assert(not links[c..'/f1'] and files[a] and files[mode]=='3')
    local dev=net..t.dev
    files[f..'/ifname']=t.dev
    files[dev]=true
    files[dev..'/address']=files[f..'/dev_addr']
    files[dev..'/ifindex']='35'
   else assert(links[c..'/f1']==a and files[mode]=='1') end
  end
  files[p]=v
  return true
 end
 local function open(p)
  return {close=noop,read=function()return files[p] end,
   write=function(_,v)return write(p,v) and #v or 0 end,lock=function()return p~=t.locked end}
 end
 local fs={
  access=function(p)return files[p]~=nil or links[p]~=nil end,
  lstat=function(p,key)
   if not (files[p] or links[p]) then return nil end
   local s={type=links[p] and 'lnk' or 'dir',uid=0,modestr='rwx------'}
   if key then return s[key] end
   return s
  end,
  realpath=function(p)return links[p] end,
  dir=function(p)
   local entries={}
   for _,m in ipairs({files,links}) do
    for k in pairs(m) do
     local d,n=k:match('^(.*)/([^/]+)$')
     if d==p then entries[#entries+1]=n end
    end
   end
   local i=0
   return function()i=i+1;return entries[i]end
  end,
  symlink=function(target,p)
   assert(not links[p] and files[g..'/UDC']=='')
   if t.linkfail==p then return false end
   links[p]=target;return true
  end,
  unlink=function(p)assert(links[p] and files[g..'/UDC']=='');links[p]=nil;return true end,
  mkdir=function(p)
   if p==f then
    if t.mkdirfail then return false end
    files[f..'/class']='0x02';files[f..'/subclass']='0x06';files[f..'/protocol']='0x00'
   end
   files[p]=true;return true
  end,
  rmdir=function(p)
   assert(p==f and not links[c..'/x28'] and files[g..'/UDC']=='')
   for k in pairs(files) do
    if k:sub(1,#f)==f or k:sub(1,#net+#t.dev)==net..t.dev then files[k]=nil end
   end
   return true
  end
 }
 local nx={open=open,fork=function()return 123 end,pipe=function()
  return {read=function()return t.ready end,close=noop},{close=noop}
 end}
 local function execute(cmd)
  cmd=assert(cmd:match('^%((.-)%) </dev/null >/dev/null 2>&1$'))
  if cmd:match('^zcat /proc/config.gz') then return t.driver and 0 or 1 end
  if cmd:match('^brctl addif') or cmd:match(' master br%-lan') then
   if t.netfail then return 1 end
   files[lan..'brif/'..t.dev]=true
  elseif cmd:match('^brctl delif') then files[lan..'brif/'..t.dev]=nil
  elseif not cmd:match('^ip link set dev '..t.dev..' ') then error(cmd) end
  return 0
 end
 local modules={nixio=nx,['nixio.fs']=fs,['luci.jsonc']={parse=json.decode,stringify=json.encode},
  uci={cursor=function()return {get=function()return 'br-lan' end} end}}
 local env=setmetatable({arg={},require=function(name)return assert(modules[name])end,
  io={open=function(p)if files[p] then return open(p)end end,read=function()return t.input end},
  os={execute=execute,remove=function(p)files[p]=nil;return true end,
      rename=function(p,q)files[q]=files[p];files[p]=nil;return true end}}, {__index=_G})
 local fn=assert(loadstring(src..'return main,expire'))
 setfenv(fn,env)
 local main,expire=fn()
 function t.call(action,id)
  env.arg[1]=action and 'usb' or 'usb_status'
  t.input=json.encode({action=action,id=id})
  return main()
 end
 function t.restored()
  assert(not files[state] and not files[f] and not files[lan..'brif/'..t.dev])
  assert(links[c..'/f1']==a and not links[c..'/x28'] and not links[o..'/b.1'])
  assert(files[mode]=='1' and files[g..'/UDC']==udc and files[g..'/idProduct']=='0x7003')
  assert(files[o..'/use']=='0' and files[a] and not t.call().blocked)
 end
 t.expire=expire;t.files=files;t.links=links
 return t
end
local t=fresh()
assert(not t.call().blocked and t.writes==0 and not t.files['/tmp/x28-usb'])
assert(t.call('bogus').error=='input')
assert(t.call('stop','fake').error=='changed')
for k,v in pairs({[mode]='2',[status]='configured',[kernel]='5.15.167',[lan..'bridge/vlan_filtering']='1',
 [g..'/UDC']='other',[g..'/idProduct']='0x1234',[o..'/use']='1',[f]=true,[g..'/functions/ffs.adb']=true}) do
 local q=fresh();q.files[k]=v;assert(q.call('trial').error and q.writes==0,k)
end
t.links[c..'/f2']=a
assert(t.call('trial').error=='foreign')
t.links[c..'/f2']=nil
t.driver=false;assert(t.call('trial').error=='driver');t.driver=true
t.locked='/tmp/x28-manager.lock';assert(t.call('trial').error=='busy');t.locked=nil
t.ready='';assert(t.call('trial').error=='watch' and t.writes==0)
t.ready='1'
local r=t.call('trial')
assert(r.trial and r.remaining==150 and not r.connected,r.error)
assert(t.files[f..'/os_desc/interface.rndis/compatible_id']=='RNDIS')
local writes=t.writes
assert(t.call('keep',r.id).error=='verify')
assert(t.call('trial').error=='changed' and t.call('stop','wrong').error=='changed')
assert(t.writes==writes)
local p=net..t.dev..'/'
t.files[status]='configured';t.files[p..'carrier']='1'
t.files[p..'statistics/rx_bytes']='345'
assert(t.call('keep',r.id).error=='verify')
t.files[p..'statistics/tx_bytes']='567'
r=t.call('keep',r.id)
assert(r.active and not r.trial and r.download==567 and r.upload==345)
t.files['/proc/uptime']='1160.00'
assert(t.expire(r.id) and t.call().active)
t.links[c..'/f3']=a
assert(t.call('stop',r.id).error=='restore' and t.writes==writes)
t.links[c..'/f3']=nil
assert(not t.call('stop',r.id).active)
t.restored()
for i=1,writes do
 t=fresh();t.bad=i
 assert(t.call('trial').error=='apply',i)
 t.restored()
end
for _,k in ipairs({'netfail','mkdirfail','linkfail'}) do
 t=fresh();t[k]=o..'/b.1'
 assert(t.call('trial').error=='apply',k)
 t.restored()
end
t=fresh();t.dev='usb0'
r=t.call('trial');assert(r.active)
assert(not t.expire(r.id))
t.files['/proc/uptime']='1150.01'
assert(t.call('keep',r.id).error=='changed')
assert(t.expire('different') and t.call().active)
assert(t.expire(r.id))
t.restored()
-- After one successful session the inert OS signature can remain in RAM.
local nextTrial=t.call('trial')
assert(nextTrial.active)
t.bad=t.writes+1
assert(t.call('stop',nextTrial.id).error=='restore' and t.files[state])
t.bad=nil
assert(not t.call('stop',nextTrial.id).active)
t.restored()
print('USB simulation passed: safety checks, two-way traffic, stale IDs, expiry, conflicts and '..writes..' write failures')
