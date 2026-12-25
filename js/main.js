/*
  YOUNG MASTERS ACADEMY — MAIN.JS
  Phase 1 of 3 — Awareness & Information
  Vanilla JS only, no dependencies.
*/

document.addEventListener('DOMContentLoaded', function () {

  /* 1. Mobile hamburger menu */
  var hamburger = document.querySelector('.hamburger');
  var mobileMenu = document.querySelector('.mobile-menu');
  if (hamburger && mobileMenu) {
    hamburger.addEventListener('click', function () {
      var isOpen = mobileMenu.classList.toggle('open');
      hamburger.classList.toggle('open', isOpen);
      hamburger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });
    mobileMenu.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        mobileMenu.classList.remove('open');
        hamburger.classList.remove('open');
        hamburger.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* 2. Sticky navbar on scroll */
  var navbar = document.querySelector('.navbar');
  if (navbar) {
    var onScroll = function () {
      navbar.classList.toggle('scrolled', window.scrollY > 80);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* 3. Smooth scroll for in-page anchors */
  document.querySelectorAll('a[href^="#"]').forEach(function (link) {
    var targetId = link.getAttribute('href');
    if (targetId.length > 1) {
      link.addEventListener('click', function (e) {
        var target = document.querySelector(targetId);
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }
  });

  /* 4. Gallery filter */
  var filterTabs = document.querySelectorAll('.filter-tab');
  if (filterTabs.length && document.querySelector('[data-category]')) {
    filterTabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        filterTabs.forEach(function (t) { t.classList.remove('active'); });
        tab.classList.add('active');
        var category = tab.getAttribute('data-filter');
        /* Looked up on each click so stories added after load are filtered too */
        document.querySelectorAll('[data-category]').forEach(function (item) {
          var match = category === 'all' || item.getAttribute('data-category') === category;
          item.classList.toggle('hidden', !match);
        });
      });
    });
  }

  /* 5. Form submit feedback (Formspree handles the actual POST) */
  var failText = 'Sorry, your message was not sent. Please call <a href="tel:+254798639546">+254 798 639546</a> or <a href="https://wa.me/254798639546" target="_blank" rel="noopener">WhatsApp us</a>.';
  var checkFailText = '<strong>Your message has not been sent yet.</strong> Our security check couldn\'t finish, often because the internet connection is slow. Please <a href="https://wa.me/254798639546" target="_blank" rel="noopener">WhatsApp</a> or call us on <a href="tel:+254798639546">+254 798 639546</a>. What you typed is still in the form above, so you can copy it.';
  /* Cloudflare Turnstile: loaded only once someone starts filling a form.
     Formspree checks the token; the secret key lives there, never here. */
  var siteKey = (window.YMA_SETTINGS || {}).turnstileSiteKey;
  var turnstileReady;
  function loadTurnstile() {
    if (turnstileReady) return turnstileReady;
    turnstileReady = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.onload = function () { resolve(window.turnstile); };
      s.onerror = function () { turnstileReady = null; s.remove(); reject(); };
      document.head.appendChild(s);
    });
    return turnstileReady;
  }

  function botCheck(form) {
    var box, widget, token = '', waiting = [];
    function start() {
      return loadTurnstile().then(function (ts) {
        if (widget !== undefined) return;
        box = document.createElement('div');
        box.className = 'turnstile-box';
        box.style.marginTop = '12px';
        form.appendChild(box); // below the button, so nothing jumps
        widget = ts.render(box, {
          sitekey: siteKey,
          size: 'flexible',
          callback: function (t) { token = t; waiting.splice(0).forEach(function (w) { w(t); }); },
          'expired-callback': function () { token = ''; },
          'error-callback': function () { token = ''; }
        });
      });
    }
    // The check can take a minute on a slow line, so give it a head start:
    // as soon as the form scrolls into view, or someone taps into it.
    function early() { start().catch(function () {}); }
    form.addEventListener('focusin', early);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries, obs) {
        if (entries.some(function (e) { return e.isIntersecting; })) { obs.disconnect(); early(); }
      }, { rootMargin: '200px' }).observe(form);
    } else {
      early();
    }
    return {
      token: function () {
        return start().then(function () {
          if (token) return token;
          return new Promise(function (resolve, reject) {
            var timer = setTimeout(reject, 90000);
            waiting.push(function (t) { clearTimeout(timer); resolve(t); });
          });
        });
      },
      reset: function () { token = ''; if (widget !== undefined) window.turnstile.reset(widget); }
    };
  }

  document.querySelectorAll('form[data-ajax-form]').forEach(function (form) {
    var note = form.parentElement.querySelector('.form-success');
    if (!note) return;
    var thanks = note.textContent;
    var button = form.querySelector('[type="submit"]');
    note.setAttribute('role', 'status');
    var check = siteKey ? botCheck(form) : null;

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      button.disabled = true;
      note.classList.remove('visible', 'error');

      var fail = function () {
        note.innerHTML = failText;
        note.classList.add('visible', 'error');
      };

      var ready = check ? check.token() : Promise.resolve('');
      var checked = false;
      var box = form.querySelector('.turnstile-box');
      if (box) box.scrollIntoView({ block: 'nearest' });
      ready.then(function (token) {
        checked = true;
        var data = new FormData(form);
        if (token) data.set('cf-turnstile-response', token);
        return fetch(form.action, {
          method: 'POST',
          body: data,
          headers: { 'Accept': 'application/json' }
        });
      }).then(function (response) {
        if (!response.ok) { fail(); return; }
        form.reset();
        form.style.display = 'none';
        note.textContent = thanks;
        note.classList.add('visible');
      }).catch(function () {
        fail();
        if (!checked) note.innerHTML = checkFailText;
      }).then(function () {
        if (check) check.reset(); // each token works once
        button.disabled = false;
      });
    });
  });

  /* 6. Scroll-reveal via IntersectionObserver */
  var revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && revealEls.length) {
    var observer = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15 });
    revealEls.forEach(function (el) { observer.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('visible'); });
  }

  /* 7. Active nav link */
  var currentPage = (window.location.pathname.split('/').pop() || 'index').replace(/\.html$/, '');
  document.querySelectorAll('.nav-links a, .mobile-menu a').forEach(function (link) {
    var href = (link.getAttribute('href') || '').replace(/\.html$/, '');
    if (href === '/' || href === '') { href = 'index'; }
    if (href === currentPage) {
      link.classList.add('active');
    }
  });

  /* 8. Stat counters: count up to the real figure the first time they scroll into view */
  var counters = document.querySelectorAll('[data-count-to]');
  var prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function runCounter(el) {
    var target = parseInt(el.getAttribute('data-count-to'), 10) || 0;
    var suffix = el.getAttribute('data-suffix') || '';

    if (prefersReducedMotion) {
      el.textContent = target + suffix;
      return;
    }

    var duration = 1600;
    var startTime = null;

    function step(timestamp) {
      if (startTime === null) startTime = timestamp;
      var progress = Math.min((timestamp - startTime) / duration, 1);
      var eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
      var current = Math.round(eased * target);
      el.textContent = current + suffix;
      if (progress < 1) {
        window.requestAnimationFrame(step);
      } else {
        el.textContent = target + suffix;
      }
    }
    window.requestAnimationFrame(step);
  }

  if (counters.length) {
    if ('IntersectionObserver' in window) {
      var counterObserver = new IntersectionObserver(function (entries, obs) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            runCounter(entry.target);
            obs.unobserve(entry.target);
          }
        });
      }, { threshold: 0.5 });
      counters.forEach(function (el) { counterObserver.observe(el); });
    } else {
      counters.forEach(function (el) { runCounter(el); });
    }
  }

});


/* FAQ: expand / collapse all */
(function () {
  var btn = document.querySelector('[data-faq-toggle]');
  if (!btn) return;
  btn.addEventListener('click', function () {
    var items = document.querySelectorAll('.faq-item');
    var open = btn.getAttribute('aria-pressed') !== 'true';
    items.forEach(function (d) { d.open = open; });
    btn.setAttribute('aria-pressed', open ? 'true' : 'false');
    btn.textContent = open ? 'Collapse all' : 'Expand all';
  });
})();

/* Footer copyright year: always show the current year */
(function () {
  var years = document.querySelectorAll('[data-copyright-year]');
  for (var i = 0; i < years.length; i++) years[i].textContent = new Date().getFullYear();
})();

/* Features switched on in js/site-config.js */
(function () {
  var settings = window.YMA_SETTINGS || {};
  document.querySelectorAll('[data-link]').forEach(function (link) {
    var url = settings[link.getAttribute('data-link')];
    if (/^https:\/\//.test(url || '')) {
      link.href = url;
      link.hidden = false;
    }
  });
})();

/* Contact form: ask about a child only when the message is about one.
   contact?from=partner (and the like) preselects the "I am" answer. */
(function () {
  var select = document.getElementById('enquiry-from');
  if (!select) return;
  var fields = document.querySelectorAll('[data-child-field]');

  function update() {
    var option = select.options[select.selectedIndex];
    var key = option ? option.getAttribute('data-key') : null;
    var about = key === 'admission' || key === 'parent';
    fields.forEach(function (field) {
      field.hidden = !about;
      var input = field.querySelector('input');
      input.disabled = !about;
      input.required = about;
    });
  }

  var wanted = new URLSearchParams(window.location.search).get('from');
  Array.prototype.forEach.call(select.options, function (option) {
    if (wanted && option.getAttribute('data-key') === wanted) select.value = option.value;
  });
  select.addEventListener('change', update);
  select.form.addEventListener('reset', function () { setTimeout(update, 0); });
  update();
})();
