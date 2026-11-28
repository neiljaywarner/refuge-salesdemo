// Tiny static site generator: node build.mjs  ->  writes ./public
import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs';

const site = {
  name: 'Refuge',
  banner: 'Demo, not live yet. This is a demonstration site. Nothing here is for sale, and all products shown are proposed.',
};

const nav = [
  ['/', 'Home'],
  ['/products/', 'Products'],
  ['/pricing/', 'Pricing'],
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
      ['Video lessons', 'Host lesson video through a streaming provider, played right in the community.'],
      ['Not tied to one customer', 'The course module is built to be reused by any community, not made for a single organization.'],
      ['Discussion alongside', 'Members can talk about a lesson in the same place they watch it.'],
    ],
  },
  {
    slug: 'groups', name: 'Refuge for Churches and Groups',
    tag: 'A fit for faith groups, clubs, and small communities.',
    lead: 'Refuge started with a faith-based community and is built for the people who run groups like it: pastors, organizers, and volunteers.',
    features: [
      ['Your branding', 'A white-label design so your community looks like your community.'],
      ['Gentle by default', 'Digest-style notifications and clear norms, so the community stays welcoming rather than noisy.'],
      ['Feedback and voting', 'Members can send feedback and vote on what to build next with one tap.'],
      ['Your data stays yours', 'Each community runs in its own isolated backend and database.'],
    ],
  },
];

const tiers = [
  { name: 'Starter', who: 'For a small group getting started.', items: ['One community', 'Feed, spaces, and events', 'Direct messages'] },
  { name: 'Community', who: 'For a growing community or congregation.', items: ['Everything in Starter', 'Group video and guest links', 'Your branding'] },
  { name: 'Organization', who: 'For several groups or custom needs.', items: ['Everything in Community', 'Courses module', 'Dedicated backend and support'] },
];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function page({ path, title, desc, body, current }) {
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
    <p><a href="https://demo.refugesite.com">Try the live community demo (demo.refugesite.com)</a> &middot; <a href="https://github.com/neiljaywarner/refuge-demo">Open-source refuge-demo</a> &middot; <a href="https://github.com/neiljaywarner/refuge-salesdemo">This site on GitHub</a></p>
  </div>
</footer>
</body>
</html>
`;
}

const proposed = '<span class="chip">Proposed</span>';

const home = `
<section class="hero"><div class="wrap">
  <p class="eyebrow">A calm home for your community</p>
  <h1>Members-only community, video, and courses, built for groups that care about their people.</h1>
  <p class="lead">Refuge is a community and app platform for faith groups, small communities, and clubs. Spaces, a feed, messages, events, and group video, in one place that feels quiet and safe.</p>
  <p class="cta"><a class="btn" href="#coming-soon">Join the waitlist</a> <a class="btn ghost" href="https://demo.refugesite.com">See the live demo</a></p>
</div></section>

<section class="wrap block"><h2>Why Refuge</h2>
<div class="grid3">
  <article class="card"><h3>Members-only</h3><p>A private door for your people. Organizers decide who comes in.</p></article>
  <article class="card"><h3>Calm technology</h3><p>Sensory-friendly themes, readable type, and no surprise pop-ups or auto-playing media.</p></article>
  <article class="card"><h3>Yours to run</h3><p>Open-source foundations, a white-label design, and an isolated backend and database for each community.</p></article>
</div></section>

<section class="wrap block"><h2>What is in the box ${proposed}</h2>
<div class="grid2">
${products.map((p) => `  <article class="card"><h3><a href="/products/${p.slug}/">${p.name}</a></h3><p>${p.tag}</p><p><a href="/products/${p.slug}/">Learn more</a></p></article>`).join('\n')}
</div></section>

<section class="wrap block" id="coming-soon"><div class="soon">
  <h2>Coming soon</h2>
  <p class="big">Not live yet.</p>
  <p>Refuge is in development. There is no sign-up form on this demo site and we do not collect any information here. In the meantime, open the <a href="https://demo.refugesite.com">live community demo</a> to see how it feels.</p>
</div></section>`;

const productsIndex = `
<section class="hero small"><div class="wrap"><p class="eyebrow">Proposed products</p><h1>Pick what your community needs.</h1><p class="lead">These are proposed products. Names, scope, and availability may change before anything launches.</p></div></section>
<section class="wrap block"><div class="grid2">
${products.map((p) => `  <article class="card"><h2><a href="/products/${p.slug}/">${p.name}</a> ${proposed}</h2><p>${p.tag}</p><p><a href="/products/${p.slug}/">Learn more</a></p></article>`).join('\n')}
</div></section>`;

const productPage = (p) => `
<section class="hero small"><div class="wrap"><p class="eyebrow">${proposed} product</p><h1>${p.name}</h1><p class="lead">${p.lead}</p>
<p class="cta"><a class="btn" href="/#coming-soon">Join the waitlist</a> <a class="btn ghost" href="/pricing/">See pricing</a></p></div></section>
<section class="wrap block"><h2>What it would include</h2>
<div class="grid2">
${p.features.map(([t, d]) => `  <article class="card"><h3>${t}</h3><p>${d}</p></article>`).join('\n')}
</div>
<p class="note">Proposed scope. Features described here are drawn from what the Refuge project is building or exploring, and are not a promise of availability.</p>
<p><a href="/products/">&larr; All products</a></p></section>`;

const pricing = `
<section class="hero small"><div class="wrap"><p class="eyebrow">Pricing</p><h1>Pricing TBD.</h1><p class="lead">We have not set prices. The proposed tiers below show how we expect to group things, and nothing can be purchased yet.</p></div></section>
<section class="wrap block"><div class="grid3">
${tiers.map((t) => `  <article class="card tier"><h2>${t.name}</h2><p class="price" aria-label="Price: coming soon">Coming soon</p><p class="muted">${t.who}</p><ul>${t.items.map((i) => `<li>${i}</li>`).join('')}</ul><p class="muted">${proposed} tier, contents may change.</p></article>`).join('\n')}
</div>
<p class="center"><a class="btn" href="/#coming-soon">Join the waitlist</a></p></section>`;

const notFound = `<section class="hero small"><div class="wrap"><h1>Page not found</h1><p class="lead"><a href="/">Back to the home page</a></p></div></section>`;

const out = (path, html) => { mkdirSync(`public${path}`, { recursive: true }); writeFileSync(`public${path}index.html`, html); };
out('/', page({ title: 'Refuge (demo): community, video, and courses', desc: 'Demo site for Refuge, a members-only community platform for faith groups, small communities, and clubs. Not live yet.', body: home, current: '/' }));
out('/products/', page({ title: 'Products (proposed) | Refuge demo', desc: 'Proposed Refuge products: Communities, Video, Courses, and Churches and Groups.', body: productsIndex, current: '/products/' }));
for (const p of products) out(`/products/${p.slug}/`, page({ title: `${p.name} (proposed) | Refuge demo`, desc: p.lead, body: productPage(p), current: '/products/' }));
out('/pricing/', page({ title: 'Pricing (TBD) | Refuge demo', desc: 'Refuge pricing is to be determined. Proposed tiers, all coming soon.', body: pricing, current: '/pricing/' }));
writeFileSync('public/404.html', page({ title: 'Not found | Refuge demo', desc: 'Page not found', body: notFound }));
copyFileSync('src/style.css', 'public/assets/style.css');
copyFileSync('src/favicon.svg', 'public/assets/favicon.svg');
writeFileSync('public/robots.txt', 'User-agent: *\nDisallow: /\n');
console.log('built');
