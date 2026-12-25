local sub=assert(loadstring(source))()
assert(not sub.address('http://host.example/test') and not sub.address('file:///tmp/private'))
assert(not sub.address('https://name@host.example/sub') and not sub.address('https://host.example/"\nconfig'))
assert(not sub.address('https://localhost:443/no'))
assert(sub.address('https://host.example:8443/sub?q=test')=='host.example')
assert(sub.download('https://127.0.0.1/test')==nil)
local u='vless://12345678-1234-4234-8234-1234567890ab@vpn.example.org:443?security=tls&type=ws&path=%2Fvpn#Test'
local w='trojan://sample@vpn.example.org:443?security=tls#Second'
local s='ss://YWVzLTI1Ni1nY206ZXhhbXBsZQ==@vpn.example.org:443#Third'
local text=u..'\r\n'..w..'\n'..s..'\ninvalid://ignored'
local b64=nx.bin.b64encode(text)
local a,count=sub.decode(text)
assert(#a==3 and count==4)
assert(#sub.decode(b64)==3)
assert(#sub.decode(b64:gsub('+','-'):gsub('/','_'):gsub('=+$',''))==3)
assert(not sub.decode('<html>not a feed</html>'))
assert(not sub.decode(string.rep(u..'\n',257)))
local lines={}
for i=1,128 do lines[i]=u:gsub('vpn.example.org', 'node'..i..'.example.org') end
local large=nx.bin.b64encode(table.concat(lines,'\n'))
local start=os.clock()
assert(#sub.decode(large)==128)
print('Batch of 128 parsed, Lua process CPU seconds',os.clock()-start)
print('plain, Base64, URL-safe, unsupported, limit, URI validation OK')
local function sync(action,key,body)
 local c=uci.cursor(tmp,tmp..'/changes')
 local summary=sub.sync(c,{action=action,id=key,link='https://feed.example.org/secret-token',name='Demo'},function(url)
  assert(url=='https://feed.example.org/secret-token');return body,'fetch'
 end,save,function()return false end)
 return summary,uci.cursor(tmp,tmp..'/changes')
end
local res,db=sync('subscribe',nil,b64)
assert(res.imported==3 and res.ignored==1,res.error)
local feed=db:get('passwall2','@x28_feed[0]') and db:get_all('passwall2','@x28_feed[0]')['.name']
assert(feed)
local q=status(db)
assert(#q.feeds==1 and q.feeds[1].count==3 and #q.nodes==3 and not q.enabled)
assert(not json.stringify(q):find('secret%-token') and not json.stringify(q):find('12345678') and not json.stringify(q):find('sample'))
assert(sync('subscribe',nil,text).error=='duplicatefeed')
assert(sync('sync',feed,'invalid').error=='format')
assert(sync('sync',feed,nil).error=='fetch')
local same,current=sync('sync',feed,text)
assert(same.imported==0 and same.removed==0 and same.retained==0,same.error)
local pinned=q.nodes[1].id
assert(current:set('passwall2','@global[0]','node',pinned))
assert(current:commit('passwall2'))
local d,db2=sync('sync',feed,w..'\n'..s..'\n'..s)
assert(d.imported==0 and d.retained==1 and d.removed==0)
assert(status(db2).selected==pinned)
local e,db3=sync('unsubscribe',feed)
assert(e.removed==2 and #status(db3).nodes==1 and status(db3).selected==pinned)
assert(not fs.access(tmp..'/secret/'..feed))
assert(db3:delete('passwall2',pinned))
assert(db3:delete('passwall2','@global[0]','node'))
assert(db3:commit('passwall2'))
local again,db4=sync('subscribe',nil,text)
assert(again.imported==3)
local q4=status(db4)
assert(db4:set('passwall2','testAuto','nodes'))
assert(db4:set('passwall2','testAuto','fallback_node',q4.nodes[1].id))
assert(db4:set('passwall2','testAuto','balancing_node',{q4.nodes[2].id}))
assert(db4:set('passwall2','testPolicy','nodes'))
assert(db4:set('passwall2','testPolicy','XmSrc1',q4.nodes[3].id))
assert(db4:commit('passwall2'))
local keep,db5=sync('unsubscribe',q4.feeds[1].id)
assert(keep.retained==3 and keep.removed==0)
for _,v in ipairs(q4.nodes) do assert(db5:delete('passwall2',v.id)) end
assert(db5:delete('passwall2','testAuto'));assert(db5:delete('passwall2','testPolicy'));assert(db5:commit('passwall2'))
print('standby, primary and device references preserved')
print('create, secure storage, duplicate, unchanged, failed sync, retained active, remove OK')

local tu='tuic://12345678-1234-4234-8234-1234567890ab:password@vpn.example.org:443?sni=vpn.example.org'
local mixed=tu..'\n'..tu:gsub('443','444')..'\nhy2://test@192.0.2.1:443?sni=vpn.example.org'
local res,db=sync('subscribe',nil,mixed)
assert(res.imported==3 and res.ignored==0,res.error)
local feed=status(db).feeds[1].id
assert(sync('sync',feed,mixed).imported==0)
assert(sync('unsubscribe',feed,'').removed==3)
print('mixed TUIC / Hysteria2 subscription and stable refresh passed')
