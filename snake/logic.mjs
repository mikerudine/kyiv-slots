/**
 * «Змійка світла» — classic Snake on the Tetris outage-queue schedule.
 * Pure logic, no DOM.
 *
 * Board: 24 hours × queues 1.1–5.2.
 * Background cells are power-off. The snake collects power-on blocks and grows.
 */

export const ROWS = 24;
export const COLS = 10;
export const QUEUES = ['1.1', '1.2', '2.1', '2.2', '3.1', '3.2', '4.1', '4.2', '5.1', '5.2'];

export const DIR = {
  up: { r: -1, c: 0 },
  down: { r: 1, c: 0 },
  left: { r: 0, c: -1 },
  right: { r: 0, c: 1 },
};

const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };

export const START_LEN = 3;
export const START_LIVES = 3;
export const TICK_START_MS = 210;
export const TICK_MIN_MS = 80;
export const TICK_STEP_MS = 12;
export const TICK_EVERY = 3;
export const EFFECT_MS = 10000;
export const PICKUP_KINDS = ['life', 'fast', 'slow'];
export const RESPAWN_INVULN_STEPS = 8;

export function hourLabel(row) {
  const a0 = String(row).padStart(2, '0');
  const a1 = String(row + 1).padStart(2, '0');
  return a0 + '–' + a1;
}

export function cellKey(r, c) {
  return r * COLS + c;
}

export function inBounds(r, c) {
  return r >= 0 && r < ROWS && c >= 0 && c < COLS;
}

/** Speed rises every TICK_EVERY extra tail cells. */
export function tickMs(length) {
  const grown = Math.max(0, (length | 0) - START_LEN);
  const tiers = Math.floor(grown / TICK_EVERY);
  return Math.max(TICK_MIN_MS, TICK_START_MS - tiers * TICK_STEP_MS);
}

export function currentTickMs(state) {
  let ms = tickMs(state && state.snake ? state.snake.length : START_LEN);
  if (state && state.effect === 'fast') ms = Math.max(60, Math.round(ms * 0.7));
  if (state && state.effect === 'slow') ms = Math.round(ms * 1.45);
  return ms;
}

function startSnake() {
  const midR = (ROWS / 2) | 0;
  return [
    { r: midR, c: 5 },
    { r: midR, c: 4 },
    { r: midR, c: 3 },
  ];
}

function occupied(snake, skipTail) {
  const set = new Set();
  const last = skipTail ? snake.length - 1 : snake.length;
  for (let i = 0; i < last; i++) set.add(cellKey(snake[i].r, snake[i].c));
  return set;
}

export function emptyCells(snake, extra) {
  const occ = occupied(snake, false);
  if (extra) {
    for (const cell of extra) {
      if (cell) occ.add(cellKey(cell.r, cell.c));
    }
  }
  const out = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (!occ.has(cellKey(r, c))) out.push({ r, c });
    }
  }
  return out;
}

function pickCell(cells, rng) {
  if (!cells.length) return null;
  const roll = typeof rng === 'function' ? rng() : Math.random();
  const i = Math.min(cells.length - 1, Math.max(0, Math.floor(roll * cells.length)));
  return { r: cells[i].r, c: cells[i].c };
}

export function spawnFood(state, rng) {
  const cells = emptyCells(state.snake, [state.pickup]);
  if (!cells.length) {
    state.food = null;
    return null;
  }
  state.food = pickCell(cells, rng);
  return state.food;
}

export function spawnPickup(state, rng) {
  const cells = emptyCells(state.snake, [state.food]);
  if (!cells.length) {
    state.pickup = null;
    return null;
  }
  const cell = pickCell(cells, rng);
  const kindRoll = typeof rng === 'function' ? rng() : Math.random();
  const kind = PICKUP_KINDS[Math.min(PICKUP_KINDS.length - 1, Math.max(0, Math.floor(kindRoll * PICKUP_KINDS.length)))];
  state.pickup = { kind, r: cell.r, c: cell.c };
  state.pickupAgeMs = 0;
  return state.pickup;
}

export function createGame(rng) {
  const state = {
    snake: startSnake(),
    dir: 'right',
    queue: [],
    food: null,
    pickup: null,
    pickupAgeMs: 0,
    score: 0,
    lives: START_LIVES,
    effect: null,
    effectLeftMs: 0,
    invulnSteps: 0,
    alive: true,
    won: false,
    steps: 0,
  };
  spawnFood(state, rng);
  return state;
}

export function queueTurn(state, next) {
  if (!state || !state.alive || state.won) return false;
  if (!DIR[next]) return false;
  const last = state.queue.length ? state.queue[state.queue.length - 1] : state.dir;
  if (next === last) return false;
  if (OPPOSITE[next] === last) return false;
  if (state.queue.length >= 2) return false;
  state.queue.push(next);
  return true;
}

function overlapsSnake(state, cell) {
  if (!cell) return false;
  return state.snake.some((p) => p.r === cell.r && p.c === cell.c);
}

function respawn(state, rng) {
  state.snake = startSnake();
  state.dir = 'right';
  state.queue = [];
  state.alive = true;
  state.invulnSteps = RESPAWN_INVULN_STEPS;
  if (overlapsSnake(state, state.food)) spawnFood(state, rng);
  if (overlapsSnake(state, state.pickup)) state.pickup = null;
}

function hurt(state, rng) {
  state.lives = Math.max(0, (state.lives | 0) - 1);
  if (state.lives <= 0) {
    state.alive = false;
    return state;
  }
  respawn(state, rng);
  return state;
}

function applyPickup(state, kind) {
  if (kind === 'life') {
    state.lives = (state.lives | 0) + 1;
    return;
  }
  if (kind === 'fast' || kind === 'slow') {
    state.effect = kind;
    state.effectLeftMs = EFFECT_MS;
  }
}

export function step(state, rng) {
  if (!state || !state.alive || state.won) return state;
  if (state.queue.length) state.dir = state.queue.shift();

  const d = DIR[state.dir];
  const head = state.snake[0];
  const nr = head.r + d.r;
  const nc = head.c + d.c;
  const invuln = (state.invulnSteps | 0) > 0;

  if (!inBounds(nr, nc)) {
    if (invuln) {
      state.invulnSteps -= 1;
      state.steps += 1;
      return state;
    }
    return hurt(state, rng);
  }

  const eating = !!(state.food && state.food.r === nr && state.food.c === nc);
  const body = occupied(state.snake, !eating);
  if (body.has(cellKey(nr, nc)) && !invuln) {
    return hurt(state, rng);
  }

  state.snake.unshift({ r: nr, c: nc });
  if (eating) {
    state.score += 1;
    spawnFood(state, rng);
    if (!state.food) state.won = true;
  } else {
    state.snake.pop();
  }

  if (state.pickup && state.pickup.r === nr && state.pickup.c === nc) {
    applyPickup(state, state.pickup.kind);
    state.pickup = null;
    state.pickupAgeMs = 0;
  }

  if (state.invulnSteps > 0) state.invulnSteps -= 1;
  state.steps += 1;
  return state;
}

export function cloneState(state) {
  return {
    snake: state.snake.map((p) => ({ r: p.r, c: p.c })),
    dir: state.dir,
    queue: state.queue.slice(),
    food: state.food ? { r: state.food.r, c: state.food.c } : null,
    pickup: state.pickup ? { kind: state.pickup.kind, r: state.pickup.r, c: state.pickup.c } : null,
    pickupAgeMs: state.pickupAgeMs | 0,
    score: state.score,
    lives: state.lives,
    effect: state.effect || null,
    effectLeftMs: state.effectLeftMs | 0,
    invulnSteps: state.invulnSteps | 0,
    alive: state.alive,
    won: state.won,
    steps: state.steps,
  };
}
