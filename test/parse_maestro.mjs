import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAllDocuments } from 'yaml';
import { hasDenylistedTerm, loadConfidentialDenylist } from './support/denylist.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const ACTIVE_DIR = join(ROOT, '.maestro');
const PENDING_DIR = join(ROOT, 'test/pending/maestro');
const confidentialDenylist = loadConfidentialDenylist();
if (confidentialDenylist.length === 0) {
  console.log('note: confidential partner denylist not configured; skipped private partner name checks in Maestro flows');
}

const ALLOWED_COMMANDS = new Set([
  'launchApp',
  'tapOn',
  'assertVisible',
  'assertNotVisible',
  'scrollUntilVisible',
  'openLink',
  'back',
  'evalScript',
  'runFlow',
  'extendedWaitUntil',
  'copyTextFrom',
  'takeScreenshot',
  'hideKeyboard',
  'pressKey',
]);

function walkYaml(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walkYaml(path, acc);
    else if (name.endsWith('.yaml') || name.endsWith('.yml')) acc.push(path);
  }
  return acc;
}

function commandName(step) {
  if (typeof step === 'string') return step;
  if (step && typeof step === 'object') return Object.keys(step)[0];
  return '';
}

function validateFlow(file, { pending }) {
  const source = readFileSync(file, 'utf8');
  const docs = parseAllDocuments(source);
  const errors = [];
  for (const doc of docs) {
    if (doc.errors.length) {
      errors.push(...doc.errors.map((err) => err.message));
    }
  }
  if (docs.length < 2) errors.push('expected a YAML header document and a command document separated by ---');
  const header = docs[0]?.toJSON() || {};
  const commands = docs[1]?.toJSON();
  if (!header.url || typeof header.url !== 'string') errors.push('web flow header must set url');
  if (pending) {
    const tags = header.tags || [];
    if (!tags.includes('pending')) errors.push('pending Maestro flows must include tags: [pending]');
  } else if ((header.tags || []).includes('pending')) {
    errors.push('active Maestro flows must not be tagged pending');
  }
  if (!Array.isArray(commands) || commands.length === 0) errors.push('flow must contain a command list');
  else {
    if (commandName(commands[0]) !== 'launchApp') errors.push('first command should be launchApp');
    for (const step of commands) {
      const name = commandName(step);
      if (!ALLOWED_COMMANDS.has(name)) errors.push(`unsupported or unknown Maestro command: ${name}`);
    }
  }
  if (confidentialDenylist.length > 0 && hasDenylistedTerm(source, confidentialDenylist)) errors.push('flow exposes a denylisted private partner or production community name');
  const emails = source.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
  const allowed = new Set(['sales@refugesite.com', 'support@refugesite.com']);
  for (const email of emails) {
    if (!allowed.has(email.toLowerCase())) errors.push(`flow contains an email address: ${email}`);
  }
  return errors;
}

const active = walkYaml(ACTIVE_DIR);
const pending = walkYaml(PENDING_DIR);
const failures = [];

if (active.length === 0) failures.push('no active .maestro YAML flows found');

for (const file of active) {
  const errors = validateFlow(file, { pending: false });
  for (const error of errors) failures.push(`${relative(ROOT, file)}: ${error}`);
}
for (const file of pending) {
  const errors = validateFlow(file, { pending: true });
  for (const error of errors) failures.push(`${relative(ROOT, file)}: ${error}`);
}

if (failures.length) {
  console.error(`Maestro parse failed ${failures.length} check(s):`);
  for (const failure of failures) console.error(` - ${failure}`);
  process.exit(1);
}

console.log(`maestro: parsed ${active.length} active flow(s) and ${pending.length} pending flow(s)`);
