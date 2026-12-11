(function () {
  'use strict';

  var STORAGE_KEY = 'arrruloo-lang';
  var data = window.I18N || { id: {}, en: {} };
  var current = 'id';

  // First visit: Indonesian unless the browser language starts with "en".
  function detect() {
    try {
      var saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'id' || saved === 'en') return saved;
    } catch (e) {}
    var nav = (navigator.language || '').toLowerCase();
    return nav.indexOf('en') === 0 ? 'en' : 'id';
  }

  function t(key) {
    var dict = data[current] || {};
    return dict[key] !== undefined ? dict[key] : key;
  }

  function apply(lang) {
    var dict = data[lang] || {};
    document.documentElement.setAttribute('lang', lang);

    var textNodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < textNodes.length; i++) {
      var key = textNodes[i].getAttribute('data-i18n');
      if (dict[key] !== undefined) textNodes[i].textContent = dict[key];
    }

    // Format: data-i18n-attr="aria-label:key;title:key2"
    var attrNodes = document.querySelectorAll('[data-i18n-attr]');
    for (var j = 0; j < attrNodes.length; j++) {
      var pairs = attrNodes[j].getAttribute('data-i18n-attr').split(';');
      for (var k = 0; k < pairs.length; k++) {
        var cut = pairs[k].indexOf(':');
        if (cut < 1) continue;
        var attr = pairs[k].slice(0, cut).trim();
        var attrKey = pairs[k].slice(cut + 1).trim();
        if (dict[attrKey] !== undefined) attrNodes[j].setAttribute(attr, dict[attrKey]);
      }
    }

    var opts = document.querySelectorAll('[data-lang-opt]');
    for (var m = 0; m < opts.length; m++) {
      opts[m].classList.toggle('is-active', opts[m].getAttribute('data-lang-opt') === lang);
    }

    var locale = document.querySelector('meta[property="og:locale"]');
    if (locale) locale.setAttribute('content', lang === 'en' ? 'en_US' : 'id_ID');
  }

  function set(lang, persist) {
    if (lang !== 'id' && lang !== 'en') return;
    current = lang;
    apply(lang);
    if (persist) {
      try { localStorage.setItem(STORAGE_KEY, lang); } catch (e) {}
    }
    document.dispatchEvent(new CustomEvent('arrruloo:lang', { detail: { lang: lang } }));
  }

  window.ArrulooI18n = {
    get lang() { return current; },
    t: t,
    set: function (lang) { set(lang, true); }
  };

  var toggle = document.getElementById('lang-toggle');
  if (toggle) {
    toggle.addEventListener('click', function () {
      set(current === 'id' ? 'en' : 'id', true);
    });
  }

  set(detect(), false);
})();