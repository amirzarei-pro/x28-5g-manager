-- X28 local LAN only. Do not accept interface names or IPs from RPC clients.
local M={}
local fs=require 'nixio.fs'
local function run(cmd)return os.execute(cmd..' </dev/null >/dev/null 2>&1')==0 end
local function mac(s)
 if type(s)=='string' and s:match('^%x[02468aAcCeE]:%x%x:%x%x:%x%x:%x%x:%x%x$') and s~='00:00:00:00:00:00' then return s:lower() end
end
M.mac=mac
local function lan(name)
 return name=='br-lan' or name=='br-xmdirect' or name:match('^br%-xmnet%d+$')
end
local function ip(s)
 if type(s)~='string' or not s:match('^%d+%.%d+%.%d+%.%d+$') then return end
 for n in s:gmatch('%d+') do if #n>3 or tonumber(n)>255 then return end end
 return s
end
local function ap(d)
 return type(d)=='string' and (d:match('^rai?%d$') or d:match('^wlan%d$') or d:match('^phy%d%-ap%d$'))
end
local net='/sys/class/net/'
local function up(d)
 local f=io.open(net..d..'/flags')
 if not f then return end
 local flag=tonumber(f:read(20));f:close()
 if flag then return flag%2==1 end
end
local function interfaces()
 local out={}
 for p in fs.glob(net..'*') do
  local name=p:match('([^/]+)$')
  if ap(name) and up(name) then
   local bridge=(fs.readlink(p..'/master') or ''):match('([^/]+)$')
   if bridge and lan(bridge) then out[#out+1]=name end
  end
 end
 table.sort(out)
 return out
end
function M.sleepTargets()
 local proxy=false
 require('uci').cursor():foreach('wireless','wifi-iface',function(s)
  if s.mode=='sta' and s.disabled~='1' then proxy=true end
 end)
 if proxy then return nil,'uplink' end
 local list=interfaces()
 if #list==0 then return nil,'wifi' end
 return list
end
function M.wifi(devices,on)
 local ok=true
 for _,dev in ipairs(devices) do
  if not ap(dev) or (up(dev)~=on and (not run('ip link set dev '..dev..(on and ' up' or ' down')) or up(dev)~=on)) then
   ok=false
  end
 end
 return ok
end
local function lines(path,cb)
 local f=io.open(path)
 if not f then return end
 for line in f:lines() do cb(line) end
 f:close()
end
local function stations(bus,dev)
 local result=bus:call('iwinfo','assoclist',{device=dev})
 if result and type(result.results)=='table' then return result.results end
 local data=bus:call('hostapd.'..dev,'get_clients',{})
 if not data or type(data.clients)~='table' then return end
 local out={}
 for k in pairs(data.clients) do out[#out+1]={mac=k} end
 return out
end
function M.devices(blocks)
 local rows,byMac={},{}
 local function entry(key)
  if not key then return end
  if byMac[key] then return byMac[key] end
  if #rows>=128 then return end
  local r={mac=key,paused=blocks[key] or false}
  byMac[key]=r;rows[#rows+1]=r
  return r
 end
 for k in pairs(blocks) do entry(mac(k)) end
 local bus=require('ubus').connect()
 local incomplete=not bus
 if bus then
  for _,dev in ipairs(interfaces()) do
   local list=stations(bus,dev)
   if not list then incomplete=true end
   for _,sta in ipairs(list or {}) do
    local r=entry(mac(sta.mac))
    if r then
     r.ap=dev
     local signal=tonumber(sta.signal)
     if signal and signal<0 and signal>=-130 then r.signal=signal end
    end
   end
  end
  bus:close()
 end
 lines('/proc/net/arp',function(line)
  local addr,flags,key,dev=line:match('^(%S+)%s+%S+%s+(%S+)%s+(%S+)%s+%S+%s+(%S+)')
  if dev and lan(dev) and (tonumber(flags) or 0)%4>=2 and ip(addr) then
   local row=entry(mac(key))
   if row then row.ip=addr;row.seen=true end
  end
 end)
 lines('/tmp/dhcp.leases',function(line)
  local untilTime,key,addr,name=line:match('^(%d+)%s+(%S+)%s+(%S+)%s+(%S+)')
  if key and ip(addr) and (untilTime=='0' or tonumber(untilTime)>os.time()) then
   local row=entry(mac(key))
   if row then
    row.ip=row.ip or addr
    if name~='*' and name:match('^[%w_.%-]+$') then row.name=name:sub(1,48) end
   end
  end
 end)
 table.sort(rows,function(a,b)
  if (not a.ap)~=(not b.ap) then return a.ap~=nil end
  return a.mac<b.mac
 end)
 return {rows=rows,incomplete=incomplete},byMac
end
function M.disconnect(key)
 -- Re-resolve the association immediately before using the AP's admin API.
 local _,byMac=M.devices({})
 local dev=byMac[key] and byMac[key].ap
 if not ap(dev) then return 'changed' end
 local bus=require('ubus').connect()
 if not bus then return 'driver' end
 local ok=bus:call('hostapd.'..dev,'del_client',{addr=key,reason=5,deauth=true,ban_time=0})
 if not ok and not (dev:match('^rai?%d$') and run('iwpriv '..dev..' set DisConnectSta='..key)) then bus:close();return 'driver' end
 require('nixio').nanosleep(0,350000000)
 local list=stations(bus,dev)
 bus:close()
 if not list then return 'verify' end
 for _,sta in ipairs(list) do if mac(sta.mac)==key then return 'verify' end end
end

-- Filter before PassWall redirects. Keep DHCP, IPv6 discovery and the local
-- management addresses reachable. No changes to UCI or third-party chains.
local chain='X28_PAUSE'
local inputs={'br-lan','br-xmnet+','br-xmdirect'}
local function clear(tool)
 if not run(tool..' -S '..chain) then return true end
 for _,i in ipairs(inputs) do run(tool..' -D PREROUTING -i '..i..' -j '..chain) end
 return run(tool..' -F '..chain) and run(tool..' -X '..chain)
end
local function exemptions()
 local v4={'255.255.255.255','224.0.0.0/4'}
 local v6={'fe80::/10','ff00::/8'}
 local c=require('uci').cursor()
 local main=false
 c:foreach('network','interface',function(s)
  local id=s['.name']
  if id=='lan' or id=='xmdirect' or id:match('^xmnet%d+$') then
   local addr=ip(s.ipaddr)
   if addr then
    v4[#v4+1]=addr
    if id=='lan' and s.device=='br-lan' and s.proto=='static' then main=true end
   end
  end
 end)
 if not main then return end
 lines('/proc/net/if_inet6',function(s)
  local a,n=s:match('^(%x+)%s+.*%s+(%S+)$')
  if n and lan(n) and #a==32 and a:sub(1,4)~='fe80' then v6[#v6+1]=a:gsub('(%x%x%x%x)','%1:'):sub(1,-2) end
 end)
 return v4,v6
end
function M.filter(blocks,all)
 local tools={'iptables -w 2 -t mangle'}
 if fs.access('/proc/sys/net/ipv6') then tools[2]='ip6tables -w 2 -t mangle' end
 local apply=all or next(blocks)~=nil
 local addresses=apply and {exemptions()} or {}
 if apply and not addresses[1] then return false end
 -- Check both families before changing either. Never pause only IPv4.
 if apply then
  for _,t in ipairs(tools) do if not run(t..' -S PREROUTING') then return false end end
 end
 for i,t in ipairs(tools) do
  if not clear(t) then return false end
  if apply then
   local add=t..' -A '..chain
   if not run(t..' -N '..chain) then return false end
   for _,addr in ipairs(addresses[i]) do if not run(add..' -d '..addr..' -j RETURN') then return false end end
   if all then
    if not run(add..' -j DROP') then return false end
   else
    for key in pairs(blocks) do
     if not mac(key) or not run(add..' -m mac --mac-source '..key..' -j DROP') then return false end
    end
   end
   for _,dev in ipairs(inputs) do
    if not run(t..' -I PREROUTING 1 -i '..dev..' -j '..chain) then return false end
   end
  end
 end
 return true
end
return M
