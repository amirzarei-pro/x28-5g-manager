"""Generate a Lua fixture for the X28. No live configuration or restart calls."""
from pathlib import Path
src=Path('root/usr/libexec/x28-manager')
vpn=(src/'vpn').read_text().split('\n',1)[1].split('local ok,result=pcall(main)')[0]
policy=(src/'policy.lua').read_text()
for name in ['clients','wlan']:
 code=(src/(name+'.lua')).read_text().replace("'/tmp/dhcp.leases'","tmp..'/leases'")
 policy=policy.replace("dofile('/usr/libexec/x28-manager/"+name+".lua')","assert(loadstring([===["+code+"]===]))()")
vpn=vpn.replace("local policy=dofile('/usr/libexec/x28-manager/policy.lua')","local policy=assert(loadstring([====["+policy+"]====]))()")
vpn=vpn.replace("dofile('/usr/libexec/x28-manager/profiles.lua')","assert(loadstring([====["+(src/'profiles.lua').read_text()+"]====]))()")
adapter=(src/'import.lua').read_text()
vpn=vpn.replace('c=uci.cursor()', "c=uci.cursor(tmp,tmp..'/changes')").replace("'/etc/config/passwall2'", "tmp..'/passwall2'").replace("dofile('/usr/libexec/x28-manager/import.lua')","adapter").replace("'/var/lock/x28-vpn","tmp..'/x28-vpn").replace("io.read(61440)","input")
vpn=vpn.replace("local runner='/usr/libexec/x28-manager/transition '","local runner='disabled '").replace("'/tmp/x28-wlan/pending'", "tmp..'/pending'")
vpn=vpn.replace('os.execute(runner..','mock(runner..')
vpn="local function mock() return 0 end\n"+vpn
a=vpn.index(" if mock(runner..'apply")
b=vpn.index(' return {applying=true}',a)
vpn=vpn[:a]+" assert(fs.rmdir(marker))\n restarts=restarts+1\n"+vpn[b:]
vpn=vpn.replace("os.execute('iptables -t mangle -S PSW2 >/dev/null 2>&1')==0",'true')
assert vpn.count('os.execute')==1 and 'geoview -input' in vpn and 'uci.cursor()' not in vpn and 'c:commit(cfg)' in vpn
sub=(src/'subscription.lua').read_text().replace("'/etc/x28-manager-feeds/'","tmp..'/secret/'").replace("'/etc/config/passwall2'","tmp..'/passwall2'").replace("dofile('/usr/libexec/x28-manager/import.lua')","adapter")
sub=sub.replace("dofile('/usr/libexec/x28-manager/profiles.lua')","assert(loadstring([===["+(src/'profiles.lua').read_text()+"]===]))()")
sub="local adapter=assert(loadstring([====["+adapter+"]====]))()\n"+sub
feedtests="local source=[=====["+sub+"]=====]\n"+Path('tests/feed.lua').read_text()
print("""local tmp=assert(arg[1])
assert(tmp:match('^/tmp/x28vpntest%.%w+$'))
local input,restarts=nil,0
_G.tmp=tmp
local adapter=assert(loadstring([====["""+adapter+"""]====]))()
"""+vpn+"\n"+feedtests+"""
local function check(action,id,link)
 arg[1]=action and 'vpn' or 'vpn_status'
 input=json.stringify({action=action,id=id or '',name='آزمایشی',link=link or ''})
 return main()
end
local s=check()
assert(not s.enabled and #s.nodes==0)
assert(check('on','examplenode').error=='node')
assert(check('add','','vless://broken').error=='link')
local t=check('add','','vless://12345678-1234-4234-8234-1234567890ab@vpn.example.org:443?security=tls&type=ws&path=%2Fvpn#sample')
assert(t.added and not t.enabled and #t.nodes==1 and restarts==0,t.error)
assert(not json.stringify(t):find('example.org') and not json.stringify(t):find('12345678'))
assert(check('on',t.added).applying)
local r=check()
assert(r.client and r.ipv6 and r.enabled and r.selected==t.added and restarts==1)
assert(check('off').applying and not check().enabled and restarts==2)
assert(check('on',t.added..';').error=='node')
print('isolated UCI save, enable, disable, selection, redaction, rejection passed')
""")

print(Path("tests/routes.lua").read_text().replace("generate()\nassert(check", "generate()\n"+Path("tests/clients.lua").read_text()+"\nassert(check"))
print(Path("tests/profiles.lua").read_text())

# Run launcher with synthetic nodes only. No exec or live interface.
launch=(src/'tunnels').read_text().split('local function file',1)[1].split('os.exit(1)')[0]
launch=launch.replace('n.exec(', 'record(').replace('assert(n.setgid(9912))','')
assert 'n.exec' not in launch and 'os.execute' not in launch
print(Path('tests/launch.lua').read_text().replace('--BODY','local function file'+launch))
