import assert from 'node:assert/strict';
import { isVisible, pathForPage } from '../support/session.mjs';

function define(steps, pattern, handler) {
  steps.push({ pattern, handler });
}

export function createSteps() {
  const steps = [];

  define(steps, /^I open the sales demo (.+) page$/, async (session, page) => {
    await session.open(pathForPage(page));
  });

  define(steps, /^I open the path "([^"]+)"$/, async (session, path) => {
    await session.open(path);
  });

  define(steps, /^I click "([^"]+)"$/, async (session, label) => {
    session.clickLabel(label);
  });

  define(steps, /^I follow "([^"]+)"$/, async (session, label) => {
    await session.follow(label);
  });

  define(steps, /^I press Escape$/, async (session) => {
    session.document.dispatchEvent(new session.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  });

  define(steps, /^I open the mobile menu$/, async (session) => {
    const toggle = session.document.querySelector('.js-nav-toggle');
    assert.ok(toggle, 'Missing mobile menu button');
    toggle.click();
  });

  define(steps, /^I should see "([^"]+)"$/, async (session, text) => {
    assert.equal(session.sees(text), true, `Expected to see "${text}" on ${session.window.location.pathname}`);
  });

  define(steps, /^I should not see "([^"]+)"$/, async (session, text) => {
    assert.equal(session.sees(text), false, `Did not expect to see "${text}" on ${session.window.location.pathname}`);
  });

  define(steps, /^I should see a link "([^"]+)" pointing to "([^"]+)"$/, async (session, label, href) => {
    const link = session.linkByText(label);
    assert.ok(link, `Missing link "${label}"`);
    assert.equal(link.getAttribute('href'), href);
  });

  define(steps, /^the Music Club section should have no live demo link$/, async (session) => {
    const section = session.document.getElementById('music');
    assert.ok(section, 'Missing Music Club section');
    const links = [...section.querySelectorAll('a[href]')];
    for (const link of links) {
      const href = link.getAttribute('href') || '';
      assert.equal(/^https?:\/\//.test(href), false, `Music Club section should not include a live demo link: ${href}`);
    }
  });

  define(steps, /^the page title should include "([^"]+)"$/, async (session, text) => {
    assert.match(session.document.title, new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  });

  define(steps, /^the "([^"]+)" theme should be selected$/, async (session, label) => {
    const button = session.findClickable(label);
    assert.ok(button, `Missing theme button "${label}"`);
    assert.equal(button.getAttribute('aria-pressed'), 'true');
    const slug = button.getAttribute('data-theme');
    const playground = session.document.querySelector('.js-palette-playground');
    assert.ok(playground.classList.contains(`theme-${slug}`), `Playground is not using theme-${slug}`);
  });

  define(steps, /^the "([^"]+)" theme should not be selected$/, async (session, label) => {
    const button = [...session.document.querySelectorAll('.js-theme-btn')].find((el) => el.textContent.trim() === label);
    assert.ok(button, `Missing theme button "${label}"`);
    assert.equal(button.getAttribute('aria-pressed'), 'false');
  });

  define(steps, /^the "([^"]+)" intent should be selected$/, async (session, label) => {
    const button = [...session.document.querySelectorAll('.js-intent-btn')].find((el) => el.textContent.trim() === label);
    assert.ok(button, `Missing intent button "${label}"`);
    assert.equal(button.getAttribute('aria-pressed'), 'true');
    const intent = button.getAttribute('data-intent');
    const panel = session.document.querySelector(`[data-intent-panel="${intent}"]`);
    assert.equal(panel.hidden, false);
    assert.equal(isVisible(panel), true);
  });

  define(steps, /^the coming-soon toast should be visible$/, async (session) => {
    const toast = session.document.getElementById('site-toast');
    assert.ok(toast);
    assert.equal(toast.classList.contains('is-visible'), true);
    assert.equal(toast.getAttribute('role'), 'status');
    assert.equal(toast.getAttribute('aria-live'), 'polite');
    assert.equal(toast.textContent, 'Contact is coming soon. Thanks for your interest!');
  });

  define(steps, /^the main navigation should mark "([^"]+)" as the current page$/, async (session, label) => {
    const current = session.document.querySelector('#site-nav a[aria-current="page"]');
    assert.ok(current, 'No current nav item');
    assert.equal(current.textContent.trim(), label);
  });

  define(steps, /^the mobile menu button should be collapsed$/, async (session) => {
    const toggle = session.document.querySelector('.js-nav-toggle');
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(toggle.getAttribute('aria-controls'), 'site-nav');
    assert.equal(toggle.textContent.trim(), 'Menu');
  });

  define(steps, /^the mobile menu should be open$/, async (session) => {
    const toggle = session.document.querySelector('.js-nav-toggle');
    const nav = session.document.getElementById('site-nav');
    assert.equal(toggle.getAttribute('aria-expanded'), 'true');
    assert.equal(toggle.textContent.trim(), 'Close');
    assert.equal(nav.classList.contains('is-open'), true);
  });

  define(steps, /^every content image should have descriptive alternative text$/, async (session) => {
    const images = [...session.document.querySelectorAll('img')];
    assert.ok(images.length > 0, 'Expected at least one image');
    for (const img of images) {
      const alt = (img.getAttribute('alt') || '').trim();
      assert.ok(alt.length >= 15, `Image ${img.getAttribute('src')} needs descriptive alt text`);
    }
  });

  define(steps, /^the playground status should be announced politely$/, async (session) => {
    const status = session.document.querySelector('.js-playground-status');
    assert.ok(status);
    assert.equal(status.getAttribute('role'), 'status');
    assert.equal(status.getAttribute('aria-live'), 'polite');
  });

  define(steps, /^the skip link should target the main content$/, async (session) => {
    const skip = session.document.querySelector('a.skip');
    assert.ok(skip);
    assert.equal(skip.getAttribute('href'), '#main');
    assert.ok(session.document.getElementById('main'));
  });

  define(steps, /^the page should be marked noindex$/, async (session) => {
    const robots = session.document.querySelector('meta[name="robots"]');
    assert.ok(robots);
    assert.match(robots.getAttribute('content') || '', /noindex/);
  });

  define(steps, /^the print summary control should request a print-friendly handout$/, async (session) => {
    session.clickLabel('Print or save 1-page summary');
    assert.equal(session.document.body.classList.contains('print-summary-only'), true);
    assert.equal(session.window.__printCalled, true);
  });

  define(steps, /^the early-access form is enabled$/, async (session) => {
    session.origin = session.enabledOrigin;
  });

  define(steps, /^the early-access form should not be rendered$/, async (session) => {
    const form = session.document.getElementById('contact-form') || session.document.querySelector('form');
    const soon = session.document.getElementById('contact-soon');
    assert.equal(form, null, 'Expected no contact form to render');
    assert.ok(soon, 'Missing email CTA card');
    assert.equal(soon.hidden, false);
    assert.equal(session.sees('Role or interest'), false);
  });

  define(steps, /^the site toast should be a polite live region$/, async (session) => {
    const toast = session.document.getElementById('site-toast');
    assert.ok(toast);
    assert.equal(toast.getAttribute('role'), 'status');
    assert.equal(toast.getAttribute('aria-live'), 'polite');
  });

  define(steps, /^the early-access form should be visible$/, async (session) => {
    await session.waitForContactForm();
    assert.equal(session.sees('Role or interest'), true);
    assert.equal(session.sees('Reply email'), true);
  });

  define(steps, /^I fill the early-access form with a fictional study group$/, async (session) => {
    await session.waitForContactForm();
    session.fillField('contact-name', 'Alex Rivera');
    session.fillField('contact-role', 'Study circle organizer');
    session.fillField('contact-community', 'Oak Park Study Circle');
    session.fillField('contact-email', 'person@example.com');
  });

  define(steps, /^I submit the early-access form$/, async (session) => {
    await session.waitForContactForm();
    session.submitContactForm();
  });

  define(steps, /^I should eventually see "([^"]+)"$/, async (session, text) => {
    await session.waitForText(text);
  });

  define(steps, /^the page should list only the role email addresses$/, async (session) => {
    const text = session.visibleText();
    const emails = text.match(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi) || [];
    const allowed = new Set(['sales@refugesite.com', 'support@refugesite.com']);
    assert.ok(emails.includes('sales@refugesite.com'), 'Missing sales role address');
    assert.ok(emails.includes('support@refugesite.com'), 'Missing support role address');
    for (const email of emails) {
      assert.equal(allowed.has(email.toLowerCase()), true, `Unexpected email address ${email}`);
    }
  });

  return steps;
}

export async function runStep(steps, session, step) {
  for (const candidate of steps) {
    const match = step.text.match(candidate.pattern);
    if (!match) continue;
    await candidate.handler(session, ...match.slice(1));
    return;
  }
  throw new Error(`Undefined step: ${step.keyword} ${step.text}`);
}
