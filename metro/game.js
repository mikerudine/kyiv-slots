/* One Day in Kyiv — metro car Unblock Me on the real Kyiv Metro map */
import {
  createGame, selectPiece, movePiece, clampDragDelta,
  startRound, tick, hero, slideLimits, exitLabel, scatterPieces,
  continueJourney, reverseJourney, atJourneyGoal, hasMoreStops,
  stationName, STATIONS, LINES, WHEEL_ORDER, journeyGoalId, clearKind,
  isLineChangeNext, peekNextStationId, startPlatform, scoreSeconds,
  PLATFORM_SEC, NEXT_TRAIN_WAIT_SEC,
} from './logic.mjs';
import { drawScene, hitPiece, computeLayout } from './draw.mjs';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d', { alpha: false });

const LINE_NAME = {
  ua: { m1: 'червона', m2: 'синя', m3: 'зелена' },
  en: { m1: 'red', m2: 'blue', m3: 'green' },
};

const I18N = {
  ua: {
    title: 'Вагон метро',
    hint: (side, chaos, phase, transfer, scene) => {
      if (scene === 'platform') {
        if (phase === 'waitTrain') {
          return 'Поїзд пішов · чекай наступний (кілька секунд) і знову в двері';
        }
        return `ПЕРРОН · ${PLATFORM_SEC} с · протолкайся до дверей ${exitLabel(side, 'ua')} і зайди у вагон!`;
      }
      if (phase === 'doors') {
        return transfer
          ? `ДВЕРІ · 5 с · ПЕРЕСАДКА! Вийди ${exitLabel(side, 'ua')} по-справжньому`
          : `ДВЕРІ · 5 с · випусти пасажирів ${exitLabel(side, 'ua')} (сам ще їдеш)`;
      }
      return transfer
        ? `Увага · пересадка · двері ${exitLabel(side, 'ua')} — треба реально вийти`
        : chaos
          ? `Знову в кінці вагона · двері ${exitLabel(side, 'ua')} · хтось їде сам`
          : `30 с — до дверей ${exitLabel(side, 'ua')}, випустити людей. Далі — перрон.`;
    },
    phaseRide: 'Їдемо',
    phaseDoors: 'ВИПУСК',
    phasePlatform: 'ПЕРРОН',
    phaseWait: 'ЧЕКАЙ',
    phaseTransfer: 'ПЕРЕСАДКА',
    start: 'Поїхали',
    spin: 'Крутити!',
    spinning: '…',
    spinAgain: 'Крутити ще',
    again: 'Новий маршрут',
    transferBtn: 'На іншу гілку',
    back: 'Їдемо назад',
    arrowStart: 'Старт',
    arrowEnd: 'Кінець',
    wheelIntro:
      'Колесо фортуни крутить квиток: стрілка зверху — звідки, знизу — куди.\nНавпроти ніколи не стоять кінцеві однієї гілки.',
    wheelResult: (from, to) => `Квиток: ${from} → ${to}`,
    pause: 'Пауза',
    pauseBody: 'Торкніться, щоб продовжити',
    winTripTitle: 'Своя зупинка!',
    transferTitle: 'Пересадка!',
    loseTitle: 'Проїхав пересадку',
    winTripBody: (moves, dest, score) =>
      `${dest} — нарешті виходиш сам · ${moves} рухів.\nЧас: ${score} с (менше — краще).\nБонусні секунди в рахунок не входять.`,
    transferBody: (here, next, line) =>
      `${here}: вийшов по-справжньому.\nДалі пішки на ${next} (${line} гілка).`,
    loseBody: (moves, nextName) =>
      `Двері зачинилися · ${moves} рухів.\nПроїхав пересадку — поїзд розвертається → ${nextName}`,
    flashLetOff: 'Випустив пасажирів',
    flashPlatform: 'Перрон — заходь у вагон!',
    flashBonus: (n) => `Бонус +${n} с на наступну їзду`,
    flashShove: 'Натовп заштовхує тебе в кінець!',
    flashSkipped: 'Звичайна зупинка — їдемо далі',
    flashMissedPlatform: 'Не встиг · поїзд пішов',
    flashTrainHere: 'Наступний поїзд · заходь!',
    flashNext: (name) => `Далі: ${name}`,
    flashTransferSoonTitle: (name) => `ПЕРЕСАДКА · ${name}`,
    flashTransferSoonBody: (line) => `Треба реально вийти → ${line} гілка`,
    nowHere: (here) => `Зараз: ${here}`,
    nowMeta: (n, total, next, back, transfer) => {
      const mark = transfer ? ' · ПЕРЕСАДКА' : '';
      return back
        ? `зупинка ${n}/${total} · назад до ${next}${mark}`
        : `зупинка ${n}/${total} · далі ${next}${mark}`;
    },
    moves: (n) => `Ходи: ${n}`,
    score: (n) => `Час: ${Math.ceil(n)} с`,
    overlayBody: (from, to, stops) =>
      `Квиток: ${from} → ${to}\nЗупинки: ${stops}\n\n` +
      `Звичайна зупинка: випусти людей → перрон → зайди знову (бонус 5–10 с).\n` +
      `Не встиг у вагон — чекай наступний (~${NEXT_TRAIN_WAIT_SEC} с) і знову.\n` +
      `Не встиг вийти на звичайній — просто їдемо далі.\n` +
      `Проїхав пересадку або свою кінцеву — розвертаємось.\n` +
      `Рахунок у секундах (менше краще), без бонусних.`,
  },
  en: {
    title: 'Metro car',
    hint: (side, chaos, phase, transfer, scene) => {
      if (scene === 'platform') {
        if (phase === 'waitTrain') {
          return 'Train left · wait a few seconds for the next one, then board again';
        }
        return `PLATFORM · ${PLATFORM_SEC}s · push to the doors ${exitLabel(side, 'en')} and board!`;
      }
      if (phase === 'doors') {
        return transfer
          ? `DOORS · 5s · TRANSFER! Exit ${exitLabel(side, 'en')} for real`
          : `DOORS · 5s · let passengers off ${exitLabel(side, 'en')} (you keep riding)`;
      }
      return transfer
        ? `Transfer stop · doors ${exitLabel(side, 'en')} — you leave for real`
        : chaos
          ? `Back at the rear · doors ${exitLabel(side, 'en')} · someone fidgets`
          : `30s — to the doors ${exitLabel(side, 'en')} to let people off. Then platform.`;
    },
    phaseRide: 'Riding',
    phaseDoors: 'LET OFF',
    phasePlatform: 'PLATFORM',
    phaseWait: 'WAIT',
    phaseTransfer: 'TRANSFER',
    start: 'Ride',
    spin: 'Spin!',
    spinning: '…',
    spinAgain: 'Spin again',
    again: 'New route',
    transferBtn: 'Change line',
    back: 'Ride back',
    arrowStart: 'Start',
    arrowEnd: 'End',
    wheelIntro:
      'Fortune wheel picks your ticket: top arrow is origin, bottom is destination.\nOpposite wedges are never the same line.',
    wheelResult: (from, to) => `Ticket: ${from} → ${to}`,
    pause: 'Paused',
    pauseBody: 'Tap to resume',
    winTripTitle: 'Your stop!',
    transferTitle: 'Transfer!',
    loseTitle: 'Missed the transfer',
    winTripBody: (moves, dest, score) =>
      `${dest} — you finally leave for real · ${moves} moves.\nTime: ${score} s (lower is better).\nBonus seconds don’t count.`,
    transferBody: (here, next, line) =>
      `${here}: you exit for real.\nWalk to ${next} (${line} line).`,
    loseBody: (moves, nextName) =>
      `Doors closed · ${moves} moves.\nMissed the transfer — train turns around → ${nextName}`,
    flashLetOff: 'Passengers off',
    flashPlatform: 'Platform — board the train!',
    flashBonus: (n) => `Bonus +${n}s on the next ride`,
    flashShove: 'Crowd shoves you to the back!',
    flashSkipped: 'Ordinary stop — riding on',
    flashMissedPlatform: 'Too late · train left',
    flashTrainHere: 'Next train · board!',
    flashNext: (name) => `Next: ${name}`,
    flashTransferSoonTitle: (name) => `TRANSFER · ${name}`,
    flashTransferSoonBody: (line) => `Leave for real → ${line} line`,
    nowHere: (here) => `Now: ${here}`,
    nowMeta: (n, total, next, back, transfer) => {
      const mark = transfer ? ' · TRANSFER' : '';
      return back
        ? `stop ${n}/${total} · back to ${next}${mark}`
        : `stop ${n}/${total} · next ${next}${mark}`;
    },
    moves: (n) => `Moves: ${n}`,
    score: (n) => `Time: ${Math.ceil(n)} s`,
    overlayBody: (from, to, stops) =>
      `Ticket: ${from} → ${to}\nStops: ${stops}\n\n` +
      `Normal stop: let people off → platform → reboard (+5–10s bonus).\n` +
      `Miss the train — wait ~${NEXT_TRAIN_WAIT_SEC}s for the next one and try again.\n` +
      `Miss a normal stop — the train just continues.\n` +
      `Miss a transfer or your terminal — we turn around.\n` +
      `Score in seconds (lower better), bonus time excluded.`,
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
/** Blocks input while let-off → reboard cinematic runs */
let transitioning = false;
let flashTimer = 0;
let transferAnnounced = false;

/** Pre-game fortune wheel (like dogwalk slot) */
let wheelReady = false;
let wheelSpinning = false;
let wheelOriginId = null;
let wheelDestId = null;
/** Absolute rotation deg of #metroWheel (keeps spinning cumulative) */
let wheelRotation = 0;
let wheelBuilt = false;

const els = {
  hint: document.getElementById('hint'),
  moves: document.getElementById('movesLine'),
  score: document.getElementById('scoreLine'),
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
  spinAgainBtn: document.getElementById('spinAgainBtn'),
  wheelWrap: document.getElementById('wheelWrap'),
  metroWheel: document.getElementById('metroWheel'),
  wheelLabels: document.getElementById('wheelLabels'),
  wheelMsg: document.getElementById('wheelMsg'),
  arrowStartLab: document.getElementById('arrowStartLab'),
  arrowEndLab: document.getElementById('arrowEndLab'),
  pauseOverlay: document.getElementById('pauseOverlay'),
  pauseTitle: document.getElementById('pauseTitle'),
  pauseBody: document.getElementById('pauseBody'),
  flash: document.getElementById('flash'),
  flashTitle: document.getElementById('flashTitle'),
  flashBody: document.getElementById('flashBody'),
};

function shortStationName(id) {
  const full = stationName(id, lang);
  // Keep readable on the wedge
  if (full.length <= 14) return full;
  return full.replace(/\s+/g, ' ').slice(0, 13) + '…';
}

function ensureWheelLabels() {
  if (wheelBuilt || !els.wheelLabels) return;
  els.wheelLabels.innerHTML = '';
  // Wedge centers: conic from -30deg, each 60deg → centers at 0,60,120,...
  WHEEL_ORDER.forEach((id, i) => {
    const lab = document.createElement('div');
    lab.className = 'metro-wheel-lab';
    lab.dataset.id = id;
    const angle = i * 60; // center of wedge i (0° = top / start arrow)
    lab.style.transform =
      `translate(-50%, -50%) rotate(${angle}deg) translateY(-78px) rotate(${-angle}deg)`;
    lab.textContent = shortStationName(id);
    els.wheelLabels.appendChild(lab);
  });
  wheelBuilt = true;
}

function refreshWheelLabelsLang() {
  if (!els.wheelLabels) return;
  els.wheelLabels.querySelectorAll('.metro-wheel-lab').forEach((lab) => {
    lab.textContent = shortStationName(lab.dataset.id);
  });
}

function resetWheelUi() {
  wheelReady = false;
  wheelSpinning = false;
  wheelOriginId = null;
  wheelDestId = null;
  if (els.wheelMsg) {
    els.wheelMsg.hidden = true;
    els.wheelMsg.textContent = '';
    els.wheelMsg.classList.remove('ready');
  }
  if (els.spinAgainBtn) els.spinAgainBtn.hidden = true;
}

function showTicketWheel(visible) {
  ensureWheelLabels();
  if (els.wheelWrap) els.wheelWrap.hidden = !visible;
  if (!visible && els.wheelMsg) els.wheelMsg.hidden = true;
  if (!visible && els.spinAgainBtn) els.spinAgainBtn.hidden = true;
}

function spinFortuneWheel() {
  if (wheelSpinning) return;
  ensureWheelLabels();
  wheelSpinning = true;
  wheelReady = false;
  const L = t();
  els.oBtn.textContent = L.spinning;
  els.oBtn.disabled = true;
  if (els.spinAgainBtn) {
    els.spinAgainBtn.hidden = true;
    els.spinAgainBtn.disabled = true;
  }
  if (els.wheelMsg) {
    els.wheelMsg.hidden = false;
    els.wheelMsg.classList.remove('ready');
    els.wheelMsg.textContent = L.spinning;
  }

  // Pick which wedge lands under the TOP arrow (start).
  // Wedge i center is at i*60° in wheel-local coords; top arrow is at -90° screen...
  // Our labels use angle i*60 with 0 = up (after rotate). conic from -30deg → wedge0 center at 0° = up.
  // So rotation R means local angle θ appears at screen angle θ+R.
  // Top (start) wants local index S at 0° → R ≡ -S*60 (mod 360)
  // Bottom (end) is +180° from top → index (S+3)%6.
  const startIdx = (Math.random() * WHEEL_ORDER.length) | 0;
  const endIdx = (startIdx + 3) % WHEEL_ORDER.length;
  const targetMod = ((-startIdx * 60) % 360 + 360) % 360;
  const currentMod = ((wheelRotation % 360) + 360) % 360;
  let delta = targetMod - currentMod;
  if (delta <= 0) delta += 360;
  const extraTurns = 4 + ((Math.random() * 3) | 0);
  wheelRotation += delta + extraTurns * 360;

  els.metroWheel.classList.add('spinning');
  els.metroWheel.style.transform = `rotate(${wheelRotation}deg)`;

  let settled = false;
  const onEnd = () => {
    if (settled) return;
    settled = true;
    els.metroWheel.removeEventListener('transitionend', onEnd);
    els.metroWheel.classList.remove('spinning');
    wheelOriginId = WHEEL_ORDER[startIdx];
    wheelDestId = WHEEL_ORDER[endIdx];
    wheelSpinning = false;
    wheelReady = true;
    els.oBtn.disabled = false;
    els.oBtn.textContent = L.start;
    els.oBtn.dataset.mode = 'start';
    if (els.spinAgainBtn) {
      els.spinAgainBtn.hidden = false;
      els.spinAgainBtn.disabled = false;
      els.spinAgainBtn.textContent = L.spinAgain;
    }
    if (els.wheelMsg) {
      els.wheelMsg.hidden = false;
      els.wheelMsg.classList.add('ready');
      els.wheelMsg.textContent = L.wheelResult(
        routeLabel(wheelOriginId),
        routeLabel(wheelDestId),
      );
    }
  };
  els.metroWheel.addEventListener('transitionend', onEnd);
  setTimeout(onEnd, 2900);
}

function lineLabel(lineId) {
  return (LINE_NAME[lang] && LINE_NAME[lang][lineId]) || lineId || '';
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function showFlash(title, body = '', kind = '') {
  clearTimeout(flashTimer);
  els.flashTitle.textContent = title;
  els.flashBody.textContent = body;
  els.flash.classList.remove('transfer', 'miss');
  if (kind) els.flash.classList.add(kind);
  els.flash.classList.add('show');
}

function hideFlash() {
  clearTimeout(flashTimer);
  els.flash.classList.remove('show', 'transfer', 'miss');
}

function flashBrief(title, body = '', kind = '', ms = 900) {
  showFlash(title, body, kind);
  return new Promise((resolve) => {
    flashTimer = setTimeout(() => {
      hideFlash();
      resolve();
    }, ms);
  });
}

function lineDot() {
  const line = state.stationLine && LINES[state.stationLine];
  return line ? line.color : '#94a3b8';
}

function stationLineOf(id) {
  return STATIONS.get(id)?.line || null;
}

function formatStopsList(j) {
  if (!j?.path?.length) return '';
  return j.path.map((id, i) => {
    let name = routeLabel(id);
    const next = j.path[i + 1];
    const transferHere = next && stationLineOf(id) && stationLineOf(next)
      && stationLineOf(id) !== stationLineOf(next);
    if (transferHere) name = `⇄${name}`;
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
  const nextId = peekNextStationId(state) || journeyGoalId(state);
  const transfer = isLineChangeNext(state);
  els.routeNow.innerHTML =
    `<span class="here">${L.nowHere(routeLabel(state.stationId))}</span>` +
    `<span class="meta">${L.nowMeta(n, total, routeLabel(nextId), back, transfer)}</span>`;
  els.routeStops.textContent = formatStopsList(j);
}

function applyLang() {
  const L = t();
  document.title = L.title + ' · One Day in Kyiv';
  const transfer = isLineChangeNext(state);
  els.hint.textContent = L.hint(
    state.exitSide, state.chaosMode, state.phase, transfer, state.scene,
  );
  els.lang.textContent = lang.toUpperCase();
  document.documentElement.lang = lang === 'ua' ? 'uk' : 'en';
  if (typeof setGameNavLang === 'function') setGameNavLang(lang);
  if (window.KyivResultHold) KyivResultHold.setLang(lang);
  els.pauseTitle.textContent = L.pause;
  els.pauseBody.textContent = L.pauseBody;
  if (els.arrowStartLab) els.arrowStartLab.textContent = L.arrowStart;
  if (els.arrowEndLab) els.arrowEndLab.textContent = L.arrowEnd;
  refreshWheelLabelsLang();
  if (els.spinAgainBtn) els.spinAgainBtn.textContent = L.spinAgain;
  refreshHud();
  if (transitioning) return;
  if (!state.started || shouldShowOverlay()) showOverlay();
  else if (wheelReady && els.wheelMsg && wheelOriginId) {
    els.wheelMsg.textContent = L.wheelResult(routeLabel(wheelOriginId), routeLabel(wheelDestId));
  }
}

function shouldShowOverlay() {
  if (!state.over) return false;
  if (!state.won) return state.failKind === 'reverse';
  if (state.scene === 'platform') return false;
  const kind = clearKind(state);
  return kind === 'final' || kind === 'transfer';
}

function recordEscapeStats() {
  if (state._statsWrote || !window.KyivStats) return;
  state._statsWrote = true;
  try {
    KyivStats.add('metro', {
      escapes: 1,
      trips: state.tripComplete ? 1 : 0,
    });
  } catch (_) {}
}

function refreshHud() {
  const L = t();
  const doors = state.phase === 'doors';
  const waiting = state.phase === 'waitTrain';
  const transfer = isLineChangeNext(state);
  const platform = state.scene === 'platform';
  els.hint.textContent = L.hint(
    state.exitSide, state.chaosMode, state.phase, transfer, state.scene,
  );
  refreshRouteCard();
  els.moves.textContent = L.moves(state.moves);
  if (els.score) els.score.textContent = L.score(scoreSeconds(state));
  if (waiting) els.phase.textContent = L.phaseWait;
  else if (platform) els.phase.textContent = L.phasePlatform;
  else if (doors && transfer) els.phase.textContent = L.phaseTransfer;
  else els.phase.textContent = doors ? L.phaseDoors : L.phaseRide;
  els.phase.classList.toggle('doors', doors || platform || waiting);
  els.timer.textContent = fmtTime(state.timeLeft);
  const ratio = state.timeMax > 0 ? state.timeLeft / state.timeMax : 0;
  els.fill.style.transform = `scaleX(${Math.max(0, Math.min(1, ratio))})`;
  const warn = doors || waiting || (ratio < 0.35 && ratio >= 0.18);
  const danger = doors || ratio < 0.18;
  els.timer.classList.toggle('warn', warn && !danger);
  els.timer.classList.toggle('danger', danger);
  els.fill.classList.toggle('warn', warn && !danger);
  els.fill.classList.toggle('danger', danger);
  els.timerBlock.classList.toggle('doors', doors || waiting);
  els.pauseBtn.classList.toggle('hidden', !state.started || state.over || transitioning);
}

let metroHoldAck = false;

function isMetroFinalResult() {
  if (!state.started || !state.over) return false;
  if (!state.won) return true;
  return clearKind(state) === 'final';
}

function showOverlay() {
  const L = t();
  if (isMetroFinalResult() && !metroHoldAck) {
    hideOverlay();
    if (typeof setZsuDonateVisible === 'function') {
      try { setZsuDonateVisible(false); } catch (_) {}
    }
    if (window.KyivResultHold) {
      if (!KyivResultHold.active()) {
        KyivResultHold.show({
          lang,
          onNext: () => { metroHoldAck = true; showOverlay(); },
        });
      }
      return;
    }
    metroHoldAck = true;
  }
  els.overlay.classList.remove('hidden');
  hideFlash();
  els.oBtn.disabled = wheelSpinning;
  if (!state.started) {
    // Fortune wheel ticket pick (pre-ride)
    els.oTitle.textContent = L.title;
    els.oBody.textContent = L.wheelIntro;
    showTicketWheel(true);
    if (els.arrowStartLab) els.arrowStartLab.textContent = L.arrowStart;
    if (els.arrowEndLab) els.arrowEndLab.textContent = L.arrowEnd;
    if (wheelReady && wheelOriginId && wheelDestId) {
      els.oBtn.textContent = L.start;
      els.oBtn.dataset.mode = 'start';
      if (els.spinAgainBtn) {
        els.spinAgainBtn.hidden = false;
        els.spinAgainBtn.textContent = L.spinAgain;
      }
      if (els.wheelMsg) {
        els.wheelMsg.hidden = false;
        els.wheelMsg.classList.add('ready');
        els.wheelMsg.textContent = L.wheelResult(
          routeLabel(wheelOriginId),
          routeLabel(wheelDestId),
        );
      }
    } else {
      els.oBtn.textContent = wheelSpinning ? L.spinning : L.spin;
      els.oBtn.dataset.mode = 'spin';
      if (els.spinAgainBtn) els.spinAgainBtn.hidden = true;
      if (els.wheelMsg && !wheelSpinning) {
        els.wheelMsg.hidden = true;
        els.wheelMsg.classList.remove('ready');
      }
    }
  } else if (state.won && clearKind(state) === 'final') {
    showTicketWheel(false);
    resetWheelUi();
    els.oTitle.textContent = L.winTripTitle;
    els.oBody.textContent = L.winTripBody(
      state.moves,
      routeLabel(state.stationId),
      Math.ceil(scoreSeconds(state)),
    );
    els.oBtn.textContent = L.again;
    els.oBtn.dataset.mode = 'new';
  } else if (state.won && clearKind(state) === 'transfer') {
    showTicketWheel(false);
    const nextId = peekNextStationId(state);
    els.oTitle.textContent = L.transferTitle;
    els.oBody.textContent = L.transferBody(
      routeLabel(state.stationId),
      routeLabel(nextId),
      lineLabel(stationLineOf(nextId)),
    );
    els.oBtn.textContent = L.transferBtn;
    els.oBtn.dataset.mode = 'next';
  } else if (!state.won) {
    showTicketWheel(false);
    const nextName = peekNextStationName(state, true);
    const kind = clearKind(state);
    els.oTitle.textContent = kind === 'final'
      ? (lang === 'ua' ? 'Проїхав свою зупинку' : 'Missed your stop')
      : L.loseTitle;
    els.oBody.textContent = L.loseBody(state.moves, nextName);
    els.oBtn.textContent = L.back;
    els.oBtn.dataset.mode = 'back';
  } else {
    // letOff / platform should not reach overlay — hide as safety
    hideOverlay();
    return;
  }
  if (typeof setZsuDonateVisible === 'function') {
    try { setZsuDonateVisible(!!state.over); } catch (_) {}
  }
  if (state.won) recordEscapeStats();
}

function hideOverlay() {
  els.overlay.classList.add('hidden');
  showTicketWheel(false);
}

function beginState(next, { autoStart = true } = {}) {
  metroHoldAck = false;
  if (window.KyivResultHold) KyivResultHold.hide();
  state = next;
  doorOpen = 0;
  drag = null;
  transferAnnounced = false;
  if (autoStart) startRound(state);
  if (layout) {
    layout = computeLayout(layout.W, layout.H, state.exitSide);
    layout._exitSide = state.exitSide;
  }
  hideOverlay();
  applyLang();
  paint();
  if (autoStart && isLineChangeNext(state)) maybeAnnounceTransfer();
}

function maybeAnnounceTransfer() {
  if (transferAnnounced || transitioning || !isLineChangeNext(state)) return;
  transferAnnounced = true;
  const L = t();
  const nextId = peekNextStationId(state);
  flashBrief(
    L.flashTransferSoonTitle(routeLabel(state.stationId)),
    L.flashTransferSoonBody(lineLabel(stationLineOf(nextId))),
    'transfer',
    1600,
  );
}

async function enterPlatformScene() {
  if (transitioning) return;
  transitioning = true;
  hideOverlay();
  const L = t();
  recordEscapeStats();
  await flashBrief(L.flashLetOff, '', '', 700);
  doorOpen = Math.max(doorOpen, 0.85);
  paint();
  await sleep(200);
  await flashBrief(L.flashPlatform, '', '', 900);
  beginState(startPlatform(state), { autoStart: true });
  doorOpen = 0.85;
  transitioning = false;
  refreshHud();
  paint();
}

async function afterBoarded() {
  if (transitioning) return;
  transitioning = true;
  hideOverlay();
  const L = t();
  const bonus = state.pendingReboardBonus || 0;
  const nextName = peekNextStationName(state, false);
  recordEscapeStats();
  await flashBrief(L.flashBonus(bonus), '', '', 900);
  beginState(continueJourney(state, Math.random, { pendingBonus: bonus }), { autoStart: true });
  scatterPieces(state);
  state.shake = Math.max(state.shake || 0, 0.9);
  paint();
  await flashBrief(L.flashShove, L.flashNext(nextName), '', 1000);
  state.shake = 0;
  transitioning = false;
  refreshHud();
  paint();
  if (isLineChangeNext(state)) maybeAnnounceTransfer();
}

async function afterMissedPlatform() {
  // Stay on the platform — train leaves; tick drives the short wait + retry
  if (transitioning) return;
  const L = t();
  doorOpen = 0;
  flashBrief(L.flashMissedPlatform, '', 'miss', 900);
  refreshHud();
  paint();
}

async function afterTrainArrived() {
  const L = t();
  doorOpen = 0.85;
  flashBrief(L.flashTrainHere, '', '', 800);
  refreshHud();
  paint();
}

async function afterSkippedStop() {
  if (transitioning) return;
  transitioning = true;
  hideOverlay();
  const L = t();
  const nextName = peekNextStationName(state, false);
  await flashBrief(L.flashSkipped, L.flashNext(nextName), '', 1000);
  beginState(continueJourney(state, Math.random, { pendingBonus: 0 }), { autoStart: true });
  transitioning = false;
  refreshHud();
  paint();
  if (isLineChangeNext(state)) maybeAnnounceTransfer();
}

function onClearedStop(res) {
  if (state.scene === 'platform' || res?.boarded) {
    afterBoarded();
    return;
  }
  const kind = clearKind(state);
  if (kind === 'letOff') {
    enterPlatformScene();
    return;
  }
  // transfer or final — plaque
  showOverlay();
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
  if (!state.started || state.over || paused || transitioning || !layout || state.blackout !== 'off') return;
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
      onClearedStop(res);
    }
  }
  refreshHud();
  paint();
}

function loop(ts) {
  const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0;
  lastTs = ts;
  if (state.started && !state.over && !paused && !transitioning) {
    const before = state.over;
    const ev = tick(state, dt);
    if (ev.blackoutStarted || ev.shuffled || ev.doorsOpened) drag = null;
    if (ev.doorsOpened) {
      doorOpen = state.scene === 'platform' ? 0.85 : 0.15;
      if (state.scene !== 'platform' && isLineChangeNext(state)) maybeAnnounceTransfer();
    }
    if (ev.missedPlatform) afterMissedPlatform();
    if (ev.trainArrived) afterTrainArrived();
    if (!before && state.over && !state.won) {
      if (ev.skippedStop) afterSkippedStop();
      else if (!ev.missedPlatform) showOverlay();
    }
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
  if (mode === 'spin') {
    spinFortuneWheel();
    return;
  }
  if (mode === 'start') {
    if (!wheelReady || !wheelOriginId || !wheelDestId) {
      spinFortuneWheel();
      return;
    }
    beginState(createGame(0, { originId: wheelOriginId, destId: wheelDestId }));
    resetWheelUi();
    return;
  }
  if (mode === 'next') beginState(continueJourney(state));
  else if (mode === 'back') beginState(reverseJourney(state));
  else {
    // New route → back to fortune wheel
    metroHoldAck = false;
    if (window.KyivResultHold) KyivResultHold.hide();
    state = createGame();
    doorOpen = 0;
    resetWheelUi();
    showOverlay();
    refreshHud();
    paint();
  }
});

els.spinAgainBtn?.addEventListener('click', () => {
  if (wheelSpinning || state.started) return;
  spinFortuneWheel();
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
  reset: () => {
    metroHoldAck = false;
    if (window.KyivResultHold) KyivResultHold.hide();
    state = createGame();
    doorOpen = 0;
    resetWheelUi();
    showOverlay();
    refreshHud();
    paint();
  },
  start: () => {
    if (wheelOriginId && wheelDestId) {
      beginState(createGame(0, { originId: wheelOriginId, destId: wheelDestId }));
    } else {
      startRound(state);
      hideOverlay();
      refreshHud();
    }
  },
  spin: () => spinFortuneWheel(),
  wheel: () => ({ originId: wheelOriginId, destId: wheelDestId, ready: wheelReady }),
  move: (id, d) => movePiece(state, id, d),
  limits: (id) => {
    const p = state.pieces.find((x) => x.id === id);
    return p ? slideLimits(state, p) : null;
  },
  hero: () => hero(state),
  atGoal: () => atJourneyGoal(state),
  hasMore: () => hasMoreStops(state),
};
