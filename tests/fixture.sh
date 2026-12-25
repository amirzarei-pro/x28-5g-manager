#!/bin/sh
set -eu
umask 077
tmp=$(mktemp -d /tmp/x28vpntest.XXXXXX)
trap 'rm -rf "$tmp/secret" "$tmp/iface" "$tmp/meta"; rm -f "$tmp"/xm*.auth "$tmp"/*.stdin "$tmp/routes.json" "$tmp"/test-*.json "$tmp/mh.json"; rm -f "$tmp"/binver_* "$tmp/leases" "$tmp/combo.json"; for f in network dhcp firewall wireless; do rm -f "$tmp/$f" "$tmp/changes/$f";done; rm -f "$tmp/sample.json" "$tmp/passwall2" "$tmp/changes/passwall2" "$tmp/x28-vpn.lock"; rmdir "$tmp/changes" "$tmp"' EXIT
mkdir "$tmp/changes"
printf "config global\n option enabled '0'\nconfig global_forwarding\n option ipv6_tproxy '0'\n" > "$tmp/passwall2"
printf "config interface lan\n option proto static\n option device br-lan\n option ipaddr '192.168.2.1'\n option netmask '255.255.255.0'\n" > "$tmp/network"
printf "config wifi-device radio_2g\n option type 'mtwifi'\nconfig wifi-iface default_radio_2g\n option device 'radio_2g'\n option mode 'ap'\n option network lan\n option ssid 'Test'\n option key 'dummy-password'\nconfig wifi-device radio_5g\n option type mtwifi\n option band 5g\nconfig wifi-iface default_radio_5g\n option mode ap\n option network lan\n option ssid Test5\n option device radio_5g\n" > "$tmp/wireless"
printf 'config dhcp lan\n' > "$tmp/dhcp"
printf 'config defaults\nconfig zone\n option name lan\n list network lan\n option input ACCEPT\n option forward ACCEPT\n' > "$tmp/firewall"
printf '0 02:11:22:33:44:55 192.168.2.111 unit1 *\n0 02:11:22:33:44:56 192.168.2.112 unit2 *\n0 02:11:22:33:44:57 192.168.2.113 unit3 *\n' > "$tmp/leases"
lua - "$tmp"
XRAY_LOCATION_ASSET=/usr/share/v2ray xray run -test -c "$tmp/combo.json"
ls -l "$tmp/passwall2" | grep -q "^.rw-------"
XRAY_LOCATION_ASSET=/usr/share/v2ray xray run -test -c "$tmp/sample.json"
for f in "$tmp"/test-*.json; do
 XRAY_LOCATION_ASSET=/usr/share/v2ray xray run -test -c "$f" | tail -1 | grep -F 'Configuration OK' || exit 1
done
xray run -test -format json -c stdin: < "$tmp/test-helper.json" | grep -F "Configuration OK"
mkdir "$tmp/meta"
GOMEMLIMIT=40MiB GOMAXPROCS=2 "${META:-/usr/libexec/x28-mihomo}" -t -d "$tmp/meta" -f "$tmp/mh.json"
