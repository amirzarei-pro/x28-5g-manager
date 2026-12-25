do
 local db=cursor()
 local key1=nx.bin.b64encode(string.rep('A',32))
 local key2=nx.bin.b64encode(string.rep('B',32))
 local conf='[Interface]\nAddress=10.9.0.2/32\nPrivateKey='..key1..'\n[Peer]\nPublicKey='..key2..'\nAllowedIPs=0.0.0.0/0\nEndpoint=192.0.2.1:51820'
 local awg=conf:gsub('%[Peer%]','Jc=4\nJmin=40\nJmax=70\nS1=40\nS2=90\nH1=221\nH2=222\nH3=223\nH4=224\n[Peer]')
 local header=nx.bin.b64encode(string.rep('D',32))
 local extra='S3=13\nS4=14\nI1=<r 128>\nHeaderProtectionKey='..header..'\nContentPaddingAddition=0-32\nRekeyAfterTime=110-120\nRekeyTimeout=4-5\nRejectAfterTime=175-180\nKeepaliveTimeout=9-10\nMaxHandshakeAttempts=15-18\nRandomTrailers=on\nDisableCookies=on\n'
 local extended=awg:gsub('%[Peer%]',extra..'[Peer]')
 local ovpn='client\ndev tun\nproto udp\nremote vpn.example.org 1194\n<ca>\n'..string.rep('TEST\n',3000)..'</ca>\nauth-user-pass'
 local function entry(k,d)return json.stringify({kind=k,data=d,user='test',pass='syntheticPassword'})end
 assert(check('add','',entry('openvpn',ovpn..'\nup /tmp/unsafe')).error=='directive')
 assert(check('add','',entry('wireguard',conf:gsub('0.0.0.0/0','10.1.0.0/16'))).error=='peerRoute')
 assert(check('add','',entry('openconnect','bad;command')).error)
 local second='\n[Peer]\nPublicKey='..nx.bin.b64encode(string.rep('C',32))..'\nEndpoint=other.example.org:443\nAllowedIPs=10.7.0.1/32'
 local both=conf:gsub('10.9.0.2/32','10.9.0.2/32, fd00::2/128'):gsub('192.0.2.1:51820','vpn.example.org:51820'):gsub('0.0.0.0/0','0.0.0.0/0, ::/0')..'\nPersistentKeepalive=25'..second
 assert(check('add','',entry('wireguard',conf..second:gsub('10.7.0.1/32','0.0.0.0/0'))).error=='peerConflict')
 assert(check('add','',entry('wireguard',both:gsub('10.7.0.1/32','10.7.0.1/33'))).error=='peerCIDR')
 assert(check('add','',entry('wireguard',conf..'\n[Peer]')).error=='peer')
 assert(check('add','',entry('wireguard',awg..second)).error=='awgPeers')
 local function checkAWG(data)
  return profiles.node(nil,entry('wireguard',data),'test','29200')
 end
 local function rejects(data,code)
  local n,why=checkAWG(data);assert(not n and why==code)
 end
 rejects(extended:gsub('0%-32','32-0'),'awgOption')
 rejects(extended:gsub('=on','=invalid'),'awgOption')
 rejects(extended:gsub('HeaderProtectionKey=[^\n]+','HeaderProtectionKey=oops'),'awgKey')
 rejects(extended:gsub('RandomTrailers=on','RandomTrailers=off\nRandomTrailers=on'),'awgOption')
 rejects(extended:gsub('%[Peer%]','PostUp=invalid\n[Peer]'),'directive')
 local off=assert(checkAWG(extended:gsub('=on','=off')))
 local flags=profiles.decode(off).proxy['amnezia-wg-option']
 assert(flags['random-trailers']==false and flags['disable-cookies']==false)
 local test={
  {'wireguard',entry('wireguard',conf),'wireguard'},
  {'hysteria2','hy2://test@192.0.2.1:443?sni=vpn.example.org','hysteria'},
  {'tuic','tuic://12345678-1234-4234-8234-1234567890ab:sample@192.0.2.1:443?sni=vpn.example.org&alpn=h3','socks'},
  {'awg',entry('wireguard',awg),'socks'},
  {'openvpn',entry('openvpn',ovpn),'freedom'},
  {'openconnect',entry('openconnect','https://vpn.example.org:443'),'freedom'},
  {'wg_multi',entry('wireguard',both),'socks'},
  {'awg',entry('wireguard',extended),'socks'}
 }
 local api=require('luci.passwall2.api')
 api.TMP_IFACE_PATH=tmp..'/iface'
 local all={}
 for _,row in ipairs(test)do
  local r=check('add','',row[2])
  assert(not json.stringify(r):find(header,1,true))
  assert(r.added,row[1]..' '..tostring(r.error))
  assert(not json.stringify(r):find('syntheticPassword') and not json.stringify(r):find('192.0.2.1:'))
  db=cursor()
  local v=db:get_all('passwall2',r.added)
  assert((v.xm_kind or v.protocol)==row[1])
  all[#all+1]=v
  api.uci_get_c=function(s,k)if k then return db:get('passwall2',s,k)end return db:get_all('passwall2',s)end
  api.uci_foreach_c=function(s,fn)return db:foreach('passwall2',s,fn)end
  local x=require('luci.passwall2.util_xray')
  local text=x.gen_config({flag='xmtest',node=r.added,no_run=true,redir_port=1041,tcp_proxy_way='tproxy'})
  local cfg=json.parse(text)
  local first=cfg.outbounds[1]
  assert(first.protocol==row[3],row[1]..' got '..first.protocol)
  if row[3]=='freedom' then assert(first.streamSettings.sockopt.interface==v.iface)end
  local f=assert(io.open(tmp..'/test-'..row[1]..'.json','w')); f:write(text);f:close()
  print('generated',row[1],first.protocol)
 end
 local wg=profiles.wireguard(all)
 assert(#wg.inbounds==1 and wg.inbounds[1].listen=='127.0.0.1' and wg.inbounds[1].port==tonumber(all[7].port))
 assert(wg.routing.rules[1].outboundTag==wg.outbounds[1].tag)
 local peers=wg.outbounds[1].settings.peers
 assert(#peers==2 and peers[1].allowedIPs[1]=='0.0.0.0/0' and peers[1].allowedIPs[2]=='::/0')
 assert(peers[2].allowedIPs[1]=='10.7.0.1/32' and #peers[2].allowedIPs==1)
 assert(peers[1].keepAlive==25 and peers[2].keepAlive==0)
 assert(peers[1].publicKey~=peers[2].publicKey and peers[1].endpoint~=peers[2].endpoint)
 print('two peers, IPv4/IPv6, separate keepalives, routing, conflicts and isolation OK')
 _G.testnodes=all
 local cfg=profiles.meta(all)
 assert(#cfg.listeners==3 and cfg.listeners[1].port~=cfg.listeners[2].port)
 assert(cfg.proxies[2]['amnezia-wg-option'].version==nil)
 local ext=cfg.proxies[3]['amnezia-wg-option']
 assert(ext.version==3 and ext['header-protection-key']==header and ext.i1=='<r 128>')
 assert(ext['random-trailers']==true and ext['disable-cookies']==true)
 assert(ext['content-padding-addition']=='0-32' and ext['max-handshake-attempts']=='15-18')
 assert(ext['rekey-after-time']=='110-120' and ext['rekey-timeout']=='4-5')
 assert(ext['reject-after-time']=='175-180' and ext['keepalive-timeout']=='9-10')
 print('AWG legacy and 3.1: fields, ranges, flags, privacy and validation OK')
 local f=assert(io.open(tmp..'/mh.json','w'));f:write(json.stringify(cfg));f:close()
 local ac=profiles.active(db,{read=function()return all[3]['.name'],{networks={{route=all[4]['.name']}},devices={{route=all[3]['.name']},{route=all[5]['.name']}}}end})
 assert(#ac==3)
 print('external profile redaction, plan, validation OK')
end
