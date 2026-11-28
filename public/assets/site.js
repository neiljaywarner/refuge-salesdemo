// Site-wide "coming soon" contact/waitlist toast. Nothing is sent or stored.
(function () {
  const MESSAGE = 'Contact is coming soon. Thanks for your interest!';
  const toast = document.getElementById('site-toast');
  let timer = 0;

  function showContactSoonToast() {
    if (!toast) return;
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
    if (!target) return;
    event.preventDefault();
    showContactSoonToast();
  });
})();
