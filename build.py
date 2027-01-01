#!/usr/bin/env python3
"""Reproducible OpenWrt 23.05 IPK. No device or vendor binaries needed."""
from pathlib import Path
import base64
import subprocess as sp,os,shutil,io,tempfile,tarfile,gzip,sys,hashlib,json
os.chdir(Path(__file__).resolve().parent)
addon='--remote' in sys.argv
if addon:sys.argv.remove('--remote')
out=Path(sys.argv[1] if len(sys.argv)>1 else 'dist').resolve();out.mkdir(exist_ok=True,parents=True)
linker=os.environ.get('LD_LLD') or shutil.which('ld.lld')
if not linker:
 linker=next(map(str,Path.home().glob('.rustup/toolchains/stable-*/lib/rustlib/*/bin/rust-lld')),None)
if not linker:raise SystemExit('Install LLVM LLD or set LD_LLD to the linker path.')
ld=[linker]+(['-flavor','gnu'] if 'rust-lld' in linker else [])
cc=['clang','-target','aarch64-linux-musl','-Oz','-fPIC','-ffreestanding','-Wall','-Wextra','-Werror','-c']
def arch(files):
 buf=io.BytesIO()
 with tarfile.open(fileobj=buf,mode='w',format=tarfile.GNU_FORMAT) as t:
  for name,(data,mode) in files.items():
   i=tarfile.TarInfo('./'+name);i.mode=mode;i.size=len(data)
   if name.endswith('/'):i.type=tarfile.DIRTYPE
   t.addfile(i,io.BytesIO(data))
 return gzip.compress(buf.getvalue(),compresslevel=9,mtime=0)
def tree(p):
 return {f.relative_to(p).as_posix()+('/' if f.is_dir() else ''):(b'' if f.is_dir() else f.read_bytes(),0o755 if f.is_dir() or f.stat().st_mode&0o111 else 0o644) for f in sorted(p.rglob('*')) if not f.name.startswith('.')}
def run(args,**kw): sp.run(list(map(str,args)),check=True,**kw)
with tempfile.TemporaryDirectory() as td:
 d=Path(td);o=d/'radio.o';lib=d/'radio.so'
 # A link-only empty dependency supplies DT_NEEDED. All MIPC symbols bind to the installed X28 library.
 run(cc+['-x','c','-','-o',d/'empty.o'],input=b'')
 run(ld+['-shared','-soname','libmipc_msg.so',d/'empty.o','-o',d/'dep.so'])
 run(cc+['radio.c','-o',o])
 run(ld+['-shared','--no-as-needed','-z','relro','-z','now','-z','noexecstack','-s',o,d/'dep.so','-o',lib])
 data=tree(Path('root'))
 data['usr/libexec/x28-manager/radio.so']=(lib.read_bytes(),0o755)
 control=tree(Path('control'))
 name='luci-app-x28-manager';version=data['usr/share/x28-manager/version'][0].decode().strip();machine='aarch64_generic'
 control['control']=(f'''Package: {name}
Version: {version}
Architecture: {machine}
Maintainer: X28 Manager
License: GPL-2.0-only, OFL-1.1
Section: luci
Priority: optional
Depends: luci-base, rpcd, lua, libuci-lua, libubus-lua, luci-lib-jsonc, luci-lib-nixio, curl, x28-mipc, x28-nrband, x28-telephony
Installed-Size: {sum(len(a[0]) for a in data.values())}
Description: Persian LuCI radio dashboard for X28 OpenWrt v1.4.0, with PassWall2, SMS, experimental USSD and timed WAN trials.
'''.encode(),0o644)
 ipk=out/f'{name}_{version}_{machine}.ipk'
 ipk.write_bytes(arch({'debian-binary':(b'2.0\n',0o644),'data.tar.gz':(arch(data),0o644),'control.tar.gz':(arch(control),0o644)}))
 print(ipk.name,ipk.stat().st_size,'bytes')
 if addon:
  binary=d/'remote'
  run(['go','build','-trimpath','-buildvcs=false','-mod=readonly','-ldflags=-s -w -buildid=','-o',binary,'.'],
      cwd='remote',env=dict(os.environ,CGO_ENABLED='0',GOOS='linux',GOARCH='arm64'))
  files=tree(Path('remote/files'))
  files['usr/libexec/x28-manager/remote']=(binary.read_bytes(),0o755)
  goroot=Path(sp.check_output(['go','env','GOROOT'],text=True).strip())
  deps=sp.check_output(['go','list','-m','-f','{{if not .Main}}{{.Dir}}{{end}}','all'],cwd='remote',text=True)
  licenses=[goroot/'LICENSE']+[Path(path)/'LICENSE' for path in deps.splitlines() if path]
  files['usr/share/x28-manager/remote-licenses.txt']=(b'\n'.join(p.read_bytes() for p in licenses),0o644)
  hooks=tree(Path('remote/control'))
  hooks['control']=(f'''Package: x28-remote
Version: {version}
Architecture: {machine}
Maintainer: X28 Manager
License: GPL-2.0-only, BSD-3-Clause
Section: net
Priority: optional
Depends: luci-app-x28-manager (>= 0.21.0-1)
Installed-Size: {sum(len(a[0]) for a in files.values())}
Description: Optional, isolated X28 cellular management listener with TLS and client certificates.
'''.encode(),0o644)
  package=out/f'x28-remote_{version}_{machine}.ipk'
  package.write_bytes(arch({'debian-binary':(b'2.0\n',0o644),'data.tar.gz':(arch(files),0o644),'control.tar.gz':(arch(hooks),0o644)}))
  print(package.name,package.stat().st_size,'bytes')
js=Path('root/www/luci-static/resources/view/x28-manager.js').read_text()
font=base64.b64encode(data['www/luci-static/resources/x28-manager/x28-persian.woff2'][0]).decode()
# Only the disconnected demo starts with a synthetic signal history.
js=js.replace('prev=null,hist=[]','prev={clock:0,dev:"ccmni1",rx:1800000000,tx:98000000},hist=Array.from({length:29},(_,j)=>[-93+Math.round(5*Math.cos(j)+2*Math.sin(4*j)),-75+Math.round(5*Math.sin(j/2)+2*Math.cos(2*j))])')
mail=Path('root/www/luci-static/resources/x28-manager/messages.js').read_text()
vpn=Path('root/www/luci-static/resources/x28-manager/vpn.js').read_text()
packages=Path('root/www/luci-static/resources/x28-manager/packages.js').read_text()
diagnostics=Path('root/www/luci-static/resources/x28-manager/diagnostics.js').read_text()
resources=Path('root/www/luci-static/resources/x28-manager/resources.js').read_text()
uplink=Path('root/www/luci-static/resources/x28-manager/uplink.js').read_text()
speed=Path('root/www/luci-static/resources/x28-manager/speed.js').read_text()
preview=Path('tests/preview.html').read_text().replace('/*VIEW*/',js).replace('/*SPEED*/',speed).replace('/*MAIL*/',mail).replace('/*VPN*/',vpn).replace('/*RESOURCES*/',resources).replace('/*UPLINK*/',uplink).replace('/*FONT*/','data:font/woff2;base64,'+font)+'\n<!-- '+Path('root/usr/share/x28-manager/OFL.txt').read_text()+' -->'
usb=Path('root/www/luci-static/resources/x28-manager/usb.js').read_text()
devices=Path('root/www/luci-static/resources/x28-manager/devices.js').read_text()
hours=Path('root/www/luci-static/resources/x28-manager/hours.js').read_text()
remote=Path('root/www/luci-static/resources/x28-manager/remote.js').read_text()
(out/'X28-5G-Manager-preview.html').write_text(preview.replace('/*HOURS*/',hours).replace('/*DEVICES*/',devices).replace('/*USB*/',usb).replace('/*REMOTE*/',remote).replace('/*PACKAGES*/',packages).replace('/*DIAGNOSTICS*/',diagnostics).replace('/*VERSION*/',version))
