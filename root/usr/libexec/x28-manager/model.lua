-- SPDX-License-Identifier: GPL-2.0-only
local M={}
M.keys={'netmode','lteband_mode','lteband_list','nrband_mode','nrband_list','celllock','plmn'}
M.bands={lte={1,3,5,7,8,20,28,32,38,40,41,42,43},nr={1,3,5,7,8,20,28,38,40,41,77,78}}
local modes={auto='auto',['4g']='4g',['5g']='5g',sa='5g',nsa='auto',prefer='auto',both='auto'}
local function has(t,v) for _,x in ipairs(t) do if x==v then return true end end return false end
local function canonical(s) return s and #s<6 and (s=='0' or s:match('^[1-9]%d*$')) end
function M.validate(d)
 if type(d)~='table' or not modes[d.mode] then return nil,'mode' end
 local out={netmode=modes[d.mode]}
 if d.plmn~=nil and d.plmn~='' then
  if type(d.plmn)~='string' or not d.plmn:match('^%d%d%d%d%d%d?$') then return nil,'operator' end
  out.plmn=d.plmn
 end
 for prefix,bands in pairs(M.bands) do
  local k=prefix..'band_'
  local how,list=d[k..'mode'],d[k..'list']
  if not has({'none','allow','deny'},how) or type(list)~='table' then return nil,'band' end
  local n,found=0,{}
  for i,v in pairs(list) do
   if type(i)~='number' or i<1 or i>#list or type(v)~='string' or not canonical(v) or
      not has(bands,tonumber(v)) or found[v] then return nil,'band' end
   found[v]=true; n=n+1
  end
  if #list~=n or (how=='none')~=(n==0) or (how=='deny' and n>=#bands) then return nil,'band' end
  if prefix=='lte' and ((how=='allow' and n==1 and found['32']) or
     (how=='deny' and n==#bands-1 and not found['32'])) then return nil,'sdl' end
  out[k..'mode']=how
  if n>0 then out[k..'list']=list end
 end
 if type(d.celllock)~='string' then return nil,'cell' end
 if d.celllock~='' then
  local a,b=d.celllock:match('^(%d+):(%d+)$')
  if not canonical(a) or not canonical(b) or tonumber(a)>46589 or tonumber(b)>503 or out.netmode=='5g' then return nil,'cell' end
  out.celllock=d.celllock
 end
 return out
end
function M.equal(a,b)
 for _,k in ipairs(M.keys) do
  local function val(v) return type(v)=='table' and table.concat(v,' ') or v end
  if val(a[k])~=val(b[k]) then return false end
 end
 return true
end
function M.accept(mode,rat)
 if mode=='nsa' then return rat=='endc' end
 if mode=='sa' or mode=='5g' then return rat=='nr' end
 if mode=='4g' then return rat=='lte' or rat=='lte_ca' end
 return has({'lte','lte_ca','endc','nr'},rat)
end
function M.parse(raw)
 local s={cells={}}
 for line in raw:gmatch('[^\r\n]+') do
  local k,v=line:match('^(%w[%w_]*)\t(.*)$')
  if k=='serving' or k=='cell' or k=='nrcell' then
   local id,band,p,q=v:match('^(%d+:%d+)\t([n%d?]+)\t([%d.%-?]+)\t([%d.%-?]+)$')
   if id then s.cells[#s.cells+1]={kind=k,id=id,band=band,p=tonumber(p),q=tonumber(q)} end
  elseif k=='nrsig' then
   local p,q=v:match('^(%-?%d+)\t(%-?%d+)$'); s.p=tonumber(p);s.q=tonumber(q)
  elseif has({'selection','operator','rat','registration','lock','ca','nrband_tool'},k) then s[k]=v:sub(1,120) end
 end
 return s
end
return M
