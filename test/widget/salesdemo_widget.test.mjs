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

  it('shows the coming-soon toast without navigating away or claiming a send', async () => {
    await session.open('/');
    const cta = session.document.querySelector('.js-contact-soon');
    const event = new session.window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
    cta.dispatchEvent(event);
    const toast = session.document.getElementById('site-toast');
    assert.equal(event.defaultPrevented, true);
    assert.equal(toast.classList.contains('is-visible'), true);
    assert.equal(toast.textContent, 'Contact is coming soon. Thanks for your interest!');
    assert.equal(session.window.location.pathname, '/');
  });

  it('does not swallow modified clicks on the coming-soon control', async () => {
    await session.open('/');
    const cta = session.document.querySelector('.js-contact-soon');
    const event = new session.window.MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true, button: 0 });
    cta.dispatchEvent(event);
    assert.equal(event.defaultPrevented, false);
    assert.equal(session.document.getElementById('site-toast').classList.contains('is-visible'), false);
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

  it('keeps Refuge branding, skip link, and noindex on the contact coming-soon card', async () => {
    await session.open('/contact/');
    assert.equal(session.document.querySelector('.brand span').textContent, 'Refuge');
    assert.equal(session.document.querySelector('a.skip').getAttribute('href'), '#main');
    assert.match(session.document.querySelector('meta[name="robots"]').getAttribute('content'), /noindex/);
    assert.equal(session.document.getElementById('contact-form').hidden, true);
    assert.equal(session.document.querySelector('a[href="mailto:sales@refugesite.com"]').textContent, 'sales@refugesite.com');
    assert.equal(session.document.querySelector('a[href="mailto:support@refugesite.com"]').textContent, 'support@refugesite.com');
  });
});

