-- X28 5G Manager. PassWall owns the generated Xray config and firewall.
local json=require 'luci.jsonc'
local ip=require 'luci.ip'
local clients=dofile('/usr/libexec/x28-manager/clients.lua')
local wlan=dofile('/usr/libexec/x28-manager/wlan.lua')
local config,group,node='passwall2','X28Manager','XmPolicy'
local names={'XmVia','XmDirect','XmIran'}
local function owned(c,key)
 return c:get(config,key,'x28_managed')=='v1'
end
local function read(c,current)
 local settings={networks=wlan.list(c),direct='',proxy='',ir=false,geo=false}
 if current~=node or not owned(c,node) then return clients.read(c,current,settings) end
 for j,field in ipairs({'proxy','direct'}) do
  local domains=(c:get(config,names[j],'domain_list') or ''):gsub('domain:','')
  local ips=c:get(config,names[j],'ip_list') or ''
  settings[field]=domains..((domains~='' and ips~='') and '\n' or '')..ips
 end
 settings.ir=c:get(config,names[3],'domain_list')=='domain:ir'
 settings.geo=c:get(config,names[3],'ip_list')=='geoip:ir'
 return clients.read(c,c:get(config,node,'default_node'),settings)
end
local function entry(s)
 if #s>253 or s:find('[^a-z0-9.:%-/]') then return end
 if s:find('[:/]') or not s:find('[a-z]') then
  local a=ip.new(s)
  if not a or not (a:is4() or a:is6()) or a:prefix()==0 then return end
  local base=tostring(a:network())
  local width=a:is4() and 32 or 128
  if a:prefix()~=width then
   if base~=tostring(ip.new(s:match('^[^/]+'))) then return end
   base=base..'/'..a:prefix()
  end
  return 'ips',base
 end
 if not s:find('%.') or s:find('%.%.') or s:match('^%.') or not s:match('%.[a-z][a-z0-9%-]*$') then return end
 for label in s:gmatch('[^.]+') do
  if #label>63 or label:match('^%-') or label:match('%-$') then return end
 end
 return 'domains','domain:'..s
end
local function parse(s)
 if type(s)~='string' or #s>10000 then return nil,'limit' end
 local t=json.parse(s)
 if type(t)~='table' or type(t.ir)~='boolean' or type(t.geo)~='boolean' then return nil,'input' end
 local rows,seen,n={}, {},0
 for j,field in ipairs({'proxy','direct'})do
  if type(t[field])~='string' or #t[field]>3000 then return nil,'limit' end
  local row={domains={},ips={}}
  rows[j]=row
  local line=0
  for text in (t[field]..'\n'):gmatch('([^\n]*)\n') do
   line=line+1
   local item=text:match('^%s*(.-)%s*$'):lower()
   if item~='' then
    n=n+1
    if n>128 then return nil,'limit' end
    local kind,value=entry(item)
    if not kind then return nil,'destination',field,line end
    if seen[value] and seen[value]~=field then return nil,'duplicate',field,line end
    if not seen[value] then table.insert(row[kind],value) end
    seen[value]=field
   end
  end
 end
 rows[3]={domains=t.ir and {'domain:ir'} or {},ips=t.geo and {'geoip:ir'} or {}}
 return rows,nil,nil,nil,t
end
local function available()
 return os.execute('geoview -input /usr/share/v2ray/geoip.dat -type geoip -list ir -lowmem=true 2>/dev/null | grep -q .')==0
end
local function bind(c,id,s,valid)
 if not s or s=='' then
  local current=c:get(config,'@global[0]','node')
  if current==node then return nil,{error='reload'} end
  return id
 end
 local rows,why,field,line,t=parse(s)
 if not rows then return nil,{error=why,field=field,line=line} end
 if #rows[3].ips>0 and ((c:get(config,'@global_rules[0]','v2ray_location_asset') or '/usr/share/v2ray/'):gsub('/$','')~='/usr/share/v2ray' or not available()) then
  return nil,{error='geo'}
 end
 local collision=false
 for _,key in ipairs({node,unpack(names)})do
  if c:get(config,key) and not owned(c,key) then collision=true end
 end
 c:foreach(config,'shunt_rules',function(v)
  if v.group==group and not owned(c,v['.name']) then collision=true end
 end)
 if collision then return nil,{error='collision'} end
 for _,key in ipairs({node,unpack(names)})do
  if owned(c,key) then assert(c:delete(config,key)) end
 end
 local data={type='Xray',protocol='_shunt',remarks='X28 Manager',default_node=id,
  shunt_group=group,domainStrategy='IPOnDemand',domainMatcher='hybrid',
  enable_geoview_ip='0',write_ipset_direct='0'}
 local function section(key,kind,values)
  assert(c:set(config,key,kind))
  assert(c:set(config,key,'x28_managed','v1'))
  for k,v in pairs(values)do if v~='' then assert(c:set(config,key,k,v)) end end
 end
 local active,code=clients.bind(c,id,t,valid,section,data,wlan)
 if code then return nil,{error=code} end
 -- Never emit a rule with no criteria. PassWall would treat it as a catch-all.
 for j,row in ipairs(rows) do
  if #row.domains+#row.ips>0 then
   active=true
   local key=names[j]
   section(key,'shunt_rules',{group=group,remarks=key,network='tcp,udp',
    domain_list=table.concat(row.domains,'\n'),ip_list=table.concat(row.ips,'\n')})
   data[key]=j==1 and '_default' or '_direct'
  end
 end
 if not active then return id end
 section(node,'nodes',data)
 return node
end
return {status=clients.status,bind=bind,read=read,parse=parse}
