/**
 * Shared background loop + audio chrome (music / SFX toggles).
 *
 * - Default track: shared/audio/loop-1.mp3.
 * - Per-page override: <script src=".../music.js" data-track="audio/loop-2.mp3">
 * - Starts after the first user gesture (browser / WKWebView autoplay rules).
 * - Prefers a static header slot: [data-kyiv-music] / [data-kyiv-sfx] / [data-kyiv-chrome],
 *   otherwise inserts a chrome cluster next to #lang, else floats top-right.
 * - Preferences: localStorage `kyiv-music-muted`, `kyiv-sfx-muted`.
 * - Fades out before in-app navigation / mute-off; fades in on start.
 * - Pauses when the tab/app is hidden; resumes if still on.
 */
(function () {
  var MUSIC_KEY = 'kyiv-music-muted';
  var SFX_KEY = 'kyiv-sfx-muted';
  /** Bed level — keep below balanced SFX (~0.35–0.55). Loops are loudnorm'd to ~-20 LUFS. */
  var DEFAULT_VOL = 0.42;
  var DEFAULT_TRACK = 'audio/loop-1.mp3';
  var FADE_OUT_MS = 380;
  var FADE_IN_MS = 420;
  var MUSIC_LABEL = {
    ua: { on: 'муз ON', off: 'муз OFF' },
    en: { on: 'mus ON', off: 'mus OFF' },
  };
  var SFX_LABEL = {
    ua: { on: 'еф ON', off: 'еф OFF' },
    en: { on: 'sfx ON', off: 'sfx OFF' },
  };

  var audio = new Audio();
  audio.loop = true;
  audio.preload = 'auto';
  audio.volume = DEFAULT_VOL;

  var unlocked = false;
  var wantPlay = true;
  var musicMuted = false;
  var sfxMuted = false;
  var lang = 'ua';
  var musicBtn = null;
  var sfxBtn = null;
  var chromeEl = null;
  var floating = false;
  var fadeTimer = null;
  var leaving = false;
  var targetVol = DEFAULT_VOL;

  try {
    musicMuted = localStorage.getItem(MUSIC_KEY) === '1';
    sfxMuted = localStorage.getItem(SFX_KEY) === '1';
  } catch (e) {}

  function detectLang() {
    var htmlLang = (document.documentElement.lang || '').toLowerCase();
    if (htmlLang.indexOf('en') === 0) return 'en';
    if (htmlLang.indexOf('uk') === 0 || htmlLang.indexOf('ua') === 0) return 'ua';
    try {
      var path = (location.pathname || '').replace(/\\/g, '/');
      var m = path.match(/\/(dogwalk|scooter|laundry|dishwasher|dice|commute|coloring|minesweeper|tetris|merge|metro|snake|dispatch|menu|stats)(?:\/|$)/);
      var pageKey = {
        menu: 'menu-lang', dogwalk: 'dogwalk-runner-lang', scooter: 'scooter-lang',
        laundry: 'laundry-lang', dishwasher: 'dishwasher-lang', dice: 'dice-lang',
        commute: 'commute-lang', coloring: 'coloring-lang', minesweeper: 'minesweeper-lang',
        tetris: 'tetris-lang', merge: 'merge-lang', metro: 'metro-lang', snake: 'snake-lang',
        dispatch: 'dispatch-lang', stats: 'stats-lang',
      };
      if (m && pageKey[m[1]]) {
        var pageLang = localStorage.getItem(pageKey[m[1]]);
        if (pageLang === 'en' || pageLang === 'ua') return pageLang;
      }
      var keys = [
        'commute-lang', 'dice-lang', 'coloring-lang', 'minesweeper-lang',
        'tetris-lang', 'merge-lang', 'metro-lang', 'snake-lang', 'dispatch-lang', 'laundry-lang', 'dishwasher-lang', 'scooter-lang',
        'dogwalk-runner-lang', 'menu-lang', 'stats-lang',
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
    if (musicMuted || audio.paused || audio.volume <= 0.01) {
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
    if (!wantPlay || musicMuted || document.hidden || leaving) return;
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

  function applyMusicBtn() {
    if (!musicBtn) return;
    var L = MUSIC_LABEL[lang] || MUSIC_LABEL.ua;
    var on = !musicMuted;
    musicBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    musicBtn.setAttribute('aria-label', on ? 'Music on' : 'Music off');
    musicBtn.classList.toggle('is-off', musicMuted);
    musicBtn.textContent = on ? L.on : L.off;
  }

  function applySfxBtn() {
    if (!sfxBtn) return;
    var L = SFX_LABEL[lang] || SFX_LABEL.ua;
    var on = !sfxMuted;
    sfxBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    sfxBtn.setAttribute('aria-label', on ? 'Sound effects on' : 'Sound effects off');
    sfxBtn.classList.toggle('is-off', sfxMuted);
    sfxBtn.textContent = on ? L.on : L.off;
  }

  function setMusicMuted(on) {
    var next = !!on;
    if (next === musicMuted) {
      applyMusicBtn();
      return;
    }
    musicMuted = next;
    try {
      localStorage.setItem(MUSIC_KEY, musicMuted ? '1' : '0');
    } catch (e) {}
    applyMusicBtn();
    if (musicMuted) {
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

  function setSfxMuted(on) {
    sfxMuted = !!on;
    try {
      localStorage.setItem(SFX_KEY, sfxMuted ? '1' : '0');
    } catch (e) {}
    applySfxBtn();
    try {
      document.documentElement.dispatchEvent(
        new CustomEvent('kyiv-sfx-mute', { detail: { muted: sfxMuted } })
      );
    } catch (e) {}
  }

  function tryPlay() {
    if (!wantPlay || musicMuted || document.hidden || leaving) return;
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
    if (!a || a === musicBtn || a === sfxBtn) return false;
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

  function ensureStyle() {
    if (document.getElementById('kyiv-music-style')) return;
    var style = document.createElement('style');
    style.id = 'kyiv-music-style';
    style.textContent =
      '.kyiv-chrome{display:inline-flex;align-items:center;gap:6px;flex:none;flex-wrap:wrap}' +
      '.kyiv-chrome.is-float{position:fixed;top:calc(8px + env(safe-area-inset-top,0px));' +
      'right:calc(8px + env(safe-area-inset-right,0px));z-index:110}' +
      '.kyiv-audio-btn{box-sizing:border-box;min-width:44px;min-height:44px;padding:10px 12px;margin:0;' +
      'border:2px solid #111;border-radius:10px;background:#facc15;color:#111;' +
      'font:800 12px/1.1 system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:.02em;' +
      'box-shadow:2px 2px 0 #111;cursor:pointer;-webkit-tap-highlight-color:transparent;' +
      'white-space:nowrap}' +
      '.kyiv-audio-btn.is-off{background:#cbd5e1;color:#334155}' +
      '.kyiv-audio-btn:hover,.kyiv-audio-btn:focus-visible{background:#fde047}' +
      '.kyiv-audio-btn.is-off:hover,.kyiv-audio-btn.is-off:focus-visible{background:#e2e8f0}' +
      '.kyiv-audio-btn:focus-visible{outline:2px solid #fde047;outline-offset:2px}' +
      '.kyiv-audio-btn:active{transform:translate(1px,1px);box-shadow:1px 1px 0 #111}' +
      '@media (prefers-reduced-motion:reduce){.kyiv-audio-btn:active{transform:none}}' +
      /* Compact when embedded in page headers / title strips */
      '.kyiv-chrome:not(.is-float) .kyiv-audio-btn{min-width:40px;min-height:36px;padding:7px 10px;font-size:11px}';
    document.head.appendChild(style);
  }

  function makeAudioBtn(kind) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'kyiv-audio-btn kyiv-' + kind + '-btn';
    btn.setAttribute('data-kyiv-' + kind, '');
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (kind === 'music') setMusicMuted(!musicMuted);
      else setSfxMuted(!sfxMuted);
    });
    return btn;
  }

  function mountBtn(host, btn) {
    if (!host) return;
    if (host.tagName === 'BUTTON') {
      // Host itself is the intended control — transfer listeners via replace.
      host.replaceWith(btn);
      return;
    }
    host.innerHTML = '';
    host.appendChild(btn);
  }

  function ensureChrome() {
    ensureStyle();

    var musicHost = document.querySelector('[data-kyiv-music]');
    var sfxHost = document.querySelector('[data-kyiv-sfx]');
    chromeEl = document.querySelector('[data-kyiv-chrome]');
    floating = false;

    if (!chromeEl && !musicHost && !sfxHost) {
      var langBtn = document.getElementById('lang');
      // Start/pause overlays sit above the HUD — keep mute reachable via floating chrome.
      var hasBlockingOverlay = !!(document.getElementById('overlay') || document.getElementById('pauseOverlay'));
      if (langBtn && langBtn.parentElement && !hasBlockingOverlay) {
        chromeEl = document.createElement('div');
        chromeEl.className = 'kyiv-chrome';
        chromeEl.setAttribute('data-kyiv-chrome', '');
        langBtn.insertAdjacentElement('afterend', chromeEl);
      }
    }

    if (chromeEl) {
      if (!musicHost) {
        musicHost = document.createElement('span');
        musicHost.setAttribute('data-kyiv-music', '');
        chromeEl.appendChild(musicHost);
      }
      if (!sfxHost) {
        sfxHost = document.createElement('span');
        sfxHost.setAttribute('data-kyiv-sfx', '');
        chromeEl.appendChild(sfxHost);
      }
    }

    if (!musicHost && !sfxHost) {
      chromeEl = document.createElement('div');
      chromeEl.className = 'kyiv-chrome is-float';
      chromeEl.setAttribute('data-kyiv-chrome', '');
      musicHost = document.createElement('span');
      musicHost.setAttribute('data-kyiv-music', '');
      sfxHost = document.createElement('span');
      sfxHost.setAttribute('data-kyiv-sfx', '');
      chromeEl.appendChild(musicHost);
      chromeEl.appendChild(sfxHost);
      document.body.appendChild(chromeEl);
      floating = true;
    } else if (chromeEl) {
      chromeEl.classList.add('kyiv-chrome');
      chromeEl.classList.toggle('is-float', floating);
    }

    if (!musicBtn || !musicBtn.isConnected) {
      musicBtn = makeAudioBtn('music');
      mountBtn(musicHost, musicBtn);
    }
    if (!sfxBtn || !sfxBtn.isConnected) {
      sfxBtn = makeAudioBtn('sfx');
      mountBtn(sfxHost, sfxBtn);
    }

    applyMusicBtn();
    applySfxBtn();
  }

  function setLang(next) {
    lang = next === 'en' ? 'en' : 'ua';
    applyMusicBtn();
    applySfxBtn();
    if (typeof window.setZsuDonateLang === 'function') window.setZsuDonateLang(lang);
  }

  function init() {
    lang = detectLang();
    audio.src = resolveTrack(initialTrack());
    audio.volume = 0;
    ensureChrome();
    tryPlay();

    var prevNav = window.setGameNavLang;
    window.setGameNavLang = function (L) {
      if (typeof prevNav === 'function') prevNav(L);
      setLang(L);
    };
  }

  window.KyivMusic = {
    mute: setMusicMuted,
    toggle: function () {
      setMusicMuted(!musicMuted);
    },
    isMuted: function () {
      return musicMuted;
    },
    isOn: function () {
      return !musicMuted;
    },
    setLang: setLang,
    setSrc: function (relOrUrl) {
      var next = /^(https?:|data:|blob:|\/)/.test(relOrUrl)
        ? relOrUrl
        : resolveTrack(relOrUrl);
      if (audio.src === next || audio.getAttribute('src') === next) return;
      var should = wantPlay && !musicMuted && !leaving;
      fadeOutThen(function () {
        audio.src = next;
        if (should) fadeInPlay();
      });
    },
    play: function () {
      wantPlay = true;
      setMusicMuted(false);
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
      if (!musicMuted && !audio.paused && !leaving) audio.volume = targetVol;
    },
  };

  window.KyivSfx = {
    mute: setSfxMuted,
    toggle: function () {
      setSfxMuted(!sfxMuted);
    },
    isMuted: function () {
      return sfxMuted;
    },
    isOn: function () {
      return !sfxMuted;
    },
    setLang: setLang,
    /** Gate for game SFX playback: returns false when muted. */
    allow: function () {
      return !sfxMuted;
    },
    /** Create a preloaded HTMLAudioElement for one-shot SFX. */
    load: function (src, opts) {
      var a = new Audio(src);
      a.preload = 'auto';
      if (opts && opts.volume != null) a.volume = opts.volume;
      if (opts && opts.loop) a.loop = true;
      return a;
    },
    /** Restart and play; no-ops when SFX muted. */
    play: function (audio) {
      if (!audio || sfxMuted) return;
      try {
        audio.currentTime = 0;
        var p = audio.play();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      } catch (e) {}
    },
    stop: function (audio) {
      if (!audio) return;
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch (e) {}
    },
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
