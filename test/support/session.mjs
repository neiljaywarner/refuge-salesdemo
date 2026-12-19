import { JSDOM } from 'jsdom';

const PAGE_PATHS = {
  home: '/',
  products: '/products/',
  communities: '/products/communities/',
  video: '/products/video/',
  courses: '/products/courses/',
  groups: '/products/groups/',
  'use cases': '/use-cases/',
  compare: '/compare/',
  roadmap: '/roadmap/',
  pricing: '/pricing/',
  pilots: '/pilot/',
  contact: '/contact/',
  waitlist: '/waitlist/',
};

export function pathForPage(name) {
  const key = String(name || '').trim().toLowerCase();
  if (!PAGE_PATHS[key]) {
    throw new Error(`Unknown sales demo page "${name}". Known pages: ${Object.keys(PAGE_PATHS).join(', ')}`);
  }
  return PAGE_PATHS[key];
}

function normalizeText(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

export function isVisible(element) {
  if (!element || element.nodeType !== 1) return false;
  if (element.closest('[hidden]')) return false;

  const details = element.closest('details');
  if (details && !details.open) {
    const summary = details.querySelector(':scope > summary');
    if (!summary || (element !== summary && !summary.contains(element))) return false;
  }

  let current = element;
  while (current && current.nodeType === 1) {
    const style = current.ownerDocument.defaultView.getComputedStyle(current);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    current = current.parentElement;
  }
  return true;
}

export class SalesDemoSession {
  constructor(origin) {
    this.origin = origin;
    this.dom = null;
  }

  get window() {
    if (!this.dom) throw new Error('No page is open');
    return this.dom.window;
  }

  get document() {
    return this.window.document;
  }

  async open(path) {
    if (this.dom) this.dom.window.close();
    const url = new URL(path, this.origin).href;
    this.dom = await JSDOM.fromURL(url, {
      runScripts: 'dangerously',
      resources: 'usable',
      pretendToBeVisual: true,
      beforeParse(window) {
        window.print = () => {
          window.__printCalled = true;
        };
        window.fetch = (input, init) => fetch(new URL(String(input), window.location.href), init);
      },
    });
    await this.waitForSiteJs();
  }

  async waitForSiteJs() {
    const started = Date.now();
    while (Date.now() - started < 2500) {
      if (this.document.documentElement.classList.contains('js')) return;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error(`site.js did not initialize on ${this.window.location.href}`);
  }

  async waitForContactForm() {
    const started = Date.now();
    while (Date.now() - started < 2500) {
      const form = this.document.getElementById('contact-form');
      if (form && !form.hidden) return form;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error(`early-access form did not appear on ${this.window.location.pathname}`);
  }

  fillField(id, value) {
    const input = this.document.getElementById(id);
    if (!input) throw new Error(`Missing field #${id}`);
    input.value = value;
  }

  submitContactForm() {
    const form = this.document.getElementById('contact-form');
    if (!form) throw new Error('Missing early-access form');
    form.dispatchEvent(new this.window.Event('submit', { bubbles: true, cancelable: true }));
  }

  async waitForText(text) {
    const started = Date.now();
    while (Date.now() - started < 2500) {
      if (this.sees(text)) return;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error(`Timed out waiting for "${text}" on ${this.window.location.pathname}`);
  }

  visibleText() {
    const walker = this.document.createTreeWalker(this.document.body, this.window.NodeFilter.SHOW_TEXT);
    const chunks = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const parent = node.parentElement;
      if (!parent || !isVisible(parent)) continue;
      const text = normalizeText(node.textContent);
      if (text) chunks.push(text);
    }
    return chunks.join(' ');
  }

  sees(text) {
    return this.visibleText().includes(normalizeText(text));
  }

  findClickable(label) {
    const wanted = normalizeText(label);
    const candidates = [...this.document.querySelectorAll('a, button, summary')].filter(isVisible);
    const exact = candidates.find((el) => normalizeText(el.textContent) === wanted || normalizeText(el.getAttribute('aria-label')) === wanted);
    if (exact) return exact;
    return candidates.find((el) => normalizeText(el.textContent).includes(wanted));
  }

  clickLabel(label) {
    const el = this.findClickable(label);
    if (!el) throw new Error(`Could not find a visible control named "${label}" on ${this.window.location.pathname}`);
    el.click();
    return el;
  }

  async follow(label) {
    const el = this.findClickable(label);
    if (!el) throw new Error(`Could not find a visible control named "${label}" on ${this.window.location.pathname}`);
    const event = new this.window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
    el.dispatchEvent(event);
    if (event.defaultPrevented) return el;
    const href = el.getAttribute('href');
    if (!href || href.startsWith('http') || href.startsWith('mailto:')) return el;
    const next = new URL(href, this.window.location.href);
    if (next.origin !== this.origin) return el;
    const current = new URL(this.window.location.href);
    const sameDocument = next.pathname === current.pathname && next.search === current.search;
    if (sameDocument) {
      this.window.location.hash = next.hash;
      return el;
    }
    await this.open(next.pathname + next.search + next.hash);
    return el;
  }

  linkByText(label) {
    const wanted = normalizeText(label);
    return [...this.document.querySelectorAll('a')].find((el) => normalizeText(el.textContent) === wanted);
  }

  close() {
    if (this.dom) this.dom.window.close();
    this.dom = null;
  }
}
