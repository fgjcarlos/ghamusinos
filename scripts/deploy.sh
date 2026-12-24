#!/usr/bin/env bash
# Deploys to this host, reachable only from the tailnet. If the new version does not answer, the one before comes back.
# Usage: scripts/deploy.sh          build and deploy
#        scripts/deploy.sh volver   go back to the previous version
set -euo pipefail
cd "$(dirname "$0")/.."
home=$(getent passwd "$(id -un)" | cut -d: -f6)
app=$home/.local/opt/ghamusinos-rutas
unit=ghamusinos-rutas.service
port=8781
XDG_RUNTIME_DIR=/run/user/$(id -u)
export XDG_RUNTIME_DIR DBUS_SESSION_BUS_ADDRESS=unix:path=$XDG_RUNTIME_DIR/bus
# Without an address the server would listen on every interface.
ip=$(tailscale ip -4)
[ -n "$ip" ] || { echo 'No Tailscale address' >&2; exit 1; }
url=http://$ip:$port

# Each version keeps its own unit, so that going back also undoes a change there.
arrancar() {
  if [ -f "$app/current/$unit" ]; then install -Dm644 "$app/current/$unit" "$home/.config/systemd/user/$unit" || return 1; fi
  systemctl --user daemon-reload && systemctl --user enable -q "$unit" && systemctl --user restart "$unit"
}

# A page with its data, and one of the files it needs: a server can start and still have lost them.
responde() {
  local paxina
  paxina=$(curl -fsS -m 10 --retry 10 --retry-connrefused --retry-delay 1 "$url/gl/rutas/petroglifos") || return 1
  [[ $paxina == *'Outeiro dos Lameiros'* && $paxina =~ /_next/static/[^\"]+\.css ]] && curl -fsS -m 10 -o /dev/null "$url${BASH_REMATCH[0]}"
}

# The version that leaves stays in failed/, to find out what was wrong with it.
volver() {
  [ -d "$app/previous" ] || { echo 'There is no previous version to go back to' >&2; return 1; }
  rm -rf "$app/failed"
  mv "$app/current" "$app/failed"
  mv "$app/previous" "$app/current"
  arrancar && responde
}

if [ "${1:-}" = volver ]; then
  volver
  echo "Back to the previous version: $url"
  exit
fi

pnpm install --frozen-lockfile
pnpm test
pnpm build

mkdir -p "$app"
echo "HOSTNAME=$ip" > "$app/host.env"
rm -rf "$app/next"
cp -a .next/standalone "$app/next"
cp "deploy/$unit" "$app/next/$unit"
rm -rf "$app/previous"
if [ -d "$app/current" ]; then mv "$app/current" "$app/previous"; fi
mv "$app/next" "$app/current"

if arrancar && responde; then
  echo "Deployed: $url"
  exit
fi
echo 'The new version does not answer. Going back.' >&2
journalctl --user -u "$unit" -n 15 --no-pager >&2 || true
if volver; then echo "NOT deployed: the previous version is back at $url. The new one is in $app/failed" >&2
else echo 'NOT deployed, and the previous version does not answer either' >&2; fi
exit 1
