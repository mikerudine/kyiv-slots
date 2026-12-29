/* One Day in Kyiv — dishwasher packing (maze sections + free table) */
import {
  SIZE, TABLE_CAP, HOLD_CAP, levelConfig,
  createGame, selectTable, selectHold, selectPlaced, clearSelection, rotateSelected,
  placeAt, pickUp, moveTableToHold, tick, finishRound, outcomeOf, cellsFor, canPlace,
} from './logic.mjs';
import {
  drawDish, dishBounds, drawRackChrome, drawRackWalls, drawKitchenBackdrop, dishGlyphSvg,
} from './draw.mjs';

const canvas = document.getElementById('rack');
const wrapEl = document.getElementById('wrap');
const ctx = canvas.getContext('2d');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const T = {
  ua: {
    title: 'Посудомийка',
    table: 'Черга',
    hold: 'Викладка',
    hintPick: 'Обери річ → машинка · черга/машинка → викладка',
    hintMove: 'Перестав / ⟳ · тап ще раз — на викладку',
    hintHoldFull: 'Викладка повна — звільни слот',
    hintBlocked: 'Сюди не влазить — стіна або зайнято',
    hintReady: 'Ціль набрана — тисни «Запуск»',
    score: (n, t) => `${n} / ${t} шт`,
    levelLine: (n) => `Рівень ${n}`,
    runBtn: '▶ Запуск',
    runBtnReady: '▶ Запуск машинки',
    startTitle: 'Посудомийка',
    startBody: (cfg) => `Рівень ${cfg.level}: ${fmtMin(cfg.duration)}, ціль ${cfg.target} шт. Коли наб’єш ціль (або застрягнеш) — тисни «Запуск». Чергу можна паркувати на викладку.`,
    startBtn: 'Старт',
    nextBtn: 'Далі →',
    again: 'Ще раз',
    pause: 'Пауза',
    pauseBody: 'Торкнись, щоб продовжити',
    winTitle: 'Машинка набита',
    loseTitle: 'Лишилось у раковині',
    result: (o) => `Рівень ${o.level}\nПосуд: ${o.items} / ${o.target}\nОчки: ${o.score}\nЗаповнення: ${Math.round(o.density * 100)}%`,
    names: {
      cup: 'Чашка', mug: 'Кружка', glass: 'Склянка', plate: 'Тарілка',
      bowl: 'Миска', tray: 'Піднос', pan: 'Сковорода', pot: 'Каструля',
    },
  },
  en: {
    title: 'Dishwasher',
    table: 'Queue',
    hold: 'Staging',
    hintPick: 'Pick → rack · queue/rack → staging',
    hintMove: 'Move / ⟳ · tap again → staging',
    hintHoldFull: 'Staging full — free a slot',
    hintBlocked: 'Won’t fit — wall or occupied',
    hintReady: 'Target hit — press Run',
    score: (n, t) => `${n} / ${t}`,
    levelLine: (n) => `Level ${n}`,
    runBtn: '▶ Run',
    runBtnReady: '▶ Start wash',
    startTitle: 'Dishwasher',
    startBody: (cfg) => `Level ${cfg.level}: ${fmtMin(cfg.duration)}, target ${cfg.target}. When you’ve packed enough (or you’re stuck) — hit Run. Queue pieces can park on staging.`,
    startBtn: 'Start',
    nextBtn: 'Next →',
    again: 'Retry',
    pause: 'Paused',
    pauseBody: 'Tap to continue',
    winTitle: 'Rack is packed',
    loseTitle: 'Still in the sink',
    result: (o) => `Level ${o.level}\nDishes: ${o.items} / ${o.target}\nScore: ${o.score}\nFill: ${Math.round(o.density * 100)}%`,
    names: {
      cup: 'Cup', mug: 'Mug', glass: 'Glass', plate: 'Plate',
      bowl: 'Bowl', tray: 'Tray', pan: 'Pan', pot: 'Pot',
    },
  },
};

function fmtMin(sec) {
  const m = (sec / 60) | 0;
  const s = sec % 60;
  return m + ':' + String(s).padStart(2, '0');
}

const LEVEL_KEY = 'dishwasher-level';
let lang = localStorage.getItem('dishwasher-lang') || 'ua';
let level = Math.max(1, parseInt(localStorage.getItem(LEVEL_KEY) || '1', 10) || 1);
let game = createGame(level);
let paused = false;
let flashBlocked = 0;
let hoverCell = null;
let overlayMode = 'start'; // start | over

const $ = (id) => document.getElementById(id);
const tableSlots = $('tableSlots');
const holdSlots = $('holdSlots');

let W = 360;
let H = 640;
let CELL = 36;
let BOARD_X = 20;
let BOARD_Y = 100;
let BOARD_W = 288;
let BOARD_H = 288;

function topUiPx() {
  const chrome = $('hudChrome');
  const canvasRect = canvas.getBoundingClientRect();
  if (!chrome || !canvasRect.height) return 96;
  const r = chrome.getBoundingClientRect();
  const scaleY = H / canvasRect.height;
  return Math.max(88, Math.ceil((r.bottom - canvasRect.top) * scaleY) + 8);
}

function bottomUiPx() {
  const bar = $('tableBar');
  const canvasRect = canvas.getBoundingClientRect();
  if (!bar || !canvasRect.height) return 140;
  const r = bar.getBoundingClientRect();
  const scaleY = H / canvasRect.height;
  return Math.max(150, Math.ceil((canvasRect.bottom - r.top) * scaleY) + 8);
}

function relayout() {
  const rect = wrapEl.getBoundingClientRect();
  W = Math.max(280, Math.round(rect.width) || 360);
  H = Math.max(420, Math.round(rect.height) || 640);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const top = topUiPx();
  const bottom = bottomUiPx();
  const avail = H - top - bottom;
  CELL = Math.max(22, Math.floor(Math.min((W - 24) / SIZE, avail / SIZE)));
  BOARD_W = CELL * SIZE;
  BOARD_H = CELL * SIZE;
  BOARD_X = Math.floor((W - BOARD_W) / 2);
  BOARD_Y = top + Math.max(0, Math.floor((avail - BOARD_H) / 2));
}

function fmtTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = (s / 60) | 0;
  const r = s % 60;
  return m + ':' + String(r).padStart(2, '0');
}

function paintHud() {
  const L = T[lang];
  document.title = `${L.title} · One Day in Kyiv`;
  $('tableLabel').textContent = L.table;
  $('holdLabel').textContent = L.hold;
  const target = game.target || levelConfig(level).target;
  $('scoreLine').textContent = `${L.levelLine(game.level || level)} · ${L.score(game.placed.length, target)}`;
  $('lang').textContent = lang.toUpperCase();
  if (typeof setGameNavLang === 'function') setGameNavLang(lang);

  const tb = $('timerBlock');
  const big = $('timerBig');
  const fill = $('timerFill');
  const dur = game.duration || levelConfig(level).duration;
  if (game.started && !game.over) {
    tb.classList.add('show');
    $('pauseBtn').classList.remove('hidden');
    const ratio = game.timeLeft / dur;
    big.textContent = fmtTime(game.timeLeft);
    fill.style.transform = `scaleX(${ratio})`;
    const warn = game.timeLeft <= Math.min(60, dur * 0.35);
    const danger = game.timeLeft <= Math.min(20, dur * 0.15);
    big.classList.toggle('warn', warn && !danger);
    big.classList.toggle('danger', danger);
    fill.classList.toggle('warn', warn && !danger);
    fill.classList.toggle('danger', danger);
  } else {
    tb.classList.remove('show');
    $('pauseBtn').classList.add('hidden');
  }

  const ready = game.placed.length >= target;
  const runBtn = $('runBtn');
  if (game.started && !game.over) {
    runBtn.classList.add('show');
    runBtn.classList.remove('hidden');
    runBtn.classList.toggle('ready', ready);
    runBtn.textContent = ready ? L.runBtnReady : L.runBtn;
  } else {
    runBtn.classList.remove('show', 'ready');
    runBtn.classList.add('hidden');
  }

  let hint = L.hintPick;
  if (ready) hint = L.hintReady;
  if (game.selectedPlacedId) hint = L.hintMove;
  if (flashBlocked === 'hold') hint = L.hintHoldFull;
  else if (flashBlocked > 0) hint = L.hintBlocked;
  $('hintLine').textContent = game.started && !game.over ? hint : '';
}

function dishGlyph(typeId, rot, size) {
  return dishGlyphSvg(typeId, rot, size);
}

function paintHands() {
  const L = T[lang];
  const canDropHold = !!(
    (game.selectedPlacedId || game.selectedTableId) && game.hold.length < HOLD_CAP
  );

  const holdHtml = [];
  for (let i = 0; i < HOLD_CAP; i++) {
    const dish = game.hold[i];
    if (!dish) {
      holdHtml.push(
        `<button type="button" class="slot empty hold-tone${canDropHold ? ' drop' : ''}" data-hold-empty="1" aria-label="${L.hold}"></button>`,
      );
      continue;
    }
    const sel = dish.id === game.selectedHoldId ? ' sel' : '';
    holdHtml.push(
      `<button type="button" class="slot hold-tone${sel}" data-hold-id="${dish.id}">
        ${dishGlyph(dish.typeId, dish.rot, 44)}
        <span class="name">${L.names[dish.typeId] || dish.typeId}</span>
      </button>`,
    );
  }
  holdSlots.innerHTML = holdHtml.join('');

  const tableHtml = [];
  for (let i = 0; i < TABLE_CAP; i++) {
    const dish = game.table[i];
    if (!dish) {
      tableHtml.push(`<div class="slot empty" data-empty="1"></div>`);
      continue;
    }
    const sel = dish.id === game.selectedTableId ? ' sel' : '';
    tableHtml.push(
      `<button type="button" class="slot${sel}" data-id="${dish.id}">
        ${dishGlyph(dish.typeId, dish.rot, 44)}
        <span class="name">${L.names[dish.typeId] || dish.typeId}</span>
      </button>`,
    );
  }
  tableSlots.innerHTML = tableHtml.join('');

  holdSlots.querySelectorAll('[data-hold-id]').forEach((el) => {
    el.addEventListener('click', () => {
      if (!game.started || game.over || paused) return;
      selectHold(game, el.dataset.holdId);
      paint();
    });
  });
  holdSlots.querySelectorAll('[data-hold-empty]').forEach((el) => {
    el.addEventListener('click', () => {
      if (!game.started || game.over || paused) return;
      let res = { ok: false };
      if (game.selectedTableId) res = moveTableToHold(game, game.selectedTableId);
      else if (game.selectedPlacedId) res = pickUp(game, game.selectedPlacedId);
      else return;
      if (!res.ok) flashBlocked = res.reason === 'hold_full' ? 'hold' : 0.7;
      else flashBlocked = 0;
      paint();
    });
  });
  tableSlots.querySelectorAll('.slot[data-id]').forEach((el) => {
    el.addEventListener('click', () => {
      if (!game.started || game.over || paused) return;
      const id = el.dataset.id;
      // Second tap on selected queue piece → park on staging
      if (game.selectedTableId === id) {
        const res = moveTableToHold(game, id);
        if (!res.ok) flashBlocked = res.reason === 'hold_full' ? 'hold' : 0.7;
        else flashBlocked = 0;
        paint();
        return;
      }
      selectTable(game, id);
      paint();
    });
  });
}

function cellAt(px, py) {
  const c = Math.floor((px - BOARD_X) / CELL);
  const r = Math.floor((py - BOARD_Y) / CELL);
  if (r < 0 || c < 0 || r >= SIZE || c >= SIZE) return null;
  return { r, c };
}

function drawRack() {
  ctx.clearRect(0, 0, W, H);
  drawKitchenBackdrop(ctx, W, H);
  drawRackChrome(ctx, BOARD_X, BOARD_Y, BOARD_W, BOARD_H, CELL, SIZE, roundRect);

  const selTable = game.table.find((x) => x.id === game.selectedTableId);
  const selHold = game.hold.find((x) => x.id === game.selectedHoldId);
  const selPlaced = game.placed.find((x) => x.id === game.selectedPlacedId);
  const ghost = selTable || selHold || selPlaced;
  if (hoverCell && ghost) {
    const typeId = ghost.typeId;
    const rot = ghost.rot;
    const ignore = selPlaced ? selPlaced.id : null;
    const ok = canPlace(game, typeId, hoverCell.r, hoverCell.c, rot, ignore);
    ctx.globalAlpha = 0.4;
    for (const { r, c } of cellsFor(typeId, hoverCell.r, hoverCell.c, rot)) {
      if (r < 0 || c < 0 || r >= SIZE || c >= SIZE) continue;
      ctx.fillStyle = ok ? '#38bdf8' : '#fb7185';
      roundRect(BOARD_X + c * CELL + 2, BOARD_Y + r * CELL + 2, CELL - 4, CELL - 4, 4);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  for (const p of game.placed) {
    const b = dishBounds(p, BOARD_X, BOARD_Y, CELL, Math.max(2, CELL * 0.08));
    drawDish(ctx, p.typeId, b.x, b.y, b.w, b.h, p.rot, p.id === game.selectedPlacedId);
  }

  // Walls above dishes so section boundaries stay readable
  drawRackWalls(ctx, BOARD_X, BOARD_Y, CELL, SIZE, game.maze);
}

function roundRect(x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function paint() {
  paintHud();
  paintHands();
  drawRack();
}

function showStart() {
  overlayMode = 'start';
  const L = T[lang];
  const cfg = levelConfig(level);
  $('overlay').classList.remove('hidden');
  $('oTitle').textContent = L.startTitle;
  $('oBody').textContent = L.startBody(cfg);
  $('oStats').hidden = false;
  $('oStats').textContent = L.levelLine(cfg.level);
  $('oBtn').textContent = L.startBtn;
  $('oBtn').dataset.action = 'start';
  if (typeof setGameNavToMenuVisible === 'function') setGameNavToMenuVisible(false);
  const zsu = document.querySelector('[data-zsu-donate]');
  if (zsu) zsu.hidden = true;
}

let dishHoldAck = false;

function revealOver() {
  overlayMode = 'over';
  const L = T[lang];
  const o = outcomeOf(game);
  $('overlay').classList.remove('hidden');
  $('oTitle').textContent = o.win ? L.winTitle : L.loseTitle;
  $('oBody').textContent = '';
  $('oStats').hidden = false;
  $('oStats').textContent = L.result(o);
  $('oBtn').textContent = o.win ? L.nextBtn : L.again;
  $('oBtn').dataset.action = o.win ? 'next' : 'retry';
  if (typeof setGameNavToMenuVisible === 'function') setGameNavToMenuVisible(true);
  const zsu = document.querySelector('[data-zsu-donate]');
  if (zsu) zsu.hidden = false;
}

function showOver() {
  overlayMode = 'over';
  const o = outcomeOf(game);
  if (!game.statsLogged && window.KyivStats) {
    game.statsLogged = true;
    KyivStats.add('dishwasher', { dishes: Math.max(0, o.items | 0), runs: 1 });
  }
  // Idempotent: language toggle on the over screen must not skip a level.
  if (o.win && !game.levelAdvanced) {
    game.levelAdvanced = true;
    level = (game.level || level) + 1;
    try { localStorage.setItem(LEVEL_KEY, String(level)); } catch (e) {}
  }
  if (!dishHoldAck) {
    $('overlay').classList.add('hidden');
    const zsu = document.querySelector('[data-zsu-donate]');
    if (zsu) zsu.hidden = true;
    if (typeof setGameNavToMenuVisible === 'function') setGameNavToMenuVisible(false);
    if (window.KyivResultHold) {
      if (!KyivResultHold.active()) {
        KyivResultHold.show({
          lang,
          onNext: () => { dishHoldAck = true; revealOver(); },
        });
      }
      return;
    }
    dishHoldAck = true;
  }
  revealOver();
}

function startGame(nextLevel) {
  dishHoldAck = false;
  if (window.KyivResultHold) KyivResultHold.hide();
  if (typeof nextLevel === 'number') level = nextLevel;
  try { localStorage.setItem(LEVEL_KEY, String(level)); } catch (e) {}
  game = createGame(level);
  game.started = true;
  paused = false;
  flashBlocked = 0;
  overlayMode = '';
  $('overlay').classList.add('hidden');
  $('pauseOverlay').classList.remove('show');
  paint();
}

function onRackPointer(clientX, clientY) {
  if (!game.started || game.over || paused) return;
  const rect = canvas.getBoundingClientRect();
  const sx = W / rect.width;
  const sy = H / rect.height;
  const px = (clientX - rect.left) * sx;
  const py = (clientY - rect.top) * sy;
  const cell = cellAt(px, py);
  if (!cell) {
    clearSelection(game);
    paint();
    return;
  }

  const occId = game.occ[cell.r][cell.c];

  // Tap own placed piece: select or pull to staging if already selected
  if (occId && !game.selectedTableId && !game.selectedHoldId) {
    if (game.selectedPlacedId === occId) {
      const res = pickUp(game, occId);
      if (!res.ok && res.reason === 'hold_full') flashBlocked = 'hold';
      else if (!res.ok) flashBlocked = 0.7;
      else flashBlocked = 0;
      paint();
      return;
    }
    selectPlaced(game, occId);
    paint();
    return;
  }

  if (game.selectedTableId || game.selectedHoldId || game.selectedPlacedId) {
    const res = placeAt(game, cell.r, cell.c);
    if (!res.ok) flashBlocked = 0.7;
    else flashBlocked = 0;
    paint();
    return;
  }

  if (occId) {
    selectPlaced(game, occId);
    paint();
  }
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  onRackPointer(e.clientX, e.clientY);
});

canvas.addEventListener('pointermove', (e) => {
  if (!game.started || game.over || paused) return;
  const rect = canvas.getBoundingClientRect();
  const sx = W / rect.width;
  const sy = H / rect.height;
  const next = cellAt((e.clientX - rect.left) * sx, (e.clientY - rect.top) * sy);
  const same = hoverCell && next && hoverCell.r === next.r && hoverCell.c === next.c;
  const bothNull = !hoverCell && !next;
  if (same || bothNull) return;
  hoverCell = next;
  drawRack();
});

$('rotBtn').addEventListener('click', () => {
  if (!game.started || game.over || paused) return;
  rotateSelected(game);
  paint();
});

const sfxWash = window.KyivSfx && KyivSfx.load
  ? KyivSfx.load('audio/dishwash.mp3', { volume: 0.4 })
  : null;

$('runBtn').addEventListener('click', () => {
  if (!game.started || game.over || paused) return;
  if (window.KyivSfx) KyivSfx.play(sfxWash);
  const res = finishRound(game);
  if (res.ok) showOver();
  paint();
});

$('lang').addEventListener('click', () => {
  lang = lang === 'ua' ? 'en' : 'ua';
  localStorage.setItem('dishwasher-lang', lang);
  document.documentElement.lang = lang === 'ua' ? 'uk' : 'en';
  if (window.KyivResultHold) KyivResultHold.setLang(lang);
  if (!game.started) showStart();
  else if (game.over) {
    if (dishHoldAck) revealOver();
    else showOver();
  }
  else {
    $('pauseTitle').textContent = T[lang].pause;
    $('pauseBody').textContent = T[lang].pauseBody;
  }
  paint();
});

$('pauseBtn').addEventListener('click', () => {
  if (!game.started || game.over) return;
  paused = true;
  $('pauseTitle').textContent = T[lang].pause;
  $('pauseBody').textContent = T[lang].pauseBody;
  $('pauseOverlay').classList.add('show');
});

$('pauseOverlay').addEventListener('click', () => {
  paused = false;
  $('pauseOverlay').classList.remove('show');
});

$('oBtn').addEventListener('click', () => {
  const action = $('oBtn').dataset.action || 'start';
  if (action === 'next') startGame(level);
  else if (action === 'retry') startGame(game.level || level);
  else startGame(level);
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (game.started && !game.over && !paused) {
    const wasOver = game.over;
    tick(game, dt);
    if (!wasOver && game.over) showOver();
    if (typeof flashBlocked === 'number' && flashBlocked > 0) {
      flashBlocked = Math.max(0, flashBlocked - dt);
    } else if (flashBlocked === 'hold') {
      /* keep until next successful action */
    }
    paintHud();
    // Lightweight: only redraw rack timer-independent pieces occasionally
    if ((now / 250 | 0) !== ((now - dt * 1000) / 250 | 0)) drawRack();
  }
  requestAnimationFrame(frame);
}

function onResize() {
  relayout();
  paint();
}

window.addEventListener('resize', onResize);
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', onResize);
}

document.documentElement.lang = lang === 'ua' ? 'uk' : 'en';
relayout();
showStart();
paint();
requestAnimationFrame(frame);
