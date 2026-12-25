"""Use isolated Lua fixtures. Never send signals or network requests to the host."""
from pathlib import Path
from lupa.lua51 import LuaRuntime
code=Path('root/usr/libexec/x28-manager/dns').read_text().split('\n',1)[1]
def run(action,case=''):
 lua=LuaRuntime()
 g=lua.globals()
 g.action,g.case=action,case
 lua.execute(r'''
 arg={action}
 calls=0;signals=0;time=0
 print=function(t) result=t end
 package.loaded['luci.jsonc']={stringify=function(v)return v end}
 package.loaded['nixio']={
  open=function()return {lock=function()return case~='locked' end,close=function() end}end,
  kill=function(pid,sig)assert((pid==20 or pid==30) and sig==1);signals=signals+1;return true end,
  gettimeofday=function()time=time+10000;return 100,time end,
  getaddrinfo=function(host,family)
   assert(host=='www.cloudflare.com' and family=='inet');calls=calls+1
   if case~='offline' then return {{address='192.0.2.1'}} end
  end}
 local conf='/var/etc/dnsmasq.conf.cfg01'
 local vpn='/tmp/etc/passwall2/acl/acl_default_dnsmasq.conf'
 package.loaded['nixio.fs']={
  access=function()return case=='trial' end,
  readlink=function()return case=='wrongExe' and '/other' or '/usr/sbin/dnsmasq' end,
  readfile=function(f)
   if f:match('%.pid$')then return f:match('^/var') and '20' or '30' end
   if case=='wrongConf' then return 'dnsmasq\0-C\0'..conf..'.other\0' end
   return 'dnsmasq\0-C\0'..(f:match('/20/') and conf or vpn)..'\0'
  end}
 io.open=function(f)
  return {lines=function()return (f==conf and 'cache-size=512' or 'cache-size=0'):gmatch('[^\n]+') end,close=function()end}
 end
 package.loaded.uci={cursor=function()return {
  get_all=function(_,cfg)
   if cfg=='dhcp' then return {['.name']='cfg01',cachesize='512'} end
   if case~='missing' then return {['.name']='cfg02'} end
  end,
  get=function(_,cfg,g,k)return ({remote_dns_protocol='doh',enabled='1',
   remote_dns_doh=case=='secret' and 'https://custom.invalid/secret' or 'https://9.9.9.9/dns-query'})[k]end
 } end}
 package.loaded.ubus={connect=function()return {call=function()return {dns_cache_inserted=7}end,close=function()end} end}
 ''')
 lua.execute(code)
 assert g.result.error!='service'
 if action!='dns_flush':assert g.signals==0
 if action!='dns_test':assert g.calls==0
 return g
g=run('dns_status')
assert g.result.remote.address=='9.9.9.9' and g.result.stats.inserted==7
assert g.result.localCache.size==512 and g.result.vpnCache.size==0
assert run('dns_status','secret').result.remote.address is None
assert run('dns_status','missing').result.remote is None
assert run('dns_flush').signals==2
for case in ('wrongExe','wrongConf','locked','trial'):assert run('dns_flush',case).signals==0
assert run('dns_test','locked').calls==0
assert run('dns_test','offline').result.ok is False
g=run('dns_test')
assert g.calls==2 and g.result.first==10 and g.result.second==10
print('DNS metrics, restricted cache flush, locks and paired lookup passed')
