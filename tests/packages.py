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
    if method in ('install_engine', 'install_update', 'update_engine', 'engine_check', 'install_remote','remove_engine','remove_remote') and reply.get('id'):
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
files['/tmp/x28-usb/session'] = 'sharing'
assert call('install_update', version=target, digest=digest)['error'] == 'busy'
files['/tmp/x28-usb/session'] = None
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

# Uninstallation is local only. Emulate the installed package manifests, UCI,
# executable identities in /proc and opkg's stop and account cleanup hooks.
lua.execute("""
local fs=package.loaded['nixio.fs']
local original=dofile
dofile=function(f)
 if f:match('policy%.lua$') then return {read=function()return 'Chosen',{} end} end
 return original(f)
end
package.loaded.uci={cursor=function()return {
 get=function(_,cfg,k,f)if f=='enabled' then return enabled elseif f=='xm_kind' then return selected end end,
 get_all=function()return {xm_kind=selected} end
} end}
fs.glob=function()
 local paths=running and {'/proc/123/exe'} or {}
 return function()return table.remove(paths)end
end
fs.readlink=function()return running end
fs.stat=function(f)
 if f=='/proc/123/exe' then return {ino=alias and 31 or 77,dev=1} end
 if files[f] then return {ino=31,dev=1} end
end
local lstat=fs.lstat
fs.lstat=function(f)
 if symlink==f then return {type='lnk'} end
 return lstat(f)
end
os.remove=function(f)if deny==f then return nil end;files[f]=nil;return true end
""")
remote='/usr/libexec/x28-manager/remote'
executables['x28-remote']=remote
executables['openvpn-mbedtls']=executables['openvpn-openssl']
packages.update({'openconnect':'9.12-2','x28-remote':'0.21.0-1'})
files['/etc/config/passwall2']='saved profiles'
commands.clear()
held, owner, outcome = False, True, 'ok'
def local_capture(cmd):
    if cmd.startswith('opkg files '):
        name=cmd.split()[2]
        return 'Package files:\n'+(executables[name] if owner else '/other')+'\n'
    assert cmd.startswith(('opkg status ','timeout 5 ')),cmd
    data=capture(cmd)
    return data.replace('user installed','hold installed') if held else data
def remove_command(cmd):
    assert cmd in ['opkg remove '+n for n in executables],cmd
    name=cmd.split()[-1]
    commands.append(cmd)
    if outcome=='dependency':return 1
    if outcome=='unchanged':return 0
    del packages[name]
    files[executables[name]]=None
    if name=='x28-remote':
        for p in ['/etc/x28-remote/settings','/tmp/x28-remote/log','/tmp/x28-remote/ready']:
            files[p]=None
    return 0
g.capture,g.execute=local_capture,remove_command
def remove(key):
    return call('remove_engine',engine=key,package='busybox',path='/etc/config/passwall2')
for key in ['remote','x28-remote','busybox','xray;reboot','',None]:
    assert remove(key)['error']=='input'
for lock in ['/tmp/x28-install/lock','/var/lock/x28-vpn.lock','/tmp/x28-manager.lock']:
    g.locked=lock
    assert remove('openvpn')['error']=='busy' and call('remove_remote')['error']=='busy'
g.locked=None
files['/var/lock/x28-vpn-applying']='active'
assert remove('openvpn')['error']=='busy'
files['/var/lock/x28-vpn-applying']=None
g.enabled,g.selected='1','awg'
assert remove('xray')['error']=='active' and remove('mihomo')['error']=='active'
g.enabled='0'
g.running=executables['openvpn-openssl']
assert remove('openvpn')['error']=='active'
g.running,g.alias='/tmp/same-binary',True
assert remove('xray')['error']=='active'
g.running,g.alias=None,False
held=True
assert remove('openvpn')['error']=='held' and call('remove_remote')['error']=='held'
held,owner=False,False
assert remove('openconnect')['error']=='unmanaged' and call('remove_remote')['error']=='unmanaged'
owner=True
g.symlink=path
assert remove('mihomo')['error']=='unmanaged' and files[path]
g.symlink,g.deny=None,path
assert remove('mihomo')['error']=='remove_failed' and files[path]
g.deny=None
assert remove('mihomo')['ok'] and not files[path] and not commands
assert remove('mihomo')['error']=='missing'
outcome='dependency'
denied=remove('xray')
assert denied['error']=='remove_package' and denied['operation']=='remove_engine' and denied['engine']=='xray'
assert files[executables['xray-core']]
outcome='unchanged'
assert call('remove_remote')['error']=='remove_failed' and files[remote]
outcome='ok'
packages['openvpn-mbedtls']=packages.pop('openvpn-openssl')
for key,name in [('openvpn','openvpn-mbedtls'),('openconnect','openconnect'),('xray','xray-core')]:
    assert remove(key)['ok'] and commands[-1]=='opkg remove '+name
    assert not files[executables[name]]
files['/etc/x28-remote/settings']='settings'
files['/tmp/x28-remote/ready']='1'
files['/etc/x28-remote/fullchain.pem']='custom certificate'
assert call('remove_remote')['ok'] and commands[-1]=='opkg remove x28-remote'
assert not files[remote] and not files['/etc/x28-remote/settings'] and not files['/tmp/x28-remote/ready']
assert files['/etc/x28-remote/fullchain.pem']=='custom certificate'
assert files['/etc/config/passwall2']=='saved profiles' and files['/etc/x28-manager.policy']=='{"nr":"sa"}'
print('Offline removal, locks, active routes and processes, package ownership, shared cores, hooks and settings passed')
