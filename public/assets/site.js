// Coming-soon toast, plus the early-access form when /api/contact is enabled.
// The destination inbox stays on the server. This file never contains one.
(function () {
  const SOON_MESSAGE = 'Contact is coming soon. Thanks for your interest!';
  const FAIL_MESSAGE = 'Nothing was sent.';
  const UNCONFIRMED_MESSAGE = 'We could not confirm whether that request was delivered. Please wait before trying again.';
  const toast = document.getElementById('site-toast');
  let timer = 0;

  function showContactSoonToast() {
    if (!toast) return;
    toast.textContent = SOON_MESSAGE;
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
    if (!target) return;
    event.preventDefault();
    showContactSoonToast();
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
