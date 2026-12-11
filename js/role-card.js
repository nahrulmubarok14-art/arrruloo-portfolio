(function () {
  'use strict';

  var ROLES = ['Web Developer', 'UI/UX Designer', 'Graphic Designer', 'Photographer'];
  var INTERVAL_MS = 2600; // time between automatic flips
  var CYCLES = 2;         // full passes through the list, then rest
  var FLIP_MS = 350;      // matches the two 175ms keyframes in components.css

  var card = document.getElementById('role-card');
  var flip = document.getElementById('role-flip');
  var counter = document.getElementById('role-counter');
  var toggle = document.getElementById('role-toggle');
  var live = document.getElementById('role-live');
  if (!card || !flip || !counter || !toggle) return;

  var currentEls = card.querySelectorAll('[data-role-current]');
  var nextEls = card.querySelectorAll('[data-role-next]');
  var srEl = card.querySelector('[data-role-sr]');
  var toggleLabel = toggle.querySelector('[data-i18n]');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  var index = 0;
  var steps = 0;
  var timer = null;
  var flipping = false;
  var userPaused = false;
  var hoverPause = false;
  var focusPause = false;
  var finished = false;

  function tr(key, fallback) {
    return window.ArrulooI18n ? window.ArrulooI18n.t(key) : fallback;
  }

  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function setText(list, text) {
    for (var i = 0; i < list.length; i++) list[i].textContent = text;
  }

  function render() {
    setText(currentEls, ROLES[index]);
    setText(nextEls, ROLES[(index + 1) % ROLES.length]);
    if (srEl) srEl.textContent = ROLES[index];
    counter.textContent = pad(index + 1) + '/' + pad(ROLES.length);
  }

  function advance(announce) {
    if (flipping) return;
    var nextIndex = (index + 1) % ROLES.length;

    function commit() {
      index = nextIndex;
      card.classList.remove('is-flipping');
      flipping = false;
      render();
      // Screen readers hear the role only after a manual press, not every 2.6 seconds.
      if (announce && live) live.textContent = ROLES[index];
    }

    if (reduced.matches) { commit(); return; }
    flipping = true;
    card.classList.add('is-flipping');
    setTimeout(commit, FLIP_MS);
  }

  function canRun() {
    return !reduced.matches && !userPaused && !hoverPause && !focusPause && !finished && !document.hidden;
  }

  function schedule() {
    clearTimeout(timer);
    timer = null;
    if (!canRun()) return;
    timer = setTimeout(function () {
      timer = null;
      if (!canRun()) return;
      advance(false);
      steps++;
      if (steps >= ROLES.length * CYCLES) {
        finished = true; // rests on the first role after two full cycles
        updateToggle();
      } else {
        schedule();
      }
    }, INTERVAL_MS);
  }

  function updateToggle() {
    var idle = userPaused || finished;
    var key = idle ? 'role.play' : 'role.pause';
    toggle.setAttribute('aria-pressed', idle ? 'true' : 'false');
    if (toggleLabel) {
      toggleLabel.setAttribute('data-i18n', key);
      toggleLabel.textContent = tr(key, idle ? 'Putar' : 'Jeda');
    }
  }

  function applyMotionPreference() {
    // With reduced motion there is no autoplay, so there is nothing to pause.
    toggle.hidden = reduced.matches;
    schedule();
  }

  flip.addEventListener('click', function () {
    advance(true);
    schedule();
  });

  toggle.addEventListener('click', function () {
    if (finished) {
      finished = false;
      steps = 0;
      userPaused = false;
    } else {
      userPaused = !userPaused;
    }
    updateToggle();
    schedule();
  });

  card.addEventListener('pointerenter', function (e) {
    if (e.pointerType !== 'mouse') return;
    hoverPause = true;
    schedule();
  });
  card.addEventListener('pointerleave', function () {
    hoverPause = false;
    schedule();
  });

  // Only keyboard focus pauses. A mouse click focuses the button but should not freeze the card.
  card.addEventListener('focusin', function (e) {
    try { focusPause = e.target.matches(':focus-visible'); } catch (err) { focusPause = true; }
    schedule();
  });
  card.addEventListener('focusout', function () {
    focusPause = false;
    schedule();
  });

  document.addEventListener('visibilitychange', schedule);
  document.addEventListener('arrruloo:lang', updateToggle);

  if (reduced.addEventListener) reduced.addEventListener('change', applyMotionPreference);
  else if (reduced.addListener) reduced.addListener(applyMotionPreference);

  render();
  updateToggle();
  applyMotionPreference();
})();