import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startStaticServer } from '../support/static_server.mjs';
import { createMockContactApi } from '../support/contact_api.mjs';
import { SalesDemoSession } from '../support/session.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

describe('Early-access form widget', () => {
  let server;
  let session;

  before(async () => {
    execSync('node build.mjs', { cwd: ROOT, stdio: 'inherit' });
    server = await startStaticServer(join(ROOT, 'public'), {
      contactApi: createMockContactApi({ enabled: true, delivered: true }),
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
    await session.open('/waitlist/');
    await session.waitForContactForm();
    session.submitContactForm();
    await session.waitForText('Enter your name.');
    assert.equal(session.sees('Nothing was sent.'), true);
    assert.equal(session.sees('Request received'), false);
  });

  it('accepts a fictional request and keeps the destination inbox off the page', async () => {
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
  });
});
