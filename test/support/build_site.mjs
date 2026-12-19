import { execSync } from 'node:child_process';
import { closeSync, openSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

function lockPath(root) {
  const key = createHash('sha1').update(root).digest('hex');
  return join(tmpdir(), `refuge-salesdemo-build-${key}.lock`);
}

function processAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function wait(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

export function buildSite(root) {
  const lock = lockPath(root);
  const started = Date.now();
  while (true) {
    try {
      const fd = openSync(lock, 'wx');
      writeFileSync(fd, String(process.pid));
      closeSync(fd);
      break;
    } catch (error) {
      if (error?.code !== 'EEXIST') throw error;
      try {
        const pid = Number(readFileSync(lock, 'utf8'));
        if (!processAlive(pid)) unlinkSync(lock);
      } catch {
        // Another waiter may already have replaced or removed the lock.
      }
      if (Date.now() - started > 30000) {
        throw new Error('Timed out waiting to rebuild public/');
      }
      wait(50);
    }
  }

  try {
    execSync('node build.mjs', { cwd: root, stdio: 'inherit' });
  } finally {
    try {
      unlinkSync(lock);
    } catch {
      // The lock may already be gone if the process is shutting down.
    }
  }
}
