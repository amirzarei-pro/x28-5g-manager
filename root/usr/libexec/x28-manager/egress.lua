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
 local port=tonumber(c:get(module,'@global[0]','node_socks_port') or '1070')
 local vpn,sim
 if enabled and port and port==math.floor(port) and port>0 and port<65536 and running() then
  vpn=io.popen(base..'--noproxy "" -x socks5://127.0.0.1:'..port..' 2>/dev/null')
 end
 local kind,dev=dofile('/usr/libexec/x28-manager/link.lua').current()
 if not kind then dev=nil end
 result.source=kind
 if dev and (not enabled or c:get(module,'@global[0]','localhost_proxy')=='0' or
  os.execute('iptables -t mangle -C OUTPUT -m comment --comment PSW2_DIRECT -m owner --gid-owner 9912 -j RETURN >/dev/null 2>&1')==0) then
  if n.setgid(9912) and n.getgid()==9912 then
   sim=io.popen(base..'--noproxy "*" --interface '..dev..' 2>/dev/null')
  end
 end
 result.sim=finish(sim)
 result.vpn=finish(vpn)
 lock:close()
 return result
end
