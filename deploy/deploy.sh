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
ssh refuge-vps 'cd /opt/refuge-salesdemo && mkdir -p public && find public -mindepth 1 -delete && cp -a public.new/. public/ && rm -rf public.new && cd deploy && docker compose up -d && docker compose up -d --force-recreate --no-deps contact'
