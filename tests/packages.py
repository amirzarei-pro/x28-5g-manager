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
g.encode = lambda result: json.dumps(dict(result), default=dict)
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
  if path=='/usr/libexec/x28-mihomo' and files[path] then return {type='reg',uid=0,modestr='rwxr-xr-x'} end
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
packages = {'xray-core': '1.9.0-1', 'openvpn-openssl': '2.6.8-1', 'openconnect': '9.12-1'}
available = {'xray-core': '1.10.0-1', 'openvpn-openssl': '2.6.8-2'}
mversion, staged_version = '1.19.35', '1.19.36'
meta = {'tag_name': 'v'+staged_version, 'draft': False, 'prerelease': False,
        'assets': [dict(asset, name='mihomo-linux-arm64-v1.19.36.gz', size=22864950)]}
trailer = '\nX28:200:0.123500:0.01:0.02:0.03:0.04:0\n'
response = None


def capture(cmd):
    if cmd.startswith('opkg status luci-app-x28-manager '):
        return f'Package: luci-app-x28-manager\nVersion: {current}\nStatus: install user installed\nArchitecture: aarch64_generic\n'
    if cmd.startswith('sha256sum '):
        return actual_hash
    if cmd.startswith('opkg status '):
        name = cmd.split()[2]
        if name not in packages:
            return ''
        return f'Package: {name}\nVersion: {packages[name]}\nStatus: install user installed\n'
    if cmd.startswith('opkg list-upgradable'):
        return ''.join(f'{k} - {packages[k]} - {v}\n' for k,v in available.items() if packages[k]!=v)+'x28-end\n'
    if cmd.startswith('timeout 5 '):
        version = staged_version if '.new' in cmd else mversion
        return 'Mihomo Meta v'+version+' linux arm64 with go1.26'
    assert cmd.startswith('curl -q ') and '%{http_code}' in cmd and '"$?"' in cmd
    if ' -o ' in cmd:
        return '\nX28:000:1.000:0:0:0:0:6\n' if execute(cmd.split(' 2>')[0]) else trailer
    if response is not None:
        return response
    if 'api.github.com/repos/MetaCubeX/mihomo/releases/latest' in cmd:
        return json.dumps(meta)+trailer
    assert 'https://api.github.com/repos/amirzarei-pro/x28-5g-manager/releases/latest' in cmd
    return json.dumps(release)+trailer


def execute(cmd):
    global current
    commands.append(cmd)
    if failure and cmd.startswith(failure):
        return 1
    if cmd == 'opkg install /tmp/x28-install/manager.ipk':
        current = target
    elif cmd.startswith('opkg install '):
        files[executables[cmd.split()[-1]]] = 'binary'
    elif cmd.startswith('opkg upgrade '):
        name = cmd.split()[-1]
        packages[name] = available[name]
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
    if method in ('install_engine', 'install_update', 'update_engine', 'engine_check', 'install_remote') and reply.get('id'):
        return call('install_status', id=reply['id'])
    return reply


assert call('update_check') == {'current': current, 'version': target, 'digest': digest, 'http':200, 'net_ms':124}
for status, code, stage in [(0,6,'dns'), (0,7,'connect'), (0,35,'tls'), (0,60,'cert'),
                            (0,77,'ca_store'), (0,63,'limit'), (0,28,'timeout'),
                            (403,22,'http'), (404,22,'http'), (429,22,'http'), (502,22,'http'),
                            (301,0,'http'), (200,18,'partial'), (200,0,'json')]:
    response = f'private@example.org\nX28:{status:03}:5.125:0.001:0.002:0:0:{code}\n'
    expected = dict(error='download', stage=stage, http=status, curl=code, net_ms=5125)
    if code==28:
        expected['after']='tcp'
    assert call('update_check')==expected
for response,stage in [(trailer,'empty'),('a'*131073+trailer,'limit'),(':127\n','curl_missing'),
                       ('{}'+trailer,'release'), ('<private>','curl_result')]:
    result=call('update_check')
    assert result['stage']==stage and 'private' not in str(result)
response=None
for key, value in [('draft', True), ('prerelease', True), ('tag_name', 'v0.11.0')]:
    old = release[key]
    release[key] = value
    assert 'version' not in call('update_check')
    release[key] = old
release['assets'] = [dict(asset, digest=''), dict(asset, name='unrelated.ipk')]
assert call('update_check')['stage']=='digest'
release['assets'] = [1,dict(asset,name='wrong-arch.ipk')]
assert call('update_check')['stage']=='asset'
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
failed=call('install_update', version=target, digest=digest)
assert (failed['error'],failed['stage'],failed['operation'],failed['target'])==('download','dns','install_update','file')
assert current == '0.9.0-1'
failure = ''
commands.clear()
actual_hash = 'c'*64
assert call('install_update', version=target, digest=digest)['error'] == 'checksum'
assert len(commands) == 1 and commands[0].endswith('/v0.10.0/'+asset['name'])
actual_hash = digest
assert call('install_update', version=target, digest=digest)['ok']
assert files['/etc/x28-manager.policy'] == '{"nr":"sa"}'
assert call('update_check') == {'current': target, 'http':200, 'net_ms':124}
remote_name = f'x28-remote_{target}_aarch64_generic.ipk'
assert call('install_remote')['stage']=='digest'
release['assets'].append(dict(asset,name=remote_name))
actual_hash='b'*64
assert call('install_remote')['error']=='checksum'
actual_hash=digest
files['/usr/libexec/x28-manager/remote']='executable'
assert call('install_remote')['ok']
assert '/v0.10.0/'+remote_name in commands[-2]
assert commands[-1]=='opkg install /tmp/x28-install/manager.ipk'
release['assets'].pop()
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

commands.clear()
result = call('engine_check')['engines']
assert commands == ['opkg update']
assert result['xray'] == dict(current='1.9.0-1', version='1.10.0-1', package='xray-core')
assert result['openconnect'] == dict(current='9.12-1', package='openconnect')
assert result['mihomo']['digest']==digest
assert call('update_engine',engine='xray;reboot',**result['xray'])['error']=='input'
assert call('update_engine',engine='xray',**dict(result['xray'],package='busybox'))['error']=='changed'
assert call('update_engine',engine='xray',**dict(result['xray'],version='1.8.0-1'))['error']=='changed'
assert call('update_engine',engine='xray',**dict(result['xray'],version='1;reboot'))['error']=='input'
available['xray-core']='1.10.1-1'
assert call('update_engine',engine='xray',**result['xray'])['error']=='changed'
available['xray-core']='1.10.0-1'
assert commands==['opkg update']
assert call('update_engine',engine='xray',**result['xray'])['ok']
assert commands[-1]=='opkg upgrade xray-core'
assert call('update_engine',engine='xray',**result['xray'])['error']=='changed'
failure='opkg update'
partial=call('engine_check')['engines']
assert partial['openvpn']['error']=='feeds' and partial['mihomo']['version']==staged_version
failure='opkg upgrade'
assert call('update_engine',engine='openvpn',**result['openvpn'])['error']=='opkg'
failure=''
assert call('update_engine',engine='openvpn',**result['openvpn'])['ok']
assert packages['openconnect']=='9.12-1'
available['openconnect']='9.12-2'
candidate=call('engine_check')['engines']['openconnect']
files['/etc/x28-manager.pending']='trial'
assert call('update_engine',engine='openconnect',**candidate)['error']=='busy'
files['/etc/x28-manager.pending']=None
assert call('update_engine',engine='openconnect',**candidate)['ok']
assert commands[-1]=='opkg upgrade openconnect'
del available['openconnect']
del packages['openconnect']
assert call('engine_check')['engines']['openconnect']['error']=='unmanaged'
for key,value in [('draft',True), ('prerelease',True), ('tag_name','v1.19.36-rc1')]:
    old=meta[key]
    meta[key]=value
    assert call('engine_check')['engines']['mihomo']['error']=='download'
    meta[key]=old
path='/usr/libexec/x28-mihomo'
files[path]='previous'
def upgrade_mihomo(**changes):
    return call('update_engine',engine='mihomo',**dict(result['mihomo'],**changes))
assert upgrade_mihomo(digest='b'*64)['error']=='changed'
assert upgrade_mihomo()['error']=='checksum'
actual_hash=digest
staged_version='1.20.0'
assert upgrade_mihomo()['error']=='verify'
assert files[path]=='previous' and not files['/usr/libexec/.x28-mihomo.new']
staged_version='1.19.36'
assert upgrade_mihomo()['ok'] and files[path]=='binary'
mversion='1.19.37'
assert 'version' not in call('engine_check')['engines']['mihomo']
assert upgrade_mihomo(current=mversion)['error']=='changed'
print('Scoped engine checks, feed failures, changing candidates, verified ARM64 replacement and no downgrade passed')
