"""Run the actual Lua handlers with simulated time, APs, ubus, crontab and iptables."""
import json
from pathlib import Path
from lupa.lua51 import LuaRuntime
src=Path('root/usr/libexec/x28-manager')
lua=LuaRuntime()
g=lua.globals()
def to_python(v):
    if hasattr(v,'items'):
        d={k:to_python(x) for k,x in v.items()}
        if d and set(d)==set(range(1,len(d)+1)):
            return [d[i] for i in range(1,len(d)+1)]
        return d
    return v
g.parse=lambda s:lua.table_from(json.loads(s),recursive=True) if s else None
g.encode=lambda x:json.dumps(to_python(x))
g.hours=(src/'hours.lua').read_text()
g.house=(src/'household.lua').read_text()
script=(src/'home').read_text().split('\n',1)[1]
lua.execute(r"""
local time=os.time
function clock(d,h,m) now=time{year=2027,month=1,day=d,hour=h,min=m,sec=0} end
clock(2,17,0)
os.time=function(t)if t then return time(t) end return now end
cron='/etc/crontabs/root'
net='/sys/class/net/'
key='02:11:22:33:44:55'
files={
 [cron]='8 3 * * * /usr/bin/keep-me\n',
 ['/proc/sys/net/ipv6']='yes',
 ['/proc/net/if_inet6']='fd000000000000000000000000000001 01 40 00 80 br-lan\n',
 ['/proc/net/arp']='192.168.2.25 0x1 0x2 02:11:22:33:44:55 * br-lan\n10.1.2.3 0x1 0x2 02:aa:11:22:33:44 * ccmni1\n',
 ['/tmp/dhcp.leases']='0 02:11:22:33:44:55 192.168.2.25 phone *\n0 02:11:22:33:44:56 192.168.2.26 office *\n5 02:11:22:33:44:57 192.168.2.27 expired *\n'
}
for _,d in ipairs({'ra0','rai0','apcli0','eth0'}) do files[net..d..'/flags']='0x1003\n' end
files[net..'ra1/flags']='0x1002\n'
local function noop()return true end
local function open(k)
 if k=='/tmp/x28-home/state.new' and full then return end
 return {close=noop,read=function()return files[k] end,lines=function()return files[k]:gmatch('[^\n]+') end,
 writeall=function(_,v)files[k]=v;return true end,lock=function()return k~=locked end}
end
io.open=function(k)if files[k] then return open(k) end end
io.read=function()return body end
os.remove=function(k)files[k]=nil;return true end
os.rename=function(a,b)files[b]=files[a];files[a]=nil;return true end
package.loaded['nixio.fs']={
 mkdir=noop,access=function(p)return files[p]~=nil end,
 lstat=function(p)if p=='/tmp/x28-home' then return {type='dir',uid=0,modestr='rwx------'} end return files[p] end,
 readlink=function()return '/sys/devices/virtual/net/br-lan' end,
 glob=function()
  local paths={net..'ra0',net..'rai0',net..'ra1',net..'apcli0',net..'eth0'}
  return function()return table.remove(paths)end
 end
}
package.loaded['nixio']={open=open,nanosleep=noop}
package.loaded['luci.jsonc']={parse=parse,stringify=encode}
package.loaded['uci']={cursor=function()return {foreach=function(_,conf,kind,cb)
 if conf=='network' then cb({['.name']='lan',ipaddr='192.168.2.1',device='br-lan',proto='static'})
 elseif sta then cb({mode='sta'}) end
end}end}
associated=true
package.loaded['ubus']={connect=function()return {close=noop,call=function(_,o,m,a)
 if o=='iwinfo' then return {results=a.device=='rai0' and associated and {{mac=key,signal=-45}} or {}} end
 if o=='hostapd.rai0' and m=='del_client' and hostapd then associated=false;return {} end
end}end}
dofile=function(p)return assert(loadstring(p:match('/hours.lua$') and hours or house))()end
local function count(cmd)calls[#calls+1]=cmd end
calls={}
os.execute=function(cmd)
 count(cmd)
 if fail and cmd:find(fail,1,true) then return 1 end
 if cmd:find('crontab %-c') then files[cron]=files['/tmp/x28-home/jobs'] end
 local dev,mode=cmd:match('ip link set dev (%w+) (%w+)')
 if dev then files[net..dev..'/flags']=mode=='up' and '0x1003\n' or '0x1002\n' end
 if cmd:find('iwpriv rai0 set DisConnectSta='..key,1,true) then associated=false end
 return 0
end
os.exit=function(n)exit=n end
print=function(s)output=s end
""")
def call(method,**p):
    g.arg=lua.table_from([method])
    if method=='hours':p={'payload':json.dumps(p)}
    g.body=json.dumps(p)
    g.exit,g.output,g.calls=0,None,lua.table()
    lua.execute(script)
    if g.output:return json.loads(g.output)
    return g.exit
def commands():
    return '\n'.join(g.calls.values())
key=g.key
rows=call('devices_status')['rows']
assert len(rows)==2 and rows[0]['name']=='phone' and rows[0]['signal']==-45
assert rows[0]['ap']=='rai0' and not rows[1].get('ap')
for k in ['','ff:ff:ff:ff:ff:ff',key+';exit','00:00:00:00:00:00','02:00:00:00:00:99']:
    assert call('devices',action='kick',mac=k).get('error') and not commands()
assert call('devices',action='kick',mac=key)['ok'] and 'iwpriv rai0' in commands()
assert call('devices',action='kick',mac=key)['error']=='changed'
g.associated,g.hostapd=True,True
assert call('devices',action='kick',mac=key)['ok'] and 'iwpriv' not in commands()
g.associated=True
assert call('devices',action='pause',mac=key)['ok']
cmd=commands()
assert 'ip6tables ' in cmd and 'iptables ' in cmd and '--mac-source '+key+' -j DROP' in cmd
assert '-d 192.168.2.1 -j RETURN' in cmd and 'fd00:0000:' in cmd
assert 'FORWARD' not in cmd and 'br-lan -j X28_PAUSE' in cmd
assert call('devices_status')['rows'][0]['paused']
cfg=dict(action='save',start='23:00',finish='07:00',days=[6],mode='internet')
for bad in [dict(days=[]),dict(days=[0,0]),dict(days=[-1]),dict(start='24:00'),dict(finish='23:00'),dict(mode='stop'),dict(finish='4:05;id')]:
    assert call('hours',**(cfg|bad))['error']=='input' and not commands()
original=g.files[g.cron]
g.fail='crontab -c'
assert call('hours',**cfg)['error']=='cron' and g.files[g.cron]==original
g.fail=None
assert call('hours',**cfg)['ok']
jobs=g.files[g.cron]
assert jobs.startswith(original) and jobs.count('x28-manager:hours')==3 and '0 23 * * *' in jobs
assert call('hours',**cfg)['ok'] and 'crontab ' not in commands()
assert call('hours_status')['date']=='2027-01-02'
assert call('hours',action='skip',date='2027-01-01')['error']=='changed'
assert call('hours',action='skip',date='2027-01-02')['ok']
g.clock(2,23,0)
assert call('begin')==0 and not commands()
assert call('hours_status')['skipped']
g.clock(3,7,0)
assert call('hours_status')['date']=='2027-01-09'
g.clock(9,23,0)
g.files[g.cron]=original
assert call('begin')==1 and not call('hours_status')['cron']
g.files[g.cron]=jobs
g.files[g.cron]=jobs+'55 4 * * * /usr/bin/backup\n'
assert call('hours_status')['cron']
g.files[g.cron]=jobs
assert call('begin')==0 and ' -A X28_PAUSE -j DROP' in commands()
g.clock(10,1,0)
assert call('sync')==0 and call('hours_status')['active']=='internet'
assert call('reload')==0 and ' -A X28_PAUSE -j DROP' in commands()
assert call('hours',action='skip',date='2027-01-09')['ok'] and '--mac-source '+key in commands()
assert call('devices',action='allow',mac=key)['ok']
assert not call('devices_status')['rows'][0]['paused']
g.fail='--mac-source'
assert call('devices',action='pause',mac=key)['error']=='firewall'
assert not call('devices_status')['rows'][0]['paused']
g.fail=None
g.fail='ip6tables -w 2 -t mangle -S PREROUTING'
assert call('devices',action='pause',mac=key)['error']=='firewall' and ' -j DROP' not in commands()
g.fail=None
cfg['mode']='wifi'
g.sta=True
assert call('hours',**cfg)['error']=='uplink'
g.sta=False
assert call('hours',**cfg)['ok']
g.clock(16,23,0)
g.fail='rai0 down'
assert call('begin')==1 and 'ra0 up' in commands() and 'ra1 ' not in commands()
assert not call('hours_status').get('active')
g.fail=None
g.files['/etc/x28-manager.pending']='trial'
assert call('begin')==1 and 'ip link' not in commands()
g.files['/etc/x28-manager.pending']=None
assert call('begin')==0
assert 'ra0 down' in commands() and 'rai0 down' in commands() and 'eth0' not in commands() and 'apcli' not in commands()
assert call('hours_status')['active']=='wifi'
g.clock(17,7,0)
g.fail='ra0 up'
assert call('wake')==1 and call('hours_status')['active']=='wifi'
g.fail=None
assert call('sync')==0 and 'ra0 up' in commands() and 'ra1 up' not in commands()
assert call('hours',action='disable')['ok'] and g.files[g.cron]==original
assert not call('hours_status')['enabled']
assert call('hours',**(cfg|dict(start='08:15',finish='10:30',days=[0])))['ok']
g.clock(17,8,15)
assert call('begin')==0
assert call('clear')==0 and 'ra0 up' in commands() and g.files[g.cron]==original
print('Lua 5.1 device identity, kick, pause, IPv4/IPv6, cron preservation, day rollover, skips, recovery and cleanup passed')
