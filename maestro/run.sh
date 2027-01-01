#!/usr/bin/env bash
# Starts the site the way a visitor would reach it, then runs the Maestro web flows.
# Does not deploy. Requires Java 17+ and the Maestro CLI (https://maestro.dev).
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="${PATH}:${HOME}/.maestro/bin"
export MAESTRO_CLI_NO_ANALYTICS=1
export MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true

if ! command -v maestro >/dev/null 2>&1; then
  echo "Maestro CLI is not on PATH. Install it with: curl -fsSL https://get.maestro.mobile.dev | bash" >&2
  exit 1
fi

node build.mjs
rm -rf maestro/results
mkdir -p maestro/results

pids=()
cleanup() {
  for pid in "${pids[@]:-}"; do
    kill "$pid" 2>/dev/null || true
  done
}
trap cleanup EXIT

start_site() {
  local port="$1"
  shift
  # env -i drops any inbox variables from the parent shell. Later arguments override the defaults.
  env -i PATH="$PATH" HOME="$HOME" \
    PORT="$port" CONTACT_RATE_LIMIT=50 CONTACT_MIN_FILL_MS=0 CONTACT_WEBHOOK_FORMAT=json \
    "$@" \
    node server/dev.mjs > "maestro/results/site-${port}.log" 2>&1 &
  pids+=($!)
}

start_site 4173

for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do
  if curl -sf -o /dev/null "http://127.0.0.1:4173/contact/"; then
    break
  fi
  sleep 0.15
done

node --input-type=module -e '
const base = "http://127.0.0.1:4173";
const mailto = "mailto:sales@refugesite.com?subject=Refuge%20pilot%20inquiry";
for (const path of ["/", "/contact/", "/waitlist/"]) {
  const html = await (await fetch(base + path)).text();
  if (!html.includes(`href="${mailto}"`)) throw new Error(`${path} missing sales mailto CTA`);
  if (/<form\b/i.test(html) || html.includes("/api/contact")) throw new Error(`${path} must not render form or /api/contact`);
}
const siteJs = await (await fetch(base + "/assets/site.js")).text();
if (siteJs.includes("/api/contact")) throw new Error("site.js must not reference /api/contact");
'

maestro test --headless --screen-size 1280x1800 \
  --test-output-dir maestro/results/maestro \
  --debug-output maestro/results/debug \
  maestro/flows/coming-soon.yaml
echo "maestro mailto contact flow passed"
