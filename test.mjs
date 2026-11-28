// Rebuilds public/ and checks the pricing, contact, and roadmap guarantees.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

execSync('node build.mjs', { stdio: 'inherit' });

const read = (path) => readFileSync(path, 'utf8');
const failures = [];
const check = (cond, msg) => { if (!cond) failures.push(msg); };

const walk = (dir, acc = []) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, acc);
    else acc.push(p);
  }
  return acc;
};

const pricing = read('public/pricing/index.html');
const roadmap = read('public/roadmap/index.html');
const contact = read('public/contact/index.html');
const waitlist = read('public/waitlist/index.html');
const home = read('public/index.html');
const sitejs = read('public/assets/site.js');
const htmlFiles = walk('public').filter((p) => p.endsWith('.html') || p.endsWith('.js') || p.endsWith('.css') || p.endsWith('.txt'));

check(!/Pricing TBD/i.test(pricing), 'pricing page still says Pricing TBD');
check(!/>Coming soon<\/p>/.test(pricing) && !/aria-label="Price: coming soon"/.test(pricing), 'pricing cards still show Coming soon as the price');
check(/\$49\/mo/.test(pricing), 'pricing page is missing $49/mo');
check(/proposed price/i.test(pricing), 'pricing page is missing "proposed price"');
check(/ministries and communities/i.test(pricing), 'pricing page does not mention ministries and communities');
check(/Nothing is for sale yet/i.test(pricing), 'pricing page is missing "Nothing is for sale yet"');
check(/pricing may change/i.test(pricing), 'pricing page is missing "pricing may change"');
check(/noindex/.test(pricing) && /Demo, not live yet/.test(pricing), 'pricing page lost noindex or the demo banner');

const nowCol = roadmap.match(/class="card col-now"[\s\S]*?<\/article>/);
const soonCol = roadmap.match(/class="card col-soon"[\s\S]*?<\/article>/);
check(!!nowCol, 'could not find the Now column');
check(!!soonCol, 'could not find the Soon column');
if (nowCol) {
  check(!/direct messages/i.test(nowCol[0]), 'Now column still mentions direct messages');
  check(!/\bevents\b/i.test(nowCol[0]), 'Now column still mentions events');
  check(!/group video/i.test(nowCol[0]), 'Now column still mentions group video');
  check(!/being tested with a real community/i.test(nowCol[0]), 'Now column still claims a real-community video test');
}
if (soonCol) {
  check(/direct messages/i.test(soonCol[0]), 'Soon column is missing direct messages');
  check(/\bevents\b/i.test(soonCol[0]), 'Soon column is missing events');
  check(/group video/i.test(soonCol[0]), 'Soon column is missing group video');
  check(!/being tested with a real community/i.test(soonCol[0]), 'Soon column still claims a real-community video test');
}

check(/messages, events, and group video are coming soon/i.test(home), 'home hero does not mark messages, events, and group video as coming soon');
check(/Spaces and a feed are in the live demo now/i.test(home), 'home hero does not say spaces and a feed are in the live demo now');
check(/Events \(coming soon\)/.test(pricing), 'pricing Starter tier does not mark events as coming soon');
check(/Direct messages \(coming soon\)/.test(pricing), 'pricing Starter tier does not mark direct messages as coming soon');
check(/Group video and guest links \(coming soon\)/.test(pricing), 'pricing Community tier does not mark group video as coming soon');

check(existsSync('public/waitlist/index.html'), 'public/waitlist/index.html was not built');
for (const [name, html] of [['contact', contact], ['waitlist', waitlist]]) {
  check(/Contact is coming soon/i.test(html), `${name} page is missing the coming-soon heading`);
  check(/js-contact-soon/.test(html), `${name} page is missing the coming-soon CTA class`);
  check(/no email address is listed/i.test(html), `${name} page is missing the no-email note`);
  check(!/Send \(demo\)/.test(html), `${name} page still has a Send (demo) button`);
  check(!/nothing was sent or saved/i.test(html), `${name} page still implies a send was attempted`);
}

check(sitejs.includes('Contact is coming soon. Thanks for your interest!'), 'site.js is missing the toast message');
check(/js-contact-soon/.test(home), 'home is missing the coming-soon CTA class');
check(!/Join the waitlist/.test(home), 'home still has a Join the waitlist CTA');
check(/href="\/waitlist\/"/.test(home), 'home coming-soon CTA does not point at /waitlist/');
check(/noindex/.test(home) && /Demo, not live yet/.test(home), 'home lost noindex or the demo banner');

for (const file of htmlFiles) {
  const text = read(file);
  check(!/mailto:/i.test(text), `${file} exposes a mailto: link`);
  // Ignore the $49/mo "per community" copy and GitHub issue URLs; flag obvious address-like emails.
  const emails = text.match(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi) || [];
  const publicEmails = emails.filter((e) => !e.endsWith('.svg') && !e.includes('example.com'));
  check(publicEmails.length === 0, `${file} exposes a public email: ${publicEmails.join(', ')}`);
}

if (failures.length) {
  console.error(`FAILED ${failures.length} check(s):`);
  for (const f of failures) console.error(' - ' + f);
  process.exit(1);
}
console.log('ok: pricing, roadmap, waitlist, toast, noindex, and no public email');
