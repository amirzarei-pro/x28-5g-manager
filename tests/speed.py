"""Exercise the packaged Lua handler without network I/O."""
from pathlib import Path
from lupa.lua51 import LuaRuntime

code=Path('root/usr/libexec/x28-manager/speed').read_text().split('\n',1)[1]
def request(kind,mb,line='',busy=False,locked=False,source=None,server=None,enabled=True):
 lua=LuaRuntime()
 g=lua.globals()
 g.source,g.server,g.enabled=source,server,enabled
 g.link=Path('root/usr/libexec/x28-manager/link.lua').read_text()
 g.kind,g.mb,g.line,g.busy,g.locked=kind,mb,line,busy,locked
 lua.execute("""
 package.loaded['nixio.fs']={access=function()return busy end,readfile=function()return nil end}
 package.loaded['nixio']={open=function()return {lock=function()return not locked end}end}
 package.loaded['luci.jsonc']={parse=function()return {kind=kind,mb=mb,source=source,server=server}end,stringify=function(r)return r end}
 package.loaded['nixio'].setgid=function()return true end
 package.loaded['nixio'].getgid=function()return 9912 end
 package.loaded['uci']={cursor=function()return {get=function(_,_,_,k)
  if k=='enabled' then return enabled and '1' or '0' end
 end}end}
 package.loaded['ubus']={connect=function()return {close=function()end,call=function(_,name)
  if name=='network.interface.xmsta' then return {up=true,l3_device='apcli0',['ipv4-address']={{address='192.0.2.2'}},route={{target='0.0.0.0',mask=0,nexthop='192.0.2.1'}}} end
 end}end}
 dofile=function()return assert(loadstring(link))()end
 os.execute=function()return 0 end
 io.read=function()return '' end
 io.popen=function(cmd)
  command=cmd
  return {read=function()return line end,close=function()end}
 end
 print=function(result)out=result end
 """)
 lua.execute(code)
 if not g.command:
  assert g.out.error in ('invalid','busy','route')
 else:
  assert ('https://fra.speedtest.clouvider.net/backend/' if server=='fra' else 'https://speed.cloudflare.com/') in g.command and '--max-time 7' in g.command
 return g.out,g.command

for k,m in [('delay','1'),('up','0'),('down','99'),('up','1;echo'),('delay',None),('bad','1')]:
 r,c=request(k,m)
 assert not c and r.error=='invalid'
for busy,locked in [(True,False),(False,True)]:
 r,c=request('down','1',busy=busy,locked=locked)
 assert not c and r.error=='busy'
for line in ['','200 1.02 0 0  0\n','200 1.2 1000000 0  ','302 1 1000000 0  0\n']:
 assert request('down','1',line)[0].error=='failed'
assert request('up','1','200 1 0 1000000 42 0\n')[0].error=='failed'
r,_=request('both_down','1','200 7.0 495278 0  28\n')
assert r.partial and r.bytes==495278 and r.ms==7000
for k,line in [('up','200 7.0 0 33333  28'),('down','200 7.0 42 0  28'),('down','000 7.0 40000 0  28')]:
 assert request(k,'1',line)[0].error=='timeout'
assert request('down','1','200 7.0 495278 0  18')[0].error=='failed'
assert request('delay','0','200 0.300 0 0  0\n')[0].ms==300
for mb in (0.1,1,3,5):
 for k,n in [('down',1000000),('up',1000000),('both_down',800000),('both_up',200000)]:
  size=int(mb*n)
  up=k.endswith('up')
  r,c=request(k,str(mb),'200 1.25 '+(f'0 {size} {size}' if up else f'{size} 0 ')+' 0\n')
  assert r.bytes==size and r.ms==1250
  assert (f'head -c {size} /dev/zero' if up else f'__down?bytes={size}') in c
for v in ('0.001','1.2222','21','-5','1e1','1;id','inf'):
 assert request('down',v)[0].error=='invalid'
assert request('down','1',server='other')[0].error=='invalid'
assert request('down','1.5',server='fra')[0].error=='invalid'
assert request('both_up','1',server='fra')[0].error=='invalid'
assert request('delay','0',source='vpn',enabled=False)[0].error=='route'
for source in ('sim','wire','arbitrary','eth0;id'):
 assert request('delay','0',source=source)[0].error=='route'
r,c=request('both_down','1.251','200 2 1000800 0  0',source='vpn')
assert r.bytes==1000800 and 'socks5://127.0.0.1:1070' in c
r,c=request('both_down','3','200 2 2097152 0  0',source='wifi',server='fra')
assert r.bytes==2097152 and 'if!apcli0' in c and 'ckSize=2' in c
r,c=request('both_up','3','200 2 0 1048576  0',server='fra')
assert r.bytes==1048576 and 'empty.php' in c
print('Manual speed RPC budgets, lock, busy state, transfer integrity and invalid inputs passed')
