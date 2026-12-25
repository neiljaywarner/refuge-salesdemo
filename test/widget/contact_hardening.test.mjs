import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { request as httpRequest } from 'node:http';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { readConfig, startServer } from '../../server/contact.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

test('contact API drains oversized >8KB body and flushes a clean 413 JSON response (#38)', async () => {
  const server = await startServer({
    config: readConfig({
      CONTACT_WEBHOOK_URL: 'https://example.invalid/hook',
      CONTACT_MIN_FILL_MS: '0',
    }),
    log: () => {},
  });
  try {
    const payload = JSON.stringify({
      name: 'Taylor',
      role: 'Organizer',
      community: 'x'.repeat(9000),
      email: 'visitor@example.com',
      filledMs: 5000,
    });
    const res = await fetch(`${server.url}/api/contact`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: server.origin,
      },
      body: payload,
    });
    const body = await res.json();
    assert.equal(res.status, 413);
    assert.equal(body.ok, false);
    assert.equal(body.delivered, false);
  } finally {
    await server.close();
  }
});

test('contact API aborts chunked upload past 64KB drain cap with 413 Connection: close (#46)', async () => {
  const server = await startServer({
    config: readConfig({
      CONTACT_WEBHOOK_URL: 'https://example.invalid/hook',
      CONTACT_MIN_FILL_MS: '0',
    }),
    log: () => {},
  });
  try {
    const result = await new Promise((resolve, reject) => {
      let timer;
      let settled = false;
      const finish = (fn, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        fn(value);
      };
      const req = httpRequest(
        {
          hostname: '127.0.0.1',
          port: server.port,
          path: '/api/contact',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Origin: server.origin,
            'Transfer-Encoding': 'chunked',
          },
        },
        (res) => {
          const chunks = [];
          res.on('data', (c) => chunks.push(c));
          res.on('error', (err) => finish(reject, err));
          res.on('end', () => {
            try {
              finish(resolve, {
                status: res.statusCode,
                connection: res.headers.connection || '',
                body: JSON.parse(Buffer.concat(chunks).toString('utf8')),
              });
            } catch (err) {
              finish(reject, err);
            }
          });
        },
      );
      req.on('error', () => {
        // Expected if server closes connection after flushing 413.
      });
      // Send >64KB without calling req.end() — server must still respond immediately.
      const block = 'a'.repeat(16384);
      for (let i = 0; i < 5; i++) req.write(block);
      timer = setTimeout(() => {
        req.destroy();
        finish(reject, new Error('server waited indefinitely for chunked upload'));
      }, 3000);
      timer.unref();
    });

    assert.equal(result.status, 413);
    assert.equal(result.connection.toLowerCase(), 'close');
    assert.equal(result.body.ok, false);
    assert.equal(result.body.delivered, false);
  } finally {
    await server.close();
  }
});

test('dev preview normalizes encoded slash directory redirects to a single leading slash (#38)', async () => {
  const dev = spawn(process.execPath, ['server/dev.mjs'], {
    cwd: ROOT,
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
          resolve(Number(match[1]));
        }
      });
      dev.on('exit', () => {
        clearTimeout(timer);
        reject(new Error('dev preview exited'));
      });
    });

    const result = await new Promise((resolve, reject) => {
      const req = httpRequest(
        { hostname: '127.0.0.1', port: devPort, path: '/%2Fwaitlist', method: 'GET' },
        (res) => {
          res.resume();
          resolve({ status: res.statusCode, location: res.headers.location || '' });
        },
      );
      req.on('error', reject);
      req.end();
    });

    assert.equal(result.status, 308);
    assert.equal(result.location, '/waitlist/');
  } finally {
    dev.kill('SIGTERM');
  }
});
