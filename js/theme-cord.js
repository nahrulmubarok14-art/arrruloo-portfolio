(function () {
  'use strict';

  var STORAGE_KEY = 'arrruloo-theme';
  var PULL_MAX = 90;       // px of visible radial stretch
  var PULL_THRESHOLD = 40; // Euclidean px needed to toggle
  var UP_MAX = 18;         // small upward allowance in px
  var RUBBER_MAX = 36;     // extra stretch allowed beyond PULL_MAX (soft limit)
  var MAX_TILT = 4;        // degrees of lamp swing at full horizontal pull
  var K_PULL = 260, C_PULL = 15;   // string spring (underdamped, bounces)
  var K_SWING = 60, C_SWING = 2.5; // lamp pendulum (swings for a couple of seconds)
  // Keep the visible knob (16px wide) fully on screen. The 44px hit target may hang slightly past the edge;
  // pointer capture keeps the drag working, and this leaves real room to pull toward the right edge.
  var KNOB_MARGIN = 12;
  var THRESHOLD_MIN = 14;  // never ask for less than this
  var THRESHOLD_FRACTION = 0.8; // share of the room available in the pull direction
  var TAP_SLOP_SQ = 64;    // 8px squared: smaller movement is still a tap

  // Geometry matches the lamp svg viewBox (120 x 260).
  var PIVOT = { x: 60, y: 0 };
  var ANCHOR = { x: 92, y: 97 };
  var END_Y = 212;

  /* ---------- Pure logic (also used by the Node tests) ---------- */
  // b = { minX, maxX, minY, maxY }: how far the knob may travel from rest in each direction.
  function clampOffset(x, y, b) {
    return {
      x: Math.max(b.minX, Math.min(b.maxX, x)),
      y: Math.max(b.minY, Math.min(b.maxY, y))
    };
  }

  // Distance the knob can travel along the direction of (x, y) before it hits the viewport clamp.
  function availableTravel(x, y, b) {
    var d = Math.hypot(x, y);
    if (d < 1e-6) return Infinity;
    var ux = x / d, uy = y / d, t = Infinity;
    if (ux > 1e-6) t = Math.min(t, b.maxX / ux);
    else if (ux < -1e-6) t = Math.min(t, b.minX / ux);
    if (uy > 1e-6) t = Math.min(t, b.maxY / uy);
    else if (uy < -1e-6) t = Math.min(t, b.minY / uy);
    return Math.max(0, t);
  }

  // min(40, 0.8 x room), never below 14, and never more than the room itself so the pull stays reachable.
  function thresholdFor(avail) {
    var t = Math.max(THRESHOLD_MIN, Math.min(PULL_THRESHOLD, THRESHOLD_FRACTION * avail));
    return Math.min(t, 0.95 * avail);
  }

  // Raw pointer offset from the press point -> what the knob shows, plus tap/drag state.
  function computePull(rawDx, rawDy, b) {
    var dx = rawDx, dy = rawDy;
    var moved = rawDx * rawDx + rawDy * rawDy > TAP_SLOP_SQ;
    if (dy < -UP_MAX) dy = -UP_MAX + (dy + UP_MAX) * 0.15;
    var dist = Math.hypot(dx, dy);
    if (dist > PULL_MAX) {
      var scaled = PULL_MAX + RUBBER_MAX * (1 - Math.exp(-(dist - PULL_MAX) / RUBBER_MAX));
      var ratio = scaled / dist;
      dx *= ratio;
      dy *= ratio;
    }
    var c = clampOffset(dx, dy, b);
    return { x: c.x, y: c.y, moved: moved, dist: Math.hypot(c.x, c.y) };
  }

  // A drag toggles when it moved past the tap slop and reached the threshold for its direction.
  // Not moved means a tap: the click event does the toggle instead.
  function dragToggles(pull, b) {
    return pull.moved && pull.dist >= thresholdFor(availableTravel(pull.x, pull.y, b));
  }

  var api = {
    clampOffset: clampOffset, availableTravel: availableTravel, thresholdFor: thresholdFor,
    computePull: computePull, dragToggles: dragToggles, KNOB_MARGIN: KNOB_MARGIN
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document === 'undefined') return;

  var lamp = document.getElementById('lamp');
  var knob = document.getElementById('lamp-knob');
  var string = document.getElementById('lamp-string');
  var swing = document.getElementById('lamp-swing');
  if (!lamp || !knob || !string || !swing) return;

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var px = 0, py = 0, pvx = 0, pvy = 0, tilt = 0, tiltV = 0, pullDist = 0;
  var dragging = false, moved = false, suppressClick = false;
  var startX = 0, startY = 0, raf = 0, last = 0, pullThr = Infinity;

  /* ---------- Theme ---------- */
  function currentTheme() {
    return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  }

  function setTheme(theme, persist) {
    document.documentElement.setAttribute('data-theme', theme);
    // Switch is "on" when the lamp is lit (light theme).
    knob.setAttribute('aria-checked', theme === 'light' ? 'true' : 'false');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#F5F0E6' : '#0B0B0F');
    if (persist) {
      try { localStorage.setItem(STORAGE_KEY, theme); } catch (e) {}
    }
  }

  function toggle() {
    setTheme(currentTheme() === 'light' ? 'dark' : 'light', true);
  }

  /* ---------- Helpers ---------- */
  function getBounds() {
    var rect = lamp.getBoundingClientRect();
    var s = rect.width / 120 || 1;
    var vw = document.documentElement.clientWidth || window.innerWidth;
    var vh = document.documentElement.clientHeight || window.innerHeight;
    var restX = rect.left + ANCHOR.x * s;
    var restY = rect.top + END_Y * s;
    return {
      minX: KNOB_MARGIN - restX,
      maxX: (vw - KNOB_MARGIN) - restX,
      minY: KNOB_MARGIN - restY,
      maxY: (vh - KNOB_MARGIN) - restY
    };
  }

  // Where the string leaves the shade after the lamp has swung by the current tilt.
  function swungAnchor() {
    var rad = tilt * Math.PI / 180;
    var cos = Math.cos(rad), sin = Math.sin(rad);
    var dx = ANCHOR.x - PIVOT.x, dy = ANCHOR.y - PIVOT.y;
    return { x: PIVOT.x + dx * cos - dy * sin, y: PIVOT.y + dx * sin + dy * cos };
  }

  /* ---------- Drawing ---------- */
  function render() {
    var s = lamp.getBoundingClientRect().width / 120 || 1;
    var anchor = swungAnchor();
    var ax = anchor.x;
    var ay = anchor.y;
    var ex = (dragging ? ANCHOR.x : ax) + px / s;
    var ey = (dragging ? END_Y : END_Y + (ay - ANCHOR.y)) + py / s;

    string.setAttribute('x1', ax.toFixed(2));
    string.setAttribute('y1', ay.toFixed(2));
    string.setAttribute('x2', ex.toFixed(2));
    string.setAttribute('y2', ey.toFixed(2));
    swing.style.transform = 'rotate(' + tilt.toFixed(3) + 'deg)';
    knob.style.transform = 'translate(' + ((ex - ANCHOR.x) * s).toFixed(2) + 'px,' + ((ey - END_Y) * s).toFixed(2) + 'px)';
  }

  function step(now) {
    var dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;

    if (!dragging) {
      pvx += (-K_PULL * px - C_PULL * pvx) * dt;
      px += pvx * dt;
      pvy += (-K_PULL * py - C_PULL * pvy) * dt;
      py += pvy * dt;
      tiltV += (-K_SWING * tilt - C_SWING * tiltV) * dt;
      tilt += tiltV * dt;
    }
    render();

    var moving = dragging ||
      Math.abs(px) > 0.05 || Math.abs(py) > 0.05 ||
      Math.abs(pvx) > 0.5 || Math.abs(pvy) > 0.5 ||
      Math.abs(tilt) > 0.01 || Math.abs(tiltV) > 0.1;

    if (moving) {
      raf = requestAnimationFrame(step);
    } else {
      px = py = pvx = pvy = tilt = tiltV = 0;
      render();
      raf = 0;
    }
  }

  // The loop only runs while something is moving.
  function kick() {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(step);
  }

  /* ---------- Pointer drag ---------- */
  knob.addEventListener('pointerdown', function (e) {
    if (reduced.matches) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragging = true;
    moved = false;
    pullDist = 0;
    pullThr = Infinity;
    startX = e.clientX;
    startY = e.clientY;
    pvx = 0;
    pvy = 0;
    tiltV = 0;
    try { knob.setPointerCapture(e.pointerId); } catch (err) {}
    kick();
  });

  knob.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    var bounds = getBounds();
    var pull = computePull(e.clientX - startX, e.clientY - startY, bounds);
    if (pull.moved) moved = true; // 8px: small finger jitter still counts as a tap
    px = pull.x;
    py = pull.y;
    // The threshold uses what the user actually sees, after the viewport clamp.
    pullDist = pull.dist;
    pullThr = thresholdFor(availableTravel(pull.x, pull.y, bounds));

    // Negative SVG rotate swings the shade right (+px), so the lamp tilts toward the pull.
    var clampedH = Math.max(-PULL_MAX, Math.min(PULL_MAX, px));
    tilt = -(clampedH / PULL_MAX) * MAX_TILT;
    kick();
  });

  function release(e, cancelled) {
    if (!dragging) return;
    // Re-express the offset relative to the swung anchor so the knob does not jump when dragging ends.
    var a = swungAnchor();
    var s = lamp.getBoundingClientRect().width / 120 || 1;
    px += (ANCHOR.x - a.x) * s;
    py -= (a.y - ANCHOR.y) * s;
    dragging = false;
    try { knob.releasePointerCapture(e.pointerId); } catch (err) {}
    if (moved) {
      // A drag must not also fire the click that follows it.
      suppressClick = true;
      setTimeout(function () { suppressClick = false; }, 400);
      if (!cancelled && pullDist >= pullThr) toggle();
    }
    kick();
  }
  knob.addEventListener('pointerup', function (e) { release(e, false); });
  knob.addEventListener('pointercancel', function (e) { release(e, true); });

  // Mouse click, touch tap, Enter and Space all arrive here.
  knob.addEventListener('click', function () {
    if (suppressClick) { suppressClick = false; return; }
    toggle();
    if (!reduced.matches) {
      pvy = 380; // a short tug
      tiltV = 25;
      kick();
    }
  });

  window.addEventListener('resize', render);
  setTheme(currentTheme(), false);
  render();

  /* ---------- First-visit hint: 2s after load, visible for 6s, gone on first interaction ---------- */
  var hint = document.getElementById('lamp-hint');
  if (hint) {
    var HINT_KEY = 'arrruloo-lamp-hint';
    var seen = false;
    try { seen = localStorage.getItem(HINT_KEY) === '1'; } catch (e) {}
    if (!seen) {
      var showTimer = 0, hideTimer = 0;
      var markSeen = function () {
        try { localStorage.setItem(HINT_KEY, '1'); } catch (e) {}
      };
      var endHint = function () {
        clearTimeout(showTimer);
        clearTimeout(hideTimer);
        hint.classList.remove('is-shown');
        document.removeEventListener('pointerdown', endHint, true);
        document.removeEventListener('keydown', endHint, true);
        markSeen();
      };
      document.addEventListener('pointerdown', endHint, true);
      document.addEventListener('keydown', endHint, true);
      showTimer = setTimeout(function () {
        hint.classList.add('is-shown');
        hideTimer = setTimeout(endHint, 6000);
      }, 2000);
    }
  }
})();