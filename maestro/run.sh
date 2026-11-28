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

node maestro/sink.mjs > maestro/results/sink.log 2>&1 &
pids+=($!)
for _ in 1 2 3 4 5 10 11 12 13 14 15 16 17 18 19 20; do
  if [[ -f maestro/results/ports.json ]]; then
    break
  fi
  sleep 0.1
done
if [[ ! -f maestro/results/ports.json ]]; then
  echo "sink did not start" >&2
  cat maestro/results/sink.log >&2 || true
  exit 1
fi

webhook_port="$(node -e "process.stdout.write(String(JSON.parse(require('fs').readFileSync('maestro/results/ports.json','utf8')).webhook))")"
resend_port="$(node -e "process.stdout.write(String(JSON.parse(require('fs').readFileSync('maestro/results/ports.json','utf8')).resend))")"
topic="local-topic-not-a-real-inbox"
destination="inbox@example.com"
printf '%s\n' "{\"topic\":\"${topic}\",\"destination\":\"${destination}\"}" > maestro/results/expected.json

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
start_site 4174 \
  CONTACT_WEBHOOK_URL="http://127.0.0.1:${webhook_port}/hook/${topic}" \
  CONTACT_WEBHOOK_FORMAT=json \
  RESEND_API_KEY=re_test_key_not_a_real_secret \
  RESEND_API_URL="http://127.0.0.1:${resend_port}" \
  CONTACT_FROM="Refuge Demo <early-access@example.com>" \
  CONTACT_TO="$destination" \
  CONTACT_MIN_FILL_MS=0 \
  CONTACT_STORE="$PWD/maestro/results/submissions.jsonl"
start_site 4175 \
  CONTACT_WEBHOOK_URL="http://127.0.0.1:9/hook" \
  CONTACT_MIN_FILL_MS=0
start_site 4176 \
  CONTACT_WEBHOOK_URL="http://127.0.0.1:${webhook_port}/hook/${topic}" \
  CONTACT_MIN_FILL_MS=120000

for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do
  if curl -sf -o /dev/null "http://127.0.0.1:4173/contact/" \
    && curl -sf -o /dev/null "http://127.0.0.1:4174/api/contact" \
    && curl -sf -o /dev/null "http://127.0.0.1:4175/contact/" \
    && curl -sf -o /dev/null "http://127.0.0.1:4176/contact/"; then
    break
  fi
  sleep 0.15
done

export CONTACT_TO="$destination"
export WEBHOOK_TOPIC="$topic"
maestro test --headless --screen-size 1280x1800 \
  --test-output-dir maestro/results/maestro \
  --debug-output maestro/results/debug \
  maestro/flows
node maestro/check-delivery.mjs
echo "maestro flows and delivery check passed"
