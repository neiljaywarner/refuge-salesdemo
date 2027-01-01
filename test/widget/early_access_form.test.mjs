import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSite } from '../support/build_site.mjs';
import { startStaticServer } from '../support/static_server.mjs';
import { createMockContactApi } from '../support/contact_api.mjs';
import { SalesDemoSession } from '../support/session.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const SALES_MAILTO = 'mailto:sales@refugesite.com?subject=Refuge%20pilot%20inquiry';

describe('Early-access email CTA widget', () => {
  let server;
  let session;
  let apiCalls;

  before(async () => {
    buildSite(ROOT);
    apiCalls = 0;
    const mockApi = createMockContactApi({ enabled: true, delivered: true });
    server = await startStaticServer(join(ROOT, 'public'), {
      contactApi: (req, res) => {
        apiCalls += 1;
        return mockApi(req, res);
      },
    });
    session = new SalesDemoSession(server.origin);
  });

  after(async () => {
    session.close();
    await server.close();
  });

  it('shows the sales mailto CTA on /contact/ with no form and no /api/contact request', async () => {
    await session.open('/contact/');
    assert.equal(session.document.getElementById('contact-form'), null);
    assert.equal(session.document.querySelector('form'), null);
    assert.equal(session.sees('Role or interest'), false);
    const cta = session.document.querySelector(`#contact-soon a[href="${SALES_MAILTO}"]`);
    assert.ok(cta, 'Missing sales mailto CTA inside #contact-soon');
    assert.equal(cta.textContent.trim(), 'Email sales@refugesite.com');
    assert.equal(apiCalls, 0);
  });

  it('shows the sales mailto CTA and role links on /waitlist/ without calling /api/contact', async () => {
    await session.open('/waitlist/');
    assert.equal(session.document.getElementById('contact-form'), null);
    assert.equal(session.document.querySelector('form'), null);
    assert.ok(session.document.querySelector(`a[href="${SALES_MAILTO}"]`));
    assert.ok(session.document.querySelector('a[href="mailto:sales@refugesite.com"]'));
    assert.ok(session.document.querySelector('a[href="mailto:support@refugesite.com"]'));
    assert.equal(apiCalls, 0);
  });
});
