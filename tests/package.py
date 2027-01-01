import io,tarfile,json,subprocess,pathlib,sys
from elftools.elf.elffile import ELFFile
def check(v):assert v
root=pathlib.Path('root')
version=(root/'usr/share/x28-manager/version').read_text().strip()
with tarfile.open(pathlib.Path('dist')/f'luci-app-x28-manager_{version}_aarch64_generic.ipk') as ipk:
 assert ipk.extractfile('./debian-binary').read()==b'2.0\n'
 control=tarfile.open(fileobj=ipk.extractfile('./control.tar.gz'))
 spec=control.extractfile('./control').read().decode()
 data=tarfile.open(fileobj=ipk.extractfile('./data.tar.gz'))
 for f in root.rglob('*'):
  if not f.is_file():continue
  n='./'+str(f.relative_to(root));assert data.extractfile(n).read()==f.read_bytes()
  if f.suffix=='.json':json.loads(f.read_text())
  if f.read_bytes().startswith(b'#!'):assert data.getmember(n).mode==0o755
  if f.read_bytes().startswith(b'#!/bin/sh'):subprocess.run(['sh','-n',f],check=True)
 for f in pathlib.Path('control').iterdir():
  assert control.getmember('./'+f.name).mode==0o755;subprocess.run(['sh','-n',f],check=True)
 e=ELFFile(io.BytesIO(data.extractfile('./usr/libexec/x28-manager/radio.so').read()))
 assert e.header.e_machine=='EM_AARCH64'
 assert [t.needed for t in e.get_section_by_name('.dynamic').iter_tags('DT_NEEDED')]==['libmipc_msg.so']
 imports={s.name for s in e.get_section_by_name('.dynsym').iter_symbols() if s.entry.st_shndx=='SHN_UNDEF' and s.name}
 assert 'lua_pushboolean' in imports
 assert {s.name for s in e.get_section_by_name('.dynsym').iter_symbols() if s.name.startswith('x28_')}=={'x28_nsa','x28_sa','x28_both','x28_ussd'}
 if len(sys.argv)>1:
  fw=pathlib.Path(sys.argv[1]);pkgs=(fw/'usr/lib/opkg/status').read_text()
  for dep in spec.split('Depends: ')[1].splitlines()[0].split(', '):assert 'Package: '+dep+'\n' in pkgs,dep
  lib=ELFFile(open(fw/'usr/lib/libmipc_msg.so','rb'))
  assert not (imports-{'lua_pushboolean','lua_pushinteger','lua_pushlstring','lua_tolstring','usleep'}-{s.name for s in lib.get_section_by_name('.dynsym').iter_symbols()})
  assert b'lua_pushboolean\x00' in (fw/'usr/lib/liblua.so.5.1.5').read_bytes()
  print('Dependencies and MIPC symbols match firmware')
rpc=json.loads(subprocess.check_output(['root/usr/libexec/rpcd/x28.manager','list']))
acl=json.loads(next(root.rglob('acl.d/*.json')).read_text())['luci-app-x28-manager']
assert json.loads(next(root.rglob('acl.d/*.json')).read_text())['luci-app-x28-ussd']['write']['ubus']['x28.manager']==['ussd']
vpnacl=json.loads(next(root.rglob('acl.d/*.json')).read_text())['luci-app-x28-vpn']
assert vpnacl['read']['ubus']['x28.manager']==['vpn_status','egress'] and vpnacl['write']['ubus']['x28.manager']==['vpn']
installacl=json.loads(next(root.rglob('acl.d/*.json')).read_text())['luci-app-x28-install']
assert set(installacl['write']['ubus']['x28.manager'])=={'install_update','install_engine','engine_check','update_engine','install_remote'}
remoteacl=json.loads(next(root.rglob('acl.d/*.json')).read_text())['luci-app-x28-remote']
assert remoteacl['write']['ubus']['x28.manager']==['remote'] and 'read' not in remoteacl
removeacl=json.loads(next(root.rglob('acl.d/*.json')).read_text())['luci-app-x28-remove']
assert removeacl['write']['ubus']['x28.manager']==['remove_engine','remove_remote'] and 'read' not in removeacl
assert rpc['remove_engine']=={'engine':''} and rpc['remove_remote']=={}
usbacl=json.loads(next(root.rglob('acl.d/*.json')).read_text())['luci-app-x28-usb']
assert usbacl['read']['ubus']['x28.manager']==['usb_status'] and usbacl['write']['ubus']['x28.manager']==['usb']
assert rpc['usb']=={'action':'','id':''} and rpc['usb_status']=={}
home=json.loads(next(root.rglob('acl.d/*.json')).read_text())['luci-app-x28-home']
assert home['read']['ubus']['x28.manager']==['devices_status','hours_status']
assert home['write']['ubus']['x28.manager']==['devices','hours']
assert rpc['devices']=={'action':'','mac':''} and rpc['hours']=={'payload':''}
assert set(rpc)-{'devices_status','devices','hours_status','hours','usb','usb_status','remove_engine','remove_remote','remote','install_remote','ussd','vpn_status','vpn','egress','install_update','install_engine','engine_check','update_engine'}==set(acl['read']['ubus']['x28.manager']+acl['write']['ubus']['x28.manager'])
assert set(acl['read']['ubus']['x28.manager'])=={'status','signal','uplink_status','update_check','install_status','diagnostics'}
print('IPK packaging, file contents, executable modes, JSON, shell, RPC ACLs, AArch64 ELF passed')
