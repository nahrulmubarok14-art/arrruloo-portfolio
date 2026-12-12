(function () {
  'use strict';

  /* ---------- Config: everything the pop up shows ----------
     Text is read through i18n keys. A literal "text" is a proper name (tool, technology) and is not translated. */
  var WA_BASE = 'https://wa.me/6285604955994?text=';
  var SERVICES = {
    web: {
      color: 'door--blue',
      titleKey: 'services.web.title',
      descKey: 'services.web.desc',
      groups: [
        { labelKey: 'modal.tech', layout: 'inline', items: [{ text: 'HTML' }, { text: 'CSS' }, { text: 'JavaScript' }, { text: 'PHP' }, { text: 'C++' }] },
        { labelKey: 'modal.examples', layout: 'list', items: [{ key: 'svc.web.ex1' }, { key: 'svc.web.ex2' }] }
      ]
    },
    uiux: {
      color: 'door--violet',
      titleKey: 'services.uiux.title',
      descKey: 'services.uiux.desc',
      groups: [
        { labelKey: 'modal.examples', layout: 'list', items: [{ key: 'modal.soon' }] }
      ]
    },
    graphic: {
      color: 'door--green',
      titleKey: 'services.graphic.title',
      descKey: 'services.graphic.desc',
      groups: [
        { labelKey: 'modal.tools', layout: 'inline', items: [{ text: 'CorelDRAW' }, { text: 'Canva' }] },
        { labelKey: 'modal.experience', layout: 'list', items: [{ key: 'svc.graphic.exp1' }] }
      ]
    },
    photo: {
      color: 'door--orange',
      titleKey: 'services.photo.title',
      descKey: 'services.photo.desc',
      groups: [
        { labelKey: 'modal.examples', layout: 'list', items: [{ key: 'modal.soon' }] }
      ]
    }
  };

  /* ---------- State machine (pure: no DOM, no timers) ----------
     state:  { phase: 'closed' | 'intent' | 'open', door, sticky, entered, inside }
       sticky  = opened by keyboard, tap or click. It never closes on pointer leave.
       entered = in hover mode, the pointer has been inside the pop up at least once.
       inside  = the pointer is inside the pop up right now.
     events: DOOR_ENTER, DOOR_LEAVE, DOOR_ACTIVATE, PANEL_ENTER, PANEL_LEAVE,
             BACKDROP_CLICK, CLOSE, ESC, TIMER_INTENT, TIMER_LEAVE
     returns { state, effects }. Merely focusing a door is not an event, so tabbing onto a door never opens it. */
  var INTENT_MS = 120;      // hover intent before opening
  var LEAVE_DOOR_MS = 150;  // grace after leaving the door, so a grazed edge does not flicker
  var LEAVE_PANEL_MS = 250; // grace after leaving the pop up

  function initialState() {
    return { phase: 'closed', door: null, sticky: false, entered: false, inside: false };
  }

  function copy(s) {
    return { phase: s.phase, door: s.door, sticky: s.sticky, entered: s.entered, inside: s.inside };
  }

  function reduce(s, ev) {
    var n = copy(s);
    var fx = [];
    var open = s.phase === 'open';

    switch (ev.type) {
      case 'DOOR_ENTER':
        if (s.phase === 'closed') {
          n.phase = 'intent';
          n.door = ev.door;
          fx.push({ type: 'startTimer', name: 'intent', ms: INTENT_MS });
        } else if (s.phase === 'intent' && ev.door !== s.door) {
          n.door = ev.door;
          fx.push({ type: 'startTimer', name: 'intent', ms: INTENT_MS });
        } else if (open && !s.sticky && !s.entered && ev.door === s.door) {
          // Pointer came back to the same door before the leave timer ran out.
          fx.push({ type: 'cancelTimer', name: 'leave' });
        } else if (open && !s.sticky && ev.door !== s.door) {
          // Hover moved straight to another door: close this peek and look at the new one.
          n = { phase: 'intent', door: ev.door, sticky: false, entered: false, inside: false };
          fx.push({ type: 'cancelTimer', name: 'leave' });
          fx.push({ type: 'close', focusReturn: false });
          fx.push({ type: 'startTimer', name: 'intent', ms: INTENT_MS });
        }
        // While a pop up is sticky, other doors are ignored.
        break;

      case 'DOOR_LEAVE':
        if (s.phase === 'intent' && ev.door === s.door) {
          n = initialState();
          fx.push({ type: 'cancelTimer', name: 'intent' });
        } else if (open && !s.sticky && !s.entered && ev.door === s.door) {
          fx.push({ type: 'startTimer', name: 'leave', ms: LEAVE_DOOR_MS });
        }
        break;

      case 'TIMER_INTENT':
        if (s.phase === 'intent') {
          n.phase = 'open';
          n.sticky = false;
          n.entered = false;
          n.inside = false;
          fx.push({ type: 'open', door: s.door, sticky: false });
        }
        break;

      case 'DOOR_ACTIVATE':
        if (s.phase === 'closed' || s.phase === 'intent') {
          n = { phase: 'open', door: ev.door, sticky: true, entered: false, inside: false };
          fx.push({ type: 'cancelTimer', name: 'intent' });
          fx.push({ type: 'cancelTimer', name: 'leave' });
          fx.push({ type: 'open', door: ev.door, sticky: true });
        } else if (open && ev.door === s.door && !s.sticky) {
          // Click or tap on the door whose pop up is already showing: make it stay.
          n.sticky = true;
          fx.push({ type: 'cancelTimer', name: 'leave' });
          fx.push({ type: 'engage' });
          fx.push({ type: 'focusClose' });
        }
        break;

      case 'PANEL_ENTER':
        if (open && !s.sticky) {
          n.inside = true;
          fx.push({ type: 'cancelTimer', name: 'leave' });
          if (!s.entered) {
            n.entered = true;
            fx.push({ type: 'engage' });
          }
        } else if (open) {
          n.inside = true;
        }
        break;

      case 'PANEL_LEAVE':
        if (open) {
          n.inside = false;
          if (!s.sticky && s.entered) fx.push({ type: 'startTimer', name: 'leave', ms: LEAVE_PANEL_MS });
        }
        break;

      case 'TIMER_LEAVE':
        if (open && !s.sticky && !s.inside) {
          n = initialState();
          fx.push({ type: 'close', focusReturn: false });
        }
        break;

      case 'BACKDROP_CLICK':
        if (open && (s.sticky || s.entered)) {
          n = initialState();
          fx.push({ type: 'cancelTimer', name: 'leave' });
          fx.push({ type: 'close', focusReturn: s.sticky });
        }
        break;

      case 'CLOSE':
      case 'ESC':
        if (s.phase === 'intent') {
          n = initialState();
          fx.push({ type: 'cancelTimer', name: 'intent' });
        } else if (open) {
          n = initialState();
          fx.push({ type: 'cancelTimer', name: 'leave' });
          fx.push({ type: 'close', focusReturn: true });
        }
        break;
    }

    return { state: n, effects: fx };
  }

  /* ---------- Controller: runs the effects. Timers and UI hooks are injected so Node can test it. ---------- */
  function createController(opts) {
    var state = initialState();
    var timers = {};
    var hooks = opts.hooks;
    var setT = opts.setTimeout;
    var clearT = opts.clearTimeout;

    function clear(name) {
      if (timers[name] != null) { clearT(timers[name]); timers[name] = null; }
    }

    function start(name, ms) {
      clear(name);
      timers[name] = setT(function () {
        timers[name] = null;
        dispatch({ type: name === 'intent' ? 'TIMER_INTENT' : 'TIMER_LEAVE' });
      }, ms);
    }

    function run(fx) {
      if (fx.type === 'startTimer') start(fx.name, fx.ms);
      else if (fx.type === 'cancelTimer') clear(fx.name);
      else if (fx.type === 'open') hooks.open(fx.door, fx.sticky);
      else if (fx.type === 'engage') hooks.engage();
      else if (fx.type === 'focusClose') hooks.focusClose();
      else if (fx.type === 'close') hooks.close(fx.focusReturn);
    }

    function dispatch(ev) {
      var result = opts.reduce(state, ev);
      state = result.state;
      for (var i = 0; i < result.effects.length; i++) run(result.effects[i]);
    }

    return { dispatch: dispatch, getState: function () { return state; } };
  }

  window.ArrulooDoors = {
    SERVICES: SERVICES,
    INTENT_MS: INTENT_MS,
    LEAVE_DOOR_MS: LEAVE_DOOR_MS,
    LEAVE_PANEL_MS: LEAVE_PANEL_MS,
    initialState: initialState,
    reduce: reduce,
    createController: createController
  };

  /* ---------- DOM wiring ---------- */
  var doorEls = [].slice.call(document.querySelectorAll('.door[data-service]'));
  var modal = document.getElementById('svc');
  var panel = document.getElementById('svc-panel');
  var backdrop = document.getElementById('svc-backdrop');
  var closeBtn = document.getElementById('svc-close');
  if (!doorEls.length || !modal || !panel || !backdrop || !closeBtn) return;

  var root = document.documentElement;
  var titleEl = document.getElementById('svc-title');
  var descEl = document.getElementById('svc-desc');
  var groupsEl = document.getElementById('svc-groups');
  var waEl = document.getElementById('svc-wa');
  var doorArt = document.getElementById('svc-door');
    var plateEl = document.getElementById('svc-plate');
  var leafEl = document.querySelector('#svc-door .svc-door__leaf');
  var insideEl = document.querySelector('#svc-door .svc-door__inside');
    var bodyEl = panel.querySelector('.svc__body');

  // Anchored mode: the scene door sits exactly on the row door and the text opens beside it.
  // Below 900px, or when there is no room beside the door, the scene stays centered.
  var BODY_W = 420;
  var GAP = 48;
  var EDGE = 16;
  var anchoredMq = window.matchMedia('(min-width: 900px)');

  function clearPlacement() {
    modal.classList.remove('svc--anchored');
    panel.classList.remove('is-flipped');
    panel.style.left = '';
    panel.style.top = '';
    doorArt.style.width = '';
    doorArt.style.height = '';
    bodyEl.style.marginTop = '';
  }

  function placeScene(door) {
    var frame = door && door.querySelector('.door__frame');
    if (!frame || !anchoredMq.matches) { clearPlacement(); return; }
    var r = frame.getBoundingClientRect();
    var vw = document.documentElement.clientWidth;
    var vh = window.innerHeight;
    var panelW = r.width + GAP + BODY_W;
    var flipped = false;
    if (r.left + panelW > vw - EDGE) {
      if (r.right - panelW >= EDGE) { flipped = true; }
      else { clearPlacement(); return; }
    }
    modal.classList.add('svc--anchored');
    panel.classList.toggle('is-flipped', flipped);
    panel.style.left = (flipped ? r.right - panelW : r.left) + 'px';
    panel.style.top = r.top + 'px';
    doorArt.style.width = r.width + 'px';
    doorArt.style.height = r.height + 'px';
    // Center the text on the door, then keep it fully on screen.
    bodyEl.style.marginTop = '0px';
    var h = bodyEl.offsetHeight;
    var want = r.top + (r.height - h) / 2;
    var top = Math.max(EDGE, Math.min(want, vh - EDGE - h));
    bodyEl.style.marginTop = (top - r.top) + 'px';
  }

  window.addEventListener('resize', function () {
    if (current) placeScene(byService[current]);
  });
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    var EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
  var SWING_EASE = 'cubic-bezier(0.2, 0.7, 0.2, 1)';
  // Static markup for the check mark in the gold circle. It holds no user data.
  var TICK = '<svg viewBox="0 0 12 12" width="12" height="12" focusable="false"><path d="M2.5 6.2l2.4 2.4 4.6-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  var byService = {};
  doorEls.forEach(function (d) { byService[d.getAttribute('data-service')] = d; });

  var current = null;   // service id that is showing
  var trigger = null;   // leaf button that opened it
  var token = 0;        // invalidates a running close when something new happens
  var anims = [];

  function tr(key) { return window.ArrulooI18n ? window.ArrulooI18n.t(key) : key; }

  function render(id) {
    var cfg = SERVICES[id];
    var title = tr(cfg.titleKey);
    titleEl.textContent = title;
    descEl.textContent = tr(cfg.descKey);
    doorArt.className = 'svc-door ' + cfg.color;
    plateEl.textContent = title;

        groupsEl.textContent = '';
    cfg.groups.forEach(function (g) {
      // "Coming soon" is not a real item, so it gets no check mark. The status line in the HTML covers it.
      var items = g.items.filter(function (it) { return it.key !== 'modal.soon'; });
      if (!items.length) return;
      var wrap = document.createElement('div');
      var label = document.createElement('h3');
      var list = document.createElement('ul');
      label.className = 'svc__label';
      label.textContent = tr(g.labelKey);
      list.className = 'svc__list svc__list--' + g.layout;
      items.forEach(function (it) {
        var li = document.createElement('li');
        var tick = document.createElement('span');
        var text = document.createElement('span');
        tick.className = 'svc__tick';
        tick.setAttribute('aria-hidden', 'true');
        tick.innerHTML = TICK;
        text.textContent = it.key ? tr(it.key) : it.text;
        li.appendChild(tick);
        li.appendChild(text);
        list.appendChild(li);
      });
      wrap.appendChild(label);
      wrap.appendChild(list);
      groupsEl.appendChild(wrap);
    });

    waEl.href = WA_BASE + encodeURIComponent(tr('modal.wa.msg').replace('{service}', title));
  }

  function setInert(on) {
    var parts = document.querySelectorAll('.site-header, #lamp, main, .site-footer');
    for (var i = 0; i < parts.length; i++) parts[i].inert = on;
  }

  function cancelAnims() {
    anims.forEach(function (a) { try { a.cancel(); } catch (e) {} });
    anims = [];
  }

    function play(el, frames, ms, fill, extra) {
    if (!el || !el.animate) return null;
    var o = { duration: ms, easing: EASE, fill: fill || 'none' };
    if (extra) { for (var k in extra) o[k] = extra[k]; }
    var a = el.animate(frames, o);
    anims.push(a);
    return a;
  }

  // The resting CSS state is the open door. These animations only travel to it.
  function animateIn() {
    if (reduced.matches) {
      play(backdrop, [{ opacity: 0 }, { opacity: 1 }], 200);
      play(panel, [{ opacity: 0 }, { opacity: 1 }], 200);
      return;
    }
    play(backdrop, [{ opacity: 0 }, { opacity: 1 }], 260);
    play(panel, [{ opacity: 0 }, { opacity: 1 }], 260);
    // The door starts swinging about 120ms after the overlay begins to fade in.
    play(leafEl, [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(-62deg)' }], 700, 'backwards', { delay: 120, easing: SWING_EASE });
    play(insideEl, [{ opacity: 0 }, { opacity: 1 }], 700, 'backwards', { delay: 120, easing: SWING_EASE });
    play(bodyEl, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], 400, 'backwards', { delay: 200 });
  }

  function animateOut(done) {
    var a;
    if (reduced.matches) {
      a = play(panel, [{ opacity: 1 }, { opacity: 0 }], 150, 'forwards');
      play(backdrop, [{ opacity: 1 }, { opacity: 0 }], 150, 'forwards');
    } else {
      // Door 300ms, overlay and text 220ms. The door is the longest, so it ends the close.
      a = play(leafEl, [{ transform: 'rotateY(-62deg)' }, { transform: 'rotateY(0deg)' }], 300, 'forwards', { easing: SWING_EASE });
      play(insideEl, [{ opacity: 1 }, { opacity: 0 }], 300, 'forwards');
      play(bodyEl, [{ opacity: 1 }, { opacity: 0 }], 220, 'forwards');
      play(backdrop, [{ opacity: 1 }, { opacity: 0 }], 220, 'forwards');
    }
    if (a) a.onfinish = done; else done();
  }

  var hooks = {
    open: function (id, sticky) {
      var door = byService[id];
      var leaf = door.querySelector('.door__leaf');
      token++;
      cancelAnims();
      current = id;
      trigger = leaf;

      render(id);
      modal.hidden = false;
      root.classList.add('is-modal-open');
      door.classList.add('is-current');
      leaf.setAttribute('aria-expanded', 'true');
      modal.classList.toggle('is-engaged', sticky);
            if (sticky) setInert(true);

      placeScene(door);
      animateIn();
      if (sticky) closeBtn.focus({ preventScroll: true });
    },

    engage: function () {
      modal.classList.add('is-engaged');
      setInert(true);
    },

    focusClose: function () {
      closeBtn.focus({ preventScroll: true });
    },

    close: function (focusReturn) {
      if (!current) return;
      var door = byService[current];
      var leaf = door.querySelector('.door__leaf');
      var mine = ++token;

      modal.classList.remove('is-engaged');
      setInert(false);
      door.classList.remove('is-current');
      leaf.setAttribute('aria-expanded', 'false');
      current = null;

      cancelAnims(); // measure the panel at rest, not mid-animation
            animateOut(function () {
        if (token !== mine) return;
        cancelAnims();
        modal.hidden = true;
        root.classList.remove('is-modal-open');
        clearPlacement();
      });

      if (focusReturn) leaf.focus({ preventScroll: true });
    }
  };

  var ctl = createController({
    reduce: reduce,
    hooks: hooks,
    setTimeout: function (f, ms) { return window.setTimeout(f, ms); },
    clearTimeout: function (id) { window.clearTimeout(id); }
  });

  function isMouse(e) { return e.pointerType === 'mouse'; }

  doorEls.forEach(function (door) {
    var id = door.getAttribute('data-service');
    var leaf = door.querySelector('.door__leaf');

    door.addEventListener('pointerenter', function (e) {
      if (isMouse(e)) ctl.dispatch({ type: 'DOOR_ENTER', door: id });
    });
    door.addEventListener('pointerleave', function (e) {
      if (isMouse(e)) ctl.dispatch({ type: 'DOOR_LEAVE', door: id });
    });
    // Enter and Space on the focused button arrive as click. There is deliberately no focus handler.
    leaf.addEventListener('click', function () {
      ctl.dispatch({ type: 'DOOR_ACTIVATE', door: id });
    });
  });

  panel.addEventListener('pointerenter', function (e) {
    if (isMouse(e)) ctl.dispatch({ type: 'PANEL_ENTER' });
  });
  panel.addEventListener('pointerleave', function (e) {
    if (isMouse(e)) ctl.dispatch({ type: 'PANEL_LEAVE' });
  });
  backdrop.addEventListener('click', function () { ctl.dispatch({ type: 'BACKDROP_CLICK' }); });
  closeBtn.addEventListener('click', function () { ctl.dispatch({ type: 'CLOSE' }); });

  function focusables() {
    return [].slice.call(panel.querySelectorAll('a[href], button:not([disabled])'));
  }

  document.addEventListener('keydown', function (e) {
    if (ctl.getState().phase === 'closed') return;

    if (e.key === 'Escape') {
      ctl.dispatch({ type: 'ESC' });
      return;
    }

    // Keep Tab inside the pop up once it is engaged.
    if (e.key === 'Tab' && modal.classList.contains('is-engaged')) {
      var list = focusables();
      if (!list.length) return;
      var first = list[0];
      var last = list[list.length - 1];
      var active = document.activeElement;
      var inside = panel.contains(active);
      if (e.shiftKey && (!inside || active === first)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (!inside || active === last)) { e.preventDefault(); first.focus(); }
    }
  });

  // Language change while open: redraw the dynamic text and the WhatsApp message.
  document.addEventListener('arrruloo:lang', function () {
    if (current) render(current);
  });
})();
