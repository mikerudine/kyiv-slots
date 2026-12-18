/**
 * Kyiv metro car — Rush Hour on the real Kyiv Metro map.
 * Ticket: terminal → terminal. Normal stop: exit to let passengers off, then
 * fight through the platform to reboard (bonus 5–10s next ride). Miss boarding →
 * wait ~3.5s for the next train and try again. Miss a normal stop → train continues.
 * Miss a transfer (or your terminal) → train turns around.
 * Score = seconds played (lower better), excluding ride-bonus free time.
 */

import {
  pickRandomTrip, compressPath, stationName, STATIONS, LINES, TERMINALS,
  shortestPath, isTransferHub, WHEEL_ORDER,
} from './map.mjs';

export {
  stationName, STATIONS, LINES, TERMINALS, shortestPath, isTransferHub,
  pickRandomTrip, compressPath, WHEEL_ORDER,
} from './map.mjs';

export const SIZE = 6;

/** Stops completed before post-move passenger chaos begins */
export const CHAOS_FROM_LEVEL = 2;

/** Timed event rotation */
export const EVENT_KINDS = /** @type {const} */ (['blackout', 'shake', 'brake', 'accel']);

/** Ride to the station, then a short door window to escape */
export const RIDE_SEC = 30;
export const DOORS_OPEN_SEC = 5;
/** Platform boarding window after letting passengers off */
export const PLATFORM_SEC = 20;
/** Bonus seconds granted for the next ride after a successful reboard */
export const BONUS_MIN_SEC = 5;
export const BONUS_MAX_SEC = 10;
/** Seconds until the next train after missing a boarding (depart + arrive) */
export const NEXT_TRAIN_WAIT_SEC = 3.5;
/** @deprecated kept for callers; wait time is scored live during NEXT_TRAIN_WAIT_SEC */
export const NEXT_TRAIN_PENALTY_SEC = NEXT_TRAIN_WAIT_SEC;

export function rollReboardBonus(rng = Math.random) {
  return BONUS_MIN_SEC + ((rng() * (BONUS_MAX_SEC - BONUS_MIN_SEC + 1)) | 0);
}

/** @typedef {'h'|'v'} Axis */
/** @typedef {'left'|'right'|'top'|'bottom'} ExitSide */
/** @typedef {'you'|'stand'|'sit'|'bag'|'stroller'|'couple'|'bike'} PieceKind */

/**
 * @typedef {object} Piece
 * @property {string} id
 * @property {number} r
 * @property {number} c
 * @property {number} len
 * @property {Axis} axis
 * @property {PieceKind} kind
 * @property {string} [tint]
 */

/**
 * @typedef {object} Level
 * @property {string} id
 * @property {number} timeSec
 * @property {ExitSide} exitSide
 * @property {number} exitIndex  row for left/right, col for top/bottom
 * @property {number} [blackoutEvery] seconds between chaos events (0 = none)
 * @property {Piece[]} pieces
 */

/** @typedef {'blackout'|'shake'|'brake'|'accel'} EventKind */
/** @typedef {'n'|'s'|'e'|'w'} JoltDir */

export const LEVELS = /** @type {Level[]} */ ([
  {
    // Doors RIGHT — ~6 min moves (easy Rush Hour depth)
    id: 'osokorky',
    timeSec: RIDE_SEC,
    exitSide: 'right',
    exitIndex: 2,
    blackoutEvery: 7,
    pieces: [
      { id: 'you', r: 2, c: 0, len: 2, axis: 'h', kind: 'you' },
      { id: 'a', r: 4, c: 3, len: 2, axis: 'v', kind: 'stand', tint: '#2f5d4a' },
      { id: 'b', r: 2, c: 5, len: 2, axis: 'v', kind: 'stand', tint: '#3a5c48' },
      { id: 'c', r: 1, c: 3, len: 2, axis: 'v', kind: 'bag', tint: '#8a6b2f' },
      { id: 'd', r: 2, c: 4, len: 2, axis: 'v', kind: 'stroller', tint: '#2a6f8f' },
      { id: 'e', r: 2, c: 2, len: 2, axis: 'v', kind: 'stroller', tint: '#1f6a88' },
      { id: 'f', r: 5, c: 1, len: 2, axis: 'h', kind: 'sit', tint: '#3d6b8c' },
      { id: 'g', r: 5, c: 4, len: 2, axis: 'h', kind: 'sit', tint: '#4a5568' },
      { id: 'h', r: 1, c: 0, len: 2, axis: 'h', kind: 'bag', tint: '#9a7420' },
      { id: 'i', r: 3, c: 0, len: 2, axis: 'h', kind: 'couple', tint: '#7a3e3e' },
      { id: 'j', r: 4, c: 0, len: 3, axis: 'h', kind: 'bike', tint: '#c45c26' },
      { id: 'k', r: 0, c: 3, len: 2, axis: 'h', kind: 'bag', tint: '#8a5a2b' },
    ],
  },
  {
    // Doors LEFT — ~8 min moves
    id: 'pozniaky',
    timeSec: RIDE_SEC,
    exitSide: 'left',
    exitIndex: 2,
    blackoutEvery: 6,
    pieces: [
      { id: 'you', r: 2, c: 4, len: 2, axis: 'h', kind: 'you' },
      { id: 'a', r: 3, c: 4, len: 2, axis: 'v', kind: 'stand', tint: '#2f5d4a' },
      { id: 'b', r: 2, c: 2, len: 2, axis: 'v', kind: 'stand', tint: '#3a5c48' },
      { id: 'c', r: 2, c: 1, len: 2, axis: 'v', kind: 'bag', tint: '#8a6b2f' },
      { id: 'd', r: 4, c: 3, len: 2, axis: 'v', kind: 'stroller', tint: '#2a6f8f' },
      { id: 'e', r: 2, c: 3, len: 2, axis: 'v', kind: 'stroller', tint: '#1f6a88' },
      { id: 'f', r: 5, c: 4, len: 2, axis: 'h', kind: 'sit', tint: '#3d6b8c' },
      { id: 'g', r: 5, c: 0, len: 2, axis: 'h', kind: 'sit', tint: '#4a5568' },
      { id: 'h', r: 0, c: 2, len: 2, axis: 'h', kind: 'bag', tint: '#9a7420' },
      { id: 'i', r: 1, c: 3, len: 2, axis: 'h', kind: 'couple', tint: '#7a3e3e' },
      { id: 'j', r: 2, c: 0, len: 3, axis: 'v', kind: 'bike', tint: '#2f6b4f' },
      { id: 'k', r: 0, c: 4, len: 2, axis: 'h', kind: 'bag', tint: '#8a5a2b' },
      { id: 'l', r: 1, c: 0, len: 2, axis: 'h', kind: 'couple', tint: '#6b3a4a' },
    ],
  },
  {
    // Doors BOTTOM — ~10 min moves
    id: 'khreshchatyk',
    timeSec: RIDE_SEC,
    exitSide: 'bottom',
    exitIndex: 2,
    blackoutEvery: 6,
    pieces: [
      { id: 'you', r: 1, c: 2, len: 2, axis: 'v', kind: 'you' },
      { id: 'a', r: 1, c: 3, len: 2, axis: 'v', kind: 'stand', tint: '#2f5d4a' },
      { id: 'b', r: 0, c: 5, len: 2, axis: 'v', kind: 'stand', tint: '#3a5c48' },
      { id: 'c', r: 2, c: 4, len: 2, axis: 'v', kind: 'bag', tint: '#8a6b2f' },
      { id: 'd', r: 3, c: 0, len: 2, axis: 'v', kind: 'stroller', tint: '#2a6f8f' },
      { id: 'e', r: 3, c: 3, len: 2, axis: 'v', kind: 'stroller', tint: '#1f6a88' },
      { id: 'f', r: 3, c: 1, len: 2, axis: 'h', kind: 'sit', tint: '#3d6b8c' },
      { id: 'g', r: 4, c: 1, len: 2, axis: 'h', kind: 'sit', tint: '#4a5568' },
      { id: 'h', r: 4, c: 4, len: 2, axis: 'h', kind: 'bag', tint: '#9a7420' },
      { id: 'i', r: 2, c: 0, len: 2, axis: 'h', kind: 'couple', tint: '#7a3e3e' },
      { id: 'j', r: 0, c: 2, len: 3, axis: 'h', kind: 'bike', tint: '#c45c26' },
      { id: 'k', r: 5, c: 3, len: 2, axis: 'h', kind: 'bag', tint: '#8a5a2b' },
      { id: 'l', r: 5, c: 1, len: 2, axis: 'h', kind: 'couple', tint: '#6b3a4a' },
    ],
  },
  {
    // Doors TOP — ~9 min moves; chaos-on-move starts next station
    id: 'teatralna',
    timeSec: RIDE_SEC,
    exitSide: 'top',
    exitIndex: 3,
    blackoutEvery: 5,
    pieces: [
      { id: 'you', r: 3, c: 3, len: 2, axis: 'v', kind: 'you' },
      { id: 'a', r: 0, c: 2, len: 2, axis: 'v', kind: 'stand', tint: '#2f5d4a' },
      { id: 'b', r: 1, c: 5, len: 2, axis: 'v', kind: 'stand', tint: '#3a5c48' },
      { id: 'c', r: 1, c: 0, len: 2, axis: 'v', kind: 'bag', tint: '#8a6b2f' },
      { id: 'd', r: 2, c: 2, len: 2, axis: 'v', kind: 'stroller', tint: '#2a6f8f' },
      { id: 'e', r: 4, c: 4, len: 2, axis: 'v', kind: 'stroller', tint: '#1f6a88' },
      { id: 'f', r: 3, c: 0, len: 2, axis: 'h', kind: 'sit', tint: '#3d6b8c' },
      { id: 'g', r: 2, c: 3, len: 2, axis: 'h', kind: 'sit', tint: '#4a5568' },
      { id: 'h', r: 4, c: 0, len: 2, axis: 'h', kind: 'bag', tint: '#9a7420' },
      { id: 'i', r: 3, c: 4, len: 2, axis: 'h', kind: 'couple', tint: '#7a3e3e' },
      { id: 'j', r: 5, c: 1, len: 3, axis: 'h', kind: 'bike', tint: '#c45c26' },
      { id: 'k', r: 0, c: 1, len: 3, axis: 'v', kind: 'bike', tint: '#2f6b4f' },
      { id: 'l', r: 1, c: 3, len: 2, axis: 'h', kind: 'bag', tint: '#8a5a2b' },
      { id: 'm', r: 0, c: 3, len: 2, axis: 'h', kind: 'couple', tint: '#6b3a4a' },
    ],
  },
  {
    // Doors RIGHT — ~8 min moves + passenger chaos after every move
    id: 'universytet',
    timeSec: RIDE_SEC,
    exitSide: 'right',
    exitIndex: 3,
    blackoutEvery: 5,
    pieces: [
      { id: 'you', r: 3, c: 0, len: 2, axis: 'h', kind: 'you' },
      { id: 'a', r: 2, c: 2, len: 2, axis: 'v', kind: 'stand', tint: '#2f5d4a' },
      { id: 'b', r: 3, c: 3, len: 2, axis: 'v', kind: 'stand', tint: '#3a5c48' },
      { id: 'c', r: 2, c: 5, len: 2, axis: 'v', kind: 'bag', tint: '#8a6b2f' },
      { id: 'd', r: 1, c: 1, len: 2, axis: 'v', kind: 'stroller', tint: '#2a6f8f' },
      { id: 'e', r: 0, c: 0, len: 2, axis: 'v', kind: 'stroller', tint: '#1f6a88' },
      { id: 'f', r: 5, c: 4, len: 2, axis: 'h', kind: 'sit', tint: '#3d6b8c' },
      { id: 'g', r: 5, c: 2, len: 2, axis: 'h', kind: 'sit', tint: '#4a5568' },
      { id: 'h', r: 5, c: 0, len: 2, axis: 'h', kind: 'bag', tint: '#9a7420' },
      { id: 'i', r: 0, c: 2, len: 2, axis: 'h', kind: 'couple', tint: '#7a3e3e' },
      { id: 'j', r: 4, c: 0, len: 3, axis: 'h', kind: 'bike', tint: '#c45c26' },
      { id: 'k', r: 1, c: 4, len: 3, axis: 'v', kind: 'bike', tint: '#2f6b4f' },
      { id: 'l', r: 4, c: 4, len: 2, axis: 'h', kind: 'bag', tint: '#8a5a2b' },
      { id: 'm', r: 0, c: 4, len: 2, axis: 'h', kind: 'couple', tint: '#6b3a4a' },
    ],
  },
]);

export function clonePieces(pieces) {
  return pieces.map((p) => ({ ...p }));
}

/** Puzzle template index by how far you are into the trip. */
export function puzzleIndexForStop(stopsDone, stopCount) {
  if (stopCount <= 1) return Math.min(LEVELS.length - 1, stopsDone | 0);
  const t = Math.min(1, (stopsDone | 0) / Math.max(1, stopCount - 1));
  return Math.min(LEVELS.length - 1, Math.floor(t * (LEVELS.length - 0.01)));
}

/**
 * @param {number} [levelIndex] used with `{ fixed: true }` for tests
 * @param {object} [opts]
 * @param {boolean} [opts.fixed] single-station fixture (tests)
 * @param {object} [opts.journey]
 * @param {() => number} [opts.rng]
 */
export function createGame(levelIndex = 0, opts = {}) {
  const rng = opts.rng || Math.random;

  if (opts.fixed) {
    const lvl = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, levelIndex | 0))];
    const sid = STATIONS.has(lvl.id) ? lvl.id : 'khreshchatyk';
    const journey = {
      originId: sid,
      destId: sid,
      path: [sid],
      index: 0,
      heading: 1,
      stopsDone: levelIndex | 0,
    };
    return buildState(lvl, journey, { chaosForce: (levelIndex | 0) >= CHAOS_FROM_LEVEL });
  }

  if (opts.journey) {
    const j = opts.journey;
    const puzzleIdx = opts.levelIndex != null
      ? opts.levelIndex
      : puzzleIndexForStop(j.stopsDone || 0, j.path.length);
    const lvl = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, puzzleIdx))];
    return buildState(lvl, j, {
      chaosForce: (j.stopsDone || 0) >= CHAOS_FROM_LEVEL,
    });
  }

  if (opts.originId && opts.destId && opts.originId !== opts.destId) {
    const full = shortestPath(opts.originId, opts.destId);
    if (full && full.length >= 2) {
      // Full line path — every station hop, no compression
      const path = full.filter((id, i, arr) => i === 0 || id !== arr[i - 1]);
      return createGame(0, {
        rng,
        journey: {
          originId: opts.originId,
          destId: opts.destId,
          path,
          index: 0,
          heading: 1,
          stopsDone: 0,
          scoreSec: 0,
          pendingBonus: 0,
        },
      });
    }
  }

  const trip = pickRandomTrip(rng);
  if (trip.originId === trip.destId) {
    throw new Error('pickRandomTrip returned same terminals');
  }
  // Ride every station on the real path (no compress / skip)
  const path = trip.path.filter((id, i, arr) => i === 0 || id !== arr[i - 1]);
  if (path.length < 2 || path[0] === path[path.length - 1]) {
    throw new Error('invalid trip path');
  }
  const journey = {
    originId: trip.originId,
    destId: trip.destId,
    path,
    index: 0,
    heading: 1,
    stopsDone: 0,
    scoreSec: 0,
    pendingBonus: 0,
  };
  return createGame(0, { journey, rng });
}

/** Boarding door is opposite the side you just exited the car. */
export function oppositeExitSide(side) {
  if (side === 'right') return 'left';
  if (side === 'left') return 'right';
  if (side === 'top') return 'bottom';
  if (side === 'bottom') return 'top';
  return 'left';
}

function journeyMeta(journey) {
  return {
    originId: journey.originId,
    destId: journey.destId,
    path: journey.path.slice(),
    index: journey.index,
    heading: journey.heading,
    stopsDone: journey.stopsDone || 0,
    scoreSec: journey.scoreSec || 0,
    pendingBonus: journey.pendingBonus || 0,
  };
}

function buildState(lvl, journey, { chaosForce = false } = {}) {
  const every = lvl.blackoutEvery || 0;
  const bonus = Math.max(0, journey.pendingBonus | 0);
  const ride = (lvl.timeSec || RIDE_SEC) + bonus;
  const stationId = journey.path[Math.max(0, Math.min(journey.path.length - 1, journey.index))];
  const st = STATIONS.get(stationId);
  return {
    levelIndex: LEVELS.indexOf(lvl),
    levelId: lvl.id,
    exitSide: lvl.exitSide,
    exitIndex: lvl.exitIndex,
    /** @deprecated use exitIndex — kept for older draw calls */
    exitRow: lvl.exitSide === 'left' || lvl.exitSide === 'right' ? lvl.exitIndex : 0,
    /** @type {'car'|'platform'} */
    scene: 'car',
    /** @type {'ride'|'doors'|'waitTrain'} */
    phase: 'ride',
    rideLeft: ride,
    /** Free ride time from prior reboard bonus — does not count toward score */
    rideBonusLeft: bonus,
    doorsLeft: DOORS_OPEN_SEC,
    doorsOpen: false,
    /** @type {'docked'|'depart'|'arrive'|null} platform train motion */
    trainPhase: null,
    /** 0 = at doors, 1 = fully off-screen */
    trainAnim: 0,
    timeLeft: ride,
    timeMax: ride,
    pieces: clonePieces(lvl.pieces),
    moves: 0,
    started: false,
    over: false,
    won: false,
    stationCleared: false,
    tripComplete: false,
    /** Bonus to apply after a successful platform reboard */
    pendingReboardBonus: 0,
    selectedId: null,
    blackoutEvery: every,
    nextBlackoutIn: every > 0 ? every * (0.55 + Math.random() * 0.35) : 0,
    /** @type {'off'|'out'|'shuffle'|'back'} */
    blackout: 'off',
    blackoutT: 0,
    /** @type {EventKind} */
    eventKind: 'blackout',
    eventCursor: 0,
    /** @type {JoltDir|null} */
    joltDir: null,
    shake: 0,
    chaosMode: chaosForce,
    journey: journeyMeta({ ...journey, pendingBonus: 0 }),
    stationId,
    stationLine: st ? st.line : 'm1',
  };
}

/**
 * Advance along heading. `pendingBonus` becomes free seconds on the next ride.
 */
export function continueJourney(state, rng = Math.random, opts = {}) {
  const j = state.journey;
  if (!j) return createGame(0, { rng });
  let nextIndex = j.index + j.heading;
  if (nextIndex < 0 || nextIndex >= j.path.length) {
    nextIndex = Math.max(0, Math.min(j.path.length - 1, j.index));
  }
  const pendingBonus = opts.pendingBonus != null
    ? Math.max(0, opts.pendingBonus | 0)
    : 0;
  let scoreSec = j.scoreSec || 0;
  if (opts.scorePenalty) scoreSec += Math.max(0, opts.scorePenalty);
  return createGame(0, {
    rng,
    journey: {
      ...journeyMeta(j),
      index: nextIndex,
      stopsDone: (j.stopsDone || 0) + 1,
      scoreSec,
      pendingBonus,
    },
  });
}

/** Missed a transfer/terminal — turn around. */
export function reverseJourney(state, rng = Math.random) {
  const j = state.journey;
  if (!j) return createGame(0, { rng });
  const heading = -(j.heading || 1);
  let index = j.index;
  const next = index + heading;
  if (next >= 0 && next < j.path.length) index = next;
  return createGame(0, {
    rng,
    journey: {
      ...journeyMeta(j),
      heading,
      index,
      pendingBonus: 0,
    },
  });
}

/**
 * After letting passengers off: crowded platform — reach the train doors to board.
 * Doors are on the opposite side from the car exit you just used.
 */
export function startPlatform(state, rng = Math.random) {
  const j = state.journey;
  const bonus = rollReboardBonus(rng);
  const boardSide = oppositeExitSide(state.exitSide);
  const lane = state.exitIndex | 0;
  const next = createGame(0, {
    rng,
    journey: journeyMeta({ ...j, pendingBonus: 0 }),
  });
  next.scene = 'platform';
  next.phase = 'doors';
  next.doorsOpen = true;
  next.doorsLeft = PLATFORM_SEC;
  next.timeLeft = PLATFORM_SEC;
  next.timeMax = PLATFORM_SEC;
  next.rideLeft = 0;
  next.rideBonusLeft = 0;
  next.pendingReboardBonus = bonus;
  next.started = true;
  next.over = false;
  next.won = false;
  next.stationCleared = false;
  next.tripComplete = false;
  next.moves = 0;
  next.exitSide = boardSide;
  next.exitIndex = Math.max(0, Math.min(SIZE - 1, lane));
  next.exitRow = boardSide === 'left' || boardSide === 'right' ? next.exitIndex : 0;
  next.trainPhase = 'docked';
  next.trainAnim = 0;

  // Pin YOU on the exit lane, far from the boarding doors (must push through)
  const you = next.pieces.find((p) => p.kind === 'you');
  if (you) {
    if (boardSide === 'left' || boardSide === 'right') {
      you.axis = 'h';
      you.r = next.exitIndex;
      you.c = boardSide === 'left' ? SIZE - you.len : 0;
    } else {
      you.axis = 'v';
      you.c = next.exitIndex;
      you.r = boardSide === 'top' ? SIZE - you.len : 0;
    }
  }
  scatterPieces(next, rng);
  // Re-assert opposite door after scatter (scatter keeps alignment but may drift side bias)
  next.exitSide = boardSide;
  next.exitIndex = Math.max(0, Math.min(SIZE - 1, lane));
  next.exitRow = boardSide === 'left' || boardSide === 'right' ? next.exitIndex : 0;
  next.trainPhase = 'docked';
  next.trainAnim = 0;
  return next;
}

/** Missed boarding — doors shut, train leaves; wait briefly for the next one. */
export function beginNextTrainWait(state) {
  state.phase = 'waitTrain';
  state.doorsOpen = false;
  state.doorsLeft = 0;
  state.timeLeft = NEXT_TRAIN_WAIT_SEC;
  state.timeMax = NEXT_TRAIN_WAIT_SEC;
  state.trainPhase = 'depart';
  state.trainAnim = 0;
  state.selectedId = null;
  state.over = false;
  state.won = false;
  state.failKind = 'platform';
  state.blackout = 'off';
  state.shake = 0;
  return state;
}

/** Next train at the platform — open doors and reshuffle the crowd. */
export function reopenPlatform(state, rng = Math.random) {
  const side = state.exitSide;
  const lane = state.exitIndex | 0;
  state.phase = 'doors';
  state.doorsOpen = true;
  state.doorsLeft = PLATFORM_SEC;
  state.timeLeft = PLATFORM_SEC;
  state.timeMax = PLATFORM_SEC;
  state.trainPhase = 'docked';
  state.trainAnim = 0;
  state.pendingReboardBonus = rollReboardBonus(rng);
  state.selectedId = null;
  state.over = false;
  state.won = false;
  state.failKind = undefined;
  state.stationCleared = false;
  state.started = true;

  const you = state.pieces.find((p) => p.kind === 'you');
  if (you) {
    if (side === 'left' || side === 'right') {
      you.axis = 'h';
      you.r = Math.max(0, Math.min(SIZE - 1, lane));
      you.c = side === 'left' ? SIZE - you.len : 0;
    } else {
      you.axis = 'v';
      you.c = Math.max(0, Math.min(SIZE - 1, lane));
      you.r = side === 'top' ? SIZE - you.len : 0;
    }
  }
  scatterPieces(state, rng);
  state.exitSide = side;
  state.exitIndex = Math.max(0, Math.min(SIZE - 1, lane));
  state.exitRow = side === 'left' || side === 'right' ? state.exitIndex : 0;
  state.trainPhase = 'docked';
  state.trainAnim = 0;
  return state;
}

export function journeyGoalId(state) {
  const j = state.journey;
  if (!j) return null;
  return j.heading > 0 ? j.destId : j.originId;
}

export function atJourneyGoal(state) {
  const j = state.journey;
  if (!j) return false;
  return j.path[j.index] === journeyGoalId(state);
}

export function hasMoreStops(state) {
  const j = state.journey;
  if (!j) return false;
  const next = j.index + j.heading;
  return next >= 0 && next < j.path.length && j.path[j.index] !== journeyGoalId(state);
}

/** Next station along current heading (or goal if none). */
export function peekNextStationId(state) {
  const j = state.journey;
  if (!j) return null;
  const next = j.index + j.heading;
  if (next >= 0 && next < j.path.length) return j.path[next];
  return journeyGoalId(state);
}

/** True when the next hop changes metro line (real transfer / walk). */
export function isLineChangeNext(state) {
  const cur = state.stationId;
  const next = peekNextStationId(state);
  if (!cur || !next || cur === next) return false;
  const a = STATIONS.get(cur);
  const b = STATIONS.get(next);
  return !!(a && b && a.line !== b.line);
}

/**
 * What clearing the doors means at this stop.
 * @returns {'final'|'transfer'|'letOff'}
 */
export function clearKind(state) {
  if (atJourneyGoal(state)) return 'final';
  if (isLineChangeNext(state)) return 'transfer';
  return 'letOff';
}

/**
 * What missing the door window means.
 * Only transfer / own terminal force a reverse; normal stops just continue.
 * @returns {'final'|'transfer'|'letOff'}
 */
export function missKind(state) {
  return clearKind(state);
}

export function scoreSeconds(state) {
  return Math.max(0, (state.journey && state.journey.scoreSec) || 0);
}

function addScore(state, dt) {
  if (!state.journey) return;
  const d = Math.max(0, dt);
  if (!d) return;
  state.journey.scoreSec = (state.journey.scoreSec || 0) + d;
}

/** Escape only while station doors are open (solvers pass doorsOpen: true). */
export function doorsAreOpen(state) {
  return state.doorsOpen === true;
}

export function eventsBusy(state) {
  return state.blackout !== 'off';
}

const JOLT = {
  n: { axis: 'v', sign: -1 },
  s: { axis: 'v', sign: 1 },
  w: { axis: 'h', sign: -1 },
  e: { axis: 'h', sign: 1 },
};

/** @param {EventKind} kind */
export function pickJoltDir(kind, rng = Math.random) {
  if (kind === 'brake') return 'n';
  if (kind === 'accel') return 's';
  // Shake: no shared left/right — each piece picks its own way in scatterPieces
  return null;
}

/**
 * True random scatter: every piece (incl. YOU) that can move slides a random
 * legal distance on its own axis — no shared left/right shove.
 */
export function scatterPieces(state, rng = Math.random) {
  const snapshot = clonePieces(state.pieces);
  const probeBase = { ...state, blackout: 'off', started: true, over: false, doorsOpen: false };

  for (let attempt = 0; attempt < 36; attempt++) {
    const trial = clonePieces(snapshot);
    const probe = { ...probeBase, pieces: trial };
    let movedYou = false;
    let any = false;

    // Shuffle order so collisions feel messy
    const order = trial.slice();
    for (let i = order.length - 1; i > 0; i--) {
      const j = (rng() * (i + 1)) | 0;
      [order[i], order[j]] = [order[j], order[i]];
    }

    for (const p of order) {
      const { neg, pos } = slideLimits(probe, p);
      const opts = [];
      for (let d = -neg; d <= pos; d++) if (d) opts.push(d);
      if (!opts.length) continue;
      // You almost always get yanked; others ~70%
      const force = p.kind === 'you' || rng() < 0.72;
      if (!force && p.kind !== 'you') continue;
      let d = opts[(rng() * opts.length) | 0];
      if (p.kind === 'you') {
        // Bias away from doors when possible, but still random among those
        const away = awayFromExitSign(state, p);
        const awayOpts = opts.filter((x) => Math.sign(x) === away || away === 0);
        const pool = awayOpts.length && rng() < 0.75 ? awayOpts : opts;
        d = pool[(rng() * pool.length) | 0];
        // Prefer a bigger shove for you
        const bigger = pool.filter((x) => Math.abs(x) >= Math.min(2, Math.max(...pool.map(Math.abs))));
        if (bigger.length && rng() < 0.65) d = bigger[(rng() * bigger.length) | 0];
        movedYou = true;
      }
      if (p.axis === 'h') p.c += d;
      else p.r += d;
      any = true;
    }

    const you = trial.find((p) => p.kind === 'you');
    if (!you || !heroAligned({ ...state, pieces: trial }, you)) continue;
    if (!any || stateKey(trial) === stateKey(snapshot)) continue;
    // If you couldn't move this attempt, try again (unless truly stuck)
    if (!movedYou && attempt < 24) continue;
    if (!isSolvable({ ...state, pieces: trial, doorsOpen: true })) continue;
    applyPositions(state.pieces, trial);
    state.selectedId = null;
    return { changed: true, scattered: true };
  }

  applyPositions(state.pieces, snapshot);
  return { changed: false };
}

/**
 * Directional tip (brake/accel) — still throws YOU when axis matches.
 * Keeps solvability and exit-lane alignment for the hero.
 */
export function joltPieces(state, dir, rng = Math.random) {
  if (!dir) return scatterPieces(state, rng);
  const spec = JOLT[dir];
  if (!spec) return scatterPieces(state, rng);
  const snapshot = clonePieces(state.pieces);
  const probeBase = { ...state, blackout: 'off', started: true, over: false, doorsOpen: false };

  const movable = [];
  for (const p of state.pieces) {
    if (p.axis !== spec.axis) continue;
    const { neg, pos } = slideLimits({ ...probeBase, pieces: state.pieces }, p);
    const max = spec.sign < 0 ? neg : pos;
    if (max >= 1) movable.push({ id: p.id, max, you: p.kind === 'you' });
  }
  // Pieces on the other axis still get a random nudge so it's not just one lane
  if (!movable.length) return scatterPieces(state, rng);

  for (let i = movable.length - 1; i > 0; i--) {
    const j = (rng() * (i + 1)) | 0;
    [movable[i], movable[j]] = [movable[j], movable[i]];
  }

  const youMove = movable.find((m) => m.you);
  const others = movable.filter((m) => !m.you);
  const take = Math.max(1, Math.ceil(others.length * (0.55 + rng() * 0.35)));
  /** @type {typeof movable} */
  const chosen = [];
  if (youMove) chosen.push(youMove);
  chosen.push(...others.slice(0, take));

  for (let attempt = 0; attempt < 28; attempt++) {
    const trial = clonePieces(snapshot);
    const probe = { ...probeBase, pieces: trial };
    const use = chosen.slice(0, Math.max(1, chosen.length - (attempt >> 2)));
    for (const ch of use) {
      const p = trial.find((x) => x.id === ch.id);
      if (!p) continue;
      const { neg, pos } = slideLimits(probe, p);
      const max = spec.sign < 0 ? neg : pos;
      if (max < 1) continue;
      let step = Math.min(max, 1 + ((rng() * Math.min(2, max)) | 0));
      if (p.kind === 'you') step = Math.min(max, Math.max(step, Math.min(3, max)));
      if (p.axis === 'h') p.c += spec.sign * step;
      else p.r += spec.sign * step;
    }
    // Extra: random-scatter a few cross-axis pieces so brake isn't a neat column slide
    for (const p of trial) {
      if (p.kind === 'you' || p.axis === spec.axis) continue;
      if (rng() > 0.4) continue;
      const { neg, pos } = slideLimits(probe, p);
      const opts = [];
      for (let d = -neg; d <= pos; d++) if (d) opts.push(d);
      if (!opts.length) continue;
      const d = opts[(rng() * opts.length) | 0];
      if (p.axis === 'h') p.c += d;
      else p.r += d;
    }
    const you = trial.find((p) => p.kind === 'you');
    if (!you || !heroAligned({ ...state, pieces: trial }, you)) continue;
    if (stateKey(trial) === stateKey(snapshot)) continue;
    if (!isSolvable({ ...state, pieces: trial, doorsOpen: true })) continue;
    applyPositions(state.pieces, trial);
    state.selectedId = null;
    return { changed: true };
  }

  // Fallback: full random scatter
  return scatterPieces(state, rng);
}

/** Sign that slides the hero farther from the exit opening. */
function awayFromExitSign(state, you) {
  if (!you || you.kind !== 'you') return 0;
  if (state.exitSide === 'right') return -1;
  if (state.exitSide === 'left') return 1;
  if (state.exitSide === 'bottom') return -1;
  if (state.exitSide === 'top') return 1;
  return 0;
}

/**
 * Station 5+: after each player move, one random passenger slides somewhere legal.
 */
export function passengerFidget(state, rng = Math.random) {
  if (!state.chaosMode || state.over) return { changed: false };
  const snapshot = clonePieces(state.pieces);
  const blockers = state.pieces.filter((p) => p.kind !== 'you');
  if (!blockers.length) return { changed: false };

  for (let attempt = 0; attempt < 28; attempt++) {
    const trial = clonePieces(snapshot);
    const probe = { ...state, pieces: trial, blackout: 'off', started: true, over: false };
    const p = trial.find((x) => x.id === blockers[(rng() * blockers.length) | 0].id);
    if (!p) continue;
    const { neg, pos } = slideLimits(probe, p);
    const opts = [];
    for (let d = -neg; d <= pos; d++) if (d) opts.push(d);
    if (!opts.length) continue;
    const d = opts[(rng() * opts.length) | 0];
    if (p.axis === 'h') p.c += d;
    else p.r += d;
    if (!isSolvable({ ...state, pieces: trial })) continue;
    applyPositions(state.pieces, trial);
    state.selectedId = null;
    return { changed: true, id: p.id };
  }
  return { changed: false };
}

export function cellsOf(piece) {
  const out = [];
  for (let i = 0; i < piece.len; i++) {
    const r = piece.axis === 'v' ? piece.r + i : piece.r;
    const c = piece.axis === 'h' ? piece.c + i : piece.c;
    if (r >= 0 && r < SIZE && c >= 0 && c < SIZE) out.push({ r, c });
  }
  return out;
}

export function buildOccupancy(pieces, ignoreId = null) {
  const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  for (const p of pieces) {
    if (p.id === ignoreId) continue;
    for (const { r, c } of cellsOf(p)) {
      if (r >= 0 && r < SIZE && c >= 0 && c < SIZE) grid[r][c] = p.id;
    }
  }
  return grid;
}

export function pieceAt(state, r, c) {
  const id = buildOccupancy(state.pieces)[r]?.[c];
  if (!id) return null;
  return state.pieces.find((p) => p.id === id) || null;
}

export function hero(state) {
  return state.pieces.find((p) => p.kind === 'you') || null;
}

export function heroAligned(state, piece) {
  if (!piece || piece.kind !== 'you') return false;
  const side = state.exitSide;
  if (side === 'left' || side === 'right') {
    return piece.axis === 'h' && piece.r === state.exitIndex;
  }
  return piece.axis === 'v' && piece.c === state.exitIndex;
}

export function heroEscaped(state, piece) {
  if (!heroAligned(state, piece)) return false;
  if (!doorsAreOpen(state)) return false;
  if (state.exitSide === 'right') return piece.c >= SIZE;
  if (state.exitSide === 'left') return piece.c + piece.len <= 0;
  if (state.exitSide === 'bottom') return piece.r >= SIZE;
  if (state.exitSide === 'top') return piece.r + piece.len <= 0;
  return false;
}

/**
 * How far the piece can slide along its axis.
 * Hero may leave through the matching exit side only while doors are open.
 */
export function slideLimits(state, piece) {
  const occ = buildOccupancy(state.pieces, piece.id);
  let neg = 0;
  let pos = 0;
  const canExit = heroAligned(state, piece) && doorsAreOpen(state);

  if (piece.axis === 'h') {
    for (let step = 1; ; step++) {
      const tip = piece.c - step;
      if (tip < 0) {
        if (canExit && state.exitSide === 'left' && tip > -piece.len - 1) {
          neg++;
          continue;
        }
        break;
      }
      if (occ[piece.r][tip]) break;
      neg++;
    }
    for (let step = 1; ; step++) {
      const tip = piece.c + piece.len - 1 + step;
      if (tip >= SIZE) {
        if (canExit && state.exitSide === 'right' && tip < SIZE + piece.len) {
          pos++;
          continue;
        }
        break;
      }
      if (occ[piece.r][tip]) break;
      pos++;
    }
  } else {
    for (let step = 1; ; step++) {
      const tip = piece.r - step;
      if (tip < 0) {
        if (canExit && state.exitSide === 'top' && tip > -piece.len - 1) {
          neg++;
          continue;
        }
        break;
      }
      if (occ[tip][piece.c]) break;
      neg++;
    }
    for (let step = 1; ; step++) {
      const tip = piece.r + piece.len - 1 + step;
      if (tip >= SIZE) {
        if (canExit && state.exitSide === 'bottom' && tip < SIZE + piece.len) {
          pos++;
          continue;
        }
        break;
      }
      if (occ[tip][piece.c]) break;
      pos++;
    }
  }
  return { neg, pos };
}

export function selectPiece(state, id) {
  if (state.over || !state.started || state.blackout !== 'off' || state.phase === 'waitTrain') {
    return state;
  }
  const p = state.pieces.find((x) => x.id === id);
  state.selectedId = p ? p.id : null;
  return state;
}

export function movePiece(state, id, delta) {
  if (state.over || !state.started || state.blackout !== 'off' || state.phase === 'waitTrain') {
    return { ok: false, reason: 'idle' };
  }
  const piece = state.pieces.find((p) => p.id === id);
  if (!piece) return { ok: false, reason: 'missing' };
  const d = delta | 0;
  if (!d) return { ok: false, reason: 'zero' };

  const { neg, pos } = slideLimits(state, piece);
  if (d < 0 && -d > neg) return { ok: false, reason: 'blocked' };
  if (d > 0 && d > pos) return { ok: false, reason: 'blocked' };

  if (piece.axis === 'h') piece.c += d;
  else piece.r += d;
  state.moves += 1;
  state.selectedId = piece.id;

  if (heroEscaped(state, piece)) {
    state.over = true;
    state.won = true;
    state.stationCleared = true;
    if (state.scene === 'platform') {
      state.tripComplete = false;
      return { ok: true, escaped: true, boarded: true, tripComplete: false };
    }
    state.tripComplete = atJourneyGoal(state);
    return { ok: true, escaped: true, tripComplete: state.tripComplete };
  }
  const fidget = passengerFidget(state);
  return { ok: true, escaped: false, fidget: fidget.changed };
}

export function clampDragDelta(state, piece, rawDelta) {
  const { neg, pos } = slideLimits(state, piece);
  const d = Math.round(rawDelta);
  if (d < 0) return Math.max(-neg, d);
  return Math.min(pos, d);
}

export function startRound(state) {
  if (state.over) return state;
  state.started = true;
  return state;
}

function pieceFits(piece, r, c, occ) {
  for (let i = 0; i < piece.len; i++) {
    const rr = piece.axis === 'v' ? r + i : r;
    const cc = piece.axis === 'h' ? c + i : c;
    if (rr < 0 || cc < 0 || rr >= SIZE || cc >= SIZE) return false;
    if (occ[rr][cc]) return false;
  }
  return true;
}

function stampPiece(occ, piece, r, c, id) {
  for (let i = 0; i < piece.len; i++) {
    const rr = piece.axis === 'v' ? r + i : r;
    const cc = piece.axis === 'h' ? c + i : c;
    occ[rr][cc] = id;
  }
}

function stateKey(pieces) {
  return pieces.map((p) => `${p.id}:${p.r},${p.c}`).sort().join('|');
}

function applyPositions(targetPieces, sourcePieces) {
  for (const s of sourcePieces) {
    const t = targetPieces.find((p) => p.id === s.id);
    if (t) {
      t.r = s.r;
      t.c = s.c;
    }
  }
}

/**
 * BFS: can the hero still reach the doors from this layout?
 * Used to ban blackout (and level) dead-ends.
 */
export function isSolvable(state, maxNodes = 60000) {
  const meta = {
    exitSide: state.exitSide,
    exitIndex: state.exitIndex,
    blackout: 'off',
    started: true,
    over: false,
    doorsOpen: true,
  };
  const start = clonePieces(state.pieces);
  const h0 = start.find((p) => p.kind === 'you');
  if (!h0 || !heroAligned(meta, h0)) return false;

  const seen = new Set([stateKey(start)]);
  const queue = [start];
  let nodes = 0;

  while (queue.length && nodes < maxNodes) {
    const pieces = queue.shift();
    nodes++;
    const probe = { ...meta, pieces };

    for (const p of pieces) {
      const { neg, pos } = slideLimits(probe, p);
      for (const sign of [-1, 1]) {
        const max = sign < 0 ? neg : pos;
        for (let step = 1; step <= max; step++) {
          const next = clonePieces(pieces);
          const np = next.find((x) => x.id === p.id);
          if (np.axis === 'h') np.c += sign * step;
          else np.r += sign * step;
          if (np.kind === 'you' && heroEscaped({ ...meta, pieces: next }, np)) {
            return true;
          }
          const k = stateKey(next);
          if (seen.has(k)) continue;
          seen.add(k);
          queue.push(next);
        }
      }
    }
  }
  return false;
}

function tryPlaceBlockers(you, blockers, exitSide, rng) {
  const order = blockers.slice().sort(() => rng() - 0.5);
  const occ = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  if (you) {
    for (const { r, c } of cellsOf(you)) {
      if (r >= 0 && r < SIZE && c >= 0 && c < SIZE) occ[r][c] = you.id;
    }
  }
  const placed = [];
  for (const p of order) {
    const maxR = p.axis === 'v' ? SIZE - p.len : SIZE - 1;
    const maxC = p.axis === 'h' ? SIZE - p.len : SIZE - 1;
    const candidates = [];
    for (let r = 0; r <= maxR; r++) {
      for (let c = 0; c <= maxC; c++) {
        if (pieceFits(p, r, c, occ)) candidates.push({ r, c });
      }
    }
    if (!candidates.length) return null;
    // Mild bias: prefer not sitting on the exit lane when possible
    let pool = candidates;
    if (you && (exitSide === 'left' || exitSide === 'right')) {
      const soft = candidates.filter((x) => x.r !== you.r);
      if (soft.length) pool = soft;
    } else if (you && (exitSide === 'top' || exitSide === 'bottom')) {
      const soft = candidates.filter((x) => x.c !== you.c);
      if (soft.length) pool = soft;
    }
    const pick = pool[(rng() * pool.length) | 0];
    stampPiece(occ, p, pick.r, pick.c, p.id);
    placed.push({ id: p.id, r: pick.r, c: pick.c });
  }
  return placed;
}

/**
 * Blackout: keep hero fixed, reshuffle others — but ONLY if still solvable.
 * If no safe layout found, keep the previous positions (lights flicker only).
 */
export function blackoutShuffle(state, rng = Math.random) {
  const snapshot = clonePieces(state.pieces);
  const you = hero(state);
  const blockers = state.pieces.filter((p) => p.kind !== 'you');
  const beforeKey = stateKey(state.pieces);

  for (let attempt = 0; attempt < 40; attempt++) {
    const placed = tryPlaceBlockers(you, blockers, state.exitSide, rng);
    if (!placed) continue;
    const trial = clonePieces(snapshot);
    for (const pl of placed) {
      const piece = trial.find((x) => x.id === pl.id);
      if (piece) {
        piece.r = pl.r;
        piece.c = pl.c;
      }
    }
    if (stateKey(trial) === beforeKey) continue;
    if (!isSolvable({ ...state, pieces: trial })) continue;
    applyPositions(state.pieces, trial);
    state.selectedId = null;
    return { changed: true };
  }

  // Soft fallback: axis nudges that stay solvable
  for (let attempt = 0; attempt < 30; attempt++) {
    const trial = clonePieces(snapshot);
    const probe = { ...state, pieces: trial, blackout: 'off', started: true, over: false };
    for (const p of trial) {
      if (p.kind === 'you') continue;
      const { neg, pos } = slideLimits(probe, p);
      const opts = [];
      for (let d = -neg; d <= pos; d++) if (d) opts.push(d);
      if (!opts.length) continue;
      const d = opts[(rng() * opts.length) | 0];
      if (p.axis === 'h') p.c += d;
      else p.r += d;
    }
    if (stateKey(trial) === beforeKey) continue;
    if (!isSolvable({ ...state, pieces: trial })) continue;
    applyPositions(state.pieces, trial);
    state.selectedId = null;
    return { changed: true };
  }

  // Keep layout — blackout is cosmetic this time
  applyPositions(state.pieces, snapshot);
  state.selectedId = null;
  return { changed: false };
}

function beginEvent(state) {
  const kind = EVENT_KINDS[state.eventCursor % EVENT_KINDS.length];
  state.eventCursor += 1;
  state.eventKind = kind;
  state.joltDir = kind === 'blackout' ? null : pickJoltDir(kind);
  state.blackout = 'out';
  state.blackoutT = 0;
  state.shake = kind === 'blackout' ? 0 : 0.85;
  state.selectedId = null;
}

function applyEventAction(state) {
  if (state.eventKind === 'blackout') {
    return blackoutShuffle(state);
  }
  if (state.eventKind === 'shake' || !state.joltDir) {
    return scatterPieces(state);
  }
  return joltPieces(state, state.joltDir);
}

/**
 * @returns {{ shuffled?: boolean, blackoutStarted?: boolean, eventKind?: EventKind, doorsOpened?: boolean, missedStop?: boolean, skippedStop?: boolean, missedPlatform?: boolean, trainArrived?: boolean }}
 */
export function tick(state, dtSec) {
  if (!state.started || state.over) return {};
  const out = {};
  const dt = Math.max(0, dtSec);

  // Decay screen shake
  if (state.shake > 0) {
    state.shake = Math.max(0, state.shake - dt * 1.8);
  }

  if (state.phase === 'ride') {
    // Bonus free time first — does not count toward score
    let bill = dt;
    if (state.rideBonusLeft > 0) {
      const free = Math.min(state.rideBonusLeft, bill);
      state.rideBonusLeft -= free;
      bill -= free;
    }
    if (bill > 0) addScore(state, bill);
    state.rideLeft = Math.max(0, state.rideLeft - dt);
    state.timeLeft = state.rideLeft;
    state.timeMax = Math.max(state.timeMax || RIDE_SEC, state.rideLeft);
    if (state.rideLeft <= 0) {
      state.phase = 'doors';
      state.doorsOpen = true;
      state.doorsLeft = DOORS_OPEN_SEC;
      state.timeLeft = DOORS_OPEN_SEC;
      state.timeMax = DOORS_OPEN_SEC;
      state.selectedId = null;
      out.doorsOpened = true;
    }
  } else if (state.phase === 'waitTrain') {
    addScore(state, dt);
    state.timeLeft = Math.max(0, state.timeLeft - dt);
    state.timeMax = NEXT_TRAIN_WAIT_SEC;
    const elapsed = NEXT_TRAIN_WAIT_SEC - state.timeLeft;
    const departShare = 0.42;
    if (elapsed < NEXT_TRAIN_WAIT_SEC * departShare) {
      state.trainPhase = 'depart';
      state.trainAnim = Math.min(1, elapsed / (NEXT_TRAIN_WAIT_SEC * departShare));
    } else {
      state.trainPhase = 'arrive';
      const t = (elapsed - NEXT_TRAIN_WAIT_SEC * departShare)
        / (NEXT_TRAIN_WAIT_SEC * (1 - departShare));
      state.trainAnim = Math.max(0, 1 - Math.min(1, t));
    }
    if (state.timeLeft <= 0) {
      reopenPlatform(state);
      out.trainArrived = true;
      out.doorsOpened = true;
      return out;
    }
  } else if (state.phase === 'doors') {
    if (state.scene === 'platform') {
      state.trainPhase = 'docked';
      state.trainAnim = 0;
    }
    addScore(state, dt);
    state.doorsLeft = Math.max(0, state.doorsLeft - dt);
    state.timeLeft = state.doorsLeft;
    state.timeMax = state.scene === 'platform' ? PLATFORM_SEC : DOORS_OPEN_SEC;
    if (state.doorsLeft <= 0) {
      state.timeLeft = 0;
      state.doorsOpen = false;
      state.blackout = 'off';
      state.shake = 0;
      if (state.scene === 'platform') {
        beginNextTrainWait(state);
        out.missedPlatform = true;
        return out;
      }
      const kind = missKind(state);
      if (kind === 'letOff') {
        // Ordinary stop — train just continues
        state.over = true;
        state.won = false;
        state.failKind = 'skip';
        out.skippedStop = true;
        return out;
      }
      // Transfer or own terminal — turn around
      state.over = true;
      state.won = false;
      state.failKind = 'reverse';
      out.missedStop = true;
      out.missKind = kind;
      return out;
    }
  }

  // Chaos events (during ride and the frantic door window — not while waiting for a train)
  if (state.phase === 'waitTrain') return out;
  if (state.blackout === 'off') {
    if (state.blackoutEvery > 0) {
      state.nextBlackoutIn -= dtSec;
      if (state.nextBlackoutIn <= 0) {
        beginEvent(state);
        out.blackoutStarted = true;
        out.eventKind = state.eventKind;
      }
    }
    return out;
  }

  state.blackoutT += dtSec;
  const windup = state.eventKind === 'blackout' ? 0.55 : 0.4;
  const hold = state.eventKind === 'blackout' ? 0.35 : 0.28;
  const recover = state.eventKind === 'blackout' ? 0.45 : 0.35;

  if (state.blackout === 'out' && state.blackoutT >= windup) {
    applyEventAction(state);
    state.blackout = 'shuffle';
    state.blackoutT = 0;
    if (state.eventKind !== 'blackout') state.shake = Math.max(state.shake, 0.55);
    out.shuffled = true;
    out.eventKind = state.eventKind;
  } else if (state.blackout === 'shuffle' && state.blackoutT >= hold) {
    state.blackout = 'back';
    state.blackoutT = 0;
  } else if (state.blackout === 'back' && state.blackoutT >= recover) {
    state.blackout = 'off';
    state.blackoutT = 0;
    state.joltDir = null;
    state.shake = 0;
    state.nextBlackoutIn = state.blackoutEvery * (0.65 + Math.random() * 0.55);
  }
  return out;
}

export function nextLevelIndex(state) {
  return Math.min(LEVELS.length - 1, state.levelIndex + 1);
}

/** @deprecated prefer hasMoreStops / tripComplete */
export function hasNextLevel(state) {
  if (state.journey) return hasMoreStops(state);
  return state.levelIndex < LEVELS.length - 1;
}

export function heroCanEscape(state) {
  const h = hero(state);
  if (!heroAligned(state, h)) return false;
  const { neg, pos } = slideLimits(state, h);
  if (state.exitSide === 'right') return h.c + pos >= SIZE;
  if (state.exitSide === 'left') return h.c - neg + h.len <= 0;
  if (state.exitSide === 'bottom') return h.r + pos >= SIZE;
  if (state.exitSide === 'top') return h.r - neg + h.len <= 0;
  return false;
}

export function exitLabel(side, lang) {
  const ua = { left: 'ЛІВОРУЧ', right: 'ПРАВОРУЧ', top: 'ВГОРІ', bottom: 'ВНИЗУ' };
  const en = { left: 'LEFT', right: 'RIGHT', top: 'TOP', bottom: 'BOTTOM' };
  return (lang === 'en' ? en : ua)[side] || side;
}
