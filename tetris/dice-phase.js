/* Power Dice prelude for Outage Tetris — mandatory; re-roll until you accept the level. */
(function () {
  'use strict';

  const TETRIS_LEVEL_MAX = 15;
  function tetrisLevelFromDiff(diff) {
    return Math.min(TETRIS_LEVEL_MAX, Math.max(1, 1 + (diff | 0)));
  }

  const T = {
    ua: {
      guess: 'Скільки годин світла сьогодні буде?',
      hold: '🎲 Затисни й відпусти',
      shaking: 'Трусимо… відпусти!',
      hint: 'Затисни кнопку або кості → кидок. Різниця з прогнозом = рівень тетрісу. Не подобається — кинь ще раз.',
      again: 'Кинути ще раз',
      rolling: 'Кидаємо…',
      info: (w, b) => `⚪ ${w} год світла · ⚫ ${b} год без світла`,
      light: 'є світло',
      dark: 'немає світла',
      winTitle: 'Вгадали!',
      loseTitle: 'Не вгадали',
      winIcon: '✓',
      loseIcon: '✕',
      lightLbl: 'Світло',
      guessLbl: 'Ваш прогноз',
      hours: (n) => `${n} год`,
      diff: (d, lvl) => (d === 0
        ? 'Точно в ціль · тетріс з 1 рівня'
        : `Різниця: ${d} год → тетріс з рівня ${lvl}`),
      play: (lvl) => `Грати тетріс · рівень ${lvl}`,
    },
    en: {
      guess: 'How many hours of power today?',
      hold: '🎲 Hold & release',
      shaking: 'Shaking… let go!',
      hint: 'Hold the button or dice to throw. Guess miss = Tetris start level. Don’t like it — roll again.',
      again: 'Roll again',
      rolling: 'Rolling…',
      info: (w, b) => `⚪ ${w} h power · ⚫ ${b} h outage`,
      light: 'power on',
      dark: 'no power',
      winTitle: 'You got it!',
      loseTitle: 'Not quite',
      winIcon: '✓',
      loseIcon: '✕',
      lightLbl: 'Power',
      guessLbl: 'Your guess',
      hours: (n) => `${n} h`,
      diff: (d, lvl) => (d === 0
        ? 'Exact match · Tetris from level 1'
        : `Difference: ${d} h → Tetris from level ${lvl}`),
      play: (lvl) => `Play Tetris · level ${lvl}`,
    },
  };

  const $ = (id) => document.getElementById(id);
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const grid = $('dGrid');
  const cells = [];
  for (let h = 0; h < 24; h++) {
    const c = document.createElement('div');
    c.className = 'd-cell empty';
    c.innerHTML = '<span class="ic"></span>' + String(h).padStart(2, '0') + ':00';
    grid.appendChild(c);
    cells.push(c);
  }
  for (const d of [$('dw'), $('db')]) {
    for (let i = 0; i < 9; i++) d.appendChild(document.createElement('i'));
  }
  function face(el, n) {
    [...el.children].forEach((p, i) => p.classList.toggle('on', PIPS[n].includes(i)));
  }
  face($('dw'), 1);
  face($('db'), 1);

  let lang = localStorage.getItem('tetris-lang') || localStorage.getItem('dice-lang') || 'ua';
  let state = 'idle';
  let lightHours = 0;
  let lastInfo = null;
  let hour = 0;
  let rolls = [];
  let shakeTimer = null;
  let statsLogged = false;
  let lastGuess = 0;
  let lastDiff = 0;
  let lastLevel = 1;
  /** @type {null | ((r: {diff:number,level:number,lightHours:number,guess:number}) => void)} */
  let onPlay = null;
  /** @type {null | ((l: string) => void)} */
  let onLang = null;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const rnd = () => 1 + ((Math.random() * 6) | 0);
  const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const diceEls = () => [$('dw'), $('db')];

  function paint(h, light) {
    const c = cells[h];
    c.className = 'd-cell ' + (light ? 'light' : 'dark');
    c.querySelector('.ic').textContent = light ? '⚡' : '🚫';
  }

  function resetBoard() {
    cells.forEach((c) => {
      c.className = 'd-cell empty';
      c.querySelector('.ic').textContent = '';
    });
    $('dResult').className = '';
    $('dicePhase').classList.remove('done');
    lastInfo = null;
    $('rollInfo').textContent = '';
    hour = 0;
    lightHours = 0;
    lastDiff = 0;
    lastLevel = 1;
    statsLogged = false;
    $('playBtn').classList.remove('show');
    if (typeof setZsuDonateVisible === 'function') setZsuDonateVisible(false);
    if (typeof setGameNavToMenuVisible === 'function') setGameNavToMenuVisible(false);
  }

  async function rollDie(el, v) {
    el.classList.remove('roll');
    void el.offsetWidth;
    el.classList.add('roll');
    for (let i = 0; i < 5; i++) {
      face(el, rnd());
      await sleep(90);
    }
    face(el, v);
  }

  const sfxDice = window.KyivSfx && KyivSfx.load
    ? KyivSfx.load('../dice/audio/dice.mp3', { volume: 0.6 })
    : null;

  function startHold(ev) {
    if (ev) ev.preventDefault();
    if (state === 'done') return;
    if (state !== 'idle' && state !== 'ready') return;
    if (state === 'idle') {
      $('guess').disabled = true;
      hour = 0;
      rolls = [];
      lightHours = 0;
    }
    state = 'holding';
    applyLang();
    diceEls().forEach((d) => {
      d.classList.remove('roll');
      d.classList.add('shake');
    });
    shakeTimer = setInterval(() => diceEls().forEach((d) => face(d, rnd())), 140);
  }

  async function release() {
    if (state !== 'holding') return;
    clearInterval(shakeTimer);
    shakeTimer = null;
    state = 'throwing';
    applyLang();
    if (window.KyivSfx) KyivSfx.play(sfxDice);
    diceEls().forEach((d) => d.classList.remove('shake'));
    const w = rnd();
    const b = rnd();
    rolls.push([w, b]);
    await Promise.all([rollDie($('dw'), w), rollDie($('db'), b)]);
    lastInfo = [w, b];
    $('rollInfo').textContent = T[lang].info(w, b);
    for (let i = 0; i < w && hour < 24; i++, hour++) {
      paint(hour, true);
      lightHours++;
      await sleep(110);
    }
    for (let i = 0; i < b && hour < 24; i++, hour++) {
      paint(hour, false);
      await sleep(110);
    }
    if (hour >= 24) {
      state = 'done';
      $('guess').disabled = false;
      showResult(+$('guess').value, true);
      $('dicePhase').classList.add('done');
    } else {
      state = 'ready';
    }
    applyLang();
  }

  function showResult(g, animate) {
    lastGuess = g;
    const L = T[lang];
    const win = lightHours === g;
    const diff = Math.abs(lightHours - g);
    lastDiff = diff;
    lastLevel = tetrisLevelFromDiff(diff);
    if (!statsLogged && window.KyivStats) {
      statsLogged = true;
      const deltas = { runs: 1 };
      if (win) deltas.hits = 1;
      KyivStats.add('dice', deltas);
    }
    if (typeof setZsuDonateVisible === 'function') setZsuDonateVisible(true);
    if (typeof setGameNavToMenuVisible === 'function') setGameNavToMenuVisible(true);
    const r = $('dResult');
    const enter = animate && !reduceMotion() ? ' enter' : (r.classList.contains('enter') ? ' enter' : '');
    r.className = 'show ' + (win ? 'win' : 'lose') + enter;
    $('dResultIcon').textContent = win ? L.winIcon : L.loseIcon;
    $('dResultTitle').textContent = win ? L.winTitle : L.loseTitle;
    $('dResultLightLbl').textContent = L.lightLbl;
    $('dResultGuessLbl').textContent = L.guessLbl;
    $('dResultLightVal').textContent = L.hours(lightHours);
    $('dResultGuessVal').textContent = L.hours(g);
    $('dResultDiff').textContent = L.diff(diff, lastLevel);
    $('playBtn').classList.add('show');
    $('playBtn').textContent = L.play(lastLevel);
  }

  function applyLang() {
    const L = T[lang];
    $('guessLbl').textContent = L.guess;
    $('lgL').textContent = L.light;
    $('lgD').textContent = L.dark;
    $('rollBtn').textContent = state === 'done'
      ? L.again
      : state === 'holding'
        ? L.shaking
        : state === 'throwing'
          ? L.rolling
          : L.hold;
    $('rollBtn').disabled = state === 'throwing';
    if (state === 'done') {
      $('playBtn').classList.add('show');
      $('playBtn').textContent = L.play(lastLevel);
    } else {
      $('playBtn').classList.remove('show');
    }
    if (!lastInfo || state === 'idle') {
      $('rollInfo').textContent = state === 'done' ? '' : L.hint;
    }
    if (lastInfo) $('rollInfo').textContent = L.info(lastInfo[0], lastInfo[1]);
    if (state === 'done') showResult(lastGuess, false);
  }

  function setLang(l) {
    lang = l === 'en' ? 'en' : 'ua';
    applyLang();
  }

  function beginAgain() {
    resetBoard();
    state = 'idle';
    $('guess').disabled = false;
    applyLang();
  }

  $('guess').addEventListener('input', () => {
    $('guessVal').textContent = $('guess').value;
  });

  for (const el of [$('rollBtn'), $('dice')]) {
    el.addEventListener('pointerdown', (ev) => {
      if (state === 'done') return;
      try { el.setPointerCapture(ev.pointerId); } catch (_) {}
      startHold(ev);
    });
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', release);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  $('rollBtn').addEventListener('click', () => {
    if (state === 'done') beginAgain();
  });

  $('playBtn').addEventListener('click', () => {
    if (state !== 'done' || !onPlay) return;
    onPlay({
      diff: lastDiff,
      level: lastLevel,
      lightHours,
      guess: lastGuess,
    });
  });

  window.addEventListener('pointerup', release);

  window.__dicePhase = {
    TETRIS_LEVEL_MAX,
    tetrisLevelFromDiff,
    setLang,
    getLang: () => lang,
    beginAgain,
    applyLang,
    onPlay(fn) { onPlay = fn; },
    onLang(fn) { onLang = fn; },
    forceResult(hours, guess) {
      beginAgain();
      lightHours = 0;
      for (let h = 0; h < 24; h++) {
        const light = h < hours;
        paint(h, light);
        if (light) lightHours++;
      }
      $('guess').value = String(guess);
      $('guessVal').textContent = String(guess);
      state = 'done';
      $('dicePhase').classList.add('done');
      showResult(guess, true);
      applyLang();
    },
    getState: () => ({
      state,
      lightHours,
      result: state === 'done'
        ? { win: lightHours === lastGuess, lightHours, guess: lastGuess, diff: lastDiff, level: lastLevel }
        : null,
    }),
  };

  applyLang();
})();
