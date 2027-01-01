-- A Lua exception may contain configuration values. Keep only the source location.
local sources={
 service=true,vpn=true,uplink=true,speed=true,packages=true,
 model=true,profiles=true,policy=true,clients=true,wlan=true,subscription=true,
 import=true,ussd=true,link=true,egress=true,resources=true,['uplink-plan']=true
}
return function(reason,code)
 local result={error=code or 'failed'}
 if type(reason)=='string' then
  local name,line=reason:match('^/usr/libexec/x28%-manager/([%w%.%-]+):(%d+):')
  if name and sources[name:gsub('%.lua$','')] and #line<=4 then
   result.location=name..':'..line
  end
 end
 return result
end
