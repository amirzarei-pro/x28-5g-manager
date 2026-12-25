local function rules(d)
 arg[1]='vpn'
 input=json.stringify({action='on',id=t.added,policy=json.stringify(d)})
 return main()
end
local settings={direct='local.example.org\n203.0.113.0/24\n2001:db8::/32',proxy='api.example.ir\n192.0.2.25',ir=true,geo=true}
local validate=policy.parse
for _,v in ipairs({'https://domain.ir','a..ir','wrong','evil.ir;cmd','1.2.3.4/24','0.0.0.0/0','999.999.999.999','::/0','192.168.1.1/33','x.ir\n#','aa:bb:cc:dd:ee:ff'}) do
 local r=rules({proxy=v,direct='',ir=true,geo=false})
 assert(r.error=='destination',v..' '..tostring(r.error))
end
assert(rules({direct='example.ir',proxy='EXAMPLE.ir',ir=false,geo=false}).error=='duplicate')
assert(rules({direct='2001:db8::1',proxy='2001:db8::1/128',ir=false,geo=false}).error=='duplicate')
assert(restarts==2)
local r=rules(settings)
assert(r.applying,r.error)
local state=check()
assert(state.selected==t.added and #state.nodes==1)
for k,v in pairs(settings) do assert(state.policy[k]==v,k) end
local function cursor()return uci.cursor(tmp,tmp..'/changes')end
local function generate()
 local db=cursor()
 local api=require('luci.passwall2.api')
 api.CACHE_PATH=tmp
 api.cacheFileCompareToLogic=function()return true end
 api.uci_get_c=function(s,k) if k then return db:get('passwall2',s,k) end return db:get_all('passwall2',s) end
 api.uci_foreach_c=function(s,fn) return db:foreach('passwall2',s,fn) end
 arg={}
 local x=require('luci.passwall2.util_xray')
 local text=x.gen_config({flag='xmtest',node='XmPolicy',no_run=true,redir_port=1041,tcp_proxy_way='tproxy',dns_listen_port=15353,remote_dns_tcp_server='1.1.1.1',remote_dns_tcp_port=53,direct_dns_udp_server='9.9.9.9',direct_dns_udp_port=53})
 local cfg=json.parse(text)
 local tags,seq={},{}
 for _,v in ipairs(cfg.routing.rules) do
  if v.ruleTag and v.ruleTag:find('^Xm') then
   table.insert(seq,v.ruleTag)
   tags[v.ruleTag]=v.outboundTag
   if v.ruleTag=='XmIran Domains' then assert(v.domains[1]=='domain:ir') end
   if v.ruleTag=='XmIran IP' then assert(v.ip[1]=='geoip:ir') end
  elseif v.ruleTag=='default' then tags.default=v.outboundTag end
 end
 assert(table.concat(seq,',')=='XmVia Domains,XmVia IP,XmDirect Domains,XmDirect IP,XmIran Domains,XmIran IP',table.concat(seq,','))
 assert(tags.default and tags.default~='direct' and tags['XmVia Domains']==tags.default and tags['XmVia IP']==tags.default)
 assert(tags['XmDirect Domains']=='direct' and tags['XmIran IP']=='direct')
 local f=assert(io.open(tmp..'/sample.json','w')); f:write(text);f:close()
 print('PassWall generated native Xray config, tags and rule order verified')
end
generate()
assert(check('off').applying and check().policy.ir)
assert(rules({proxy='',direct='',geo=false,ir=true}).applying)
assert(not cursor():get('passwall2','XmVia') and not cursor():get('passwall2','XmIran','ip_list'))
assert(rules({proxy='',direct='',geo=false,ir=false}).applying)
assert(not cursor():get('passwall2','XmPolicy') and cursor():get('passwall2','@global[0]','node')==t.added)
local db=cursor()
assert(db:set('passwall2','XmVia','shunt_rules'));assert(db:commit('passwall2'))
assert(rules(settings).error=='collision')
print('policy validation, persistence, clear and collision protection passed')
