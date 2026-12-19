import { execFileSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SKIP_DIRS = new Set(['.git', 'node_modules', 'public', '.dart_tool']);

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, acc);
    else acc.push(path);
  }
  return acc;
}

const files = walk(ROOT);
const jsFiles = files.filter((file) => file.endsWith('.js') || file.endsWith('.mjs'));
const failures = [];

for (const file of jsFiles) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (error) {
    failures.push(`${relative(ROOT, file)}: ${error.stderr?.toString() || error.message}`);
  }
}

function commandExists(command) {
  try {
    execFileSync(command, ['--version'], { stdio: 'pipe' });
    return true;
  } catch (error) {
    return error?.code !== 'ENOENT';
  }
}

if (commandExists('dart')) {
  try {
    execFileSync('dart', ['pub', 'get'], { cwd: join(ROOT, 'contact'), stdio: 'pipe' });
    execFileSync('dart', ['analyze', '--fatal-infos', '--fatal-warnings'], {
      cwd: join(ROOT, 'contact'),
      stdio: 'pipe',
    });
    console.log('analyze: contact/ dart analyze found no issues');
  } catch (error) {
    failures.push(`contact dart analyze: ${error.stdout?.toString() || ''} ${error.stderr?.toString() || error.message}`);
  }
} else {
  console.log('analyze: Dart SDK not installed; skipped contact/ dart analyze');
}

if (failures.length) {
  console.error(`analyze failed ${failures.length} check(s):`);
  for (const failure of failures) console.error(` - ${failure}`);
  process.exit(1);
}

console.log(`analyze: ${jsFiles.length} JavaScript files passed syntax checks`);
