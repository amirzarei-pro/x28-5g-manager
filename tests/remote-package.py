"""Validate the optional IPK and exercise firewall transitions with fake tools only."""
from pathlib import Path
import io
import subprocess as sp
import tarfile
import tempfile
from elftools.elf.elffile import ELFFile

version = Path("root/usr/share/x28-manager/version").read_text().strip()
with tarfile.open(f'dist/x28-remote_{version}_aarch64_generic.ipk') as ar:
    control = tarfile.open(fileobj=ar.extractfile('./control.tar.gz'))
    payload = tarfile.open(fileobj=ar.extractfile('./data.tar.gz'))
    manifest = control.extractfile('./control').read().decode()
    assert 'Package: x28-remote\n' in manifest and 'Version: '+version+'\n' in manifest
    assert 'Depends: luci-app-x28-manager' in manifest
    for folder, archive in [('remote/control',control),('remote/files',payload)]:
        for f in Path(folder).rglob('*'):
            if not f.is_file():
                continue
            entry = './'+str(f.relative_to(folder))
            assert archive.extractfile(entry).read()==f.read_bytes()
            assert archive.getmember(entry).mode==0o755
            sp.run(['sh','-n',f],check=True)
    exe = './usr/libexec/x28-manager/remote'
    assert payload.getmember(exe).mode==0o755
    binary = ELFFile(io.BytesIO(payload.extractfile(exe).read()))
    assert binary.header.e_machine=='EM_AARCH64'
    assert all(seg.header.p_type!='PT_INTERP' for seg in binary.iter_segments())
    assert payload.getmember('./usr/share/x28-manager/remote-licenses.txt').size>3000
with tarfile.open(f'dist/luci-app-x28-manager_{version}_aarch64_generic.ipk') as ar:
    base = tarfile.open(fileobj=ar.extractfile('./data.tar.gz'))
    assert exe not in base.getnames()
with tempfile.TemporaryDirectory() as tmp:
    path = Path(tmp)
    env = {'PATH':tmp, 'LOG':tmp+'/log'}
    for name in ('iptables','ip6tables'):
        tool = path/name
        tool.write_text("""#!/bin/sh
echo "${0##*/} $*" >> "$LOG"
case "$*" in
 *"-I INPUT"*) [ "$FAIL" != yes ] || exit 1;;
esac
""")
        tool.chmod(0o755)
    guard = Path('remote/files/usr/libexec/x28-manager/remote-guard').read_text()
    guard = guard.replace('[ -s /proc/net/if_inet6 ]','[ 1 = 1 ]')
    def run(*args, fail=False):
        (path/'log').write_text('')
        r = sp.run(['/bin/sh','-c',guard,'test',*args],env=dict(env,FAIL='yes' if fail else 'no'))
        lines = (path/'log').read_text().splitlines()
        return r.returncode,lines
    up = ['up','ccmni1','192.0.2.14','8443']
    rc,lines = run(*up)
    assert rc==0
    accept = [s for s in lines if '-j ACCEPT' in s]
    assert len(accept)==1 and '-i ccmni1 -d 192.0.2.14 -p tcp --dport 8443' in accept[0]
    for table in ('iptables','ip6tables'):
        assert f'{table} -w 2 -A X28_REMOTE -j DROP' in lines
        assert f'{table} -w 2 -I INPUT 1 -i ccmni+ -p tcp --syn -j X28_REMOTE' in lines
    rc,lines = run('down')
    assert rc==0 and len(lines)==6 and all('X28_REMOTE' in s and 'ACCEPT' not in s for s in lines)
    rc,lines = run(*up,fail=True)
    assert rc!=0 and all('ACCEPT' not in s for s in lines)
    assert '-X X28_REMOTE' in lines[-1]
    assert run('up','br-lan','192.0.2.14','8443')[0]!=0
    # Exercise the packaged hooks with isolated paths and a stub init service.
    init = path/'init'
    init.write_text('#!/bin/sh\necho "$1" >> "$LOG"\n[ "$FAIL" != "$1" ]\n')
    init.chmod(0o755)
    pre = Path('remote/control/prerm').read_text().replace('/etc/init.d/x28-remote',str(init))
    post = Path('remote/control/postrm').read_text().replace('/etc/x28-remote/',tmp+'/').replace('/tmp/x28-remote/',tmp+'/')
    def hook(script,action,fail=''):
        return sp.run(['/bin/sh','-c',script,'test',action],
                      env=dict(env,PATH='/usr/bin:/bin',FAIL=fail,LOG=tmp+'/calls')).returncode
    generated=['settings','log','ready']
    custom=['fullchain.pem','privkey.pem']
    for f in generated+custom:
        (path/f).write_text('fixture')
    assert hook(pre,'remove','stop')!=0
    assert (path/'calls').read_text().splitlines()==['stop']
    assert hook(pre,'upgrade')==hook(post,'upgrade')==0
    assert all((path/f).exists() for f in generated+custom)
    assert hook(pre,'remove')==hook(post,'remove')==0
    assert (path/'calls').read_text().splitlines()==['stop','stop','stop','disable']
    assert all(not (path/f).exists() for f in generated) and all((path/f).exists() for f in custom)
print('Optional standalone ARM64 package, isolated SIM-only firewall activation, rollback and cleanup passed')
