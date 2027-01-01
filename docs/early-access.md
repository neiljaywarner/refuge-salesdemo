# Early access form

Plain-language version: [early-access-plain-language.md](early-access-plain-language.md).

The sales demo is static HTML from `build.mjs`, served by Caddy. A small Node process, `server/contact.mjs`, accepts submissions. The visitor's browser never receives the destination inbox or the webhook URL.

The contact page, the waitlist page, and the site footer show two public role addresses as `mailto` links:

| Address | Use |
| --- | --- |
| sales@refugesite.com | Pilots and pricing |
| support@refugesite.com | Help |

Porkbun forwards both to Neil's Gmail. That personal address is not written here or on the site. These links are separate from the form. The form still posts to `/api/contact`. After a successful delivery, the server tries to append the request to `submissions.jsonl`. That write is best-effort: if it fails, the server still returns `delivered: true`. Resend is optional and is not configured.

```
browser  -- GET/POST /api/contact -->  Caddy  -->  contact.mjs
                                              |-- webhook (ntfy, Slack, or Discord)
                                              |-- Resend email API, if configured
                                              '-- /data/submissions.jsonl
```

`/contact/` and `/waitlist/` are the same page. The form stays hidden until `GET /api/contact` returns `{ "enabled": true }`. Otherwise the page stays on Coming soon. The page reports success only when the response is `{ "delivered": true }`.

## Environment

Set these in `/opt/refuge-salesdemo/deploy/.env` on the server. Names are listed in `deploy/.env.example`. The file is gitignored.

| Variable | Purpose |
| --- | --- |
| `CONTACT_WEBHOOK_URL` | HTTPS endpoint you control. `ntfy.sh` topics are sent as plain text. Slack and Discord use JSON (`text` and `content`). |
| `CONTACT_WEBHOOK_FORMAT` | `json` (default), `text`, `discord`, or `ntfy`. |
| `CONTACT_WEBHOOK_TOKEN` | Optional Bearer token sent as `Authorization: Bearer <token>` on webhook requests. Stays on the server. |
| `RESEND_API_KEY` | Optional. Resend API key. Stays on the server. Not configured. |
| `RESEND_API_URL` | Optional. Overrides the Resend API base URL (defaults to `https://api.resend.com`). |
| `CONTACT_FROM` | Sender Resend has verified. |
| `CONTACT_TO` | Inbox that receives mail. Stays on the server. |
| `CONTACT_MIN_FILL_MS` | Rejects submits faster than this. Default 2000. The browser sends elapsed time from a monotonic clock, not the device's wall clock. |
| `CONTACT_RATE_LIMIT` | Maximum valid submissions per IP per window before returning HTTP 429 (`Retry-After`). Default 5. |
| `CONTACT_RATE_WINDOW_MS` | Rate-limit sliding window in milliseconds. Default 3600000 (1 hour). |
| `CONTACT_DELIVERY_TIMEOUT_MS` | Outbound delivery fetch timeout in milliseconds. Default 10000. |
| `CONTACT_STORE` | Set by Compose to `/data/submissions.jsonl`. |
| `CONTACT_TEST_MODE` | Local / CI only (`1` or `true`). Enables `/api/contact` with a local no-network test transport and ignores external channel vars. Never set in production. |

The form is enabled when the webhook URL is usable, or when the Resend key, from-address, and destination are all set. Prefer one channel. If both are set, success requires both. If the webhook accepts and email fails, the response is `partial: true`, the visitor is told not to resend, and that attempt does not call the webhook again.

Local HTTP webhooks are accepted only for `127.0.0.1` and `localhost`, so tests can use a sink. Any other webhook must be HTTPS.

## What is stored and sent

The JSONL line and the notification contain the visitor's name, role, community, reply email, page, and time. They do not contain `CONTACT_TO` or the webhook URL. The email API call, when configured, sets `to` to `CONTACT_TO` and `reply_to` to the visitor.

Spam controls: honeypot field `contact_hp` (visually hidden), minimum fill time, 5 posts per hour per IP, size and field limits, and a same-origin check on POST.

## Deploy

From the Mac, after this branch is merged, and only when you want it live:

```bash
./deploy/deploy.sh
```

The script rebuilds `public/`, copies the site, Compose, Caddy, and `server/contact.mjs`, runs `docker compose up -d`, recreates the contact container so Node loads the new file, and recreates the salesdemo Caddy container so it loads the updated Caddyfile. It then checks that `GET /api/contact` through Caddy returns JSON with `enabled`. It does not upload `.env`. A first run pulls `node:22-alpine`.

Caddy on the salesdemo container proxies `/api/*` to `contact:8787` and serves the files. The shared Caddy snippet is unchanged. No host port is published.

## Local preview

```bash
node build.mjs
node server/dev.mjs                     # Coming soon (enabled: false)
CONTACT_TEST_MODE=1 node server/dev.mjs # Local test mode (enabled: true, no outbound network)
```

Open `http://127.0.0.1:4173/contact/`. With no channel set, the page stays on Coming soon. `/waitlist` redirects to `/waitlist/`.

Run the env preflight (prints variable names only, never values) or smoke-check a running instance:

```bash
node tool/check_contact_endpoint.mjs --check-env
node tool/check_contact_endpoint.mjs http://127.0.0.1:4173 --submit-test --confirm
```

## Tests

Unit and delivery tests, with no browser:

```bash
node test.mjs
```

Visitor flows, with Maestro (Java 17+ and the [Maestro CLI](https://maestro.dev)):

```bash
bash maestro/run.sh
```

That script builds the site, starts a local webhook sink and a Resend stand-in, serves Coming soon, a configured form, a down destination, and a slow-fill rule, then runs `maestro/flows`. The flows cover Coming soon, validation, the honeypot, minimum fill time, success only after delivery, a down destination, and `/waitlist/`. `maestro/check-delivery.mjs` then checks the captured webhook body, the email API body, and `submissions.jsonl`, and checks that the destination, the topic, and the API key are absent from the HTML, client JavaScript, and `GET /api/contact`.

GitHub Actions runs both `node test.mjs` and `bash maestro/run.sh` on pull requests. That workflow does not deploy.

## Troubleshooting

| What you see | What to check |
| --- | --- |
| Coming soon on the live site | `.env` has no webhook and no complete Resend trio, or the contact container is down. An existing `.env` keeps the form on until those values are removed and you deploy again. |
| Form works locally and not on the server | Run deploy again so the contact container is recreated. A copied `contact.mjs` does not reload a process that is already running. |
| Visitor says nothing was sent | Check the form fields or whether delivery is enabled. The request stopped before contacting a delivery channel. |
| Visitor is told not to send again | One channel accepted and the other failed. Read the channel that succeeded. Do not expect a second webhook call for that attempt. |
| Page says delivery could not be confirmed | The browser or server may have missed the acknowledgement. Check the inbox before asking the visitor to retry. See `docker logs refuge-salesdemo-contact` for the channel and status. |

## Privacy

The only addresses on the site are sales@refugesite.com and support@refugesite.com. Those two public role addresses are required on this sales demo so a visitor can still write when the form is on Coming soon. They are not a personal inbox, and the contact form does not replace them. Any other email address is forbidden in `build.mjs`, the generated HTML, CSS, client JavaScript, or these docs. `CONTACT_TO` and `CONTACT_WEBHOOK_URL` are server environment only. `submissions.jsonl` holds reply addresses; it is on a Docker volume, not in the web root. A successful delivery still returns `delivered: true` if appending that file fails. Do not commit `deploy/.env` or `maestro/results/`.
