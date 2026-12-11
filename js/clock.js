(function () {
  'use strict';

  var timeEl = document.getElementById('clock-time');
  var dateEl = document.getElementById('clock-date');
  if (!timeEl || !dateEl) return;

  var TZ = 'Asia/Jakarta';
  var timeFmt = null;
  var dateFmt = null;
  var isoFmt = null;

  // Time always uses en-GB so it shows colons. Indonesian locale would print dots.
  function build(lang) {
    try {
      timeFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
      dateFmt = new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'id-ID', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' });
      isoFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
    } catch (e) {
      timeFmt = dateFmt = isoFmt = null;
    }
  }

  function put(el, text, iso) {
    if (el.textContent !== text) el.textContent = text;
    if (iso) el.setAttribute('datetime', iso);
  }

  function tick() {
    if (!timeFmt) return;
    var now = new Date();
    var time = timeFmt.format(now);
    put(timeEl, time, time);
    put(dateEl, dateFmt.format(now), isoFmt.format(now));
  }

  build(window.ArrulooI18n ? window.ArrulooI18n.lang : 'id');
  tick();
  setInterval(tick, 1000);

  document.addEventListener('arrruloo:lang', function (e) {
    build(e.detail.lang);
    tick();
  });
})();