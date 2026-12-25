import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { buildSite, lockPath, processAlive } from '../support/build_site.mjs';

test('buildSite skips rebuild when REFUGE_SITE_PREBUILT=1 and public/index.html exists (#40)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'refuge-salesdemo-prebuilt-'));
  try {
    mkdirSync(join(dir, 'public'), { recursive: true });
    writeFileSync(join(dir, 'public', 'index.html'), '<!doctype html><title>ok</title>');

    let calls = 0;
    const rebuilt = buildSite(dir, {
      env: { REFUGE_SITE_PREBUILT: '1' },
      runBuild: () => {
        calls++;
      },
    });

    assert.equal(rebuilt, false);
    assert.equal(calls, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('buildSite cleans up stale dead-PID lockfile and releases atomic lock after build (#40)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'refuge-salesdemo-lock-'));
  const lock = lockPath(dir);
  try {
    // Seed a stale lockfile pointing at an impossible dead PID.
    writeFileSync(lock, '999999999');
    assert.equal(processAlive(999999999), false);
    assert.equal(processAlive(process.pid), true);

    let calls = 0;
    const rebuilt = buildSite(dir, {
      env: {},
      runBuild: () => {
        calls++;
      },
    });

    assert.equal(rebuilt, true);
    assert.equal(calls, 1);
    assert.equal(existsSync(lock), false);
  } finally {
    rmSync(lock, { force: true });
    rmSync(dir, { recursive: true, force: true });
  }
});
