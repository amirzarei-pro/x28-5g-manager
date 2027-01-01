"""After bundle.py, exercise opkg guards with isolated files and a simulated modem."""
import os
from pathlib import Path
import subprocess as sp
import tempfile

revision = Path('root/usr/share/x28-manager/version').read_text().strip()
ipk = Path('dist', f'luci-app-x28-manager_{revision}_aarch64_generic.ipk').resolve()
helper = Path('dist/upgrade-from-0.16.sh').read_text()
legacy = sp.check_output(['git', 'show', 'v0.16.0:control/prerm'])
new = Path('control/prerm').read_bytes()
postrm = Path('control/postrm').read_bytes()
assert ipk.is_file()
sp.run(['sh', '-n', 'dist/upgrade-from-0.16.sh'], check=True)

with tempfile.TemporaryDirectory() as td:
    root = Path(td)
    for name in ('etc/init.d', 'etc/config', 'etc/x28-uplink-trial', 'tmp/x28-wlan', 'tmp/x28-usb',
                 'var/lock', 'usr/lib/opkg/info', 'bin'):
        (root / name).mkdir(parents=True, exist_ok=True)
    env = dict(os.environ, PATH=f'{td}/bin:/usr/bin:/bin', ROOT=td, IPK=str(ipk),
               IPKG_INSTROOT='', TARGET=revision)

    def executable(name, script):
        f = root / name
        f.write_text('#!/bin/sh\n' + script)
        f.chmod(0o755)

    for service in ('manager', 'clock', 'tunnels'):
        executable('etc/init.d/x28-' + service, 'echo "$1" >> "$ROOT/services"')
    executable('bin/id', 'echo 0')
    executable('bin/curl', '''
while [ "$1" != -o ]; do shift; done
cp "$IPK" "$2"
if [ "$CASE" = bad ]; then echo bad >> "$2"; fi
''')
    # Only translate modem paths when running the hooks, not when hashing them.
    hook = root / 'usr/lib/opkg/info/luci-app-x28-manager.prerm'
    (root / 'new').write_bytes(new)
    executable('bin/opkg', '''
case "$1" in
 print-architecture) echo "arch aarch64_generic 10";;
 status) echo "Version: $(cat "$ROOT/version")"; echo "Status: install user installed";;
 install)
   touch "$ROOT/attempt"
   hook="$ROOT/usr/lib/opkg/info/luci-app-x28-manager.prerm"
   sed "s|/tmp/|$ROOT/tmp/|g;s|/etc/|$ROOT/etc/|g" "$hook" > "$ROOT/testhook"
   if [ -s "$ROOT/etc/x28-manager.policy" ]; then
    sh "$ROOT/testhook" remove && exit 42
    sh "$ROOT/testhook" upgrade "$TARGET.1" && exit 43
   fi
   sh "$ROOT/testhook" upgrade "$TARGET" || exit 44
   [ "$CASE" != failure ] || exit 45
   cp "$ROOT/new" "$hook"
   echo "$TARGET" > "$ROOT/version";;
 *) exit 46;;
esac
''')

    def isolated(script):
        import re
        # The compatibility edit matches the original, unrelocated prerm.
        return ''.join(line if line.startswith(" sed 's|") else
                       re.sub(r'/(etc|tmp|usr/lib/opkg|var/lock)/', td+r'/\1/', line)
                       for line in script.splitlines(keepends=True))

    def run_hook(script, *args):
        return sp.run(['sh', '-c', isolated(script.decode()), 'hook', *args],
                      env=env, capture_output=True).returncode

    for path in ('etc/config/network', 'etc/config/passwall2', 'etc/config/wireless',
                 'etc/x28-manager.time', 'etc/x28-uplink.json', 'tmp/x28-manager.lock'):
        (root / path).write_bytes(b'keep')
    policy = root / 'etc/x28-manager.policy'
    policy.write_text('{"nr":"nsa"}')
    assert run_hook(legacy, 'upgrade', revision) != 0
    assert run_hook(new, 'remove') != 0
    assert run_hook(new, 'upgrade', revision+'.1') == 0
    assert run_hook(postrm, 'upgrade', revision+'.1') == 0
    assert not (root / 'services').exists()
    assert (root / 'tmp/x28-manager.lock').read_bytes() == b'keep'
    for path in ('etc/x28-manager.pending', 'etc/x28-uplink-trial/id',
                 'tmp/x28-wlan/pending', 'tmp/x28-usb/session', 'etc/x28-autotune.running', 'tmp/x28-tunnels'):
        item = root / path
        if path.endswith('tunnels'):
            item.mkdir()
        else:
            item.touch()
        assert run_hook(new, 'upgrade', revision+'.1') != 0
        item.rmdir() if item.is_dir() else item.unlink()

    for case in ('sa', 'nsa', 'prefer', 'none', 'bad', 'failure', 'unknown', 'pending'):
        (root / 'version').write_text('0.16.0-1')
        (root / 'attempt').unlink(missing_ok=True)
        (root / 'etc/x28-manager.pending').unlink(missing_ok=True)
        if case == 'pending':
            (root / 'etc/x28-manager.pending').touch()
        policy.write_text({'sa':'{"nr":"sa"}','prefer':'{"original":"0"}',
                           'none':''}.get(case,'{"nr":"nsa"}'))
        def settings():
            return {p: p.read_bytes() for p in (root/'etc').rglob('*') if p.is_file()}
        before = settings()
        original = legacy + (b'# changed' if case == 'unknown' else b'')
        hook.write_bytes(original)
        result = sp.run(['sh', '-c', isolated(helper)], capture_output=True, env=dict(env, CASE=case))
        success = case in ('sa', 'nsa', 'prefer', 'none')
        assert (result.returncode == 0) == success, (case, result.returncode, result.stderr)
        if case == 'failure':
            assert result.returncode == 45, result
        assert (root / 'attempt').exists() == (success or case == 'failure')
        assert hook.read_bytes() == (new if success else original)
        assert before == settings()
        assert not list((root/'tmp').glob('x28-upgrade.*'))
    print('Verified NR migration, settings preservation, active trials, checksum, rollback and removal')
