/**
 * Shared back-to-menu control for mini-games.
 *
 * - Enhances any [data-game-nav] link, or injects a floating top-left button.
 * - Syncs ≡ Меню / ≡ Menu (and В меню / To menu) via setGameNavLang(lang).
 * - Href is relative: ../menu/ from game folders, menu/ from repo root (slots).
 */
(function () {
  var LABEL = { ua: '≡ Меню', en: '≡ Menu' };
  var TO_MENU = { ua: 'В меню', en: 'To menu' };

  var PAGE_LANG_KEY = {
    menu: 'menu-lang',
    dogwalk: 'dogwalk-runner-lang',
    scooter: 'scooter-lang',
    laundry: 'laundry-lang',
    dishwasher: 'dishwasher-lang',
    dice: 'dice-lang',
    commute: 'commute-lang',
    coloring: 'coloring-lang',
    minesweeper: 'minesweeper-lang',
    tetris: 'tetris-lang',
    merge: 'merge-lang',
    metro: 'metro-lang',
    snake: 'snake-lang',
    dispatch: 'dispatch-lang',
    stats: 'stats-lang',
    raycaster: 'dogwalk-lang',
  };

  function menuHref() {
    var nodes = document.querySelectorAll('script[src], link[rel="stylesheet"]');
    for (var i = 0; i < nodes.length; i++) {
      var src = nodes[i].getAttribute('src') || nodes[i].getAttribute('href') || '';
      if (src.indexOf('../shared/') === 0) return '../menu/';
      if (src.indexOf('shared/') === 0) return 'menu/';
    }
    return '../menu/';
  }

  function pageId() {
    var path = (location.pathname || '').replace(/\\/g, '/');
    var m = path.match(/\/(dogwalk|scooter|laundry|dishwasher|dice|commute|coloring|minesweeper|tetris|merge|metro|snake|dispatch|menu|stats|raycaster)(?:\/|$)/);
    return m ? m[1] : '';
  }

  function detectLang() {
    var htmlLang = (document.documentElement.lang || '').toLowerCase();
    if (htmlLang.indexOf('en') === 0) return 'en';
    if (htmlLang.indexOf('uk') === 0 || htmlLang.indexOf('ua') === 0) return 'ua';
    try {
      var id = pageId();
      var preferred = id && PAGE_LANG_KEY[id] ? [PAGE_LANG_KEY[id]] : [];
      var keys = preferred.concat([
        'commute-lang', 'dice-lang', 'coloring-lang', 'minesweeper-lang',
        'tetris-lang', 'merge-lang', 'metro-lang', 'snake-lang', 'dispatch-lang', 'laundry-lang', 'dishwasher-lang', 'scooter-lang',
        'dogwalk-runner-lang', 'menu-lang',
      ]);
      for (var i = 0; i < keys.length; i++) {
        var v = localStorage.getItem(keys[i]);
        if (v === 'en' || v === 'ua') return v;
      }
    } catch (e) {}
    return 'ua';
  }

  function ensureNav() {
    var existing = document.querySelector('[data-game-nav]');
    if (existing) {
      existing.classList.add('game-nav');
      if (!existing.getAttribute('href')) existing.setAttribute('href', menuHref());
      return existing;
    }
    var a = document.createElement('a');
    a.className = 'game-nav game-nav-float';
    a.setAttribute('data-game-nav', '');
    a.href = menuHref();
    a.setAttribute('aria-label', 'Menu');
    document.body.appendChild(a);
    return a;
  }

  function patchToMenu(lang, href) {
    document.querySelectorAll('[data-game-nav-to-menu]').forEach(function (a) {
      a.href = href;
      a.textContent = TO_MENU[lang] || TO_MENU.ua;
      a.classList.add('game-nav-to-menu');
    });
  }

  window.setGameNavLang = function (lang) {
    var L = lang === 'en' ? 'en' : 'ua';
    var href = menuHref();
    document.querySelectorAll('[data-game-nav]').forEach(function (a) {
      a.href = href;
      a.textContent = LABEL[L];
      a.setAttribute('aria-label', L === 'en' ? 'Menu' : 'Меню');
    });
    patchToMenu(L, href);
  };

  window.setGameNavToMenuVisible = function (visible, root) {
    (root || document).querySelectorAll('[data-game-nav-to-menu]').forEach(function (a) {
      a.hidden = !visible;
    });
  };

  function init() {
    ensureNav();
    window.setGameNavLang(detectLang());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
