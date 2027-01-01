"""Run with Lua 5.1, OpenWrt nixio and lua-cjson on a development host.
Exercise the real fork/pipe/locks/expiry with a private configfs stand-in.
"""
import gzip
import json
import os
from pathlib import Path
import subprocess as sp
import tempfile
import time

src = Path('root/usr/libexec/x28-manager/usb').read_text().split('\n', 1)[1]
with tempfile.TemporaryDirectory(prefix='x28-usb-') as folder:
    tmp = Path(folder)
    g = 'config/usb_gadget/g1/'
    udc = '11201000.usb'
    mode = 'sys/devices/platform/'+udc+'/cmode'
    cfg = g+'configs/b.1/'
    acm = g+'functions/acm.gs0'
    lan = 'sys/class/net/br-lan/'
    for d in (cfg, acm, lan+'brif', 'var/lock', 'tmp', 'bin'):
        (tmp/d).mkdir(parents=True, exist_ok=True)
    (tmp/cfg/'f1').symlink_to(tmp/acm)
    for path, value in {
        'proc/sys/kernel/osrelease':'4.19.205', 'dev/ttyGS0':'',
        mode:'1', 'sys/class/udc/'+udc+'/state':'not attached', g+'UDC':udc,
        g+'idVendor':'0x2c7c', g+'idProduct':'0x7003', g+'bDeviceClass':'0x00',
        g+'bDeviceSubClass':'0x00', g+'bDeviceProtocol':'0x00',
        g+'os_desc/use':'0', g+'os_desc/qw_sign':'', g+'os_desc/b_vendor_code':'0x00',
        lan+'address':'00:11:22:33:44:55', lan+'bridge/vlan_filtering':'0',
        'sys/class/net/rndis0/ifindex':'31',
    }.items():
        (tmp/path).parent.mkdir(parents=True, exist_ok=True)
        (tmp/path).write_text(value+'\n')
    (tmp/'proc/config.gz').write_bytes(gzip.compress(b'CONFIG_USB_CONFIGFS_RNDIS=y\n'))
    for name, script in [('ip','exit 0'), ('brctl',f'''case "$1" in
addif) touch "{tmp/lan}/brif/$3";;
delif) unlink "{tmp/lan}/brif/$3";;
*) exit 1;;
esac''')]:
        f = tmp/'bin'/name
        f.write_text('#!/bin/sh\n'+script)
        f.chmod(0o700)
    for prefix in ['/tmp/', '/config/', '/sys/', '/var/', '/etc/', '/dev/ttyGS0',
                   '/proc/config.gz', '/proc/sys/kernel/osrelease']:
        if prefix=='/sys/':
            src = src.replace("'/sys/","'"+folder+prefix)
        else:
            src = src.replace(prefix,folder+prefix)
    # Allow this unprivileged owner in the disposable fixture only.
    src = src.replace('d.uid==0', 'd.uid=='+str(os.getuid())).replace('now()+150','now()+3')
    prefix = '''
local fs=require 'nixio.fs'
local j=require 'cjson'
package.loaded['luci.jsonc']={stringify=j.encode,parse=j.decode}
package.loaded.uci={cursor=function() return {get=function()return 'br-lan' end} end}
local mkdir,rmdir=fs.mkdir,fs.rmdir
function fs.mkdir(p,m)
 local ok=mkdir(p,m)
 if p:match('/rndis%.x28$') and ok then
  assert(mkdir(p..'/os_desc'))
  assert(mkdir(p..'/os_desc/interface.rndis'))
  assert(fs.writefile(p..'/ifname','rndis0'))
  assert(fs.writefile(os.getenv('FIXTURE')..'/sys/class/net/rndis0/address','fe:28:22:33:44:55'))
 end
 return ok
end
function fs.rmdir(p)
 assert(p:match('/rndis%.x28$'))
 local d=p..'/os_desc/interface.rndis'
 for _,attr in ipairs({'/compatible_id','/sub_compatible_id'}) do assert(fs.unlink(d..attr)) end
 assert(rmdir(d));assert(rmdir(p..'/os_desc'))
 for _,attr in ipairs({'/ifname','/host_addr','/dev_addr'}) do assert(fs.unlink(p..attr)) end
 return rmdir(p)
end
'''
    entry = tmp/'usb.lua'
    entry.write_text(prefix+src)
    # Only the mock network commands are available to the test code.
    env = dict(os.environ,FIXTURE=folder,PATH=str(tmp/'bin')+':'+os.environ['PATH'])
    def call(**payload):
        command = ['lua',entry,'usb' if payload else 'usb_status']
        return json.loads(sp.check_output(command, env=env, timeout=2, input=json.dumps(payload).encode()))

    check = call()
    assert check == {'active': False}, check
    # Create the synthetic netdev address when the RNDIS function appears.
    start=time.monotonic()
    result=call(action='trial')
    assert result.get('trial'),result
    assert call()['active'] and not (tmp/cfg/'f1').exists()
    assert time.monotonic()-start<2
    for _ in range(70):
        if not (tmp/'tmp/x28-usb/session').exists():break
        time.sleep(.1)
    check = call()
    assert check == {'active': False}, check
    assert (tmp/cfg/'f1').resolve()==tmp/acm and (tmp/g/'UDC').read_text().strip()==udc
    assert (tmp/mode).read_text().strip()=='1'
    print('Detached USB rollback passed with real nixio and temporary hardware files')
