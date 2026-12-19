// Integration tests for the early-access contact endpoint.
// Destination addresses and webhook URLs are fixtures; none are the founder's.
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { request as httpRequest } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readConfig, startServer } from './contact.mjs';

const REPLY = 'person@example.com';
const DESTINATION = 'inbox@example.com';
const FROM = 'Refuge Demo <early-access@example.com>';

function listen(handler) {
  const server = createServer(handler);
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

async function api(base, { method = 'GET', json, origin, ip } = {}) {
  const headers = { Accept: 'application/json' };
  if (json) headers['Content-Type'] = 'application/json';
  if (origin) headers.Origin = origin;
  if (ip) headers['X-Forwarded-For'] = ip;
  const res = await fetch(`${base}/api/contact`, {
    method,
    headers,
    body: json ? JSON.stringify(json) : undefined,
  });
  const text = await res.text();
  let body = {};
  try { body = text ? JSON.parse(text) : {}; } catch { body = { raw: text }; }
  return { status: res.status, body, text };
}

const valid = (extra = {}) => ({
  name: 'Ada Organizer',
  role: 'Pastor',
  community: 'Test Community',
  email: REPLY,
  contact_hp: '',
  page: '/contact/',
  filledMs: 10_000,
  ...extra,
});

export async function runContactTests(check) {
  const disabled = readConfig({});
  check(disabled.enabled === false, 'endpoint is enabled with no delivery channel');
  check(readConfig({ CONTACT_WEBHOOK_URL: 'http://example.com/hook' }).enabled === false, 'non-local http webhook is treated as configured');
  check(readConfig({ CONTACT_WEBHOOK_URL: 'https://hooks.example/secret-token' }).enabled === true, 'https webhook does not enable the form');

  const logs = [];
  const log = (line) => logs.push(String(line));

  // Unconfigured: stay closed, and never claim a delivery.
  {
    const started = await startServer({
      config: readConfig({ CONTACT_MIN_FILL_MS: '0' }),
      log,
    });
    try {
      const status = await api(started.url);
      check(status.status === 200 && status.body.enabled === false, 'unconfigured GET did not report enabled:false');
      check(!('to' in status.body) && !('webhook' in status.body), 'unconfigured GET leaked config fields');
      const posted = await api(started.url, { method: 'POST', json: valid(), origin: started.origin });
      check(posted.status === 503 && posted.body.delivered !== true, 'unconfigured POST claimed delivery or used the wrong status');
      check(/nothing was sent/i.test(posted.body.error || ''), 'unconfigured POST error is not honest');
    } finally {
      await started.close();
    }
  }

  const received = [];
  const webhook = await listen((req, res) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      received.push({ url: req.url, raw, headers: req.headers });
      if (req.url === '/lost-acknowledgement') {
        res.destroy();
        return;
      }
      const fail = req.url.includes('/fail');
      res.writeHead(fail ? 500 : 200, { 'Content-Type': 'text/plain' });
      res.end(fail ? 'nope' : 'ok');
    });
  });
  const webhookPort = webhook.address().port;
  const secretPath = '/hook/topic-redacted-in-logs';
  const webhookUrl = `http://127.0.0.1:${webhookPort}${secretPath}`;

  const resendHits = [];
  const resend = await listen((req, res) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      resendHits.push({
        url: req.url,
        auth: req.headers.authorization || '',
        body: JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'),
      });
      const fail = req.url.includes('/fail');
      res.writeHead(fail ? 500 : 200, { 'Content-Type': 'application/json' });
      res.end(fail ? '{"message":"nope"}' : '{"id":"email_test"}');
    });
  });

  const dir = await mkdtemp(join(tmpdir(), 'refuge-contact-'));
  const storePath = join(dir, 'submissions.jsonl');

  const started = await startServer({
    config: readConfig({
      CONTACT_WEBHOOK_URL: webhookUrl,
      CONTACT_WEBHOOK_FORMAT: 'text',
      CONTACT_MIN_FILL_MS: '0',
      CONTACT_RATE_LIMIT: '20',
      CONTACT_RATE_WINDOW_MS: '60000',
      CONTACT_STORE: storePath,
      TRUST_PROXY: '0',
    }),
    log,
  });

  try {
    const status = await api(started.url);
    check(status.status === 200 && status.body.enabled === true, 'configured GET did not report enabled:true');
    const leaked = `${status.text} ${JSON.stringify(status.body)}`;
    check(!leaked.includes(secretPath) && !leaked.includes(DESTINATION) && !leaked.includes('re_test'), 'status response contains a destination or webhook secret');
    check(!leaked.includes(REPLY), 'status response contains a reply email');

    const bad = await api(started.url, {
      method: 'POST',
      json: valid({ email: 'not-an-email' }),
      origin: started.origin,
    });
    check(bad.status === 400 && bad.body.delivered !== true, 'invalid email was accepted');
    check(received.length === 0, 'invalid email was delivered');

    const missing = await api(started.url, {
      method: 'POST',
      json: valid({ community: '  ' }),
      origin: started.origin,
    });
    check(missing.status === 400 && missing.body.delivered !== true, 'blank community was accepted');

    const trap = await api(started.url, {
      method: 'POST',
      json: valid({ contact_hp: 'https://spam.example' }),
      origin: started.origin,
    });
    check(trap.body.delivered !== true, 'honeypot submission was marked delivered');
    check(received.length === 0, 'honeypot submission was delivered');

    const cross = await api(started.url, {
      method: 'POST',
      json: valid(),
      origin: 'https://evil.example',
    });
    check(cross.status === 403 && cross.body.delivered !== true, 'cross-origin POST was accepted');

    const ok = await api(started.url, { method: 'POST', json: valid(), origin: started.origin });
    check(ok.status === 200 && ok.body.delivered === true && ok.body.ok === true, 'valid submission was not delivered');
    check(!JSON.stringify(ok.body).includes(REPLY), 'success response echoed the reply email');
    check(received.length === 1, 'valid submission did not reach the webhook exactly once');
    if (received[0]) {
      const raw = received[0].raw;
      check(raw.includes('Ada Organizer'), 'webhook is missing the name');
      check(raw.includes('Pastor'), 'webhook is missing the role');
      check(raw.includes('Test Community'), 'webhook is missing the community');
      check(raw.includes(REPLY), 'webhook is missing the reply email');
      check(!raw.includes(DESTINATION), 'webhook body contains the destination inbox');
    }
    const stored = await readFile(storePath, 'utf8');
    check(stored.includes(REPLY) && stored.includes('Test Community'), 'submission was not stored');
    check(logs.some((line) => line.includes('delivered=webhook')), 'server did not log a redacted delivery line');
    check(!logs.join('\n').includes(secretPath), 'server log contains the webhook secret');
    check(!logs.join('\n').includes(REPLY), 'server log contains the reply email');

    received.length = 0;
    const down = await api(started.url, {
      method: 'POST',
      json: valid({ name: 'Retry Person', community: 'Other' }),
      origin: started.origin,
    });
    // Point the next call at the failing webhook via a second server instead.
    check(down.status === 200, 'second valid submission failed before the outage test');
  } finally {
    await started.close();
  }

  const outage = await startServer({
    config: readConfig({
      CONTACT_WEBHOOK_URL: `http://127.0.0.1:${webhookPort}/fail`,
      CONTACT_WEBHOOK_FORMAT: 'json',
      CONTACT_MIN_FILL_MS: '0',
      CONTACT_STORE: join(dir, 'outage.jsonl'),
    }),
    log,
  });
  try {
    const failed = await api(outage.url, { method: 'POST', json: valid(), origin: outage.origin });
    check(failed.status >= 500 && failed.body.delivered !== true, 'webhook failure was reported as sent');
    check(/could not confirm/i.test(failed.body.error || ''), 'a webhook error was treated as confirmed non-delivery');
    let outageStored = false;
    try {
      await readFile(join(dir, 'outage.jsonl'), 'utf8');
      outageStored = true;
    } catch { /* expected */ }
    check(!outageStored, 'a failed delivery was stored as if it succeeded');
  } finally {
    await outage.close();
  }

  const lostAcknowledgement = await startServer({
    config: readConfig({
      CONTACT_WEBHOOK_URL: `http://127.0.0.1:${webhookPort}/lost-acknowledgement`,
      CONTACT_MIN_FILL_MS: '0',
    }),
    log,
  });
  try {
    const result = await api(lostAcknowledgement.url, {
      method: 'POST',
      json: valid(),
      origin: lostAcknowledgement.origin,
    });
    const attempts = received.filter((hit) => hit.url === '/lost-acknowledgement');
    check(attempts.length === 1 && attempts[0].raw.includes(REPLY), 'the webhook did not receive exactly one request before disconnecting');
    check(result.status === 502 && result.body.delivered === false, 'the lost acknowledgement was treated as confirmed delivery');
    check(/could not confirm/i.test(result.body.error || ''), 'the lost acknowledgement was treated as confirmed non-delivery');
  } finally {
    await lostAcknowledgement.close();
  }

  const tooFast = await startServer({
    config: readConfig({
      CONTACT_WEBHOOK_URL: webhookUrl,
      CONTACT_MIN_FILL_MS: '5000',
    }),
    log,
  });
  try {
    const before = received.length;
    const rushed = await api(tooFast.url, {
      method: 'POST',
      json: valid({ filledMs: 10 }),
      origin: tooFast.origin,
    });
    check(rushed.status === 400 && rushed.body.delivered !== true, 'instant submission bypassed the minimum fill time');
    const stale = await api(tooFast.url, {
      method: 'POST',
      json: valid({ filledMs: 25 * 60 * 60 * 1000 }),
      origin: tooFast.origin,
    });
    check(stale.status === 400 && stale.body.delivered !== true, 'an absurd fill time was accepted');
    check(received.length === before, 'instant submission was delivered');
  } finally {
    await tooFast.close();
  }

  const limited = await startServer({
    config: readConfig({
      CONTACT_WEBHOOK_URL: webhookUrl,
      CONTACT_MIN_FILL_MS: '0',
      CONTACT_RATE_LIMIT: '2',
      CONTACT_RATE_WINDOW_MS: '60000',
    }),
    log,
  });
  try {
    const first = await api(limited.url, { method: 'POST', json: valid(), origin: limited.origin });
    const second = await api(limited.url, { method: 'POST', json: valid(), origin: limited.origin });
    const third = await api(limited.url, { method: 'POST', json: valid(), origin: limited.origin });
    check(first.body.delivered === true && second.body.delivered === true, 'rate limit blocked requests under the cap');
    check(third.status === 429 && third.body.delivered !== true, 'rate limit did not stop the extra request');
  } finally {
    await limited.close();
  }

  const hits = new Map();
  let clock = 1_000_000;
  const pruned = await startServer({
    config: readConfig({
      CONTACT_WEBHOOK_URL: webhookUrl,
      CONTACT_MIN_FILL_MS: '0',
      CONTACT_RATE_LIMIT: '5',
      CONTACT_RATE_WINDOW_MS: '1000',
      TRUST_PROXY: '1',
    }),
    now: () => clock,
    hits,
    log,
  });
  try {
    const firstIp = await api(pruned.url, { method: 'POST', json: valid({ name: 'First IP' }), origin: pruned.origin, ip: '203.0.113.10' });
    check(firstIp.body.delivered === true, 'rate-limit prune fixture did not accept the first IP');
    check(hits.has('203.0.113.10'), 'rate-limit map did not record the first IP');
    clock += 2000;
    const secondIp = await api(pruned.url, { method: 'POST', json: valid({ name: 'Second IP' }), origin: pruned.origin, ip: '203.0.113.20' });
    check(secondIp.body.delivered === true, 'rate-limit prune fixture did not accept the later IP');
    check(!hits.has('203.0.113.10'), 'expired rate-limit entry was not removed');
    check(hits.has('203.0.113.20') && hits.size === 1, 'rate-limit map kept more than the active client');
  } finally {
    await pruned.close();
  }

  const mailed = await startServer({
    config: readConfig({
      RESEND_API_KEY: 're_test_key_redacted',
      RESEND_API_URL: `http://127.0.0.1:${resend.address().port}`,
      CONTACT_TO: DESTINATION,
      CONTACT_FROM: FROM,
      CONTACT_MIN_FILL_MS: '0',
      CONTACT_STORE: join(dir, 'mail.jsonl'),
    }),
    log,
  });
  try {
    const status = await api(mailed.url);
    const blob = status.text;
    check(status.body.enabled === true, 'email channel did not enable the form');
    check(!blob.includes(DESTINATION) && !blob.includes('re_test_key_redacted') && !blob.includes(FROM), 'email config leaked to the client');
    const sent = await api(mailed.url, { method: 'POST', json: valid({ community: 'Mail Community' }), origin: mailed.origin });
    check(sent.body.delivered === true, 'email channel did not report delivery');
    check(resendHits.length === 1, 'Resend was not called exactly once');
    if (resendHits[0]) {
      check(resendHits[0].auth === 'Bearer re_test_key_redacted', 'Resend request did not send the API key server-side');
      check(Array.isArray(resendHits[0].body.to) && resendHits[0].body.to[0] === DESTINATION, 'Resend did not use the server-side destination');
      check(resendHits[0].body.reply_to === REPLY, 'Resend reply-to is not the visitor email');
      check(!JSON.stringify(sent.body).includes(DESTINATION), 'email success response contains the destination');
    }
  } finally {
    await mailed.close();
  }

  // A partial outage must not be reported as sent when email is the only failed channel.
  const partialHits = [];
  const partialHook = await listen((req, res) => {
    req.on('data', () => {});
    req.on('end', () => {
      partialHits.push(req.url);
      res.writeHead(200);
      res.end('ok');
    });
  });
  const partial = await startServer({
    config: readConfig({
      CONTACT_WEBHOOK_URL: `http://127.0.0.1:${partialHook.address().port}/hook`,
      RESEND_API_KEY: 're_test_key_redacted',
      RESEND_API_URL: `http://127.0.0.1:${resend.address().port}/fail`,
      CONTACT_TO: DESTINATION,
      CONTACT_FROM: FROM,
      CONTACT_MIN_FILL_MS: '0',
      CONTACT_STORE: join(dir, 'partial.jsonl'),
    }),
    log,
  });
  try {
    const sent = await api(partial.url, { method: 'POST', json: valid(), origin: partial.origin });
    check(sent.body.delivered !== true, 'partial delivery was reported as sent');
    check(sent.body.partial === true, 'partial delivery was not marked partial');
    check(!/nothing was sent/i.test(sent.body.error || ''), 'partial delivery claimed nothing was sent');
    check(/do not send it again/i.test(sent.body.error || ''), 'partial delivery does not tell the visitor to stop');
    check(partialHits.length === 1, 'partial delivery called the webhook more than once');
    const stored = await readFile(join(dir, 'partial.jsonl'), 'utf8');
    check(stored.includes('"webhook"') && !stored.includes('resend'), 'partial record did not keep only the accepted channel');
  } finally {
    await partial.close();
    await new Promise((resolve) => partialHook.close(resolve));
  }

  const resendBeforeEarlyFailure = resendHits.length;
  const webhookFirst = await startServer({
    config: readConfig({
      CONTACT_WEBHOOK_URL: `http://127.0.0.1:${webhookPort}/fail`,
      RESEND_API_KEY: 're_test_key_redacted',
      RESEND_API_URL: `http://127.0.0.1:${resend.address().port}`,
      CONTACT_TO: DESTINATION,
      CONTACT_FROM: FROM,
      CONTACT_MIN_FILL_MS: '0',
    }),
    log,
  });
  try {
    const failed = await api(webhookFirst.url, { method: 'POST', json: valid(), origin: webhookFirst.origin });
    check(failed.body.delivered !== true && failed.body.partial !== true, 'a webhook failure before email was treated as delivered');
    check(/could not confirm/i.test(failed.body.error || ''), 'a webhook error before email was treated as confirmed non-delivery');
    check(resendHits.length === resendBeforeEarlyFailure, 'email ran after the webhook had already failed');
  } finally {
    await webhookFirst.close();
  }

  let overrideUsed = false;
  const overridden = await startServer({
    config: readConfig({
      CONTACT_WEBHOOK_URL: 'https://hooks.example/not-called',
      CONTACT_MIN_FILL_MS: '0',
    }),
    fetchImpl: async () => {
      overrideUsed = true;
      return { ok: true, body: { cancel: async () => {} } };
    },
    log,
  });
  try {
    const sent = await api(overridden.url, { method: 'POST', json: valid(), origin: overridden.origin });
    check(overrideUsed && sent.body.delivered === true, 'startServer ignored the fetch override');
  } finally {
    await overridden.close();
  }

  const hangingFetch = (url, init) => new Promise((resolve, reject) => {
    const signal = init?.signal;
    if (signal?.aborted) {
      reject(Object.assign(new Error('The operation was aborted'), { name: 'AbortError' }));
      return;
    }
    signal?.addEventListener('abort', () => {
      reject(Object.assign(new Error('The operation was aborted'), { name: 'AbortError' }));
    });
  });

  const timedOut = await startServer({
    config: readConfig({
      CONTACT_WEBHOOK_URL: webhookUrl,
      CONTACT_MIN_FILL_MS: '0',
      CONTACT_DELIVERY_TIMEOUT_MS: '50',
    }),
    fetchImpl: hangingFetch,
    log,
  });
  try {
    const result = await api(timedOut.url, { method: 'POST', json: valid(), origin: timedOut.origin });
    check(result.status === 502 && result.body.delivered === false && result.body.partial !== true, 'delivery timeout was treated as success');
    check(/could not confirm/i.test(result.body.error || ''), 'delivery timeout was treated as confirmed non-delivery');
  } finally {
    await timedOut.close();
  }

  const partialTimeoutHook = await listen((req, res) => {
    req.on('data', () => {});
    req.on('end', () => {
      res.writeHead(200);
      res.end('ok');
    });
  });
  const partialTimeout = await startServer({
    config: readConfig({
      CONTACT_WEBHOOK_URL: `http://127.0.0.1:${partialTimeoutHook.address().port}/hook`,
      RESEND_API_KEY: 're_test_key_redacted',
      RESEND_API_URL: `http://127.0.0.1:${resend.address().port}`,
      CONTACT_TO: DESTINATION,
      CONTACT_FROM: FROM,
      CONTACT_MIN_FILL_MS: '0',
      CONTACT_DELIVERY_TIMEOUT_MS: '50',
      CONTACT_STORE: join(dir, 'timeout-partial.jsonl'),
    }),
    fetchImpl: async (url, init) => {
      if (String(url).includes('/emails')) return hangingFetch(url, init);
      return fetch(url, init);
    },
    log,
  });
  try {
    const result = await api(partialTimeout.url, { method: 'POST', json: valid(), origin: partialTimeout.origin });
    check(result.status === 502 && result.body.delivered === false && result.body.partial === true, 'partial timeout was not marked partial');
    check(/do not send it again/i.test(result.body.error || ''), 'partial timeout did not tell the visitor to stop');
    const stored = await readFile(join(dir, 'timeout-partial.jsonl'), 'utf8');
    check(stored.includes('"webhook"') && !stored.includes('resend'), 'partial timeout record kept the wrong channels');
  } finally {
    await partialTimeout.close();
    await new Promise((resolve) => partialTimeoutHook.close(resolve));
  }

  const discordHits = [];
  const discordHook = await listen((req, res) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      discordHits.push({ url: req.url || '', raw: Buffer.concat(chunks).toString('utf8') });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{}');
    });
  });
  const discordBase = `http://127.0.0.1:${discordHook.address().port}/channels/1/webhooks/2/token?existing=1`;
  const discordServer = await startServer({
    config: readConfig({
      CONTACT_WEBHOOK_URL: discordBase,
      CONTACT_WEBHOOK_FORMAT: 'discord',
      CONTACT_MIN_FILL_MS: '0',
    }),
    log,
  });
  try {
    const sent = await api(discordServer.url, {
      method: 'POST',
      json: valid({ name: '<@123> Mention' }),
      origin: discordServer.origin,
    });
    check(sent.body.delivered === true, 'discord webhook delivery failed');
    check(discordHits.length === 1, 'discord webhook was not called once');
    if (discordHits[0]) {
      check(discordHits[0].url.includes('wait=true'), 'discord webhook URL is missing wait=true');
      check(discordHits[0].url.includes('existing=1'), 'discord webhook URL dropped existing query params');
      const payload = JSON.parse(discordHits[0].raw);
      check(payload.allowed_mentions?.parse?.length === 0, 'discord webhook payload is missing allowed_mentions.parse=[]');
      check(String(payload.content).includes('<@123>'), 'discord webhook body dropped the submitted text');
    }
  } finally {
    await discordServer.close();
    await new Promise((resolve) => discordHook.close(resolve));
  }

  const indexPageServer = await startServer({
    config: readConfig({
      CONTACT_WEBHOOK_URL: webhookUrl,
      CONTACT_MIN_FILL_MS: '0',
    }),
    log,
  });
  try {
    for (const page of ['/contact/index.html', '/waitlist/index.html']) {
      const sent = await api(indexPageServer.url, {
        method: 'POST',
        json: valid({ page }),
        origin: indexPageServer.origin,
      });
      check(sent.body.delivered === true, `page ${page} was rejected or not delivered`);
    }
    const badPage = await api(indexPageServer.url, {
      method: 'POST',
      json: valid({ page: '/other/index.html' }),
      origin: indexPageServer.origin,
    });
    check(badPage.status === 400 && badPage.body.delivered !== true, 'unrelated index.html path was accepted');
  } finally {
    await indexPageServer.close();
  }

  const dev = spawn(process.execPath, ['server/dev.mjs'], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: {
      ...process.env,
      PORT: '0',
      CONTACT_WEBHOOK_URL: '',
      CONTACT_WEBHOOK_FORMAT: 'json',
      RESEND_API_KEY: '',
      CONTACT_TO: '',
      CONTACT_FROM: '',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  try {
    const devPort = await new Promise((resolve, reject) => {
      let buf = '';
      const timer = setTimeout(() => reject(new Error('dev preview did not start')), 4000);
      dev.stdout.on('data', (chunk) => {
        buf += chunk;
        const match = buf.match(/127\.0\.0\.1:(\d+)/);
        if (match) {
          clearTimeout(timer);
          resolve(match[1]);
        }
      });
      dev.on('exit', () => {
        clearTimeout(timer);
        reject(new Error('dev preview exited'));
      });
    });
    const statusOf = (path) => new Promise((resolve, reject) => {
      const req = httpRequest({ hostname: '127.0.0.1', port: devPort, path, method: 'GET' }, (res) => {
        res.resume();
        resolve({ status: res.statusCode, location: res.headers.location || '' });
      });
      req.on('error', reject);
      req.end();
    });
    const slashless = await statusOf('/waitlist');
    check(slashless.status === 308 && slashless.location === '/waitlist/', 'slashless /waitlist did not redirect to the form');
    const slashed = await statusOf('/waitlist/');
    check(slashed.status === 200, 'slash /waitlist/ did not serve the form');
    const bad = await statusOf('/%');
    check(bad.status === 400, 'a bad percent-encoding crashed or was not rejected');
  } finally {
    dev.kill('SIGTERM');
  }

  console.log('contact test: valid submission delivered to a local webhook and a local email API; reply host=example.com; destination and webhook secret redacted');

  await new Promise((resolve) => webhook.close(resolve));
  await new Promise((resolve) => resend.close(resolve));
  await rm(dir, { recursive: true, force: true });
}

const isDirect = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isDirect) {
  const failures = [];
  const check = (cond, msg) => { if (!cond) failures.push(msg); };
  await runContactTests(check);
  if (failures.length) {
    console.error(`FAILED ${failures.length} check(s):`);
    for (const f of failures) console.error(' - ' + f);
    process.exit(1);
  }
}
