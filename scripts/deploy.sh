#!/usr/bin/env bash
# Deploys to this host, reachable only from the tailnet. The previous build stays in previous/.
set -euo pipefail
cd "$(dirname "$0")/.."
home=$(getent passwd "$(id -un)" | cut -d: -f6)
app=$home/.local/opt/ghamusinos-rutas
XDG_RUNTIME_DIR=/run/user/$(id -u)
export XDG_RUNTIME_DIR DBUS_SESSION_BUS_ADDRESS=unix:path=$XDG_RUNTIME_DIR/bus
# Without an address the server would listen on every interface.
ip=$(tailscale ip -4)
[ -n "$ip" ] || { echo 'No Tailscale address' >&2; exit 1; }

pnpm install --frozen-lockfile
pnpm test
pnpm build

mkdir -p "$app"
echo "HOSTNAME=$ip" > "$app/host.env"
rm -rf "$app/next"
cp -a .next/standalone "$app/next"
install -Dm644 deploy/ghamusinos-rutas.service "$home/.config/systemd/user/ghamusinos-rutas.service"
rm -rf "$app/previous"
if [ -d "$app/current" ]; then mv "$app/current" "$app/previous"; fi
mv "$app/next" "$app/current"

systemctl --user daemon-reload
systemctl --user enable ghamusinos-rutas.service
systemctl --user restart ghamusinos-rutas.service
curl -fs --retry 10 --retry-connrefused --retry-delay 1 -o /dev/null "http://$ip:8781/gl/rutas/petroglifos"
echo "Deployed: http://$ip:8781"
