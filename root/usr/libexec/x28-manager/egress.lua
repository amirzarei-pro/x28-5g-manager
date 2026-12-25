-- Public IPv4 checks are on demand only, with one short-lived pair per panel load.
-- PassWall's own direct group and Xray's local SOCKS listener keep the two paths separate.
return function(c,running)
 local n=require 'nixio'
 local function cmd(s)
  local f=io.popen(s..' 2>/dev/null')
  if not f then return '' end
  local a=f:read(256) or '';f:close();return a
 end
 local function ipv4(v)
  return type(v)=='string' and v:match('^%d+%.%d+%.%d+%.%d+$') and require('luci.ip').IPv4(v) and v
 end
 local function finish(f)
  if not f then return end
  local data=f:read(2048) or ''
  f:close()
  return ipv4(data:match('\nip=([%d.]+)\n'))
 end
 local module='passwall2'
 local enabled=c:get(module,'@global[0]','enabled')=='1'
 local result={enabled=enabled}
 local lock=n.open('/var/lock/x28-egress.lock','a','600')
 if not lock or not lock:lock('tlock') then return result end
 local addresses=n.getaddrinfo('www.cloudflare.com','inet')
 local address=ipv4(addresses and addresses[1] and addresses[1].address)
 if not address then return result end
 local base='curl -q -fs4 --max-time 4 --connect-timeout 3 --max-filesize 2048 --resolve www.cloudflare.com:443:'..address..' https://www.cloudflare.com/cdn-cgi/trace '
 local link=dofile('/usr/libexec/x28-manager/link.lua')
 local proxy=link.proxy(c)
 local vpn,sim
 if proxy and running() then vpn=io.popen(base..proxy..' 2>/dev/null') end
 local kind,dev=link.current()
 result.source=kind
 local direct=kind and link.direct(c,dev)
 if direct then sim=io.popen(base..direct..' 2>/dev/null') end
 result.sim=finish(sim)
 result.vpn=finish(vpn)
 lock:close()
 return result
end
