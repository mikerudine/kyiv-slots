/**
 * Shared background loop for all mini-games + menu.
 *
 * - Default track: shared/audio/loop-1.mp3.
 * - Per-page override: <script src=".../music.js" data-track="audio/loop-2.mp3">
 * - Starts after the first user gesture (browser / WKWebView autoplay rules).
 * - On/off toggle (top-right); preference: localStorage `kyiv-music-muted`.
 * - Fades out before in-app navigation / mute-off; fades in on start.
 * - Pauses when the tab/app is hidden; resumes if still on.
 */
(function () {
  var STORAGE_KEY = 'kyiv-music-muted';
  var DEFAULT_VOL = 0.35;
  var DEFAULT_TRACK = 'audio/loop-1.mp3';
  var FADE_OUT_MS = 380;
  var FADE_IN_MS = 420;
  var LABEL = {
    ua: { on: 'муз ON', off: 'муз OFF' },
    en: { on: 'mus ON', off: 'mus OFF' },
  };

  var audio = new Audio();
  audio.loop = true;
  audio.preload = 'auto';
  audio.volume = DEFAULT_VOL;

  var unlocked = false;
  var wantPlay = true;
  var muted = false;
  var lang = 'ua';
  var btn = null;
  var fadeTimer = null;
  var leaving = false;
  var targetVol = DEFAULT_VOL;

  try {
    muted = localStorage.getItem(STORAGE_KEY) === '1';
  } catch (e) {}

  function detectLang() {
    var htmlLang = (document.documentElement.lang || '').toLowerCase();
    if (htmlLang.indexOf('en') === 0) return 'en';
    if (htmlLang.indexOf('uk') === 0 || htmlLang.indexOf('ua') === 0) return 'ua';
    try {
      var keys = [
        'menu-lang', 'commute-lang', 'dice-lang', 'coloring-lang', 'minesweeper-lang',
        'tetris-lang', 'merge-lang', 'laundry-lang', 'dishwasher-lang', 'scooter-lang',
        'dogwalk-runner-lang',
      ];
      for (var i = 0; i < keys.length; i++) {
        var v = localStorage.getItem(keys[i]);
        if (v === 'en' || v === 'ua') return v;
      }
    } catch (e) {}
    return 'ua';
  }

  function musicScript() {
    var nodes = document.querySelectorAll('script[src]');
    for (var i = 0; i < nodes.length; i++) {
      var src = nodes[i].getAttribute('src') || '';
      if (/music\.js(\?|$)/.test(src)) return nodes[i];
    }
    return null;
  }

  function scriptBase() {
    var el = musicScript();
    if (el) {
      var src = el.getAttribute('src') || '';
      return src.replace(/[^/]+(\?.*)?$/, '');
    }
    return '../shared/';
  }

  function initialTrack() {
    var el = musicScript();
    var custom = el && el.getAttribute('data-track');
    if (custom && custom.trim()) return custom.trim();
    return DEFAULT_TRACK;
  }

  function resolveTrack(rel) {
    return scriptBase() + rel.replace(/^\//, '');
  }

  function clearFade() {
    if (fadeTimer) {
      clearInterval(fadeTimer);
      fadeTimer = null;
    }
  }

  function fadeTo(vol, ms, done) {
    clearFade();
    var start = audio.volume;
    var dest = Math.max(0, Math.min(1, vol));
    if (ms <= 0 || Math.abs(start - dest) < 0.01) {
      audio.volume = dest;
      if (done) done();
      return;
    }
    var t0 = performance.now();
    fadeTimer = setInterval(function () {
      var t = Math.min(1, (performance.now() - t0) / ms);
      // ease-out
      var e = 1 - (1 - t) * (1 - t);
      audio.volume = start + (dest - start) * e;
      if (t >= 1) {
        clearFade();
        audio.volume = dest;
        if (done) done();
      }
    }, 16);
  }

  function fadeOutThen(done) {
    if (muted || audio.paused || audio.volume <= 0.01) {
      audio.pause();
      if (done) done();
      return;
    }
    fadeTo(0, FADE_OUT_MS, function () {
      audio.pause();
      audio.volume = targetVol;
      if (done) done();
    });
  }

  function fadeInPlay() {
    if (!wantPlay || muted || document.hidden || leaving) return;
    audio.volume = 0;
    var p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.then(function () {
        fadeTo(targetVol, FADE_IN_MS);
      }).catch(function () {});
    } else {
      fadeTo(targetVol, FADE_IN_MS);
    }
  }

  function applyMute() {
    audio.muted = false; // volume fade handles off; keep element unmuted
    if (!btn) return;
    var L = LABEL[lang] || LABEL.ua;
    var on = !muted;
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.setAttribute('aria-label', on ? 'Music on' : 'Music off');
    btn.classList.toggle('is-off', muted);
    btn.textContent = on ? L.on : L.off;
  }

  function setMuted(on) {
    var next = !!on;
    if (next === muted) {
      applyMute();
      return;
    }
    muted = next;
    try {
      localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
    } catch (e) {}
    applyMute();
    if (muted) {
      wantPlay = false;
      fadeOutThen(function () {
        wantPlay = true;
      });
    } else {
      wantPlay = true;
      unlock();
      fadeInPlay();
    }
  }

  function tryPlay() {
    if (!wantPlay || muted || document.hidden || leaving) return;
    if (!audio.paused && audio.volume >= targetVol * 0.9) return;
    if (!audio.paused) {
      fadeTo(targetVol, FADE_IN_MS);
      return;
    }
    fadeInPlay();
  }

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    tryPlay();
  }

  function onGesture() {
    unlock();
  }

  ['pointerdown', 'touchstart', 'keydown'].forEach(function (ev) {
    document.addEventListener(ev, onGesture, { capture: true, passive: true });
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      clearFade();
      audio.pause();
      audio.volume = targetVol;
    } else if (!leaving) {
      tryPlay();
    }
  });

  function sameDocumentUrl(url) {
    return (
      url.pathname === location.pathname &&
      url.search === location.search &&
      (!url.hash || url.href === location.href)
    );
  }

  function shouldFadeNavigate(a) {
    if (!a || a === btn) return false;
    if (a.getAttribute('download') != null) return false;
    var target = (a.getAttribute('target') || '').toLowerCase();
    if (target && target !== '_self') return false;
    var href = a.getAttribute('href');
    if (!href || href.charAt(0) === '#') return false;
    if (/^(mailto:|tel:|javascript:)/i.test(href)) return false;
    var url;
    try {
      url = new URL(a.href, location.href);
    } catch (err) {
      return false;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
    if (sameDocumentUrl(url)) return false;
    return true;
  }

  document.addEventListener(
    'click',
    function (e) {
      if (leaving || e.defaultPrevented) return;
      if (e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!shouldFadeNavigate(a)) return;

      e.preventDefault();
      e.stopPropagation();
      leaving = true;
      wantPlay = false;
      var href = a.href;
      fadeOutThen(function () {
        location.href = href;
      });
    },
    true
  );

  function ensureBtn() {
    if (btn && btn.isConnected) return btn;
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'kyiv-music-btn';
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      setMuted(!muted);
    });
    if (!document.getElementById('kyiv-music-style')) {
      var style = document.createElement('style');
      style.id = 'kyiv-music-style';
      style.textContent =
        '.kyiv-music-btn{position:fixed;top:calc(8px + env(safe-area-inset-top,0px));' +
        'right:calc(8px + env(safe-area-inset-right,0px));z-index:110;' +
        'box-sizing:border-box;min-width:44px;min-height:44px;padding:10px 12px;margin:0;' +
        'border:2px solid #111;border-radius:10px;background:#facc15;color:#111;' +
        'font:800 12px/1.1 system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:.02em;' +
        'box-shadow:2px 2px 0 #111;cursor:pointer;-webkit-tap-highlight-color:transparent;' +
        'white-space:nowrap}' +
        '.kyiv-music-btn.is-off{background:#cbd5e1;color:#334155}' +
        '.kyiv-music-btn:hover,.kyiv-music-btn:focus-visible{background:#fde047}' +
        '.kyiv-music-btn.is-off:hover,.kyiv-music-btn.is-off:focus-visible{background:#e2e8f0}' +
        '.kyiv-music-btn:focus-visible{outline:2px solid #fde047;outline-offset:2px}' +
        '.kyiv-music-btn:active{transform:translate(1px,1px);box-shadow:1px 1px 0 #111}' +
        '@media (prefers-reduced-motion:reduce){.kyiv-music-btn:active{transform:none}}';
      document.head.appendChild(style);
    }
    document.body.appendChild(btn);
    applyMute();
    return btn;
  }

  function setLang(next) {
    lang = next === 'en' ? 'en' : 'ua';
    applyMute();
  }

  function init() {
    lang = detectLang();
    audio.src = resolveTrack(initialTrack());
    audio.volume = 0;
    ensureBtn();
    applyMute();
    tryPlay();

    var prevNav = window.setGameNavLang;
    window.setGameNavLang = function (L) {
      if (typeof prevNav === 'function') prevNav(L);
      setLang(L);
    };
  }

  window.KyivMusic = {
    mute: setMuted,
    toggle: function () {
      setMuted(!muted);
    },
    isMuted: function () {
      return muted;
    },
    isOn: function () {
      return !muted;
    },
    setLang: setLang,
    setSrc: function (relOrUrl) {
      var next = /^(https?:|data:|blob:|\/)/.test(relOrUrl)
        ? relOrUrl
        : resolveTrack(relOrUrl);
      if (audio.src === next || audio.getAttribute('src') === next) return;
      var should = wantPlay && !muted && !leaving;
      fadeOutThen(function () {
        audio.src = next;
        if (should) fadeInPlay();
      });
    },
    play: function () {
      wantPlay = true;
      setMuted(false);
    },
    pause: function () {
      wantPlay = false;
      fadeOutThen();
    },
    fadeOut: function (done) {
      wantPlay = false;
      fadeOutThen(done);
    },
    setVolume: function (v) {
      targetVol = Math.max(0, Math.min(1, Number(v) || 0));
      if (!muted && !audio.paused && !leaving) audio.volume = targetVol;
    },
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
