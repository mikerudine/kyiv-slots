/**
 * «Диспетчерська» — one district, one night, then the next district.
 * Pure logic, no DOM.
 *
 * Plants 2–4, distributors 2–4, houses 4–6. The player retargets cables.
 * While two or more distributors are live, none of them may take every live
 * plant or every house, and incoming power above the distributor limit is an overload.
 * Houses are never damaged.
 */

export const PLANT_FULL = 6;
export const PLANT_HALF = 3;
export const SHARE_OK = 10;
export const HOUSE_KINDS = ['house', 'block', 'tower'];
export const HOUSE_NORM = { house: 2, block: 4, tower: 6 };

export function houseNorm(kind) {
  return HOUSE_NORM[kind] || HOUSE_NORM.house;
}

export function cloneState(state) {
  return {
    plantOut: state.plantOut.slice(),
    distOn: state.distOn.slice(),
    plantTo: state.plantTo.slice(),
    houseTo: state.houseTo.slice(),
    houseKind: state.houseKind.slice(),
    level: state.level | 0,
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

export function rngFor(state) {
  return mulberry32(state.seed || 1);
}

function randInt(rng, lo, hi) {
  return lo + Math.floor(rng() * (hi - lo + 1));
}

export function liveDists(state) {
  const out = [];
  for (let d = 0; d < state.distOn.length; d++) if (state.distOn[d]) out.push(d);
  return out;
}

export function cableCount(state, dist) {
  let n = 0;
  for (let p = 0; p < state.plantTo.length; p++) if (state.plantTo[p] === dist) n += 1;
  for (let h = 0; h < state.houseTo.length; h++) if (state.houseTo[h] === dist) n += 1;
  return n;
}

export function powerLimit(state) {
  const live = liveDists(state).length;
  const liveOuts = state.plantOut.filter((v) => v > 0);
  const total = state.plantOut.reduce((a, b) => a + b, 0);
  if (live <= 1 || liveOuts.length <= 1) return Math.max(total, PLANT_FULL);
  const maxPlant = Math.max(...liveOuts);
  const minPlant = Math.min(...liveOuts);
  const slots = Math.ceil(liveOuts.length / live);
  const fair = Math.ceil(total / live);
  const splitCap = total - minPlant;
  return Math.min(splitCap, Math.max(maxPlant * slots, fair + PLANT_HALF, maxPlant));
}

export function houseLimit(state) {
  const live = liveDists(state).length;
  const houses = state.houseTo.length;
  if (live <= 1) return houses;
  return Math.max(1, houses - 1);
}

export function distPower(state, dist) {
  let sum = 0;
  for (let p = 0; p < state.plantTo.length; p++) {
    if (state.plantTo[p] === dist) sum += state.plantOut[p];
  }
  return sum;
}

export function distHouseCount(state, dist) {
  let n = 0;
  for (let h = 0; h < state.houseTo.length; h++) if (state.houseTo[h] === dist) n += 1;
  return n;
}

export function isOverloaded(state, dist) {
  if (!state.distOn[dist]) return false;
  return distPower(state, dist) > powerLimit(state) || distHouseCount(state, dist) > houseLimit(state);
}

export function withinLimit(state) {
  for (const d of liveDists(state)) {
    if (isOverloaded(state, d)) return false;
  }
  return true;
}

export function compute(state) {
  const distN = state.distOn.length;
  const distIn = Array(distN).fill(0);
  const distHouses = Array(distN).fill(0);
  const distDemand = Array(distN).fill(0);
  const distCables = Array(distN).fill(0);
  for (let p = 0; p < state.plantOut.length; p++) {
    const d = state.plantTo[p];
    if (d >= 0 && d < distN) {
      distCables[d] += 1;
      if (state.distOn[d]) distIn[d] += state.plantOut[p];
    }
  }
  for (let h = 0; h < state.houseTo.length; h++) {
    const d = state.houseTo[h];
    if (d >= 0 && d < distN) {
      distCables[d] += 1;
      if (state.distOn[d]) {
        distHouses[d] += 1;
        distDemand[d] += houseNorm(state.houseKind[h]);
      }
    }
  }
  const houseLight = [];
  const houseShare = [];
  for (let h = 0; h < state.houseTo.length; h++) {
    const d = state.houseTo[h];
    const norm = houseNorm(state.houseKind[h]);
    if (d < 0 || d >= distN || !state.distOn[d] || distDemand[d] <= 0) {
      houseLight.push(0);
      houseShare.push(0);
    } else {
      const share = (distIn[d] / distDemand[d]) * 100;
      houseShare.push(share);
      houseLight.push(norm * share / 100);
    }
  }
  const shown = houseShare.map((v) => Math.round(v));
  const min = Math.min(...shown);
  const max = Math.max(...shown);
  const distOver = state.distOn.map((on, d) => on && (distIn[d] > powerLimit(state) || distHouses[d] > houseLimit(state)));
  return {
    distIn,
    distHouses,
    distDemand,
    distCables,
    distOver,
    houseLight,
    houseShare: shown,
    min,
    max,
    spread: max - min,
    plantTotal: state.plantOut.reduce((a, b) => a + b, 0),
    powerLimit: powerLimit(state),
    houseLimit: houseLimit(state),
  };
}

export function isBalanced(state) {
  const c = compute(state);
  if (c.plantTotal <= 0) return false;
  if (!withinLimit(state)) return false;
  if (c.houseShare.some((v) => v <= 0)) return false;
  return c.spread <= SHARE_OK;
}

function liveDist(state, dist) {
  return dist >= 0 && dist < state.distOn.length && state.distOn[dist];
}

export function setPlantDist(state, plant, dist) {
  if (plant < 0 || plant >= state.plantTo.length) return false;
  if (!liveDist(state, dist)) return false;
  if (state.plantTo[plant] === dist) return true;
  if (distPower(state, dist) + state.plantOut[plant] > powerLimit(state)) return false;
  state.plantTo[plant] = dist;
  return true;
}

export function setHouseDist(state, house, dist) {
  if (house < 0 || house >= state.houseTo.length) return false;
  if (!liveDist(state, dist)) return false;
  if (state.houseTo[house] === dist) return true;
  if (distHouseCount(state, dist) + 1 > houseLimit(state)) return false;
  state.houseTo[house] = dist;
  return true;
}

function forEachAssignment(state, visit) {
  const live = liveDists(state);
  if (!live.length) return false;
  const pCap = powerLimit(state);
  const hCap = houseLimit(state);
  const plantN = state.plantTo.length;
  const houseN = state.houseTo.length;
  const plantTo = Array(plantN);
  const houseTo = Array(houseN);
  const power = Array(state.distOn.length).fill(0);
  const housed = Array(state.distOn.length).fill(0);

  function placeHouse(h) {
    if (h === houseN) return visit(plantTo, houseTo);
    for (let i = 0; i < live.length; i++) {
      const d = live[i];
      if (housed[d] >= hCap) continue;
      houseTo[h] = d;
      housed[d] += 1;
      if (placeHouse(h + 1)) return true;
      housed[d] -= 1;
    }
    return false;
  }

  function placePlant(p) {
    if (p === plantN) return placeHouse(0);
    for (let i = 0; i < live.length; i++) {
      const d = live[i];
      if (power[d] + state.plantOut[p] > pCap) continue;
      plantTo[p] = d;
      power[d] += state.plantOut[p];
      if (placePlant(p + 1)) return true;
      power[d] -= state.plantOut[p];
    }
    return false;
  }

  return placePlant(0);
}

function housesSpread(state) {
  return new Set(state.houseTo).size >= 2;
}

export function findSolution(state, pred, best = false) {
  let found = null;
  forEachAssignment(state, (plantTo, houseTo) => {
    const probe = cloneState(state);
    probe.plantTo = plantTo.slice();
    probe.houseTo = houseTo.slice();
    if (!isBalanced(probe)) return false;
    if (pred && !pred(probe)) return false;
    const shares = compute(probe).houseShare;
    const min = Math.min(...shares);
    if (!found || (best && min > found.min)) {
      found = { plantTo: plantTo.slice(), houseTo: houseTo.slice(), shares, min };
    }
    return !best;
  });
  return found;
}

function pickKinds(rng, houseN) {
  const kinds = [];
  for (let i = 0; i < houseN; i++) kinds.push(HOUSE_KINDS[randInt(rng, 0, HOUSE_KINDS.length - 1)]);
  if (houseN >= 3) {
    for (let k = 0; k < HOUSE_KINDS.length; k++) {
      if (!kinds.includes(HOUSE_KINDS[k])) kinds[k] = HOUSE_KINDS[k];
    }
  }
  return kinds;
}

function blankDistrict(rng, seed, level) {
  const plantN = randInt(rng, 2, 4);
  const distN = randInt(rng, 2, 4);
  const houseN = randInt(rng, 4, 6);
  return {
    plantOut: Array(plantN).fill(PLANT_FULL),
    distOn: Array(distN).fill(true),
    plantTo: Array(plantN).fill(0),
    houseTo: Array(houseN).fill(0),
    houseKind: pickKinds(rng, houseN),
    level,
    phase: 'calm',
    seed: seed >>> 0,
  };
}

function fallbackDistrict(seed, level) {
  const state = {
    plantOut: [PLANT_FULL, PLANT_FULL, PLANT_FULL],
    distOn: [true, true],
    plantTo: [0, 0, 1],
    houseTo: [0, 0, 1, 1],
    houseKind: ['house', 'block', 'tower', 'house'],
    level,
    phase: 'calm',
    seed: seed >>> 0,
  };
  const sol = findSolution(state, null, true);
  if (sol) {
    state.plantTo = sol.plantTo;
    state.houseTo = sol.houseTo;
  }
  return state;
}

export function createGame(seed, level = 1) {
  const base = (seed == null ? (Math.random() * 0x100000000) : seed) >>> 0;
  const night = Math.max(1, level | 0);
  for (let k = 0; k < 48; k++) {
    const districtSeed = (base + Math.imul(k + 1, 9973) + Math.imul(night, 7919)) >>> 0;
    const rng = mulberry32(districtSeed);
    const state = blankDistrict(rng, districtSeed, night);
    const sol = findSolution(state, housesSpread, true) || findSolution(state, null, true);
    if (!sol || sol.min < 80) continue;
    state.plantTo = sol.plantTo;
    state.houseTo = sol.houseTo;
    if (isBalanced(state) && withinLimit(state)) return state;
  }
  return fallbackDistrict(base, night);
}

export function nextLevel(state) {
  const seed = ((state.seed || 1) + 0x9E3779B9 + Math.imul(state.level + 1, 2654435761)) >>> 0;
  return createGame(seed, (state.level | 0) + 1);
}

function damageCandidates(state, rng) {
  const plants = state.plantOut.length;
  const dists = state.distOn.length;
  const out = [];
  for (let i = 0; i < 18; i++) {
    const plantOut = Array(plants).fill(PLANT_FULL);
    const distOn = Array(dists).fill(true);
    const dead = randInt(rng, 0, plants - 1);
    plantOut[dead] = 0;
    if (plants > 1 && rng() < 0.75) {
      let half = randInt(rng, 0, plants - 1);
      if (half === dead) half = (half + 1) % plants;
      plantOut[half] = PLANT_HALF;
    }
    if (dists >= 2 && rng() < 0.5) distOn[randInt(rng, 0, dists - 1)] = false;
    if (plantOut.every((v) => v <= 0)) continue;
    if (!distOn.some(Boolean)) continue;
    out.push({ plantOut, distOn });
  }
  for (let d = 0; d < dists; d++) {
    if (!state.houseTo.includes(d) && !state.plantTo.includes(d)) continue;
    if (dists < 2) break;
    const distOn = Array(dists).fill(true);
    distOn[d] = false;
    out.push({ plantOut: Array(plants).fill(PLANT_FULL), distOn });
    const plantOut = Array(plants).fill(PLANT_FULL);
    plantOut[0] = 0;
    out.push({ plantOut, distOn: distOn.slice() });
  }
  for (let p = 0; p < plants; p++) {
    const plantOut = Array(plants).fill(PLANT_FULL);
    plantOut[p] = 0;
    out.push({ plantOut, distOn: Array(dists).fill(true) });
    if (plants > 1) {
      const half = plantOut.slice();
      half[(p + 1) % plants] = PLANT_HALF;
      out.push({ plantOut: half, distOn: Array(dists).fill(true) });
    }
  }
  return out;
}

function wiringKey(state) {
  return state.plantTo.join(',') + '|' + state.houseTo.join(',');
}

export function canSolve(state, limit = 24000) {
  if (isBalanced(state)) return true;
  const live = liveDists(state);
  if (!live.length) return false;
  const queue = [cloneState(state)];
  const seen = new Set([wiringKey(state)]);
  while (queue.length) {
    const cur = queue.shift();
    if (seen.size > limit) return false;
    for (let p = 0; p < cur.plantTo.length; p++) {
      for (const d of live) {
        if (cur.plantTo[p] === d) continue;
        const next = cloneState(cur);
        if (!setPlantDist(next, p, d)) continue;
        const key = wiringKey(next);
        if (seen.has(key)) continue;
        if (isBalanced(next)) return true;
        seen.add(key);
        queue.push(next);
      }
    }
    for (let h = 0; h < cur.houseTo.length; h++) {
      for (const d of live) {
        if (cur.houseTo[h] === d) continue;
        const next = cloneState(cur);
        if (!setHouseDist(next, h, d)) continue;
        const key = wiringKey(next);
        if (seen.has(key)) continue;
        if (isBalanced(next)) return true;
        seen.add(key);
        queue.push(next);
      }
    }
  }
  return false;
}

export function startAlarm(state) {
  if (state.phase !== 'calm' && state.phase !== 'alert') return false;
  const rng = mulberry32((state.seed ^ 0xA5A5A5A5) >>> 0);
  const tries = damageCandidates(state, rng);
  for (const hit of tries) {
    const probe = cloneState(state);
    probe.plantOut = hit.plantOut.slice();
    probe.distOn = hit.distOn.slice();
    probe.phase = 'repair';
    if (isBalanced(probe)) continue;
    if (!findSolution(probe)) continue;
    if (!canSolve(probe)) continue;
    state.plantOut = hit.plantOut.slice();
    state.distOn = hit.distOn.slice();
    state.phase = 'repair';
    return true;
  }
  return false;
}
