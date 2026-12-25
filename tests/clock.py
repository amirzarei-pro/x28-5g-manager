"""Exercise the real startup code in a sandbox. All clock operations are mocks."""
import os
from pathlib import Path
import subprocess
import tempfile

script = Path('root/etc/init.d/x28-clock').read_text()
assert 'START=13\n' in script and 'STOP=88\n' in script
script = (script.replace('/etc/x28-manager.time', './stamp')
          .replace('/sys/class/rtc/rtc0/since_epoch', './rtc')
          .replace('/sbin/hwclock', './hwclock')
          .replace('-c /dev/rtc0', '-f ./rtc')
          .replace('/dev/rtc0', './rtc'))
assert '/dev/rtc' not in script and '/sbin/' not in script
clock = """#!/bin/sh
case "$*" in
  +%s) cat now;;
  '-u -s @'*) echo "${3#@}" > now; echo set >> actions;;
  *) exit 1;;
esac
"""
hardware = """#!/bin/sh
[ ! -f fail ] || exit 1
cat now > rtc
echo write >> actions
"""
now = 1798215000
reset = 1262304000
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    for name, code in [('date', clock), ('hwclock', hardware), ('logger', '#!/bin/sh\nexit 0\n')]:
        (root / name).write_text(code)
        (root / name).chmod(0o700)
    for name in ('cat', 'mv', 'rm'):
        (root / name).symlink_to('/bin/' + name)

    def run(action, system, rtc=None, checkpoint=None, failure=False):
        for key, value in [('now', system), ('rtc', rtc), ('stamp', checkpoint),
                           ('actions', ''), ('fail', 1 if failure else None)]:
            f = root / key
            if value is None:
                f.unlink(missing_ok=True)
            else:
                f.write_text(str(value) + '\n')
        before = (root / 'stamp').stat().st_ino if checkpoint is not None else None
        subprocess.run(['/bin/sh', '-c', script + '\n' + action], cwd=tmp,
                       env={'PATH': tmp}, check=True)
        result = int((root / 'now').read_text())
        changed = (root / 'stamp').exists() and (root / 'stamp').stat().st_ino != before
        return result, (root / 'actions').read_text().split(), changed

    assert run('boot', reset, now, now-600) == (now, ['set'], False)
    assert run('boot', reset, reset, now) == (now, ['set'], False)
    assert run('boot', reset, now-600, now) == (now, ['set'], False)
    assert run('boot', now, reset, now+7200) == (now, [], False)
    for bad in [None, 0, reset, '0000123456', '1+2', '999999999999999999999', 4200000000]:
        assert run('boot', reset, bad, bad) == (1798156800, ['set'], False)
    assert run('start', now, reset) == (now, ['write'], True)
    assert int((root / 'rtc').read_text()) == int((root / 'stamp').read_text()) == now
    assert run('start', reset, reset, now) == (now, ['set'], False)
    assert run('start', now, reset, failure=True) == (now, [], True)
    assert run('stop', now, now-10, now-3600) == (now, [], False)
    assert run('stop', now, now, now-86400) == (now, [], True)
    assert run('stop', reset, now, now) == (reset, [], False)
    assert run('start', now, now, now+7200) == (now, [], True)
print('Clock tests passed: RTC, saved time, last resort, write failure, NTP correction and throttling')
