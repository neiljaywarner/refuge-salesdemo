#!/usr/bin/env bash
# Usage: ./deploy/deploy.sh   (needs `ssh refuge-vps`; run `node build.mjs` first)
set -euo pipefail
cd "$(dirname "$0")/.."
node build.mjs
ssh refuge-vps 'mkdir -p /opt/refuge-salesdemo/public /opt/refuge-salesdemo/deploy'
rsync -a --delete public/ refuge-vps:/opt/refuge-salesdemo/public/
rsync -a deploy/compose.yaml deploy/Caddyfile refuge-vps:/opt/refuge-salesdemo/deploy/
ssh refuge-vps 'cd /opt/refuge-salesdemo/deploy && docker compose up -d'
