-- Loaded only for an open Resources tab. The browser holds the previous sample.
local fs=require 'nixio.fs'
local function read(path,n)
 local f=io.open(path,'r')
 if not f then return '' end
 local s=f:read(n or 64)
 f:close()
 return s or ''
end
local out={cpu={},thermal={}}
-- First eight /proc/stat counters. Guest times are already included in user/nice.
for id,ticks in read('/proc/stat',1024):gmatch('(cpu%d*) +([^\n]+)')do
 local total,idle,i=0,0,0
 for v in ticks:gmatch('%d+')do
  i=i+1
  total=total+tonumber(v)
  if i==4 or i==5 then idle=idle+tonumber(v) end
  if i==8 then break end
 end
 if i==8 then out.cpu[id]={total=total,idle=idle} end
end
local mem=read('/proc/meminfo',1024)
local total=tonumber(mem:match('MemTotal:%s+(%d+)'))
local avail=tonumber(mem:match('MemAvailable:%s+(%d+)'))
if total and avail and avail<=total then out.ram={total=total,available=avail,used=total-avail} end
local disk=fs.statvfs and fs.statvfs('/overlay')
if disk and disk.blocks and disk.bfree and disk.bavail then
 local unit=(disk.frsize and disk.frsize>0 and disk.frsize or disk.bsize)/1024
 out.flash={total=disk.blocks*unit,used=(disk.blocks-disk.bfree)*unit,available=disk.bavail*unit}
end
local freq=tonumber(read('/sys/devices/system/cpu/cpu0/cpufreq/scaling_cur_freq'))
if freq and freq>0 then out.mhz=math.floor(freq/1000+0.5) end
local sensors={soc_max=true,md_4g=true,md_5g=true}
for path in fs.glob('/sys/class/thermal/thermal_zone*')do
 local name=read(path..'/type'):match('^([%w_]+)')
 if sensors[name] or (name and name:match('^cpu_little%d+$')) then
  local raw=tonumber(read(path..'/temp'))
  if raw and raw>=-40000 and raw<=150000 then out.thermal[name]=math.floor(raw/100+0.5)/10 end
 end
end
return out
