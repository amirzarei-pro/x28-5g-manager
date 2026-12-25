"""Generate a self-contained X28 fixture: synthetic network, no live restart, scan, ping or route."""
from pathlib import Path
b=Path('root/usr/libexec/x28-manager')
print("""set -eu
umask 077
d=$(mktemp -d /tmp/xmup.XXXXXX)
case "$d" in /tmp/xmup.??????) ;; *) exit 1;; esac
trap 'rm -r "$d"' EXIT
mkdir "$d/config" "$d/changes"
export d
cat >"$d/config/network" <<'EOF'
config interface lan
 option proto static
 option device br-lan
 option ipaddr '192.168.2.1'
 option netmask '255.255.255.0'
config device
 option name br-lan
 list ports eth0.1
 list ports eth1
config interface wan
 option proto x28_mipc
config interface wan6
 option proto x28_mipc6
EOF
printf 'config zone\n option name wan\n option input REJECT\n option masq 1\n list network wan\n list network wan6\n' > "$d/config/firewall"
printf 'config wifi-device radio_2g\n option channel auto\n option type mtwifi\nconfig wifi-iface home\n option mode ap\n option ssid X28\n option network lan\n' > "$d/config/wireless"
echo 0 > "$d/carrier"
echo done > "$d/x28-plmn-scan.state"
printf '43211\\tTest\\t7\\t1\\n' > "$d/x28-plmn-scan"
""")
for name in ['link.lua','uplink-plan.lua','uplink-transition','uplink']:
 s=(b/name).read_text().replace('/usr/libexec/x28-manager/','@/').replace('/etc/','@/').replace('/tmp/','@/').replace('/var/lock/','@/').replace('/var/run/','@/').replace('/sys/class/net/eth1/carrier','@/carrier')
 if name=='uplink':
  s=s.replace("require('uci').cursor()","require('uci').cursor('@/config','@/changes')").replace("require('ubus').connect()", "fakebus()").replace('/sbin/x28-plmn-scan','@/blocked')
  s=s.replace('local ok,res=pcall(main)', '''function fakebus()
 return {close=function()end,call=function(_,obj,method,a)
  if obj=='iwinfo' then return {results={{ssid='lab',signal=-50,channel=6,encryption={enabled=true,authentication={'psk'}}}}} end
  if obj=='network.interface.wan' then return {up=true,l3_device='ccmni2',['ipv4-address']={{address='10.1.0.2',mask=24}},route={{target='0.0.0.0',mask=0,nexthop='10.1.0.1'}}} end
 end}
end
link.current=function()return 'sim','ccmni2'end
local ok,res=pcall(main)
if not ok then error(res) end''')
 if name=='uplink-transition':
  s=s.replace("require('uci').cursor()", "require('uci').cursor(os.getenv('d')..'/config',os.getenv('d')..'/changes')")
  s=s.replace('sleep 150','sleep 4').replace('svc=@/init.d/x28-uplink','svc=/bin/true')
  s=s[:s.index('sync_services(){')]+'''sync_services(){ echo applied >>"@/log"; }
'''+s[s.index('clear_trial(){'):]
 assert 'ubus call' not in s and '/etc/' not in s and '/sbin/' not in s
 print('cat > "$d/'+name+'" <<\'EOF\'\n'+s+'\nEOF')
 print('sed -i "s|@/|$d/|g" "$d/'+name+'"')
print(r"""
chmod 700 "$d/uplink" "$d/uplink-transition"
cd "$d"
lua - <<'LUA'
local link=dofile('link.lua')
local plan=dofile('uplink-plan.lua')
local order={'wire','wifi','sim'}
local data={wire={good=false},wifi={good=true},sim={good=true}}
local h={}
assert(link.choose(order,data,'wire',h)=='wire')
assert(link.choose(order,data,'wire',h)=='wifi')
data.wire.good=true
assert(link.choose(order,data,'wifi',h)=='wifi')
assert(link.choose(order,data,'wifi',h)=='wire')
data.wire=nil;data.wifi=nil
assert(link.choose(order,data,'wire',h)=='sim')
assert(not plan.profile({ssid='abc',key='123',enc='psk2',channel=6,band='2g'}))
local uci=require 'uci'
local state={profiles={abc={ssid='Test',key='example-only',enc='psk2',channel=6,band='2g'}}}
local function cursor()return uci.cursor(os.getenv('d')..'/config',os.getenv('d')..'/changes') end
for _,o in ipairs({{'wire','sim'},{'wifi','sim'},{'wire','wifi','sim'},{'wire'},{'wifi'},{'sim'}})do
 local c=cursor()
 local v,msg=plan.plan(c,state,{mode=#o==1 and 'manual' or 'auto',order=o,profile='abc',takePort=true},'0')
 assert(v,msg)
 if #o==1 and o[1]~='sim' then assert(c:get('network','wan','defaultroute')=='0')end
 if #o==3 then assert(c:get('network','wan','metric')=='50' and c:get('wireless','xmuplink','mode')=='sta')end
 assert(plan.plan(c,v,{mode='manual',order={'sim'},release=true},'0'))
 assert(c:get('wireless','radio_2g','channel')=='auto')
 assert(not c:get('network','xmwire') and not c:get('network','xmsta'))
end
assert(not plan.plan(cursor(),state,{mode='manual',order={'wire'}},'1'))
assert(not plan.plan(cursor(),state,{mode='auto',order={'sim','sim'}},'0'))
print('priorities, failure, recovery and 6 UCI plans OK')
LUA
request(){ printf '{"payload":%s}' "$(printf '%s' "$1"|lua -e 'print(require("luci.jsonc").stringify(io.read("*a")))')" | ./uplink uplink; }
request '{"action":"scan","band":"2g"}' | grep -q lab
profile=$(request '{"action":"save","wifi":{"band":"2g","ssid":"Lab","enc":"psk2","channel":6,"key":"dummy-test"}}')
key=$(echo "$profile"|jsonfilter -e '@.saved')
[ -n "$key" ]
if echo "$profile"|grep -q 'dummy-test'; then exit 2;fi
apply(){ request '{"action":"apply","mode":"auto","order":["wire","wifi","sim"],"profile":"'"$key"'","takePort":true,"confirm":true}'; }
apply | grep applying
sleep 1
test "$(cat x28-uplink-stage)" = ready
grep -q xmwire config/network
request '{"action":"undo","id":"'"$(cat x28-uplink-trial/id)"'"}' | grep applying
sleep 1
! grep -q xmwire config/network
test "$(cat x28-uplink-stage)" = restored
grep -q eth1 config/network
apply |grep applying
echo 1 > carrier
sleep 5
test "$(cat x28-uplink-stage)" = restored
test "$(jsonfilter -i x28-uplink.json -e '@.reserved')" = true
if grep -q eth1 config/network;then exit 1;fi
apply |grep applying
sleep 1
request '{"action":"keep","id":"'"$(cat x28-uplink-trial/id)"'"}' | grep -q kept
test ! -e x28-uplink-trial/id
echo "scan parser, saving, redaction, explicit rollback, timeout and confirmation OK"
""")
