-- Device exceptions precede Wi-Fi/LAN sources and then destination rules.
local fs=require 'nixio.fs'
local cfg='passwall2'
local function own(c,conf,k)return c:get(conf,k,'x28_managed')=='v1' end
local function prefix(addr)
 return type(addr)=='string' and addr:match('^(%d+%.%d+%.%d+%.)%d+$')
end
local function leases(networks)
 local out,occupied={},{}
 local f=io.open('/tmp/dhcp.leases','r')
 if not f then return out,occupied end
 for line in f:lines() do
  local expiry,mac,addr,name=line:match('^(%d+) (%S+) (%S+) (%S+)')
  if mac and mac:match('^%x%x:%x%x:%x%x:%x%x:%x%x:%x%x$') and
    (expiry=='0' or tonumber(expiry)>os.time()) then
   mac=mac:lower()
   occupied[addr]=mac
   if networks[prefix(addr)] then
    out[mac]={ip=addr,mac=mac,name=name~='*' and name:match('^[%w_.%-]+$') and name:sub(1,48) or ''}
   end
  end
 end
 f:close()
 return out,occupied
end
local function read(c,id,p)
 p.devices={}
 -- Read the primary from an older configuration until the next explicit apply.
 if id=='XmAuto' and own(c,cfg,id) then
  local nodes=c:get(cfg,id,'balancing_node')
  id=type(nodes)=='table' and nodes[1] or nodes
 end
 c:foreach(cfg,'shunt_rules',function(v)
  if v.x28_managed=='v1' and v.x28_mac and v.x28_route then
   p.devices[#p.devices+1]={ip=v.source:match('^%S+'),mac=v.x28_mac,route=v.x28_route}
  end
 end)
 return id,p
end
local function status(c,r)
 local networks={}
 for _,net in ipairs(r.policy.networks)do if net.prefix then networks[net.prefix]=true end end
 local list=leases(networks)
 r.clients={}
 for _,v in pairs(list)do r.clients[#r.clients+1]=v end
 for _,v in ipairs(r.policy.devices)do if list[v.mac] then v.ip=list[v.mac].ip end end
 table.sort(r.clients,function(a,b)return a.ip<b.ip end)
 r.trial=fs.access('/tmp/x28-wlan/pending') or false
end
local function clean(c)
 local remove={}
 c:foreach(cfg,'shunt_rules',function(v)
  if v.x28_managed=='v1' and v['.name']:match('^XmSrc%d+$') then remove[#remove+1]=v['.name'] end
 end)
 for _,k in ipairs(remove)do assert(c:delete(cfg,k)) end
 if own(c,cfg,'XmAuto') then assert(c:delete(cfg,'XmAuto')) end
end
-- dnsmasq selects the matching subnet when a MAC has a reservation on each.
local function reserve(c,devices,plan,occupied)
 local previous,external,wanted={}, {},{}
 c:foreach('dhcp','host',function(v)
  local key=v['.name']
  if v.x28_managed=='v1' and key:match('^xm_pin_[%x_]+$') then
   previous[key]=v
   if v.ip and not occupied[v.ip] then occupied[v.ip]=v.mac end
  else
   local names=type(v.mac)=='table' and table.concat(v.mac,' ') or v.mac or ''
   if v.ip then occupied[v.ip]='reserved' end
   for mac in names:lower():gmatch('%x%x:%x%x:%x%x:%x%x:%x%x:%x%x')do
    if prefix(v.ip) then
     external[mac..prefix(v.ip)]=v.ip
     occupied[v.ip]=mac
    else external[mac]=true end
   end
  end
 end)
 local bases={plan.main}
 for p in pairs(plan.after)do if p~=plan.main then bases[#bases+1]=p end end
 for _,v in ipairs(devices)do
  if external[v.mac] then return false end
  v.addresses={}
  for _,p in ipairs(bases)do
   local key='xm_pin_'..v.mac:gsub(':','')..(p==plan.main and '' or '_'..p:match('(%d+)%.$'))
   local saved=previous[key]
   local fixed=external[v.mac..p]
   local addr=prefix(v.ip)==p and v.ip or fixed or (saved and saved.ip)
   if not addr then
    for i=20,99 do if not occupied[p..i] then addr=p..i;break end end
   end
   if not addr or prefix(addr)~=p or (occupied[addr] and occupied[addr]~=v.mac) or
       fixed and fixed~=addr then return false end
   occupied[addr]=v.mac
   v.addresses[#v.addresses+1]=addr
   if not fixed then
    if not saved and c:get('dhcp',key) then return false end
    wanted[key]=true
    if not saved or saved.ip~=addr or saved.mac~=v.mac then
     assert(c:set('dhcp',key,'host'))
     assert(c:set('dhcp',key,'mac',v.mac))
     assert(c:set('dhcp',key,'ip',addr))
     assert(c:set('dhcp',key,'x28_managed','v1'))
    end
   end
  end
 end
 for key in pairs(previous)do if not wanted[key] then assert(c:delete('dhcp',key)) end end
 return true
end
local function bind(c,id,t,valid,section,data,wlan)
 local old={}
 read(c,id,old)
 if t.devices==nil and #old.devices>0 then return nil,'reload' end
 t.devices=t.devices or {}
 if type(t.devices)~='table' or #t.devices>24 then return nil,'clients' end
 local function server(k)
  return type(k)=='string' and k:match('^[%w_]+$') and valid(c:get_all(cfg,k))
 end
 local plan,problem=wlan.plan(c,t,server)
 if not plan then return nil,problem end
 local active,seen={},{}
 local live,occupied=leases(plan.before)
 for _,v in ipairs(old.devices)do active[v.mac]=v.ip end
 for _,v in ipairs(t.devices)do
  if type(v)~='table' or type(v.mac)~='string' or not v.mac:match('^%x%x:%x%x:%x%x:%x%x:%x%x:%x%x$') or
    not plan.before[prefix(v.ip)] or seen[v.ip] or seen[v.mac] or
    (v.route~='_direct' and v.route~='_default' and not server(v.route)) then return nil,'clients' end
  local l=live[v.mac]
  if (l and l.ip or active[v.mac])~=v.ip or occupied[v.ip] and occupied[v.ip]~=v.mac then return nil,'lease' end
  seen[v.mac]=true;seen[v.ip]=true
 end
 if not reserve(c,t.devices,plan,occupied) then return nil,'lease' end
 clean(c)
 local n=0
 local function source(address,target,mac,net)
  n=n+1
  local k='XmSrc'..n
  if c:get(cfg,k) then return false end
  section(k,'shunt_rules',{remarks=k,group=data.shunt_group,network='tcp,udp',source=address,
   x28_mac=mac,x28_net=net,x28_route=target})
  data[k]=target
  return true
 end
 for _,v in ipairs(t.devices)do
  if not source(table.concat(v.addresses,' '),v.route,v.mac) then return nil,'collision' end
 end
 for _,v in ipairs(plan.rules)do
  if not source(v.source,v.route,nil,v.id) then return nil,'collision' end
 end
 return n>0
end
return {read=read,status=status,bind=bind}
