import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSite } from '../support/build_site.mjs';
import {
  compileDenylist,
  formatDenylistSkipNotice,
  hasDenylistedTerm,
  loadConfidentialDenylist,
} from '../support/denylist.mjs';
import { startStaticServer } from '../support/static_server.mjs';
import { SalesDemoSession } from '../support/session.mjs';
import { parse as parseYaml } from 'yaml';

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
    const status = session.document.querySelector('.js-playground-status');
    care.click();
    assert.equal(care.classList.contains('is-active'), true);
    assert.equal(care.getAttribute('aria-pressed'), 'true');
    assert.equal(care.textContent, 'Quiet care sent');
    assert.equal(status.textContent, 'Quiet care sent gently with zero noisy alerts.');
    care.click();
    assert.equal(care.classList.contains('is-active'), false);
    assert.equal(care.getAttribute('aria-pressed'), 'false');
    assert.equal(care.textContent, 'Send quiet care');
    assert.equal(status.textContent, 'Care reaction cleared.');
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
    assert.equal(toggle.textContent, 'Close');
    assert.equal(nav.classList.contains('is-open'), true);
    session.document.dispatchEvent(new session.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(toggle.textContent, 'Menu');
    assert.equal(nav.classList.contains('is-open'), false);
  });

  it('closes the mobile menu after a navigation link is chosen', async () => {
    await session.open('/pricing/');
    const toggle = session.document.querySelector('.js-nav-toggle');
    toggle.click();
    session.document.querySelector('#site-nav a[href="/roadmap/"]').click();
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  });

  it('requests a print-friendly one-page summary from the Pilots hub and resets after printing', async () => {
    await session.open('/pilot/');
    session.clickLabel('Print or save 1-page summary');
    assert.equal(session.document.body.classList.contains('print-summary-only'), true);
    assert.equal(session.window.__printCalled, true);
    session.window.dispatchEvent(new session.window.Event('afterprint'));
    assert.equal(session.document.body.classList.contains('print-summary-only'), false);
  });

  it('renders roadmap Now and Soon buckets unchanged from src/proposed_offer.json', async () => {
    const offer = JSON.parse(readFileSync(join(ROOT, 'src/proposed_offer.json'), 'utf8'));
    await session.open('/roadmap/');
    const nowItems = [...session.document.querySelectorAll('.col-now li')].map((el) => el.textContent.trim());
    const soonItems = [...session.document.querySelectorAll('.col-soon li')].map((el) => el.textContent.trim());
    assert.deepEqual(nowItems, offer.roadmapNow);
    assert.deepEqual(soonItems, offer.roadmapSoon);
  });

  it('loads confidential partner denylist from env or file without hardcoded literals', () => {
    assert.equal(loadConfidentialDenylist({}).length, 0);

    const fromEnv = loadConfidentialDenylist({
      CONFIDENTIAL_PARTNER_DENYLIST: 'AcmePrivatePartner, BetaHiddenOrg',
    });
    assert.equal(hasDenylistedTerm('Mentioning acmeprivatepartner here', fromEnv), true);
    assert.equal(hasDenylistedTerm('Mentioning AcmePrivatePartnerX here', fromEnv), false);
    assert.equal(hasDenylistedTerm('Public sample copy only', fromEnv), false);

    const fromJsonEnv = loadConfidentialDenylist({
      CONFIDENTIAL_PARTNER_DENYLIST: JSON.stringify(['Gamma Secret']),
    });
    assert.equal(hasDenylistedTerm('Welcome to Gamma Secret club', fromJsonEnv), true);

    const dir = mkdtempSync(join(tmpdir(), 'refuge-denylist-'));
    try {
      const file = join(dir, 'denylist.txt');
      writeFileSync(file, '# private config\nDeltaConfidential\n\nEpsilonPartner\n');
      const fromFile = loadConfidentialDenylist({ CONFIDENTIAL_PARTNER_DENYLIST_FILE: file });
      assert.equal(hasDenylistedTerm('Contains deltaconfidential token', fromFile), true);
      assert.equal(hasDenylistedTerm('Clean public text', fromFile), false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }

    assert.throws(
      () => loadConfidentialDenylist({ CONFIDENTIAL_PARTNER_DENYLIST_FILE: join(tmpdir(), 'does-not-exist-denylist.txt') }),
      /CONFIDENTIAL_PARTNER_DENYLIST_FILE does not exist/,
    );

    assert.throws(
      () => loadConfidentialDenylist({ CONFIDENTIAL_PARTNER_DENYLIST: '["SyntheticSecretName",]' }),
      (error) => {
        assert.match(error.message, /valid JSON array of strings/);
        assert.equal(error.message.includes('SyntheticSecretName'), false);
        assert.equal(error.cause, undefined);
        return true;
      },
    );

    assert.throws(
      () => loadConfidentialDenylist({ CONFIDENTIAL_PARTNER_DENYLIST: '[]' }),
      /produced no terms/,
    );

    assert.throws(
      () => loadConfidentialDenylist({ REQUIRE_CONFIDENTIAL_DENYLIST: '1' }),
      /REQUIRE_CONFIDENTIAL_DENYLIST/,
    );

    assert.equal(
      loadConfidentialDenylist({ REQUIRE_CONFIDENTIAL_DENYLIST: '0', CONFIDENTIAL_PARTNER_DENYLIST: '' }).length,
      0,
    );
    assert.match(formatDenylistSkipNotice({ GITHUB_ACTIONS: 'true' }), /^::warning::/);
    assert.match(formatDenylistSkipNotice({}), /^note: /);

    const requiredWithSecret = loadConfidentialDenylist({
      REQUIRE_CONFIDENTIAL_DENYLIST: '1',
      CONFIDENTIAL_PARTNER_DENYLIST: 'SyntheticRequiredPartner',
    });
    assert.equal(hasDenylistedTerm('Contains SyntheticRequiredPartner term', requiredWithSecret), true);

    for (const payload of [
      JSON.stringify([{ name: 'SyntheticSecretObj' }]),
      JSON.stringify(['ValidTerm', 12345]),
      JSON.stringify(['ValidTerm', null]),
      JSON.stringify(['ValidTerm', true]),
      JSON.stringify([['SyntheticNested']]),
      JSON.stringify(['ValidTerm', '']),
      JSON.stringify(['ValidTerm', '   ']),
      'ValidTerm, , OtherTerm',
      'ValidTerm,,OtherTerm',
    ]) {
      assert.throws(
        () => loadConfidentialDenylist({ CONFIDENTIAL_PARTNER_DENYLIST: payload }),
        (error) => {
          assert.match(error.message, /non-empty strings/);
          assert.equal(error.message.includes('Synthetic'), false);
          assert.equal(error.message.includes('ValidTerm'), false);
          assert.equal(error.message.includes('OtherTerm'), false);
          assert.equal(error.message.includes('12345'), false);
          return true;
        },
      );
    }

    for (const invalidList of [
      [{ secret: 'SyntheticDirectObj' }],
      ['ValidTerm', ''],
      ['ValidTerm', '   '],
    ]) {
      assert.throws(
        () => compileDenylist(invalidList),
        (error) => {
          assert.match(error.message, /non-empty strings/);
          assert.equal(error.message.includes('SyntheticDirectObj'), false);
          assert.equal(error.message.includes('ValidTerm'), false);
          return true;
        },
      );
    }
  });

  it('warns and skips on PR CI when secret is missing, fails closed on push/deploy, and passes when set', () => {
    const workflow = parseYaml(readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8'));
    const steps = workflow?.jobs?.verify?.steps || [];
    const checkStep = steps.find((step) => step.name === 'Check confidential denylist secret availability');
    const testStep = steps.find((step) => step.run === 'npm test');
    assert.ok(checkStep, 'ci.yml verify job must check confidential denylist availability');
    assert.ok(testStep, 'ci.yml verify job must have an npm test step');

    for (const step of [checkStep, testStep]) {
      assert.equal(step.env?.CONFIDENTIAL_PARTNER_DENYLIST, '${{ secrets.CONFIDENTIAL_PARTNER_DENYLIST }}');
      assert.match(
        String(step.env?.REQUIRE_CONFIDENTIAL_DENYLIST || ''),
        /github\.event_name != 'pull_request' && github\.event_name != 'pull_request_target'/,
      );
    }

    // Path 1: PR CI with missing/empty secret warns loudly and passes.
    const prMissing = spawnSync('bash', ['-e', '-c', checkStep.run], {
      encoding: 'utf8',
      env: { PATH: process.env.PATH, CONFIDENTIAL_PARTNER_DENYLIST: '', REQUIRE_CONFIDENTIAL_DENYLIST: '0' },
    });
    assert.equal(prMissing.status, 0);
    assert.match(prMissing.stdout, /::warning::.*CONFIDENTIAL_PARTNER_DENYLIST/);

    // Path 2: Push to main / deploy / release with missing/empty secret fails closed.
    const pushMissing = spawnSync('bash', ['-e', '-c', checkStep.run], {
      encoding: 'utf8',
      env: { PATH: process.env.PATH, CONFIDENTIAL_PARTNER_DENYLIST: '', REQUIRE_CONFIDENTIAL_DENYLIST: '1' },
    });
    assert.notEqual(pushMissing.status, 0);
    assert.match(pushMissing.stdout, /::error::.*CONFIDENTIAL_PARTNER_DENYLIST/);

    // Path 3: Secret present passes without warning.
    const secretPresent = spawnSync('bash', ['-e', '-c', checkStep.run], {
      encoding: 'utf8',
      env: {
        PATH: process.env.PATH,
        CONFIDENTIAL_PARTNER_DENYLIST: 'SyntheticCiPartner',
        REQUIRE_CONFIDENTIAL_DENYLIST: '1',
      },
    });
    assert.equal(secretPresent.status, 0);
    assert.equal(secretPresent.stdout.includes('::warning::'), false);
    assert.equal(secretPresent.stdout.includes('::error::'), false);
    assert.equal(secretPresent.stdout.includes('SyntheticCiPartner'), false);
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

