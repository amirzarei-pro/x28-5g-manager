"""Exercise the packaged Lua handler without network I/O."""
from pathlib import Path
from lupa.lua51 import LuaRuntime

code=Path('root/usr/libexec/x28-manager/speed').read_text().split('\n',1)[1]
def request(kind,mb,line='',busy=False,locked=False):
 lua=LuaRuntime()
 g=lua.globals()
 g.kind,g.mb,g.line,g.busy,g.locked=kind,mb,line,busy,locked
 lua.execute("""
 package.loaded['nixio.fs']={access=function()return busy end,readfile=function()return nil end}
 package.loaded['nixio']={open=function()return {lock=function()return not locked end}end}
 package.loaded['luci.jsonc']={parse=function()return {kind=kind,mb=mb}end,stringify=function(r)return r end}
 io.read=function()return '' end
 io.popen=function(cmd)
  command=cmd
  return {read=function()return line end,close=function()end}
 end
 print=function(result)out=result end
 """)
 lua.execute(code)
 if not g.command:
  assert g.out.error in ('invalid','busy')
 else:
  assert 'https://speed.cloudflare.com/' in g.command and '--max-time 7' in g.command
 return g.out,g.command

for k,m in [('delay','1'),('up','0'),('down','99'),('up','1;echo'),('delay',None),('bad','1')]:
 r,c=request(k,m)
 assert not c and r.error=='invalid'
for busy,locked in [(True,False),(False,True)]:
 r,c=request('down','1',busy=busy,locked=locked)
 assert not c and r.error=='busy'
for line in ['','200 1.02 0 0  OK\n','200 1.2 1000000 0  ','302 1 1000000 0  OK\n']:
 assert request('down','1',line)[0].error=='failed'
assert request('up','1','200 1 0 1000000 42 OK\n')[0].error=='failed'
assert request('delay','0','200 0.300 0 0  OK\n')[0].ms==300
for mb in (0.1,1,3,5):
 for k,n in [('down',1000000),('up',1000000),('both_down',800000),('both_up',200000)]:
  size=int(mb*n)
  up=k.endswith('up')
  r,c=request(k,str(mb),'200 1.25 '+(f'0 {size} {size}' if up else f'{size} 0 ')+' OK\n')
  assert r.bytes==size and r.ms==1250
  assert (f'head -c {size} /dev/zero' if up else f'__down?bytes={size}') in c
print('Manual speed RPC budgets, lock, busy state, transfer integrity and invalid inputs passed')
