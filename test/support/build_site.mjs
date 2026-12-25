import { execSync } from 'node:child_process';
import {
  existsSync,
  linkSync,
  readFileSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

export function lockPath(root) {
  const key = createHash('sha1').update(root).digest('hex');
  return join(tmpdir(), `refuge-salesdemo-build-${key}.lock`);
}

export function processAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error?.code === 'EPERM';
  }
}

function wait(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function acquireLock(lock, timeoutMs = 30000) {
  const started = Date.now();
  const payload = String(process.pid);
  let attempt = 0;

  while (true) {
    const tmp = `${lock}.${process.pid}.${++attempt}.tmp`;
    writeFileSync(tmp, payload, { mode: 0o600 });
    try {
      linkSync(tmp, lock);
      return;
    } catch (error) {
      if (error?.code !== 'EEXIST') throw error;
      try {
        const raw = readFileSync(lock, 'utf8').trim();
        if (raw === '') {
          // Defense-in-depth for any external non-atomic lock writer: allow a brief grace window.
          const ageMs = Date.now() - statSync(lock).mtimeMs;
          if (ageMs > 2000) unlinkSync(lock);
        } else {
          const pid = Number(raw);
          if (!processAlive(pid)) unlinkSync(lock);
        }
      } catch {
        // Another waiter may already have replaced or removed the lock.
      }
      if (Date.now() - started > timeoutMs) {
        throw new Error('Timed out waiting to rebuild public/');
      }
      wait(50);
    } finally {
      try {
        unlinkSync(tmp);
      } catch {
        // Temp file may already be gone.
      }
    }
  }
}

export function buildSite(root, { env = process.env, runBuild } = {}) {
  if (env.REFUGE_SITE_PREBUILT === '1' && existsSync(join(root, 'public', 'index.html'))) {
    return false;
  }

  const lock = lockPath(root);
  acquireLock(lock);

  try {
    if (runBuild) {
      runBuild(root);
    } else {
      execSync('node build.mjs', { cwd: root, stdio: 'inherit' });
    }
    return true;
  } finally {
    try {
      unlinkSync(lock);
    } catch {
      // The lock may already be gone if the process is shutting down.
    }
  }
}
