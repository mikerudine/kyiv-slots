/**
 * «Диспетчерська» — balance house lights after air-raid hits.
 * Pure logic, no DOM.
 *
 * 4 plants → 3 distributors → 6 houses.
 * Plants and houses keep one cable each; the player retargets those cables.
 * Houses are never damaged. Waves hit plants, then distributors.
 */

export const PLANTS = 4;
export const DISTS = 3;
export const HOUSES = 6;
export const PLANT_FULL = 6;
export const SPREAD_OK = 1;

export const WAVES = [
  { id: 'plants', plants: [0, 3, 6, 6], dists: [true, true, true] },
  { id: 'dists', plants: [0, 3, 6, 6], dists: [false, true, true] },
  { id: 'combo', plants: [0, 3, 3, 6], dists: [false, true, true] },
];

export function cloneState(state) {
  return {
    plantOut: state.plantOut.slice(),
    distOn: state.distOn.slice(),
    plantTo: state.plantTo.slice(),
    houseTo: state.houseTo.slice(),
    wave: state.wave | 0,
    phase: state.phase,
    seed: state.seed >>> 0,
  };
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createGame(seed) {
  const s = (seed == null ? (Math.random() * 0x100000000) : seed) >>> 0;
  return {
    plantOut: [PLANT_FULL, PLANT_FULL, PLANT_FULL, PLANT_FULL],
    distOn: [true, true, true],
    plantTo: [0, 0, 1, 1],
    houseTo: [0, 0, 0, 1, 1, 1],
    wave: 0,
    phase: 'calm',
    seed: s,
  };
}

export function rngFor(state) {
  return mulberry32(state.seed || 1);
}

export function liveDists(state) {
  const out = [];
  for (let d = 0; d < DISTS; d++) if (state.distOn[d]) out.push(d);
  return out;
}

export function compute(state) {
  const distIn = [0, 0, 0];
  const distHouses = [0, 0, 0];
  for (let p = 0; p < PLANTS; p++) {
    const d = state.plantTo[p];
    if (d >= 0 && d < DISTS && state.distOn[d]) distIn[d] += state.plantOut[p];
  }
  for (let h = 0; h < HOUSES; h++) {
    const d = state.houseTo[h];
    if (d >= 0 && d < DISTS && state.distOn[d]) distHouses[d] += 1;
  }
  const houseLight = [];
  for (let h = 0; h < HOUSES; h++) {
    const d = state.houseTo[h];
    if (d < 0 || d >= DISTS || !state.distOn[d] || distHouses[d] === 0) {
      houseLight.push(0);
    } else {
      houseLight.push(distIn[d] / distHouses[d]);
    }
  }
  const min = Math.min(...houseLight);
  const max = Math.max(...houseLight);
  const total = houseLight.reduce((a, b) => a + b, 0);
  return {
    distIn,
    distHouses,
    houseLight,
    min,
    max,
    spread: max - min,
    total,
    plantTotal: state.plantOut.reduce((a, b) => a + b, 0),
  };
}

export function isBalanced(state) {
  const c = compute(state);
  if (c.plantTotal <= 0) return false;
  if (c.houseLight.some((v) => v <= 0)) return false;
  return c.spread <= SPREAD_OK + 1e-9;
}

export function setPlantDist(state, plant, dist) {
  if (plant < 0 || plant >= PLANTS) return false;
  if (dist < 0 || dist >= DISTS || !state.distOn[dist]) return false;
  state.plantTo[plant] = dist;
  return true;
}

export function setHouseDist(state, house, dist) {
  if (house < 0 || house >= HOUSES) return false;
  if (dist < 0 || dist >= DISTS || !state.distOn[dist]) return false;
  state.houseTo[house] = dist;
  return true;
}

export function applyWave(state, waveIndex) {
  const wave = WAVES[waveIndex];
  if (!wave) return false;
  state.plantOut = wave.plants.slice();
  state.distOn = wave.dists.slice();
  state.wave = waveIndex + 1;
  state.phase = 'repair';
  for (let p = 0; p < PLANTS; p++) {
    if (!state.distOn[state.plantTo[p]]) {
      const live = liveDists(state);
      if (live.length) state.plantTo[p] = live[0];
    }
  }
  return true;
}

export function startAlarm(state) {
  if (state.phase !== 'calm') return false;
  return applyWave(state, 0);
}

export function advanceWave(state) {
  if (state.phase !== 'repair' || !isBalanced(state)) return false;
  if (state.wave >= WAVES.length) {
    state.phase = 'won';
    return true;
  }
  return applyWave(state, state.wave);
}

function forEachAssignment(live, visit) {
  const n = live.length;
  if (!n) return false;
  const plantTo = [0, 0, 0, 0];
  const houseTo = [0, 0, 0, 0, 0, 0];
  const plantMax = n ** PLANTS;
  const houseMax = n ** HOUSES;
  for (let pc = 0; pc < plantMax; pc++) {
    let x = pc;
    for (let p = 0; p < PLANTS; p++) {
      plantTo[p] = live[x % n];
      x = (x / n) | 0;
    }
    for (let hc = 0; hc < houseMax; hc++) {
      let y = hc;
      for (let h = 0; h < HOUSES; h++) {
        houseTo[h] = live[y % n];
        y = (y / n) | 0;
      }
      if (visit(plantTo, houseTo)) return true;
    }
  }
  return false;
}

export function findSolution(state) {
  const live = liveDists(state);
  let found = null;
  forEachAssignment(live, (plantTo, houseTo) => {
    const probe = cloneState(state);
    probe.plantTo = plantTo.slice();
    probe.houseTo = houseTo.slice();
    if (isBalanced(probe)) {
      found = { plantTo: plantTo.slice(), houseTo: houseTo.slice(), lights: compute(probe).houseLight };
      return true;
    }
    return false;
  });
  return found;
}

export function waveIsSolvable(waveIndex) {
  const state = createGame(1);
  applyWave(state, waveIndex);
  return !!findSolution(state);
}
