(function () {
  'use strict';

  // To enable the CV button, set this to the PDF path, for example 'assets/cv/CV-Nahrul-Mubarok.pdf'.
  var CV_URL = '';

  var header = document.getElementById('site-header');
  var navToggle = document.getElementById('nav-toggle');
  var menu = document.getElementById('nav-menu');

  /* ---------- Navbar shadow after scrolling ---------- */
  if (header) {
    var ticking = false;
    var onScroll = function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        header.classList.toggle('is-scrolled', window.scrollY > 8);
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- Hamburger menu ---------- */
  if (header && navToggle && menu) {
    var setMenu = function (open) {
      header.classList.toggle('is-open', open);
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    };

    navToggle.addEventListener('click', function () {
      setMenu(!header.classList.contains('is-open'));
    });

    menu.addEventListener('click', function (e) {
      if (e.target.closest('a')) setMenu(false);
    });

    document.addEventListener('click', function (e) {
      if (header.classList.contains('is-open') && !header.contains(e.target)) setMenu(false);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && header.classList.contains('is-open')) {
        setMenu(false);
        navToggle.focus();
      }
    });

    // Same breakpoint as layout.css: the full bar returns at 1180px.
    var wide = window.matchMedia('(min-width: 1180px)');
    var onWide = function () { if (wide.matches) setMenu(false); };
    if (wide.addEventListener) wide.addEventListener('change', onWide);
    else if (wide.addListener) wide.addListener(onWide);
  }

  /* ---------- One reveal per section container ---------- */
  var revealEls = [].slice.call(document.querySelectorAll('[data-reveal]'));
  if ('IntersectionObserver' in window) {
    var revealer = new IntersectionObserver(function (records) {
      records.forEach(function (rec) {
        if (!rec.isIntersecting) return;
        rec.target.classList.add('is-visible');
        revealer.unobserve(rec.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    revealEls.forEach(function (el) { revealer.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('is-visible'); });
  }

  /* ---------- Profile photo: a monochrome spot follows the pointer ---------- */
  // Mouse and pen: the spot follows the cursor while it is over the photo.
  // Touch: the spot follows the finger and fades out shortly after it lifts.
  // Keyboard: Enter or Space toggles a spot on the face (aria-pressed), blur turns it off.
  var photo = document.getElementById('photo-toggle');
  var photoArt = photo ? photo.querySelector('.photo__art') : null;
  if (photo && photoArt) {
    var spotX = 0, spotY = 0, spotQueued = false, spotTimer = 0;
    var drawSpot = function () {
      spotQueued = false;
      photoArt.style.setProperty('--mx', spotX + 'px');
      photoArt.style.setProperty('--my', spotY + 'px');
    };
    var showSpot = function (x, y) {
      clearTimeout(spotTimer);
      spotX = x;
      spotY = y;
      photo.classList.add('is-tracking');
      if (!spotQueued) { spotQueued = true; requestAnimationFrame(drawSpot); }
    };
    var hideSpot = function () {
      clearTimeout(spotTimer);
      photo.classList.remove('is-tracking');
    };
    var followPointer = function (e) {
      var r = photoArt.getBoundingClientRect();
      showSpot(e.clientX - r.left, e.clientY - r.top);
    };
    var hideAfterTouch = function (e) {
      if (e.pointerType === 'touch') {
        clearTimeout(spotTimer);
        spotTimer = setTimeout(hideSpot, 1200);
      } else {
        hideSpot();
      }
    };
    photo.addEventListener('pointerenter', followPointer);
    photo.addEventListener('pointermove', followPointer);
    photo.addEventListener('pointerleave', hideAfterTouch);
    photo.addEventListener('pointerup', function (e) { if (e.pointerType === 'touch') hideAfterTouch(e); });
    photo.addEventListener('pointercancel', hideAfterTouch);

    // detail === 0 means the click came from the keyboard, not from a mouse or a tap.
    photo.addEventListener('click', function (e) {
      if (e.detail !== 0) return;
      var on = photo.getAttribute('aria-pressed') === 'true';
      photo.setAttribute('aria-pressed', on ? 'false' : 'true');
      if (on) { hideSpot(); return; }
      var r = photoArt.getBoundingClientRect();
      showSpot(r.width / 2, r.height * 0.3);
    });
    photo.addEventListener('blur', function () {
      photo.setAttribute('aria-pressed', 'false');
      hideSpot();
    });
  }
 
  /* ---------- Current section in the navbar ---------- */
  // A thin band at 40% of the viewport height: the section crossing it is the current one.
  var navLinks = [].slice.call(document.querySelectorAll('.nav__links a[href^="#"]'));
  var setCurrent = function (id) {
    navLinks.forEach(function (a) {
      if (a.getAttribute('href') === '#' + id) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  };
  if ('IntersectionObserver' in window && navLinks.length) {
    var spy = new IntersectionObserver(function (records) {
      records.forEach(function (rec) {
        if (rec.isIntersecting) setCurrent(rec.target.id);
      });
    }, { rootMargin: '-40% 0px -55% 0px', threshold: 0 });
    navLinks.forEach(function (a) {
      var section = document.getElementById(a.getAttribute('href').slice(1));
      if (section) spy.observe(section);
    });
  }

  /* ---------- Focus moves to the section heading after an in-page link ---------- */
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var link = e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!link) return;
    var id = link.getAttribute('href').slice(1);
    var target = id ? document.getElementById(id) : null;
    if (!target || target.tagName !== 'SECTION') return;
    var heading = target.querySelector('h1, h2');
    if (!heading) return;
    if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
    // preventScroll: the browser's own (smooth) scroll to the section keeps running.
    heading.focus({ preventScroll: true });
  });

  /* ---------- Copy buttons (email and phone) ---------- */
  var copyLive = document.getElementById('copy-live');
  var tr = function (key) { return window.ArrulooI18n ? window.ArrulooI18n.t(key) : key; };
  var announce = function (text) {
    if (!copyLive) return;
    copyLive.textContent = '';
    // Clearing first lets the same message be announced again on a second click.
    setTimeout(function () { copyLive.textContent = text; }, 60);
  };
  var selectNode = function (node) {
    try {
      var range = document.createRange();
      range.selectNodeContents(node);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    } catch (err) {}
  };
  // Fallback: select the text and ask the browser to copy the selection. Only true if the browser says it worked.
  var legacyCopy = function (node) {
    selectNode(node);
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (err) {}
    if (ok) { try { window.getSelection().removeAllRanges(); } catch (err) {} }
    return ok;
  };
  var copyText = function (text, node) {
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext !== false) {
      return navigator.clipboard.writeText(text).then(
        function () { return true; },
        function () { return legacyCopy(node); }
      );
    }
    return Promise.resolve(legacyCopy(node));
  };

  [].forEach.call(document.querySelectorAll('.copy'), function (btn) {
    var label = btn.querySelector('[data-i18n]');
    var timer = 0;
    btn.addEventListener('click', function () {
      var source = btn.parentNode.querySelector('.card__value');
      if (!source) return;
      var kind = btn.getAttribute('data-copy') === 'email' ? 'email' : 'phone';
      copyText(source.textContent.trim(), source).then(function (ok) {
        if (!ok) {
          // The text is already selected by the fallback. Nothing claims success.
          announce(tr('copy.fail'));
          return;
        }
        clearTimeout(timer);
        if (label) {
          label.setAttribute('data-i18n', 'copy.done'); // keeps the word right if the language flips meanwhile
          label.textContent = tr('copy.done');
        }
        announce(tr('copy.' + kind + '.done'));
        timer = setTimeout(function () {
          if (label) {
            label.setAttribute('data-i18n', 'copy.label');
            label.textContent = tr('copy.label');
          }
          if (copyLive) copyLive.textContent = '';
        }, 1500);
      });
    });
  });
  /* ---------- CV button ---------- */
  // Stays disabled until CV_URL is set, so it never links to a missing file.
  var cvButton = document.getElementById('cv-button');
  if (cvButton && CV_URL) {
    var link = document.createElement('a');
    link.className = cvButton.className;
    link.id = 'cv-button';
    link.href = CV_URL;
    link.setAttribute('download', '');
    while (cvButton.firstChild) link.appendChild(cvButton.firstChild);
    cvButton.parentNode.replaceChild(link, cvButton);

    var wrap = link.parentNode;
    if (wrap && wrap.classList.contains('cv-wrap')) {
      wrap.removeAttribute('title');
      wrap.removeAttribute('data-i18n-attr');
    }
    var note = document.getElementById('cv-note');
    if (note) note.hidden = true;
  }
})();