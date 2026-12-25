local b=check('add','','vless://12345678-1234-4234-8234-1234567890ab@other.example.org:443?security=tls&type=ws#other')
assert(b.added and b.added~=t.added)
local org=check()
assert(#org.policy.networks==3 and not org.policy.backup)
settings.devices={{mac='02:11:22:33:44:55',ip='192.168.2.111',route='_direct'},
 {mac='02:11:22:33:44:56',ip='192.168.2.112',route='_default'},
 {mac='02:11:22:33:44:57',ip='192.168.2.113',route=b.added}}
settings.networks={{id='default_radio_2g',route='_direct'},{id='default_radio_5g',route=b.added},{id='lan',route=''}}
assert(rules(settings).error=='reload')
settings.confirmNetworks=true
settings.networks[1].route='bogus'
assert(rules(settings).error=='networkNode')
settings.networks[1].route='_direct'
local res=rules(settings)
assert(res.applying,res.error)
local sc=check()
assert(sc.selected==t.added and #sc.clients==3 and #sc.policy.devices==3)
assert(not json.stringify(sc):find('dummy-password'))
assert(sc.policy.networks[1].route=='_direct' and sc.policy.networks[2].route==b.added and sc.policy.networks[3].route=='')
local db=cursor()
assert(db:get('wireless','default_radio_2g','network')=='xmnet74' and db:get('wireless','default_radio_2g','key')=='dummy-password')
assert(db:get('wireless','default_radio_5g','network')=='xmnet75')
assert(db:get('network','xmnet74','ipaddr')=='192.168.74.1' and db:get('network','xmnet75','ipaddr')=='192.168.75.1')
assert(#db:get('firewall','@zone[0]','network')==3)
assert(db:get('dhcp','xm_pin_021122334455','ip')=='192.168.2.111')
assert(db:get('dhcp','xm_pin_021122334455_74','ip')=='192.168.74.20')
assert(db:get('dhcp','xm_pin_021122334455_75','ip')=='192.168.75.20')
local api=require('luci.passwall2.api')
api.uci_get_c=function(s,k) if k then return db:get('passwall2',s,k) end return db:get_all('passwall2',s) end
api.uci_foreach_c=function(s,fn) return db:foreach('passwall2',s,fn) end
arg={}
local text=require('luci.passwall2.util_xray').gen_config({flag='xmtest2',node='XmPolicy',no_run=true,redir_port=1041,tcp_proxy_way='tproxy',dns_listen_port=15353,remote_dns_tcp_server='1.1.1.1',remote_dns_tcp_port=53,direct_dns_udp_server='9.9.9.9',direct_dns_udp_port=53})
local parsed=json.parse(text)
local tags={}
for i,v in ipairs(parsed.routing.rules) do
 if v.ruleTag then tags[v.ruleTag]=v;v.order=i end
end
assert(not parsed.observatory and not db:get('passwall2','XmAuto'))
assert(tags.XmSrc1.source[1]=='192.168.2.111' and #tags.XmSrc1.source==3 and tags.XmSrc1.outboundTag=='direct')
assert(tags.XmSrc2.outboundTag==tags.default.outboundTag)
assert(tags.XmSrc3.outboundTag~=tags.default.outboundTag and tags.XmSrc3.order<tags.XmSrc4.order)
assert(tags.XmSrc4.source[1]=='192.168.74.0/24' and tags.XmSrc4.outboundTag=='direct')
assert(tags.XmSrc5.source[1]=='192.168.75.0/24' and tags.XmSrc5.outboundTag~=tags.default.outboundTag and tags.XmSrc5.order<tags['XmIran IP'].order)
local f=assert(io.open(tmp..'/combo.json','w')); f:write(text);f:close()
print('SSIDs, separate subnets, device exceptions, no standby, domain precedence OK')
-- A new exception sorted ahead of an old one must not steal its reservation.
local first=table.remove(settings.devices,1)
assert(rules(settings).applying)
table.insert(settings.devices,1,first)
assert(rules(settings).applying)
assert(cursor():get('dhcp','xm_pin_021122334456_74','ip')=='192.168.74.21')
settings.devices[1].ip='192.168.2.118'
assert(rules(settings).error=='lease')
settings.devices={}
settings.networks[3].route='_default'
settings.confirmNetworks=false
assert(rules(settings).applying)
assert(check().policy.networks[3].route=='_default')
settings.networks[1].route='_default'
assert(rules(settings).error=='reload')
settings.confirmNetworks=true
assert(rules(settings).applying)
assert(cursor():get('wireless','default_radio_2g','network')=='lan')
assert(check().policy.networks[1].route=='_default')
for _,n in ipairs(settings.networks)do n.route='' end
assert(rules(settings).applying)
db=cursor()
assert(not db:get('dhcp','xm_pin_021122334455') and not db:get('dhcp','xm_pin_021122334455_74'))
assert(not db:get('network','xmnet74') and not db:get('network','xmnet75'))
assert(not db:get('passwall2','XmAuto') and not db:get('passwall2','XmSrc1'))
assert(db:get('wireless','default_radio_2g','ssid')=='Test' and db:get('wireless','default_radio_5g','network')=='lan')
assert(#db:get('firewall','@zone[0]','network')==1)
print('wired LAN, shared routes, reset and preservation OK')
