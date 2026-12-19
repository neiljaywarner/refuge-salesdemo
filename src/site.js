// Coming-soon toast, mobile menu, palette playground, and the early-access form.
// The snackbar sentence comes from src/proposed_offer.json via the toast
// data-message attribute that build.mjs writes. This file does not keep a
// second copy. The destination inbox stays on the server.
(function () {
  const FAIL_MESSAGE = 'Nothing was sent.';
  const UNCONFIRMED_MESSAGE = 'We could not confirm whether that request was delivered. Please wait before trying again.';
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

  const form = document.getElementById('contact-form');
  const soon = document.getElementById('contact-soon');
  if (!form || !soon) return;

  const status = document.getElementById('contact-status');
  const button = form.querySelector('[type="submit"]');

  function setStatus(message, isError) {
    if (!status) return;
    status.textContent = message;
    status.classList.toggle('is-error', Boolean(isError));
  }

  function field(name) {
    const input = form.elements[name];
    return input && input.value ? String(input.value).replace(/[\u0000-\u001F\u007F]/g, '').trim() : '';
  }

  function problem(fields) {
    if (!fields.name) return 'Enter your name.';
    if (!fields.role) return 'Enter your role or interest.';
    if (!fields.community) return 'Enter your community name.';
    if (!/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(fields.email)) return 'Enter a valid reply email.';
    return '';
  }

  function showFailure(message) {
    const text = message || FAIL_MESSAGE;
    setStatus(/nothing was sent/i.test(text) ? text : text + ' Nothing was sent.', true);
  }

  function finish(headingText, noteText) {
    for (const input of form.querySelectorAll('input')) input.value = '';
    form.hidden = true;
    const done = document.createElement('div');
    done.className = 'card form-card thanks';
    done.setAttribute('role', 'status');
    done.tabIndex = -1;
    const heading = document.createElement('h2');
    heading.textContent = headingText;
    const note = document.createElement('p');
    note.textContent = noteText;
    done.appendChild(heading);
    done.appendChild(note);
    form.insertAdjacentElement('afterend', done);
    done.focus();
  }

  let shownMark = 0;

  function revealForm() {
    shownMark = window.performance && typeof performance.now === 'function' ? performance.now() : 0;
    form.hidden = false;
    soon.hidden = true;
    const first = form.querySelector('input[name="name"]');
    if (first) first.focus();
  }

  fetch('/api/contact', { headers: { Accept: 'application/json' } })
    .then(function (res) { return res.ok ? res.json() : null; })
    .then(function (body) {
      if (body && body.enabled === true) revealForm();
    })
    .catch(function () {});

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    const honeypot = field('contact_hp');
    if (honeypot) {
      showFailure(FAIL_MESSAGE);
      return;
    }
    const fields = {
      name: field('name'),
      role: field('role'),
      community: field('community'),
      email: field('email'),
    };
    const invalid = problem(fields);
    if (invalid) {
      showFailure(invalid);
      return;
    }
    if (button) button.disabled = true;
    setStatus('Sending…', false);
    fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        name: fields.name,
        role: fields.role,
        community: fields.community,
        email: fields.email,
        contact_hp: '',
        page: window.location.pathname,
        filledMs: shownMark ? Math.max(0, Math.round(performance.now() - shownMark)) : 0,
      }),
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (body) {
        return { res: res, body: body };
      });
    }).then(function (result) {
      const delivered = result.body && result.body.delivered === true;
      if (result.res.ok && delivered) {
        finish('Request received', 'We have your early-access request and will reply to the email address you entered. Nothing was charged.');
        return;
      }
      if (result.body && result.body.partial === true) {
        finish('Please do not send this again', (result.body.error) || 'We received your request, but one delivery step did not finish.');
        return;
      }
      setStatus((result.body && result.body.error) || UNCONFIRMED_MESSAGE, true);
    }).catch(function () {
      setStatus(UNCONFIRMED_MESSAGE, true);
    }).then(function () {
      if (button && !form.hidden) button.disabled = false;
    });
  });
})();
