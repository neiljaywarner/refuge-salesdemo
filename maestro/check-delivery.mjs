// Confirms a visitor submission reached the webhook stand-in, the Resend stand-in,
// and submissions.jsonl, and that the destination never reached the browser.
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const results = join(root, 'maestro', 'results');
const destination = process.env.CONTACT_TO || '';
const topic = process.env.WEBHOOK_TOPIC || '';
const reply = 'ada@example.com';
const failures = [];
const check = (cond, msg) => { if (!cond) failures.push(msg); };

const captured = (await readFile(join(results, 'captured.jsonl'), 'utf8')).trim().split('\n').filter(Boolean).map((line) => JSON.parse(line));
const hooks = captured.filter((row) => row.kind === 'webhook');
const mails = captured.filter((row) => row.kind === 'resend');
check(hooks.length === 1, `expected 1 webhook delivery, got ${hooks.length}`);
check(mails.length === 1, `expected 1 email delivery, got ${mails.length}`);

const hookBody = hooks[0] ? hooks[0].body : '';
for (const field of ['Ada Organizer', 'Pastor', 'Test Community', reply, 'Refuge early-access request']) {
  check(hookBody.includes(field), `webhook payload is missing ${field}`);
}
check(hookBody.includes('"text"') && hookBody.includes('"content"'), 'webhook payload is missing Slack text and Discord content');
check(!hookBody.includes(destination), 'webhook payload contains the destination inbox');
check(!hookBody.includes(topic), 'webhook payload contains the topic secret');

const mail = mails[0] ? JSON.parse(mails[0].body) : {};
check(mails[0] && mails[0].authPresent === true, 'email API call did not send a server-side credential');
check(Array.isArray(mail.to) && mail.to[0] === destination, 'email API did not use the server-side destination');
check(mail.reply_to === reply, 'email reply-to is not the visitor address');
check(typeof mail.text === 'string' && mail.text.includes('Test Community') && mail.text.includes(reply), 'email body is missing the request');
check(!JSON.stringify(mail).includes(topic), 'email body contains the topic secret');

const stored = await readFile(join(results, 'submissions.jsonl'), 'utf8');
check(stored.includes(reply) && stored.includes('Test Community') && stored.includes('Ada Organizer'), 'submissions.jsonl is missing the request');
check(stored.includes('webhook') && stored.includes('resend'), 'submissions.jsonl does not list both accepted channels');
check(!stored.includes(destination), 'submissions.jsonl contains the destination inbox');
check(!stored.includes(topic), 'submissions.jsonl contains the topic secret');

const roleAddresses = new Set(['sales@refugesite.com', 'support@refugesite.com']);
const pages = ['/contact/', '/waitlist/', '/assets/site.js', '/api/contact'];
for (const path of pages) {
  const res = await fetch(`http://127.0.0.1:4174${path}`);
  const text = await res.text();
  check(res.ok, `${path} was not served`);
  check(!text.includes(destination), `${path} contains the destination inbox`);
  check(!text.includes(topic), `${path} contains the topic secret`);
  check(!text.includes('re_test_key'), `${path} contains the email API key`);
  const mailtos = [...text.matchAll(/mailto:([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/gi)].map((match) => match[1].toLowerCase());
  if (path.endsWith('.js') || path.startsWith('/api/')) {
    check(mailtos.length === 0, `${path} contains a mailto link`);
  } else {
    check(text.includes('mailto:sales@refugesite.com'), `${path} is missing the sales address`);
    check(text.includes('mailto:support@refugesite.com'), `${path} is missing the support address`);
    const unexpected = mailtos.filter((addr) => !roleAddresses.has(addr));
    check(unexpected.length === 0, `${path} has a mailto that is not a role address: ${unexpected.join(', ')}`);
  }
}

const redactedHook = hookBody
  .split(destination).join('[destination]')
  .split(topic).join('[topic]');
const redactedMail = {
  to: '[CONTACT_TO on the server]',
  reply_to: mail.reply_to || '',
  subject: mail.subject || '',
  text: typeof mail.text === 'string' ? mail.text.split(destination).join('[destination]') : '',
  authorization: 'present, not stored',
};
const report = [
  '# Captured early-access delivery (redacted)',
  '',
  'The destination inbox and webhook topic were checked against the page, client JavaScript, and `/api/contact`. They were absent. The API credential was present on the email request and is not copied here.',
  '',
  '## Webhook body',
  '',
  '```json',
  redactedHook,
  '```',
  '',
  '## Email API body',
  '',
  '```json',
  JSON.stringify(redactedMail, null, 2),
  '```',
  '',
  '## submissions.jsonl',
  '',
  'One line was appended on the server. It contains the visitor reply address and the channels that accepted the request. It does not contain the destination inbox.',
  '',
].join('\n');
await (await import('node:fs/promises')).writeFile(join(results, 'payloads-redacted.md'), report);

if (failures.length) {
  console.error(`DELIVERY CHECK FAILED ${failures.length}`);
  for (const failure of failures) console.error(` - ${failure}`);
  process.exit(1);
}
console.log('delivery check ok: webhook, email stand-in, submissions.jsonl; destination absent from the browser');
