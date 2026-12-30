/* One Day in Kyiv — «Диспетчерська»: one random district per night. */
import {
  createGame, nextLevel, nextDistrictSeed, compute, isBalanced,
  setPlantDist, setHouseDist, startAlarm, cloneState, rngFor,
  powerLimit, canSolve, findSolution,
} from './logic.mjs';

const LANG_KEY = 'dispatch-lang';
const ALERT_MS = 2000;
const TITLE_MS = 1600;
const T = {
  ua: {
    title: 'Диспетчерська',
    level: 'район',
    power: 'мережа',
    spread: 'розкид %',
    alert: 'Повітряна тривога',
    alarmWord: 'ТРИВОГА',
    began: 'Почали',
    give: 'Здаюсь',
    next: 'Далі',
    start: 'Диспетчерська',
    startB: 'Перші два райони менші: 2–4 станції, 2–4 розподільники, 4–6 будинків. Далі район більший: 4–6 станцій, 4–6 розподільників, 8–12 будинків у два ряди ялинкою. Наступний район готується заздалегідь, поки ти розбираєш поточний. Після тривоги лишається щонайменше два розподільники. Станція дає 2, 4, 5 або 6. Приватному дому треба 2, пʼятиповерхівці 4, висотці 10. Розподільник ділить потужність порівну між своїми будинками, а відсоток — це скільки будинок отримав від своєї потреби. 1 приватному дому це 50%, висотці — 10%. Ці частки мають зійтися в межах 10%. На розподільнику видно навантаження і межу. Поки живий ще один розподільник, один ящик не може взяти всю потужність і не може заживити всі будинки. Тисни «Почали» — буде тривога, і розклад зміниться.',
    go: 'Грати',
    won: 'Ніч пережита',
    wonB: (n) => `Район знову зі світлом. Пережитих ночей: ${n}.`,
    nextDistrict: 'Наступний район',
    hintCalm: 'Роздивись клубок. Тап по вузлу підсвічує його лінії. Потім тисни «Почали».',
    hintAlert: 'Повітряна тривога.',
    hintRepair: 'Перекидай кабелі, поки частки норми не зійдуться в межах 10% і жоден дім не буде темним.',
    hintFull: 'Перевантаження: розподільник не бере більше потужності, поки живий інший.',
    hintHouses: 'Цей розподільник уже живить стільки будинків, скільки може. Поки живий інший, усі будинки на один ящик не повісити.',
    hintOver: 'Розподільник перевантажений. Розділи станції або будинки.',
    hintReady: 'Частки норми зійшлися. Тисни «Далі».',
    hintShown: 'Ось як мало бути.',
    hintWin: 'Ніч пережита.',
  },
  en: {
    title: 'Dispatch desk',
    level: 'district',
    power: 'grid',
    spread: 'spread %',
    alert: 'Air-raid alert',
    alarmWord: 'ALERT',
    began: 'Started',
    give: 'Give up',
    next: 'Next',
    start: 'Dispatch desk',
    startB: 'The first two districts are smaller: 2–4 plants, 2–4 distributors, 4–6 buildings. Later districts are larger: 4–6 plants, 4–6 distributors, 8–12 buildings in two staggered rows. The next district is prepared in advance while you solve the current one. An alert always leaves at least two distributors. A plant gives 2, 4, 5, or 6. A private house needs 2, a five-story block 4, a tower 10. A distributor splits its power equally among its houses, and the percent is what that house received against what it needs. 1 to a private house is 50%, and 1 to a tower is 10%. Those shares must meet within 10%. Each distributor shows its load and its limit. While another distributor is live, one box cannot take all the power and cannot feed every house. Press Started: the alert hits, and the layout changes.',
    go: 'Play',
    won: 'Night survived',
    wonB: (n) => `The district has light again. Nights survived: ${n}.`,
    nextDistrict: 'Next district',
    hintCalm: 'Read the tangle. Tap a node to light its lines. Then press Started.',
    hintAlert: 'Air-raid alert.',
    hintRepair: 'Retarget cables until the norm shares meet within 10% and no house is dark.',
    hintFull: 'Overload: that distributor cannot take more power while another is live.',
    hintHouses: 'That distributor already feeds every house it can. While another is live, all houses cannot hang on one box.',
    hintOver: 'A distributor is overloaded. Split the plants or the houses.',
    hintReady: 'The norm shares meet. Press Next.',
    hintShown: 'This is how it should have been.',
    hintWin: 'Night survived.',
  },
};

const HOUSE = {
  house: { w: 30, body: 26, roof: 14 },
  block: { w: 26, body: 50, roof: 0 },
  tower: { w: 22, body: 74, roof: 8 },
};

const $ = (id) => document.getElementById(id);
const boardCv = $('board');
const boardCtx = boardCv.getContext('2d');

let lang = localStorage.getItem(LANG_KEY) || localStorage.getItem('menu-lang') || 'ua';
let overlayMode = 'start';
let running = false;
let game = createGame();
let districtWorker = null;
let districtJob = 0;
const districtWaiters = new Map();
const readyDistricts = new Map();
let prefetchChain = Promise.resolve();
let advancing = false;
let gaveUp = false;
let metrics = null;
let drag = null;
let focus = null;
let nights = 0;
let alertTimer = 0;
let titleTimer = 0;
let fullHint = '';

const airAlert = (window.KyivSfx && KyivSfx.load)
  ? KyivSfx.load('../coloring/audio/air-alert.mp3', { volume: 0.55 })
  : Object.assign(new Audio('../coloring/audio/air-alert.mp3'), { preload: 'auto', volume: 0.55 });

function L() { return T[lang] || T.ua; }

function fmtLight(n) {
  const v = Math.round(n * 10) / 10;
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
}

function fmtShare(n) {
  return `${Math.round(n)}%`;
}

function plantN() { return game.plantOut.length; }
function distN() { return game.distOn.length; }
function houseN() { return game.houseTo.length; }

function houseSpec(kind) { return HOUSE[kind] || HOUSE.house; }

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

  const padX = 16;
  const plantY = cssH - 46;
  const backN = Math.ceil(houseN() / 2);
  const frontN = houseN() - backN;
  const backY = Math.max(124, Math.round(cssH * 0.26));
  const frontY = Math.min(plantY - 176, backY + 132);
  const distTop = frontY + 42;
  const distBot = Math.max(distTop + 62, plantY - 74);
  const houses = [];
  const dists = [];
  const plants = [];
  const placeRow = (start, count, y, slots, origin) => {
    const step = (cssW - padX * 2) / slots;
    for (let i = 0; i < count; i++) {
      const index = start + i;
      const kind = game.houseKind[index] || 'house';
      const spec = houseSpec(kind);
      const x = padX + step * (origin + i + 0.5);
      houses[index] = { x, y, kind, top: y - spec.body - spec.roof, w: spec.w };
    }
  };
  const rowSlots = Math.max(backN, frontN) + 0.5;
  placeRow(0, backN, backY, rowSlots, 0);
  placeRow(backN, frontN, frontY, rowSlots, 0.5);
  const distRows = distN() > 3 ? 2 : 1;
  const topDistN = distRows === 2 ? Math.ceil(distN() / 2) : distN();
  const botDistN = distN() - topDistN;
  for (let i = 0; i < distN(); i++) {
    const top = i < topDistN;
    const count = top ? topDistN : botDistN;
    const slot = top ? i : i - topDistN;
    const shift = top || botDistN === topDistN ? 0 : ((cssW - padX * 2) / Math.max(1, topDistN)) * 0.5;
    const x = padX + 28 + ((cssW - padX * 2 - 56) * (slot + 0.5)) / count + shift;
    dists.push({ x: Math.max(28, Math.min(cssW - 28, x)), y: top ? distTop : distBot });
  }
  for (let i = 0; i < plantN(); i++) {
    plants.push({ x: padX + ((cssW - padX * 2) * (i + 0.5)) / plantN(), y: plantY });
  }
  metrics = { cssW, cssH, houses, dists, plants };
}

function cablePath(x1, y1, x2, y2, seed) {
  const rng = rngFor({ seed: (game.seed + seed * 997) >>> 0 });
  const span = Math.max(110, metrics.cssW * 0.72);
  const sway = (rng() - 0.5) * span;
  const sway2 = (rng() - 0.5) * span;
  const mid = (y1 + y2) / 2;
  const lift = 28 + rng() * 42;
  const clampX = (v) => Math.max(10, Math.min(metrics.cssW - 10, v));
  return { x1, y1, c1x: clampX(x1 + sway), c1y: mid - lift, c2x: clampX(x2 + sway2), c2y: mid + lift, x2, y2 };
}

function strokeCable(path, color, width, dashed) {
  boardCtx.beginPath();
  boardCtx.moveTo(path.x1, path.y1);
  boardCtx.bezierCurveTo(path.c1x, path.c1y, path.c2x, path.c2y, path.x2, path.y2);
  boardCtx.strokeStyle = color;
  boardCtx.lineWidth = width;
  boardCtx.lineCap = 'round';
  boardCtx.setLineDash(dashed ? [7, 6] : []);
  boardCtx.stroke();
  boardCtx.setLineDash([]);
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

function houseHit(x, y) {
  let best = -1;
  let bestD = 1e9;
  metrics.houses.forEach((h, i) => {
    if (Math.abs(x - h.x) > h.w / 2 + 8) return;
    if (y < h.top - 18 || y > h.y + 10) return;
    const d = Math.abs(x - h.x) + Math.abs(y - (h.top + h.y) / 2) * 0.15;
    if (d < bestD) { bestD = d; best = i; }
  });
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

function drawWindows(x, y, cols, rows, gapX, gapY, w, h, light, glow) {
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      boardCtx.fillStyle = light <= 0.05 ? '#1f2937' : `rgba(255, 214, 90, ${0.28 + glow * 0.7})`;
      boardCtx.fillRect(x + c * gapX, y + r * gapY, w, h);
    }
  }
}

function drawHouse(p, share, hot) {
  const light = share;
  const glow = Math.max(0, Math.min(1, share / 100));
  const spec = houseSpec(p.kind);
  boardCtx.save();
  boardCtx.translate(p.x, p.y);
  boardCtx.strokeStyle = '#0b1020';
  boardCtx.lineWidth = 2;
  boardCtx.fillStyle = hot ? '#475569' : '#334155';
  if (p.kind === 'house') {
    boardCtx.beginPath();
    boardCtx.rect(-spec.w / 2, -spec.body, spec.w, spec.body);
    boardCtx.fill();
    boardCtx.stroke();
    boardCtx.beginPath();
    boardCtx.moveTo(-spec.w / 2 - 2, -spec.body);
    boardCtx.lineTo(0, -spec.body - spec.roof);
    boardCtx.lineTo(spec.w / 2 + 2, -spec.body);
    boardCtx.closePath();
    boardCtx.fillStyle = '#1e293b';
    boardCtx.fill();
    boardCtx.stroke();
    drawWindows(-10, -20, 2, 2, 11, 10, 8, 7, light, glow);
  } else if (p.kind === 'block') {
    boardCtx.beginPath();
    boardCtx.rect(-spec.w / 2, -spec.body, spec.w, spec.body);
    boardCtx.fill();
    boardCtx.stroke();
    boardCtx.fillStyle = '#1e293b';
    boardCtx.fillRect(-spec.w / 2, -spec.body, spec.w, 5);
    drawWindows(-9, -44, 2, 5, 10, 8, 7, 5, light, glow);
  } else {
    boardCtx.beginPath();
    boardCtx.rect(-spec.w / 2, -spec.body, spec.w, spec.body);
    boardCtx.fill();
    boardCtx.stroke();
    boardCtx.fillStyle = '#0f172a';
    boardCtx.fillRect(-2, -spec.body - spec.roof, 4, spec.roof);
    drawWindows(-7, -68, 2, 8, 8, 8, 5, 5, light, glow);
  }
  boardCtx.restore();
}

function drawCross(x, y, s) {
  boardCtx.strokeStyle = '#fecaca';
  boardCtx.lineWidth = 3;
  boardCtx.beginPath();
  boardCtx.moveTo(x - s, y - s);
  boardCtx.lineTo(x + s, y + s);
  boardCtx.moveTo(x + s, y - s);
  boardCtx.lineTo(x - s, y + s);
  boardCtx.stroke();
}

function drawDist(p, on, over, hot) {
  boardCtx.save();
  boardCtx.translate(p.x, p.y);
  boardCtx.fillStyle = !on || over ? '#7f1d1d' : (hot ? '#64748b' : '#475569');
  boardCtx.strokeStyle = !on || over ? '#fecaca' : '#0b1020';
  boardCtx.lineWidth = !on || over ? 3 : 2;
  boardCtx.beginPath();
  boardCtx.roundRect(-26, -20, 52, 40, 6);
  boardCtx.fill();
  boardCtx.stroke();
  if (on) {
    boardCtx.strokeStyle = '#ffe566';
    boardCtx.beginPath();
    boardCtx.arc(-10, -2, 6, 0, Math.PI * 2);
    boardCtx.arc(10, -2, 6, 0, Math.PI * 2);
    boardCtx.stroke();
  } else {
    drawCross(0, 0, 11);
  }
  boardCtx.restore();
}

function drawPlant(p, out, cap, hot) {
  boardCtx.save();
  boardCtx.translate(p.x, p.y);
  const dead = out <= 0;
  const half = out > 0 && out < cap;
  const fill = dead ? '#7f1d1d' : half ? '#b45309' : '#3f4d3a';
  boardCtx.fillStyle = hot && !dead ? '#ffe566' : fill;
  boardCtx.strokeStyle = dead ? '#fecaca' : '#0b1020';
  boardCtx.lineWidth = dead ? 3 : 2;
  boardCtx.fillRect(-20, -16, 40, 28);
  boardCtx.strokeRect(-20, -16, 40, 28);
  boardCtx.fillRect(-8, -30, 16, 14);
  boardCtx.strokeRect(-8, -30, 16, 14);
  if (dead) drawCross(0, -2, 10);
  else {
    if (half) {
      boardCtx.strokeStyle = '#fde68a';
      boardCtx.lineWidth = 2;
      boardCtx.beginPath();
      boardCtx.moveTo(-14, 8);
      boardCtx.lineTo(12, -12);
      boardCtx.stroke();
    }
    boardCtx.fillStyle = hot ? '#121821' : '#f8fafc';
    boardCtx.font = '900 12px system-ui,sans-serif';
    boardCtx.textAlign = 'center';
    boardCtx.fillText(String(out), 0, 4);
  }
  boardCtx.restore();
}

function related() {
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
  if (!metrics || metrics.houses.length !== houseN() || metrics.dists.length !== distN() || metrics.plants.length !== plantN()) layout();
  const c = compute(game);
  const hot = related();
  const cap = powerLimit(game);
  boardCtx.clearRect(0, 0, metrics.cssW, metrics.cssH);
  boardCtx.fillStyle = '#0d1420';
  boardCtx.fillRect(0, 0, metrics.cssW, metrics.cssH);

  for (let p = 0; p < plantN(); p++) {
    const d = game.plantTo[p];
    const broken = game.plantOut[p] <= 0 || !game.distOn[d];
    const lit = hot.plants.has(p) || hot.dists.has(d);
    const path = cablePath(metrics.plants[p].x, metrics.plants[p].y - 32, metrics.dists[d].x, metrics.dists[d].y + 20, 10 + p);
    strokeCable(path, lit ? '#ffe566' : broken ? '#6b7280' : '#d6a15a', lit ? 4 : 2.3, broken);
  }
  for (let h = 0; h < houseN(); h++) {
    const d = game.houseTo[h];
    const broken = !game.distOn[d] || c.houseShare[h] <= 0;
    const lit = hot.houses.has(h) || hot.dists.has(d);
    const path = cablePath(metrics.dists[d].x, metrics.dists[d].y - 20, metrics.houses[h].x, metrics.houses[h].y + 8, 40 + h);
    strokeCable(path, lit ? '#ffe566' : broken ? '#6b7280' : '#d6a15a', lit ? 4 : 2.3, broken);
  }
  if (drag) {
    const from = drag.kind === 'plant' ? metrics.plants[drag.index] : metrics.houses[drag.index];
    const y1 = drag.kind === 'plant' ? from.y - 32 : from.y + 8;
    strokeCable({
      x1: from.x, y1, c1x: from.x, c1y: (y1 + drag.y) / 2, c2x: drag.x, c2y: (y1 + drag.y) / 2, x2: drag.x, y2: drag.y,
    }, '#ffe566', 4.2, false);
  }

  metrics.houses
    .map((p, i) => ({ p, i }))
    .sort((a, b) => a.p.y - b.p.y)
    .forEach(({ p, i }) => drawHouse(p, c.houseShare[i], hot.houses.has(i)));
  metrics.dists.forEach((p, i) => {
    drawDist(p, game.distOn[i], c.distOver[i], hot.dists.has(i) || (drag && drag.over === i));
  });
  metrics.plants.forEach((p, i) => drawPlant(p, game.plantOut[i], (game.plantCap || game.plantOut)[i], hot.plants.has(i)));

  metrics.houses.forEach((p, i) => {
    const share = c.houseShare[i];
    drawBadge(p.x, p.top - 16, fmtShare(share), share > 0 ? '#ffe566' : '#334155', share > 0 ? '#121821' : '#e2e8f0');
  });
  metrics.dists.forEach((p, i) => {
    const on = game.distOn[i];
    const over = c.distOver[i];
    drawBadge(p.x, p.y - 1, on ? fmtLight(c.distIn[i]) : 'X', on ? (over ? '#450a0a' : '#121821') : '#450a0a', on && !over ? '#f8fafc' : '#fecaca');
    drawBadge(p.x, p.y + 28, on ? `${fmtLight(c.distIn[i])}/${fmtLight(cap)}` : '0', over ? '#7f1d1d' : (on && c.distIn[i] >= cap ? '#9a3412' : '#1a2230'), '#f8fafc');
  });
}

function updateHud() {
  const LL = L();
  document.documentElement.lang = lang === 'ua' ? 'uk' : 'en';
  document.title = LL.title + ' · One Day in Kyiv';
  $('lang').textContent = lang.toUpperCase();
  $('waveLbl').textContent = LL.level;
  $('powLbl').textContent = LL.power;
  $('sprLbl').textContent = LL.spread;
  $('alertBar').textContent = LL.alert;
  $('alarmBtn').textContent = LL.began;
  $('giveBtn').textContent = gaveUp ? LL.next : LL.give;
  $('giveBtn').classList.toggle('as-next', gaveUp);
  $('nextBtn').textContent = LL.next;
  $('blackoutWord').textContent = LL.alarmWord;
  const c = compute(game);
  $('waveVal').textContent = String(game.level);
  $('powVal').textContent = fmtLight(c.plantTotal);
  $('sprVal').textContent = String(c.spread);
  $('alertBar').classList.toggle('show', game.phase === 'repair' || game.phase === 'alert');
  const balanced = isBalanced(game);
  $('alarmBtn').disabled = !(running && game.phase === 'calm');
  $('giveBtn').disabled = gaveUp
    ? !(running && game.phase === 'repair' && balanced)
    : !(running && game.phase === 'repair' && !balanced);
  $('nextBtn').hidden = gaveUp;
  $('nextBtn').disabled = gaveUp || !(running && game.phase === 'repair' && balanced);
  if (!running) $('hint').textContent = LL.hintCalm;
  else if (game.phase === 'alert') $('hint').textContent = LL.hintAlert;
  else if (gaveUp) $('hint').textContent = LL.hintShown;
  else if (fullHint === 'power') $('hint').textContent = LL.hintFull;
  else if (fullHint === 'house') $('hint').textContent = LL.hintHouses;
  else if (c.distOver.some(Boolean)) $('hint').textContent = LL.hintOver;
  else if (game.phase === 'calm') $('hint').textContent = LL.hintCalm;
  else if (game.phase === 'won') $('hint').textContent = LL.hintWin;
  else if (balanced) $('hint').textContent = LL.hintReady;
  else $('hint').textContent = LL.hintRepair;
  if (typeof setGameNavLang === 'function') setGameNavLang(lang);
}

function showOverlay() {
  const LL = L();
  $('overlay').classList.remove('hidden');
  $('overlay').classList.toggle('title-only', overlayMode === 'level');
  if (overlayMode === 'start') {
    $('oTitle').textContent = LL.start;
    $('oBody').textContent = LL.startB;
    $('oBtn').textContent = LL.go;
  } else {
    $('oTitle').textContent = LL.nextDistrict;
    $('oBody').textContent = '';
    $('oBtn').textContent = '';
  }
  if (typeof setZsuDonateVisible === 'function') setZsuDonateVisible(false);
  if (typeof setGameNavToMenuVisible === 'function') setGameNavToMenuVisible(overlayMode === 'start');
}

function hideOverlay() {
  $('overlay').classList.add('hidden');
  $('overlay').classList.remove('title-only');
  if (typeof setZsuDonateVisible === 'function') setZsuDonateVisible(false);
  if (typeof setGameNavToMenuVisible === 'function') setGameNavToMenuVisible(false);
}

function playAlert() {
  if (window.KyivSfx) KyivSfx.play(airAlert);
  else airAlert.play().catch(() => {});
}

function logNight() {
  if (window.KyivStats) KyivStats.add('dispatch', { nights: 1 });
}

function showBlackout(on) {
  $('blackout').classList.toggle('show', on);
}

function districtKey(level, seed) {
  return level + ':' + (seed >>> 0);
}

function ensureDistrictWorker() {
  if (districtWorker || typeof Worker === 'undefined') return districtWorker;
  try {
    districtWorker = new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' });
    districtWorker.onmessage = (event) => {
      const waiter = districtWaiters.get(event.data.id);
      if (!waiter) return;
      districtWaiters.delete(event.data.id);
      waiter(event.data.state);
    };
    districtWorker.onerror = () => {
      for (const resolve of districtWaiters.values()) resolve(null);
      districtWaiters.clear();
      districtWorker = null;
    };
  } catch {
    districtWorker = null;
  }
  return districtWorker;
}

function requestDistrict(seed, level) {
  const key = districtKey(level, seed);
  if (readyDistricts.has(key)) return readyDistricts.get(key);
  const worker = ensureDistrictWorker();
  const pending = new Promise((resolve) => {
    if (!worker) {
      resolve(createGame(seed, level));
      return;
    }
    const id = ++districtJob;
    districtWaiters.set(id, resolve);
    worker.postMessage({ id, seed, level });
  }).then((state) => {
    const ready = state || createGame(seed, level);
    readyDistricts.set(key, Promise.resolve(ready));
    return ready;
  });
  readyDistricts.set(key, pending);
  return pending;
}

function prefetchFrom(state, depth = 2) {
  let cursor = Promise.resolve(state);
  for (let i = 0; i < depth; i++) {
    cursor = cursor.then((cur) => requestDistrict(nextDistrictSeed(cur), (cur.level | 0) + 1));
  }
  prefetchChain = cursor.catch(() => {});
  return cursor;
}

function resetGame() {
  if (window.KyivResultHold) KyivResultHold.hide();
  clearTimeout(alertTimer);
  clearTimeout(titleTimer);
  pendingHit = null;
  nights = 0;
  advancing = false;
  gaveUp = false;
  readyDistricts.clear();
  game = createGame();
  prefetchFrom(game);
  drag = null;
  focus = null;
  fullHint = '';
  running = true;
  showBlackout(false);
  hideOverlay();
  layout();
  updateHud();
  draw();
}

let pendingHit = null;

function finishAlert() {
  if (game.phase !== 'alert') return;
  clearTimeout(alertTimer);
  alertTimer = 0;
  if (pendingHit) {
    game.plantOut = pendingHit.plantOut.slice();
    game.distOn = pendingHit.distOn.slice();
    game.phase = 'repair';
    pendingHit = null;
  } else {
    startAlarm(game);
  }
  if (game.phase === 'repair' && !canSolve(game)) {
    game.plantOut = (game.plantCap || game.plantOut).slice();
    game.distOn = game.distOn.map(() => true);
    game.phase = 'calm';
  }
  showBlackout(false);
  updateHud();
  draw();
}

function beginAlarm() {
  if (!running || game.phase !== 'calm') return;
  let preview = null;
  for (let attempt = 0; attempt < 6 && !preview; attempt++) {
    const trial = cloneState(game);
    trial.phase = 'alert';
    if (startAlarm(trial) && canSolve(trial)) preview = trial;
    else {
      game = createGame(undefined, game.level);
      readyDistricts.clear();
      prefetchFrom(game);
      layout();
    }
  }
  if (!preview) return;
  pendingHit = { plantOut: preview.plantOut.slice(), distOn: preview.distOn.slice() };
  game.phase = 'alert';
  drag = null;
  focus = null;
  playAlert();
  showBlackout(true);
  updateHud();
  draw();
  clearTimeout(alertTimer);
  alertTimer = setTimeout(finishAlert, ALERT_MS);
}

function revealSolution() {
  if (!running || gaveUp || game.phase !== 'repair' || isBalanced(game)) return;
  const sol = findSolution(game);
  if (!sol) return;
  const shown = cloneState(game);
  shown.plantTo = sol.plantTo.slice();
  shown.houseTo = sol.houseTo.slice();
  if (!isBalanced(shown)) return;
  game.plantTo = shown.plantTo;
  game.houseTo = shown.houseTo;
  gaveUp = true;
  drag = null;
  focus = null;
  fullHint = '';
  updateHud();
  draw();
}

function onGive() {
  if (gaveUp) goNext();
  else revealSolution();
}

function goNext() {
  if (!running || game.phase !== 'repair' || !isBalanced(game)) return;
  if (!gaveUp) {
    nights += 1;
    logNight();
  }
  game.phase = 'won';
  overlayMode = 'level';
  updateHud();
  draw();
  showOverlay();
  clearTimeout(titleTimer);
  titleTimer = setTimeout(startNextDistrict, TITLE_MS);
}

async function startNextDistrict() {
  if (overlayMode !== 'level' || advancing) return;
  advancing = true;
  clearTimeout(titleTimer);
  titleTimer = 0;
  const seed = nextDistrictSeed(game);
  const level = (game.level | 0) + 1;
  try {
    game = await requestDistrict(seed, level);
  } catch {
    game = nextLevel(game);
  }
  prefetchFrom(game);
  drag = null;
  focus = null;
  fullHint = '';
  gaveUp = false;
  overlayMode = 'play';
  running = true;
  advancing = false;
  hideOverlay();
  layout();
  updateHud();
  draw();
}

function onPointerDown(e) {
  if (!running || overlayMode !== 'play' || gaveUp || game.phase === 'alert' || game.phase === 'won') return;
  e.preventDefault();
  boardCv.setPointerCapture(e.pointerId);
  const pos = eventPos(e);
  const hi = houseHit(pos.x, pos.y);
  const pi = nodeHit(metrics.plants, pos.x, pos.y, 28);
  const di = nodeHit(metrics.dists, pos.x, pos.y, 32);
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
  fullHint = '';
  if (di >= 0) {
    const ok = drag.kind === 'house' ? setHouseDist(game, drag.index, di) : setPlantDist(game, drag.index, di);
    if (!ok && game.distOn[di]) fullHint = drag.kind === 'house' ? 'house' : 'power';
  }
  drag = null;
  updateHud();
  draw();
}

function applyLang() {
  updateHud();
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
$('overlay').onclick = (e) => {
  if (overlayMode === 'level' && e.target.id === 'overlay') startNextDistrict();
};
$('alarmBtn').onclick = beginAlarm;
$('giveBtn').onclick = onGive;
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
  state: () => ({ running, overlayMode, nights, gaveUp, game: cloneState(game), lights: compute(game) }),
  start: () => { overlayMode = 'play'; resetGame(); },
  alarm: beginAlarm,
  finishAlert,
  next: goNext,
  give: onGive,
  nextDistrict: startNextDistrict,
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
prefetchFrom(game);
