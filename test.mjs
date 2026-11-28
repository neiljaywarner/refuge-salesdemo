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
  check(/Request early access/.test(html), `${name} page is missing the early-access heading`);
  check(/\$49\/mo/.test(html), `${name} page does not show the proposed $49/mo pilot`);
  check(/Nothing is for sale yet/i.test(html), `${name} page dropped "Nothing is for sale yet"`);
  check(/id="contact-soon"/.test(html), `${name} page is missing the coming-soon fallback`);
  check(/Contact is coming soon/i.test(html), `${name} page fallback is missing the coming-soon heading`);
  check(/js-contact-soon/.test(html), `${name} page fallback is missing the coming-soon control`);
  check(/mailto:sales@refugesite.com/.test(html), `${name} page is missing the sales address`);
  check(/mailto:support@refugesite.com/.test(html), `${name} page is missing the support address`);
  check(/for a pilot or pricing/i.test(html), `${name} page does not say sales@ is for a pilot or pricing`);
  check(/for help/i.test(html), `${name} page does not say support@ is for help`);
  check(/id="contact-form" hidden/.test(html), `${name} form is missing or visible before the backend is confirmed`);
  for (const field of ['name', 'role', 'community', 'email', 'contact_hp']) {
    check(html.includes(`name="${field}"`), `${name} form is missing the ${field} field`);
  }
  check(!/credit card|card number|\bcvc\b|\bcvv\b/i.test(html), `${name} page asks for payment details`);
  check(!/assets\/contact\.js/.test(html), `${name} page loads the Jaspr island on top of the static form`);
  check(!/was sent|message sent|successfully sent/i.test(html), `${name} page claims a message was sent`);
}

check(sitejs.includes('Contact is coming soon. Thanks for your interest!'), 'site.js is missing the coming-soon toast');
check(sitejs.includes('/api/contact'), 'site.js does not call the contact endpoint');
check(/delivered\s*===\s*true/.test(sitejs), 'site.js can show success without delivered === true');
check(/partial\s*===\s*true/.test(sitejs), 'site.js ignores a partial delivery');
check(sitejs.includes('filledMs'), 'site.js still measures fill time with the visitor clock');
check(!/shownAt/.test(sitejs), 'site.js still sends a wall-clock timestamp');
check(sitejs.includes('could not confirm whether that request was delivered'), 'site.js treats a lost response as proof that nothing was sent');
check(sitejs.includes('Nothing was sent'), 'site.js is missing the honest failure message');
check(/Request early access/.test(home), 'home is missing the early-access call to action');
check(/href="\/contact\/"/.test(home), 'home early-access call to action does not open /contact/');
check(/\$49\/mo/.test(home), 'home does not show the proposed $49/mo pilot');
check(!/Join the waitlist/.test(home), 'home still has a Join the waitlist CTA');
check(!/js-contact-soon/.test(home), 'home still intercepts the primary call to action with the coming-soon toast');
check(/noindex/.test(home) && /Demo, not live yet/.test(home), 'home lost noindex or the demo banner');
check(/mailto:sales@refugesite.com/.test(home) && /mailto:support@refugesite.com/.test(home), 'home footer is missing the role addresses');

const pricingCta = pricing.slice(pricing.lastIndexOf('class="center"'));
check(/Request early access/.test(pricingCta) && /href="\/contact\/"/.test(pricingCta), 'pricing call to action is not the early-access form');
for (const file of htmlFiles.filter((p) => p.includes('/products/') && p.endsWith('.html'))) {
  if (file.endsWith('/products/index.html')) continue;
  const html = read(file);
  check(/Request early access/.test(html) && /href="\/contact\/"/.test(html), `${file} is missing the early-access call to action`);
}

const readme = existsSync('README.md') ? read('README.md') : '';
const compose = existsSync('deploy/compose.yaml') ? read('deploy/compose.yaml') : '';
const caddy = existsSync('deploy/Caddyfile') ? read('deploy/Caddyfile') : '';
const deploySh = existsSync('deploy/deploy.sh') ? read('deploy/deploy.sh') : '';
const envExample = existsSync('deploy/.env.example') ? read('deploy/.env.example') : '';
const dart = existsSync('contact/lib/main.dart') ? read('contact/lib/main.dart') : '';
check(envExample.length > 0, 'deploy/.env.example is missing');
check(/CONTACT_WEBHOOK_URL/.test(readme) && /CONTACT_TO/.test(readme), 'README does not document the delivery settings');
check(readme.includes('docs/early-access-plain-language.md'), 'README does not link the plain-language early-access note');
check(readme.includes('docs/early-access.md'), 'README does not link the technical early-access note');
check(existsSync('docs/early-access-plain-language.md') && existsSync('docs/early-access.md'), 'early-access docs are missing');
check(existsSync('maestro/flows/coming-soon.yaml') && existsSync('maestro/flows/success.yaml') && existsSync('maestro/flows/honeypot.yaml') && existsSync('maestro/flows/min-fill.yaml') && existsSync('maestro/flows/failure.yaml') && existsSync('maestro/run.sh'), 'Maestro visitor flows are missing');
check(existsSync('.github/workflows/contact-form.yml'), 'contact form workflow is missing');
check(/Coming soon/.test(readme), 'README drops the coming-soon fallback');
check(/Request early access/.test(readme), 'README does not describe the early-access form');
check(compose.includes('contact.mjs') && compose.includes('CONTACT_WEBHOOK_URL') && compose.includes('CONTACT_TO'), 'compose does not run the contact endpoint with env-configured delivery');
check(caddy.includes('/api'), 'Caddy does not route /api to the contact endpoint');
check(deploySh.includes('contact.mjs'), 'deploy.sh does not upload the contact endpoint');
check(/force-recreate/.test(deploySh) && /--no-deps contact/.test(deploySh), 'deploy.sh does not reload the contact process after updating contact.mjs');
check(/CONTACT_WEBHOOK_URL/.test(envExample) && /CONTACT_TO/.test(envExample) && /RESEND_API_KEY/.test(envExample), '.env.example is missing delivery settings');
check(dart.includes('contact-form'), 'Jaspr island can replace the static early-access form');
check(read('.gitignore').includes('deploy/.env'), '.gitignore does not ignore the server env file');

const extraSources = [];
const walkText = (dir) => {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    if (name === 'results' || name === 'node_modules') continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walkText(p);
    else if (/\.(md|yaml|yml|mjs|sh)$/.test(name)) extraSources.push(p);
  }
};
walkText('docs');
walkText('maestro');
walkText('.github');

const clientSources = [
  ...htmlFiles,
  'src/site.js',
  'src/style.css',
  'build.mjs',
  'contact/lib/main.dart',
  'server/contact.mjs',
  'README.md',
  'deploy/compose.yaml',
  'deploy/Caddyfile',
  'deploy/deploy.sh',
  'deploy/.env.example',
  ...extraSources,
];
for (const file of clientSources) {
  if (!existsSync(file)) {
    check(false, `${file} is missing`);
    continue;
  }
  const text = read(file);
  const roleAddresses = new Set(['sales@refugesite.com', 'support@refugesite.com']);
  const skipsMailtoScan = file.startsWith('maestro/') || file.endsWith('.test.mjs') || file === 'test.mjs';
  if (!skipsMailtoScan) {
    const mailtos = text.match(/mailto:[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
    const unexpected = mailtos.filter((link) => !roleAddresses.has(link.slice('mailto:'.length).toLowerCase()));
    check(unexpected.length === 0, `${file} has a mailto link that is not a role address: ${unexpected.join(', ')}`);
  }
  // example.com is a test fixture. sales@ and support@ are public role addresses.
  // Any other address, including a personal inbox, is not allowed.
  const emails = text.match(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi) || [];
  const publicEmails = emails.filter((e) => !e.endsWith('.svg') && !e.includes('example.com') && !roleAddresses.has(e.toLowerCase()));
  check(publicEmails.length === 0, `${file} exposes an address that is not a role address: ${publicEmails.join(', ')}`);
}

try {
  const { runContactTests } = await import('./server/contact.test.mjs');
  await runContactTests(check);
} catch (error) {
  check(false, `contact server tests did not run: ${error.message}`);
}

if (failures.length) {
  console.error(`FAILED ${failures.length} check(s):`);
  for (const f of failures) console.error(' - ' + f);
  process.exit(1);
}
console.log('ok: pricing, roadmap, waitlist, toast, noindex, and no public email');
