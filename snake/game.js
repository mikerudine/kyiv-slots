/* One Day in Kyiv — Light Snake ("Змійка світла")
   Classic snake on the 24×10 outage-queue schedule. */
import {
  ROWS, COLS, QUEUES, hourLabel, createGame, queueTurn, step, currentTickMs, cloneState,
  spawnPickup,
} from './logic.mjs';

const BEST_KEY = 'snake-best';
const LANG_KEY = 'snake-lang';

const COL = {
  bg: '#0f141c',
  header: '#161c26',
  grid: '#2a3344',
  gridSoft: '#1e2633',
  label: '#c9d2e0',
  labelDim: '#8b95a8',
  off: '#6b7380',
  boltWhite: '#f2f5fa',
  boltYellow: '#f5c518',
  foodFill: '#1a2230',
  snake: '#f5c518',
  snakeHead: '#ffe566',
  snakeBolt: '#121821',
  eye: '#121821',
};

const T = {
  ua: {
    title: 'Змійка світла',
    score: 'світло',
    best: 'рекорд',
    len: 'довжина',
    lives: 'життя',
    legend: 'Легенда',
    legendOff: 'без світла',
    legendFood: 'є світло',
    legendSnake: 'змійка',
    legendLife: 'D — плюс життя',
    legendFast: 'ON — швидше на 10 с',
    legendSlow: 'OFF — повільніше на 10 с',
    legendQueues: 'колонки = черги 1.1–5.2',
    legendHours: 'рядки = години 00–24',
    corner: 'Час/Гр.',
    hint: 'Свайп або стрілки / WASD. Збирай жовті години зі світлом. Сірі з блискавкою — темрява, по них можна повзати. Швидкість росте кожні 3 клітинки хвоста. На старті 3 життя. Удар об стіну чи себе забирає життя, але змійка лишається на місці з тим самим хвостом — поверни, щоб їхати далі. D дає життя, ON прискорює, OFF сповільнює. Остання втрата життя — кінець. P — пауза.',
    start: 'Змійка світла',
    startB: 'Класична змійка на графіку черг: рядки — години, колонки — черги. Поле заповнене блоками без світла. Збирай блоки, де світло увімкнене. На старті 3 життя.',
    go: 'Грати',
    pause: 'Пауза',
    pauseB: 'Натисни, щоб продовжити.',
    resume: 'Далі',
    over: 'Темрява',
    overB: (s, best, len) => `Зібрано годин зі світлом: ${s}. Довжина ${len}. Рекорд ${best}.`,
    win: 'Увесь графік зі світлом',
    winB: (s, best) => `Змійка зібрала всі години. Рахунок ${s}. Рекорд ${best}.`,
    again: 'Ще раз',
  },
  en: {
    title: 'Light snake',
    score: 'power',
    best: 'best',
    len: 'length',
    lives: 'lives',
    legend: 'Legend',
    legendOff: 'no power',
    legendFood: 'power on',
    legendSnake: 'snake',
    legendLife: 'D — extra life',
    legendFast: 'ON — faster for 10 s',
    legendSlow: 'OFF — slower for 10 s',
    legendQueues: 'columns = queues 1.1–5.2',
    legendHours: 'rows = hours 00–24',
    corner: 'Time/Q.',
    hint: 'Swipe or arrows / WASD. Collect yellow hours with power on. Grey bolted cells are dark — you can crawl over them. Speed rises every 3 tail cells. You start with 3 lives. Hitting a wall or yourself costs a life, but the snake stays put and keeps its tail — turn to continue. D gives a life, ON speeds up, OFF slows down. The last lost life ends the run. P pauses.',
    start: 'Light snake',
    startB: 'Classic snake on the queue timetable: rows are hours, columns are queues. The board is filled with power-off blocks. Collect the blocks where the lights are on. You start with 3 lives.',
    go: 'Play',
    pause: 'Paused',
    pauseB: 'Tap to resume.',
    resume: 'Resume',
    over: 'Blackout',
    overB: (s, best, len) => `Powered hours collected: ${s}. Length ${len}. Best ${best}.`,
    win: 'Whole schedule lit',
    winB: (s, best) => `The snake collected every hour. Score ${s}. Best ${best}.`,
    again: 'Play again',
  },
};

const $ = (id) => document.getElementById(id);
const boardCv = $('board');
const boardCtx = boardCv.getContext('2d');

let lang = localStorage.getItem(LANG_KEY) || localStorage.getItem('menu-lang') || 'ua';
let overlayMode = 'start';
let running = false;
let paused = false;
let over = false;
let won = false;
let statsLogged = false;
let game = createGame();
let best = Math.max(0, Number(localStorage.getItem(BEST_KEY)) || 0);
let dropAcc = 0;
let lastTs = 0;
let pickupWaitMs = 0;
let metrics = { cellW: 28, cellH: 24, ox: 44, oy: 22, hourW: 44, dayH: 22, boardW: 324, boardH: 598 };

const PICKUP_EVERY_MS = 7000;
const PICKUP_LIFE_MS = 12000;
const dtekD = new Image();
dtekD.src = 'dtek-d.svg';
dtekD.onload = () => draw();

function L() { return T[lang] || T.ua; }

function saveBest() {
  if (game.score > best) {
    best = game.score;
    try { localStorage.setItem(BEST_KEY, String(best)); } catch (e) {}
  }
}

function computeMetrics() {
  const card = $('boardCard');
  const cssW = Math.max(200, (card && card.clientWidth) || boardCv.parentElement.clientWidth || 360);
  const hourW = cssW < 300 ? 34 : (cssW < 340 ? 40 : (cssW < 420 ? 46 : 52));
  const dayH = cssW < 340 ? 18 : 22;
  const cssH = Math.max(160, (card && card.clientHeight) || 0);
  const maxCellW = Math.max(10, Math.floor((cssW - hourW) / COLS));
  const cellW = Math.max(10, Math.min(maxCellW, 36));
  const cellH = Math.max(10, Math.min(40, Math.floor((cssH - dayH) / ROWS)));
  const boardW = hourW + cellW * COLS;
  const boardH = dayH + cellH * ROWS;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  boardCv.width = Math.round(boardW * dpr);
  boardCv.height = Math.round(boardH * dpr);
  boardCv.style.width = boardW + 'px';
  boardCv.style.height = boardH + 'px';
  boardCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  metrics = { cellW, cellH, ox: hourW, oy: dayH, dayH, hourW, boardW, boardH };
}

function drawBolt(ctx, x, y, s, color, crossed) {
  const k = s / 24;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(13.2, 2.2);
  ctx.lineTo(6.4, 13.1);
  ctx.lineTo(10.7, 13.1);
  ctx.lineTo(9.1, 21.8);
  ctx.lineTo(17.3, 9.4);
  ctx.lineTo(12.8, 9.4);
  ctx.closePath();
  ctx.fill();
  if (crossed) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(5, 5.5);
    ctx.lineTo(19, 18.5);
    ctx.stroke();
  }
  ctx.restore();
}

function cellBox(c, r) {
  const { cellW, cellH, ox, oy } = metrics;
  return { x: ox + c * cellW, y: oy + r * cellH, cellW, cellH };
}

function paintOff(c, r) {
  const { x, y, cellW, cellH } = cellBox(c, r);
  const boltSize = Math.min(cellW, cellH);
  const inset = Math.max(2, boltSize * 0.16);
  boardCtx.fillStyle = COL.off;
  boardCtx.fillRect(x, y, cellW, cellH);
  drawBolt(boardCtx, x + (cellW - boltSize) / 2 + inset, y + (cellH - boltSize) / 2 + inset, boltSize - inset * 2, COL.boltWhite, true);
}

function paintFood(c, r) {
  const { x, y, cellW, cellH } = cellBox(c, r);
  const boltSize = Math.min(cellW, cellH);
  const inset = Math.max(2, boltSize * 0.16);
  boardCtx.fillStyle = COL.foodFill;
  boardCtx.fillRect(x, y, cellW, cellH);
  drawBolt(boardCtx, x + (cellW - boltSize) / 2 + inset, y + (cellH - boltSize) / 2 + inset, boltSize - inset * 2, COL.boltYellow, false);
}

function paintPickup(c, r, kind) {
  const { x, y, cellW, cellH } = cellBox(c, r);
  boardCtx.fillStyle = '#152033';
  boardCtx.fillRect(x, y, cellW, cellH);
  const pad = Math.max(2, Math.min(cellW, cellH) * 0.14);
  if (kind === 'life') {
    if (dtekD.complete && (dtekD.naturalWidth || dtekD.width)) {
      const box = Math.min(cellW, cellH) - pad * 2;
      boardCtx.drawImage(dtekD, x + (cellW - box) / 2, y + (cellH - box) / 2, box, box);
    } else {
      boardCtx.fillStyle = '#f5c518';
      boardCtx.font = '800 ' + Math.max(10, Math.floor(Math.min(cellW, cellH) * 0.62)) + 'px system-ui,sans-serif';
      boardCtx.textAlign = 'center';
      boardCtx.textBaseline = 'middle';
      boardCtx.fillText('D', x + cellW / 2, y + cellH / 2 + 0.5);
    }
    return;
  }
  const on = kind === 'fast';
  const w = cellW - pad * 2;
  const h = Math.max(8, (cellH - pad * 2) * 0.55);
  const sx = x + pad;
  const sy = y + (cellH - h) / 2;
  boardCtx.fillStyle = on ? '#f5c518' : '#6b7380';
  boardCtx.beginPath();
  const rad = h / 2;
  boardCtx.moveTo(sx + rad, sy);
  boardCtx.arcTo(sx + w, sy, sx + w, sy + h, rad);
  boardCtx.arcTo(sx + w, sy + h, sx, sy + h, rad);
  boardCtx.arcTo(sx, sy + h, sx, sy, rad);
  boardCtx.arcTo(sx, sy, sx + w, sy, rad);
  boardCtx.closePath();
  boardCtx.fill();
  const knob = Math.max(3, h * 0.36);
  const kx = on ? sx + w - rad : sx + rad;
  boardCtx.fillStyle = on ? '#121821' : '#f2f5fa';
  boardCtx.beginPath();
  boardCtx.arc(kx, sy + h / 2, knob, 0, Math.PI * 2);
  boardCtx.fill();
}

function paintSnake(c, r, head) {
  const { x, y, cellW, cellH } = cellBox(c, r);
  const boltSize = Math.min(cellW, cellH);
  const inset = Math.max(2, boltSize * 0.18);
  boardCtx.fillStyle = head ? COL.snakeHead : COL.snake;
  boardCtx.fillRect(x, y, cellW, cellH);
  if (head) {
    const eye = Math.max(1.6, Math.min(cellW, cellH) * 0.13);
    boardCtx.fillStyle = COL.eye;
    let e1x = x + cellW * 0.32, e1y = y + cellH * 0.30;
    let e2x = x + cellW * 0.68, e2y = y + cellH * 0.30;
    if (game.dir === 'down') { e1y = y + cellH * 0.70; e2y = e1y; }
    else if (game.dir === 'left') { e1x = x + cellW * 0.30; e2x = e1x; e1y = y + cellH * 0.32; e2y = y + cellH * 0.68; }
    else if (game.dir === 'right') { e1x = x + cellW * 0.70; e2x = e1x; e1y = y + cellH * 0.32; e2y = y + cellH * 0.68; }
    boardCtx.beginPath();
    boardCtx.arc(e1x, e1y, eye, 0, Math.PI * 2);
    boardCtx.arc(e2x, e2y, eye, 0, Math.PI * 2);
    boardCtx.fill();
  } else {
    drawBolt(boardCtx, x + (cellW - boltSize) / 2 + inset, y + (cellH - boltSize) / 2 + inset, boltSize - inset * 2, COL.snakeBolt, false);
  }
}

function draw() {
  const { cellW, cellH, ox, oy, dayH, hourW, boardW, boardH } = metrics;
  const ctx = boardCtx;
  ctx.clearRect(0, 0, boardW, boardH);
  ctx.fillStyle = COL.bg;
  ctx.fillRect(0, 0, boardW, boardH);

  ctx.fillStyle = COL.header;
  ctx.fillRect(0, 0, boardW, dayH);
  ctx.fillRect(0, 0, hourW, boardH);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const qFont = cellW >= 28 ? 11 : (cellW >= 24 ? 10 : 9);
  ctx.fillStyle = COL.label;
  ctx.font = '700 ' + qFont + 'px system-ui,sans-serif';
  for (let i = 0; i < COLS; i++) {
    ctx.fillText(QUEUES[i], ox + (i + 0.5) * cellW, dayH / 2);
  }

  ctx.fillStyle = COL.labelDim;
  ctx.font = '700 ' + Math.max(8, qFont - 1) + 'px system-ui,sans-serif';
  ctx.fillText(L().corner, hourW / 2, dayH / 2);

  const hFont = Math.max(9, Math.min(11, Math.floor(cellH * 0.42)));
  ctx.font = '600 ' + hFont + 'px system-ui,sans-serif';
  ctx.fillStyle = COL.label;
  for (let r = 0; r < ROWS; r++) {
    ctx.fillText(hourLabel(r), hourW / 2, oy + r * cellH + cellH / 2);
  }

  ctx.strokeStyle = COL.gridSoft;
  ctx.lineWidth = 1;
  for (let r = 0; r <= ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(ox, oy + r * cellH + 0.5);
    ctx.lineTo(ox + cellW * COLS, oy + r * cellH + 0.5);
    ctx.stroke();
  }
  for (let c = 0; c <= COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(ox + c * cellW + 0.5, oy);
    ctx.lineTo(ox + c * cellW + 0.5, oy + cellH * ROWS);
    ctx.stroke();
  }
  ctx.strokeStyle = COL.grid;
  for (let i = 0; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(ox + i * 2 * cellW + 0.5, 0);
    ctx.lineTo(ox + i * 2 * cellW + 0.5, oy + cellH * ROWS);
    ctx.stroke();
  }

  const snakeKeys = new Set(game.snake.map((p) => p.r + ',' + p.c));
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (snakeKeys.has(r + ',' + c)) continue;
      if (game.food && game.food.r === r && game.food.c === c) paintFood(c, r);
      else if (game.pickup && game.pickup.r === r && game.pickup.c === c) paintPickup(c, r, game.pickup.kind);
      else paintOff(c, r);
    }
  }
  const hideCrash = game.stalled && (Math.floor(performance.now() / 140) % 2 === 0);
  if (!hideCrash) {
    for (let i = game.snake.length - 1; i >= 0; i--) {
      const p = game.snake[i];
      paintSnake(p.c, p.r, i === 0);
    }
  }
}

function legendHtml(LL) {
  return (
    '<span><i class="sw off"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#f2f5fa" d="M13.2 2.2 6.4 13.1h4.3l-1.6 8.7 8.2-12.4h-4.5z"/><path stroke="#f2f5fa" stroke-width="2.4" stroke-linecap="round" d="M5 5.5 19 18.5"/></svg></i><em>' + LL.legendOff + '</em></span>' +
    '<span><i class="sw food"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#f5c518" d="M13.2 2.2 6.4 13.1h4.3l-1.6 8.7 8.2-12.4h-4.5z"/></svg></i><em>' + LL.legendFood + '</em></span>' +
    '<span><i class="sw snake"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#121821" d="M13.2 2.2 6.4 13.1h4.3l-1.6 8.7 8.2-12.4h-4.5z"/></svg></i><em>' + LL.legendSnake + '</em></span>' +
    '<span><i class="sw life"><img src="dtek-d.svg" alt=""></i><em>' + LL.legendLife + '</em></span>' +
    '<span><i class="sw fast"></i><em>' + LL.legendFast + '</em></span>' +
    '<span><i class="sw slow"></i><em>' + LL.legendSlow + '</em></span>' +
    '<span><em>' + LL.legendQueues + '</em></span>' +
    '<span><em>' + LL.legendHours + '</em></span>'
  );
}

let hudLang = '';
let hudPaused = null;

function updateHud(forceChrome) {
  const LL = L();
  $('score').textContent = String(game.score);
  $('best').textContent = String(best);
  $('len').textContent = String(game.snake.length);
  const lifeTxt = String(game.lives | 0);
  if (game.effect === 'fast') $('lives').textContent = lifeTxt + ' · ON ' + Math.ceil((game.effectLeftMs || 0) / 1000);
  else if (game.effect === 'slow') $('lives').textContent = lifeTxt + ' · OFF ' + Math.ceil((game.effectLeftMs || 0) / 1000);
  else $('lives').textContent = lifeTxt;
  if (hudPaused !== paused) {
    hudPaused = paused;
    $('pauseBtn').textContent = paused ? '▶' : '⏸';
  }
  if (!forceChrome && hudLang === lang) return;
  hudLang = lang;
  document.documentElement.lang = lang === 'ua' ? 'uk' : 'en';
  document.title = LL.title + ' · One Day in Kyiv';
  if (typeof setGameNavLang === 'function') setGameNavLang(lang);
  if (typeof setZsuDonateLang === 'function') setZsuDonateLang(lang);
  $('lang').textContent = lang.toUpperCase();
  $('scoreLbl').textContent = LL.score;
  $('bestLbl').textContent = LL.best;
  $('lenLbl').textContent = LL.len;
  $('livesLbl').textContent = LL.lives;
  $('legTitle').textContent = LL.legend;
  $('hint').textContent = LL.hint;
  $('pauseBtn').textContent = paused ? '▶' : '⏸';
  $('legend').innerHTML = legendHtml(LL);
  $('pauseBtn').title = LL.pause;
}

function showOverlay() {
  const LL = L();
  $('overlay').classList.remove('hidden');
  const startExtra = $('startExtra');
  if (overlayMode === 'start') {
    startExtra.classList.remove('hidden');
    $('oTitle').textContent = LL.start;
    $('oBody').textContent = LL.startB;
    $('oBtn').textContent = LL.go;
  } else if (overlayMode === 'pause') {
    startExtra.classList.add('hidden');
    $('oTitle').textContent = LL.pause;
    $('oBody').textContent = LL.pauseB;
    $('oBtn').textContent = LL.resume;
  } else if (overlayMode === 'win') {
    startExtra.classList.add('hidden');
    $('oTitle').textContent = LL.win;
    $('oBody').textContent = LL.winB(game.score, best);
    $('oBtn').textContent = LL.again;
  } else {
    startExtra.classList.add('hidden');
    $('oTitle').textContent = LL.over;
    $('oBody').textContent = LL.overB(game.score, best, game.snake.length);
    $('oBtn').textContent = LL.again;
  }
  const ended = overlayMode === 'over' || overlayMode === 'win';
  if (typeof setZsuDonateVisible === 'function') setZsuDonateVisible(ended);
  if (typeof setGameNavToMenuVisible === 'function') setGameNavToMenuVisible(ended || overlayMode === 'start');
}

function hideOverlay() {
  $('overlay').classList.add('hidden');
  if (typeof setZsuDonateVisible === 'function') setZsuDonateVisible(false);
  if (typeof setGameNavToMenuVisible === 'function') setGameNavToMenuVisible(false);
}

function logStats() {
  if (statsLogged) return;
  statsLogged = true;
  if (window.KyivStats) KyivStats.add('snake', { lights: Math.max(0, game.score | 0), runs: 1 });
}

function revealResult() {
  overlayMode = won ? 'win' : 'over';
  showOverlay();
  updateHud();
}

function endRun(didWin) {
  over = true;
  won = !!didWin;
  running = false;
  paused = false;
  saveBest();
  logStats();
  overlayMode = didWin ? 'win' : 'over';
  hideOverlay();
  updateHud();
  draw();
  if (window.KyivResultHold) {
    KyivResultHold.show({ lang, onNext: revealResult });
  } else {
    revealResult();
  }
}

function resetGame() {
  if (window.KyivResultHold) KyivResultHold.hide();
  statsLogged = false;
  game = createGame();
  over = false;
  won = false;
  paused = false;
  dropAcc = 0;
  pickupWaitMs = 0;
  running = true;
  lastTs = performance.now();
  hideOverlay();
  updateHud();
  draw();
}

function startFromOverlay() {
  if (overlayMode === 'pause') {
    paused = false;
    hideOverlay();
    lastTs = performance.now();
    updateHud();
    return;
  }
  resetGame();
}

function togglePause() {
  if (!running || over) return;
  if (paused) {
    paused = false;
    hideOverlay();
    lastTs = performance.now();
  } else {
    paused = true;
    overlayMode = 'pause';
    showOverlay();
  }
  updateHud();
}

function turn(dir) {
  if (!running || paused || over) return;
  queueTurn(game, dir);
}

function tick() {
  step(game);
  if (!game.alive) endRun(false);
  else if (game.won) endRun(true);
  else {
    saveBest();
    updateHud();
  }
}

function frame(ts) {
  requestAnimationFrame(frame);
  if (!running || paused || over) { draw(); return; }
  const dt = Math.min(50, ts - lastTs);
  lastTs = ts;
  if (game.effectLeftMs > 0) {
    game.effectLeftMs = Math.max(0, game.effectLeftMs - dt);
    if (game.effectLeftMs <= 0) game.effect = null;
  }
  if (game.pickup) {
    game.pickupAgeMs = (game.pickupAgeMs || 0) + dt;
    if (game.pickupAgeMs >= PICKUP_LIFE_MS) {
      game.pickup = null;
      game.pickupAgeMs = 0;
    }
  } else {
    pickupWaitMs += dt;
    if (pickupWaitMs >= PICKUP_EVERY_MS) {
      pickupWaitMs = 0;
      spawnPickup(game);
    }
  }
  dropAcc += dt;
  const stepMs = currentTickMs(game);
  while (dropAcc >= stepMs) {
    dropAcc -= stepMs;
    tick();
    if (!running || over) break;
  }
  updateHud();
  draw();
}

function onKey(e) {
  const inOverlay = !$('overlay').classList.contains('hidden');
  if (window.KyivResultHold && KyivResultHold.active()) {
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      document.getElementById('kyivResultHoldBtn')?.click();
    }
    return;
  }
  if (inOverlay) {
    if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); startFromOverlay(); }
    return;
  }
  switch (e.code) {
    case 'ArrowLeft': case 'KeyA': e.preventDefault(); turn('left'); break;
    case 'ArrowRight': case 'KeyD': e.preventDefault(); turn('right'); break;
    case 'ArrowDown': case 'KeyS': e.preventDefault(); turn('down'); break;
    case 'ArrowUp': case 'KeyW': e.preventDefault(); turn('up'); break;
    case 'KeyP': case 'Escape': e.preventDefault(); togglePause(); break;
    default: break;
  }
}

let swipe = null;
boardCv.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (!running || paused || over) return;
  boardCv.setPointerCapture(e.pointerId);
  swipe = { x: e.clientX, y: e.clientY };
});
boardCv.addEventListener('pointermove', (e) => {
  if (!swipe) return;
  e.preventDefault();
  const dx = e.clientX - swipe.x;
  const dy = e.clientY - swipe.y;
  if (Math.hypot(dx, dy) < 18) return;
  if (Math.abs(dx) > Math.abs(dy)) turn(dx > 0 ? 'right' : 'left');
  else turn(dy > 0 ? 'down' : 'up');
  swipe = { x: e.clientX, y: e.clientY };
});
boardCv.addEventListener('pointerup', () => { swipe = null; });
boardCv.addEventListener('pointercancel', () => { swipe = null; });
boardCv.addEventListener('dblclick', (e) => { e.preventDefault(); });
boardCv.addEventListener('contextmenu', (e) => { e.preventDefault(); });
boardCv.addEventListener('gesturestart', (e) => { e.preventDefault(); });
boardCv.addEventListener('touchstart', (e) => { e.preventDefault(); }, { passive: false });

$('pad').addEventListener('pointerdown', (e) => {
  const btn = e.target.closest('button[data-dir]');
  if (!btn) return;
  e.preventDefault();
  turn(btn.getAttribute('data-dir'));
});

function applyLang() {
  updateHud(true);
  if (window.KyivResultHold) KyivResultHold.setLang(lang);
  if (!$('overlay').classList.contains('hidden')) showOverlay();
  computeMetrics();
  draw();
}

function relayout() {
  computeMetrics();
  draw();
}

$('lang').onclick = () => {
  lang = lang === 'ua' ? 'en' : 'ua';
  localStorage.setItem(LANG_KEY, lang);
  applyLang();
};
$('pauseBtn').onclick = () => togglePause();
$('oBtn').onclick = () => startFromOverlay();

window.addEventListener('keydown', onKey);
window.addEventListener('resize', relayout);
if (typeof ResizeObserver !== 'undefined') {
  const ro = new ResizeObserver(() => relayout());
  ro.observe($('boardCard'));
  ro.observe($('wrap'));
}

window.__snake = {
  ROWS, COLS, QUEUES,
  state: () => ({
    running, paused, over, won, best,
    tickMs: currentTickMs(game),
    lives: game.lives,
    stalled: !!game.stalled,
    pickup: game.pickup,
    effect: game.effect,
    game: cloneState(game),
    metrics: { ...metrics },
    hourLabels: Array.from({ length: ROWS }, (_, r) => hourLabel(r)),
    queues: QUEUES.slice(),
  }),
  reset: () => resetGame(),
  start: () => startFromOverlay(),
  turn: (dir) => turn(dir),
  step: () => { if (running && !paused && !over) tick(); draw(); return cloneState(game); },
  pause: () => togglePause(),
  setLang: (l) => {
    lang = l === 'en' ? 'en' : 'ua';
    localStorage.setItem(LANG_KEY, lang);
    applyLang();
  },
  setGame: (next) => {
    game = cloneState(next);
    draw();
    updateHud();
  },
  spawnPickup: (kind) => {
    spawnPickup(game);
    if (kind && game.pickup) game.pickup.kind = kind;
    draw();
    updateHud();
    return game.pickup;
  },
};

overlayMode = 'start';
running = false;
updateHud(true);
showOverlay();
relayout();
requestAnimationFrame(frame);
