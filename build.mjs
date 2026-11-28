// Tiny static site generator: node build.mjs  ->  writes ./public
import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs';

const site = {
  name: 'Refuge',
  banner: 'Demo, not live yet. This is a demonstration site. Nothing here is for sale, and all products shown are proposed.',
};

const nav = [
  ['/', 'Home'],
  ['/products/', 'Products'],
  ['/use-cases/', 'Use cases'],
  ['/compare/', 'Compare'],
  ['/roadmap/', 'Roadmap'],
  ['/pricing/', 'Pricing'],
  ['/contact/', 'Contact'],
];

const products = [
  {
    slug: 'communities', name: 'Refuge Communities',
    tag: 'Members-only spaces for your people.',
    lead: 'A calm, private home for a community: a feed, organized spaces, direct messages, and events, all behind a members-only door.',
    features: [
      ['Spaces and a feed', 'Organize conversation into spaces (welcome, announcements, general chat, interest groups) with a single feed to see what is new.'],
      ['Direct messages', 'Members can message each other one to one, and organizers keep control of who is in the community.'],
      ['Events', 'Post upcoming gatherings, including virtual meetups, so members know what is next.'],
      ['Organizer message', 'Leaders can update the welcome message, announcements, and links without touching code.'],
      ['Calm by design', 'Sensory-friendly themes, readable type, and no surprise pop-ups or auto-playing media.'],
    ],
  },
  {
    slug: 'video', name: 'Refuge Video',
    tag: 'Group video calls and guest links.',
    lead: 'Meet face to face without leaving the community. Host a group call for members, or send a guest link so someone can join without a full account.',
    features: [
      ['Group calls', 'Video calls for your members, started from inside the community.'],
      ['Guest links', 'Invite a visitor with a link. They can join the call as a guest, with limited access to the rest of the community.'],
      ['Works in the browser', 'Join from a phone or a desktop browser, with the camera and microphone controls you expect.'],
      ['Screen sharing', 'Share a screen during a call for teaching, demos, and study groups.'],
    ],
  },
  {
    slug: 'courses', name: 'Refuge Courses',
    tag: 'Teach in sequence, inside your community.',
    lead: 'A course module for communities that teach: lessons in order, video content, and a place to talk about what members are learning.',
    features: [
      ['Lessons in order', 'Organize material into courses and lessons so members can follow a path.'],
      ['Video lessons', 'Lesson videos play right inside the community, so members do not have to go anywhere else.'],
      ['Made for any group', 'Courses work for any community that teaches, from a Bible study to a beginner running program.'],
      ['Discussion alongside', 'Members can talk about a lesson in the same place they watch it.'],
    ],
  },
  {
    slug: 'groups', name: 'Refuge for Churches and Groups',
    tag: 'A fit for faith groups, clubs, and small communities.',
    lead: 'Refuge started with a faith-based community and is built for the people who run groups like it: pastors, organizers, and volunteers.',
    features: [
      ['Your branding', 'Your name, logo, and colors, so your community looks like your community.'],
      ['Gentle by default', 'Digest-style notifications and clear norms, so the community stays welcoming rather than noisy.'],
      ['Feedback and voting', 'Members can send feedback and vote on what to build next with one tap.'],
      ['Your data stays yours', 'Each community is kept fully separate from every other one. Your members and messages are never shared or sold.'],
    ],
  },
];

const tiers = [
  { name: 'Starter', who: 'For a small group getting started.', items: ['One community', 'Feed and spaces', 'Events (coming soon)', 'Direct messages (coming soon)'] },
  { name: 'Community', who: 'For a growing community or congregation.', items: ['Everything in Starter', 'Group video and guest links (coming soon)', 'Your branding'] },
  { name: 'Organization', who: 'For several groups or custom needs.', items: ['Everything in Community', 'Courses module', 'Priority help getting set up'] },
];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function page({ path, title, desc, body, current, script }) {
  const links = nav.map(([h, t]) => `<a href="${h}"${current === h ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#1f3a5f">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/style.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<div class="banner" role="status"><strong>Demo, not live yet.</strong> ${esc(site.banner.replace(/^Demo, not live yet\. /, ''))}</div>
<header class="site-header">
  <a class="brand" href="/"><svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#1f3a5f"/><path d="M16 6 6 14v12h7v-7h6v7h7V14z" fill="#f4c95d"/></svg><span>Refuge</span></a>
  <nav aria-label="Main">${links}</nav>
</header>
<main id="main">
${body}
</main>
<footer class="site-footer">
  <div class="wrap">
    <p><strong>Demo, not live yet.</strong> Refuge Sales Demo is a demonstration site. Products and pricing are proposed and may change. No customers, testimonials, or metrics are shown because there are none to show.</p>
    <p><a href="https://demo.refugesite.com">Try the live community demo</a> &middot; <a href="/use-cases/">See club demos</a> &middot; <a href="/contact/">Contact us</a></p>
    <p><a href="mailto:sales@refugesite.com">sales@refugesite.com</a> for pilots and pricing &middot; <a href="mailto:support@refugesite.com">support@refugesite.com</a> for help</p>
  </div>
</footer>
<div id="site-toast" class="toast" role="status" aria-live="polite" aria-atomic="true"></div>
${script ? `<script defer src="${script}"></script>\n` : ''}<script defer src="/assets/site.js"></script>
</body>
</html>
`;
}

const proposed = '<span class="chip">Proposed</span>';

const home = `
<section class="hero"><div class="wrap">
  <p class="eyebrow">A calm home for your community</p>
  <h1>A members-only community platform for groups that care about their people, with video and courses on the roadmap.</h1>
  <p class="lead">Refuge is a community and app platform for faith groups, small communities, and clubs. Spaces and a feed are in the live demo now. Messages, events, and group video are coming soon, in one place that feels quiet and safe.</p>
  <p class="cta"><a class="btn" href="/contact/">Request early access</a> <a class="btn ghost" href="https://demo.refugesite.com">See the live demo</a></p>
  <p>Proposed pilot: <strong>$49/mo</strong> per community. Nothing is for sale yet, and pricing may change.</p>
</div></section>

<section class="wrap block"><h2>Why Refuge</h2>
<div class="grid3">
  <article class="card"><h3>Members-only</h3><p>A private door for your people. Organizers decide who comes in.</p></article>
  <article class="card"><h3>Calm technology</h3><p>Sensory-friendly themes, readable type, and no surprise pop-ups or auto-playing media.</p></article>
  <article class="card"><h3>Yours to run</h3><p>Your name, your colors, and your members. Your community is kept separate from everyone else's, with no ads and no selling of your data.</p></article>
</div></section>

<section class="wrap block"><h2>What is in the box ${proposed}</h2>
<div class="grid2">
${products.map((p) => `  <article class="card"><h3><a href="/products/${p.slug}/">${p.name}</a></h3><p>${p.tag}</p><p><a href="/products/${p.slug}/">Learn more</a></p></article>`).join('\n')}
</div></section>

<section class="wrap block"><h2>Explore</h2><div class="grid3">
  <article class="card"><h3><a href="/use-cases/">Use cases</a></h3><p>Golf clubs, running clubs, and churches or groups, with two clickable club demos.</p></article>
  <article class="card"><h3><a href="/compare/">Compare</a></h3><p>Refuge next to Circle, Discord, BAND, and GroupMe.</p></article>
  <article class="card"><h3><a href="/roadmap/">Roadmap</a></h3><p>What is available now, soon, and planned.</p></article>
</div></section>

<section class="wrap block" id="coming-soon"><div class="soon">
  <h2>Request early access</h2>
  <p class="big">$49/mo</p>
  <p><span class="chip">Proposed</span> pilot for ministries and communities. Nothing is for sale yet, and pricing may change.</p>
  <p>The contact page asks for a name, role, community, and reply email when a delivery inbox is configured. Otherwise it stays on Coming soon and nothing is sent. You can also write to sales@refugesite.com about a pilot, or support@refugesite.com for help.</p>
  <p><a class="btn" href="/contact/">Request early access</a></p>
</div></section>`;

const productsIndex = `
<section class="hero small"><div class="wrap"><p class="eyebrow">Proposed products</p><h1>Pick what your community needs.</h1><p class="lead">These are proposed products. Names, scope, and availability may change before anything launches.</p></div></section>
<section class="wrap block"><div class="grid2">
${products.map((p) => `  <article class="card"><h2><a href="/products/${p.slug}/">${p.name}</a> ${proposed}</h2><p>${p.tag}</p><p><a href="/products/${p.slug}/">Learn more</a></p></article>`).join('\n')}
</div></section>`;

const productPage = (p) => `
<section class="hero small"><div class="wrap"><p class="eyebrow">${proposed} product</p><h1>${p.name}</h1><p class="lead">${p.lead}</p>
<p class="cta"><a class="btn" href="/contact/">Request early access</a> <a class="btn ghost" href="/pricing/">See pricing</a></p></div></section>
<section class="wrap block"><h2>What it would include</h2>
<div class="grid2">
${p.features.map(([t, d]) => `  <article class="card"><h3>${t}</h3><p>${d}</p></article>`).join('\n')}
</div>
<p class="note">Proposed scope. Features described here are drawn from what the Refuge project is building or exploring, and are not a promise of availability.</p>
<p><a href="/products/">&larr; All products</a></p></section>`;

const pricing = `
<section class="hero small"><div class="wrap"><p class="eyebrow">Proposed pricing</p><h1>A proposed price for ministries and communities.</h1><p class="lead">The proposed price is <strong>$49/mo</strong> per community, for ministries and communities first. It is also a fit for clubs and other groups.</p></div></section>
<section class="wrap block">
<div class="soon coming-soon-card">
  <p class="eyebrow">${proposed} price</p>
  <p class="price" aria-label="Proposed price: $49 per month">$49/mo</p>
  <p>per community, for ministries and communities.</p>
  <p class="note"><strong>Nothing is for sale yet.</strong> This is a proposed price, not an offer to buy, and pricing may change.</p>
</div>
<div class="grid3" style="margin-top:2rem">
${tiers.map((t) => `  <article class="card tier"><h2>${t.name}</h2><p class="muted">${t.who}</p><ul>${t.items.map((i) => `<li>${i}</li>`).join('')}</ul><p class="muted">${proposed} tier, contents may change.</p></article>`).join('\n')}
</div>
<p class="center"><a class="btn" href="/contact/">Request early access</a></p></section>`;


const useCases = [
  { id: 'golf', name: 'Golf clubs', demo: ['https://refuge-golfclub-demo.web.app', 'Try the golf tee-time sign-up demo', 'Sign up for a Saturday tee time, four players per group.'], lead: 'A members-only home for a club, a league, or a weekly foursome.',
    items: ['Announcements space for the committee: course notes, league news, and reminders.', 'Events for tournaments, league nights, and social gatherings, so members know what is next.', 'Direct messages to line up a game, plus a feed for photos and congratulations.', 'Group video for a winter rules night or a committee meeting, and guest links for a prospective member to say hello.'] },
  { id: 'running', name: 'Running clubs', demo: ['https://refuge-runclub-demo.web.app', 'Try the running club schedule demo', 'Pick a pace group for this week\'s runs and RSVP.'], lead: 'A friendly place for the group that meets at 6 a.m.',
    items: ['Spaces by pace or distance (beginners, 5K, long run) so everyone finds their group.', 'Event posts for weekly runs, race days, and social meetups.', 'A feed for race photos and encouragement, without an ad-driven timeline.', 'Group video for virtual coaching or a post-race debrief, and guest links for visitors.'] },
  { id: 'groups', name: 'Churches and groups', lead: 'The group Refuge was shaped by, and the one we know best.',
    items: ['Welcome, announcements, and small-group spaces, with an organizer message leaders can update without code.', 'Calm, sensory-friendly themes and digest-style notifications, so the space stays gentle.', 'Group video for studies and gatherings, and a course module for teaching in sequence.', 'Feedback and one-tap voting so members help decide what comes next.'] },
];
const useCasesPage = `
<section class="hero small"><div class="wrap"><p class="eyebrow">${proposed} use cases</p><h1>Made for groups that know each other by name.</h1><p class="lead">These are illustrations of how a community could use Refuge. They are not customer stories. We have no customers to quote yet.</p><p class="cta"><a class="btn" href="https://refuge-runclub-demo.web.app">Running club demo</a> <a class="btn ghost" href="https://refuge-golfclub-demo.web.app">Golf club demo</a></p><p>Two small, clickable demos with made-up clubs and fake data.</p></div></section>
${useCases.map((u) => `<section class="wrap block" id="${u.id}"><h2>${u.name}</h2><p class="lead dark">${u.lead}</p><div class="card"><ul>${u.items.map((i) => `<li>${i}</li>`).join('')}</ul></div>${u.demo ? `<p class="cta-dark"><a class="btn" href="${u.demo[0]}">${u.demo[1]}</a></p><p class="muted">${u.demo[2]} Demo, fake data: nothing is saved or sent.</p>` : ''}</section>`).join('\n')}
<section class="wrap block"><p class="note">Proposed scope. Features such as event posts and guest links come from what the Refuge project is building or exploring; see the <a href="/roadmap/">roadmap</a> for what is available now.</p>
<p class="cta-dark"><a class="btn" href="/contact/">Contact us</a></p></section>`;

const refugeFocus = ['Members-only: a private door for one community, with organizers deciding who is in.', 'Privacy: each community is kept separate from every other one, and member data is never sold.', 'No ads: Refuge is not built around advertising.', 'Community and faith: shaped by a faith-based community, and friendly to clubs and small groups.', 'Video calls: group calls and guest links.', 'Courses: a course module for teaching in sequence (proposed).'];
const rivals = [
  { id: 'circle', name: 'Circle', src: 'https://circle.so/pricing', says: ['Its pricing page lists plans starting at $89 per month on annual billing, with a free 14-day trial.', 'Plans list community, courses, live events, direct messaging, and iOS, Android and desktop apps.', 'Custom branded mobile apps are listed on its Circle Plus plan, which has custom pricing.'], pick: 'Circle is a mature product aimed at creators and businesses running paid communities today. If you need payments, automation, and a hosted product now, it is a strong choice.', diff: 'Refuge is aimed at members-only groups rather than paid creator businesses, keeps each community separate and private, and is built so you are never locked in. It is also not live yet.' },
  { id: 'discord', name: 'Discord', src: 'https://discord.com/', says: ['Its home page describes group chat for playing games and hanging out with friends, or building a worldwide community.', 'It highlights voice, video, and text chat in customizable spaces.'], pick: 'Discord is where many people already are, and it is built for fast, casual chat and voice.', diff: 'Refuge is built for a single members-only community with a calmer, organizer-led feel, rather than a general chat network.' },
  { id: 'band', name: 'BAND', src: 'https://www.band.us/about/intro', says: ['Its site describes an app for groups with posts, shared calendars, messages, files, polls, and sign-ups.', 'It says the service is free and supported by non-intrusive ads, and that it never sells your data.', 'It lists admin controls over who can post, comment, or chat.'], pick: 'BAND is a good fit for teams and clubs that need scheduling, RSVPs, and announcements today, at no cost.', diff: 'Refuge is not ad-supported by design, and adds group video and a course module on the roadmap. Refuge is not live yet, so BAND wins on availability.' },
  { id: 'groupme', name: 'GroupMe', src: 'https://www.groupme.com/en-US/', says: ['Its site presents group chat, with use cases listed for campus, high school, non-profit, and friends.', 'The site footer shows it is a Microsoft product.'], pick: 'GroupMe is quick for informal group texting, such as a team, a class, or a friend group.', diff: 'Refuge is a fuller community space (feed, spaces, events, video) rather than a single group chat.' },
];
const comparePage = `
<section class="hero small"><div class="wrap"><p class="eyebrow">Comparisons</p><h1>How Refuge compares, fairly.</h1><p class="lead">Each tool below is good at something. Refuge is not live yet, so for many needs today the right answer is one of them.</p></div></section>
<section class="wrap block"><h2>What Refuge focuses on</h2><div class="card"><ul>${refugeFocus.map((f) => `<li>${f}</li>`).join('')}</ul></div>
<p class="note">Competitor details below come from each company's public website, read on Nov 28, 2026, and may have changed since. Check their sites for current information. We include no statistics or rankings.</p></section>
${rivals.map((r) => `<section class="wrap block" id="${r.id}"><h2>Refuge vs ${r.name}</h2><div class="grid2"><article class="card"><h3>What ${r.name} says on its site</h3><ul>${r.says.map((x) => `<li>${x}</li>`).join('')}</ul><p class="muted">Source: <a href="${r.src}" rel="noopener">${r.src.replace('https://', '')}</a></p></article><article class="card"><h3>Where each fits</h3><p><strong>Choose ${r.name} if:</strong> ${r.pick}</p><p><strong>Where Refuge differs:</strong> ${r.diff}</p></article></div></section>`).join('\n')}`;

const roadmap = {
  Now: ['A live community demo you can open in your browser at demo.refugesite.com.', 'Spaces and a feed for members.', 'Refuge already powers Belong on the Spectrum, a real faith-based community app with calm, sensory-friendly themes.', 'Small club demos: a running club schedule and a golf tee-time sheet.'],
  Soon: ['Direct messages and events in the live demo, so members can message each other and see upcoming gatherings.', 'Group video calls with guest links.', 'Automatic nightly backups, tested so they can actually be restored.', 'Sample members and conversations in the demo, so it feels lived in.', 'Safe video-call links for visitors trying the demo.', 'Guided tours and a leader view in the demo.', 'Better phone layouts and accessibility.'],
  Planned: ['Courses for teaching in sequence, usable by any community.', 'Use the app even with a weak or no signal, and catch up when you reconnect.', 'Your own colors, logo, and name for each community.', 'Pricing and pilot groups, once the product is ready. Nothing is for sale today.'],
};
const roadmapPage = `
<section class="hero small"><div class="wrap"><p class="eyebrow">Roadmap</p><h1>Now, soon, and planned.</h1><p class="lead">Where things stand as of Nov 28, 2026. Plans can change.</p></div></section>
<section class="wrap block"><div class="grid3">${Object.entries(roadmap).map(([k, v]) => `<article class="card col-${k.toLowerCase()}"><h2>${k}</h2><ul>${v.map((i) => `<li>${i}</li>`).join('')}</ul></article>`).join('')}</div>
<p class="note">Have a feature your group needs? <a href="/contact/">Tell us about it</a>.</p></section>`;

const earlyAccessPage = `
<section class="hero small"><div class="wrap"><p class="eyebrow">Early access</p><h1>Request early access</h1><p class="lead">Tell us about your community. A proposed pilot is <strong>$49/mo</strong> per community. Nothing is for sale yet, and pricing may change.</p><p>For a pilot or pricing, write to <a href="mailto:sales@refugesite.com">sales@refugesite.com</a>. For help, write to <a href="mailto:support@refugesite.com">support@refugesite.com</a>.</p></div></section>
<section class="wrap block"><div id="contact-root">
  <div class="card form-card coming-soon-card" id="contact-soon">
    <h2>Contact is coming soon</h2>
    <p>This deploy is not collecting messages yet. Nothing you submit will be sent.</p>
    <button type="button" class="btn js-contact-soon">Coming soon</button>
  </div>
  <form id="contact-form" hidden class="card form-card contact-form" novalidate>
    <h2>Request early access</h2>
    <p>A proposed pilot is <strong>$49/mo</strong> per community. <span class="chip">Proposed</span> Nothing is for sale yet, and we do not collect a card.</p>
    <label for="contact-name">Name</label>
    <input id="contact-name" name="name" type="text" autocomplete="name" maxlength="80" required>
    <label for="contact-role">Role or interest</label>
    <input id="contact-role" name="role" type="text" autocomplete="organization-title" maxlength="120" required>
    <label for="contact-community">Community name</label>
    <input id="contact-community" name="community" type="text" autocomplete="organization" maxlength="120" required>
    <label for="contact-email">Reply email</label>
    <input id="contact-email" name="email" type="email" autocomplete="email" maxlength="120" required>
    <button class="btn" id="contact-submit" type="submit">Request early access</button>
    <p id="contact-status" class="form-status" role="status" aria-live="polite"></p>
    <div class="hp-field">
      <label for="contact-hp">Website</label>
      <input id="contact-hp" name="contact_hp" type="text" tabindex="-1" autocomplete="off" value="">
    </div>
  </form>
</div></section>`;
const contactPage = earlyAccessPage;
const waitlistPage = earlyAccessPage;

const notFound = `<section class="hero small"><div class="wrap"><h1>Page not found</h1><p class="lead"><a href="/">Back to the home page</a></p></div></section>`;

const out = (path, html) => { mkdirSync(`public${path}`, { recursive: true }); writeFileSync(`public${path}index.html`, html); };
out('/', page({ title: 'Refuge (demo): community, video, and courses', desc: 'Demo site for Refuge, a members-only community platform for faith groups, small communities, and clubs. Not live yet.', body: home, current: '/' }));
out('/products/', page({ title: 'Products (proposed) | Refuge demo', desc: 'Proposed Refuge products: Communities, Video, Courses, and Churches and Groups.', body: productsIndex, current: '/products/' }));
for (const p of products) out(`/products/${p.slug}/`, page({ title: `${p.name} (proposed) | Refuge demo`, desc: p.lead, body: productPage(p), current: '/products/' }));
out('/pricing/', page({ title: 'Proposed pricing | Refuge demo', desc: 'Proposed price of $49/mo for ministries and communities. Nothing is for sale yet, and pricing may change.', body: pricing, current: '/pricing/' }));
out('/use-cases/', page({ title: 'Use cases (proposed) | Refuge demo', desc: 'How golf clubs, running clubs, and churches or groups could use Refuge. Proposed, not live yet.', body: useCasesPage, current: '/use-cases/' }));
out('/compare/', page({ title: 'Refuge vs Circle, Discord, BAND, GroupMe | Refuge demo', desc: 'A fair comparison of Refuge with Circle, Discord, BAND, and GroupMe, based on their public sites.', body: comparePage, current: '/compare/' }));
out('/roadmap/', page({ title: 'Roadmap: now, soon, planned | Refuge demo', desc: 'What Refuge has now, what is coming soon, and what is planned.', body: roadmapPage, current: '/roadmap/' }));
out('/contact/', page({ title: 'Request early access | Refuge demo', desc: 'Request early access to the proposed Refuge pilot. Nothing is for sale yet. sales@refugesite.com is for pilots and pricing. support@refugesite.com is for help.', body: contactPage, current: '/contact/' }));
out('/waitlist/', page({ title: 'Request early access | Refuge demo', desc: 'Request early access to the proposed Refuge pilot. Nothing is for sale yet. sales@refugesite.com is for pilots and pricing. support@refugesite.com is for help.', body: waitlistPage, current: '/contact/' }));
writeFileSync('public/404.html', page({ title: 'Not found | Refuge demo', desc: 'Page not found', body: notFound }));
copyFileSync('src/style.css', 'public/assets/style.css');
copyFileSync('src/contact.js', 'public/assets/contact.js');
copyFileSync('src/site.js', 'public/assets/site.js');
copyFileSync('src/favicon.svg', 'public/assets/favicon.svg');
writeFileSync('public/robots.txt', 'User-agent: *\nDisallow: /\n');
console.log('built');
