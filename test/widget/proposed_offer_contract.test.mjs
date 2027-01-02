import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const offer = JSON.parse(fs.readFileSync(path.join('src', 'proposed_offer.json'), 'utf8'));

const requiredStrings = [
  'period',
  'priceLabel',
  'headline',
  'disclaimer',
  'comingSoonLabel',
  'pilotCtaLabel',
  'comingSoonSnackbar',
];

test('proposed_offer.json contract matches required types and internal consistency', () => {
  assert.strictEqual(typeof offer.monthlyPriceUsd, 'number');
  assert.strictEqual(typeof offer.isProposed, 'boolean');

  for (const key of requiredStrings) {
    assert.strictEqual(typeof offer[key], 'string', `${key} must be a string`);
    assert.ok(offer[key].length > 0, `${key} must be non-empty`);
  }

  for (const key of ['roadmapNow', 'roadmapSoon']) {
    assert.ok(Array.isArray(offer[key]) && offer[key].length > 0, `${key} must be non-empty array`);
    assert.ok(offer[key].every((item) => typeof item === 'string' && item.length > 0));
  }

  assert.strictEqual(offer.priceLabel, `$${offer.monthlyPriceUsd}/${offer.period}`);
  assert.ok(offer.headline.startsWith(offer.priceLabel));

  const upstreamPath = path.join(
    '..',
    'refuge-demo',
    'packages',
    'refuge_core',
    'generated',
    'proposed_offer.json',
  );
  if (fs.existsSync(upstreamPath)) {
    const upstream = JSON.parse(fs.readFileSync(upstreamPath, 'utf8'));
    assert.deepEqual(offer, upstream);
  }
});
