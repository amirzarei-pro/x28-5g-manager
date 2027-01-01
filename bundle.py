#!/usr/bin/env python3
"""Bundle one built IPK with the offline preview, Persian install guide and notices."""
import hashlib,sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parent
dist = root / 'dist'
revision = (root / 'root/usr/share/x28-manager/version').read_text().strip()
ipk = dist / f'luci-app-x28-manager_{revision}_aarch64_generic.ipk'
optional = [dist / f'x28-remote_{revision}_aarch64_generic.ipk'] if '--remote' in sys.argv else []
version = revision.rsplit('-', 1)[0]
preview = dist / 'X28-5G-Manager-preview.html'
guide = root / 'docs/INSTALL-fa.md'
if ipk.name not in guide.read_text(encoding='utf-8'):
    raise SystemExit('The install guide and the IPK version disagree.')
archive = dist / f'x28-manager-v{version}-offline.zip'
helper = dist / 'upgrade-from-0.16.sh'
template = (root / 'tools/upgrade-from-0.16.sh.in').read_text(encoding='utf-8')
helper.write_text(template.replace('@REVISION@', revision).replace(
    '@SHA256@', hashlib.sha256(ipk.read_bytes()).hexdigest()), encoding='utf-8')


def checksums(paths):
    return ''.join(f'{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}\n' for p in paths)


def add(z, name, data):
    entry = ZipInfo(name)
    entry.create_system = 3
    entry.external_attr = 0o100644 << 16
    z.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=9)


with ZipFile(archive, 'w') as z:
    for item in [ipk, *optional, preview, helper, guide, root / 'LICENSE', root / 'root/usr/share/x28-manager/OFL.txt']:
        add(z, item.name, item.read_bytes())
    add(z, 'SHA256SUMS', checksums([ipk, *optional, preview, helper]).encode())

(dist / 'SHA256SUMS').write_bytes(checksums([ipk, *optional, preview, helper, archive]).encode())
print(archive.name, archive.stat().st_size, 'bytes')
