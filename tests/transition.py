"""Stream to an OpenWrt shell. Test the guard only against synthetic files."""
from pathlib import Path
s=Path('root/usr/libexec/x28-manager/transition').read_text()
s=s.replace('/tmp/x28-wlan','$fixture/trial').replace('/var/lock/x28-vpn-applying','$fixture/applying').replace('/etc/config/','$fixture/config/')
s=s.replace('sleep 150','sleep 2').replace('   sleep 2\n','   sleep 0\n')
s=s[:s.index('reload_wlan()')]+'reload_wlan() { echo applied >> "$fixture/log"; }\n'+s[s.index('restore()'):]
for service in ('dnsmasq','passwall2','x28-tunnels'):
    s=s.replace('/etc/init.d/'+service+' restart',':')
assert '/etc/' not in s and 'ubus' not in s
print("""set -eu
umask 077
fixture=$(mktemp -d /tmp/x28test.XXXXXX)
export fixture
case "$fixture" in /tmp/x28test.??????) ;; *) exit 1;; esac
trap 'rm -rf "$fixture"' EXIT
mkdir "$fixture/config"
for name in network firewall dhcp wireless passwall2; do echo original > "$fixture/config/$name"; done
script="$fixture/transition"
cat > "$script" <<'TESTSCRIPT'
""".strip()+'\n'+s+"""
TESTSCRIPT
chmod 700 "$script"
"$script" prepare
echo changed > "$fixture/config/wireless"
mkdir "$fixture/applying"
"$script" apply
sleep 3
grep -qx original "$fixture/config/wireless"
test ! -e "$fixture/trial"
"$script" prepare
echo keep > "$fixture/config/wireless"
mkdir "$fixture/applying"
"$script" apply
"$script" keep
sleep 3
grep -qx keep "$fixture/config/wireless"
"$script" prepare
echo undo > "$fixture/config/wireless"
mkdir "$fixture/applying"
"$script" apply
mkdir "$fixture/applying"
"$script" undo
grep -qx keep "$fixture/config/wireless"
echo 'isolated Wi-Fi timeout, keep, manual rollback OK'
""")
