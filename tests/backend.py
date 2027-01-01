"""Run the real RPC service in Lua 5.1 with virtual UCI, files, modem, clock and processes."""
import json, pathlib,copy,subprocess,io,tarfile
from lupa.lua51 import LuaRuntime, lua_type
root=pathlib.Path('root/usr/libexec/x28-manager')
model=(root/'model.lua').read_text()
service=(root/'service').read_text().split('\n',1)[1]
lua=LuaRuntime(unpack_returned_tuples=True)
G=lua.globals()
def to_py(x):
 if lua_type(x)!='table':return x
 if len(x)>0:return [to_py(x[i]) for i in range(1,len(x)+1)]
 return {k:to_py(v) for k,v in x.items()}
def as_lua(x):return lua.table_from(x,recursive=True) if isinstance(x,(list,dict)) else x
def parse(s):
 try:return as_lua(json.loads(s))
 except ValueError:return None
G.parse=parse;G.encode=lambda x:json.dumps(to_py(x));G.model=lua.execute(model)
lua.execute('''
package.loaded['luci.jsonc']={parse=parse,stringify=encode}
function dofile(p)
 if p:find('resources.lua') then sampleCount=sampleCount+1;return assert(loadstring(resources))() end
 assert(p:find('model.lua'));return model
end
package.loaded['nixio.fs']={
 access=function(p)return files[p]~=nil end,
 glob=function(p) return function()local v=p;p=nil;if files[v] then return v end end end,
 stat=function(p) return #files[p] end}
package.loaded.nixio={open=function(p,flags,mode) assert(mode=='600');return {
 writeall=function(_,v)files[p]=v;return #v end,
 lock=function()return not locked end,close=function()end} end,
 nanosleep=function(t)clock=clock+t;files['/proc/uptime']=clock..'.00 1' end}
package.loaded.ubus={connect=function()if noBus then return end;return {
 call=function(_,iface,m)assert(iface=='network.interface.wan' and m=='status');if noWan then return nil,4 end;return parse(cap('ifstatus')) end,
 close=function()end} end}
package.loaded.uci={cursor=function()
 local c=parse(encode(config))
 return {get=function(_,a,b,k)assert(a=='network' and b=='wan');return c[k] end,
 set=function(_,a,b,k,v)c[k]=v;return true end,delete=function(_,a,b,k)c[k]=nil;return true end,
 commit=function()config=c;return true end} end}
io.open=function(p)if files[p] then return {read=function()return files[p] end,close=function()end} end end
io.popen=function(cmd)local output=cap(cmd);return {read=function()return output end,close=function()end}end
io.read=function()return body end
os.remove=function(p)files[p]=nil;return true end
os.rename=function(a,b)files[b]=files[a];files[a]=nil;return true end
os.execute=function(cmd)return run(cmd) end
print=function(s)output=s end
''')
commands=[];rat='endc';pref='0';up=True;bad=False
def cap(c):
 if 'sha256sum' in c:return '98e0ac8e8c68b799f38fb23d8fc9e43d8eaf6648b9b903f6924d62e3c48c89ad  6d252c48efc7b705a1ed86d961d382a757ad3e18b32a15f4fe033484d0f043bd'
 if 'ifstatus' in c:return json.dumps({'up':up,'ipv4-address':[{'address':'192.0.2.10'}],'l3_device':'ccmni1'})
 if 'modem status' in c:return 'selection\tmanual\nrat\t'+rat+'\noperator\t43235\nserving\t1500:203\t3\t-90.5\t-8\nnrsig\t-87\t-11\nnrcell\t640000:11\tn78\t?\t?\nlock\toff\n'
 if 'modem rat' in c:return 'Current: '+{'auto':'4/5G','4g':'4G only','5g':'5G only'}[G.config.netmode]+'\n'
 if 'modem get' in c:return '+EPRATL: 1,'+pref if pref!='0' else '+EPRATL: 0'
 if 'modem pref' in c:
  globals()['pref']=c.split('modem pref')[1].split()[0];return 'OK'
 if 'uci -q show' in c:return '1\n'
 raise AssertionError(c)
def run(c):
 commands.append(c)
 if 'service watch' in c and not G.noarm:G.files['/tmp/x28-manager.armed']='aa-bb-cc'
 return 1 if bad and 'modem sa ' in c else 0
G.cap=cap;G.run=run
G.files=as_lua({'/proc/uptime':'100.9 80.2','/proc/sys/kernel/random/uuid':'aa-bb-cc'})
G.clock=100
original={'proto':'x28_mipc','netmode':'auto','apn':'unchanged','lteband_list':['3','7'],'lteband_mode':'allow'}
G.config=as_lua(original)
def rpc(m,**k):
 G.body=json.dumps(k);G.output=None;G.arg=as_lua([m]);lua.execute(service)
 if G.output is None:return
 res=json.loads(G.output)
 assert res.get('error')!='backend',(m,res)
 return res
def apply(mode,**override):
 d=dict(mode=mode,lteband_mode='none',lteband_list=[],nrband_mode='none',nrband_list=[],celllock='',base=rpc('status')['config'],experimental=True)
 d.update(override);return rpc('trial',payload=json.dumps(d))
id='aa-bb-cc'
def settle():lua.execute('package.loaded.nixio.nanosleep(16)')
def undo():assert rpc('undo',id=id)['ok']
G.files['/tmp/x28-plmn-scan']='43235\tTest\t7\t1\n43299\tForbidden\t7\t3\n'
assert apply('auto',plmn='invalid')['error']=='operator'
assert apply('auto',plmn='43299')['error']=='operator'
assert apply('auto',plmn='43235')['ok']
assert G.config.plmn=='43235'
undo()
assert not G.config.plmn
G.files['/tmp/x28-plmn-scan.state']='running'
assert apply('auto')['error']=='busy'
G.files['/tmp/x28-plmn-scan.state']='done'
G.files['/etc/x28-uplink-trial/id']='test'
assert apply('auto')['error']=='busy'
G.files['/etc/x28-uplink-trial/id']=None
commands.clear();print('Operator selection, rejection, rollback and interlocks OK')
assert rpc('signal')['cells'][0]['p']==-90.5
assert rpc('signal')['cells'][1]['kind']=='nrcell'
assert rpc('signal')['p']==-87
assert rpc('status')['up']
G.noBus=True
assert rpc('status')==dict(error='unavailable',stage='ubus_connect')
G.noBus=False
G.noWan=True
assert rpc('status')==dict(error='unavailable',stage='wan_status',ubus=4)
G.noWan=False
G.sampleCount=0;G.resources=(root/'resources.lua').read_text()
assert 'resources' not in rpc('status',resources='no') and G.sampleCount==0
G.files['/proc/stat']='cpu  20 1 4 130 7 8 19 11 14 8\ncpu0 20 1 4 130 7 8 19 11 14 8\n'
G.files['/proc/meminfo']='MemTotal: 1024 kB\nMemFree: 5 kB\nMemAvailable: 200 kB\n'
G.files['/sys/devices/system/cpu/cpu0/cpufreq/scaling_cur_freq']='1300000'
lua.execute('''
local fs=package.loaded['nixio.fs']
local orig=fs.glob
fs.statvfs=function(p)assert(p=='/overlay');return {frsize=4096,blocks=100,bavail=30,bfree=33}end
fs.glob=function(p)
 if not p:find('/sys/class/thermal/') then return orig(p) end
 local i=0
 return function()i=i+1;if i<=3 then return '/sys/class/thermal/thermal_zone'..i end end
end
''')
for i,(k,v) in enumerate([('soc_max','83033'),('cpu_little0','80499'),('md_5g','-274000')],1):
 p=f'/sys/class/thermal/thermal_zone{i}/';G.files[p+'type']=k;G.files[p+'temp']=v
r=rpc('status',resources='yes')['resources']
assert G.sampleCount==1 and r['cpu']['cpu']==r['cpu']['cpu0']==dict(idle=137,total=200)
assert r['ram']==dict(total=1024,available=200,used=824) and r['mhz']==1300
assert r['flash']==dict(total=400,available=120,used=268) and r['thermal']=={'soc_max':83,'cpu_little0':80.5}
assert 'resources' not in rpc('status') and G.sampleCount==1
print('On-demand CPU, memory, storage, thermal validation and missing values passed')
G.files['/tmp/x28-autotune']='band score'
assert 'scores' not in rpc('status')
assert rpc('status',scores='yes')['scores']=='band score'
assert not commands
for invalid in [dict(celllock='1:504'),dict(celllock='99999:9'),dict(celllock='1:01'),dict(celllock='1:1;ls'),dict(nrband_mode='allow',nrband_list=['79']),dict(lteband_mode='allow',lteband_list=['32']),dict(lteband_mode='deny',lteband_list=['3','3']),dict(lteband_mode='allow'),dict(base={})]:
 assert apply('auto',**invalid).get('error')
assert apply('sa',experimental=False)['error']=='experimental'
assert apply('sa',celllock='1:7')['error']=='cell'
assert apply('bogus')['error']=='mode'
assert not commands
G.files['/tmp/.uci/network']='pending'
assert apply('4g')['error']=='busy';G.files['/tmp/.uci/network']=None
G.noarm=True
assert apply('sa')['error']=='watch' and len(commands)==1 and to_py(G.config)==original
G.noarm=False;commands.clear()
assert apply('sa')['ok'];assert commands[0].find('watch')!=-1 and 'modem sa ' in commands[1]
assert G.config.netmode=='5g' and G.config.apn=='unchanged'
assert apply('4g')['error']=='busy';assert rpc('keep',id=id)['error']=='verify'
assert rpc('undo',id='stale')['error']=='changed'
rat='nr';assert rpc('keep',id=id)['error']=='verify';settle();up=False;assert rpc('keep',id=id)['error']=='verify'
up=True;assert rpc('keep',id=id)['ok'];assert rpc('status')['policy']['nr']=='sa'
assert apply('nsa')['ok'];assert G.config.netmode=='auto'
settle();rat='lte';assert rpc('keep',id=id)['error']=='verify';rat='endc';assert rpc('keep',id=id)['ok']
assert apply('both')['ok'];settle();assert rpc('keep',id=id)['ok']
assert apply('prefer')['ok'];assert pref=='128';undo();assert pref=='0'
assert apply('auto',nrband_mode='allow',nrband_list=['78'])['ok'];G.config.netmode='4g'
assert rpc('undo',id=id)['error']=='conflict';G.config.netmode='auto';undo()
G.config=as_lua(original)
assert apply('nsa')['ok'];G.arg=as_lua(['watch',id]);lua.execute(service);assert G.clock>=250 and to_py(G.config)==original
assert 'trial' not in rpc('status')
assert apply('4g')['ok'];rpc('boot');assert to_py(G.config)==original
bad=True;assert apply('sa')['error']=='apply';assert to_py(G.config)==original;bad=False
assert rpc('tune',action='start')['ok'];assert rpc('tune',action=';bad')['error']=='invalid'
assert apply('4g',lteband_mode='allow',lteband_list=['3','7'])['ok'];rat='lte_ca';settle();assert rpc('keep',id=id)['ok']
assert G.config.netmode=='4g'
print('Lua 5.1 RPC tests passed: validation, SA/NSA, preference, filtering, state, trial, commit, rollback, watchdog, boot, concurrency and tuning')
run_ussd=lua.execute((root/'ussd.lua').read_text())
G.ussd=run_ussd
lua.execute(r"""
local count=0
local env={
 read=function(p)return files[p] or '' end,
 write=function(p,v)files[p]=v end,
 now=function()return clock end,
 compatible=function()return true end,
 busy=function()return false end,
 loader=function()return function(c)count=count+1;if c=='1' then return 0,'done' elseif c=='*11#' then return -2,'' end;return 1,'next' end end
}
local function call(c,t)return ussd({code=c,token=t or ''},env)end
for _,v in ipairs({'abc','*1#;AT','*1#\n','*1'..string.char(0)..'#','**#',string.rep('1',66)})do assert(call(v).error=='invalid')end
assert(call('1').error=='expired' and count==0)
local res=call('*123#')
assert(res.token and res.hex=='6e657874' and count==1)
assert(call('*123#').error=='session' and call('1','wrong').error=='expired')
assert(call('1',res.token).kind==0 and count==2)
assert(call('1',res.token).error=='expired')
assert(call('*11#').error=='timeout' and count==3)
res=call('*123#');clock=clock+61
assert(call('1',res.token).error=='expired')
env.busy=function()return true end
assert(call('*123#').error=='busy' and count==4)
""")
print('USSD validation, session, expired replies, busy, timeout OK')
