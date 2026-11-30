/**
 * Dishwasher packing — random section maze + free table (2–3 dishes).
 * Pure logic; no DOM.
 */

export const SIZE = 8;
export const TABLE_CAP = 3;
export const TABLE_DEAL = 3;
/** Buffer for dishes pulled out of the rack / parked from queue. */
export const HOLD_CAP = 2;
/** @deprecated use levelConfig(level).duration */
export const DURATION_SEC = 180;
/** @deprecated use levelConfig(level).target */
export const TARGET_ITEMS = 12;

/**
 * Progressive difficulty. Level 1 is tutorial-friendly; later levels
 * shrink time, raise the target, and tighten the maze until near-impossible.
 */
export function levelConfig(level) {
  const L = Math.max(1, level | 0);
  const t = Math.min(L - 1, 14); // progression index, soft-capped
  return {
    level: L,
    duration: Math.max(40, 180 - t * 12),
    target: Math.min(30, 10 + t * 2),
    maze: {
      minChamber: Math.max(3, 5 - Math.floor(t / 3)),
      maxDepth: Math.min(7, 3 + Math.floor(t / 2)),
      gaps: Math.max(1, 3 - Math.floor(t / 4)),
      prongs: Math.min(10, 2 + t),
      // How many dedicated large bays (pan/pot) to carve
      largeBays: t < 3 ? 2 : t < 7 ? 1 : t < 11 ? 1 : 0,
    },
    deckLoops: Math.max(5, 9 - Math.floor(t / 3)),
  };
}

/** Dish catalog: axis-aligned rectangles; rotate swaps w/h. */
export const DISHES = {
  cup:   { id: 'cup',   w: 1, h: 1, weight: 4, fill: '#7dd3fc', stroke: '#0ea5e9' },
  mug:   { id: 'mug',   w: 1, h: 1, weight: 4, fill: '#38bdf8', stroke: '#0284c7' },
  glass: { id: 'glass', w: 1, h: 2, weight: 3, fill: '#a5f3fc', stroke: '#22d3ee' },
  plate: { id: 'plate', w: 2, h: 2, weight: 3, fill: '#e2e8f0', stroke: '#94a3b8' },
  bowl:  { id: 'bowl',  w: 2, h: 2, weight: 3, fill: '#93c5fd', stroke: '#3b82f6' },
  tray:  { id: 'tray',  w: 3, h: 1, weight: 2, fill: '#cbd5e1', stroke: '#64748b' },
  pan:   { id: 'pan',   w: 3, h: 2, weight: 2, fill: '#64748b', stroke: '#334155' },
  pot:   { id: 'pot',   w: 2, h: 3, weight: 2, fill: '#475569', stroke: '#1e293b' },
};

const DISH_BAG = [];
for (const d of Object.values(DISHES)) {
  for (let i = 0; i < d.weight; i++) DISH_BAG.push(d.id);
}

let _uid = 1;
function uid() {
  return `d${_uid++}`;
}

function randInt(n) {
  return (Math.random() * n) | 0;
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    const t = arr[i];
    arr[i] = arr[j];
    arr[j] = t;
  }
  return arr;
}

/** Wall maps: hWalls[r][c] below (r,c); vWalls[r][c] right of (r,c). */
function emptyWalls(n) {
  const h = Array.from({ length: n - 1 }, () => Array(n).fill(false));
  const v = Array.from({ length: n }, () => Array(n - 1).fill(false));
  return { hWalls: h, vWalls: v };
}

/** Unique footprints every dish type needs (incl. rotations). */
export function requiredFootprints() {
  const seen = new Set();
  const out = [];
  for (const d of Object.values(DISHES)) {
    for (const rot of [0, 1]) {
      const w = rot ? d.h : d.w;
      const h = rot ? d.w : d.h;
      const key = `${w}x${h}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ w, h });
    }
  }
  // Largest first — carve big bays before small ones
  out.sort((a, b) => b.w * b.h - a.w * a.h);
  return out;
}

/** True if w×h rectangle at (row,col) has no internal walls. */
export function rectClearOfWalls(maze, row, col, w, h) {
  if (row < 0 || col < 0 || row + h > SIZE || col + w > SIZE) return false;
  for (let dr = 0; dr < h; dr++) {
    for (let dc = 0; dc < w - 1; dc++) {
      if (wallBetween(maze, row + dr, col + dc, row + dr, col + dc + 1)) return false;
    }
  }
  for (let dc = 0; dc < w; dc++) {
    for (let dr = 0; dr < h - 1; dr++) {
      if (wallBetween(maze, row + dr, col + dc, row + dr + 1, col + dc)) return false;
    }
  }
  return true;
}

export function findOpenRect(maze, w, h) {
  for (let r = 0; r <= SIZE - h; r++) {
    for (let c = 0; c <= SIZE - w; c++) {
      if (rectClearOfWalls(maze, r, c, w, h)) return { r, c };
    }
  }
  return null;
}

/** Remove every internal wall inside [row,col]..[row+h,col+w]. */
export function carveOpenRect(maze, row, col, w, h) {
  for (let dr = 0; dr < h; dr++) {
    for (let dc = 0; dc < w - 1; dc++) {
      maze.vWalls[row + dr][col + dc] = false;
    }
  }
  for (let dc = 0; dc < w; dc++) {
    for (let dr = 0; dr < h - 1; dr++) {
      maze.hWalls[row + dr][col + dc] = false;
    }
  }
}

/** Every dish type must fit somewhere on an empty rack. */
export function mazeSupportsAllDishes(maze) {
  for (const typeId of Object.keys(DISHES)) {
    let ok = false;
    for (let rot = 0; rot < 4 && !ok; rot++) {
      const { w, h } = dimsFor(typeId, rot);
      if (findOpenRect(maze, w, h)) ok = true;
    }
    if (!ok) return false;
  }
  return true;
}

/**
 * Carve open rectangles until every required footprint fits.
 * `largeBays` controls how many dedicated pan/pot corners to pre-carve.
 */
export function ensureDishBays(maze, opts = {}) {
  const largeBays = opts.largeBays == null ? 2 : opts.largeBays;
  const bays = [];
  const corners = (w, h) => [
    [0, 0],
    [0, SIZE - w],
    [SIZE - h, 0],
    [SIZE - h, SIZE - w],
  ];

  for (const { w, h } of requiredFootprints()) {
    if (w * h >= 6 && largeBays > 0) {
      const spots = corners(w, h);
      const i0 = randInt(spots.length);
      const idxs = largeBays >= 2
        ? [i0, (i0 + 2) % spots.length]
        : [i0];
      for (const i of idxs) {
        const [r, c] = spots[i];
        carveOpenRect(maze, r, c, w, h);
        bays.push({ r, c, w, h });
      }
    }

    let guard = 0;
    while (!findOpenRect(maze, w, h) && guard++ < 24) {
      const r = randInt(SIZE - h + 1);
      const c = randInt(SIZE - w + 1);
      carveOpenRect(maze, r, c, w, h);
      bays.push({ r, c, w, h });
    }
  }
  return bays;
}

/**
 * Recursive division maze. `opts` from levelConfig().maze tightens walls
 * while still guaranteeing each dish type can land on an empty rack.
 */
export function generateMaze(n = SIZE, opts = {}) {
  const minChamber = opts.minChamber ?? 5;
  const maxDepth = opts.maxDepth ?? 3;
  const gapCount = opts.gaps ?? 3;
  const prongCount = opts.prongs ?? 2;
  const largeBays = opts.largeBays == null ? 2 : opts.largeBays;

  const { hWalls, vWalls } = emptyWalls(n);
  const maze = { hWalls, vWalls };

  function divide(r0, c0, r1, c1, depth) {
    const h = r1 - r0 + 1;
    const w = c1 - c0 + 1;
    if (h < minChamber && w < minChamber) return;
    if (depth > maxDepth) return;

    const horiz = h > w ? true : w > h ? false : Math.random() < 0.5;
    const canH = h >= minChamber;
    const canV = w >= minChamber;

    if (horiz && canH) {
      const wr = r0 + 1 + randInt(Math.max(1, h - 3));
      const gaps = new Set();
      for (let g = 0; g < gapCount; g++) gaps.add(c0 + randInt(w));
      for (let c = c0; c <= c1; c++) {
        if (!gaps.has(c)) hWalls[wr][c] = true;
      }
      divide(r0, c0, wr, c1, depth + 1);
      divide(wr + 1, c0, r1, c1, depth + 1);
    } else if (!horiz && canV) {
      const wc = c0 + 1 + randInt(Math.max(1, w - 3));
      const gaps = new Set();
      for (let g = 0; g < gapCount; g++) gaps.add(r0 + randInt(h));
      for (let r = r0; r <= r1; r++) {
        if (!gaps.has(r)) vWalls[r][wc] = true;
      }
      divide(r0, c0, r1, wc, depth + 1);
      divide(r0, wc + 1, r1, c1, depth + 1);
    }
  }

  divide(0, 0, n - 1, n - 1, 0);

  for (let k = 0; k < prongCount; k++) {
    const hr = randInt(n - 1);
    const hc = randInt(n);
    const vr = randInt(n);
    const vc = randInt(n - 1);
    const wasH = hWalls[hr][hc];
    const wasV = vWalls[vr][vc];
    if (Math.random() < 0.5) hWalls[hr][hc] = true;
    else vWalls[vr][vc] = true;
    ensureDishBays(maze, { largeBays });
    if (!mazeSupportsAllDishes(maze)) {
      hWalls[hr][hc] = wasH;
      vWalls[vr][vc] = wasV;
    }
  }

  maze.bays = ensureDishBays(maze, { largeBays });
  if (!mazeSupportsAllDishes(maze)) {
    for (const [r, c] of [[0, 0], [0, 5], [5, 0], [5, 5]]) {
      carveOpenRect(maze, r, c, 3, 3);
    }
    maze.bays = ensureDishBays(maze, { largeBays: Math.max(1, largeBays) });
  }
  return maze;
}

export function dimsFor(typeId, rot) {
  const d = DISHES[typeId];
  const r = ((rot % 4) + 4) % 4;
  if (r % 2 === 0) return { w: d.w, h: d.h };
  return { w: d.h, h: d.w };
}

export function cellsFor(typeId, row, col, rot) {
  const { w, h } = dimsFor(typeId, rot);
  const cells = [];
  for (let dr = 0; dr < h; dr++) {
    for (let dc = 0; dc < w; dc++) {
      cells.push({ r: row + dr, c: col + dc });
    }
  }
  return cells;
}

function wallBetween(maze, r0, c0, r1, c1) {
  if (r0 === r1 && Math.abs(c0 - c1) === 1) {
    const c = Math.min(c0, c1);
    return maze.vWalls[r0][c];
  }
  if (c0 === c1 && Math.abs(r0 - r1) === 1) {
    const r = Math.min(r0, r1);
    return maze.hWalls[r][c0];
  }
  return true;
}

/** Rectangle must not cross a wall edge inside its footprint. */
export function footprintClearOfWalls(maze, typeId, row, col, rot) {
  const { w, h } = dimsFor(typeId, rot);
  return rectClearOfWalls(maze, row, col, w, h);
}

export function canPlace(state, typeId, row, col, rot, ignoreId = null) {
  if (!footprintClearOfWalls(state.maze, typeId, row, col, rot)) return false;
  const cells = cellsFor(typeId, row, col, rot);
  for (const { r, c } of cells) {
    const occ = state.occ[r][c];
    if (occ && occ !== ignoreId) return false;
  }
  return true;
}

function rebuildOcc(state) {
  const occ = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  for (const p of state.placed) {
    for (const { r, c } of cellsFor(p.typeId, p.row, p.col, p.rot)) {
      occ[r][c] = p.id;
    }
  }
  state.occ = occ;
}

function drawOne(state) {
  if (!state.deck.length) return null;
  const typeId = state.deck.pop();
  return { id: uid(), typeId, rot: 0 };
}

function refillTable(state) {
  while (state.table.length < TABLE_CAP && state.deck.length) {
    const d = drawOne(state);
    if (d) state.table.push(d);
  }
}

function makeDeck(loops = 8) {
  const bag = [];
  for (let i = 0; i < loops; i++) bag.push(...DISH_BAG);
  return shuffle(bag);
}

/**
 * @param {number|object} levelOrMaze level number, or legacy maze object
 * @param {number} [level] when first arg is a maze
 */
export function createGame(levelOrMaze = 1, level) {
  _uid = 1;
  let cfg;
  let maze;
  if (typeof levelOrMaze === 'number') {
    cfg = levelConfig(levelOrMaze);
    maze = generateMaze(SIZE, cfg.maze);
  } else if (levelOrMaze && levelOrMaze.hWalls) {
    cfg = levelConfig(level || 1);
    maze = levelOrMaze;
  } else {
    cfg = levelConfig(1);
    maze = generateMaze(SIZE, cfg.maze);
  }
  const state = {
    maze,
    deck: makeDeck(cfg.deckLoops),
    table: [],
    hold: [],
    placed: [],
    occ: Array.from({ length: SIZE }, () => Array(SIZE).fill(null)),
    selectedTableId: null,
    selectedHoldId: null,
    selectedPlacedId: null,
    moves: 0,
    started: false,
    over: false,
    level: cfg.level,
    duration: cfg.duration,
    target: cfg.target,
    timeLeft: cfg.duration,
  };
  refillTable(state);
  while (state.table.length < TABLE_DEAL && state.deck.length) {
    state.table.push(drawOne(state));
  }
  return state;
}

export function selectTable(state, id) {
  if (state.over) return state;
  state.selectedTableId = id;
  state.selectedHoldId = null;
  state.selectedPlacedId = null;
  return state;
}

export function selectHold(state, id) {
  if (state.over) return state;
  state.selectedHoldId = id;
  state.selectedTableId = null;
  state.selectedPlacedId = null;
  return state;
}

export function selectPlaced(state, id) {
  if (state.over) return state;
  state.selectedPlacedId = id;
  state.selectedTableId = null;
  state.selectedHoldId = null;
  return state;
}

export function clearSelection(state) {
  state.selectedTableId = null;
  state.selectedHoldId = null;
  state.selectedPlacedId = null;
  return state;
}

export function rotateSelected(state) {
  if (state.over) return state;
  if (state.selectedTableId) {
    const t = state.table.find((x) => x.id === state.selectedTableId);
    if (t) t.rot = (t.rot + 1) % 4;
    return state;
  }
  if (state.selectedHoldId) {
    const h = state.hold.find((x) => x.id === state.selectedHoldId);
    if (h) h.rot = (h.rot + 1) % 4;
    return state;
  }
  if (state.selectedPlacedId) {
    const p = state.placed.find((x) => x.id === state.selectedPlacedId);
    if (!p) return state;
    const next = (p.rot + 1) % 4;
    if (canPlace(state, p.typeId, p.row, p.col, next, p.id)) {
      p.rot = next;
      rebuildOcc(state);
      state.moves += 1;
    }
  }
  return state;
}

function commitFromHand(state, dish, row, col, from) {
  if (!canPlace(state, dish.typeId, row, col, dish.rot)) {
    return { ok: false, reason: 'blocked' };
  }
  if (from === 'table') {
    const idx = state.table.findIndex((x) => x.id === dish.id);
    if (idx < 0) return { ok: false, reason: 'noselect' };
    state.table.splice(idx, 1);
  } else if (from === 'hold') {
    const idx = state.hold.findIndex((x) => x.id === dish.id);
    if (idx < 0) return { ok: false, reason: 'noselect' };
    state.hold.splice(idx, 1);
  }
  state.placed.push({
    id: dish.id,
    typeId: dish.typeId,
    row,
    col,
    rot: dish.rot,
  });
  rebuildOcc(state);
  state.moves += 1;
  state.selectedTableId = null;
  state.selectedHoldId = null;
  if (from === 'table') {
    refillTable(state);
    if (state.table.length < 2) refillTable(state);
  }
  return { ok: true };
}

/** Place selected table/hold dish, or move selected placed dish, onto (row,col). */
export function placeAt(state, row, col) {
  if (state.over) return { ok: false, reason: 'over' };

  if (state.selectedTableId) {
    const dish = state.table.find((x) => x.id === state.selectedTableId);
    if (!dish) return { ok: false, reason: 'noselect' };
    return commitFromHand(state, dish, row, col, 'table');
  }

  if (state.selectedHoldId) {
    const dish = state.hold.find((x) => x.id === state.selectedHoldId);
    if (!dish) return { ok: false, reason: 'noselect' };
    return commitFromHand(state, dish, row, col, 'hold');
  }

  if (state.selectedPlacedId) {
    const p = state.placed.find((x) => x.id === state.selectedPlacedId);
    if (!p) return { ok: false, reason: 'noselect' };
    if (!canPlace(state, p.typeId, row, col, p.rot, p.id)) {
      return { ok: false, reason: 'blocked' };
    }
    p.row = row;
    p.col = col;
    rebuildOcc(state);
    state.moves += 1;
    return { ok: true };
  }

  return { ok: false, reason: 'noselect' };
}

/**
 * Pull a placed dish onto the hold buffer (max HOLD_CAP).
 * Independent of the deal table — this is the deadlock escape.
 */
export function pickUp(state, id) {
  if (state.over) return { ok: false };
  if (state.hold.length >= HOLD_CAP) return { ok: false, reason: 'hold_full' };
  const idx = state.placed.findIndex((x) => x.id === id);
  if (idx < 0) return { ok: false };
  const p = state.placed.splice(idx, 1)[0];
  state.hold.push({ id: p.id, typeId: p.typeId, rot: p.rot });
  rebuildOcc(state);
  state.moves += 1;
  state.selectedPlacedId = null;
  state.selectedTableId = null;
  state.selectedHoldId = p.id;
  return { ok: true };
}

/** Park a queue (table) dish onto the hold / викладка. */
export function moveTableToHold(state, id) {
  if (state.over) return { ok: false };
  if (state.hold.length >= HOLD_CAP) return { ok: false, reason: 'hold_full' };
  const idx = state.table.findIndex((x) => x.id === id);
  if (idx < 0) return { ok: false, reason: 'noselect' };
  const dish = state.table.splice(idx, 1)[0];
  state.hold.push(dish);
  state.moves += 1;
  state.selectedTableId = null;
  state.selectedHoldId = dish.id;
  refillTable(state);
  if (state.table.length < 2) refillTable(state);
  return { ok: true };
}

export function tick(state, dtSec) {
  if (!state.started || state.over) return state;
  state.timeLeft = Math.max(0, state.timeLeft - dtSec);
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    state.over = true;
  }
  return state;
}

/** Player hits «Запуск» — end the round now (win if target met). */
export function finishRound(state) {
  if (!state.started || state.over) return { ok: false };
  state.over = true;
  state.finishedEarly = true;
  return { ok: true };
}

export function filledCells(state) {
  let n = 0;
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) if (state.occ[r][c]) n++;
  }
  return n;
}

export function scoreOf(state) {
  const items = state.placed.length;
  const density = filledCells(state) / (SIZE * SIZE);
  const densityBonus = Math.round(density * 40);
  const waste = Math.max(0, state.moves - items) * 1;
  return Math.max(0, items * 10 + densityBonus - waste);
}

export function outcomeOf(state) {
  const items = state.placed.length;
  const score = scoreOf(state);
  const target = state.target || TARGET_ITEMS;
  const win = items >= target;
  return {
    items,
    score,
    win,
    target,
    level: state.level || 1,
    density: filledCells(state) / (SIZE * SIZE),
  };
}
