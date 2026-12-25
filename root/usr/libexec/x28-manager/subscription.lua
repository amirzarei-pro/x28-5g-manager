-- Manual HTTPS subscriptions. Only titles and counts leave this module for the UI.
local nx=require 'nixio'
local fs=require 'nixio.fs'
local api=require 'luci.passwall2.api'
local config,kind,dir='passwall2','x28_feed','/etc/x28-manager-feeds/'
local limit=512*1024
local function fail(code)return {error=code}end
local function address(url)
 if type(url)~='string' or #url>4096 or url:find('[%s%c"\\#]') then return end
 local authority=url:match('^https://([^/?]+)')
 if not authority then return end
 local host,port=authority:match('^([%w%.%-]+):(%d+)$')
 if not host then host,port=authority,'443' end
 if #host>253 or not host:find('%.') or host:find('%.%.') or host:find('[^a-zA-Z0-9%.%-]') or
  not host:match('^[%w]') or not host:match('[%w]$') or #port>5 or tonumber(port)<1 or tonumber(port)>65535 then return end
 return host,tostring(tonumber(port))
end
local function public(ip)
 local a,b=ip:match('^(%d+)%.(%d+)%.%d+%.%d+$')
 a,b=tonumber(a),tonumber(b)
 return a and a>0 and a<224 and a~=10 and a~=127 and not (a==169 and b==254 or
  a==172 and b>=16 and b<=31 or a==192 and b==168 or a==100 and b>=64 and b<=127 or
  a==198 and (b==18 or b==19))
end
local function download(url)
 local host,port=address(url)
 if not host then return nil,'url' end
 local resolved=nx.getaddrinfo(host,'inet')
 if not resolved or #resolved==0 then return nil,'fetch' end
 for _,r in ipairs(resolved) do if not public(r.address) then return nil,'url' end end
 -- Do not pass a bearer URL to a shell, a process command line or a log.
 local input,toChild=nx.pipe()
 local fromChild,output=nx.pipe()
 local pid=assert(nx.fork())
 if pid==0 then
  toChild:close();fromChild:close()
  nx.dup(input,nx.stdin);nx.dup(output,nx.stdout);input:close();output:close()
  nx.exec('/usr/bin/curl','-q','--silent','--fail','--ipv4','--globoff','--proto','=https',
   '--noproxy','*','--connect-timeout','4','--max-time','10','--max-filesize',tostring(limit),
   '--resolve',host..':'..port..':'..resolved[1].address,'--user-agent','v2rayNG/1.9.0',
   '--write-out','\n%{http_code}','--config','-')
  os.exit(127)
 end
 input:close();output:close()
 toChild:writeall('url = "'..url..'"\n')
 toChild:close()
 local blocks,size={},0
 while size<=limit+4 do
  local bytes=fromChild:read(8192)
  if not bytes or #bytes==0 then break end
  size=size+#bytes;blocks[#blocks+1]=bytes
 end
 fromChild:close()
 local _,status,rc=nx.waitpid(pid)
 if size>limit+4 or rc==63 then return nil,'feedlimit' end
 local data=table.concat(blocks)
 if rc==60 then return nil,'cert' end
 if status~='exited' or rc~=0 then return nil,'fetch' end
 if data:sub(-4)~='\n200' then return nil,'http' end
 return data:sub(1,-5)
end
local function decode(body)
 if #body>limit then return nil,'feedlimit' end
 body=body:gsub('^\239\187\191','')
 if not body:find('://',1,true) then
  body=body:gsub('%s','')
  if not body:match('^[%w%+/%-_]+=*%s*$') or body:match('===%s*$') then return nil,'format' end
  body=api.base64Decode(body)
 end
 if body:find('%z') or not body:find('://',1,true) then return nil,'format' end
 local parse=dofile('/usr/libexec/x28-manager/import.lua')
 local list,count=parse(body,true)
 if count=='limit' then return nil,'feedlimit' end
 if list and body:find('tuic://',1,true) then
  local profiles=dofile('/usr/libexec/x28-manager/profiles.lua')
  for line in body:gmatch('[^\r\n]+')do
   local url=line:match('^%s*(tuic://%S+)%s*$')
   if url and #url<=8192 then
    if #list>=256 then return nil,'feedlimit' end
    local item=profiles.node(nil,url,nil,'0')
    if item then
     item.remarks=url:match('#([^#]+)$') or 'TUIC '..(#list+1)
     list[#list+1]=item
    end
   end
  end
 end
 if not list or #list==0 then return nil,'format' end
 return list,count
end
local function id(c,prefix)
 local f=assert(io.open('/dev/urandom','rb'))
 local token=prefix..nx.bin.hexlify(assert(f:read(8)))
 f:close()
 assert(not c:get(config,token))
 return token
end
local function secret(k)
 local f=io.open(dir..k,'r')
 if not f then return end
 local value=f:read(4097);f:close();return value
end
local function label(s)
 return type(s)=='string' and #s<=96 and not s:find('[%c<>"$'.."'"..'`\\]') and not s:find('://',1,true) and s:match('^%s*(.-)%s*$') or ''
end
local function fingerprint(v)
 local keys,all={},{}
 for k in pairs(v) do
  if not (k=='port' and v.xm_kind=='tuic') and k:sub(1,1)~='.' and k~='remarks' and k~='x28_feed' then keys[#keys+1]=k end
 end
 table.sort(keys)
 for _,k in ipairs(keys)do
  local value=v[k]
  if type(value)=='table' then value=table.concat(value,'\0') end
  all[#all+1]=k..'='..#value..':'..value
 end
 return table.concat(all,'\n')
end
local function sync(c,p,get,save,pending)
 local creating=p.action=='subscribe'
 local removing=p.action=='unsubscribe'
 local k=creating and id(c,'Xmf') or p.id
 if type(k)~='string' or #k~=19 or not k:match('^Xmf%x+$') or (not creating and c:get(config,k)~=kind) then return fail('unknownfeed') end
 local url=creating and p.link or secret(k)
 local title=creating and label(p.name) or c:get(config,k,'title')
 if creating then
  local host=address(url)
  if not host then return fail('url') end
  if title=='' then title=host end
  local duplicate=false
  c:foreach(config,kind,function(v)
   if v['.name']:match('^Xmf%x+$') and secret(v['.name'])==url then duplicate=true end
  end)
  if duplicate then return fail('duplicatefeed') end
 end
 local before=fs.readfile('/etc/config/passwall2')
 local nodes,total={},0
 if not removing then
  if not url then return fail('unknownfeed') end
  local body,why=get(url)
  if not body then return fail(why) end
  nodes,total=decode(body)
  if not nodes then return fail(total) end
 end
 -- Serialize with native subscription/rule updates, then check for concurrent LuCI edits.
 local lock=nx.open(api.LOCK_PREFIX..'_sub_rule.lock','a','600')
 if not lock or not lock:lock('tlock') then return fail('busy') end
 if pending() or not before or fs.readfile('/etc/config/passwall2')~=before then return fail('pending') end
 local old,used,byValue,seen,staged={},{},{},{},{}
 local function scan(v)
  if type(v)=='table' then for _,t in pairs(v)do scan(t)end
  elseif type(v)=='string' then for token in v:gmatch('Xmn%x+')do used[token]=true end end
 end
 local size=0
 c:foreach(config,nil,function(v)
  local key=v['.name']
  if v['.type']=='nodes' and v.x28_feed==k and key:match('^Xmn%x+$') then
   old[key]=true;byValue[fingerprint(v)]=key
  else
   scan(v)
   if v['.type']=='nodes' and v.x28_feed then size=size+1 end
  end
 end)
 for i,v in ipairs(nodes)do
  local canon=fingerprint(v)
  if not seen[canon] then
   seen[canon]=true
   local key=byValue[canon]
   if key then old[key]=nil
   else
    local alias=label(v.remarks)
    if alias=='' or alias==v.address..':'..v.port then alias=v.protocol:upper()..' '..i end
    v.remarks=title..' · '..alias
    v.x28_feed=k
    staged[#staged+1]=v
   end
   size=size+1
  end
 end
 if size>512 and not removing then return fail('feedlimit') end
 local retained,removed=0,0
 for key in pairs(old)do
  if used[key] then
   -- Keep the existing endpoint and ID for all pinned routes.
   assert(c:delete(config,key,'x28_feed'))
   retained=retained+1
  else
   assert(c:delete(config,key));removed=removed+1
  end
 end
 local nextport
 for _,v in ipairs(staged)do
  if v.xm_kind=='tuic' then
   nextport=nextport or dofile('/usr/libexec/x28-manager/profiles.lua').ports(c)
   v.port=nextport()
  end
  local key=id(c,'Xmn')
  assert(c:set(config,key,'nodes'))
  for name,value in pairs(v)do assert(c:set(config,key,name,value))end
 end
 if creating then
  if not fs.access(dir) then assert(fs.mkdir(dir,'700')) end
  assert(not fs.access(dir..k))
  local f=assert(nx.open(dir..k,'w','600'))
  assert(f:writeall(url));f:close()
  assert(c:set(config,k,kind));assert(c:set(config,k,'title',title))
 elseif removing then assert(c:delete(config,k)) end
 if creating or removing or #staged+removed+retained>0 then save(c) end
 if removing then os.remove(dir..k) end
 lock:close()
 return {imported=#staged,removed=removed,retained=retained,ignored=total-#nodes}
end
return {sync=sync,download=download,decode=decode,address=address}
