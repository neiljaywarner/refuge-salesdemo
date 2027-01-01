// Early-access submissions for the sales demo.
// The destination inbox and webhook URL come from the environment only.
// This process never sends them to the browser.
import { createServer } from 'node:http';
import { appendFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const EMAIL = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;
const PAGE = /^\/[a-z0-9/_-]{0,80}$/i;
const PAGE_ALIASES = new Set([
  '/contact/index.html',
  '/waitlist/index.html',
]);
const UNCONFIRMED_MESSAGE = 'We could not confirm whether that request was delivered. Please wait before trying again.';

function emailAddress(value) {
  const match = String(value).match(/<([^>]+)>/);
  return (match ? match[1] : String(value)).trim();
}

function emailOk(value) {
  return EMAIL.test(emailAddress(value));
}

function integer(value, fallback) {
  if (value == null || value === '') return fallback;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : fallback;
}

function httpUrl(value, { allowLocalHttp }) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:') return url;
    const loopback = url.hostname === '127.0.0.1' || url.hostname === 'localhost';
    if (allowLocalHttp && url.protocol === 'http:' && loopback) return url;
  } catch {
    return null;
  }
  return null;
}

export function readConfig(env = process.env) {
  const testMode = /^(1|true)$/i.test((env.CONTACT_TEST_MODE || '').trim());
  const webhookUrl = (env.CONTACT_WEBHOOK_URL || '').trim();
  const webhookToken = (env.CONTACT_WEBHOOK_TOKEN || '').trim();
  const webhook = httpUrl(webhookUrl, { allowLocalHttp: true });
  const to = (env.CONTACT_TO || '').trim();
  const from = (env.CONTACT_FROM || '').trim();
  const resendKey = (env.RESEND_API_KEY || '').trim();
  const resendCandidate = (env.RESEND_API_URL || 'https://api.resend.com').trim();
  const resendBase = httpUrl(resendCandidate, { allowLocalHttp: true });
  const webhookOk = !testMode && Boolean(webhook);
  const resendOk = !testMode && Boolean(resendKey && emailOk(to) && emailOk(from) && resendBase);
  const channels = [];
  if (testMode) channels.push('test');
  if (webhookOk) channels.push('webhook');
  if (resendOk) channels.push('resend');
  return {
    testMode,
    webhookUrl: webhookOk ? webhook.href : '',
    webhookToken: webhookOk ? webhookToken : '',
    webhookFormat: (env.CONTACT_WEBHOOK_FORMAT || 'json').trim().toLowerCase(),
    to: resendOk ? to : '',
    from: resendOk ? from : '',
    resendKey: resendOk ? resendKey : '',
    resendApiUrl: (resendOk ? resendBase.href : 'https://api.resend.com').replace(/\/$/, ''),
    storePath: (env.CONTACT_STORE || '').trim(),
    minFillMs: integer(env.CONTACT_MIN_FILL_MS, 2000),
    rateLimit: integer(env.CONTACT_RATE_LIMIT, 5),
    rateWindowMs: integer(env.CONTACT_RATE_WINDOW_MS, 60 * 60 * 1000),
    deliveryTimeoutMs: integer(env.CONTACT_DELIVERY_TIMEOUT_MS, 10_000),
    trustProxy: env.TRUST_PROXY === '1',
    channels,
    enabled: channels.length > 0,
  };
}

function clean(value, max) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, max + 1);
}

function validate(input, config) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { error: 'That request could not be read. Nothing was sent.' };
  }
  const trap = input.contact_hp;
  const trapped = typeof trap === 'string' ? trap.trim() !== '' : trap != null && trap !== '';
  if (trapped) return { honeypot: true };

  const name = clean(input.name, 80);
  const role = clean(input.role, 120);
  const community = clean(input.community, 120);
  const email = clean(input.email, 120);
  const page = clean(input.page || '', 80);
  if (!name || name.length > 80) return { error: 'Enter your name. Nothing was sent.' };
  if (!role || role.length > 120) return { error: 'Enter your role or interest. Nothing was sent.' };
  if (!community || community.length > 120) return { error: 'Enter your community name. Nothing was sent.' };
  if (!emailOk(email) || email.length > 120) return { error: 'Enter a valid reply email. Nothing was sent.' };
  if (page && !PAGE.test(page) && !PAGE_ALIASES.has(page)) {
    return { error: 'That request could not be read. Nothing was sent.' };
  }

  if (config.minFillMs > 0) {
    const filledMs = Number(input.filledMs);
    if (!Number.isFinite(filledMs) || filledMs < config.minFillMs || filledMs > 24 * 60 * 60 * 1000) {
      return { error: 'Please wait a moment and try again. Nothing was sent.' };
    }
  }

  return { value: { name, role, community, replyEmail: email, page } };
}

function messageText(entry) {
  return [
    'Refuge early-access request',
    `Name: ${entry.name}`,
    `Reply email: ${entry.replyEmail}`,
    `Role or interest: ${entry.role}`,
    `Community: ${entry.community}`,
    `Page: ${entry.page}`,
    `Received: ${entry.receivedAt}`,
  ].join('\n');
}

function plainTextWebhook(config) {
  if (config.webhookFormat === 'text' || config.webhookFormat === 'ntfy') return true;
  let host = '';
  try { host = new URL(config.webhookUrl).hostname; } catch { return false; }
  return host === 'ntfy.sh' || host.endsWith('.ntfy.sh') || host.startsWith('ntfy.');
}

async function releaseResponse(res) {
  try {
    await res?.body?.cancel();
  } catch {
    // The body may already be locked or consumed.
  }
}

function deliverySignal(config) {
  const ms = config.deliveryTimeoutMs;
  return ms > 0 ? AbortSignal.timeout(ms) : undefined;
}

function isDeliveryAbort(error) {
  return error?.name === 'AbortError' || error?.name === 'TimeoutError';
}

async function deliveryFetch(fetchImpl, url, init, channel) {
  const signal = deliverySignal(init.config);
  const { config: _drop, ...fetchInit } = init;
  if (signal) fetchInit.signal = signal;
  try {
    return await fetchImpl(url, fetchInit);
  } catch (error) {
    if (isDeliveryAbort(error)) {
      throw Object.assign(error, { channel });
    }
    throw error;
  }
}

function webhookPostUrl(config) {
  if (config.webhookFormat !== 'discord') return config.webhookUrl;
  const url = new URL(config.webhookUrl);
  url.searchParams.set('wait', 'true');
  return url.href;
}

async function deliverWebhook(config, entry, fetchImpl) {
  const text = messageText(entry);
  let headers;
  let body;
  if (plainTextWebhook(config)) {
    headers = { 'Content-Type': 'text/plain; charset=utf-8', Title: 'Refuge early access' };
    body = text;
  } else if (config.webhookFormat === 'discord') {
    headers = { 'Content-Type': 'application/json' };
    body = JSON.stringify({ content: text, allowed_mentions: { parse: [] } });
  } else {
    headers = { 'Content-Type': 'application/json' };
    body = JSON.stringify({
      text,
      content: text,
      event: 'refuge.early_access',
      name: entry.name,
      replyEmail: entry.replyEmail,
      role: entry.role,
      community: entry.community,
      page: entry.page,
      receivedAt: entry.receivedAt,
    });
  }
  if (config.webhookToken) {
    headers.Authorization = `Bearer ${config.webhookToken}`;
  }
  const res = await deliveryFetch(fetchImpl, webhookPostUrl(config), {
    config,
    method: 'POST',
    headers,
    body,
  }, 'webhook');
  try {
    if (!res.ok) throw Object.assign(new Error('webhook failed'), { channel: 'webhook', status: res.status });
  } finally {
    await releaseResponse(res);
  }
}

async function deliverTest(config, entry, deps) {
  if (typeof deps.transport === 'function') {
    try {
      await deps.transport({ channel: 'test', entry, config });
    } catch (error) {
      const wrapped = error instanceof Error ? error : new Error('test delivery failed');
      throw Object.assign(wrapped, { channel: 'test' });
    }
    return;
  }
  if (Array.isArray(deps.deliveries)) {
    deps.deliveries.push(entry);
  }
}

async function deliverResend(config, entry, fetchImpl) {
  const res = await deliveryFetch(fetchImpl, `${config.resendApiUrl}/emails`, {
    config,
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.resendKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: config.from,
      to: [config.to],
      reply_to: entry.replyEmail,
      subject: `Refuge early access: ${entry.community}`.slice(0, 140),
      text: messageText(entry),
    }),
  }, 'resend');
  try {
    if (!res.ok) throw Object.assign(new Error('email failed'), { channel: 'resend', status: res.status });
  } finally {
    await releaseResponse(res);
  }
}

async function persist(config, entry) {
  if (!config.storePath) return;
  await mkdir(dirname(config.storePath), { recursive: true });
  await appendFile(config.storePath, `${JSON.stringify(entry)}\n`, 'utf8');
}

function send(res, status, body, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  });
  res.end(JSON.stringify(body));
}

function originAllowed(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

function clientIp(req, config) {
  if (config.trustProxy) {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.trim()) return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function readBody(req, limit, maxDrain = limit * 8) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    let settled = false;

    function finishReject(error) {
      if (settled) return;
      settled = true;
      reject(error);
    }

    req.on('data', (chunk) => {
      if (settled) return;
      size += chunk.length;
      if (size > maxDrain) {
        chunks.length = 0;
        req.pause();
        finishReject(Object.assign(new Error('too large'), { status: 413, closeConnection: true }));
        return;
      }
      if (size > limit) {
        tooLarge = true;
        chunks.length = 0;
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      if (tooLarge) {
        reject(Object.assign(new Error('too large'), { status: 413, closeConnection: false }));
        return;
      }
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', finishReject);
  });
}

export function createHandler(config, deps = {}) {
  const fetchImpl = deps.fetch || globalThis.fetch;
  const now = deps.now || Date.now;
  const log = deps.log || ((line) => console.log(line));
  const hits = deps.hits || new Map();

  function pruneHits(at) {
    for (const [key, times] of hits) {
      const recent = times.filter((time) => at - time < config.rateWindowMs);
      if (recent.length === 0) hits.delete(key);
      else hits.set(key, recent);
    }
  }

  function checkRateLimit(ip, at) {
    pruneHits(at);
    const recent = hits.get(ip) || [];
    if (recent.length >= config.rateLimit) {
      hits.set(ip, recent);
      const oldest = recent[0];
      const remainingMs =
        oldest == null ? config.rateWindowMs : oldest + config.rateWindowMs - at;
      return {
        limited: true,
        retryAfter: Math.max(1, Math.ceil(remainingMs / 1000)),
      };
    }
    recent.push(at);
    hits.set(ip, recent);
    return { limited: false, retryAfter: 0 };
  }

  return async function handler(req, res) {
    const path = (req.url || '/').split('?')[0];
    if (path !== '/api/contact') {
      send(res, 404, { ok: false, delivered: false, error: 'Not found.' });
      return;
    }
    if (req.method === 'GET') {
      send(res, 200, { enabled: config.enabled === true });
      return;
    }
    if (req.method === 'OPTIONS') {
      res.writeHead(204, { Allow: 'GET, POST, OPTIONS' });
      res.end();
      return;
    }
    if (req.method !== 'POST') {
      send(res, 405, { ok: false, delivered: false, error: 'Nothing was sent.' });
      return;
    }
    if (!originAllowed(req)) {
      send(res, 403, { ok: false, delivered: false, error: 'Nothing was sent.' });
      req.resume();
      return;
    }
    if (!config.enabled) {
      send(res, 503, { ok: false, delivered: false, error: 'The contact form is not open yet. Nothing was sent.' });
      req.resume();
      return;
    }

    let raw;
    try {
      raw = await readBody(req, 8192);
    } catch (error) {
      const status = error.status === 413 ? 413 : 400;
      const headers = error.closeConnection ? { Connection: 'close' } : {};
      send(res, status, { ok: false, delivered: false, error: 'That request could not be read. Nothing was sent.' }, headers);
      if (error.closeConnection) {
        res.once('finish', () => req.destroy());
      }
      return;
    }

    let input;
    try {
      input = JSON.parse(raw || '');
    } catch {
      send(res, 400, { ok: false, delivered: false, error: 'That request could not be read. Nothing was sent.' });
      return;
    }

    const result = validate(input, config);
    if (result.honeypot) {
      send(res, 200, { ok: false, delivered: false });
      return;
    }
    if (result.error) {
      send(res, 400, { ok: false, delivered: false, error: result.error });
      return;
    }
    const rate = checkRateLimit(clientIp(req, config), now());
    if (rate.limited) {
      send(
        res,
        429,
        { ok: false, delivered: false, error: 'Too many requests. Nothing was sent.' },
        { 'Retry-After': String(rate.retryAfter) },
      );
      return;
    }

    const entry = {
      id: randomUUID(),
      receivedAt: new Date(now()).toISOString(),
      ...result.value,
      channels: config.channels.slice(),
    };

    const accepted = [];
    try {
      if (config.channels.includes('test')) {
        await deliverTest(config, entry, deps);
        accepted.push('test');
      }
      if (config.channels.includes('webhook')) {
        await deliverWebhook(config, entry, fetchImpl);
        accepted.push('webhook');
      }
      if (config.channels.includes('resend')) {
        await deliverResend(config, entry, fetchImpl);
        accepted.push('resend');
      }
    } catch (error) {
      const channel = error.channel || 'delivery';
      const status = error.status ? ` status=${error.status}` : '';
      log(`contact delivery failed channel=${channel}${status} accepted=${accepted.join('+') || 'none'}`);
      if (accepted.length === 0) {
        send(res, 502, { ok: false, delivered: false, error: UNCONFIRMED_MESSAGE });
        return;
      }
      entry.channels = accepted.slice();
      try {
        await persist(config, entry);
      } catch {
        log(`contact ${entry.id} store=failed`);
      }
      send(res, 502, {
        ok: false,
        delivered: false,
        partial: true,
        error: 'We received your request, but one delivery step did not finish. Please do not send it again.',
      });
      return;
    }

    try {
      await persist(config, entry);
    } catch {
      log(`contact ${entry.id} store=failed`);
    }
    log(`contact ${entry.id} delivered=${entry.channels.join('+')}`);
    send(res, 200, { ok: true, delivered: true });
  };
}

export function startServer({
  config = readConfig(),
  port = 0,
  host = '127.0.0.1',
  fetchImpl,
  transport,
  deliveries,
  log,
  now,
  hits,
} = {}) {
  const handler = createHandler(config, {
    fetch: fetchImpl,
    transport,
    deliveries,
    log,
    now,
    hits,
  });
  const server = createServer((req, res) => {
    Promise.resolve(handler(req, res)).catch(() => {
      if (!res.headersSent) {
        send(res, 500, { ok: false, delivered: false, error: UNCONFIRMED_MESSAGE });
      }
    });
  });
  return new Promise((resolve) => {
    server.listen(port, host, () => {
      const address = server.address();
      const url = `http://127.0.0.1:${address.port}`;
      resolve({
        server,
        port: address.port,
        url,
        origin: url,
        close: () => new Promise((done) => server.close(done)),
      });
    });
  });
}

const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(entry).href) {
  const config = readConfig();
  const port = integer(process.env.PORT, 8787);
  startServer({ config, port, host: '0.0.0.0' }).then(() => {
    console.log(`contact listening enabled=${config.enabled} channels=${config.channels.join('+') || 'none'}`);
  });
}
