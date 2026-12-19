#!/usr/bin/env bash
# Usage: ./deploy/deploy.sh   (needs `ssh refuge-vps`)
set -euo pipefail
cd "$(dirname "$0")/.."
node build.mjs
ssh refuge-vps 'mkdir -p /opt/refuge-salesdemo/deploy /opt/refuge-salesdemo/server && rm -rf /opt/refuge-salesdemo/public.new && mkdir /opt/refuge-salesdemo/public.new'
tar -C public -cf - . | ssh refuge-vps 'tar -C /opt/refuge-salesdemo/public.new -xf -'
tar -C deploy -cf - compose.yaml Caddyfile | ssh refuge-vps 'tar -C /opt/refuge-salesdemo/deploy -xf -'
tar -C server -cf - contact.mjs | ssh refuge-vps 'tar -C /opt/refuge-salesdemo/server -xf -'
# swap contents in place (keep the same directory inode so the bind mount stays valid)
# Recreate contact and Caddy so an upgrade loads the new contact.mjs and Caddyfile,
# then confirm /api/contact is served through Caddy rather than the static handler.
ssh refuge-vps 'bash -s' <<'REMOTE'
set -euo pipefail
cd /opt/refuge-salesdemo
mkdir -p public
find public -mindepth 1 -delete
cp -a public.new/. public/
rm -rf public.new
cd deploy
docker compose up -d
docker compose up -d --force-recreate --no-deps contact
docker compose up -d --force-recreate --no-deps salesdemo
ok=0
for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do
  if docker compose exec -T contact node --input-type=module -e 'const res = await fetch("http://salesdemo/api/contact"); const text = await res.text(); if (!res.ok || !text.includes("\"enabled\"")) { console.error(text); process.exit(1); } console.log("api route ok", text);'; then
    ok=1
    break
  fi
  sleep 1
done
if [ "$ok" != 1 ]; then
  echo "salesdemo /api/contact did not become active after deploy" >&2
  exit 1
fi
REMOTE
