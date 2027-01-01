-- The modem's local civil time determines both the day and the interval.
-- A night that crosses midnight belongs to the day on which it begins.
local M={}
local function minute(s)
 if type(s)~='string' then return end
 local h,m=s:match('^(%d%d):(%d%d)$')
 if h and tonumber(h)<24 and tonumber(m)<60 then return h*60+tonumber(m) end
end
function M.valid(s)
 if type(s)~='table' or not minute(s.start) or not minute(s.finish) or s.start==s.finish
   or (s.mode~='wifi' and s.mode~='internet') or type(s.days)~='table' or #s.days<1 or #s.days>7 then return false end
 local days={}
 for _,day in ipairs(s.days) do
  if type(day)~='number' or day%1~=0 or day<0 or day>6 or days[day] then return false end
  days[day]=true
 end
 return true
end
function M.slot(s,now,future)
 local start,finish=minute(s.start),minute(s.finish)
 local today=os.date('*t',now)
 local t=today.hour*60+today.min
 local days={}
 for _,day in ipairs(s.days) do days[day]=true end
 for offset=-1,7 do
  if days[(today.wday-1+offset)%7] then
   local begin=start+offset*1440
   local last=finish+(offset+(finish<start and 1 or 0))*1440
   if t<last and (not future or t<begin) then
    local id=os.date('%Y-%m-%d',os.time({year=today.year,month=today.month,day=today.day+offset,hour=12}))
    return id,t>=begin,(today.wday-1+offset)%7
   end
  end
 end
end
local tag=' # x28-manager:hours'
function M.jobs(text,s)
 local rows={}
 local function managed(line)
  return line:sub(-#tag)==tag and line:match('^%d+ %d+ %* %* %* /usr/libexec/x28%-manager/home %a+ #')
 end
 for line in text:gmatch('([^\n]*\n)') do
  if not managed(line:sub(1,-2)) then rows[#rows+1]=line end
 end
 local tail=text:match('([^\n]*)$')
 if tail~='' and not managed(tail) then rows[#rows+1]=tail..(s and '\n' or '') end
 if s then
  local function job(m,op)
   rows[#rows+1]=string.format('%d %d * * * /usr/libexec/x28-manager/home %s%s\n',m%60,math.floor(m/60)%24,op,tag)
  end
  job(minute(s.start),'begin')
  job(minute(s.finish),'wake')
  -- A retry after a transient driver, firewall or lock failure.
  job(minute(s.finish)+2,'sync')
 end
 return table.concat(rows)
end
function M.registered(text,s)
 if not text then return false end
 local expected=M.jobs('',s)
 -- Other services can append jobs after our entries.
 return ('\n'..text):find('\n'..expected,1,true)~=nil
end
return M
