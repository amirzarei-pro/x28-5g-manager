#!/usr/bin/env python3
"""Bundle one built IPK with the offline preview, Persian install guide and notices."""
import hashlib
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parent
dist = root / 'dist'
packages = list(dist.glob('luci-app-x28-manager_*_aarch64_generic.ipk'))
if len(packages) != 1:
    raise SystemExit('Expected one X28 Manager IPK in dist/. Build in a clean checkout.')
ipk = packages[0]
version = ipk.name.split('_')[1].rsplit('-', 1)[0]
preview = dist / 'X28-5G-Manager-preview.html'
guide = root / 'docs/INSTALL-fa.md'
if ipk.name not in guide.read_text(encoding='utf-8'):
    raise SystemExit('The install guide and the IPK version disagree.')
archive = dist / f'x28-manager-v{version}-offline.zip'


def checksums(paths):
    return ''.join(f'{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}\n' for p in paths)


def add(z, name, data):
    entry = ZipInfo(name)
    entry.create_system = 3
    entry.external_attr = 0o100644 << 16
    z.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=9)


with ZipFile(archive, 'w') as z:
    for item in [ipk, preview, guide, root / 'LICENSE', root / 'root/usr/share/x28-manager/OFL.txt']:
        add(z, item.name, item.read_bytes())
    add(z, 'SHA256SUMS', checksums([ipk, preview]).encode())

(dist / 'SHA256SUMS').write_bytes(checksums([ipk, preview, archive]).encode())
print(archive.name, archive.stat().st_size, 'bytes')
