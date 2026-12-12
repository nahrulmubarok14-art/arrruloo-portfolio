(function () {
  'use strict';

  var ROLES = ['Web Developer', 'UI/UX Designer', 'Graphic Designer', 'Photographer'];
  var FIRST_MS = 1200;    // first automatic flip, so the card starts moving right away
  var INTERVAL_MS = 2200; // time between automatic flips
  var CYCLES = 1;         // one full pass through the list, then rest on the first role
  var FLIP_MS = 350;      // matches the two 175ms keyframes in components.css

  var card = document.getElementById('role-card');
  var flip = document.getElementById('role-flip');
  var counter = document.getElementById('role-counter');
  var live = document.getElementById('role-live');
  if (!card || !flip || !counter) return;

  var currentEls = card.querySelectorAll('[data-role-current]');
  var nextEls = card.querySelectorAll('[data-role-next]');
  var srEl = card.querySelector('[data-role-sr]');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  var index = 0;
  var steps = 0;
  var timer = null;
  var flipping = false;
  var hoverPause = false;
  var focusPause = false;
  var finished = false;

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
      // Screen readers hear the role only after a manual press, not on every automatic flip.
      if (announce && live) live.textContent = ROLES[index];
    }

    if (reduced.matches) { commit(); return; }
    flipping = true;
    card.classList.add('is-flipping');
    setTimeout(commit, FLIP_MS);
  }

  // Autoplay runs once, never with reduced motion, and waits while the pointer or keyboard focus is on the card.
  function canRun() {
    return !reduced.matches && !hoverPause && !focusPause && !finished && !document.hidden;
  }

  function schedule(ms) {
    clearTimeout(timer);
    timer = null;
    if (!canRun()) return;
    timer = setTimeout(function () {
      timer = null;
      if (!canRun()) return;
      advance(false);
      steps++;
      if (steps >= ROLES.length * CYCLES) {
        finished = true; // back on the first role, and it stays there
      } else {
        schedule();
      }
    }, ms || INTERVAL_MS);
  }

  // The card itself is still a button: a click or Enter shows the next role.
  flip.addEventListener('click', function () {
    advance(true);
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

  document.addEventListener('visibilitychange', function () { schedule(); });

  if (reduced.addEventListener) reduced.addEventListener('change', function () { schedule(); });
  else if (reduced.addListener) reduced.addListener(function () { schedule(); });

  render();
  schedule(FIRST_MS);
})();