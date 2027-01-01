// Tiny static site generator: node build.mjs  ->  writes ./public
// Price, disclaimer, CTA labels, the coming-soon snackbar, and the roadmap
// Now/Soon feature names are read from src/proposed_offer.json (a local copy
// of refuge-demo packages/refuge_core/generated/proposed_offer.json) so this
// site stays aligned until Forgejo #15 is live.
import { mkdirSync, writeFileSync, copyFileSync, readFileSync } from 'node:fs';

const offer = JSON.parse(readFileSync('src/proposed_offer.json', 'utf8'));
for (const key of ['priceLabel', 'headline', 'disclaimer', 'comingSoonLabel', 'pilotCtaLabel', 'comingSoonSnackbar']) {
  if (typeof offer[key] !== 'string' || offer[key].length === 0) {
    throw new Error(`src/proposed_offer.json is missing a non-empty string "${key}"`);
  }
}
if (typeof offer.monthlyPriceUsd !== 'number' || typeof offer.isProposed !== 'boolean') {
  throw new Error('src/proposed_offer.json monthlyPriceUsd and isProposed have the wrong type');
}
if (!Array.isArray(offer.roadmapNow) || offer.roadmapNow.length === 0 || !Array.isArray(offer.roadmapSoon) || offer.roadmapSoon.length === 0) {
  throw new Error('src/proposed_offer.json roadmapNow and roadmapSoon must be non-empty arrays');
}

const site = {
  name: 'Refuge',
  banner: 'Demo, not live yet. This is a demonstration site. Nothing here is for sale, and all products shown are proposed.',
};

const SALES_MAILTO = 'mailto:sales@refugesite.com?subject=Refuge%20pilot%20inquiry';
const ENABLE_CONTACT_FORM = process.env.ENABLE_CONTACT_FORM === '1';

const nav = [
  ['/', 'Home'],
  ['/products/', 'Products'],
  ['/use-cases/', 'Use cases'],
  ['/compare/', 'Compare'],
  ['/roadmap/', 'Roadmap'],
  ['/pricing/', 'Pricing'],
  ['/pilot/', 'Pilots'],
  ['/contact/', 'Contact'],
];

const palettes = [
  { slug: 'clean-slate', label: 'Clean Slate', active: true },
  { slug: 'sage', label: 'Sage', active: false },
  { slug: 'monastic-dark', label: 'Monastic Dark', active: false },
  { slug: 'high-contrast', label: 'High Contrast', active: false },
];

const intentSamples = [
  {
    intent: 'comfort',
    label: 'Comfort Only',
    active: true,
    heading: 'Quiet check-in: Rough week at home',
    note: 'Author chose Comfort Only, so replies stay gentle with zero unsolicited advice.',
    idleLabel: 'Send quiet care',
    sentLabel: 'Quiet care sent',
    idleStatus: 'Care reaction cleared.',
    sentStatus: 'Quiet care sent gently with zero noisy alerts.',
  },
  {
    intent: 'prayer',
    label: 'Prayer Request',
    active: false,
    heading: 'Prayer note: Surgery on Thursday morning',
    note: 'Members can tap once to pray quietly without flooding the group chat.',
    idleLabel: 'I am praying',
    sentLabel: 'Praying noted',
    idleStatus: 'Prayer count cleared.',
    sentStatus: 'Praying noted quietly for the organizer.',
  },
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
      ['Made for any group', 'Courses work for any community that teaches, from a Bible study to a beginner running program or a music club listening guide.'],
      ['Discussion alongside', 'Members can talk about a lesson in the same place they watch it.'],
    ],
  },
  {
    slug: 'groups', name: 'Refuge for Churches and Groups',
    tag: 'A fit for faith groups, clubs, music clubs, and small communities.',
    lead: 'Refuge started with a faith-based community and is built for the people who run groups like it: pastors, organizers, club captains, and volunteers.',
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

const statusBadge = {
  live: '<span class="chip chip-live">In demo now</span>',
  built: '<span class="chip chip-built">Working in core app</span>',
  soon: '<span class="chip chip-soon">Soon</span>',
};

const rhythmCards = [
  {
    chrome: 'Study Group Home',
    badgeClass: 'chip-soon',
    badgeText: 'Prototype pattern',
    kicker: 'This week for BEMA & Bible groups',
    title: 'This Week: Episode 184',
    summary: 'Open straight to this week\'s listening link, discussion questions, and Thursday call button before scrolling chat.',
    rows: [
      ['Study notes & reflection prompt', 'Pinned', 'open'],
      ['Thursday 7:30 p.m. group call', '1-tap link', 'open'],
      ['Member notes (separate from prompts)', 'Calm feed', ''],
    ],
    footer: 'Built in our study-group layout; coming to shared packs next.',
  },
  {
    chrome: 'Running Club Schedule',
    badgeClass: 'chip-live',
    badgeText: 'Clickable demo',
    kicker: 'This week at 6:00 a.m.',
    title: 'Saturday Long Run',
    summary: 'Runners see this week\'s distance and pick a pace group in one tap, instead of hunting through 80 text messages.',
    rows: [
      ['8:30 /mi steady group', '4 going', 'open'],
      ['10:00 /mi conversational', '6 going', 'open'],
      ['11:00+ /mi run-walk', 'Be first', 'open'],
    ],
    footer: 'Try the sample pace board at the Running club demo.',
  },
  {
    chrome: 'Saturday Tee Sheet',
    badgeClass: 'chip-live',
    badgeText: 'Clickable demo',
    kicker: 'This Saturday morning',
    title: 'Four-Player Foursomes',
    summary: 'Golf captains post open times with a strict four-player cap and clear Full labels, so nobody double-books.',
    rows: [
      ['7:30 a.m. Group A', '4 of 4', 'full'],
      ['7:40 a.m. Group B', '3 of 4 open', 'open'],
      ['7:50 a.m. Group C', '1 of 4 open', 'open'],
    ],
    footer: 'Try the sample tee sheet at the Golf club demo.',
  },
  {
    chrome: 'K-pop Listening Club',
    badgeClass: 'chip-built',
    badgeText: 'Working in core app',
    kicker: 'This week\'s comeback listening party',
    title: 'Friday Tracklist & Album Notes',
    summary: 'Fans, youth groups, and families share comeback listening parties, track talk, and album notes in a quiet invite-only club.',
    rows: [
      ['Comeback listening party', 'Invite-only', 'open'],
      ['Spoiler-covered track notes', 'Tap to reveal', 'open'],
      ['Organizer Reported posts queue', 'One-tap hide', ''],
    ],
    footer: 'Built for the fictional Starlight Listening Club. The public clickable demo is not on the public demo website yet.',
  },
];

const renderRhythmCard = (c) => `
  <article class="rhythm-card">
    <div class="rhythm-chrome"><span>${c.chrome}</span><span class="chip ${c.badgeClass}">${c.badgeText}</span></div>
    <div class="rhythm-body">
      <p class="rhythm-kicker">${c.kicker}</p>
      <h3 class="rhythm-title">${c.title}</h3>
      <p class="text-small muted">${c.summary}</p>
      ${c.rows.map(([label, pill, tone]) => `<div class="rhythm-row"><span>${label}</span><span class="rhythm-pill ${tone}">${pill}</span></div>`).join('')}
      <p class="muted mb-0">${c.footer}</p>
    </div>
  </article>`;

const progressStages = [
  {
    cls: 'stage-done',
    chip: 'chip-live',
    label: 'Proven live',
    title: 'Running weekly in our own home community',
    text: 'The core community app runs every week for the faith-based community it was built with, including four calm reading palettes, gentle intent tags, care buttons, and spreadsheet import for past posts.',
  },
  {
    cls: 'stage-code',
    chip: 'chip-built',
    label: 'Built & tested',
    title: 'Core pieces verified in our open codebase',
    text: 'Separate private database box per community (with automated two-client sync & isolation tests), pre-launch server templates & operator runbook, per-group feature switches, shared club sign-ups, and calm GIPHY tools.',
  },
  {
    cls: 'stage-next',
    chip: 'chip-soon',
    label: 'Finishing next',
    title: 'Connecting offline catch-up in the app & video audio',
    text: 'Finishing real offline catch-up sync in the shared client app, polishing two-way audio on 10-person guest video rooms (no 40-minute limit), and preparing pre-launch server rollout.',
  },
  {
    cls: 'stage-plan',
    chip: 'chip-planned',
    label: 'Planned for pilots',
    title: 'White-glove onboarding & billing',
    text: 'Turning on early-access request delivery, self-serve billing, and 20-minute guided setups at a proposed ' + offer.priceLabel + ' per community. Nothing is for sale yet.',
  },
];

const liveProofDemos = [
  {
    id: 'community',
    title: 'Refuge Community Demo (Northstar Maker Collective)',
    href: 'https://demo.refugesite.com',
    cta: 'Open live community demo',
    img: '/assets/demo-community.svg',
    height: 673,
    alt: 'Live screenshot of the Refuge community demo for fictional Northstar Maker Collective showing a calm welcome banner, post composer, member strip, direct message box, and Home, Feed, and Profile tabs',
    caption: 'Live browser demo using fictional members and sample notes.',
  },
  {
    id: 'runclub',
    title: 'Running Club Schedule (Lakeside Run Club)',
    href: 'https://refuge-runclub-demo.web.app',
    cta: 'Open running club demo',
    img: '/assets/demo-runclub.svg',
    height: 500,
    alt: 'Live screenshot of the Lakeside Run Club demo showing the Live shared with everyone badge and weekly Tuesday and Thursday pace groups with one-tap I am in buttons',
    caption: 'Live shared pace board using made-up guest names; resets nightly.',
  },
  {
    id: 'golfclub',
    title: 'Golf League Tee Sheet (Cedar Hollow Golf Club)',
    href: 'https://refuge-golfclub-demo.web.app',
    cta: 'Open golf club demo',
    img: '/assets/demo-golfclub.svg',
    height: 673,
    alt: 'Live screenshot of the Cedar Hollow Golf Club demo showing the Live shared with everyone badge and Saturday morning four-player tee-time rows with Sign up buttons',
    caption: 'Live shared four-player tee sheet using made-up guest names; resets nightly.',
  },
];

const liveProofById = Object.fromEntries(liveProofDemos.map((d) => [d.id, d]));

const renderLiveProofCard = (d, extraClass = '') => `
  <figure class="card proof-card${extraClass ? ` ${extraClass}` : ''}">
    <a class="proof-frame" href="${d.href}"><img class="proof-img" src="${d.img}" alt="${escAttr(d.alt)}" width="800" height="${d.height}" loading="lazy"></a>
    <figcaption class="proof-body">
      <p class="mb-0"><span class="chip chip-live">Live demo &middot; fictional data</span></p>
      <h3>${d.title}</h3>
      <p class="proof-cap">${d.caption}</p>
      <p class="mb-0"><a href="${d.href}">${d.cta}</a></p>
    </figcaption>
  </figure>`;

const renderStageCard = (s) => `
  <article class="card ${s.cls}">
    <p><span class="chip ${s.chip}">${s.label}</span></p>
    <h3>${s.title}</h3>
    <p>${s.text}</p>
  </article>`;

const pilotSteps = [
  { num: '1', title: 'Share your group\'s rhythm', text: 'Once early access opens, you tell us your group name, how often you gather, and what feels frustrating about your current chat app.' },
  { num: '2', title: '20-minute friendly call', text: 'We walk through a live sample community configured with your kind of group so you can click around before committing to anything.' },
  { num: '3', title: 'White-glove setup by us', text: 'We set up your community name, colors, starting spaces, optional past-post spreadsheet import, and this-week rhythm card so you do not wrestle with settings.' },
  { num: '4', title: 'Calm trial with your leaders', text: 'Invite a handful of trusted leaders or volunteers first, test weekly calls and reflections together, and adjust anything before your wider group arrives.' },
];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s) => esc(s).replace(/"/g, '&quot;');

function page({ path, title, desc, body, current, script, bodyClass }) {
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
<body${bodyClass ? ` class="${escAttr(bodyClass)}"` : ''}>
<a class="skip" href="#main">Skip to content</a>
<div class="banner" role="status"><strong>Demo, not live yet.</strong> ${esc(site.banner.replace(/^Demo, not live yet\. /, ''))}</div>
<header class="site-header">
  <a class="brand" href="/"><svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#1f3a5f"/><path d="M16 6 6 14v12h7v-7h6v7h7V14z" fill="#f4c95d"/></svg><span>Refuge</span></a>
  <button class="nav-toggle js-nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav">Menu</button>
  <nav id="site-nav" class="site-nav" aria-label="Main">${links}</nav>
</header>
<main id="main">
${body}
</main>
<footer class="site-footer">
  <div class="wrap">
    <p><strong>Demo, not live yet.</strong> Refuge Sales Demo is a demonstration site. Products and pricing are proposed and may change. No customers, testimonials, or metrics are shown because there are none to show.</p>
    <p><a href="https://demo.refugesite.com">Try the live community demo</a> &middot; <a href="/use-cases/">See club demos</a> &middot; <a href="/pilot/">Pilots &amp; partners</a> &middot; <a href="${SALES_MAILTO}">Contact us</a></p>
    <p><a href="mailto:sales@refugesite.com">sales@refugesite.com</a> for pilots and pricing &middot; <a href="mailto:support@refugesite.com">support@refugesite.com</a> for help</p>
  </div>
</footer>
<div id="site-toast" class="toast" role="status" aria-live="polite" aria-atomic="true" data-message="${escAttr(offer.comingSoonSnackbar)}"></div>
${script ? `<script defer src="${script}"></script>\n` : ''}<script defer src="/assets/site.js"></script>
</body>
</html>
`;
}

const proposed = offer.isProposed ? '<span class="chip">Proposed</span>' : '';

const home = `
<section class="hero"><div class="wrap hero-split">
  <div>
    <p class="eyebrow">A calm home for your community</p>
    <h1>A quiet, members-only home built around your group's weekly rhythm.</h1>
    <p class="lead">Refuge is a community and app platform in active development for faith groups, study circles, running clubs, music clubs, and local clubs. Spaces and a feed are in the live demo now. Messages, events, and group video are coming soon, in one place that feels quiet and safe.</p>
    <p class="cta"><a class="btn" href="${SALES_MAILTO}">${esc(offer.pilotCtaLabel)}</a> <a class="btn ghost" href="${SALES_MAILTO}">Request early access</a> <a class="btn ghost" href="https://demo.refugesite.com">Try the live demo</a> <a class="btn ghost" href="/pilot/">How pilots &amp; direction work</a></p>
    <p class="hero-note"><strong>Honest status:</strong> Proposed ${esc(offer.priceLabel)} per community. Not open for sale yet. Zero paid customers or made-up metrics.</p>
  </div>
  <aside class="hero-card palette-playground js-palette-playground theme-clean-slate" aria-label="Interactive calm community preview">
    <div class="hero-card-head"><span class="hero-card-title">Calm Community Preview</span><span class="chip chip-built">Try it live</span></div>
    <p class="rhythm-kicker">1. Weekly Rhythm Comes First</p>
    <div class="rhythm-row"><span><strong>This Week:</strong> Group Study &amp; Call Link</span><span class="rhythm-pill open">1 tap</span></div>
    <p class="rhythm-kicker mt-1">2. Choose a Calm Reading Theme</p>
    <div class="palette-controls" role="group" aria-label="Choose a calm reading theme">
      ${palettes.map((p) => `<button type="button" class="palette-btn js-theme-btn" data-theme="${p.slug}" aria-pressed="${p.active}">${p.label}</button>`).join('')}
    </div>
    <p class="rhythm-kicker mt-1">3. Try a Gentle Intent Tag</p>
    <div class="palette-controls" role="group" aria-label="Choose a gentle intent tag">
      ${intentSamples.map((s) => `<button type="button" class="intent-btn js-intent-btn" data-intent="${s.intent}" aria-pressed="${s.active}">${s.label}</button>`).join('')}
    </div>
    ${intentSamples.map((s) => `<div class="intent-panel js-intent-panel" data-intent-panel="${s.intent}"${s.active ? '' : ' hidden'}>
      <p class="intent-panel-title">${s.heading}</p>
      <p class="intent-panel-note">${s.note}</p>
      <button type="button" class="care-btn js-care-btn" aria-pressed="false" data-label-idle="${s.idleLabel}" data-label-sent="${s.sentLabel}" data-status-idle="${s.idleStatus}" data-status-sent="${s.sentStatus}">${s.idleLabel}</button>
    </div>`).join('\n')}
    <p class="playground-status js-playground-status" role="status" aria-live="polite">Tap any theme or intent tag to feel the calm layout.</p>
  </aside>
</div></section>

<section class="wrap block" id="before-after">
  <h2>See the difference in 60 seconds</h2>
  <p class="lead dark">An illustrative example comparing a typical Friday-night group text with one calm Refuge Rhythm Card.</p>
  <div class="grid2">
    <article class="ba-card ba-before">
      <div class="ba-head"><strong>Before: Typical Group Text</strong><span class="chip chip-before">80+ buried texts</span></div>
      <div class="ba-thread">
        <div class="ba-bubble"><span class="ba-meta">Alex &middot; 8:14 p.m.</span>"Wait, are we meeting at 6:00 or 6:30 tomorrow?"</div>
        <div class="ba-bubble"><span class="ba-meta">Jordan &middot; 8:42 p.m.</span>"Still east parking lot? Sorry if you already answered this!"</div>
        <div class="ba-bubble"><span class="ba-meta">Taylor &middot; 9:18 p.m.</span>"Who is running the 10-minute pace group?"</div>
        <div class="ba-bubble"><span class="ba-meta">Sam &middot; 9:55 p.m.</span>"Scroll up about 40 messages, I posted the route map earlier."</div>
      </div>
      <p class="muted mb-0">Important weekly details vanish under side chatter, leaving newcomers hesitant to ask again.</p>
    </article>
    <article class="ba-card ba-after">
      <div class="ba-head"><strong>After: 1 Calm Refuge Rhythm Card</strong><span class="chip chip-live">Pinned at top</span></div>
      <p class="rhythm-kicker">Saturday 6:00 a.m. &middot; Oak Park Trailhead</p>
      <div class="rhythm-row"><span>8:30 /mi steady group</span><span class="rhythm-pill open">4 going</span></div>
      <div class="rhythm-row"><span>10:00 /mi conversational</span><span class="rhythm-pill open">6 going</span></div>
      <div class="rhythm-row"><span>11:00+ /mi run-walk</span><span class="rhythm-pill open">Join in 1 tap</span></div>
      <p class="muted mb-0">Members see time, place, and pace in five seconds, while calm conversation stays tidy below.</p>
    </article>
  </div>
  <p class="cta-dark"><a class="btn ghost-dark" href="/pilot/#share">Open the print-friendly 1-page summary</a></p>
</section>

<section class="wrap block" id="live-proof">
  <h2>See the live demos right now</h2>
  <p class="lead dark">Real screenshots captured from our working demo URLs. Every demo uses fictional clubs, made-up guest names, and sample data.</p>
  <div class="proof-grid">
    ${liveProofDemos.map((d) => renderLiveProofCard(d)).join('\n')}
  </div>
</section>

<section class="wrap block">
  <h2>Rhythm first, not an endless chat scroll</h2>
  <p class="lead dark">Chat feeds bury Tuesday's workout or this week's podcast notes. Refuge puts what your group is doing this week right at the top, tailored to your kind of community.</p>
  <div class="grid3">
    ${rhythmCards.map(renderRhythmCard).join('\n')}
  </div>
  <p class="cta-dark"><a class="btn" href="/use-cases/">See BEMA, running, golf &amp; music examples</a> <a class="btn ghost-dark" href="/pilot/">Read the pilot walkthrough</a></p>
</section>

<section class="wrap block">
  <h2>Quality calm design, including family-safe GIPHY tools</h2>
  <div class="grid2">
    <article class="card">
      <h3>Respectful visual comfort</h3>
      <p>Built from the ground up with four calming reading looks, larger text comfort, zero red unread-count pressure, and no loud surprises.</p>
      <ul>
        <li><strong>Works from one link on any phone:</strong> Members save your community straight to their home screen without app-store passwords, and optional native phone apps add extra media perks.</li>
        <li><strong>Calm GIPHY vs. standard chat tools:</strong> Circle already has a standard GIF button in its editor. Refuge's core community app goes further for sensitive groups: every GIF shows a calm still preview until you tap, enforces a strict <strong>PG family-safe</strong> ceiling, lets members turn their own words into <strong>animated text</strong>, and includes GIPHY Clips in the phone picker without autoplaying audio in the feed.</li>
      </ul>
      <p class="muted mb-0"><span class="chip chip-built">Working in our core app</span> Planned for the shared white-label platform.</p>
    </article>
    <article class="calm-gif-card">
      <p class="rhythm-kicker">Interactive Preview (HTML/CSS Only)</p>
      <h3>Calm tap-to-play GIPHY &amp; Animated Text</h3>
      <p class="muted">GIFs and custom text stickers stay still in the reading feed so sensitive readers never get startled by flashing motion.</p>
      <details class="calm-gif-demo">
        <summary>Tap to preview animated text</summary>
        <div class="gif-stage">
          <span class="gif-phrase">Way to finish your first 5K!</span>
          <p class="gif-meta">Playing gently after your tap. Zero surprise sound in the feed.</p>
        </div>
      </details>
      <p class="gif-meta"><strong>PG family-safe ceiling enforced</strong> &middot; Custom phrases on web &amp; phone &middot; <strong>Powered by GIPHY</strong></p>
    </article>
  </div>
</section>

<section class="wrap block">
  <h2>How much is already accomplished (honest snapshot)</h2>
  <p class="lead dark">We want organizers, partners, and investors to see both our real momentum and what is still under construction.</p>
  <div class="grid4">
    ${progressStages.map(renderStageCard).join('\n')}
  </div>
</section>

<section class="wrap block">
  <h2>Built for the people who keep groups alive</h2>
  <div class="grid3">
    <article class="card card-warm">
      <p><span class="chip chip-live">For Community Organizers</span></p>
      <h3>Simple setup, zero tech headache</h3>
      <p>20-minute friendly onboarding where we set up your colors, spaces, past-post spreadsheet import, and custom weekly rhythm card.</p>
      <p><a href="/pilot/#how-pilots-work">See how a pilot works</a></p>
    </article>
    <article class="card">
      <p><span class="chip chip-built">For Salespeople, Partners &amp; Helpers</span></p>
      <h3>High-trust white-glove partnerships</h3>
      <p>Clear positioning against Circle, Discord, BAND, and GroupMe, plus fast custom modules for ministries, coaching guilds, and clubs.</p>
      <p><a href="/pilot/#partners">Partner &amp; helper guide</a></p>
    </article>
    <article class="card card-navy">
      <p><span class="chip chip-planned">For Investors &amp; Early Backers</span></p>
      <h3>Half the cost, low overhead, real proof</h3>
      <p>Proposed ${esc(offer.priceLabel)} vs. $89 to $199/mo creator tools, backed by separate private databases and one shared web and mobile foundation.</p>
      <p><a href="/pilot/#investors">Candid investor view</a></p>
    </article>
  </div>
</section>

<section class="wrap block"><h2>What is in the box ${proposed}</h2>
<div class="grid2">
${products.map((p) => `  <article class="card"><h3><a href="/products/${p.slug}/">${p.name}</a></h3><p>${p.tag}</p><p><a href="/products/${p.slug}/">Learn more</a></p></article>`).join('\n')}
</div></section>

<section class="wrap block" id="coming-soon"><div class="soon">
  <h2>${esc(offer.comingSoonLabel)}</h2>
  <p class="big">Not live yet.</p>
  <p>Refuge is in development. Nothing is for sale yet. Write to <a href="${SALES_MAILTO}">sales@refugesite.com</a> about a pilot or pricing, or <a href="mailto:support@refugesite.com">support@refugesite.com</a> for help. In the meantime, open the <a href="https://demo.refugesite.com">live community demo</a> to see how it feels.</p>
  <p><a class="btn" href="${SALES_MAILTO}">${esc(offer.pilotCtaLabel)}</a></p>
</div></section>`;

const productsIndex = `
<section class="hero small"><div class="wrap"><p class="eyebrow">Proposed products</p><h1>Pick what your community needs.</h1><p class="lead">These are proposed products. Names, scope, and availability may change before anything launches.</p></div></section>
<section class="wrap block"><div class="grid2">
${products.map((p) => `  <article class="card"><h2><a href="/products/${p.slug}/">${p.name}</a> ${proposed}</h2><p>${p.tag}</p><p><a href="/products/${p.slug}/">Learn more</a></p></article>`).join('\n')}
</div></section>`;

const productPage = (p) => `
<section class="hero small"><div class="wrap"><nav class="breadcrumb" aria-label="Breadcrumb"><a href="/products/">&larr; All Refuge products</a></nav><p class="eyebrow">${proposed} product</p><h1>${p.name}</h1><p class="lead">${p.lead}</p>
<p class="cta"><a class="btn" href="${SALES_MAILTO}">${esc(offer.pilotCtaLabel)}</a> <a class="btn ghost" href="/pricing/">See pricing</a></p></div></section>
<section class="wrap block"><h2>What it would include</h2>
<div class="grid2">
${p.features.map(([t, d]) => `  <article class="card"><h3>${t}</h3><p>${d}</p></article>`).join('\n')}
</div>
<p class="note">Proposed scope. Features described here are drawn from what the Refuge project is building or exploring, and are not a promise of availability.</p>
<p><a href="/products/">&larr; All products</a></p></section>`;

const pricing = `
<section class="hero small"><div class="wrap"><p class="eyebrow">Proposed pricing</p><h1>${esc(offer.headline)}</h1><p class="lead">${esc(offer.disclaimer)}</p></div></section>
<section class="wrap block">
<div class="soon coming-soon-card">
  <p class="eyebrow">${proposed} price</p>
  <p class="price" aria-label="${escAttr(`Proposed price: ${offer.priceLabel}`)}">${esc(offer.priceLabel)}</p>
  <p class="note">${esc(offer.disclaimer)}</p>
</div>
<div class="grid3 mt-2">
${tiers.map((t) => `  <article class="card tier"><h2>${t.name}</h2><p class="muted">${t.who}</p><ul>${t.items.map((i) => `<li>${i}</li>`).join('')}</ul><p class="muted">${proposed} tier, contents may change.</p></article>`).join('\n')}
</div>
<div class="card card-warm mt-2">
  <h2>White-glove onboarding &amp; agile custom group touches</h2>
  <p>Busy leaders should not have to fight settings pages. When pilots open, we plan to offer optional hands-on setup (name, colors, spaces, past-post import, and custom weekly rhythm cards for clubs, music clubs, or study groups) without enterprise agency bills.</p>
  <p class="mb-0"><a href="/pilot/">Read the 4-step pilot walkthrough &amp; partner guide</a></p>
</div>
<p class="center"><a class="btn" href="${SALES_MAILTO}">${esc(offer.pilotCtaLabel)}</a></p></section>`;

const useCases = [
  {
    id: 'study',
    name: 'Weekly study & BEMA discussion groups',
    lead: 'Built for groups gathered around a shared weekly teaching rhythm, podcast episode, or Scripture reading.',
    items: [
      ['Weekly study rhythm card pinning this week\'s episode, reading notes, and prompt right at the top', 'built'],
      ['Spaces and a feed keeping weekly reflections separate from casual fellowship chat', 'live'],
      ['Optional private reflections visible only between a learner and their group leader', 'soon'],
      ['Courses module where non-technical leaders drop video lessons and discussion prompts in order', 'soon'],
      ['Group video for weekly calls with guest links so visitors join by name with mic muted first', 'soon'],
    ],
  },
  {
    id: 'running',
    name: 'Running clubs',
    proofId: 'runclub',
    demo: ['https://refuge-runclub-demo.web.app', 'Try the running club schedule demo', 'Pick a pace group for this week\'s runs and RSVP (8:30 /mi, 10:00 /mi, or 11:00+ /mi).'],
    lead: 'A friendly place for the group that meets at 6 a.m., organized by weekly rhythm and pace.',
    items: [
      ['Spaces by pace or distance (beginners, 5K, long run) and a feed for encouragement', 'live'],
      ['Calm GIPHY celebrations with still previews, PG safety, and custom animated text ("Way to finish your 5K!")', 'built'],
      ['Events for weekly runs, race mornings, and pace-group RSVPs', 'soon'],
      ['Direct messages for carpools and run partners', 'soon'],
      ['Group video for coaching Q&As and guest links for first-time runners', 'soon'],
    ],
  },
  {
    id: 'golf',
    name: 'Golf clubs and leagues',
    proofId: 'golfclub',
    demo: ['https://refuge-golfclub-demo.web.app', 'Try the golf tee-time sign-up demo', 'Sign up for a Saturday tee time, four players per group.'],
    lead: 'A members-only home for a club, a league, or a weekly foursome.',
    items: [
      ['Announcements space and a calm feed for course notes, league news, and photos', 'live'],
      ['Events for tournaments, Saturday tee sheets, and league pairings', 'soon'],
      ['Direct messages to line up a weekday nine', 'soon'],
      ['Group video for rules nights and guest links for prospective members', 'soon'],
    ],
  },
  {
    id: 'music',
    name: 'Music clubs and the K-pop Listening Club',
    lead: 'A calm, invite-only home for fans, youth groups, and families who want comeback listening parties, track discussions, and album notes without ads, stranger messages, or an endless recommendation feed.',
    items: [
      ['Weekly listening-party rhythm card with this week\'s tracklist, comeback countdown, and album notes pinned at the top', 'built'],
      ['Spaces for announcements, a comeback lounge, listening parties, and fan art, with a calm feed for track talk', 'built'],
      ['Spoiler-friendly discussion controls so track and comeback notes stay covered until a member taps to reveal them', 'built'],
      ['Invite-only club entry with verified accounts and organizer-issued invite codes that expire and have limited uses', 'built'],
      ['Events for listening parties and group video with guest links for a family watch-along', 'soon'],
    ],
    extra: `
<div class="card card-warm mt-2" id="kpop-safety">
  <h3>Preteen safety and moderation for the K-pop Listening Club</h3>
  <p>The featured sample is the fictional Starlight Listening Club. These safety pieces are working in the core app. The public clickable K-pop demo is not live yet, so this page describes the safety features without sending you to a sample club that is not showing them.</p>
  <div class="grid2 mt-1">
    <article class="card">
      <h3>Invite-only access</h3>
      <p>Members enter through a verified account and an organizer-issued invite code. Codes expire and have limited uses. There is no open public discovery and no unsolicited stranger messages.</p>
      <p class="mb-0">${statusBadge.built}</p>
    </article>
    <article class="card">
      <h3>Clear club rules at join time</h3>
      <p>Before entering, each member picks a nickname and agrees to the club rules: be kind, never share a full name, school, address, or phone number, and tell an organizer if something feels wrong.</p>
      <p class="mb-0">${statusBadge.built}</p>
    </article>
    <article class="card">
      <h3>Built-in safety and reporting</h3>
      <p>Members can report a post in one tap. Spoiler-tagged notes stay covered until tapped. Direct messages stay off until an organizer turns them on and both members opt in. Preteen-appropriate calm-tech boundaries keep the club quiet and kind.</p>
      <p class="mb-0">${statusBadge.built}</p>
    </article>
    <article class="card">
      <h3>Organizer moderation and audit log</h3>
      <p>Organizers work from a dedicated Reported posts queue. One-click hide actions update member feeds right away. An audit log records reports, hides, invites, joins, and role changes. That activity history cannot be changed or deleted, so organizers can see what happened.</p>
      <p class="mb-0">${statusBadge.built}</p>
    </article>
    <article class="card">
      <h3>Interactive Demo Mode</h3>
      <p>Organizers and parents can preview both Organizer and Member views in Demo Mode, with sample reports and no real member accounts. The public clickable K-pop demo is coming soon, after the public demo website is updated.</p>
      <p class="mb-0">${statusBadge.built} ${statusBadge.soon}</p>
    </article>
  </div>
</div>`,
  },
  {
    id: 'groups',
    name: 'Churches and small communities',
    proofId: 'community',
    demo: ['https://demo.refugesite.com', 'Open the live community demo', 'Explore a sample member feed and spaces for fictional Northstar Maker Collective.'],
    lead: 'Shaped alongside a real faith community that wanted calm connection all week long.',
    items: [
      ['Calm, sensory-friendly themes and spaces with an organizer welcome message', 'live'],
      ['Gentle intent tags, care responses, and PG-safe calm GIPHY support', 'built'],
      ['Direct messages, events, and digest notifications built to stay quiet', 'soon'],
      ['Group video calls with guest links and Courses for sequential teaching', 'soon'],
    ],
  },
];

const useCasesPage = `
<section class="hero small"><div class="wrap"><p class="eyebrow">${proposed} use cases</p><h1>Made for groups shaped by a weekly rhythm.</h1><p class="lead">These are honest illustrations of how different groups can use Refuge. Each line shows what is in the live demo today, what works in our core codebase, and what is coming soon.</p><p class="cta"><a class="btn" href="https://refuge-runclub-demo.web.app">Running club demo</a> <a class="btn ghost" href="https://refuge-golfclub-demo.web.app">Golf club demo</a> <a class="btn ghost" href="https://demo.refugesite.com">Community demo</a> <a class="btn ghost" href="/use-cases/#music">Music clubs</a> <a class="btn ghost" href="/pilot/">How white-glove setup works</a></p><p>Three clickable browser demos using fictional clubs, made-up guest names, and sample data. Music clubs, including the K-pop Listening Club, are illustrated here from the core app; their public clickable demo is not live yet.</p></div></section>
${useCases.map((u) => `<section class="wrap block" id="${u.id}"><h2>${u.name}</h2><p class="lead dark">${u.lead}</p><div class="card"><ul>${u.items.map(([text, st]) => `<li>${text} ${statusBadge[st]}</li>`).join('')}</ul></div>${u.demo ? `<p class="cta-dark"><a class="btn" href="${u.demo[0]}">${u.demo[1]}</a></p><p class="muted">${u.demo[2]} Live shared demo with made-up guest names; resets nightly.</p>` : ''}${u.proofId ? renderLiveProofCard(liveProofById[u.proofId], 'proof-card-inline') : ''}${u.extra || ''}</section>`).join('\n')}
<section class="wrap block"><p class="note">Proposed scope. Every badge above reflects what is live in the web demo today vs. built in our core app or coming soon; see the <a href="/roadmap/">roadmap</a> or <a href="/pilot/">pilot overview</a> for details.</p>
<p class="cta-dark"><a class="btn" href="${SALES_MAILTO}">Contact us</a></p></section>`;

const refugeFocus = [
  'Rhythm-first home: your group\'s weekly study, run schedule, tee sheet, or listening-party tracklist sits front and center instead of getting buried in chat.',
  'Calm, PG-safe GIPHY tools: while standard tools only drop looping GIFs, Refuge\'s core app keeps still previews calm until tapped, filters to PG, supports custom Animated Text phrases, and includes mobile GIPHY Clips with Powered by GIPHY attribution.',
  'Members-only privacy: each community is kept in its own separate private data box, never mixed with other groups and never sold.',
  'Proposed ' + offer.priceLabel + ' community pricing: roughly half the price of creator suites ($89 to $199/mo), built for churches, study groups, clubs, and music clubs rather than ad funnels.',
  'White-glove setup & agile custom modules: friendly 20-minute onboarding plus fast custom rhythm cards without enterprise prices.',
];
const rivals = [
  { id: 'circle', name: 'Circle', src: 'https://circle.so/pricing', says: ['Its pricing page lists plans starting at $89 per month on annual billing, with a free 14-day trial.', 'Plans list community, courses, live events, direct messaging, a standard GIF picker inside its text editor, and iOS, Android and desktop apps.', 'Custom branded mobile apps are listed on its Circle Plus plan, which has custom pricing.'], pick: 'Circle is a mature product aimed at creators and businesses running paid communities today. If you need payments, automation, and a hosted product now, it is a strong choice.', diff: 'Circle starts around $89/mo and focuses on paid creator businesses. Circle includes a standard GIF search in its editor, whereas Refuge\'s core app adds calm still previews (no surprise flashing), an automatic PG rating ceiling, custom Animated Text phrases, and phone GIPHY Clips with Powered by GIPHY attribution. Refuge also puts your weekly rhythm first and offers white-glove custom group touches at a proposed ' + offer.priceLabel + '. Refuge is not live for purchase yet, so Circle wins today if you need an immediate live platform.' },
  { id: 'discord', name: 'Discord', src: 'https://discord.com/', says: ['Its home page describes group chat for playing games and hanging out with friends, or building a worldwide community.', 'It highlights voice, video, and text chat in customizable spaces.'], pick: 'Discord is where many people already are, and it is built for fast, casual chat and voice.', diff: 'Refuge is built for a single members-only community with a calmer, rhythm-first layout for study groups and clubs, rather than a fast-moving chat network.' },
  { id: 'band', name: 'BAND', src: 'https://www.band.us/about/intro', says: ['Its site describes an app for groups with posts, shared calendars, messages, files, polls, and sign-ups.', 'It says the service is free and supported by non-intrusive ads, and that it never sells your data.', 'It lists admin controls over who can post, comment, or chat.'], pick: 'BAND is a good fit for teams and clubs that need scheduling, RSVPs, and announcements today, at no cost.', diff: 'Refuge is not ad-supported by design, highlights weekly rhythm cards alongside calm reading themes, and adds group video calls and courses on the roadmap. Refuge is not live yet, so BAND wins on availability today.' },
  { id: 'groupme', name: 'GroupMe', src: 'https://www.groupme.com/en-US/', says: ['Its site presents group chat, with use cases listed for campus, high school, non-profit, and friends.', 'The site footer shows it is a Microsoft product.'], pick: 'GroupMe is quick for informal group texting, such as a team, a class, or a friend group.', diff: 'Refuge keeps your weekly schedule, study notes, calm discussions, and upcoming group calls organized so important details never vanish in a long text thread.' },
];
const comparePage = `
<section class="hero small"><div class="wrap"><p class="eyebrow">Comparisons</p><h1>How Refuge compares, fairly.</h1><p class="lead">Each tool below is good at something. Refuge is not live for public sign-ups yet, so for many groups today the right choice is one of them.</p></div></section>
<section class="wrap block"><h2>What Refuge focuses on</h2><div class="card"><ul>${refugeFocus.map((f) => `<li>${f}</li>`).join('')}</ul></div>
<p class="table-scroll-hint">Swipe sideways on narrow screens to compare every column.</p>
<div class="table-wrap" tabindex="0" role="region" aria-label="Feature comparison table"><table class="compare-table">
  <thead><tr><th>What organizers care about</th><th>Typical chat &amp; creator tools</th><th>Refuge direction</th></tr></thead>
  <tbody>
    <tr><td><strong>Weekly group rhythm</strong></td><td>Buried under chat messages or general activity feeds</td><td>Pinned this-week card at the top for studies, runs, golf, and listening parties</td></tr>
    <tr><td><strong>GIFs &amp; fun expression</strong></td><td>Circle offers standard editor GIFs; chat apps autoplay loops</td><td>Still previews until tapped, strict PG filter, custom animated text, phone Clips (Powered by GIPHY)</td></tr>
    <tr><td><strong>Sensory &amp; notification calm</strong></td><td>Unread badges, noisy pings, bright feeds</td><td>Four soothing themes, zero red unread stress, gentle care tags</td></tr>
    <tr><td><strong>Cost &amp; onboarding</strong></td><td>$89 to $199+/mo creator suites plus video bills, or ad-supported free chat</td><td>Proposed ${esc(offer.priceLabel)} per community with 20-minute white-glove setup</td></tr>
  </tbody>
</table></div>
<p class="note">Competitor details below come from each company's public website, checked in November and December 2026, and may change. We include no invented statistics or rankings.</p></section>
${rivals.map((r) => `<section class="wrap block" id="${r.id}"><h2>Refuge vs ${r.name}</h2><div class="grid2"><article class="card"><h3>What ${r.name} says on its site</h3><ul>${r.says.map((x) => `<li>${x}</li>`).join('')}</ul><p class="muted">Source: <a href="${r.src}" rel="noopener">${r.src.replace('https://', '')}</a></p></article><article class="card"><h3>Where each fits</h3><p><strong>Choose ${r.name} if:</strong> ${r.pick}</p><p><strong>Where Refuge differs:</strong> ${r.diff}</p></article></div></section>`).join('\n')}`;

const roadmap = {
  Now: [...offer.roadmapNow, 'A live community demo you can open in your browser at demo.refugesite.com.', 'Core community app foundation already running every week for a real faith-based community with calm, sensory-friendly themes.', 'Small club demos: a running club schedule and a golf tee-time sheet.', 'K-pop Listening Club safety and moderation built in the core app, including invite-only entry, club rules, reporting, and an organizer audit log. The public clickable demo is not on the public demo website yet.'],
  Soon: [...offer.roadmapSoon, 'Group video calls with guest links.', 'Automatic nightly backups, tested so they can actually be restored.', 'Sample members and conversations in the demo, so it feels lived in.', 'Safe video-call links for visitors trying the demo.', 'Guided tours and a leader view in the demo.', 'Better phone layouts and accessibility.', 'A public clickable K-pop Listening Club demo, after the public demo website is updated.'],
  Planned: ['Courses for teaching in sequence, usable by any community.', 'Use the app even with a weak or no signal, and catch up when you reconnect.', 'Your own colors, logo, and name for each community.', 'Pricing and pilot groups, once the product is ready. Nothing is for sale today.'],
};
const roadmapPage = `
<section class="hero small"><div class="wrap"><p class="eyebrow">Roadmap</p><h1>Now, soon, and planned.</h1><p class="lead">Honest snapshot as of December 15, 2026. Plans may change.</p></div></section>
<section class="wrap block"><div class="grid3">${Object.entries(roadmap).map(([k, v]) => `<article class="card col-${k.toLowerCase()}"><h2>${k}</h2><ul>${v.map((i) => `<li>${i}</li>`).join('')}</ul></article>`).join('')}</div>
<div class="card card-navy mt-2">
  <h2>Already built behind the scenes vs. in progress (honest engineering snapshot)</h2>
  <p>We separate what is already verified in code from active work in progress and items still waiting on owner deployment and device testing:</p>
  <ul>
    <li><strong>Built in code &amp; automated tests (not live production yet):</strong> Separate private community data boxes, zero third-party vendor lock-in (a self-owned open-source database and sync engine), secure sign-in token handoff, atomic writes that block cross-group edits, automated two-client sync and data-isolation verification tests, pre-launch server deployment templates with an operator runbook, and per-group feature switches.</li>
    <li><strong>In progress (pending verification):</strong> Real offline client app sync wiring in active review, config-only multi-chapter starter packs (zero separate code branches), porting our four live calm reading themes with large-text overflow safety into the new shared codebase, member profile directory, and feed authoring polish.</li>
    <li><strong>Pending owner deploy &amp; device QA:</strong> Hosted server rollout of the pre-launch sync server stack, phone emulator test recordings, and opening early white-glove onboarding &amp; early-access intake (<a href="/pilot/#investor-milestones">details on Pilots</a>).</li>
  </ul>
  <p class="mb-0"><a href="/pilot/#where-we-are-going">See the full December 2026 organizer, partner &amp; investor breakdown</a></p>
</div>
<p class="note">Have a feature your group needs? <a href="${SALES_MAILTO}">Tell us about it</a>.</p></section>`;

const organizerFaqs = [
  {
    q: 'Do my members have to download an app or remember app-store passwords?',
    a: 'No. Every group works from one web link on any phone, so members can save your community straight to their phone home screen with zero app-store passwords or gatekeepers.',
    open: true,
  },
  {
    q: 'Can we keep our past introductions or weekly notes?',
    a: 'Yes. During a proposed 20-minute white-glove setup, our optional spreadsheet import tool brings over past introductions, reading prompts, or key group notes so your community keeps its memory.',
    open: false,
  },
  {
    q: 'What does switching from Circle, Discord, GroupMe, or BAND look like?',
    a: 'Instead of wrestling with settings pages, we set up your colors, 3 to 6 starting spaces, and your weekly rhythm card with you on a 20-minute call. If you rely on live paid subscriptions today, Circle remains a solid live option while Refuge is in development.',
    open: false,
  },
  {
    q: 'Can leaders stay in control of who joins and what gets emailed?',
    a: 'Yes. Communities are invite-only and members-only, kept in separate private data boxes, with calm digest notifications instead of noisy pings.',
    open: false,
  },
];

const partnerChapters = [
  {
    tag: 'Sample study chapter',
    title: 'Northside Study Circle',
    detail: 'Weekly podcast & reading card pinned at top; private leader reflection option queued.',
    isolation: 'Separate private data box #1',
  },
  {
    tag: 'Sample running chapter',
    title: 'Oak Park Running Chapter',
    detail: 'Saturday 6:00 a.m. pace sign-ups + calm tap-to-play celebration notes.',
    isolation: 'Separate private data box #2',
  },
  {
    tag: 'Sample league chapter',
    title: 'Westside Golf League',
    detail: 'Capped four-player Saturday tee sheet with clear Full labels.',
    isolation: 'Separate private data box #3',
  },
  {
    tag: 'Sample music chapter',
    title: 'Starlight Listening Club',
    detail: 'Invite-only K-pop listening parties, spoiler-covered track notes, and an organizer Reported posts queue.',
    isolation: 'Separate private data box #4',
  },
];

const demoScriptSteps = [
  { time: '0:00-0:45', label: 'Start on / (Home)', note: 'Let leaders click the 4 calm themes, try Comfort Only vs. Prayer Request, scan the 60-second Before/After, live screenshots, and rhythm-first cards, and tap the interactive calm GIPHY preview.' },
  { time: '0:45-1:30', label: 'Open demo.refugesite.com', note: 'Show real Spaces and a live calm Feed in the browser demo while noting it uses sample demo content.' },
  { time: '1:30-2:15', label: 'Visit /use-cases/', note: 'Walk through the live Running and Golf club demos (plus screenshots), then the K-pop Listening Club safety cards. Point clearly to every Soon badge, and note that the public K-pop demo is not on the public demo website yet.' },
  { time: '2:15-3:00', label: 'Close on /pilot/#how-pilots-work', note: 'Explain the proposed 20-minute white-glove setup and confirm nothing is for sale or collecting emails yet.' },
];

const investorMilestones = [
  {
    cls: 'ms-code',
    badge: 'chip-built',
    label: 'Built in code & automated tests (not live production yet)',
    text: 'Self-owned open-source database and offline sync foundation with zero third-party vendor lock-in, secure sign-in token exchange, atomic group writes that block cross-community leaks, automated two-client sync and data-isolation verification tests, pre-launch server deployment templates with an operator runbook, and a shared web/iPhone/Android shell.',
  },
  {
    cls: 'ms-wip',
    badge: 'chip-soon',
    label: 'In progress (pending verification)',
    text: 'Real offline client app sync wiring in active review, config-only starter packs for new chapters (zero separate code copies), porting our four live calm themes with large-text overflow safety into the new shared codebase, member profile directory, and feed authoring polish.',
  },
  {
    cls: 'ms-gated',
    badge: 'chip-planned',
    label: 'Pending owner deploy & device QA',
    text: 'Hosted server rollout of the pre-launch sync server stack, phone emulator test recordings, and opening early white-glove onboarding & early-access intake.',
  },
];

const nextThreeMilestones = [
  {
    step: 'Milestone 1',
    title: 'Real offline client app sync verified',
    outcome: 'Observable check: open offline client app sync wiring merges with automated tests proving two devices stay in sync across offline periods.',
  },
  {
    step: 'Milestone 2',
    title: 'Pre-launch server rollout & phone QA recordings',
    outcome: 'Observable check: owner rolls out the pre-launch server stack and publishes phone emulator walkthroughs of calm themes and member profiles.',
  },
  {
    step: 'Milestone 3',
    title: 'Early-access intake & first guided white-glove pilot',
    outcome: 'Observable check: early-access request delivery turns on at /contact/, billing is verified, and the first founding community completes a 20-minute guided onboarding.',
  },
];

const pilotPage = `
<section class="hero small"><div class="wrap">
  <p class="eyebrow">Proposed pilots &amp; where we are going</p>
  <h1>Plain answers for organizers, partners, and investors.</h1>
  <p class="lead">${esc(offer.headline)} ${esc(offer.disclaimer)} Here is how pilots would work once open, what is already built, and where Refuge is headed.</p>
  <p class="cta"><a class="btn" href="${SALES_MAILTO}">${esc(offer.pilotCtaLabel)}</a> <a class="btn ghost" href="#where-we-are-going">See progress snapshot</a> <a class="btn ghost" href="#share">1-page summary</a> <a class="btn ghost" href="#investors">Investor view</a></p>
</div></section>
<nav class="pilot-toc" aria-label="On this page"><div class="wrap pilot-toc-inner">
  <a href="#how-pilots-work">How pilots work</a>
  <a href="#organizer-faq">FAQ</a>
  <a href="#where-we-are-going">Progress</a>
  <a href="#partners">Partners</a>
  <a href="#investors">Investors</a>
  <a href="#share">1-page summary</a>
</div></nav>

<section class="wrap block" id="how-pilots-work">
  <h2>How a proposed white-glove pilot works</h2>
  <p class="lead dark">No long tech checklist. When pilots open, you bring your people and your weekly rhythm, and we do the setup work for you.</p>
  <div class="step-grid">
    ${pilotSteps.map((s) => `<article class="step-card"><span class="step-num">${s.num}</span><h3>${s.title}</h3><p class="mb-0">${s.text}</p></article>`).join('\n')}
  </div>
  <div class="grid2 mt-2">
    <article class="card card-warm">
      <h3>What you bring</h3>
      <ul>
        <li>Your community name, logo, and preferred colors</li>
        <li>Your 3 to 6 starting spaces and group guidelines</li>
        <li>Optional spreadsheet export of past introductions to preserve community memory</li>
        <li>Your weekly rhythm (study episode link, run schedule, or Saturday tee sheet)</li>
      </ul>
    </article>
    <article class="card">
      <h3>Agile custom possibilities</h3>
      <p>Because Refuge is built from snap-together community modules, we can tailor a custom rhythm card or workflow quickly for early groups without heavy agency retainers.</p>
      <ul>
        <li>Weekly study companion cards with optional private reflections</li>
        <li>Pace-group RSVPs or capped four-player sign-up sheets</li>
        <li>Sequential video lessons with downloadable guides</li>
      </ul>
    </article>
  </div>
</section>

<section class="wrap block" id="organizer-faq">
  <h2>Organizer FAQ &amp; migration checklist</h2>
  <p class="lead dark">Plain answers for pastors, study hosts, and club captains considering a calmer move from Circle, Discord, GroupMe, or BAND.</p>
  <div class="faq-list">
    ${organizerFaqs.map((f) => `<details class="faq-item"${f.open ? ' open' : ''}><summary>${f.q}</summary><p class="mb-0">${f.a}</p></details>`).join('\n')}
  </div>
</section>

<section class="wrap block" id="where-we-are-going">
  <h2>Where we are going (December 15, 2026)</h2>
  <p class="lead dark">Transparency matters more than hype. Refuge is not ready for self-serve sign-ups today. Here is what is already real vs. still ahead.</p>
  <div class="grid4">
    ${progressStages.map(renderStageCard).join('\n')}
  </div>
</section>

<section class="wrap block" id="partners">
  <h2>For salespeople, partners &amp; helpers</h2>
  <div class="grid2">
    <article class="card">
      <h3>Who Refuge helps most</h3>
      <p>Churches, weekly study circles, running and golf clubs, music clubs, care groups, and neurodivergent communities who feel pushed out by ad-driven social feeds or priced out of $89 to $199/mo creator platforms.</p>
      <ul>
        <li><strong>What to demo today:</strong> Walk leaders through <a href="https://demo.refugesite.com">the live community demo</a> and the <a href="/use-cases/">running &amp; golf club demos</a>, then the <a href="/use-cases/#music">K-pop Listening Club safety notes</a>, while clearly noting which pieces are still sample data, built in the core app, or coming soon.</li>
        <li><strong>When to recommend another tool:</strong> If a group needs live payments, complex marketing automations, or 100% turnkey production today, recommend <a href="/compare/#circle">Circle</a> or <a href="/compare/#band">BAND</a> honestly.</li>
      </ul>
    </article>
    <article class="card card-warm">
      <h3>How partners &amp; helpers plug in</h3>
      <p>Technology cannot replace trusted relationships with pastors, club captains, and community organizers. Partners can contribute in a non-technical lane:</p>
      <ul>
        <li>Introduce founding organizers who want a calmer weekly home</li>
        <li>Help shape white-glove onboarding and turnkey starter study templates</li>
        <li>Spot vertical rhythms where one custom card unlocks dozens of local chapters</li>
      </ul>
    </article>
  </div>

  <div class="card mt-2" id="partner-chapters">
    <h3>Partner co-branding &amp; multi-chapter preview</h3>
    <p><strong>Same-partner shared setup (fictional example):</strong> One regional ministry or club network shares a single configuration pack — partner logo &amp; accent palette, community guidelines, and four starter spaces (<strong>Welcome</strong>, <strong>This Week</strong>, <strong>Announcements</strong>, and <strong>Care &amp; Prayer</strong>) — while each local chapter gets its own weekly rhythm card and its own separate private data box:</p>
    <div class="chapter-grid">
      ${partnerChapters.map((c) => `<article class="chapter-card"><span class="chip chip-built">${c.tag}</span><h4>${c.title}</h4><p class="text-small">${c.detail}</p><p class="muted mb-0"><strong>Isolation:</strong> ${c.isolation}</p></article>`).join('\n')}
    </div>
  </div>

  <div class="grid2 mt-2" id="demo-script">
    <article class="card">
      <h3>3-minute live demo walkthrough</h3>
      <p class="muted">Keep demos focused, calm, and honest with zero exaggerated claims:</p>
      <ol class="script-list">
        ${demoScriptSteps.map((s) => `<li><span class="time-badge">${s.time}</span><strong>${s.label}:</strong> ${s.note}</li>`).join('\n')}
      </ol>
    </article>
    <article class="card card-warm">
      <h3>Honest objection handling &amp; Soon guardrails</h3>
      <ul>
        <li><strong>Features still marked Soon:</strong> Always clearly tell leaders that <strong>Events</strong>, <strong>Direct messages</strong>, <strong>Group video</strong>, <strong>Guest links</strong>, and <strong>Courses</strong> are not open in the live demo yet.</li>
        <li><strong>"Why ${esc(offer.priceLabel)}?":</strong> Explain it is a proposed flat monthly community price (${esc(offer.disclaimer)}) built to stay about half the cost of $89 to $199/mo creator tools.</li>
        <li><strong>"We need live launch this week":</strong> Recommend <strong>Circle</strong> (paid creator features live now) or <strong>BAND</strong> (free group calendars today) transparently.</li>
      </ul>
    </article>
  </div>
</section>

<section class="wrap block" id="investors">
  <h2>For investors &amp; early backers (candid view)</h2>
  <div class="grid2">
    <article class="card card-navy">
      <h3>Honest stage &amp; unit economics thesis</h3>
      <ul>
        <li><strong>Current stage:</strong> Pre-revenue product build. Zero paying pilot customers yet; proposed ${esc(offer.priceLabel)} pricing is not final and nothing is for sale today.</li>
        <li><strong>The gap in the market:</strong> Groups sit stuck between noisy free ad-supported chats and $1,000 to $2,400+/yr creator-funnel subscriptions plus separate video call bills.</li>
        <li><strong>Lean hosting economics:</strong> Self-owned open-source database and sync engine with zero third-party vendor lock-in, plus web-first delivery that avoids per-member markups and 30% app-store fees on web sign-ups, targeting single-digit-dollar/mo baseline hosting per small community.</li>
      </ul>
    </article>
    <article class="card">
      <h3>Why the technical risk is already falling</h3>
      <ul>
        <li><strong>Running in our own home community:</strong> Our core community platform runs weekly for the community it was built with. It has no outside paying customers yet.</li>
        <li><strong>One shared foundation:</strong> Web, iPhone, and Android share the same codebase, so new rhythm modules ship across every group at once.</li>
        <li><strong>Verified boundaries:</strong> Automated tests prove strict data separation per community, giving partners a clear path to white-label groups safely.</li>
      </ul>
    </article>
  </div>

  <div class="card mt-2" id="investor-milestones">
    <h3>Pre-revenue milestone timeline &amp; illustrative economics</h3>
    <p class="muted"><strong>Pre-revenue / illustrative targets only — zero paying customers yet.</strong> Proposed ${esc(offer.priceLabel)} (${esc(offer.disclaimer)}) vs. $89–$199/mo creator platforms and 30% app-store fees assumes web-first sign-ups and single-digit hosting cost on self-owned infrastructure with zero third-party vendor lock-in.</p>
    <ul class="milestone-list">
      ${investorMilestones.map((m) => `<li class="${m.cls}"><p><span class="chip ${m.badge}">${m.label}</span></p><p class="mb-0">${m.text}</p></li>`).join('\n')}
    </ul>
    <h4 class="mt-1">Next three verifiable milestones</h4>
    <ol class="script-list next-milestones">
      ${nextThreeMilestones.map((m) => `<li><span class="time-badge">${m.step}</span><strong>${m.title}:</strong> ${m.outcome}</li>`).join('\n')}
    </ol>
  </div>

  <p class="center"><a class="btn" href="${SALES_MAILTO}">${esc(offer.pilotCtaLabel)}</a></p>
</section>

<section class="wrap block share-summary-section" id="share">
  <h2>One-page summary to share with your team</h2>
  <p class="lead dark">Print or save this overview for a pastor, co-leader, club captain, or partner.</p>
  <article class="share-card">
    <h3>Refuge: A calm, rhythm-first home for your community</h3>
    <p class="share-meta"><strong>Demo, not live yet.</strong> Proposed ${esc(offer.priceLabel)} per community &middot; ${esc(offer.disclaimer)} Zero paid customers or invented numbers.</p>
    <div class="grid2">
      <div>
        <h4>What it does differently</h4>
        <ul>
          <li><strong>Weekly rhythm first:</strong> Puts this week's study link, run pace groups, tee sheet, or listening-party tracklist at the top instead of burying it in chat.</li>
          <li><strong>Sensory &amp; family calm:</strong> Four soothing themes (Clean Slate, Sage, Monastic Dark, High Contrast), gentle intent tags, and tap-to-play PG GIPHY tools.</li>
          <li><strong>Private per community:</strong> Each group sits in its own separate data box, plus optional 20-minute white-glove setup once pilots open.</li>
        </ul>
      </div>
      <div>
        <h4>Honest status right now</h4>
        <ul>
          <li><strong>Try today:</strong> Spaces and feed in the browser demo (<code>demo.refugesite.com</code>) plus sample club schedules (<code>salesdemo.refugesite.com/use-cases/</code>).</li>
          <li><strong>Coming soon:</strong> Direct messages, events, 10-person guest video calls, sequential courses, and offline weak-signal catch-up.</li>
          <li><strong>Next step:</strong> Share this page with your leaders; open pilot requests will start on <code>salesdemo.refugesite.com/pilot/</code>.</li>
        </ul>
      </div>
    </div>
    <div class="share-actions">
      <button type="button" class="btn ghost-dark js-print-summary">Print or save 1-page summary</button>
      <span class="muted no-js-print-hint">Use your browser's Print command to print or save this 1-page summary.</span>
      <span class="muted js-print-hint">Opens a clean single-page handout without site headers.</span>
    </div>
  </article>
</section>`;

const contactFormMarkup = ENABLE_CONTACT_FORM ? `
  <form id="contact-form" hidden class="card form-card contact-form" novalidate>
    <h2>Request early access</h2>
    <p>A proposed pilot is <strong>${esc(offer.priceLabel)}</strong> per community. <span class="chip">Proposed</span> ${esc(offer.disclaimer)} We do not collect a card.</p>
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
      <label for="contact-hp" class="hp-label" aria-hidden="true">Website</label>
      <input id="contact-hp" name="contact_hp" type="text" tabindex="-1" autocomplete="off" aria-hidden="true" value="">
    </div>
  </form>` : '';

const earlyAccessPage = `
<section class="hero small"><div class="wrap"><p class="eyebrow">Early access</p><h1>Request early access</h1><p class="lead">Tell us about your community. A proposed pilot is <strong>${esc(offer.priceLabel)}</strong> per community. ${esc(offer.disclaimer)}</p><p>For a pilot or pricing, write to <a href="mailto:sales@refugesite.com">sales@refugesite.com</a>. For help, write to <a href="mailto:support@refugesite.com">support@refugesite.com</a>.</p></div></section>
<section class="wrap block"><div id="contact-root">
  <div class="card form-card coming-soon-card" id="contact-soon">
    <h2>Email us about a pilot</h2>
    <p>Early-access inquiries are handled by email while Refuge is in development. This site is not collecting form submissions yet.</p>
    <p><a class="btn" href="${SALES_MAILTO}">Email sales@refugesite.com</a></p>
  </div>${contactFormMarkup}
</div></section>`;
const contactPage = earlyAccessPage;
const waitlistPage = earlyAccessPage;

const notFound = `<section class="hero small"><div class="wrap"><h1>Page not found</h1><p class="lead"><a href="/">Back to the home page</a></p></div></section>`;

const out = (path, html) => { mkdirSync(`public${path}`, { recursive: true }); writeFileSync(`public${path}index.html`, html); };
out('/', page({ title: 'Refuge (demo): calm, rhythm-first home for your community', desc: 'Demo site for Refuge, a calm members-only community platform built around weekly rhythms for faith groups, study circles, clubs, and music clubs. Not live yet.', body: home, current: '/' }));
out('/products/', page({ title: 'Products (proposed) | Refuge demo', desc: 'Proposed Refuge products: Communities, Video, Courses, and Churches and Groups.', body: productsIndex, current: '/products/' }));
for (const p of products) out(`/products/${p.slug}/`, page({ title: `${p.name} (proposed) | Refuge demo`, desc: p.lead, body: productPage(p), current: '/products/' }));
out('/pricing/', page({ title: 'Proposed pricing | Refuge demo', desc: `${offer.headline} ${offer.disclaimer}`, body: pricing, current: '/pricing/' }));
out('/use-cases/', page({ title: 'Use cases (proposed) | Refuge demo', desc: 'How weekly study groups, running clubs, golf clubs, music clubs, and churches could use Refuge. Proposed, not live yet.', body: useCasesPage, current: '/use-cases/' }));
out('/compare/', page({ title: 'Refuge vs Circle, Discord, BAND, GroupMe | Refuge demo', desc: 'A fair comparison of Refuge with Circle, Discord, BAND, and GroupMe, based on their public sites.', body: comparePage, current: '/compare/' }));
out('/roadmap/', page({ title: 'Roadmap: now, soon, planned | Refuge demo', desc: 'What Refuge has now, what is coming soon, and what is planned.', body: roadmapPage, current: '/roadmap/' }));
out('/pilot/', page({ title: 'Proposed white-glove pilots & direction | Refuge demo', desc: 'How a proposed Refuge white-glove pilot works, what is accomplished so far, and honest notes for organizers, partners, and investors.', body: pilotPage, current: '/pilot/', bodyClass: 'has-share-page' }));
out('/contact/', page({ title: 'Request early access | Refuge demo', desc: `Request early access to the proposed Refuge pilot. ${offer.disclaimer} sales@refugesite.com is for pilots and pricing. support@refugesite.com is for help.`, body: contactPage, current: '/contact/' }));
out('/waitlist/', page({ title: 'Request early access | Refuge demo', desc: `Request early access to the proposed Refuge pilot. ${offer.disclaimer} sales@refugesite.com is for pilots and pricing. support@refugesite.com is for help.`, body: waitlistPage, current: '/contact/' }));
writeFileSync('public/404.html', page({ title: 'Not found | Refuge demo', desc: 'Page not found', body: notFound }));
copyFileSync('src/style.css', 'public/assets/style.css');
copyFileSync('src/contact.js', 'public/assets/contact.js');
copyFileSync('src/site.js', 'public/assets/site.js');
copyFileSync('src/favicon.svg', 'public/assets/favicon.svg');
writeFileSync('public/robots.txt', 'User-agent: *\nDisallow: /\n');
console.log('built');
