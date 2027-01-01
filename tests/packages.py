"""Exercise package RPCs with virtual files, processes, downloads and opkg."""
import json
from pathlib import Path
from lupa.lua51 import LuaRuntime

src = Path('root/usr/libexec/x28-manager')
script = (src / 'packages').read_text().split('\n', 1)[1]
lua = LuaRuntime()
g = lua.globals()


def parse(s):
    if not s:
        return None
    return lua.table_from(json.loads(s), recursive=True)


g.parse = parse
g.encode = lambda result: json.dumps(dict(result))
g.profileSource = (src / 'profiles.lua').read_text()
g.faultSource = (src / 'fault.lua').read_text()
lua.execute("""
files={['/proc/sys/kernel/random/uuid']='aa-bb'}
local function noop()end
local function success()return true end
local function open(path)
 return {close=noop,read=function()return files[path]end,
  writeall=function(_,s)files[path]=s;return true end,
  lock=function()return path~=locked end}
end
package.loaded['nixio.fs']={
 mkdir=noop,lstat=function(path)
  if path=='/tmp/x28-install' then return {type='dir',uid=0,modestr='rwx------'} end
  return files[path]
 end,
 stat=function(path)return files[path] and #files[path]end,
 access=function(path)return files[path]~=nil end,chmod=success
}
package.loaded.nixio={
 open=open,pipe=function()return open('reader'),open('reply') end,
 fork=function()return 0 end,setsid=success,dup=success,bin={}
}
package.loaded['luci.jsonc']={parse=parse,stringify=encode}
package.loaded['luci.ip']={}
dofile=function(path)return assert(loadstring(path:match('fault%.lua$') and faultSource or profileSource))()end
io.open=open
io.read=function()return body end
io.popen=function(cmd)return {read=function()return capture(cmd)end,close=noop}end
os.execute=function(cmd)return execute(cmd)end
os.exit=function()error('worker exited')end
os.remove=function(path)files[path]=nil end
os.rename=function(a,b)files[b]=files[a];files[a]=nil;return true end
print=function(s)output=s end
""")
commands = []
files = g.files
current = '0.9.0-1'
target = '0.10.0-2'
digest = 'a' * 64
asset = {'name': f'luci-app-x28-manager_{target}_aarch64_generic.ipk',
         'state': 'uploaded', 'digest': 'sha256:' + digest}
release = {'tag_name': 'v0.10.0', 'assets': [asset], 'prerelease': False, 'draft': False}
actual_hash = digest
failure = ''
executables = {'xray-core': '/usr/bin/xray', 'openconnect': '/usr/sbin/openconnect',
               'openvpn-openssl': '/usr/sbin/openvpn'}


def capture(cmd):
    if cmd.startswith('opkg status luci-app-x28-manager '):
        return f'Package: luci-app-x28-manager\nVersion: {current}\nStatus: install user installed\nArchitecture: aarch64_generic\n'
    if cmd.startswith('sha256sum '):
        return actual_hash
    assert 'https://api.github.com/repos/amirzarei-pro/x28-5g-manager/releases/latest' in cmd
    return json.dumps(release)


def execute(cmd):
    global current
    commands.append(cmd)
    if failure and cmd.startswith(failure):
        return 1
    if cmd == 'opkg install /tmp/x28-install/manager.ipk':
        current = target
    elif cmd.startswith('opkg install '):
        files[executables[cmd.split()[-1]]] = 'binary'
    elif cmd.startswith('gzip -dc '):
        files['/usr/libexec/.x28-mihomo.new'] = 'binary'
    else:
        assert cmd.startswith('curl -q ') or cmd == 'opkg update'
    return 0


g.capture, g.execute = capture, execute


def call(method, **params):
    g.arg = lua.table_from([method])
    g.body = json.dumps(params)
    files['reply'] = None
    lua.execute(script)
    reply = json.loads(files['reply'] or g.output)
    if method in ('install_engine', 'install_update') and reply.get('id'):
        return call('install_status', id=reply['id'])
    return reply


assert call('update_check') == {'current': current, 'version': target, 'digest': digest}
for key, value in [('draft', True), ('prerelease', True), ('tag_name', 'v0.11.0')]:
    old = release[key]
    release[key] = value
    assert 'version' not in call('update_check')
    release[key] = old
release['assets'] = [dict(asset, digest=''), dict(asset, name='unrelated.ipk')]
assert 'version' not in call('update_check')
release['assets'] = [asset]
assert call('install_engine', engine='xray;reboot')['error'] == 'input'
assert call('install_update', version=target, digest='b'*64)['error'] == 'changed'
g.locked = '/tmp/x28-install/lock'
assert call('install_engine', engine='xray')['error'] == 'busy'
g.locked = None
files['/etc/x28-manager.pending'] = 'trial'
assert call('install_engine', engine='xray')['error'] == 'busy'
files['/etc/x28-manager.pending'] = None
files['/tmp/x28-tunnels'] = 'running'
assert call('install_update', version=target, digest=digest)['error'] == 'prepare'
files['/tmp/x28-tunnels'] = None
files['/etc/x28-manager.policy'] = '{"nr":"sa"}'
assert not commands
failure = 'curl '
assert call('install_update', version=target, digest=digest)['error'] == 'download'
assert current == '0.9.0-1'
failure = ''
commands.clear()
actual_hash = 'c'*64
assert call('install_update', version=target, digest=digest)['error'] == 'checksum'
assert len(commands) == 1 and commands[0].endswith('/v0.10.0/'+asset['name'])
actual_hash = digest
assert call('install_update', version=target, digest=digest)['ok']
assert files['/etc/x28-manager.policy'] == '{"nr":"sa"}'
assert call('update_check') == {'current': target}
assert call('install_update', version=target, digest=digest)['error'] == 'changed'
assert call('install_status', id='unrelated')['error'] == 'failed'
failure = 'opkg update'
assert call('install_engine', engine='openvpn')['error'] == 'feeds'
failure = 'opkg install'
assert call('install_engine', engine='openvpn')['error'] == 'opkg'
failure = ''
for name, package in [('openvpn', 'openvpn-openssl'), ('openconnect', 'openconnect'), ('xray', 'xray-core')]:
    commands.clear()
    assert call('install_engine', engine=name)['ok']
    assert call('install_engine', engine=name)['ok']
    assert commands == ['opkg update', 'opkg install '+package]
assert call('install_engine', engine='mihomo')['error'] == 'checksum'
assert not files['/usr/libexec/x28-mihomo']
actual_hash = '8ded8c0519e8c10cecdc0e41f1317e798c47947f7337c91a562600ab3ce60925'
assert call('install_engine', engine='mihomo')['ok']
assert files['/usr/libexec/x28-mihomo'] == 'binary'
print('Version, asset, digest, locks, update and VPN installation checks passed')
