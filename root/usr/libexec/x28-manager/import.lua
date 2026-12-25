-- Adapter for the native X28 PassWall2 26.11.23 URI importer.
-- Feed links in memory. Capture parsed nodes before any UCI updates,
-- logging or cleanup of the LuCI importer's shared /tmp/links.conf.

local function validate(node)
 local proto=node.protocol
 if node.type~='Xray' then return end
 local port=tonumber(node.port)
 if not port or port%1~=0 or port<1 or port>65535 or not node.address or
    node.address:find('[^%w.:%-]') or node.address=='::1' or node.address:match('^127%.') then return end
 if proto=='vless' or proto=='vmess' then
  if not node.uuid or #node.uuid>64 or node.uuid:find('[^%w_%-%.]') then return end
 elseif proto=='hysteria2' then
  if not node.hysteria2_auth_password or node.hysteria2_auth_password=='' then return end
  node.tls='1';node.tls_allowInsecure='0'
 elseif proto=='wireguard' then
  if not node.wireguard_secret_key or not node.wireguard_public_key or #node.wireguard_local_address==0 then return end
 elseif not node.password or node.password=='' then return end
 -- Do not inherit the subscription parser's permissive TLS default.
 if node.tls=='1' then node.tls_allowInsecure='0' end

 for k,v in pairs(node) do
  if not k:match('^[%w_]+$') then return end
  for _,item in ipairs(type(v)=='table' and v or {v}) do
   if type(item)~='string' or item:find('%c') then return end
  end
 end
 return node
end

-- One parser pass for the whole list. Block all native writes, including logs.
local function batch(link)
 local api=require 'luci.passwall2.api'
 local stop,nodes={},{}
 local function abort() error('invalid',0) end
 local function noop() end
 local cursor={revert=noop,section=function(_,config,kind,id,values)
  assert(config=='passwall2' and kind=='nodes')
  nodes[#nodes+1]=values
 end}
 local proxy=setmetatable({uci=cursor,uci_set_c=abort,uci_del_c=abort,uci_save_c=function()error(stop,0)end,gen_random_char=function()return "preview" end,
  uci_get_c=noop,uci_foreach_c=noop,get_valid_nodes=function()return {}end,log=noop},{__index=api})
 local env=setmetatable({
  arg={'add','default'},require=function(name)
   if name=='luci.passwall2.api' then return proxy end
   return require(name)
  end,
  loadfile=function(path)
   assert(path=='/usr/share/passwall2/clash_subconverter.lua')
   return noop
  end,
  parseClashNode=function(raw)return raw end,
  os=setmetatable({exit=abort},{__index=os}),
  luci={sys={call=abort}},
  io={open=function(path,mode)
   assert(path=='/tmp/links.conf' and mode=='r')
   return {read=function()return link end,close=noop}
  end}
 },{__index=_G})
 local chunk=assert(loadfile('/usr/share/passwall2/subscribe.lua'))
 local ok,why=pcall(setfenv(chunk,env))
 if ok or why~=stop then return {} end
 local out={}
 for _,node in ipairs(nodes) do
  local ok,item=pcall(validate,node)
  if ok and item then out[#out+1]=item end
 end
 return out
end
local protocols={vless='vless',vmess='vmess',trojan='trojan',ss='shadowsocks',hy2='hysteria2',hysteria2='hysteria2',wireguard='wireguard'}
return function(link,multi)
 if type(link)~='string' or link:find('ssd://',1,true) then return end
 if multi then
  local lines,total={},0
  for line in link:gmatch('[^\r\n]+') do
   line=line:match('^%s*(.-)%s*$')
   if line~='' and not line:match('^#') then
    total=total+1
    if protocols[line:match('^([%l%d]+)://.+')] and #line<=8192 and not line:find('%c') then
     if #lines>=256 then return nil,'limit' end
     lines[#lines+1]=line
    end
   end
  end
  if #lines==0 then return {} ,total end
  return batch(table.concat(lines,'\n')),total
 end
 if #link>8192 or link:find('%c') then return end
 local proto=protocols[link:match('^([%l%d]+)://.+')]
 if not proto then return end
 local node=batch(link)[1]
 if node and node.protocol==proto then node.remarks=nil;return node end
end
