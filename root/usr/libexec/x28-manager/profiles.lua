-- Convert only known profile fields. Never run directives from a supplied file.
local json=require 'luci.jsonc'
local bin=require('nixio').bin
local ip=require 'luci.ip'
local fs=require 'nixio.fs'
local M={}
local function trim(s)return s:match('^%s*(.-)%s*$') end
local function integer(v,min,max)
 local n=tonumber(v)
 assert(n and n>=min and n<=max and n%1==0)
 return n
end
local function clean(s,max)
 assert(type(s)=='string' and #s>0 and #s<=max and not s:find('%c'))
 return s
end
local function host(s)
 assert(clean(s,253):match('^[%w][%w%.%-]*$') and not s:match('^127%.') and s~='localhost' and not s:find('%.%.'))
 return s
end
local function endpoint(s)
 local h,p=s:match('^([^:]+):(%d+)$')
 return host(h),integer(p,1,65535)
end
local function key(s)
 assert(#s==44 and s:match('^[%w+/]+=') and #bin.b64decode(s)==32)
 return s
end
local function words(t)
 local r={}
 for k in t:gmatch('%S+')do r[k]=true end
 return r
end
local normal=words('privatekey address dns mtu listenport')
local obscured=words('jc jmin jmax s1 s2 s3 s4 h1 h2 h3 h4 i1 i2 i3 i4 i5')
-- AWG 3.x options use kebab-case in Mihomo. Keep intervals as strings.
local v3={}
for name in ('header-protection-key content-padding-addition rekey-after-time rekey-timeout reject-after-time keepalive-timeout max-handshake-attempts random-trailers disable-cookies'):gmatch('%S+') do
 v3[name:gsub('%-','')]=name
end
local bool={on=true,off=false,yes=true,no=false,['true']=true,['false']=false,['1']=true,['0']=false}
local function awg3(w,name,value)
 if w[name]~=nil then return nil,'awgOption' end
 if name=='header-protection-key' then
  local ok,k=pcall(key,value)
  if not ok then return nil,'awgKey' end
  w[name]=k
 elseif name=='random-trailers' or name=='disable-cookies' then
  local flag=bool[value:lower()]
  if flag==nil then return nil,'awgOption' end
  w[name]=flag
 else
  local lo,hi=value:match('^(%d+)%s*%-%s*(%d+)$')
  if not lo then lo=value:match('^%d+$') end
  if not lo or #lo>10 or #(hi or lo)>10 or tonumber(lo)>tonumber(hi or lo) or tonumber(hi or lo)>4294967295 then
   return nil,'awgOption'
  end
  w[name]=hi and lo..'-'..hi or lo
 end
 w.version=3
 return true
end
local peer=words('endpoint publickey presharedkey allowedips persistentkeepalive')
local function wire(p)
 local f,w,section,parts={}, {},nil,{}
 local target=f
 for line in p.data:gmatch('[^\r\n]+')do
  line=trim(line:gsub('#.*',''))
  if line=='[Interface]' then assert(not section);section=normal
  elseif line=='[Peer]' then
   if not section then return nil,'peer' end
   section=peer
   target={}
   parts[#parts+1]=target
  elseif line~='' then
   local k,val=line:match('^(%w+)%s*=%s*(.+)$')
   k=k:lower()
   if section==normal and v3[k] then
    local ok,why=awg3(w,v3[k],val)
    if not ok then return nil,why end
   elseif section==normal and obscured[k] then
    assert(not w[k])
    if k:match('^h') then
     local a,b=val:match('^(%d+)%-(%d+)$')
     integer(b or val,integer(a or val,0,4294967295),4294967295);w[k]=val
    elseif k:match('^i') then
     local bytes=0
     assert(val:gsub('<([^<>]+)>',function(token)
      local hex=token:match('^b 0x(%x+)$')
      if hex then assert(#hex%2==0);bytes=bytes+#hex/2
      elseif token=='t' or token=='c' then bytes=bytes+8
      else bytes=bytes+integer(token:match('^[rd] (%d+)$'),1,1400) end
      return ''
     end):match('^%s*$') and bytes<=1400)
     w[k]=clean(val,512)
    else w[k]=integer(val,0,k=='jc' and 64 or 1500) end
   else
    if not section or not section[k] or target[k] and k~='allowedips' then return nil,'directive' end
    target[k]=target[k] and target[k]..','..val or val
   end
  end
 end
 if #parts==0 then return nil,'peer' end
 if #parts>1 and (next(w) or p.kind=='awg') then return nil,'awgPeers' end
 local peers,seen,keys,full={}, {},{},false
 for _,part in ipairs(parts) do
  if not (part.publickey and part.endpoint and part.allowedips) then return nil,'peer' end
  local h,port=endpoint(part.endpoint)
  local pub=key(part.publickey)
  if keys[pub] then return nil,'peerConflict' end
  keys[pub]=true
  local allowed={}
  for cidr in part.allowedips:gmatch('[^,%s]+')do
   local addr,prefix=cidr:match('^([%x.:]+)/(%d+)$')
   local obj=addr and ip.new(addr)
   local width=obj and (obj:is4() and 32 or obj:is6() and 128)
   if not width or tonumber(prefix)>width then return nil,'peerCIDR' end
   local net=ip.new(cidr)
   if not net or tostring(net:network())~=tostring(obj) then return nil,'peerCIDR' end
   local name=tostring(obj)..'/'..tonumber(prefix)
   if seen[name] then return nil,'peerConflict' end
   seen[name]=true
   if name=='0.0.0.0/0' then full=true end
   allowed[#allowed+1]=name
  end
  if #allowed==0 then return nil,'peer' end
  peers[#peers+1]={endpoint=h..':'..port,publicKey=pub,allowedIPs=allowed,
   preSharedKey=part.presharedkey and key(part.presharedkey),
   keepAlive=integer(part.persistentkeepalive or 0,0,65535)}
 end
 if not full then return nil,'peerRoute' end
 local a,ipv4,ipv6={}
 for addr in f.address:gmatch('[^,%s]+') do
  local obj=assert(ip.new(addr))
  if obj:is4() then assert(not ipv4);ipv4=addr:match('^[^/]+')
  elseif obj:is6() then assert(not ipv6);ipv6=addr:match('^[^/]+') else error('ip') end
  a[#a+1]=addr
 end
 assert(ipv4)
 local mtu=integer(f.mtu or 1420,576,9000)
 local secret=key(f.privatekey)
 if #peers>1 then
  return {kind='wg_multi',settings={secretKey=secret,address=a,peers=peers,mtu=mtu,noKernelTun=true}}
 end
 local server,port=endpoint(peers[1].endpoint)
 local keep,pub,psk=peers[1].keepAlive,peers[1].publicKey,peers[1].preSharedKey
 if next(w) then
  assert(w.h1 and w.h2 and w.h3 and w.h4 and (w.jmin or 0)<=(w.jmax or 1500))
  return {kind='awg',proxy={type='wireguard',server=server,port=port,ip=ipv4,ipv6=ipv6,
    ['private-key']=secret,['public-key']=pub,['pre-shared-key']=psk,mtu=mtu,
    ['persistent-keepalive']=keep,['amnezia-wg-option']=w,udp=true}}
 end
 if p.kind=='awg' then return nil,'awg' end
 return {type='Xray',protocol='wireguard',address=server,port=tostring(port),
  wireguard_secret_key=secret,wireguard_public_key=pub,wireguard_local_address=a,
  wireguard_preSharedKey=psk,wireguard_keepAlive=tostring(keep),wireguard_mtu=tostring(mtu)}
end
local function decode(s)
 return (s:gsub('%%(%x%x)',function(h)return string.char(tonumber(h,16))end))
end
local function tuic(data)
 local link=data:match('^[^#]+')
 local uuid,pass,addr,query=link:match('^tuic://([%x%-]+):([^@]+)@([^/?]+)/?%??(.*)$')
 assert(uuid and #uuid==36 and uuid:match('^%x+%-%x+%-%x+%-%x+%-%x+$'))
 local h,port=endpoint(addr)
 local q={}
 for k,v in query:gmatch('([%w_%-]+)=([^&]+)')do q[k:lower():gsub('%-','_')]=decode(v) end
 local ctrl,relay=q.congestion_control or q.congestion_controller or 'cubic',q.udp_relay_mode or 'native'
 assert((ctrl=='cubic' or ctrl=='bbr' or ctrl=='new_reno') and (relay=='native' or relay=='quic'))
 assert(not q.alpn or q.alpn=='h3')
 return {kind='tuic',proxy={type='tuic',server=h,port=port,uuid=uuid,password=clean(decode(pass),512),
  sni=host(q.sni or h),alpn={'h3'},udp=true,['congestion-controller']=ctrl,['udp-relay-mode']=relay}}
end
local function credentials(p)
 return {user=clean(p.user,192),pass=clean(p.pass,512)}
end
local ignored=words('client tls-client pull nobind persist-key persist-tun resolv-retry verb mute auth-nocache explicit-exit-notify remote-random redirect-gateway route-delay block-outside-dns register-dns')
local allowed=words('auth cipher data-ciphers data-ciphers-fallback ncp-ciphers keepalive ping ping-restart reneg-sec tun-mtu mssfix key-direction tls-version-min tls-cipher tls-ciphersuites verify-x509-name auth-retry sndbuf rcvbuf connect-retry connect-timeout')
local blocks=words('ca cert key tls-auth tls-crypt tls-crypt-v2')
local function ovpn(p)
 local out,seen,block,auth,remote={},{}
 local function put(s)out[#out+1]=s end
 for line in p.data:gmatch('[^\r\n]+')do
  line=trim(line)
  local tag=line:match('^<([%w%-]+)>$')
  if block then
   if line=='</'..block..'>' then block=nil else
    assert(line:match('^[%w%+%/= %-%._:#]+$') or line=='')
   end
   put(line)
  elseif tag and blocks[tag] then
   assert(not seen[tag]);block=tag;seen[tag]=true;put(line)
  elseif line~='' and not line:find('^[;#]') then
   line=trim(line:gsub('%s+[;#].*',''))
   local k,v=line:match('^([%w%-]+)%s*(.*)$')
   if k=='auth-user-pass' and v=='' then auth=true
   elseif k=='remote' then
    local h,port,proto=v:match('^(%S+)%s*(%d*)%s*([%w%-]*)$')
    host(h);if port~='' then integer(port,1,65535) end
    assert(proto=='' or proto=='udp' or proto=='tcp' or proto=='tcp-client' or proto=='udp4' or proto=='tcp4')
    remote=true;put(line)
   elseif k=='dev' and v:match('^tun%d*$') or k=='dev-type' and v=='tun' or k=='remote-cert-tls' and v=='server' then
   elseif k=='proto' and (v=='udp' or v=='tcp' or v=='tcp-client' or v=='udp4' or v=='tcp4') then put(line)
   elseif k=='port' then put('port '..integer(v,1,65535))
   elseif k=='setenv' and v=='opt block-outside-dns' or k=='comp-lzo' and v=='no' then
   elseif ignored[k] then
   elseif allowed[k] and v:match('^[%w_.: %-]+$') then put(line)
   else return nil,'directive' end
  end
 end
 if not (remote and seen.ca and not block and (auth or seen.cert and seen.key)) or p.data:find('ENCRYPTED') then return nil,'inline' end
 if auth and (not p.user or p.user=='' or not p.pass or p.pass=='') then return nil,'account' end
 return {kind='openvpn',config=table.concat(out,'\n'),auth=auth and credentials(p)}
end
local function parse(s)
 if s:match('^tuic://') then return tuic(s) end
 local p=json.parse(s)
 assert(type(p)=='table' and type(p.data)=='string' and #p.data<=32768 and not p.data:find('%z'))
 if p.kind=='wireguard' or p.kind=='awg' then return wire(p) end
 if p.kind=='openvpn' then return ovpn(p) end
 if p.kind=='openconnect' then
  local addr=trim(p.data):gsub('^https://',''):gsub('/$','')
  local h,port=endpoint(addr:find(':') and addr or addr..':443')
  return {kind='openconnect',server=h..':'..port,auth=credentials(p),group=p.group and p.group~='' and clean(p.group,128) or nil}
 end
end
M.engines={wg_multi='/usr/bin/xray',awg='/usr/libexec/x28-mihomo',tuic='/usr/libexec/x28-mihomo',openvpn='/usr/sbin/openvpn',openconnect='/usr/sbin/openconnect'}
function M.ready(v)
 if v.protocol=='_iface' then
  return v.iface=='xm'..v['.name'] and fs.access('/tmp/x28-tunnels/'..v.iface..'.up') and fs.access('/sys/class/net/'..v.iface) or false
 end
 local port=tonumber(v.port)
 if not port then return false end
 local fd=io.open('/proc/net/tcp')
 if not fd then return false end
 local target=string.format('0100007F:%04X',port)
 for line in fd:lines() do
  if line:find(target..' %x+:%x+ 0A ') then fd:close();return true end
 end
 fd:close()
 return false
end
function M.available()
 local r={}
 for k,path in pairs(M.engines)do r[k]=fs.access(path,'x') and true or false end
 return r
end
function M.ports(c)
 local ports,nextport={},29100
 c:foreach('passwall2','nodes',function(n)if n.xm_kind and n.port then ports[n.port]=true end end)
 return function()
  while ports[tostring(nextport)] do nextport=nextport+1 end
  assert(nextport<30000)
  nextport=nextport+1
  return tostring(nextport-1)
 end
end
function M.node(c,s,id,port)
 local ok,p,why=pcall(parse,s)
 if not ok or not p then return nil,why or 'profile' end
 if p.protocol then return p end
 local v={type='Xray',xm_kind=p.kind,xm_data=bin.b64encode(json.stringify(p))}
 if p.proxy or p.kind=='wg_multi' then
  v.protocol='socks';v.address='127.0.0.1';v.port=port or M.ports(c)();v.transport='raw'
 else
  v.protocol='_iface';v.iface='xm'..id
 end
 return v
end
function M.active(c,policy)
 local out,seen={},{}
 if c:get('passwall2','@global[0]','enabled')~='1' then return out end
 local id,p=policy.read(c,c:get('passwall2','@global[0]','node'))
 local function add(k)
  if not k or k=='' or k:sub(1,1)=='_' or seen[k] then return end
  seen[k]=true
  local kind=c:get('passwall2',k,'xm_kind')
  if M.engines[kind] then
   assert(k:match('^%w+$') and #k<=20)
   out[#out+1]=c:get_all('passwall2',k)
  end
 end
 add(id)
 for _,net in ipairs(p.networks or {})do add(net.route) end
 for _,d in ipairs(p.devices or {}) do add(d.route) end
 return out
end
function M.decode(v)
 local p=json.parse(bin.b64decode(v.xm_data))
 assert(p.kind==v.xm_kind)
 return p
end
-- The stock PassWall2 generator creates one peer per WireGuard outbound.
-- Keep all peers on the same interface and preserve each peer's prefixes and timers.
function M.wireguard(nodes)
 local cfg={log={loglevel='none'},inbounds={},outbounds={},routing={rules={}}}
 for _,v in ipairs(nodes)do
  if v.xm_kind=='wg_multi' then
   local tag='wg-'..v['.name']
   local input='in-'..tag
   table.insert(cfg.inbounds,{tag=input,listen='127.0.0.1',port=integer(v.port,29100,29999),
    protocol='socks',settings={auth='noauth',udp=true,ip='127.0.0.1'}})
   table.insert(cfg.outbounds,{tag=tag,protocol='wireguard',settings=M.decode(v).settings,
    streamSettings={sockopt={mark=255}}})
   table.insert(cfg.routing.rules,{type='field',inboundTag={input},outboundTag=tag})
  end
 end
 return cfg
end
function M.meta(nodes)
 local cfg={mode='rule',['log-level']='silent',['routing-mark']=255,ipv6=false,
  ['allow-lan']=false,proxies={},listeners={},rules={'MATCH,REJECT'}}
 for _,v in ipairs(nodes) do
  if v.xm_kind=='tuic' or v.xm_kind=='awg' then
   local proxy=M.decode(v).proxy
   local name='xm'..v['.name']
   proxy.name=name
   table.insert(cfg.proxies,proxy)
   table.insert(cfg.listeners,{type='socks',name='in-'..name,proxy=name,listen='127.0.0.1',port=integer(v.port,29100,29999),udp=true})
  end
 end
 return cfg
end
return M
