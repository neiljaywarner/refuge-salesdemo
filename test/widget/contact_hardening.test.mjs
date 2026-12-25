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
