(function () {
  'use strict';

  // Single source of truth for every date on the story section.
  // year: big text. null means unknown, shown as "????".
  // yearKey: i18n key when the "year" is a word (Now).
  // periodKey: i18n key for the small label under the year.
    var TIMELINE = [
    { id: 'smki',      year: '2022-2025', yearKey: null, periodKey: null },
    { id: 'kunir',     year: '2024',      yearKey: null, periodKey: null },
    { id: 'pecel',     year: '2026',      yearKey: null, periodKey: null },
    { id: 'tokohp',    year: '2026',      yearKey: null, periodKey: null },
    { id: 'himaprodi', year: '2026/2027', yearKey: null, periodKey: null },
    { id: 'gmni',      year: '2026/2027', yearKey: null, periodKey: null },
    { id: 'unisba',    year: '2025',      yearKey: null, periodKey: 'story.until.now' }
  ];
  var UNKNOWN = '????';
  var ROLL_MS = 500;   // matches .odo__roll transition in components.css
  var STAGGER_MS = 45; // delay between odometer columns

  var list = document.getElementById('timeline');
  var odo = document.getElementById('story-odo');
  var periodEl = document.getElementById('story-period');
  var countEl = document.getElementById('story-count');
  var fillEl = document.getElementById('story-fill');
  if (!list || !odo) return;

  var items = [].slice.call(list.querySelectorAll('.entry'));
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var byId = {};
  TIMELINE.forEach(function (e) { byId[e.id] = e; });

  var cols = [];
  var shown = '';
  var trimTimer = null;
  var active = -1;

  function tr(key) { return window.ArrulooI18n ? window.ArrulooI18n.t(key) : key; }
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function yearText(cfg) { return cfg.year || (cfg.yearKey ? tr(cfg.yearKey) : UNKNOWN); }
  function periodText(cfg) { return cfg.periodKey ? tr(cfg.periodKey) : ''; }

  /* ---------- Entry labels (shown above each entry on mobile) ---------- */
  function fillSlots() {
    items.forEach(function (li) {
      var cfg = byId[li.getAttribute('data-entry')];
      if (!cfg) return;
      var y = li.querySelector('[data-year-slot]');
      var p = li.querySelector('[data-period-slot]');
      if (y) y.textContent = yearText(cfg);
      if (p) p.textContent = periodText(cfg);
    });
  }

  /* ---------- Odometer ---------- */
  function glyph(ch) {
    var s = document.createElement('span');
    s.textContent = ch === ' ' ? '\u00a0' : ch;
    return s;
  }

  function makeCol(ch) {
    var col = document.createElement('span');
    col.className = 'odo__col';
    var roll = document.createElement('span');
    roll.className = 'odo__roll';
    roll.appendChild(glyph(ch));
    col.appendChild(roll);
    return col;
  }

  function rollCol(col, from, to, i) {
    var roll = col.firstElementChild;
    clearTimeout(col._t);

    if (reduced.matches) {
      roll.textContent = '';
      roll.appendChild(glyph(to));
      return;
    }

    // Stack old above new, then slide up one line.
    roll.style.transition = 'none';
    roll.style.transform = 'translateY(0)';
    roll.textContent = '';
    roll.appendChild(glyph(from));
    roll.appendChild(glyph(to));
    void roll.offsetHeight;
    roll.style.transition = '';
    roll.style.transitionDelay = (i * STAGGER_MS) + 'ms';
    roll.style.transform = 'translateY(-1.05em)';

    col._t = setTimeout(function () {
      roll.style.transition = 'none';
      roll.textContent = '';
      roll.appendChild(glyph(to));
      roll.style.transform = 'translateY(0)';
    }, ROLL_MS + i * STAGGER_MS + 40);
  }

  function setYear(text, animate) {
  if (text === shown) return;
  var next = text.split('');
  var prev = shown.split('');
  var len = Math.max(next.length, prev.length);

  // First paint and language changes rebuild without animation.
  if (!animate || !shown) {
    clearTimeout(trimTimer);
    odo.textContent = '';
    cols = next.map(makeCol);
    cols.forEach(function (c) { odo.appendChild(c); });
    shown = text;
    return;
  }

  // Different lengths roll too: missing characters count as blanks, extra columns go away afterwards.
  while (cols.length < len) {
    var extra = makeCol(' ');
    cols.push(extra);
    odo.appendChild(extra);
  }
  for (var i = 0; i < len; i++) {
    var from = prev[i] || ' ';
    var to = next[i] || ' ';
    if (from !== to) rollCol(cols[i], from, to, i);
  }
  shown = text;

  clearTimeout(trimTimer);
  trimTimer = setTimeout(function () {
    while (cols.length > shown.length) odo.removeChild(cols.pop());
  }, ROLL_MS + len * STAGGER_MS + 80);
}

  /* ---------- Active entry ---------- */
    function center(li) { return li.offsetTop + li.offsetHeight / 2; }

  // The track runs from the first node to the last node; the gold fill ends at the active node.
  function updateProgress() {
    if (active < 0) return;
    var first = center(items[0]);
    var last = center(items[items.length - 1]);
    list.style.setProperty('--line-top', first.toFixed(1) + 'px');
    list.style.setProperty('--line-bottom', (list.offsetHeight - last).toFixed(1) + 'px');
    var span = last - first;
    var p = span > 0 ? Math.min(1, Math.max(0, (center(items[active]) - first) / span)) : 0;
    list.style.setProperty('--progress', p.toFixed(3));
  }

  function setActive(i, animate) {
    if (i < 0 || i === active) return;
    active = i;
    items.forEach(function (li, idx) { li.classList.toggle('is-active', idx === i); });

    var cfg = byId[items[i].getAttribute('data-entry')];
    if (cfg) {
      setYear(yearText(cfg), animate);
      if (periodEl) periodEl.textContent = periodText(cfg);
    }
    if (countEl) countEl.textContent = pad(i + 1) + '/' + pad(items.length);
    if (fillEl) fillEl.style.transform = 'scaleX(' + ((i + 1) / items.length).toFixed(4) + ')';
    updateProgress();
  }

  function refreshLanguage() {
    fillSlots();
    if (active < 0) return;
    var cfg = byId[items[active].getAttribute('data-entry')];
    if (!cfg) return;
    setYear(yearText(cfg), false);
    if (periodEl) periodEl.textContent = periodText(cfg);
  }

  fillSlots();
  setActive(0, false);

  // A thin band near the middle of the viewport decides which entry is active.
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (records) {
      records.forEach(function (rec) {
        if (rec.isIntersecting) setActive(items.indexOf(rec.target), true);
      });
    }, { rootMargin: '-45% 0px -45% 0px', threshold: 0 });
    items.forEach(function (li) { io.observe(li); });
  }

  var resizeFrame = 0;
  window.addEventListener('resize', function () {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(updateProgress);
  });
    document.addEventListener('arrruloo:lang', refreshLanguage);
  window.addEventListener('load', updateProgress);
})();