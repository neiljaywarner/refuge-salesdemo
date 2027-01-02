// Rebuilds public/ and checks pricing, honesty, roadmap, and clarity guarantees.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { formatDenylistSkipNotice, hasDenylistedTerm, loadConfidentialDenylist } from './test/support/denylist.mjs';

execSync('node build.mjs', { stdio: 'inherit' });

const read = (path) => readFileSync(path, 'utf8');
const confidentialDenylist = loadConfidentialDenylist();
if (confidentialDenylist.length === 0) {
  console.log(formatDenylistSkipNotice());
}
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

const offer = JSON.parse(read('src/proposed_offer.json'));
const pricing = read('public/pricing/index.html');
const roadmap = read('public/roadmap/index.html');
const contact = read('public/contact/index.html');
const waitlist = read('public/waitlist/index.html');
const home = read('public/index.html');
const useCases = read('public/use-cases/index.html');
const compare = read('public/compare/index.html');
const sitejs = read('public/assets/site.js');
const styleCss = read('public/assets/style.css');
const build = read('build.mjs');
const publicFiles = walk('public').filter((p) => p.endsWith('.html') || p.endsWith('.js') || p.endsWith('.css') || p.endsWith('.txt'));
const htmlOnlyFiles = walk('public').filter((p) => p.endsWith('.html'));

check(offer.monthlyPriceUsd === 49 && offer.priceLabel === '$49/mo', 'proposed_offer.json price is not $49/mo');
check(offer.isProposed === true, 'proposed_offer.json is not marked proposed');
check(offer.headline === '$49/mo (proposed) for a community or group.', 'proposed_offer.json headline drifted');
check(offer.disclaimer === 'Nothing is for sale yet, and pricing may change.', 'proposed_offer.json disclaimer drifted');
check(offer.comingSoonLabel === 'Coming soon', 'proposed_offer.json coming soon label drifted');
check(offer.pilotCtaLabel === 'Start a pilot (Coming soon)', 'proposed_offer.json pilot label drifted');
check(offer.comingSoonSnackbar === 'Contact is coming soon. Thanks for your interest!', 'proposed_offer.json snackbar drifted');
check(JSON.stringify(offer.roadmapNow) === JSON.stringify(['Spaces', 'Feed']), 'proposed_offer.json Now bucket drifted');
check(JSON.stringify(offer.roadmapSoon) === JSON.stringify(['Direct messages', 'Events']), 'proposed_offer.json Soon bucket drifted');
check(build.includes('src/proposed_offer.json'), 'build.mjs does not read src/proposed_offer.json');
check(!build.includes(offer.comingSoonSnackbar), 'build.mjs hardcodes the snackbar instead of reading the JSON');
check(!build.includes(offer.disclaimer), 'build.mjs hardcodes the disclaimer instead of reading the JSON');
check(!read('src/site.js').includes(offer.comingSoonSnackbar), 'src/site.js hardcodes the snackbar instead of reading data-message');

check(!/Pricing TBD/i.test(pricing), 'pricing page still says Pricing TBD');
check(!/Pricing \(TBD\)/i.test(pricing), 'pricing title or page still says Pricing (TBD)');
check(!/>Coming soon<\/p>/.test(pricing) && !/aria-label="Price: coming soon"/.test(pricing), 'pricing cards still show Coming soon as the price');
check(pricing.includes(offer.priceLabel), 'pricing page is missing the JSON price label');
check(pricing.includes(offer.headline), 'pricing page is missing the JSON headline');
check(pricing.includes(offer.disclaimer), 'pricing page is missing the JSON disclaimer');
check(/\$49\/mo/.test(pricing), 'pricing page is missing $49/mo');
check(/proposed price/i.test(pricing), 'pricing page is missing "proposed price"');
check(/Nothing is for sale yet/i.test(pricing), 'pricing page is missing "Nothing is for sale yet"');
check(/pricing may change/i.test(pricing), 'pricing page is missing "pricing may change"');
check(pricing.includes(offer.pilotCtaLabel), 'pricing page is missing the pilot CTA from the JSON');
check(/noindex/.test(pricing) && /Demo, not live yet/.test(pricing), 'pricing page lost noindex or the demo banner');
const pricingTitle = pricing.match(/<title>([^<]*)<\/title>/);
check(pricingTitle && !/tbd/i.test(pricingTitle[1]), 'pricing title still says TBD');

const nowCol = roadmap.match(/class="card col-now"[\s\S]*?<\/article>/);
const soonCol = roadmap.match(/class="card col-soon"[\s\S]*?<\/article>/);
const extractListItems = (html) => [...html.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
check(!!nowCol, 'could not find the Now column');
check(!!soonCol, 'could not find the Soon column');
if (nowCol) {
  const nowItems = extractListItems(nowCol[0]);
  check(JSON.stringify(nowItems) === JSON.stringify(offer.roadmapNow), `Now column must render src/proposed_offer.json roadmapNow unchanged (got ${JSON.stringify(nowItems)})`);
  for (const item of offer.roadmapNow) check(nowCol[0].includes(`<li>${item}</li>`), `Now column is missing the JSON item ${item}`);
  for (const item of offer.roadmapSoon) check(!nowCol[0].includes(`<li>${item}</li>`), `Now column lists the Soon item ${item}`);
  check(!/direct messages/i.test(nowCol[0]), 'Now column still mentions direct messages');
  check(!/\bevents\b/i.test(nowCol[0]), 'Now column still mentions events');
  check(!/group video/i.test(nowCol[0]), 'Now column still mentions group video');
  check(!/being tested with a real community/i.test(nowCol[0]), 'Now column still claims a real-community video test');
}
if (soonCol) {
  const soonItems = extractListItems(soonCol[0]);
  check(JSON.stringify(soonItems) === JSON.stringify(offer.roadmapSoon), `Soon column must render src/proposed_offer.json roadmapSoon unchanged (got ${JSON.stringify(soonItems)})`);
  for (const item of offer.roadmapSoon) check(soonCol[0].includes(`<li>${item}</li>`), `Soon column is missing the JSON item ${item}`);
  check(/direct messages/i.test(soonCol[0]), 'Soon column is missing direct messages');
  check(/\bevents\b/i.test(soonCol[0]), 'Soon column is missing events');
  check(!/being tested with a real community/i.test(soonCol[0]), 'Soon column still claims a real-community video test');
}
check(/<h2>Now<\/h2>/.test(roadmap) && /<h2>Soon<\/h2>/.test(roadmap) && /<h2>Planned<\/h2>/.test(roadmap), 'roadmap lost a Now, Soon, or Planned column');
check(!/<h2>Next<\/h2>/.test(roadmap), 'roadmap added a Next column');

check(/messages, events, and group video are coming soon/i.test(home), 'home hero does not mark messages, events, and group video as coming soon');
check(/Spaces and a feed are in the live demo now/i.test(home), 'home hero does not say spaces and a feed are in the live demo now');
check(/Events \(coming soon\)/.test(pricing), 'pricing Starter tier does not mark events as coming soon');
check(/Direct messages \(coming soon\)/.test(pricing), 'pricing Starter tier does not mark direct messages as coming soon');
check(/Group video and guest links \(coming soon\)/.test(pricing), 'pricing Community tier does not mark group video as coming soon');

const SALES_MAILTO = 'mailto:sales@refugesite.com?subject=Refuge%20pilot%20inquiry';
const mainOf = (html) => (html.match(/<main id="main">([\s\S]*?)<\/main>/) || ['', ''])[1];

check(existsSync('public/waitlist/index.html'), 'public/waitlist/index.html was not built');
for (const [name, html] of [['contact', contact], ['waitlist', waitlist]]) {
  const main = mainOf(html);
  check(/Request early access/.test(html), `${name} page is missing the early-access heading`);
  check(html.includes(offer.priceLabel), `${name} page does not show the proposed price`);
  check(/Nothing is for sale yet/i.test(html), `${name} page dropped "Nothing is for sale yet"`);
  check(/Email us about a pilot/i.test(html), `${name} page is missing the email-us heading`);
  check(/not collecting form submissions yet/i.test(html), `${name} page is missing the visitor-facing email-only copy`);
  check(!/This deploy/.test(html), `${name} page still uses deploy wording`);
  check(/id="contact-soon"/.test(main), `${name} page is missing the email CTA card`);
  check(main.includes(`<a class="btn" href="${SALES_MAILTO}">Email sales@refugesite.com</a>`), `${name} page main content is missing the sales mailto CTA`);
  check(/mailto:sales@refugesite.com/.test(main), `${name} page is missing the sales address`);
  check(/mailto:support@refugesite.com/.test(main), `${name} page is missing the support address`);
  check(/for a pilot or pricing/i.test(html), `${name} page does not say sales@ is for a pilot or pricing`);
  check(/for help/i.test(html), `${name} page does not say support@ is for help`);
  check(!/<form\b/i.test(html) && !/id="contact-form"/.test(html), `${name} page must not render a contact form by default`);
  check(!/\/api\/contact/.test(html), `${name} page must not reference /api/contact`);
  check(!/credit card|card number|\bcvc\b|\bcvv\b/i.test(html), `${name} page asks for payment details`);
  check(!/assets\/contact\.js/.test(html), `${name} page loads the Jaspr island on top of the static page`);
  check(!/was sent|message sent|successfully sent/i.test(html), `${name} page claims a message was sent`);
  check(!/Send \(demo\)/.test(html), `${name} page still has a Send (demo) button`);
  check(!/nothing was sent or saved/i.test(html), `${name} page still implies a send was attempted`);
}

check(sitejs.includes("getAttribute('data-message')"), 'site.js does not read the snackbar from data-message');
check(sitejs.includes('textContent = MESSAGE'), 'site.js does not put the snackbar string in the toast');
check(!sitejs.includes('/api/contact'), 'site.js must not call /api/contact while the form is paused');
const clickHandler = sitejs.slice(sitejs.indexOf("addEventListener('click'"));
check(clickHandler.includes('if (!target || !MESSAGE) return;') && clickHandler.indexOf('if (!target || !MESSAGE) return;') < clickHandler.indexOf('preventDefault'), 'a click with no snackbar message still cancels navigation');
const toastAttr = `data-message="${offer.comingSoonSnackbar}"`;
check(home.includes(toastAttr), 'home toast is not wired to the JSON snackbar');
check(home.includes(offer.pilotCtaLabel), 'home is missing the pilot CTA from the JSON');
check(mainOf(home).includes(`<a class="btn" href="${SALES_MAILTO}">${offer.pilotCtaLabel}</a>`), 'home pilot CTA does not link to sales mailto');
check(mainOf(home).includes(`<a class="btn ghost" href="${SALES_MAILTO}">Request early access</a>`), 'home hero early-access CTA does not link to sales mailto');
check(new RegExp(`id="coming-soon"[\\s\\S]*${SALES_MAILTO.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(mainOf(home)), 'home #coming-soon section is missing the sales mailto CTA');
check(!/js-contact-soon/.test(home), 'home mailto CTAs must not be intercepted by js-contact-soon');
check(!/Join the waitlist/.test(home), 'home still has a Join the waitlist CTA');
check(!/href="\/waitlist\/"/.test(home), 'home still links CTAs to /waitlist/ instead of sales mailto');
check(/noindex/.test(home) && /Demo, not live yet/.test(home), 'home lost noindex or the demo banner');

for (const [name, html, cta] of [
  ['contact', contact, `<a class="btn" href="${SALES_MAILTO}">Email sales@refugesite.com</a>`],
  ['waitlist', waitlist, `<a class="btn" href="${SALES_MAILTO}">Email sales@refugesite.com</a>`],
  ['pricing', pricing, `<a class="btn" href="${SALES_MAILTO}">${offer.pilotCtaLabel}</a>`],
  ['use-cases', useCases, `<a class="btn" href="${SALES_MAILTO}">Contact us</a>`],
  ['roadmap', roadmap, `<a href="${SALES_MAILTO}">Tell us about it</a>`],
]) {
  check(html.includes(toastAttr), `${name} toast is not wired to the JSON snackbar`);
  check(mainOf(html).includes(cta), `${name} page main content is missing the expected sales mailto CTA`);
  check(!/js-contact-soon/.test(html), `${name} page mailto CTAs must not be intercepted by js-contact-soon`);
}
for (const slug of ['communities', 'video', 'courses', 'groups']) {
  const product = read(`public/products/${slug}/index.html`);
  check(product.includes(offer.pilotCtaLabel), `${slug} page is missing the pilot CTA`);
  check(mainOf(product).includes(`<a class="btn" href="${SALES_MAILTO}">${offer.pilotCtaLabel}</a>`), `${slug} page main content is missing the sales mailto pilot CTA`);
  check(!/js-contact-soon/.test(product), `${slug} page mailto CTAs must not be intercepted by js-contact-soon`);
  check(product.includes(toastAttr), `${slug} toast is not wired to the JSON snackbar`);
  check(!/Join the waitlist/.test(product), `${slug} page still has a Join the waitlist CTA`);
  check(product.includes('aria-label="Breadcrumb"') && product.includes('href="/products/"'), `${slug} page is missing product breadcrumb navigation`);
}
check(compare.includes('table-scroll-hint') && compare.includes('aria-label="Feature comparison table"'), 'compare page missing accessible table scroll hint');
check(styleCss.includes('min-height:2.5rem'), 'style.css missing 40px minimum touch target on hero playground buttons');
const pilotHtml = read('public/pilot/index.html');
check(pilotHtml.includes('aria-label="On this page"') && pilotHtml.includes('class="pilot-toc"'), 'pilot page missing sticky section TOC');
for (const anchor of ['#how-pilots-work', '#organizer-faq', '#where-we-are-going', '#partners', '#investors', '#share']) {
  check(pilotHtml.includes(`href="${anchor}"`), `pilot TOC missing link to ${anchor}`);
}
check(styleCss.includes('.pilot-toc') && styleCss.includes('min-height:2.75rem'), 'style.css missing .pilot-toc sticky or 44px touch-target rules');

// New organizer, partner, and investor clarity checks (#17, #7, #14).
check(/rhythm-card/.test(home), 'home is missing visual rhythm-first preview cards');
check(/calm-gif-demo/.test(home), 'home is missing interactive calm GIPHY demo card');
check(/href="\/pilot\/"/.test(home), 'home does not link to /pilot/');
check(/Powered by GIPHY/.test(home) && /still preview/i.test(home) && /animated text/i.test(home) && /\bPG\b/.test(home), 'home is missing calm GIPHY details');

// Live demo proof screenshots (#15).
const proofAssets = [
  ['public/assets/demo-community.svg', '/assets/demo-community.svg', 'https://demo.refugesite.com'],
  ['public/assets/demo-runclub.svg', '/assets/demo-runclub.svg', 'https://refuge-runclub-demo.web.app'],
  ['public/assets/demo-golfclub.svg', '/assets/demo-golfclub.svg', 'https://refuge-golfclub-demo.web.app'],
];
for (const [fsPath] of proofAssets) {
  check(existsSync(fsPath), `${fsPath} screenshot asset is missing (#15)`);
  if (existsSync(fsPath)) {
    const svgText = read(fsPath);
    check(svgText.startsWith('<svg ') && svgText.includes('data:image/webp;base64,'), `${fsPath} must be an SVG-wrapped WebP image (#15)`);
    check(statSync(fsPath).size < 60 * 1024, `${fsPath} must stay under 60 KB for fast page weight (#15)`);
  }
}
const liveProofMatch = home.match(/<section[^>]*id="live-proof"[\s\S]*?<\/section>/);
check(!!liveProofMatch, 'home missing #live-proof screenshot section (#15)');
if (liveProofMatch) {
  check(/fictional/i.test(liveProofMatch[0]), 'home #live-proof must label demos as fictional sample data (#15)');
  for (const [, webPath, demoUrl] of proofAssets) {
    check(liveProofMatch[0].includes(`src="${webPath}"`), `home #live-proof missing ${webPath} (#15)`);
    check(liveProofMatch[0].includes(`href="${demoUrl}"`), `home #live-proof missing link to ${demoUrl} (#15)`);
    check(new RegExp(`<img[^>]*src="${webPath.replace(/\//g, '\\/')}"[^>]*alt="[^"]{15,}"[^>]*loading="lazy"`).test(liveProofMatch[0]), `home #live-proof <img> for ${webPath} needs non-empty alt text and lazy loading (#15)`);
  }
}

check(/BEMA/.test(useCases) && /Running clubs/i.test(useCases) && /rhythm/i.test(useCases), 'use-cases is missing BEMA/running rhythm coverage');
check(/Music clubs/i.test(useCases) && /K-pop Listening Club/.test(useCases) && /Starlight Listening Club/.test(useCases), 'use-cases is missing the Music Club / K-pop Listening Club showcase');
check(/id="kpop-safety"/.test(useCases) && /Invite-only access/.test(useCases) && /invite codes that expire/.test(useCases), 'use-cases is missing invite-only K-pop safety copy');
check(/picks a nickname/.test(useCases) && /agrees to the club rules/.test(useCases), 'use-cases is missing join-time nickname and club rules');
check(/report a post in one tap/.test(useCases) && /Spoiler-tagged notes stay covered/.test(useCases), 'use-cases is missing one-tap reporting or spoiler controls');
check(/Reported posts/.test(useCases) && /activity history cannot be changed or deleted/.test(useCases) && /One-click hide/.test(useCases), 'use-cases is missing organizer moderation or the audit log');
check(/Interactive Demo Mode/.test(useCases) && /Organizer and Member views/.test(useCases), 'use-cases is missing Interactive Demo Mode for Organizer and Member views');
check(/public clickable K-pop demo is not live yet/.test(useCases) && /public clickable demo is not live yet/.test(useCases), 'use-cases must say the K-pop demo is not live yet');
check(!/demo\.refugesite\.com\/demo\/kpop-club/.test(useCases) && !/kpop[0-9]*\.refugesite\.com/.test(useCases), 'use-cases must not send visitors to an undeployed or private K-pop host');
const musicSection = useCases.match(/<section[^>]*id="music"[\s\S]*?<\/section>/);
check(!!musicSection, 'use-cases is missing the Music Club section');
if (musicSection) {
  check(!/href="https?:\/\//.test(musicSection[0]), 'Music Club section must not include a live demo link while the K-pop demo is unavailable');
}
check(!/refuge-kpop-demo/.test(useCases), 'use-cases must not link the private K-pop planning repo');
check(/K-pop Listening Club/.test(home) && /music clubs/i.test(home), 'home is missing Music Club / K-pop Listening Club coverage');
check(!/demo\.refugesite\.com\/demo\/kpop-club/.test(home), 'home must not send visitors to an undeployed K-pop demo path');
check(/chip-soon/.test(useCases), 'use-cases is missing Soon badges (#7)');
for (const upcoming of ['Events', 'Direct messages', 'Group video', 'Guest links', 'Courses']) {
  const re = new RegExp(`<li>[^<]*${upcoming}(?:(?!</li>)[\\s\\S])*chip-soon[^>]*>[^<]*Soon`, 'i');
  check(re.test(useCases), `use-cases does not mark "${upcoming}" as Soon (#7)`);
}
check(!/local preview until server deploy finishes/i.test(useCases), 'use-cases still has stale local-preview notice instead of live shared demo status (#15)');
check(/made-up guest names/i.test(useCases) && /fictional/i.test(useCases), 'use-cases must label sample data as fictional/made-up guest names (#15)');
for (const [, webPath, demoUrl] of proofAssets) {
  check(useCases.includes(`href="${demoUrl}"`), `use-cases missing link to ${demoUrl} (#15)`);
  check(new RegExp(`<img[^>]*src="${webPath.replace(/\//g, '\\/')}"[^>]*alt="[^"]{15,}"`).test(useCases), `use-cases missing screenshot <img> + alt text for ${webPath} (#15)`);
}

check(/Powered by GIPHY/.test(compare) && /animated text/i.test(compare) && /still preview/i.test(compare) && /\bPG\b/.test(compare), 'compare is missing calm GIPHY differentiators');
check(/Circle[\s\S]{0,600}GIF/i.test(compare), 'compare should fairly note Circle editor GIF support');

check(existsSync('public/pilot/index.html'), 'public/pilot/index.html was not built (#14)');
if (existsSync('public/pilot/index.html')) {
  const pilot = read('public/pilot/index.html');
  check(/noindex/.test(pilot) && /Demo, not live yet/.test(pilot), 'pilot page lost noindex or demo banner');
  check(pilot.includes(offer.priceLabel) && pilot.includes(offer.disclaimer), 'pilot page missing proposed offer copy');
  check(pilot.includes(offer.pilotCtaLabel) && mainOf(pilot).includes(`<a class="btn" href="${SALES_MAILTO}">${offer.pilotCtaLabel}</a>`) && pilot.includes(toastAttr), 'pilot page missing mailto pilot CTA or toast');
  check(/20-minute/i.test(pilot) && /white-glove/i.test(pilot), 'pilot page missing 20-minute white-glove guide');
  for (const id of ['how-pilots-work', 'organizer-faq', 'where-we-are-going', 'partners', 'partner-chapters', 'demo-script', 'investors', 'investor-milestones', 'share']) {
    check(pilot.includes(`id="${id}"`), `pilot page missing #${id} section`);
  }
  const faqMatch = pilot.match(/<section[^>]*id="organizer-faq"[\s\S]*?<\/section>/);
  check(!!faqMatch, 'pilot page missing #organizer-faq section (#28)');
  if (faqMatch) {
    check((faqMatch[0].match(/class="faq-item"/g) || []).length >= 3, 'pilot #organizer-faq needs at least 3 .faq-item accordions (#28)');
    check(/home screen/i.test(faqMatch[0]) && /app-store passwords/i.test(faqMatch[0]), 'pilot #organizer-faq missing home-screen no-password note (#28)');
    check(/spreadsheet import/i.test(faqMatch[0]), 'pilot #organizer-faq missing spreadsheet import note (#28)');
    for (const tool of ['Circle', 'Discord', 'GroupMe', 'BAND']) {
      check(faqMatch[0].includes(tool), `pilot #organizer-faq missing migration guidance for ${tool} (#28)`);
    }
  }
  const partnersMatch = pilot.match(/<section[^>]*id="partners"[\s\S]*?<\/section>/);
  check(!!partnersMatch, 'pilot page missing #partners section');
  if (partnersMatch) {
    check((partnersMatch[0].match(/class="[^"]*\bchapter-card\b/g) || []).length >= 3, 'pilot #partner-chapters needs at least 3 sample chapter cards (#29)');
    check(/starter spaces/i.test(partnersMatch[0]) && /partner logo/i.test(partnersMatch[0]), 'pilot #partner-chapters missing shared branding & starter spaces across chapters (#29)');
    check(partnersMatch[0].includes('time-badge') && /demo\.refugesite\.com/.test(partnersMatch[0]) && /\/use-cases\//.test(partnersMatch[0]), 'pilot #demo-script missing timed live demo path (#30)');
    check(/rhythm-first/i.test(partnersMatch[0]) && /GIPHY/.test(partnersMatch[0]), 'pilot #demo-script opening step missing rhythm-first & interactive GIPHY preview (#30)');
    for (const soonWord of ['Events', 'Direct messages', 'Group video', 'Guest links', 'Courses']) {
      check(partnersMatch[0].includes(soonWord), `pilot #demo-script missing explicit Soon guardrail for ${soonWord} (#30)`);
    }
    check(partnersMatch[0].includes(offer.priceLabel) && partnersMatch[0].includes('Circle') && partnersMatch[0].includes('BAND'), 'pilot #demo-script missing honest Circle/BAND objection note (#30)');
  }
  const investorsMatch = pilot.match(/<section[^>]*id="investors"[\s\S]*?<\/section>/);
  check(!!investorsMatch, 'pilot page missing #investors section');
  if (investorsMatch) {
    check(/Pre-revenue/i.test(investorsMatch[0]) && /illustrative/i.test(investorsMatch[0]) && /zero paying customers/i.test(investorsMatch[0]), 'pilot #investor-milestones missing pre-revenue illustrative disclaimer (#31)');
    check(/single-digit/i.test(investorsMatch[0]) && /30%/.test(investorsMatch[0]) && /vendor lock-in/i.test(investorsMatch[0]) && /self-owned/i.test(investorsMatch[0]), 'pilot #investor-milestones missing unit economics & zero lock-in thesis (#31)');
    check(/not live production yet/i.test(investorsMatch[0]) && /In progress/i.test(investorsMatch[0]) && /Waiting on launch rollout/i.test(investorsMatch[0]), 'pilot #investor-milestones missing honest 3-tier status separation (#31)');
    check(/devices stay in sync/i.test(investorsMatch[0]) && /communities stay separate/i.test(investorsMatch[0]) && /step-by-step launch guides/i.test(investorsMatch[0]), 'pilot #investor-milestones missing verified sync, separation, and launch-readiness outcomes');
    const nextMsMatch = investorsMatch[0].match(/<ol class="script-list next-milestones">[\s\S]*?<\/ol>/);
    check(!!nextMsMatch, 'pilot #investor-milestones missing ordered next 3 verifiable milestones list (#31)');
    if (nextMsMatch) {
      check((nextMsMatch[0].match(/<li>/g) || []).length === 3, 'pilot .next-milestones must contain exactly 3 verifiable milestones (#31)');
      for (const step of ['Milestone 1', 'Milestone 2', 'Milestone 3', 'Observable check']) {
        check(nextMsMatch[0].includes(step), `pilot .next-milestones missing "${step}" (#31)`);
      }
    }
  }
  check(/vendor lock-in/i.test(roadmap) && /self-owned/i.test(roadmap) && /not live production yet/i.test(roadmap) && /in progress/i.test(roadmap) && /waiting on launch rollout/i.test(roadmap) && /four live calm reading themes/i.test(roadmap) && /devices stay in sync/i.test(roadmap) && /step-by-step launch guides/i.test(roadmap), 'roadmap missing zero lock-in, honest 3-tier status separation, or plain user outcomes');
  check(/<a href="\/pilot\/" aria-current="page">Pilots<\/a>/.test(pilot), 'pilot page top nav does not mark Pilots as current (#22)');
  const shareMatch = pilot.match(/<section[^>]*id="share"[\s\S]*?<\/section>/);
  check(!!shareMatch, 'pilot page missing share section (#23)');
  if (shareMatch) {
    check(shareMatch[0].includes('share-card'), 'pilot #share missing .share-card (#23)');
    check(shareMatch[0].includes('js-print-summary'), 'pilot #share missing .js-print-summary print button (#23)');
    check(shareMatch[0].includes('no-js-print-hint') && pilot.includes('class="has-share-page"'), 'pilot #share missing no-JS print fallback (#32 review)');
    check(shareMatch[0].includes(offer.priceLabel) && shareMatch[0].includes(offer.disclaimer), 'pilot #share missing offer price/disclaimer (#23)');
  }
}

// #22 Mobile header + #21 Interactive palette/intent playground + #23 Before/After checks.
check(styleCss.includes('.nav-toggle') && /@media \(max-width:760px\)/.test(styleCss), 'style.css missing mobile nav toggle rules (#22)');
check(styleCss.includes('.palette-playground button:focus-visible{outline:3px solid var(--pg-ink)'), 'style.css missing theme-aware focus outline for playground buttons (#32 review)');
for (const themeClass of ['theme-clean-slate', 'theme-sage', 'theme-monastic-dark', 'theme-high-contrast']) {
  const themeBlock = styleCss.match(new RegExp(`\\.${themeClass}\\{[^}]*\\}`));
  check(!!themeBlock && themeBlock[0].includes('--pg-bg:') && themeBlock[0].includes('--pg-ink:'), `style.css missing custom properties for .${themeClass} (#21)`);
}
check(styleCss.includes('@media print') && styleCss.includes('print-summary-only') && styleCss.includes('has-share-page') && styleCss.includes('html:not(.js) .js-print-summary'), 'style.css missing @media print / no-JS print fallback rules (#23)');
for (const cls of ['.faq-item', '.chapter-card', '.time-badge', '.milestone-list', '.proof-grid', '.proof-img']) {
  check(styleCss.includes(cls), `style.css missing ${cls} styling (#28-#31/#15)`);
}

// CI, CodeRabbit config, Firebase Hosting & README sync checks (#19, #1).
check(existsSync('.github/workflows/ci.yml'), 'missing .github/workflows/ci.yml (#19)');
if (existsSync('.github/workflows/ci.yml')) {
  const ci = read('.github/workflows/ci.yml');
  check(ci.includes('npm test') && ci.includes('git diff --exit-code public/'), 'ci.yml must run npm test and git diff --exit-code public/ (#19)');
  check(ci.includes('npm ci'), 'ci.yml must install locked test dependencies with npm ci');
  check(ci.includes('CONFIDENTIAL_PARTNER_DENYLIST') && ci.includes('secrets.CONFIDENTIAL_PARTNER_DENYLIST'), 'ci.yml must wire CONFIDENTIAL_PARTNER_DENYLIST from private CI secrets');
  check(ci.includes('REQUIRE_CONFIDENTIAL_DENYLIST') && ci.includes("github.event_name != 'pull_request'"), 'ci.yml must fail closed on push to main and deploy/release runs when CONFIDENTIAL_PARTNER_DENYLIST is missing');
  check(ci.includes('::warning::') && ci.includes('::error::'), 'ci.yml must warn on PR CI and error on push/deploy/release when CONFIDENTIAL_PARTNER_DENYLIST is missing');
}
check(existsSync('.coderabbit.yaml'), 'missing .coderabbit.yaml (#19)');
if (existsSync('.coderabbit.yaml')) {
  const cr = read('.coderabbit.yaml');
  check(cr.includes('"!public/**"') && cr.includes('"!src/contact.js"'), '.coderabbit.yaml must filter out public/** and src/contact.js (#19)');
  if (confidentialDenylist.length > 0) {
    check(!hasDenylistedTerm(cr, confidentialDenylist), '.coderabbit.yaml exposes a denylisted private partner or production name');
  }
}
check(existsSync('firebase.json'), 'missing firebase.json (#19)');
if (existsSync('firebase.json')) {
  const fbRaw = read('firebase.json');
  let fb = null;
  try { fb = JSON.parse(fbRaw); } catch {}
  check(!!fb && fb.hosting?.public === 'public', 'firebase.json must be valid JSON serving public/ (#19)');
  check(fbRaw.includes('noindex, nofollow') && fbRaw.includes("style-src 'self'"), 'firebase.json missing noindex or strict CSP headers matching Caddyfile (#19)');
}
const readme = read('README.md');
check(readme.includes('/api/contact') && readme.includes('sales@refugesite.com') && readme.includes('support@refugesite.com') && readme.includes('/pilot/') && readme.includes('/waitlist/') && readme.includes('firebase.json'), 'README.md out of sync with live routes or the early-access form');
check(readme.includes('docs/early-access-plain-language.md') && readme.includes('docs/early-access.md'), 'README does not link the early-access notes');
check(readme.includes('docs/wiki/Home.md') && /music clubs/i.test(readme) && /K-pop Listening Club/.test(readme), 'README is missing the wiki link or Music Club coverage');
check(existsSync('docs/wiki/Home.md') && existsSync('docs/wiki/Music-Clubs.md'), 'sales demo wiki pages are missing');
if (existsSync('docs/wiki/Music-Clubs.md')) {
  const wikiMusic = read('docs/wiki/Music-Clubs.md');
  check(/K-pop Listening Club/.test(wikiMusic) && /invite-only/i.test(wikiMusic) && /Reported posts/.test(wikiMusic) && /Demo Mode/.test(wikiMusic), 'Music Clubs wiki page is missing safety or demo-mode notes');
  check(/not on the public demo website yet/i.test(wikiMusic), 'Music Clubs wiki page must say the public K-pop demo is not live yet');
  check(/not on the live sales website yet/i.test(read('docs/wiki/Home.md')), 'sales demo wiki Home must say the Music Club section is not on the live sales website yet');
  check(!/demo\.refugesite\.com\/demo\/kpop-club/.test(wikiMusic) && !/refuge-kpop-demo/.test(wikiMusic), 'Music Clubs wiki page must not send readers to an undeployed or private K-pop host');
}
check(/Coming soon/.test(readme) && /Request early access|early-access form/i.test(readme), 'README drops the coming-soon fallback or the early-access form');
const compose = existsSync('deploy/compose.yaml') ? read('deploy/compose.yaml') : '';
const caddy = existsSync('deploy/Caddyfile') ? read('deploy/Caddyfile') : '';
const deploySh = existsSync('deploy/deploy.sh') ? read('deploy/deploy.sh') : '';
const envExample = existsSync('deploy/.env.example') ? read('deploy/.env.example') : '';
check(envExample.length > 0 && /CONTACT_WEBHOOK_URL/.test(envExample) && /CONTACT_TO/.test(envExample) && /RESEND_API_KEY/.test(envExample), 'deploy/.env.example is missing delivery settings');
check(/CONTACT_WEBHOOK_URL/.test(readme) && /CONTACT_TO/.test(readme), 'README does not document the delivery settings');
check(compose.includes('contact.mjs') && compose.includes('CONTACT_WEBHOOK_URL') && compose.includes('CONTACT_TO'), 'compose does not run the contact endpoint with env-configured delivery');
check(caddy.includes('/api'), 'Caddy does not route /api to the contact endpoint');
check(deploySh.includes('contact.mjs'), 'deploy.sh does not upload the contact endpoint');
check(/force-recreate/.test(deploySh) && /--no-deps contact/.test(deploySh), 'deploy.sh does not reload the contact process after updating contact.mjs');
check(/--force-recreate --no-deps salesdemo/.test(deploySh), 'deploy.sh does not recreate Caddy after updating the Caddyfile');
check(deploySh.includes('/api/contact') && deploySh.includes('enabled'), 'deploy.sh does not verify that /api/contact is active after upgrade');
check(existsSync('maestro/flows/coming-soon.yaml') && existsSync('maestro/flows/success.yaml') && existsSync('maestro/flows/honeypot.yaml') && existsSync('maestro/flows/min-fill.yaml') && existsSync('maestro/flows/failure.yaml') && existsSync('maestro/run.sh'), 'Maestro visitor flows are missing');
check(existsSync('.github/workflows/contact-form.yml'), 'contact form workflow is missing');

check(!/\.style\./.test(sitejs), 'site.js mutates element.style directly (CSP / pure-CSS rule)');

let JSDOM = null;
try {
  ({ JSDOM } = await import('jsdom'));
} catch (error) {
  if (error?.code !== 'ERR_MODULE_NOT_FOUND') throw error;
  console.log('note: jsdom not installed; skipped DOM control checks in test.mjs');
}
if (JSDOM) {
  const runSiteJs = (html, url) => {
    const dom = new JSDOM(html, { url, runScripts: 'outside-only' });
    dom.window.fetch = () => Promise.resolve({ ok: false, json: () => Promise.resolve(null) });
    let printCalls = 0;
    dom.window.print = () => { printCalls += 1; };
    dom.window.eval(sitejs);
    return { dom, getPrintCalls: () => printCalls };
  };

  const { dom: homeDom } = runSiteJs(home, 'https://salesdemo.refugesite.com/');
  try {
    const doc = homeDom.window.document;
    check(doc.documentElement.classList.contains('js'), 'site.js did not mark documentElement with .js');

    const playground = doc.querySelector('.js-palette-playground');
    const sageBtn = doc.querySelector('.js-theme-btn[data-theme="sage"]');
    const cleanBtn = doc.querySelector('.js-theme-btn[data-theme="clean-slate"]');
    sageBtn?.click();
    check(
      Boolean(playground?.classList.contains('theme-sage') && !playground?.classList.contains('theme-clean-slate')),
      'site.js theme button did not switch playground theme class to theme-sage',
    );
    check(
      sageBtn?.getAttribute('aria-pressed') === 'true' && cleanBtn?.getAttribute('aria-pressed') === 'false',
      'site.js theme button did not update aria-pressed state',
    );
    check(
      doc.querySelector('.js-playground-status')?.textContent === 'Previewing Sage reading theme.',
      'site.js theme button did not update playground live status',
    );

    const prayerBtn = doc.querySelector('.js-intent-btn[data-intent="prayer"]');
    const comfortPanel = doc.querySelector('[data-intent-panel="comfort"]');
    const prayerPanel = doc.querySelector('[data-intent-panel="prayer"]');
    prayerBtn?.click();
    check(
      Boolean(comfortPanel?.hidden === true && prayerPanel?.hidden === false && prayerBtn?.getAttribute('aria-pressed') === 'true'),
      'site.js intent button did not switch intent panels and aria-pressed state',
    );

    const careBtn = prayerPanel?.querySelector('.js-care-btn');
    careBtn?.click();
    check(
      Boolean(careBtn?.classList.contains('is-active') && careBtn?.getAttribute('aria-pressed') === 'true' && careBtn?.textContent === 'Praying noted'),
      'site.js care button did not toggle active state and label',
    );
    careBtn?.click();
    check(
      Boolean(!careBtn?.classList.contains('is-active') && careBtn?.getAttribute('aria-pressed') === 'false' && careBtn?.textContent === 'I am praying'),
      'site.js care button did not reset back to idle state',
    );

    const navToggle = doc.querySelector('.js-nav-toggle');
    const siteNav = doc.getElementById('site-nav');
    navToggle?.click();
    check(
      Boolean(siteNav?.classList.contains('is-open') && navToggle?.getAttribute('aria-expanded') === 'true' && navToggle?.textContent === 'Close'),
      'site.js nav toggle did not open mobile navigation',
    );
    doc.dispatchEvent(new homeDom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    check(
      Boolean(!siteNav?.classList.contains('is-open') && navToggle?.getAttribute('aria-expanded') === 'false' && navToggle?.textContent === 'Menu'),
      'site.js nav toggle did not close mobile navigation on Escape',
    );

    const soonCta = doc.querySelector('.js-contact-soon');
    const clickEvent = new homeDom.window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
    soonCta?.dispatchEvent(clickEvent);
    const toastEl = doc.getElementById('site-toast');
    check(
      Boolean(clickEvent.defaultPrevented && toastEl?.classList.contains('is-visible') && toastEl?.textContent === offer.comingSoonSnackbar),
      'site.js coming-soon CTA did not show the configured toast message',
    );
  } finally {
    homeDom.window.close();
  }

  const { dom: pilotDom, getPrintCalls } = runSiteJs(pilotHtml, 'https://salesdemo.refugesite.com/pilot/');
  try {
    const doc = pilotDom.window.document;
    doc.querySelector('.js-print-summary')?.click();
    check(
      doc.body.classList.contains('print-summary-only') && getPrintCalls() === 1,
      'site.js print summary control did not enable print-summary-only and call window.print()',
    );
    pilotDom.window.dispatchEvent(new pilotDom.window.Event('afterprint'));
    check(
      !doc.body.classList.contains('print-summary-only'),
      'site.js print summary control did not clear print-summary-only on afterprint',
    );
  } finally {
    pilotDom.window.close();
  }
}

check(/js-palette-playground[\s\S]*theme-clean-slate|theme-clean-slate[\s\S]*js-palette-playground/.test(home), 'home missing .js-palette-playground with default theme-clean-slate (#21)');
for (const [slug, label, pressed] of [
  ['clean-slate', 'Clean Slate', 'true'],
  ['sage', 'Sage', 'false'],
  ['monastic-dark', 'Monastic Dark', 'false'],
  ['high-contrast', 'High Contrast', 'false'],
]) {
  const re = new RegExp(`data-theme="${slug}"[^>]*aria-pressed="${pressed}"[^>]*>${label}<\\/button>|aria-pressed="${pressed}"[^>]*data-theme="${slug}"[^>]*>${label}<\\/button>`);
  check(re.test(home), `home missing palette button "${label}" (${slug}, aria-pressed="${pressed}") (#21)`);
}
check(/data-intent="comfort"[^>]*aria-pressed="true"[^>]*>Comfort Only<\/button>/.test(home), 'home missing Comfort Only intent button (#21)');
check(/data-intent="prayer"[^>]*aria-pressed="false"[^>]*>Prayer Request<\/button>/.test(home), 'home missing Prayer Request intent button (#21)');
check(/data-intent-panel="comfort"(?![^>]*\bhidden\b)/.test(home), 'home comfort intent panel should be visible by default (#21)');
check(/data-intent-panel="prayer"[^>]*\bhidden\b/.test(home), 'home prayer intent panel should be hidden by default (#21)');
check(/js-care-btn/.test(home) && /aria-live="polite"[^>]*class="[^"]*js-playground-status|class="[^"]*js-playground-status[^"]*"[^>]*aria-live="polite"/.test(home), 'home missing care button or aria-live playground status (#21)');

check(home.includes('id="before-after"'), 'home missing #before-after story section (#23)');
check(/ba-before/.test(home) && /ba-after/.test(home), 'home #before-after missing .ba-before / .ba-after cards (#23)');
check(/illustrative example/i.test(home) && home.includes('href="/pilot/#share"'), 'home #before-after missing illustrative honesty note or /pilot/#share link (#23)');

const jargonRe = /\b(synergy|leverage|utilize|paradigm|flywheel|seamless|cutting-edge|game-changer|next-gen|revolutionary|directus|mux|getstream|supabase|appwrite|firestore|serverpod|powersync|postgres|postgresql|docker|caddy|forgejo|jwks|wasm|multi-tenant|saas)\b/i;
const implJargonRe = /\b(HTML\/CSS Only|atomic (?:group )?writes|two-client sync|client app sync wiring|sync wiring|operator runbook|token (?:handoff|exchange)|config-only|overflow safety|server stack|sync engine|open-source database|phone emulator)\b/i;

for (const file of htmlOnlyFiles) {
  const text = read(file);
  check(/<nav id="site-nav"[\s\S]*?<a href="\/pilot\/"[^>]*>Pilots<\/a>[\s\S]*?<\/nav>/.test(text), `${file} top nav missing Pilots (/pilot/) link (#22)`);
  check(/<button[^>]*class="[^"]*\bjs-nav-toggle\b[^"]*"[^>]*aria-expanded="false"[^>]*aria-controls="site-nav"|<button[^>]*aria-controls="site-nav"[^>]*aria-expanded="false"[^>]*class="[^"]*\bjs-nav-toggle\b/.test(text), `${file} missing accessible .js-nav-toggle button (#22)`);
  check(!/\sstyle="/i.test(text), `${file} contains an inline style attribute (violates style-src 'self')`);
  const jargonMatch = text.match(jargonRe) || text.match(implJargonRe);
  check(!jargonMatch, `${file} contains non-friendly jargon or buzzword: ${jargonMatch?.[0]}`);
}

for (const file of publicFiles) {
  const text = read(file);
  if (confidentialDenylist.length > 0) {
    check(!hasDenylistedTerm(text, confidentialDenylist), `${file} exposes a denylisted private partner or production name`);
  }
  check(!/github\.com\/neiljaywarner\/refuge(?:["'/?#]|$)/i.test(text), `${file} links directly to the production repo`);
  check(!/Pricing TBD/i.test(text) && !/Pricing \(TBD\)/i.test(text), `${file} still says Pricing TBD`);
  // Public role addresses are required on this sales demo. The early-access form
  // does not replace them: visitors still need a way to write while the form is
  // on Coming soon. Personal inboxes and any other address stay forbidden.
  // See docs/early-access.md and README.md.
  const roleAddresses = new Set(['sales@refugesite.com', 'support@refugesite.com']);
  const mailtos = text.match(/mailto:[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
  const unexpected = mailtos.filter((link) => !roleAddresses.has(link.slice('mailto:'.length).toLowerCase()));
  check(unexpected.length === 0, `${file} has a mailto link that is not a role address: ${unexpected.join(', ')}`);
  check(!/BEGIN [A-Z ]*PRIVATE KEY/.test(text), `${file} contains a private key`);
  check(!/\b(AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{20,}|sk_live_[A-Za-z0-9]+)\b/.test(text), `${file} contains a secret-like token`);
  const emails = text.match(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi) || [];
  const publicEmails = emails.filter((e) => !e.endsWith('.svg') && !roleAddresses.has(e.toLowerCase()));
  check(publicEmails.length === 0, `${file} exposes an address that is not a role address: ${publicEmails.join(', ')}`);
}

check(/mailto:sales@refugesite.com/.test(home) && /mailto:support@refugesite.com/.test(home), 'home footer is missing the role addresses');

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
console.log('ok: pricing, honesty, rhythm-first, pilot pages, early-access form, and role addresses only');
