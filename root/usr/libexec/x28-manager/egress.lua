-- Probe the two routes concurrently. Each route keeps its first valid answer.
-- Both rounds, including DNS, must fit within the eight-second egress RPC.
local providers={
 {name='cloudflare',url='https://www.cloudflare.com/cdn-cgi/trace',seconds=4},
 {name='ipmyp',url='https://api.ipmyp.ir/',seconds=3}
}

local function publicIP(value)
 if not value or #value>15 or value:find('%.0%d') then return end
 local a,b,c=value:match('^([1-9]%d?%d?)%.(%d%d?%d?)%.(%d%d?%d?)%.%d%d?%d?$')
 if not a or not require('luci.ip').IPv4(value) then return end
 a,b,c=tonumber(a),tonumber(b),tonumber(c)
 -- A captive portal or local proxy may return a non-public address.
 if a==10 or a==127 or a>=224 or a==169 and b==254 or a==172 and b>=16 and b<=31
  or a==100 and b>=64 and b<=127 or a==192 and (b==168 or b==0 and c==2)
  or a==198 and (b==18 or b==19 or b==51 and c==100) or a==203 and b==0 and c==113 then return end
 return value
end

local function start(provider,route)
 -- curl resolves each host inside the deadline. A failed Cloudflare lookup
 -- must not prevent IPMYP from resolving. All URLs and options are local.
 local cmd="curl -q -fs4 --proto '=https' --connect-timeout 3 --max-time "..provider.seconds..
  [[ --max-filesize 2048 -w '\nX28:%{http_code}' ]]..route..' '..provider.url
 return io.popen(cmd..[[ 2>/dev/null; printf ':%s\n' "$?"]])
end

local function finish(pipe,provider)
 local data=pipe:read(2080) or ''
 pipe:close()
 if #data>=2080 then return end
 local body=data:match('^(.*)\nX28:200:0\n$')
 if not body or #body>2048 then return end
 if provider.name=='cloudflare' then
  return publicIP(('\n'..body..'\n'):match('\nip=([%d.]+)\r?\n'))
 end
 return publicIP(body:match('^%s*([%d.]+)%s*$'))
end

return function(c,running)
 local result={enabled=c:get('passwall2','@global[0]','enabled')=='1'}
 local lock=require('nixio').open('/var/lock/x28-egress.lock','a','600')
 if not lock or not lock:lock('tlock') then return result end
 local link=dofile('/usr/libexec/x28-manager/link.lua')
 local kind,dev=link.current()
 result.source=kind
 local routes={}
 if result.enabled and running() then routes.vpn=link.proxy(c) end
 if kind then routes.sim=link.direct(c,dev) end
 for _,provider in ipairs(providers) do
  local pending={}
  for key,route in pairs(routes) do
   if route and not result[key] then pending[key]=start(provider,route) end
  end
  for key,pipe in pairs(pending) do
   local ip=finish(pipe,provider)
   if ip then
    result[key]=ip
    result[key..'_provider']=provider.name
   end
  end
 end
 lock:close()
 return result
end
