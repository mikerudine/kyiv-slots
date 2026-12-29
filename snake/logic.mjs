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
export const TICK_START_MS = 210;
export const TICK_MIN_MS = 80;
export const TICK_STEP_MS = 10;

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

/** Classic snake: each extra tail cell shortens the step delay. */
export function tickMs(length) {
  const grown = Math.max(0, (length | 0) - START_LEN);
  return Math.max(TICK_MIN_MS, TICK_START_MS - grown * TICK_STEP_MS);
}

function occupied(snake, skipTail) {
  const set = new Set();
  const last = skipTail ? snake.length - 1 : snake.length;
  for (let i = 0; i < last; i++) set.add(cellKey(snake[i].r, snake[i].c));
  return set;
}

export function emptyCells(snake) {
  const occ = occupied(snake, false);
  const out = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (!occ.has(cellKey(r, c))) out.push({ r, c });
    }
  }
  return out;
}

export function spawnFood(state, rng) {
  const cells = emptyCells(state.snake);
  if (!cells.length) {
    state.food = null;
    return null;
  }
  const roll = typeof rng === 'function' ? rng() : Math.random();
  const i = Math.min(cells.length - 1, Math.max(0, Math.floor(roll * cells.length)));
  state.food = { r: cells[i].r, c: cells[i].c };
  return state.food;
}

export function createGame(rng) {
  const midR = (ROWS / 2) | 0;
  const snake = [
    { r: midR, c: 5 },
    { r: midR, c: 4 },
    { r: midR, c: 3 },
  ];
  const state = {
    snake,
    dir: 'right',
    queue: [],
    food: null,
    score: 0,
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

export function step(state, rng) {
  if (!state || !state.alive || state.won) return state;
  if (state.queue.length) state.dir = state.queue.shift();

  const d = DIR[state.dir];
  const head = state.snake[0];
  const nr = head.r + d.r;
  const nc = head.c + d.c;

  if (!inBounds(nr, nc)) {
    state.alive = false;
    return state;
  }

  const eating = !!(state.food && state.food.r === nr && state.food.c === nc);
  const body = occupied(state.snake, !eating);
  if (body.has(cellKey(nr, nc))) {
    state.alive = false;
    return state;
  }

  state.snake.unshift({ r: nr, c: nc });
  if (eating) {
    state.score += 1;
    spawnFood(state, rng);
    if (!state.food) state.won = true;
  } else {
    state.snake.pop();
  }
  state.steps += 1;
  return state;
}

export function cloneState(state) {
  return {
    snake: state.snake.map((p) => ({ r: p.r, c: p.c })),
    dir: state.dir,
    queue: state.queue.slice(),
    food: state.food ? { r: state.food.r, c: state.food.c } : null,
    score: state.score,
    alive: state.alive,
    won: state.won,
    steps: state.steps,
  };
}
