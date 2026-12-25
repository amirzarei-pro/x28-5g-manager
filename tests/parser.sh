#!/bin/sh
set -e
echo 'source=[====['
cat root/usr/libexec/x28-manager/import.lua
echo ']====]'
cat tests/import.lua
