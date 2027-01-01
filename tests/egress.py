"""Exercise both IP providers and the real route selectors without network access."""
from ipaddress import IPv4Address
from pathlib import Path
from lupa.lua51 import LuaRuntime

lib = Path('root/usr/libexec/x28-manager')
lua = LuaRuntime()
g = lua.globals()
g.link = lua.execute((lib / 'link.lua').read_text())
probe = lua.execute((lib / 'egress.lua').read_text())


def valid(value):
    try:
        return bool(IPv4Address(value))
    except ValueError:
        return False


g.valid = valid
lua.execute("""
package.loaded['luci.ip']={IPv4=valid}
package.loaded.nixio={
 open=function(path,mode)
  assert(path=='/var/lock/x28-egress.lock' and mode=='a')
  return {lock=function(_,kind)assert(kind=='tlock');return not busy end,
          close=function()closed=true end}
 end,
 setgid=function(gid)assert(gid==9912);return true end,
 getgid=function()return 9912 end
}
config={get=function(_,pkg,section,key)
 assert(pkg=='passwall2' and section=='@global[0]')
 if key=='enabled' then return enabled and '1' or '0' end
 if key=='node_socks_port' then return port end
end}
dofile=function(path)assert(path=='/usr/libexec/x28-manager/link.lua');return link end
io.open=function(path)
 assert(path=='/proc/net/route')
 if not dev then return end
 local row=dev..' 00000000 01020304 0003 0 0 10 00000000'
 return {lines=function()return function()local r=row;row=nil;return r end end,close=function()end}
end
os.execute=function(s)assert(s:find('PSW2_DIRECT',1,true));return deny and 1 or 0 end
io.popen=function(cmd)
 local data=send(cmd)
 if not data then return nil end
 return {read=function(_,n)assert(n<=2080);consumed();return data:sub(1,n) end,close=function()end}
end
""")

calls = []
events = []
answers = {}
g.consumed = lambda: events.append('read')
running = lua.eval('function()return active end')


def reply(body, status=200, code=0):
    return f'{body}\nX28:{status:03}:{code}\n'


def send(cmd):
    assert cmd.startswith("curl -q -fs4 --proto '=https'")
    assert '--max-filesize 2048' in cmd and '-L ' not in cmd and '"$?"' in cmd
    if 'https://www.cloudflare.com/cdn-cgi/trace ' in cmd:
        provider = 'cloudflare'
        assert '--max-time 4 ' in cmd
    else:
        assert 'https://api.ipmyp.ir/ ' in cmd and '--max-time 3 ' in cmd
        provider = 'ipmyp'
    if '-x ' in cmd:
        assert '--noproxy "" -x socks5://127.0.0.1:1070 ' in cmd and '--interface' not in cmd
        route = 'vpn'
    else:
        assert '--noproxy "*" --interface if!' + g.dev + ' ' in cmd
        route = 'sim'
    calls.append((route, provider))
    events.append('start')
    return answers[(route, provider)]


g.send = send
direct = ('sim', 'cloudflare')
tunnel = ('vpn', 'cloudflare')
backup = ('sim', 'ipmyp')
proxy_backup = ('vpn', 'ipmyp')
cf_sim = reply('fl=test\nip=1.1.1.1\nloc=XX\n')
cf_vpn = reply('ip=8.8.8.8\r\n')
ir_sim = reply('9.9.9.9\n')
ir_vpn = reply(' 8.8.4.4\r\n')


def check(responses, *, dev='ccmni1', enabled=True, active=True, deny=False, busy=False, port=None):
    calls.clear()
    events.clear()
    answers.clear()
    answers.update(responses)
    g.dev, g.enabled, g.active, g.deny, g.busy, g.port = dev, enabled, active, deny, busy, port
    g.closed = False
    result = dict(probe(g.config, running))
    assert g.closed != busy
    assert sorted(calls) == sorted(responses), calls
    return result


both = check({direct: cf_sim, tunnel: cf_vpn})
assert events == ['start', 'start', 'read', 'read']
assert both == dict(enabled=True, source='sim', sim='1.1.1.1', vpn='8.8.8.8',
                    sim_provider='cloudflare', vpn_provider='cloudflare')
for failure in [None, '', reply('', 0, 6), reply('', 0, 28), reply('', 0, 60),
                reply('ip=1.1.1.1', 302), reply('ip=1.1.1.1', 200, 18),
                reply('ip=1.1.1.1\n'+'x'*2050), reply('ip=127.0.0.1'), reply('ip=999.1.2.3'),
                reply('ip=100.64.99.1'), reply('<html>ip=1.2.3.4</html>')]:
    result = check({direct: failure, tunnel: cf_vpn, backup: ir_sim})
    assert result == dict(both, sim='9.9.9.9', sim_provider='ipmyp')
assert check({direct: cf_sim, tunnel: '', proxy_backup: ir_vpn}) == dict(both, vpn='8.8.4.4', vpn_provider='ipmyp')
assert check({direct: '', tunnel: '', backup: ir_sim, proxy_backup: ir_vpn}) == dict(
    both, sim='9.9.9.9', vpn='8.8.4.4', sim_provider='ipmyp', vpn_provider='ipmyp')
assert events == ['start','start','read','read']*2
for bad in ['10.1.1.1','192.168.2.1','224.1.1.1','169.254.3.2','::1','1.2.3.4\n5.6.7.8',
            'ip=1.2.3.4','<html>1.1.1.1</html>','1.2.3.4; echo private']:
    assert check({direct: '', backup: reply(bad)}, enabled=False) == dict(enabled=False, source='sim')
assert check({direct: '', backup: ir_sim}, enabled=False, dev='eth1')['source']=='wire'
assert check({direct: cf_sim}, active=False, dev='apcli0')['source']=='wifi'
assert 'vpn' not in check({direct: cf_sim}, port='invalid')
assert 'sim' not in check({tunnel: '', proxy_backup: ir_vpn}, deny=True)
assert 'sim' not in check({tunnel: cf_vpn}, dev=None)
assert check({}, busy=True)=={'enabled':True}
assert check({}, dev='lo', active=False)=={'enabled':True}
print('Cloudflare and IPMYP fallback, independent routes, concurrent rounds, lock and IPv4 validation passed')
