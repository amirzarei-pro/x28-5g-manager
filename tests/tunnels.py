"""Exercise the actual Mihomo launcher with synthetic JSON-C output, no network."""
import json
from pathlib import Path
from lupa.lua51 import LuaRuntime

launcher=Path('root/usr/libexec/x28-manager/tunnels').read_text().split('\n',1)[1]
cfg={'listeners':[{'name':'test'}], 'proxies':[
    {'type':'wireguard','private-key':'Pz8/'*10+'Pz8='},
    {'type':'tuic','password':'a/b//c\\/d\\\\/e"f\n\\tail'}]}
for escape in (True,False):
    lua=LuaRuntime()
    encoded=json.dumps(cfg)
    lua.globals().encoded=encoded.replace('/',r'\/') if escape else encoded
    lua.execute("""
    arg={'_meta'}
    package.loaded.nixio={setgid=function()return true end,exec=function()error('done')end}
    package.loaded['nixio.fs']={}
    package.loaded['luci.jsonc']={stringify=function()return encoded end}
    package.loaded.uci={cursor=function()return {} end}
    dofile=function()
      return {active=function()return {} end,meta=function()return {listeners={1}} end,engines={tuic='mock'}}
    end
    io.open=function(path,mode)
      assert(path=='/tmp/x28-tunnels/routes.json' and mode=='w')
      return {write=function(_,s)output=s;return true end,close=function()return true end}
    end
    """)
    ok,reason=lua.eval("function(s)return pcall(assert(loadstring(s)))end")(launcher)
    assert not ok and reason.endswith('done'),reason
    out=lua.globals().output
    assert json.loads(out)==cfg
    assert out==encoded, 'Mihomo must receive plain slashes and intact JSON escapes'
print('Mihomo launcher preserves values, backslashes and slashes with both JSON encodings')
