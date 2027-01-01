import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readConfig, startServer } from '../../server/contact.mjs';
import { checkEndpoint, inspectEnv } from '../../tool/check_contact_endpoint.mjs';

const VALID_SUBMISSION = Object.freeze({
  name: 'Alex Rivera',
  role: 'Study circle organizer',
  community: 'Oak Park Study Circle',
  email: 'organizer@example.com',
  contact_hp: '',
  page: '/contact/',
  filledMs: 5000,
});

async function postContact(server, payload, { ip, origin = server.origin } = {}) {
  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    Origin: origin,
  };
  if (ip) headers['X-Forwarded-For'] = ip;
  const res = await fetch(`${server.url}/api/contact`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const body = await res.json();
  return { status: res.status, headers: res.headers, body };
}

describe('Contact API delivery paths (sociable)', () => {
  it('stays safe and closed when unconfigured (GET enabled:false, POST 503)', async () => {
    const server = await startServer({
      config: readConfig({}),
      log: () => {},
    });
    try {
      const statusRes = await fetch(`${server.url}/api/contact`);
      const statusBody = await statusRes.json();
      assert.equal(statusRes.status, 200);
      assert.deepEqual(statusBody, { enabled: false });

      const post = await postContact(server, VALID_SUBMISSION);
      assert.equal(post.status, 503);
      assert.equal(post.body.ok, false);
      assert.equal(post.body.delivered, false);
      assert.match(post.body.error, /nothing was sent/i);
    } finally {
      await server.close();
    }
  });

  it('supports CONTACT_TEST_MODE=1 with validation, honeypot, rate limit, and 413', async () => {
    const delivered = [];
    let fetchCalled = false;
    const logs = [];
    let clock = 10_000;
    const server = await startServer({
      config: readConfig({
        CONTACT_TEST_MODE: '1',
        // Ensure test mode ignores external channel env vars and never performs live network I/O.
        CONTACT_WEBHOOK_URL: 'https://hooks.example.invalid/should-not-fire',
        CONTACT_MIN_FILL_MS: '1000',
        CONTACT_RATE_LIMIT: '2',
        CONTACT_RATE_WINDOW_MS: '60000',
        TRUST_PROXY: '1',
      }),
      fetchImpl: async () => {
        fetchCalled = true;
        throw new Error('external fetch must not be called in CONTACT_TEST_MODE');
      },
      transport: async ({ channel, entry }) => {
        delivered.push({ channel, entry });
      },
      now: () => clock,
      log: (line) => logs.push(String(line)),
    });

    try {
      const getRes = await fetch(`${server.url}/api/contact`);
      const getBody = await getRes.json();
      assert.equal(getRes.status, 200);
      assert.deepEqual(getBody, { enabled: true });

      // Invalid input -> 400, nothing delivered.
      const invalidEmail = await postContact(
        server,
        { ...VALID_SUBMISSION, email: 'not-an-email' },
        { ip: '198.51.100.10' },
      );
      assert.equal(invalidEmail.status, 400);
      assert.equal(invalidEmail.body.delivered, false);
      assert.equal(delivered.length, 0);

      const rushed = await postContact(
        server,
        { ...VALID_SUBMISSION, filledMs: 100 },
        { ip: '198.51.100.10' },
      );
      assert.equal(rushed.status, 400);
      assert.equal(rushed.body.delivered, false);
      assert.equal(delivered.length, 0);

      // Honeypot -> silently returns 200, delivered: false, zero deliveries.
      const honeypot = await postContact(
        server,
        { ...VALID_SUBMISSION, contact_hp: 'https://spam.example' },
        { ip: '198.51.100.10' },
      );
      assert.equal(honeypot.status, 200);
      assert.equal(honeypot.body.ok, false);
      assert.equal(honeypot.body.delivered, false);
      assert.equal(delivered.length, 0);

      // Oversized payload (>8KB) -> 413 preserved in test mode.
      const huge = await postContact(
        server,
        { ...VALID_SUBMISSION, community: 'x'.repeat(9000) },
        { ip: '198.51.100.10' },
      );
      assert.equal(huge.status, 413);
      assert.equal(huge.body.delivered, false);
      assert.equal(delivered.length, 0);

      // Valid submissions up to rate limit (2) succeed with non-503 200.
      const first = await postContact(server, VALID_SUBMISSION, { ip: '198.51.100.10' });
      assert.equal(first.status, 200);
      assert.deepEqual(first.body, { ok: true, delivered: true });
      assert.equal(delivered.length, 1);
      assert.equal(delivered[0].channel, 'test');
      assert.equal(delivered[0].entry.replyEmail, VALID_SUBMISSION.email);
      assert.equal(delivered[0].entry.community, VALID_SUBMISSION.community);

      clock += 1000;
      const second = await postContact(
        server,
        { ...VALID_SUBMISSION, name: 'Jordan Lee' },
        { ip: '198.51.100.10' },
      );
      assert.equal(second.status, 200);
      assert.equal(second.body.delivered, true);
      assert.equal(delivered.length, 2);

      // 3rd request from same IP within window -> 429 with Retry-After, not delivered.
      clock += 1000;
      const limited = await postContact(server, VALID_SUBMISSION, { ip: '198.51.100.10' });
      assert.equal(limited.status, 429);
      assert.equal(limited.body.delivered, false);
      assert.match(limited.body.error, /too many requests/i);
      assert.ok(Number(limited.headers.get('retry-after')) >= 1);
      assert.equal(delivered.length, 2);

      // Different IP still succeeds.
      const otherIp = await postContact(server, VALID_SUBMISSION, { ip: '198.51.100.20' });
      assert.equal(otherIp.status, 200);
      assert.equal(otherIp.body.delivered, true);
      assert.equal(delivered.length, 3);

      assert.equal(fetchCalled, false);
      assert.ok(logs.some((line) => line.includes('delivered=test')));
      assert.equal(logs.join('\n').includes(VALID_SUBMISSION.email), false);
    } finally {
      await server.close();
    }
  });

  it('delivers via Resend API using real handler and fake fetch at I/O boundary', async () => {
    const outbound = [];
    const server = await startServer({
      config: readConfig({
        RESEND_API_KEY: 're_fake_boundary_token',
        CONTACT_FROM: 'Refuge Demo <noreply@example.com>',
        CONTACT_TO: 'leads@example.com',
        CONTACT_MIN_FILL_MS: '0',
        CONTACT_RATE_LIMIT: '1',
        CONTACT_RATE_WINDOW_MS: '60000',
      }),
      fetchImpl: async (url, init) => {
        outbound.push({
          url: String(url),
          method: init.method,
          headers: init.headers,
          body: JSON.parse(init.body),
        });
        return { ok: true, status: 200, body: { cancel: async () => {} } };
      },
      log: () => {},
    });

    try {
      const status = await (await fetch(`${server.url}/api/contact`)).json();
      assert.deepEqual(status, { enabled: true });

      const bad = await postContact(server, { ...VALID_SUBMISSION, name: '   ' });
      assert.equal(bad.status, 400);
      assert.equal(outbound.length, 0);

      const trap = await postContact(server, { ...VALID_SUBMISSION, contact_hp: 'bot' });
      assert.equal(trap.status, 200);
      assert.equal(trap.body.delivered, false);
      assert.equal(outbound.length, 0);

      const ok = await postContact(server, VALID_SUBMISSION);
      assert.equal(ok.status, 200);
      assert.deepEqual(ok.body, { ok: true, delivered: true });
      assert.equal(outbound.length, 1);
      assert.equal(outbound[0].url, 'https://api.resend.com/emails');
      assert.equal(outbound[0].headers.Authorization, 'Bearer re_fake_boundary_token');
      assert.deepEqual(outbound[0].body.to, ['leads@example.com']);
      assert.equal(outbound[0].body.from, 'Refuge Demo <noreply@example.com>');
      assert.equal(outbound[0].body.reply_to, VALID_SUBMISSION.email);

      const limited = await postContact(server, VALID_SUBMISSION);
      assert.equal(limited.status, 429);
      assert.equal(outbound.length, 1);
    } finally {
      await server.close();
    }
  });

  it('delivers via webhook with optional CONTACT_WEBHOOK_TOKEN and redacts logs', async () => {
    const outbound = [];
    const logs = [];
    let failNext = false;
    const server = await startServer({
      config: readConfig({
        CONTACT_WEBHOOK_URL: 'https://hooks.example.invalid/lead-intake',
        CONTACT_WEBHOOK_FORMAT: 'json',
        CONTACT_WEBHOOK_TOKEN: 'wh_secret_bearer_token',
        CONTACT_MIN_FILL_MS: '0',
      }),
      fetchImpl: async (url, init) => {
        outbound.push({
          url: String(url),
          headers: init.headers,
          body: JSON.parse(init.body),
        });
        return {
          ok: !failNext,
          status: failNext ? 503 : 200,
          body: { cancel: async () => {} },
        };
      },
      log: (line) => logs.push(String(line)),
    });

    try {
      const ok = await postContact(server, VALID_SUBMISSION);
      assert.equal(ok.status, 200);
      assert.deepEqual(ok.body, { ok: true, delivered: true });
      assert.equal(outbound.length, 1);
      assert.equal(outbound[0].url, 'https://hooks.example.invalid/lead-intake');
      assert.equal(outbound[0].headers.Authorization, 'Bearer wh_secret_bearer_token');
      assert.equal(outbound[0].body.event, 'refuge.early_access');
      assert.equal(outbound[0].body.replyEmail, VALID_SUBMISSION.email);

      failNext = true;
      const failed = await postContact(server, VALID_SUBMISSION);
      assert.equal(failed.status, 502);
      assert.equal(failed.body.delivered, false);
      assert.match(failed.body.error, /could not confirm/i);

      const logBlob = logs.join('\n');
      assert.equal(logBlob.includes('wh_secret_bearer_token'), false);
      assert.equal(logBlob.includes('lead-intake'), false);
    } finally {
      await server.close();
    }
  });

  it('preflight and smoke tool verifies unconfigured and enabled endpoints safely', async () => {
    const emptyReport = inspectEnv({});
    assert.equal(emptyReport.enabled, false);
    assert.deepEqual(emptyReport.missingWebhookNames, ['CONTACT_WEBHOOK_URL']);
    assert.deepEqual(emptyReport.missingResendNames, [
      'RESEND_API_KEY',
      'CONTACT_FROM',
      'CONTACT_TO',
    ]);

    const testEnvReport = inspectEnv({
      CONTACT_TEST_MODE: '1',
      RESEND_API_KEY: 're_never_print_this_value',
    });
    assert.equal(testEnvReport.enabled, true);
    assert.deepEqual(testEnvReport.channels, ['test']);
    assert.equal(JSON.stringify(testEnvReport).includes('re_never_print_this_value'), false);

    const deliveries = [];
    const server = await startServer({
      config: readConfig({ CONTACT_TEST_MODE: '1', CONTACT_MIN_FILL_MS: '10000' }),
      deliveries,
      log: () => {},
    });
    try {
      await assert.rejects(
        () => checkEndpoint({ origin: server.url, submitTest: true, confirm: false }),
        { code: 'CONFIRM_REQUIRED' },
      );

      await assert.rejects(
        () =>
          checkEndpoint({
            origin: server.url,
            submitTest: true,
            confirm: true,
            filledMs: 25 * 60 * 60 * 1000,
          }),
        { code: 'INVALID_ARGS' },
      );

      const defaultTooFast = await checkEndpoint({
        origin: server.url,
        submitTest: true,
        confirm: true,
      });
      assert.equal(defaultTooFast.ok, false);
      assert.equal(defaultTooFast.submitStatus, 400);
      assert.equal(deliveries.length, 0);

      const smoke = await checkEndpoint({
        origin: server.url,
        submitTest: true,
        confirm: true,
        filledMs: 12_000,
      });
      assert.equal(smoke.ok, true);
      assert.equal(smoke.getStatus, 200);
      assert.equal(smoke.enabled, true);
      assert.equal(smoke.submitStatus, 200);
      assert.equal(smoke.delivered, true);
      assert.equal(deliveries.length, 1);
      assert.equal(deliveries[0].replyEmail, 'role-test@example.com');
    } finally {
      await server.close();
    }
  });
});
