do
 local n=nx
 local dir=tmp..'/'
 local nodes=testnodes
 local hook='/bin/false'
 local seen={}
 local function record(exe,...)
  local args=table.concat({...},' ')
  assert(not args:find('syntheticPassword'))
  if exe:match('openvpn$') then
   local conf=io.read('*a')
   assert(#conf>14000 and conf:find('auth%-user%-pass') and args:find('%-%-route%-noexec'))
   assert(fs.readfile(dir..nodes[5].iface..'.auth')=='test\nsyntheticPassword\n')
  elseif exe:match('openconnect$') then
   assert(io.read('*a')=='syntheticPassword\n' and args:find('%-%-passwd%-on%-stdin'))
  elseif exe:match('xray$') then
   assert(args=='run -format json -c stdin:')
   local conf=n.stdin:read(8192)
   assert(#json.parse(conf).outbounds[1].settings.peers==2)
   local f=assert(io.open(tmp..'/test-helper.json','w'));f:write(conf);f:close()
  else assert(args:find('routes.json')) end
  seen[exe]=true
 end
 local function launch()
  --BODY
 end
 for _,id in ipairs({'_meta','_wg',nodes[5]['.name'],nodes[6]['.name']}) do arg[1]=id;launch()end
 for _,exe in pairs(profiles.engines)do assert(seen[exe])end
 print('isolated launch plan, long inline file, private credentials and stdin OK')
end
