/* One Day in Kyiv — metro car Unblock Me on the real Kyiv Metro map */
import {
  createGame, selectPiece, movePiece, clampDragDelta,
  startRound, tick, hero, slideLimits, exitLabel,
  continueJourney, reverseJourney, atJourneyGoal, hasMoreStops,
  stationName, LINES, journeyGoalId,
} from './logic.mjs';
import { drawScene, hitPiece, computeLayout } from './draw.mjs';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d', { alpha: false });

const I18N = {
  ua: {
    title: 'Вагон метро',
    hint: (side, chaos, phase) => {
      if (phase === 'doors') return `ДВЕРІ ВІДКРИТІ · виходь ${exitLabel(side, 'ua')} · 5 секунд!`;
      return chaos
        ? `Їдемо · двері ${exitLabel(side, 'ua')} · після ходу хтось їде сам 😈`
        : `30 с — розгрібай шлях до дверей ${exitLabel(side, 'ua')}. Потім 5 с на вихід!`;
    },
    phaseRide: 'Їдемо',
    phaseDoors: 'ДВЕРІ',
    start: 'Поїхали',
    again: 'Новий маршрут',
    next: 'Далі по гілці',
    back: 'Їдемо назад',
    pause: 'Пауза',
    pauseBody: 'Торкніться, щоб продовжити',
    winTitle: 'Молодець!',
    winTripTitle: 'Доїхав!',
    loseTitle: 'Проїхав зупинку',
    winBody: (moves, nextName) => `Вийшов · ${moves} рухів → далі ${nextName}`,
    winTripBody: (moves, dest) => `Кінцева ${dest} · ${moves} рухів на цій станції`,
    loseBody: (moves, nextName, back) => back
      ? `Двері зачинилися · ${moves} рухів. Поїзд розвертається → ${nextName}`
      : `Двері зачинилися · ${moves} рухів. Знову ${nextName}`,
    nowHere: (here, n, total) => `Зараз: ${here}`,
    nowMeta: (n, total, next, back) => back
      ? `зупинка ${n}/${total} · назад до ${next}`
      : `зупинка ${n}/${total} · далі ${next}`,
    moves: (n) => `Ходи: ${n}`,
    overlayBody: (from, to, stops) => `Квиток: ${from} → ${to}\nЗупинки: ${stops}\n\n30 с їдете, 5 с двері. Тряска розкидає всіх навмання — і тебе теж. Не встиг — їдеш назад.`,
  },
  en: {
    title: 'Metro car',
    hint: (side, chaos, phase) => {
      if (phase === 'doors') return `DOORS OPEN · exit ${exitLabel(side, 'en')} · 5 seconds!`;
      return chaos
        ? `Riding · doors ${exitLabel(side, 'en')} · someone fidgets after each move 😈`
        : `30s — clear a path to doors ${exitLabel(side, 'en')}. Then 5s to exit!`;
    },
    phaseRide: 'Riding',
    phaseDoors: 'DOORS',
    start: 'Ride',
    again: 'New route',
    next: 'Continue',
    back: 'Ride back',
    pause: 'Paused',
    pauseBody: 'Tap to resume',
    winTitle: 'Nice!',
    winTripTitle: 'You made it!',
    loseTitle: 'Missed your stop',
    winBody: (moves, nextName) => `Out · ${moves} moves → next ${nextName}`,
    winTripBody: (moves, dest) => `Terminal ${dest} · ${moves} moves here`,
    loseBody: (moves, nextName, back) => back
      ? `Doors closed · ${moves} moves. Train turns around → ${nextName}`
      : `Doors closed · ${moves} moves. Again at ${nextName}`,
    nowHere: (here) => `Now: ${here}`,
    nowMeta: (n, total, next, back) => back
      ? `stop ${n}/${total} · back to ${next}`
      : `stop ${n}/${total} · next ${next}`,
    moves: (n) => `Moves: ${n}`,
    overlayBody: (from, to, stops) => `Ticket: ${from} → ${to}\nStops: ${stops}\n\n30s ride, 5s doors. Shakes scatter everyone at random — you too. Miss it — you ride back.`,
  },
};

function fmtTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = (s / 60) | 0;
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

function routeLabel(id) {
  return stationName(id, lang);
}

function peekNextStationName(st, afterMiss) {
  const j = st.journey;
  if (!j) return '—';
  if (afterMiss) {
    const heading = -(j.heading || 1);
    let index = j.index;
    const next = index + heading;
    if (next >= 0 && next < j.path.length) index = next;
    return routeLabel(j.path[index]);
  }
  const next = j.index + j.heading;
  if (next >= 0 && next < j.path.length) return routeLabel(j.path[next]);
  return routeLabel(journeyGoalId(st));
}

let lang = localStorage.getItem('metro-lang') || 'ua';
const t = () => I18N[lang];

let state = createGame();
let layout = null;
let paused = false;
let doorOpen = 0;
let lastTs = 0;
let drag = null;

const els = {
  title: document.getElementById('tTitle'),
  hint: document.getElementById('hint'),
  moves: document.getElementById('movesLine'),
  timer: document.getElementById('timerBig'),
  fill: document.getElementById('timerFill'),
  phase: document.getElementById('phaseTag'),
  timerBlock: document.getElementById('timerBlock'),
  routeFrom: document.getElementById('routeFrom'),
  routeTo: document.getElementById('routeTo'),
  routeArrow: document.getElementById('routeArrow'),
  routeNow: document.getElementById('routeNow'),
  routeStops: document.getElementById('routeStops'),
  routeCard: document.getElementById('routeCard'),
  lang: document.getElementById('lang'),
  pauseBtn: document.getElementById('pauseBtn'),
  overlay: document.getElementById('overlay'),
  oTitle: document.getElementById('oTitle'),
  oBody: document.getElementById('oBody'),
  oBtn: document.getElementById('oBtn'),
  pauseOverlay: document.getElementById('pauseOverlay'),
  pauseTitle: document.getElementById('pauseTitle'),
  pauseBody: document.getElementById('pauseBody'),
};

function lineDot() {
  const line = state.stationLine && LINES[state.stationLine];
  return line ? line.color : '#94a3b8';
}

function formatStopsList(j) {
  if (!j?.path?.length) return '';
  return j.path.map((id, i) => {
    const name = routeLabel(id);
    if (i === j.index) return `【${name}】`;
    return name;
  }).join(' → ');
}

function refreshRouteCard() {
  const L = t();
  const j = state.journey;
  if (!j) {
    els.routeCard.style.display = 'none';
    return;
  }
  els.routeCard.style.display = '';
  els.routeCard.style.borderColor = lineDot();
  els.routeFrom.textContent = routeLabel(j.originId);
  els.routeTo.textContent = routeLabel(j.destId);
  const back = j.heading < 0;
  els.routeArrow.textContent = back ? '←' : '→';
  els.routeArrow.classList.toggle('back', back);
  const n = j.index + 1;
  const total = j.path.length;
  const goal = journeyGoalId(state);
  const nextId = (() => {
    const ni = j.index + j.heading;
    if (ni >= 0 && ni < j.path.length) return j.path[ni];
    return goal;
  })();
  els.routeNow.innerHTML =
    `<span class="here">${L.nowHere(routeLabel(state.stationId))}</span>` +
    `<span class="meta">${L.nowMeta(n, total, routeLabel(nextId), back)}</span>`;
  els.routeStops.textContent = formatStopsList(j);
}

function applyLang() {
  const L = t();
  els.title.textContent = L.title;
  els.hint.textContent = L.hint(state.exitSide, state.chaosMode, state.phase);
  els.lang.textContent = lang.toUpperCase();
  document.documentElement.lang = lang === 'ua' ? 'uk' : 'en';
  if (typeof setGameNavLang === 'function') setGameNavLang(lang);
  els.pauseTitle.textContent = L.pause;
  els.pauseBody.textContent = L.pauseBody;
  refreshHud();
  if (!state.started || state.over) showOverlay();
}

function refreshHud() {
  const L = t();
  const doors = state.phase === 'doors';
  els.hint.textContent = L.hint(state.exitSide, state.chaosMode, state.phase);
  refreshRouteCard();
  els.moves.textContent = L.moves(state.moves);
  els.phase.textContent = doors ? L.phaseDoors : L.phaseRide;
  els.phase.classList.toggle('doors', doors);
  els.timer.textContent = fmtTime(state.timeLeft);
  const ratio = state.timeMax > 0 ? state.timeLeft / state.timeMax : 0;
  els.fill.style.transform = `scaleX(${Math.max(0, Math.min(1, ratio))})`;
  const warn = doors || (ratio < 0.35 && ratio >= 0.18);
  const danger = doors || ratio < 0.18;
  els.timer.classList.toggle('warn', warn && !danger);
  els.timer.classList.toggle('danger', danger);
  els.fill.classList.toggle('warn', warn && !danger);
  els.fill.classList.toggle('danger', danger);
  els.timerBlock.classList.toggle('doors', doors);
  els.pauseBtn.classList.toggle('hidden', !state.started || state.over);
}

function showOverlay() {
  const L = t();
  els.overlay.classList.remove('hidden');
  if (!state.started) {
    els.oTitle.textContent = L.title;
    const j = state.journey;
    els.oBody.textContent = L.overlayBody(
      routeLabel(j?.originId),
      routeLabel(j?.destId),
      j?.path?.map((id) => routeLabel(id)).join(' → ') || '',
    );
    els.oBtn.textContent = L.start;
    els.oBtn.dataset.mode = 'start';
  } else if (state.won && state.tripComplete) {
    els.oTitle.textContent = L.winTripTitle;
    els.oBody.textContent = L.winTripBody(state.moves, routeLabel(state.stationId));
    els.oBtn.textContent = L.again;
    els.oBtn.dataset.mode = 'new';
  } else if (state.won) {
    els.oTitle.textContent = L.winTitle;
    els.oBody.textContent = L.winBody(state.moves, peekNextStationName(state, false));
    els.oBtn.textContent = L.next;
    els.oBtn.dataset.mode = 'next';
  } else {
    els.oTitle.textContent = L.loseTitle;
    const nextName = peekNextStationName(state, true);
    const willMove = state.journey && (() => {
      const h = -(state.journey.heading || 1);
      const n = state.journey.index + h;
      return n >= 0 && n < state.journey.path.length;
    })();
    els.oBody.textContent = L.loseBody(state.moves, nextName, willMove);
    els.oBtn.textContent = L.back;
    els.oBtn.dataset.mode = 'back';
  }
  if (typeof setZsuDonateVisible === 'function') {
    try { setZsuDonateVisible(!!state.over); } catch (_) {}
  }
  if (state.won && !state._statsWrote && window.KyivStats) {
    state._statsWrote = true;
    try {
      KyivStats.add('metro', {
        escapes: 1,
        trips: state.tripComplete ? 1 : 0,
      });
    } catch (_) {}
  }
}

function hideOverlay() {
  els.overlay.classList.add('hidden');
}

function beginState(next) {
  state = next;
  doorOpen = 0;
  drag = null;
  startRound(state);
  if (layout) {
    layout = computeLayout(layout.W, layout.H, state.exitSide);
    layout._exitSide = state.exitSide;
  }
  hideOverlay();
  applyLang();
  paint();
}

function resize() {
  const wrap = document.getElementById('wrap');
  const rect = wrap.getBoundingClientRect();
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const W = Math.max(280, Math.floor(rect.width));
  const H = Math.max(420, Math.floor(rect.height));
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = true;
  layout = computeLayout(W, H, state.exitSide);
  paint();
}

function paint() {
  if (!layout) return;
  const wantOpen = state.doorsOpen || state.won;
  if (wantOpen) doorOpen = Math.min(1, doorOpen + 0.08);
  else doorOpen = Math.max(0, doorOpen - 0.1);

  drawScene(ctx, layout, state, {
    drag: drag && state.blackout === 'off' ? { id: drag.id, delta: drag.delta } : null,
    doorOpen,
    lang,
  });
}

function pointerPos(e) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = layout.W / rect.width;
  const scaleY = layout.H / rect.height;
  const src = e.touches ? e.touches[0] || e.changedTouches[0] : e;
  return {
    x: (src.clientX - rect.left) * scaleX,
    y: (src.clientY - rect.top) * scaleY,
  };
}

function onDown(e) {
  if (!state.started || state.over || paused || !layout || state.blackout !== 'off') return;
  e.preventDefault();
  const { x, y } = pointerPos(e);
  const p = hitPiece(state, layout.boardX, layout.boardY, layout.cell, x, y);
  if (!p) {
    selectPiece(state, null);
    paint();
    return;
  }
  selectPiece(state, p.id);
  drag = {
    id: p.id,
    axis: p.axis,
    startC: p.c,
    startR: p.r,
    grabX: x,
    grabY: y,
    delta: 0,
    committed: 0,
  };
  paint();
}

function onMove(e) {
  if (!drag || !layout || state.blackout !== 'off') return;
  e.preventDefault();
  const p = state.pieces.find((x) => x.id === drag.id);
  if (!p) return;
  const { x, y } = pointerPos(e);
  const raw = p.axis === 'h'
    ? (x - drag.grabX) / layout.cell
    : (y - drag.grabY) / layout.cell;
  const totalDesired = raw;
  const fromOrigin = clampDragDelta(
    { ...state, pieces: state.pieces.map((q) => (q.id === p.id ? { ...q, c: drag.startC, r: drag.startR } : q)) },
    { ...p, c: drag.startC, r: drag.startR },
    totalDesired,
  );
  p.c = drag.startC;
  p.r = drag.startR;
  drag.delta = fromOrigin;
  if (p.axis === 'h') p.c = drag.startC;
  paint();
}

function onUp(e) {
  if (!drag) return;
  e.preventDefault();
  const p = state.pieces.find((x) => x.id === drag.id);
  const d = Math.round(drag.delta);
  if (p) {
    p.c = drag.startC;
    p.r = drag.startR;
  }
  drag = null;
  if (state.blackout === 'off' && p && d) {
    const res = movePiece(state, p.id, d);
    if (res.escaped) {
      doorOpen = 0.2;
      showOverlay();
    }
  }
  refreshHud();
  paint();
}

function loop(ts) {
  const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0;
  lastTs = ts;
  if (state.started && !state.over && !paused) {
    const before = state.over;
    const ev = tick(state, dt);
    if (ev.blackoutStarted || ev.shuffled || ev.doorsOpened) drag = null;
    if (ev.doorsOpened) doorOpen = 0.15;
    if (!before && state.over) showOverlay();
    refreshHud();
  }
  if (layout && layout._exitSide !== state.exitSide) {
    layout = computeLayout(layout.W, layout.H, state.exitSide);
    layout._exitSide = state.exitSide;
  } else if (layout) {
    layout._exitSide = state.exitSide;
  }
  paint();
  requestAnimationFrame(loop);
}

els.lang.addEventListener('click', () => {
  lang = lang === 'ua' ? 'en' : 'ua';
  localStorage.setItem('metro-lang', lang);
  applyLang();
  paint();
});

els.oBtn.addEventListener('click', () => {
  const mode = els.oBtn.dataset.mode || 'start';
  if (mode === 'start') {
    startRound(state);
    hideOverlay();
    applyLang();
    paint();
    return;
  }
  if (mode === 'next') beginState(continueJourney(state));
  else if (mode === 'back') beginState(reverseJourney(state));
  else beginState(createGame());
});

els.pauseBtn.addEventListener('click', () => {
  if (!state.started || state.over) return;
  paused = !paused;
  els.pauseOverlay.classList.toggle('show', paused);
});

els.pauseOverlay.addEventListener('click', () => {
  paused = false;
  els.pauseOverlay.classList.remove('show');
});

canvas.addEventListener('pointerdown', onDown);
window.addEventListener('pointermove', onMove);
window.addEventListener('pointerup', onUp);
window.addEventListener('pointercancel', onUp);
canvas.addEventListener('touchstart', onDown, { passive: false });
canvas.addEventListener('touchmove', onMove, { passive: false });
canvas.addEventListener('touchend', onUp, { passive: false });

window.addEventListener('resize', resize);
applyLang();
resize();
showOverlay();
requestAnimationFrame(loop);

window.__metro = {
  state: () => state,
  reset: () => { state = createGame(); doorOpen = 0; showOverlay(); refreshHud(); paint(); },
  start: () => { startRound(state); hideOverlay(); refreshHud(); },
  move: (id, d) => movePiece(state, id, d),
  limits: (id) => {
    const p = state.pieces.find((x) => x.id === id);
    return p ? slideLimits(state, p) : null;
  },
  hero: () => hero(state),
  atGoal: () => atJourneyGoal(state),
  hasMore: () => hasMoreStops(state),
};
