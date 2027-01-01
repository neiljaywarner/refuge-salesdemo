// Coming-soon toast, mobile menu, and palette playground.
// The snackbar sentence comes from src/proposed_offer.json via the toast
// data-message attribute that build.mjs writes. This file does not keep a
// second copy. Contact CTAs use mailto links; the live site does not call a
// form endpoint.
(function () {
  const toast = document.getElementById('site-toast');
  const MESSAGE = toast ? toast.getAttribute('data-message') : '';
  let timer = 0;

  function showContactSoonToast() {
    if (!toast || !MESSAGE) return;
    toast.textContent = MESSAGE;
    toast.classList.add('is-visible');
    window.clearTimeout(timer);
    timer = window.setTimeout(function () {
      toast.classList.remove('is-visible');
    }, 5000);
  }

  window.showContactSoonToast = showContactSoonToast;

  document.addEventListener('click', function (event) {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = event.target.closest && event.target.closest('.js-contact-soon');
    if (!target || !MESSAGE) return;
    event.preventDefault();
    showContactSoonToast();
  });

  document.documentElement.classList.add('js');

  const navToggle = document.querySelector('.js-nav-toggle');
  const siteNav = document.getElementById('site-nav');

  function setNavOpen(open) {
    if (!navToggle || !siteNav) return;
    siteNav.classList.toggle('is-open', open);
    navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    navToggle.textContent = open ? 'Close' : 'Menu';
  }

  if (navToggle && siteNav) {
    navToggle.addEventListener('click', function () {
      setNavOpen(!siteNav.classList.contains('is-open'));
    });
    siteNav.addEventListener('click', function (event) {
      if (event.target.closest && event.target.closest('a')) {
        setNavOpen(false);
      }
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && siteNav.classList.contains('is-open')) {
        setNavOpen(false);
        navToggle.focus();
      }
    });
  }

  const THEME_CLASSES = ['theme-clean-slate', 'theme-sage', 'theme-monastic-dark', 'theme-high-contrast'];
  const ALLOWED_THEMES = {
    'clean-slate': 'Clean Slate',
    sage: 'Sage',
    'monastic-dark': 'Monastic Dark',
    'high-contrast': 'High Contrast',
  };

  function updatePlaygroundStatus(playground, text) {
    const status = playground.querySelector('.js-playground-status');
    if (status && text) status.textContent = text;
  }

  document.addEventListener('click', function (event) {
    const themeBtn = event.target.closest && event.target.closest('.js-theme-btn');
    if (themeBtn) {
      const slug = themeBtn.getAttribute('data-theme');
      const playground = themeBtn.closest('.js-palette-playground');
      if (!playground || !slug || !Object.prototype.hasOwnProperty.call(ALLOWED_THEMES, slug)) return;
      for (const cls of THEME_CLASSES) playground.classList.remove(cls);
      playground.classList.add('theme-' + slug);
      const allThemeBtns = playground.querySelectorAll('.js-theme-btn');
      for (const btn of allThemeBtns) {
        btn.setAttribute('aria-pressed', btn === themeBtn ? 'true' : 'false');
      }
      updatePlaygroundStatus(playground, 'Previewing ' + ALLOWED_THEMES[slug] + ' reading theme.');
      return;
    }

    const intentBtn = event.target.closest && event.target.closest('.js-intent-btn');
    if (intentBtn) {
      const intent = intentBtn.getAttribute('data-intent');
      const playground = intentBtn.closest('.js-palette-playground');
      if (!playground || !intent) return;
      const allIntentBtns = playground.querySelectorAll('.js-intent-btn');
      for (const btn of allIntentBtns) {
        btn.setAttribute('aria-pressed', btn === intentBtn ? 'true' : 'false');
      }
      const panels = playground.querySelectorAll('.js-intent-panel');
      for (const panel of panels) {
        panel.hidden = panel.getAttribute('data-intent-panel') !== intent;
      }
      updatePlaygroundStatus(playground, 'Showing sample post with ' + intentBtn.textContent.trim() + ' tag.');
      return;
    }

    const careBtn = event.target.closest && event.target.closest('.js-care-btn');
    if (careBtn) {
      const playground = careBtn.closest('.js-palette-playground');
      const active = !careBtn.classList.contains('is-active');
      careBtn.classList.toggle('is-active', active);
      careBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
      const nextLabel = careBtn.getAttribute(active ? 'data-label-sent' : 'data-label-idle');
      if (nextLabel) careBtn.textContent = nextLabel;
      const nextStatus = careBtn.getAttribute(active ? 'data-status-sent' : 'data-status-idle');
      if (playground && nextStatus) updatePlaygroundStatus(playground, nextStatus);
      return;
    }

    const printBtn = event.target.closest && event.target.closest('.js-print-summary');
    if (printBtn) {
      document.body.classList.add('print-summary-only');
      window.addEventListener('afterprint', function () {
        document.body.classList.remove('print-summary-only');
      }, { once: true });
      window.print();
    }
  });
})();
