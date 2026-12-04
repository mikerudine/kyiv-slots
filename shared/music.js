/**
 * Shared background loop for all mini-games + menu.
 *
 * - Default track: shared/audio/loop-1.mp3.
 * - Per-page override: <script src=".../music.js" data-track="audio/loop-2.mp3">
 * - Starts after the first user gesture (browser / WKWebView autoplay rules).
 * - On/off toggle (top-right); preference: localStorage `kyiv-music-muted`.
 * - Pauses when the tab/app is hidden; resumes if still on.
 */
(function () {
  var STORAGE_KEY = 'kyiv-music-muted';
  var DEFAULT_VOL = 0.35;
  var DEFAULT_TRACK = 'audio/loop-1.mp3';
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

  function applyMute() {
    audio.muted = muted;
    if (!btn) return;
    var L = LABEL[lang] || LABEL.ua;
    var on = !muted;
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.setAttribute('aria-label', on ? 'Music on' : 'Music off');
    btn.classList.toggle('is-off', muted);
    btn.textContent = on ? L.on : L.off;
  }

  function setMuted(on) {
    muted = !!on;
    try {
      localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
    } catch (e) {}
    applyMute();
    if (muted) {
      audio.pause();
    } else {
      unlock();
      tryPlay();
    }
  }

  function tryPlay() {
    if (!wantPlay || muted || document.hidden) return;
    var p = audio.play();
    if (p && typeof p.catch === 'function') p.catch(function () {});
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
      audio.pause();
    } else {
      tryPlay();
    }
  });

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
    ensureBtn();
    applyMute();
    tryPlay();

    // Stay in sync when games call setGameNavLang(lang).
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
      var was = !audio.paused;
      audio.src = next;
      if (was || (wantPlay && !muted)) tryPlay();
    },
    play: function () {
      wantPlay = true;
      setMuted(false);
    },
    pause: function () {
      wantPlay = false;
      audio.pause();
    },
    setVolume: function (v) {
      audio.volume = Math.max(0, Math.min(1, Number(v) || 0));
    },
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
