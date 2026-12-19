import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { parseFeature, isPending } from './bdd/gherkin.mjs';
import { createSteps, runStep } from './bdd/steps.mjs';
import { startStaticServer } from './support/static_server.mjs';
import { createMockContactApi } from './support/contact_api.mjs';
import { SalesDemoSession } from './support/session.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FEATURE_ROOT = join(ROOT, 'test/features');

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, acc);
    else if (name.endsWith('.feature')) acc.push(path);
  }
  return acc;
}

execSync('node build.mjs', { cwd: ROOT, stdio: 'inherit' });

const files = walk(FEATURE_ROOT).sort();
if (files.length === 0) {
  console.error('No Gherkin feature files found under test/features');
  process.exit(1);
}

const server = await startStaticServer(join(ROOT, 'public'));
const enabledServer = await startStaticServer(join(ROOT, 'public'), {
  contactApi: createMockContactApi({ enabled: true, delivered: true }),
});
const session = new SalesDemoSession(server.origin);
session.defaultOrigin = server.origin;
session.enabledOrigin = enabledServer.origin;
const steps = createSteps();

let passed = 0;
let failed = 0;
let skipped = 0;
const failures = [];

try {
  for (const file of files) {
    const feature = parseFeature(readFileSync(file, 'utf8'), relative(ROOT, file));
    console.log(`Feature: ${feature.name}`);
    for (const scenario of feature.scenarios) {
      if (isPending(feature, scenario)) {
        skipped += 1;
        console.log(`  - SKIP ${scenario.name} (pending)`);
        continue;
      }
      try {
        session.origin = session.defaultOrigin;
        for (const step of [...feature.background, ...scenario.steps]) {
          await runStep(steps, session, step);
        }
        passed += 1;
        console.log(`  - PASS ${scenario.name}`);
      } catch (error) {
        failed += 1;
        const message = error instanceof Error ? error.message : String(error);
        failures.push(`${feature.filename} :: ${scenario.name}: ${message}`);
        console.log(`  - FAIL ${scenario.name}`);
        console.log(`    ${message}`);
      }
    }
  }
} finally {
  session.close();
  await server.close();
  await enabledServer.close();
}

console.log(`\nBDD results: ${passed} passed, ${failed} failed, ${skipped} pending`);
if (failed) {
  for (const failure of failures) console.error(` - ${failure}`);
  process.exit(1);
}
