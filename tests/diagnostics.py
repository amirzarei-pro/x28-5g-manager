"""Run the modem collector against private-looking synthetic logs only."""
from pathlib import Path
from lupa.lua51 import LuaRuntime

lib = Path('root/usr/libexec/x28-manager')
lua = LuaRuntime()
fault = lua.execute((lib / 'fault.lua').read_text())
secret = 'vless://private@example.org 192.0.2.1 password=secret 09120000000'
assert dict(fault('/usr/libexec/x28-manager/policy.lua:87: ' + secret)) == {
    'error': 'failed', 'location': 'policy.lua:87'}
assert dict(fault('/usr/libexec/x28-manager/secret.lua:22: ' + secret)) == {'error': 'failed'}
assert dict(fault(secret, 'backend')) == {'error': 'backend'}

script = (lib / 'diagnostics').read_text().split('\n', 1)[1]
g = lua.globals()
g.files = lua.table_from({
    '/usr/share/x28-manager/version': '0.16.0-1\n',
    '/etc/openwrt_release': "DISTRIB_RELEASE='23.05.5'\nDISTRIB_DESCRIPTION='"+secret+"'",
    '/proc/sys/kernel/osrelease': '5.15.167-' + secret,
    '/proc/uptime': '7200.98 8.90',
    '/proc/meminfo': 'MemAvailable:  12345 kB\n'+secret,
    '/sys/fs/pstore/dmesg-ramoops-0': 'Panic#1 Part1\n' + secret,
})
lua.execute("""
package.loaded['luci.jsonc']={stringify=function(t)return t end}
local function stream(s)
 return {read=function(_,n)assert(n<=32768);return s:sub(1,n) end,close=function()end}
end
io.open=function(p,m)
 assert(m=='r' and files[p]~=nil)
 return stream(files[p])
end
io.popen=function(cmd)
 assert(cmd=='timeout 2 logread -l 160 2>/dev/null')
 return stream(logs)
end
print=function(t)result=t end
""")
g.logs = '\n'.join([
    'daemon.info netifd: ' + secret,
    'Mon Jul  6 11:23:20 2026 daemon.err rpcd: timeout ' + secret,
    'Mon Jul  6 11:23:30 2026 daemon.err rpcd: timeout ' + secret,
    'daemon.err openvpn: certificate verify failed ' + secret,
    'kern.err kernel: out of memory: killed process 234 (xray) ' + secret,
    'daemon.err procd: Instance x28-tunnels in a crash loop ' + secret,
    'kern.err kernel: segfault in lua ' + secret,
])
lua.execute(script)
report = dict(g.result)
events = report.pop('events')
assert report == dict(panel='0.16.0-1', openwrt='23.05.5', kernel='5.15.167', logread=True,uptime=7200,available_kb=12345)
assert [dict(events[i]) for i in range(1,len(events)+1)] == [
    dict(source='pstore',code='panic',count=1), dict(source='kernel',code='segfault',count=1),
    dict(source='x28-tunnels',code='crash-loop',count=1), dict(source='xray',code='oom',count=1),
    dict(source='openvpn',code='certificate',count=1),dict(source='rpcd',code='timeout',count=2,time='11:23:30')]
g.logs = '\n'.join('daemon.err '+source+': failed '+secret for source in
                   ['uhttpd','x28-manager','rpcd','procd','xray','kernel','netifd','mihomo','openvpn'])
lua.execute(script)
assert len(g.result.events)==8
g.logs = ''
g.files['/sys/fs/pstore/dmesg-ramoops-0'] = ''
lua.execute(script)
assert not g.result.logread and len(g.result.events)==0
print('Bounded diagnostics, Lua locations, crash categories and privacy checks passed')
