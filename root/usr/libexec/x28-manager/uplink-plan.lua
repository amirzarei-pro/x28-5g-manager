-- Plan in memory. All device names, protocols and zones are fixed by the X28 image.
local M={}
local iface={sim='wan',wire='xmwire',wifi='xmsta'}
local function words(v)
 if type(v)=='table' then return v end
 local out={};for k in (v or ''):gmatch('%S+')do out[#out+1]=k end
 return out
end
local function contains(t,key)
 for _,k in ipairs(t)do if k==key then return true end end
end
function M.profile(p)
 if type(p)~='table' or type(p.ssid)~='string' or #p.ssid<1 or #p.ssid>32 or p.ssid:find('%c') then return end
 local ch=p.channel
 if type(ch)~='number' or ch%1~=0 or not (p.band=='2g' and ch>=1 and ch<=14 or p.band=='5g' and ch>=36 and ch<=177) then return end
 if not ({none=true,psk2=true,sae=true,['sae-mixed']=true,['psk-mixed']=true})[p.enc] then return end
 if p.enc~='none' and (type(p.key)~='string' or #p.key<8 or #p.key>63 or p.key:find('%c'))then return end
 return {ssid=p.ssid,channel=ch,band=p.band,enc=p.enc,key=p.enc~='none' and p.key or nil}
end
function M.plan(c,old,t,carrier)
 local order=t.order
 if type(order)~='table' or #order<1 or #order>3 or t.mode~=(#order==1 and 'manual' or 'auto') then return nil,'order' end
 local rank={}
 for i,k in ipairs(order)do
  if not iface[k] or rank[k] then return nil,'order' end
  rank[k]=tostring(20+i*10)
 end
 local profile=rank.wifi and old.profiles[t.profile]
 if rank.wifi and not M.profile(profile) then return nil,'profile' end
 local function get(k,a)if not a then return c:get('network',k) end;return c:get('network',k,a) end
 if get('wan','proto')~='x28_mipc' or get('wan6','proto')~='x28_mipc6' or get('wan','passthrough_mac')
    or get('lan','device')~='br-lan' or get('wan','iptype')=='2' then return nil,'layout' end
 local bridge,ports,zone,members,conflict
 c:foreach('network','device',function(v)
  if v.name=='br-lan' then bridge=v['.name'];ports=words(v.ports)
  elseif contains(words(v.ports),'eth1') then conflict=true end
 end)
 c:foreach('network','interface',function(v)
  if v.device=='eth1' and v['.name']~='xmwire' then conflict=true end
 end)
 c:foreach('firewall','zone',function(v)
  local nets=words(v.network)
  if v.name=='wan' and v.masq=='1' and v.input~='ACCEPT' and contains(nets,'wan') then zone=v['.name'];members=nets
  elseif contains(nets,'xmwire') or contains(nets,'xmsta') then conflict=true end
 end)
 for _,k in ipairs({'xmwire','xmsta'})do if get(k) and get(k,'x28_uplink')~='1' then conflict=true end end
 c:foreach('wireless','wifi-iface',function(v)
  if v['.name']=='xmuplink' then
   if v.x28_uplink~='1' then conflict=true end
  elseif v.mode=='sta' and rank.wifi and v.device=='radio_'..profile.band then conflict=true
  elseif v.mode=='ap' and rank.wifi and v.ssid==profile.ssid then conflict=true end
 end)
 if not bridge or not zone or conflict then return nil,'layout' end
 local function set(config,k,a,v)
  local prev=c:get(config,k,a)
  if v==nil then if prev then assert(c:delete(config,k,a)) end
  elseif prev~=v then assert(c:set(config,k,a,v)) end
 end
 local function member(list,key,include)
  if include and not contains(list,key) then list[#list+1]=key end
  if not include then for j=#list,1,-1 do if list[j]==key then table.remove(list,j) end end end
 end
 -- Don't silently reconnect a live upstream DHCP server to the trusted LAN.
 local reserved=rank.wire~=nil or old.reserved==true
 if t.release==true then
  if rank.wire or carrier~='0' then return nil,'unplug' end
  reserved=false
 end
 if not contains(ports,'eth1') and not old.reserved then return nil,'layout' end
 if reserved and not old.reserved and t.takePort~=true then return nil,'port' end
 if reserved~=not not old.reserved then
  member(ports,'eth1',not reserved)
  if #ports==0 then return nil,'layout' end
  set('network',bridge,'ports',ports)
 end
 local orig=old.orig or {}
 if not old.orig then
  for _,k in ipairs({'wan','wan6'})do
   orig[k]={}
   for _,a in ipairs({'metric','defaultroute','peerdns'})do orig[k][a]=get(k,a) end
  end
 end
 local solo=t.mode=='manual' and rank.sim
 for _,k in ipairs({'wan','wan6'})do
  local enabled=rank.sim and (solo or k=='wan')
  local metric=orig[k].metric
  if not solo and k=='wan' then metric=rank.sim end
  set('network',k,'metric',metric)
  for _,a in ipairs({'defaultroute','peerdns'})do
   local val='0'
   if enabled then val=orig[k][a] or '1' end
   if solo then val=orig[k][a] end
   set('network',k,a,val)
  end
 end
 for _,key in ipairs({'wire','wifi'})do
  local name=iface[key]
  if rank[key] then
   if not get(name) then assert(c:set('network',name,'interface')) end
   for a,v in pairs({proto='dhcp',metric=rank[key],x28_uplink='1',delegate='0',classlessroute='0',ipv6='0'})do set('network',name,a,v) end
   if key=='wire' then set('network',name,'device','eth1') end
  elseif get(name) then assert(c:delete('network',name)) end
  member(members,name,rank[key]~=nil)
 end
 set('firewall',zone,'network',members)
 local channel=old.channel
 if channel and (not profile or channel.device~='radio_'..profile.band) then
  set('wireless',channel.device,'channel',channel.before)
  channel=nil
 end
 if profile then
  local dev='radio_'..profile.band
  if c:get('wireless',dev,'type')~='mtwifi' or c:get('wireless',dev,'disabled')=='1' then return nil,'layout' end
  channel=channel or {device=dev,before=c:get('wireless',dev,'channel')}
  set('wireless',dev,'channel',tostring(profile.channel))
  if not c:get('wireless','xmuplink') then assert(c:set('wireless','xmuplink','wifi-iface')) end
  for a,v in pairs({mode='sta',device=dev,network='xmsta',ssid=profile.ssid,encryption=profile.enc,x28_uplink='1'})do set('wireless','xmuplink',a,v) end
  set('wireless','xmuplink','key',profile.key)
 elseif c:get('wireless','xmuplink') then assert(c:delete('wireless','xmuplink')) end
 return {mode=t.mode,order=order,orig=orig,reserved=reserved,channel=channel,profile=profile and t.profile or nil,profiles=old.profiles}
end
return M
