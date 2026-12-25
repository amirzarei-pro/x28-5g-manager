-- Read the kernel's effective IPv4 default without an external process.
local M={iface={sim='wan',wire='xmwire',wifi='xmsta'}}
function M.kind(d)
 if d=='eth1' then return 'wire' end
 if d=='apcli0' or d=='apclii0' then return 'wifi' end
 if d and d:match('^ccmni%d+$') then return 'sim' end
end
function M.current()
 local f=io.open('/proc/net/route','r')
 if not f then return end
 local best,dev
 for line in f:lines() do
  local name,metric=line:match('^(%S+)%s+00000000%s+%x+%s+%x+%s+%d+%s+%d+%s+(%d+)%s+00000000')
  if metric and (not best or tonumber(metric)<best) then best,dev=tonumber(metric),name end
 end
 f:close()
 return M.kind(dev),dev
end
-- Failed probes must be consecutive. Recover to a higher priority only after two successes.
function M.choose(order,links,current,history)
 local candidate
 for _,k in ipairs(order)do
  local hit=links[k] and links[k].good
  local n=history[k] or 0
  history[k]=hit and math.min(2,math.max(0,n)+1) or math.max(-2,math.min(0,n)-1)
  if links[k] and (history[k]>=2 or current==k and history[k]>-2) then return k end
  if hit and not candidate then candidate=k end
 end
 return candidate
end
function M.links(bus)
 local result={}
 for k,name in pairs(M.iface)do
  local d=bus:call('network.interface.'..name,'status',{})
  if d and d.up and M.kind(d.l3_device)==k then
   local a=(d['ipv4-address'] or {})[1]
   for _,r in ipairs(d.route or {}) do
    if a and r.target=='0.0.0.0' and r.mask==0 and r.nexthop and r.nexthop:match('^%d+%.%d+%.%d+%.%d+$') then
     result[k]={dev=d.l3_device,gw=r.nexthop,ip=a.address,mask=a.mask}
    end
   end
  end
 end
 return result
end
-- Only use a verified device or the configured local PassWall listener.
function M.direct(c,dev)
 if not M.kind(dev) then return end
 if c:get('passwall2','@global[0]','enabled')=='1' and c:get('passwall2','@global[0]','localhost_proxy')~='0'
  and os.execute('iptables -t mangle -C OUTPUT -m comment --comment PSW2_DIRECT -m owner --gid-owner 9912 -j RETURN >/dev/null 2>&1')~=0 then return end
 local n=require 'nixio'
 if n.setgid(9912) and n.getgid()==9912 then return ' --noproxy "*" --interface if!'..dev end
end
function M.proxy(c)
 if c:get('passwall2','@global[0]','enabled')~='1' then return end
 local port=tonumber(c:get('passwall2','@global[0]','node_socks_port') or '1070')
 if port and port==math.floor(port) and port>0 and port<65536 then return ' --noproxy "" -x socks5://127.0.0.1:'..port end
end
return M
