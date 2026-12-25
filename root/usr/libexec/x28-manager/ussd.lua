-- SPDX-License-Identifier: GPL-2.0-only
-- Only called by the USSD write method. Short-lived reply capability, no message logs.
return function(d,env)
 local code=d.code
 if type(code)~='string' or #code>64 or type(d.token)~='string' then return {error='invalid'} end
 local path='/tmp/x28-manager.ussd'
 local reply=code:match('^%d+$')
 local stamp,key=env.read(path):match('^(%d+) ([%x%-]+)$')
 local active=stamp and tonumber(stamp)>env.now()
 if reply then
  if #code>12 or not active or key~=d.token then return {error='expired'} end
 elseif not code:match('^%*[%d%*]+#$') or not code:find('%d') or d.token~='' then
  return {error='invalid'}
 elseif active then return {error='session'} end
 if env.busy() then return {error='busy'} end
 if not env.compatible() then return {error='unsupported'} end
 local f=env.loader()
 if not f then return {error='unsupported'} end
 if reply then os.remove(path) end
 local kind,raw=f(code)
 if kind<0 then return {error=({[-1]='unavailable',[-2]='timeout',[-3]='rejected'})[kind] or 'unknown'} end
 local out={kind=kind,hex=(raw:gsub('.',function(c)return string.format('%02x',string.byte(c)) end))}
 if kind==1 then
  local id=env.read('/proc/sys/kernel/random/uuid'):match('^[%x%-]+')
  if id then
   env.write(path,tostring(env.now()+60)..' '..id)
   out.token=id
  end
 end
 return out
end
