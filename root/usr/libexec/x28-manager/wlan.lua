-- On X28 both radios and the switch normally share br-lan. Only split an AP
-- when its source policy differs from the wired LAN. Keep the original SSID,
-- key, radio and LAN firewall permissions. No extra VPN processes per radio.
local ip=require 'luci.ip'
local function values(v)
 if type(v)=='table' then return v end
 local out={}
 for word in (v or ''):gmatch('%S+')do out[#out+1]=word end
 return out
end
local function prefix(c,id)
 local addr=c:get('network',id,'ipaddr')
 if type(addr)=='string' and c:get('network',id,'netmask')=='255.255.255.0' then
  return addr:match('^(%d+%.%d+%.%d+%.)%d+$')
 end
end
local function own(c,conf,k)
 return c:get(conf,k,'x28_managed')=='v1'
end
local function list(c)
 local routes={}
 c:foreach('passwall2','shunt_rules',function(v)
  if v.x28_managed=='v1' and not v.x28_mac then
   if v.x28_net then routes[v.x28_net]=v.x28_route
   elseif v.source=='192.168.73.0/24' then routes.xm_ap=v.x28_route end
  end
 end)
 local lan={id='lan',name='LAN',band='lan',route=routes.lan or '',prefix=prefix(c,'lan')}
 local out={}
 c:foreach('wireless','wifi-iface',function(v)
  local id=v['.name']
  local names=values(v.network)
  local network=names[1]
  if v.mode~='ap' or not v.device or #names~=1 or not id:match('^[%w_]+$') or id=='lan' then return end
  local legacy=network=='xmdirect' and id=='xm_ap' and v.x28_managed=='v1'
  local split=network:match('^xmnet%d+$') and own(c,'network',network)
    and c:get('network',network,'x28_ap')==id
  if network~='lan' and not split and not legacy then return end
  local band=c:get('wireless',v.device,'band') or (v.device=='radio_5g' and '5g' or '2g')
  out[#out+1]={id=id,name=v.ssid or id,band=band,network=network,
   disabled=v.disabled=='1' or c:get('wireless',v.device,'disabled')=='1',
   separate=network~='lan',legacy=legacy or false,prefix=prefix(c,network),
   route=network=='lan' and lan.route or routes[id] or ''}
 end)
 out[#out+1]=lan
 return out
end
local function zone(c)
 local id,names
 c:foreach('firewall','zone',function(v)
  if v.name=='lan' then
   for _,k in ipairs(values(v.network))do
    if k=='lan' then id=v['.name'];names=values(v.network) end
   end
  end
 end)
 return id,names
end
local function ranges(c)
 local blocked={}
 local function block(addr,mask)
  if type(addr)~='string' then return end
  local base=ip.new(addr:match('^[^/]+') or '')
  if not base or not base:is4() then return end
  local net=ip.new(addr:find('/') and addr or addr..'/'..(mask or '24'))
  if net then blocked[#blocked+1]=net end
 end
 c:foreach('network','interface',function(v)
  for _,a in ipairs(values(v.ipaddr))do block(a,v.netmask)end
 end)
 c:foreach('network','route',function(v)if v.target~='0.0.0.0' and v.target~='0.0.0.0/0' then block(v.target,v.netmask) end end)
 c:foreach('network','device',function(v)if v.name then blocked[v.name]=true end end)
 return blocked
end
local function allocate(c,blocked)
 for i=74,99 do
  local name='xmnet'..i
  local p='192.168.'..i..'.'
  local free=not (c:get('network',name) or c:get('network',name..'br') or c:get('dhcp',name) or blocked['br-'..name])
  local net=ip.new(p..'0/24')
  for _,other in ipairs(blocked)do
   if net:contains(other:network()) or other:contains(net:network()) then free=false;break end
  end
  if free then blocked[#blocked+1]=net;return name,p end
 end
end
local function attach(c,ap,name,p)
 local function create(conf,k,kind,fields)
  assert(not c:get(conf,k))
  assert(c:set(conf,k,kind))
  assert(c:set(conf,k,'x28_managed','v1'))
  for a,b in pairs(fields)do assert(c:set(conf,k,a,b))end
 end
 local bridge='br-'..name
 create('network',name..'br','device',{name=bridge,type='bridge',bridge_empty='1',ipv6='0'})
 create('network',name,'interface',{device=bridge,proto='static',ipaddr=p..'1',netmask='255.255.255.0',delegate='0',x28_ap=ap})
 create('dhcp',name,'dhcp',{interface=name,start='100',limit='150',leasetime='12h',ra='disabled',dhcpv6='disabled'})
 assert(c:set('wireless',ap,'network',name))
end
local function plan(c,t,server)
 local nets=list(c)
 local lan=nets[#nets]
 local before,after,rules={}, {},{}
 if t.wifi~=nil or t.ssid~=nil or t.backup and t.backup~='' then return nil,'reload' end
 local targets={}
 if t.networks==nil then
  for _,n in ipairs(nets)do
   if n.separate or n.route~='' then return nil,'reload' end
   targets[n.id]=''
  end
 elseif type(t.networks)=='table' and #t.networks==#nets then
  for _,item in ipairs(t.networks)do
   if type(item)~='table' or type(item.id)~='string' or targets[item.id]~=nil then return nil,'reload' end
   local k=item.route
   if k~='' and k~='_direct' and k~='_default' and not server(k) then return nil,'networkNode' end
   targets[item.id]=k
  end
 else return nil,'reload' end
 local changed=false
 for _,n in ipairs(nets)do
  if targets[n.id]==nil then return nil,'reload' end
  if n.prefix then before[n.prefix]=true end
  if n~=lan and not n.legacy and n.separate~=(targets[n.id]~=targets.lan) then changed=true end
 end
 if changed and t.confirmNetworks~=true then return nil,'reload' end
 if not lan.prefix or c:get('network','lan','proto')~='static' then return nil,'wifi' end
 local zoneId,members,blocked
 if changed then
  zoneId,members=zone(c)
  if not zoneId or c:get('network','lan','device')~='br-lan' then return nil,'wifi' end
  blocked=ranges(c)
 end
 for _,n in ipairs(nets)do
  local target=targets[n.id]
  local separate=n~=lan and (n.legacy or target~=targets.lan)
  if separate and not n.separate then
   local name,p=allocate(c,blocked)
   if not name then return nil,'wifi' end
   attach(c,n.id,name,p)
   members[#members+1]=name
   n.prefix=p
  elseif not separate and n.separate then
   local name=n.network
   if not own(c,'network',name..'br') or not own(c,'dhcp',name) then return nil,'collision' end
   local shared=false
   c:foreach('wireless','wifi-iface',function(v)
    if v['.name']~=n.id then for _,k in ipairs(values(v.network))do if k==name then shared=true end end end
   end)
   if shared then return nil,'collision' end
   assert(c:set('wireless',n.id,'network','lan'))
   assert(c:delete('network',name));assert(c:delete('network',name..'br'));assert(c:delete('dhcp',name))
   for j=#members,1,-1 do if members[j]==name then table.remove(members,j)end end
   n.prefix=lan.prefix
  end
  if n==lan or separate then
   if not n.prefix or after[n.prefix] then return nil,'wifi' end
   after[n.prefix]=true
   if target~='' then rules[#rules+1]={id=n.id,route=target,source=n.prefix..'0/24'} end
  end
 end
 if changed then assert(c:set('firewall',zoneId,'network',members)) end
 return {before=before,after=after,rules=rules,main=lan.prefix}
end
return {list=list,plan=plan}
