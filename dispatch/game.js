/* One Day in Kyiv — «Диспетчерська»: tangled grid, equal house lights. */
import {
  PLANTS, DISTS, HOUSES, WAVES, createGame, compute, isBalanced,
  setPlantDist, setHouseDist, startAlarm, advanceWave, cloneState, rngFor,
} from './logic.mjs';

const LANG_KEY = 'dispatch-lang';
const T = {
  ua: {
    title: 'Диспетчерська',
    wave: 'хвиля',
    power: 'мережа',
    spread: 'розкид',
    alert: 'Повітряна тривога',
    alarm: 'Тривога',
    next: 'Далі',
    start: 'Диспетчерська',
    startB: 'Зверху 6 будинків, посередині 3 розподільники, знизу 4 станції. Дроти переплутані. Тягни кінець кабелю на інший розподільник. Після тривоги знову зроби світло в домах майже порівну. Будинки тривога не чіпає.',
    go: 'Грати',
    win: 'Ніч пережита',
    winB: (n) => `Три хвилі позаду. Рівних розкладок: ${n}.`,
    again: 'Ще раз',
    hintCalm: 'Спочатку роздивись клубок. Тап по вузлу підсвічує його лінії. Потім тисни «Тривога».',
    hintRepair: 'Перекидай кабелі, поки розкид між домами не стане 1 або менше і жоден дім не буде темним.',
    hintReady: 'Світло знову майже порівну. Тисни «Далі».',
    hintWin: 'Усі хвилі закриті.',
  },
  en: {
    title: 'Dispatch desk',
    wave: 'wave',
    power: 'grid',
    spread: 'spread',
    alert: 'Air-raid alert',
    alarm: 'Alert',
    next: 'Next',
    start: 'Dispatch desk',
    startB: 'Six houses on top, three distributors in the middle, four plants below. The cables are tangled. Drag a cable end onto another distributor. After each alert, make the houses nearly equal again. Alerts never hit the houses.',
    go: 'Play',
    win: 'Night survived',
    winB: (n) => `Three waves done. Balanced layouts: ${n}.`,
    again: 'Play again',
    hintCalm: 'Read the tangle first. Tap a node to light its lines. Then press Alert.',
    hintRepair: 'Retarget cables until the house spread is 1 or less and no house is dark.',
    hintReady: 'The lights are nearly even again. Press Next.',
    hintWin: 'Every wave is closed.',
  },
};

const $ = (id) => document.getElementById(id);
const boardCv = $('board');
const boardCtx = boardCv.getContext('2d');

let lang = localStorage.getItem(LANG_KEY) || localStorage.getItem('menu-lang') || 'ua';
let overlayMode = 'start';
let running = false;
let statsLogged = false;
let game = createGame();
let metrics = null;
let drag = null;
let focus = null;
let balances = 0;

const airAlert = (window.KyivSfx && KyivSfx.load)
  ? KyivSfx.load('../coloring/audio/air-alert.mp3', { volume: 0.55 })
  : Object.assign(new Audio('../coloring/audio/air-alert.mp3'), { preload: 'auto', volume: 0.55 });

function L() { return T[lang] || T.ua; }

function fmtLight(n) {
  const v = Math.round(n * 10) / 10;
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
}

function layout() {
  const card = $('boardCard');
  const cssW = Math.max(240, card.clientWidth || 360);
  const cssH = Math.max(280, card.clientHeight || 520);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  boardCv.width = Math.round(cssW * dpr);
  boardCv.height = Math.round(cssH * dpr);
  boardCv.style.width = cssW + 'px';
  boardCv.style.height = cssH + 'px';
  boardCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const padX = 18;
  const houseY = 72;
  const distY = cssH * 0.50;
  const plantY = cssH - 58;
  const houses = [];
  const dists = [];
  const plants = [];
  for (let i = 0; i < HOUSES; i++) {
    houses.push({ x: padX + ((cssW - padX * 2) * (i + 0.5)) / HOUSES, y: houseY });
  }
  for (let i = 0; i < DISTS; i++) {
    dists.push({ x: padX + 28 + ((cssW - padX * 2 - 56) * (i + 0.5)) / DISTS, y: distY });
  }
  for (let i = 0; i < PLANTS; i++) {
    plants.push({ x: padX + ((cssW - padX * 2) * (i + 0.5)) / PLANTS, y: plantY });
  }
  metrics = { cssW, cssH, houses, dists, plants };
}

function cablePath(x1, y1, x2, y2, seed) {
  const rng = rngFor({ seed: (game.seed + seed * 997) >>> 0 });
  const span = Math.max(110, metrics.cssW * 0.72);
  const sway = (rng() - 0.5) * span;
  const sway2 = (rng() - 0.5) * span;
  const mid = (y1 + y2) / 2;
  const lift = 36 + rng() * 50;
  return { x1, y1, c1x: x1 + sway, c1y: mid - lift, c2x: x2 + sway2, c2y: mid + lift, x2, y2 };
}

function strokeCable(path, color, width) {
  boardCtx.beginPath();
  boardCtx.moveTo(path.x1, path.y1);
  boardCtx.bezierCurveTo(path.c1x, path.c1y, path.c2x, path.c2y, path.x2, path.y2);
  boardCtx.strokeStyle = color;
  boardCtx.lineWidth = width;
  boardCtx.lineCap = 'round';
  boardCtx.stroke();
}

function nodeHit(list, x, y, r) {
  let best = -1;
  let bestD = r;
  for (let i = 0; i < list.length; i++) {
    const d = Math.hypot(list[i].x - x, list[i].y - y);
    if (d <= bestD) { bestD = d; best = i; }
  }
  return best;
}

function eventPos(e) {
  const rect = boardCv.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

function drawBadge(x, y, text, fill, ink) {
  boardCtx.font = '800 12px system-ui,sans-serif';
  const w = Math.max(22, boardCtx.measureText(text).width + 10);
  const h = 16;
  boardCtx.fillStyle = fill;
  boardCtx.strokeStyle = '#0b1020';
  boardCtx.lineWidth = 1.5;
  boardCtx.beginPath();
  boardCtx.roundRect(x - w / 2, y - h / 2, w, h, 5);
  boardCtx.fill();
  boardCtx.stroke();
  boardCtx.fillStyle = ink;
  boardCtx.textAlign = 'center';
  boardCtx.textBaseline = 'middle';
  boardCtx.fillText(text, x, y + 0.5);
  boardCtx.textBaseline = 'alphabetic';
}

function drawHouse(p, light, hot) {
  const glow = Math.max(0, Math.min(1, light / 6));
  boardCtx.save();
  boardCtx.translate(p.x, p.y);
  boardCtx.fillStyle = hot ? '#475569' : '#334155';
  boardCtx.strokeStyle = '#0b1020';
  boardCtx.lineWidth = 2;
  boardCtx.beginPath();
  boardCtx.rect(-16, -18, 32, 34);
  boardCtx.fill();
  boardCtx.stroke();
  boardCtx.beginPath();
  boardCtx.moveTo(-18, -18);
  boardCtx.lineTo(0, -30);
  boardCtx.lineTo(18, -18);
  boardCtx.closePath();
  boardCtx.fillStyle = '#1e293b';
  boardCtx.fill();
  boardCtx.stroke();
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      boardCtx.fillStyle = light <= 0.05 ? '#1f2937' : `rgba(255, 214, 90, ${0.25 + glow * 0.7})`;
      boardCtx.fillRect(-11 + c * 12, -12 + r * 12, 9, 8);
    }
  }
  boardCtx.restore();
}

function drawDist(p, on, input, hot) {
  boardCtx.save();
  boardCtx.translate(p.x, p.y);
  boardCtx.fillStyle = on ? (hot ? '#64748b' : '#475569') : '#1f2937';
  boardCtx.strokeStyle = '#0b1020';
  boardCtx.lineWidth = 2;
  boardCtx.beginPath();
  boardCtx.roundRect(-24, -18, 48, 36, 6);
  boardCtx.fill();
  boardCtx.stroke();
  boardCtx.strokeStyle = on ? '#ffe566' : '#64748b';
  boardCtx.beginPath();
  boardCtx.arc(-8, 0, 7, 0, Math.PI * 2);
  boardCtx.arc(8, 0, 7, 0, Math.PI * 2);
  boardCtx.stroke();
  boardCtx.restore();
}

function drawPlant(p, out, hot) {
  boardCtx.save();
  boardCtx.translate(p.x, p.y);
  const fill = out <= 0 ? '#1f2937' : out < 6 ? '#7c5a12' : '#3f4d3a';
  boardCtx.fillStyle = hot ? '#ffe566' : fill;
  boardCtx.strokeStyle = '#0b1020';
  boardCtx.lineWidth = 2;
  boardCtx.fillRect(-20, -16, 40, 28);
  boardCtx.strokeRect(-20, -16, 40, 28);
  boardCtx.fillRect(-8, -30, 16, 14);
  boardCtx.strokeRect(-8, -30, 16, 14);
  boardCtx.fillStyle = hot ? '#121821' : '#f8fafc';
  boardCtx.font = '900 12px system-ui,sans-serif';
  boardCtx.textAlign = 'center';
  boardCtx.fillText(String(out), 0, 3);
  boardCtx.restore();
}

function related(kind, index) {
  const set = { plants: new Set(), dists: new Set(), houses: new Set() };
  if (!focus && !drag) return set;
  const src = drag || focus;
  if (src.kind === 'house') {
    set.houses.add(src.index);
    const d = game.houseTo[src.index];
    set.dists.add(d);
    game.plantTo.forEach((dd, p) => { if (dd === d) set.plants.add(p); });
  } else if (src.kind === 'plant') {
    set.plants.add(src.index);
    const d = game.plantTo[src.index];
    set.dists.add(d);
    game.houseTo.forEach((dd, h) => { if (dd === d) set.houses.add(h); });
  } else if (src.kind === 'dist') {
    set.dists.add(src.index);
    game.plantTo.forEach((dd, p) => { if (dd === src.index) set.plants.add(p); });
    game.houseTo.forEach((dd, h) => { if (dd === src.index) set.houses.add(h); });
  }
  return set;
}

function draw() {
  if (!metrics) layout();
  const c = compute(game);
  const hot = related();
  boardCtx.clearRect(0, 0, metrics.cssW, metrics.cssH);
  boardCtx.fillStyle = '#0d1420';
  boardCtx.fillRect(0, 0, metrics.cssW, metrics.cssH);

  for (let p = 0; p < PLANTS; p++) {
    const d = game.plantTo[p];
    const live = game.plantOut[p] > 0 && game.distOn[d];
    const lit = hot.plants.has(p) || hot.dists.has(d);
    const path = cablePath(metrics.plants[p].x, metrics.plants[p].y - 32, metrics.dists[d].x, metrics.dists[d].y + 18, 10 + p);
    strokeCable(path, lit ? '#ffe566' : live ? '#d6a15a' : '#4b5568', lit ? 4 : 2.3);
  }
  for (let h = 0; h < HOUSES; h++) {
    const d = game.houseTo[h];
    const live = game.distOn[d] && c.houseLight[h] > 0;
    const lit = hot.houses.has(h) || hot.dists.has(d);
    const path = cablePath(metrics.dists[d].x, metrics.dists[d].y - 18, metrics.houses[h].x, metrics.houses[h].y + 16, 40 + h);
    strokeCable(path, lit ? '#ffe566' : live ? '#d6a15a' : '#4b5568', lit ? 4 : 2.3);
  }
  if (drag) {
    const from = drag.kind === 'plant' ? metrics.plants[drag.index] : metrics.houses[drag.index];
    const y1 = drag.kind === 'plant' ? from.y - 32 : from.y + 16;
    strokeCable({
      x1: from.x, y1, c1x: from.x, c1y: (y1 + drag.y) / 2, c2x: drag.x, c2y: (y1 + drag.y) / 2, x2: drag.x, y2: drag.y,
    }, '#ffe566', 4.2);
  }

  metrics.houses.forEach((p, i) => drawHouse(p, c.houseLight[i], hot.houses.has(i)));
  metrics.dists.forEach((p, i) => drawDist(p, game.distOn[i], c.distIn[i], hot.dists.has(i) || (drag && drag.over === i)));
  metrics.plants.forEach((p, i) => drawPlant(p, game.plantOut[i], hot.plants.has(i)));

  metrics.houses.forEach((p, i) => {
    const light = c.houseLight[i];
    drawBadge(p.x, p.y - 42, fmtLight(light), light > 0.05 ? '#ffe566' : '#334155', light > 0.05 ? '#121821' : '#e2e8f0');
  });
  metrics.dists.forEach((p, i) => {
    const on = game.distOn[i];
    drawBadge(p.x, p.y, on ? fmtLight(c.distIn[i]) : '—', on ? '#121821' : '#0b1020', '#f8fafc');
  });
}

function updateHud() {
  const LL = L();
  document.documentElement.lang = lang === 'ua' ? 'uk' : 'en';
  document.title = LL.title + ' · One Day in Kyiv';
  $('lang').textContent = lang.toUpperCase();
  $('waveLbl').textContent = LL.wave;
  $('powLbl').textContent = LL.power;
  $('sprLbl').textContent = LL.spread;
  $('alertBar').textContent = LL.alert;
  $('alarmBtn').textContent = LL.alarm;
  $('nextBtn').textContent = LL.next;
  const c = compute(game);
  $('waveVal').textContent = `${game.wave}/${WAVES.length}`;
  $('powVal').textContent = fmtLight(c.plantTotal);
  $('sprVal').textContent = fmtLight(c.spread);
  $('alertBar').classList.toggle('show', game.phase === 'repair');
  const balanced = isBalanced(game);
  $('alarmBtn').disabled = !(running && game.phase === 'calm');
  $('nextBtn').disabled = !(running && game.phase === 'repair' && balanced);
  if (!running) $('hint').textContent = LL.hintCalm;
  else if (game.phase === 'calm') $('hint').textContent = LL.hintCalm;
  else if (game.phase === 'won') $('hint').textContent = LL.hintWin;
  else if (!running && overlayMode === 'win') $('hint').textContent = LL.hintWin;
  else if (balanced) $('hint').textContent = LL.hintReady;
  else $('hint').textContent = LL.hintRepair;
  if (typeof setGameNavLang === 'function') setGameNavLang(lang);
}

function showOverlay() {
  const LL = L();
  $('overlay').classList.remove('hidden');
  if (overlayMode === 'start') {
    $('oTitle').textContent = LL.start;
    $('oBody').textContent = LL.startB;
    $('oBtn').textContent = LL.go;
  } else {
    $('oTitle').textContent = LL.win;
    $('oBody').textContent = LL.winB(balances);
    $('oBtn').textContent = LL.again;
  }
  const ended = overlayMode === 'win';
  if (typeof setZsuDonateVisible === 'function') setZsuDonateVisible(ended);
  if (typeof setGameNavToMenuVisible === 'function') setGameNavToMenuVisible(true);
}

function hideOverlay() {
  $('overlay').classList.add('hidden');
  if (typeof setZsuDonateVisible === 'function') setZsuDonateVisible(false);
  if (typeof setGameNavToMenuVisible === 'function') setGameNavToMenuVisible(false);
}

function playAlert() {
  if (window.KyivSfx) KyivSfx.play(airAlert);
  else airAlert.play().catch(() => {});
}

function logStats() {
  if (statsLogged) return;
  statsLogged = true;
  if (window.KyivStats) KyivStats.add('dispatch', { nights: 1, balances });
}

function revealWin() {
  overlayMode = 'win';
  showOverlay();
  updateHud();
}

function finishWin() {
  running = false;
  logStats();
  hideOverlay();
  updateHud();
  draw();
  if (window.KyivResultHold) KyivResultHold.show({ lang, onNext: revealWin });
  else revealWin();
}

function resetGame() {
  if (window.KyivResultHold) KyivResultHold.hide();
  statsLogged = false;
  balances = 0;
  game = createGame();
  drag = null;
  focus = null;
  running = true;
  hideOverlay();
  updateHud();
  draw();
}

function beginAlarm() {
  if (!running || game.phase !== 'calm') return;
  startAlarm(game);
  playAlert();
  updateHud();
  draw();
}

function goNext() {
  if (!running || game.phase !== 'repair' || !isBalanced(game)) return;
  balances += 1;
  advanceWave(game);
  if (game.phase === 'won') {
    updateHud();
    draw();
    finishWin();
    return;
  }
  playAlert();
  updateHud();
  draw();
}

function onPointerDown(e) {
  if (!running || overlayMode !== 'play') return;
  e.preventDefault();
  boardCv.setPointerCapture(e.pointerId);
  const pos = eventPos(e);
  let hi = nodeHit(metrics.houses, pos.x, pos.y, 26);
  if (hi < 0) {
    hi = metrics.houses.findIndex((h) => Math.abs(pos.x - h.x) <= 16 && pos.y >= h.y - 52 && pos.y <= h.y - 32);
  }
  const pi = nodeHit(metrics.plants, pos.x, pos.y, 28);
  const di = nodeHit(metrics.dists, pos.x, pos.y, 30);
  if (hi >= 0) {
    drag = { kind: 'house', index: hi, x: pos.x, y: pos.y, over: -1 };
    focus = { kind: 'house', index: hi };
  } else if (pi >= 0) {
    drag = { kind: 'plant', index: pi, x: pos.x, y: pos.y, over: -1 };
    focus = { kind: 'plant', index: pi };
  } else if (di >= 0) {
    focus = { kind: 'dist', index: di };
    drag = null;
  } else {
    focus = null;
    drag = null;
  }
  draw();
}

function onPointerMove(e) {
  if (!drag) return;
  e.preventDefault();
  const pos = eventPos(e);
  drag.x = pos.x;
  drag.y = pos.y;
  drag.over = nodeHit(metrics.dists, pos.x, pos.y, 34);
  draw();
}

function onPointerUp(e) {
  if (!drag) return;
  const pos = eventPos(e);
  const di = nodeHit(metrics.dists, pos.x, pos.y, 36);
  if (di >= 0) {
    if (drag.kind === 'house') setHouseDist(game, drag.index, di);
    else setPlantDist(game, drag.index, di);
  }
  drag = null;
  updateHud();
  draw();
}

function applyLang() {
  updateHud();
  if (window.KyivResultHold) KyivResultHold.setLang(lang);
  if (!$('overlay').classList.contains('hidden')) showOverlay();
  draw();
}

$('lang').onclick = () => {
  lang = lang === 'ua' ? 'en' : 'ua';
  localStorage.setItem(LANG_KEY, lang);
  applyLang();
};
$('oBtn').onclick = () => {
  overlayMode = 'play';
  resetGame();
};
$('alarmBtn').onclick = beginAlarm;
$('nextBtn').onclick = goNext;

boardCv.addEventListener('pointerdown', onPointerDown);
boardCv.addEventListener('pointermove', onPointerMove);
boardCv.addEventListener('pointerup', onPointerUp);
boardCv.addEventListener('pointercancel', () => { drag = null; draw(); });
boardCv.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('resize', () => { layout(); draw(); });
if (typeof ResizeObserver !== 'undefined') {
  const ro = new ResizeObserver(() => { layout(); draw(); });
  ro.observe($('boardCard'));
}

window.__dispatch = {
  state: () => ({ running, overlayMode, balances, game: cloneState(game), lights: compute(game) }),
  start: () => { overlayMode = 'play'; resetGame(); },
  alarm: beginAlarm,
  next: goNext,
  setPlant: (p, d) => { setPlantDist(game, p, d); updateHud(); draw(); },
  setHouse: (h, d) => { setHouseDist(game, h, d); updateHud(); draw(); },
  solve: async () => {
    const { findSolution } = await import('./logic.mjs');
    const sol = findSolution(game);
    if (!sol) return null;
    game.plantTo = sol.plantTo;
    game.houseTo = sol.houseTo;
    updateHud();
    draw();
    return sol;
  },
  setLang: (l) => {
    lang = l === 'en' ? 'en' : 'ua';
    localStorage.setItem(LANG_KEY, lang);
    applyLang();
  },
};

overlayMode = 'start';
running = false;
updateHud();
showOverlay();
layout();
draw();
