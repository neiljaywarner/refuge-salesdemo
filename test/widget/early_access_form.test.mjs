import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHandler, readConfig } from '../../server/contact.mjs';
import { buildSite } from '../support/build_site.mjs';
import { startStaticServer } from '../support/static_server.mjs';
import { SalesDemoSession } from '../support/session.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

describe('Early-access form widget', () => {
  const deliveries = [];
  let server;
  let session;

  before(async () => {
    buildSite(ROOT);
    const handler = createHandler(
      readConfig({ CONTACT_TEST_MODE: '1', CONTACT_MIN_FILL_MS: '0' }),
      { deliveries, log: () => {} },
    );
    server = await startStaticServer(join(ROOT, 'public'), {
      contactApi: (req, res) => {
        Promise.resolve(handler(req, res)).catch(() => {
          if (!res.headersSent) {
            res.writeHead(500, { 'content-type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, delivered: false }));
          }
        });
      },
    });
    session = new SalesDemoSession(server.origin);
  });

  after(async () => {
    session.close();
    await server.close();
  });

  it('reveals the form when the contact API is enabled', async () => {
    await session.open('/contact/');
    await session.waitForContactForm();
    assert.equal(session.document.getElementById('contact-soon').hidden, true);
    assert.equal(session.sees('Role or interest'), true);
    assert.equal(session.sees('Reply email'), true);
  });

  it('rejects an empty request without claiming a send', async () => {
    const beforeCount = deliveries.length;
    await session.open('/waitlist/');
    await session.waitForContactForm();
    session.submitContactForm();
    await session.waitForText('Enter your name.');
    assert.equal(session.sees('Nothing was sent.'), true);
    assert.equal(session.sees('Request received'), false);
    assert.equal(deliveries.length, beforeCount);
  });

  it('accepts a fictional request via the real handler without exposing inbox details', async () => {
    const beforeCount = deliveries.length;
    await session.open('/contact/');
    await session.waitForContactForm();
    session.fillField('contact-name', 'Alex Rivera');
    session.fillField('contact-role', 'Study circle organizer');
    session.fillField('contact-community', 'Oak Park Study Circle');
    session.fillField('contact-email', 'person@example.com');
    session.submitContactForm();
    await session.waitForText('Request received');
    assert.equal(session.sees('Nothing was charged.'), true);
    assert.equal(session.document.body.textContent.includes('CONTACT_TO'), false);
    assert.equal(session.sees('person@example.com'), false);
    assert.equal(deliveries.length, beforeCount + 1);
    assert.equal(deliveries.at(-1).community, 'Oak Park Study Circle');
    assert.equal(deliveries.at(-1).replyEmail, 'person@example.com');
  });
});
