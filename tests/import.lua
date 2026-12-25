local import=assert(loadstring(source))
local uuid='12345678-1234-4234-8234-1234567890ab'
local cases={
 {'vless://'..uuid..'@vpn.example.org:443?security=tls&type=ws&path=%2Fvpn&sni=vpn.example.org#Test','vless'},
 {'vmess://eyJ2IjoiMiIsInBzIjoiVGVzdCIsImFkZCI6InZwbi5leGFtcGxlLm9yZyIsInBvcnQiOiI0NDMiLCJpZCI6IjEyMzQ1Njc4LTEyMzQtNDIzNC04MjM0LTEyMzQ1Njc4OTBhYiIsIm5ldCI6IndzIiwidGxzIjoidGxzIn0=','vmess'},
 {'trojan://sample@vpn.example.org:443?security=tls#Demo','trojan'},
 {'ss://YWVzLTI1Ni1nY206ZXhhbXBsZQ==@vpn.example.org:443#Example','shadowsocks'},
 {'https://vpn.example.org/sub',false},{'vless://broken',false},{'vless://one\nss://two',false},
 {'vless://'..uuid..'@vpn.example.org:90000?security=tls',false}
}
for i,v in ipairs(cases)do
 local n=import()(v[1])
 assert((n and n.protocol or false)==v[2],'case '..i)
 if n then
  assert(n.address=='vpn.example.org' and n.port=='443' and not n.remarks)
  if n.tls=='1' then assert(n.tls_allowInsecure=='0') end
 end
 print(i,'ok')
end
