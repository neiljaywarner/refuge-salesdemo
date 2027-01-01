import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSite } from '../support/build_site.mjs';
import { startStaticServer } from '../support/static_server.mjs';
import { SalesDemoSession } from '../support/session.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

describe('Sales demo widget interactions', () => {
  let server;
  let session;

  before(async () => {
    buildSite(ROOT);
    server = await startStaticServer(join(ROOT, 'public'));
    session = new SalesDemoSession(server.origin);
  });

  after(async () => {
    session.close();
    await server.close();
  });

  it('switches reading themes and updates aria-pressed plus the live status', async () => {
    await session.open('/');
    const playground = session.document.querySelector('.js-palette-playground');
    session.clickLabel('Sage');
    assert.equal(playground.classList.contains('theme-sage'), true);
    assert.equal(session.document.querySelector('[data-theme="sage"]').getAttribute('aria-pressed'), 'true');
    assert.equal(session.document.querySelector('[data-theme="clean-slate"]').getAttribute('aria-pressed'), 'false');
    assert.equal(session.document.querySelector('.js-playground-status').textContent, 'Previewing Sage reading theme.');
  });

  it('toggles intent panels and keeps only the selected sample visible', async () => {
    await session.open('/');
    session.clickLabel('Prayer Request');
    const comfort = session.document.querySelector('[data-intent-panel="comfort"]');
    const prayer = session.document.querySelector('[data-intent-panel="prayer"]');
    assert.equal(comfort.hidden, true);
    assert.equal(prayer.hidden, false);
    assert.equal(session.document.querySelector('[data-intent="prayer"]').getAttribute('aria-pressed'), 'true');
    assert.equal(session.document.querySelector('.js-playground-status').textContent, 'Showing sample post with Prayer Request tag.');
  });

  it('lets a visitor send and clear a quiet care reaction', async () => {
    await session.open('/');
    const care = session.document.querySelector('[data-intent-panel="comfort"] .js-care-btn');
    care.click();
    assert.equal(care.getAttribute('aria-pressed'), 'true');
    assert.equal(care.textContent, 'Quiet care sent');
    care.click();
    assert.equal(care.getAttribute('aria-pressed'), 'false');
    assert.equal(care.textContent, 'Send quiet care');
  });

  it('links pilot and early-access CTAs directly to sales@refugesite.com without intercepting clicks', async () => {
    await session.open('/');
    const salesMailto = 'mailto:sales@refugesite.com?subject=Refuge%20pilot%20inquiry';
    const cta = session.document.querySelector(`.hero a[href="${salesMailto}"]`);
    assert.ok(cta, 'Missing sales mailto CTA in home hero');
    const event = new session.window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
    cta.dispatchEvent(event);
    assert.equal(event.defaultPrevented, false);
    assert.equal(session.document.getElementById('site-toast').classList.contains('is-visible'), false);
  });

  it('keeps the polite toast helper available via data-message', async () => {
    await session.open('/');
    const toast = session.document.getElementById('site-toast');
    assert.equal(toast.getAttribute('role'), 'status');
    assert.equal(toast.getAttribute('aria-live'), 'polite');
    assert.equal(toast.getAttribute('data-message'), 'Contact is coming soon. Thanks for your interest!');
  });

  it('opens and closes the mobile menu with aria-expanded and Escape', async () => {
    await session.open('/');
    const toggle = session.document.querySelector('.js-nav-toggle');
    const nav = session.document.getElementById('site-nav');
    toggle.click();
    assert.equal(toggle.getAttribute('aria-expanded'), 'true');
    assert.equal(nav.classList.contains('is-open'), true);
    session.document.dispatchEvent(new session.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(nav.classList.contains('is-open'), false);
  });

  it('closes the mobile menu after a navigation link is chosen', async () => {
    await session.open('/pricing/');
    const toggle = session.document.querySelector('.js-nav-toggle');
    toggle.click();
    session.document.querySelector('#site-nav a[href="/roadmap/"]').click();
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  });

  it('requests a print-friendly one-page summary from the Pilots hub', async () => {
    await session.open('/pilot/');
    session.clickLabel('Print or save 1-page summary');
    assert.equal(session.document.body.classList.contains('print-summary-only'), true);
    assert.equal(session.window.__printCalled, true);
  });

  it('keeps Refuge branding, skip link, noindex, and email-only CTA on the contact page', async () => {
    await session.open('/contact/');
    assert.equal(session.document.querySelector('.brand span').textContent, 'Refuge');
    assert.equal(session.document.querySelector('a.skip').getAttribute('href'), '#main');
    assert.match(session.document.querySelector('meta[name="robots"]').getAttribute('content'), /noindex/);
    assert.equal(session.document.getElementById('contact-form'), null);
    assert.equal(session.document.querySelector('form'), null);
    assert.equal(session.document.querySelector('a[href="mailto:sales@refugesite.com"]').textContent, 'sales@refugesite.com');
    assert.equal(session.document.querySelector('a[href="mailto:support@refugesite.com"]').textContent, 'support@refugesite.com');
  });
});

