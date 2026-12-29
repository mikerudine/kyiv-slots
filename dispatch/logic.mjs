/**
 * «Диспетчерська» — one district, one night, then the next district.
 * Pure logic, no DOM.
 *
 * The first two districts are small: plants 2–4, distributors 2–4, houses 4–6.
 * Later districts are larger: plants 4–6, distributors 4–6, houses 8–12.
 * A district always keeps at least two distributors, including after an alert.
 * While two or more distributors are live, none of them may take every live
 * plant or every house, and incoming power above the distributor limit is an overload.
 * Houses are never damaged.
 */

export const PLANT_FULL = 6;
export const PLANT_HALF = 1;
export const PLANT_CAPS = [2, 4, 5, 6];
export const SHARE_OK = 10;
export const HOUSE_KINDS = ['house', 'block', 'tower'];
export const HOUSE_NORM = { house: 2, block: 4, tower: 10 };
export const SHARE_FLOOR = 40;
export const EASY_LEVELS = 2;

export function houseNorm(kind) {
  return HOUSE_NORM[kind] || HOUSE_NORM.house;
}

export function cloneState(state) {
  return {
    plantOut: state.plantOut.slice(),
    plantCap: (state.plantCap || state.plantOut).slice(),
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
      const got = distIn[d] / distHouses[d];
      houseLight.push(got);
      houseShare.push(norm > 0 ? (got / norm) * 100 : 0);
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

function assignmentBudget(state) {
  const live = Math.max(1, liveDists(state).length);
  return live ** (state.plantTo.length + state.houseTo.length);
}

function rememberSolution(found, state, plantTo, houseTo, pred, best) {
  const probe = cloneState(state);
  probe.plantTo = plantTo.slice();
  probe.houseTo = houseTo.slice();
  if (!isBalanced(probe)) return found;
  if (pred && !pred(probe)) return found;
  const shares = compute(probe).houseShare;
  const min = Math.min(...shares);
  if (!found || (best && min > found.min)) {
    return { plantTo: plantTo.slice(), houseTo: houseTo.slice(), shares, min };
  }
  return found;
}

function searchGrouped(state, visit, budget = 18000) {
  const live = liveDists(state);
  if (live.length < 1) return false;
  const hCap = houseLimit(state);
  const pCap = powerLimit(state);
  const plantTo = Array(state.plantTo.length);
  const houseTo = Array(state.houseTo.length);
  const housed = Array(state.distOn.length).fill(0);
  const power = Array(state.distOn.length).fill(0);
  const byType = HOUSE_KINDS.map((kind) => {
    const ids = [];
    for (let h = 0; h < state.houseKind.length; h++) if (state.houseKind[h] === kind) ids.push(h);
    return ids;
  });
  if (state.houseKind.some((kind) => !HOUSE_KINDS.includes(kind))) return false;
  let nodes = 0;

  function placePlants(p) {
    if (++nodes > budget) return true;
    if (p === plantTo.length) return visit(plantTo, houseTo);
    const out = state.plantOut[p];
    for (let i = 0; i < live.length; i++) {
      const d = live[i];
      if (out > 0 && power[d] + out > pCap) continue;
      plantTo[p] = d;
      power[d] += out;
      if (placePlants(p + 1)) return true;
      power[d] -= out;
    }
    return false;
  }

  function placeType(typeIndex) {
    if (++nodes > budget) return true;
    if (typeIndex === HOUSE_KINDS.length) return placePlants(0);
    const ids = byType[typeIndex];
    if (!ids.length) return placeType(typeIndex + 1);
    const choices = live.filter((d) => housed[d] === 0);
    if (!choices.length) return false;
    function placeHouse(i, cursor) {
      if (++nodes > budget) return true;
      if (i === ids.length) {
        if (!choices.some((d) => housed[d] > 0)) return false;
        return placeType(typeIndex + 1);
      }
      for (let c = cursor; c < choices.length; c++) {
        const d = choices[c];
        if (housed[d] >= hCap) continue;
        houseTo[ids[i]] = d;
        housed[d] += 1;
        if (placeHouse(i + 1, c)) return true;
        housed[d] -= 1;
      }
      return false;
    }
    return placeHouse(0, 0);
  }

  return placeType(0);
}

export function findSolution(state, pred, best = false) {
  let found = null;
  const visit = (plantTo, houseTo) => {
    found = rememberSolution(found, state, plantTo, houseTo, pred, best);
    return Boolean(found) && !best;
  };
  searchGrouped(state, visit);
  if ((!found || best) && assignmentBudget(state) <= 250000) {
    forEachAssignment(state, visit);
  }
  return found;
}

function pickKinds(rng, houseN) {
  const kinds = HOUSE_KINDS.slice();
  while (kinds.length < houseN) kinds.push(HOUSE_KINDS[randInt(rng, 0, HOUSE_KINDS.length - 1)]);
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = randInt(rng, 0, i);
    const swap = kinds[i];
    kinds[i] = kinds[j];
    kinds[j] = swap;
  }
  return kinds;
}

function blankDistrict(rng, seed, level) {
  const plantN = randInt(rng, 4, 6);
  const distN = randInt(rng, 4, 6);
  const houseN = randInt(rng, 8, 12);
  const plantCap = Array.from({ length: plantN }, () => PLANT_CAPS[randInt(rng, 0, PLANT_CAPS.length - 1)]);
  return {
    plantOut: plantCap.slice(),
    plantCap,
    distOn: Array(distN).fill(true),
    plantTo: Array(plantN).fill(0),
    houseTo: Array(houseN).fill(0),
    houseKind: pickKinds(rng, houseN),
    level,
    phase: 'calm',
    seed: seed >>> 0,
  };
}

function shuffle(rng, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = randInt(rng, 0, i);
    const swap = list[i];
    list[i] = list[j];
    list[j] = swap;
  }
  return list;
}

function buildGroups(rng, houseN, distN) {
  const typeN = Math.min(HOUSE_KINDS.length, distN, houseN);
  const kinds = shuffle(rng, HOUSE_KINDS.slice()).slice(0, typeN);
  const counts = {};
  for (const kind of kinds) counts[kind] = 1;
  for (let i = kinds.length; i < houseN; i++) counts[kinds[randInt(rng, 0, kinds.length - 1)]] += 1;
  const groups = kinds.map((kind) => ({ kind, n: counts[kind] }));
  let spare = distN - groups.length;
  while (spare > 0) {
    groups.sort((a, b) => b.n - a.n);
    if (groups[0].n < 2) break;
    const take = 1 + randInt(rng, 0, groups[0].n - 2);
    groups[0].n -= take;
    groups.push({ kind: groups[0].kind, n: take });
    spare -= 1;
  }
  return shuffle(rng, groups);
}

function wireGroups(state, groups) {
  const houseKind = [];
  const houseTo = [];
  groups.forEach((group, dist) => {
    for (let i = 0; i < group.n; i++) {
      houseKind.push(group.kind);
      houseTo.push(dist);
    }
  });
  state.houseKind = houseKind;
  state.houseTo = houseTo;
}

function capsForNeed(rng, need, limit) {
  const options = [];
  for (const a of PLANT_CAPS) {
    if (a <= limit) options.push([a]);
    for (const b of PLANT_CAPS) {
      if (a + b <= limit) options.push([a, b]);
    }
  }
  const ranked = options
    .map((caps) => ({ caps, err: Math.abs(caps.reduce((sum, cap) => sum + cap, 0) - need) }))
    .filter((item) => item.err <= Math.max(1.2, need * 0.2))
    .sort((a, b) => a.err - b.err || a.caps.length - b.caps.length);
  if (!ranked.length) return null;
  const bestErr = ranked[0].err;
  const short = ranked.filter((item) => item.err <= bestErr + 0.01);
  return short[randInt(rng, 0, short.length - 1)].caps;
}

function fallbackDistrict(seed, level) {
  if ((level | 0) <= EASY_LEVELS) {
    return {
      plantOut: [2, 2, 5],
      plantCap: [2, 2, 5],
      distOn: [true, true, true],
      plantTo: [0, 1, 2],
      houseTo: [0, 0, 1, 2],
      houseKind: ['house', 'house', 'block', 'tower'],
      level,
      phase: 'calm',
      seed: seed >>> 0,
    };
  }
  return {
    plantOut: [4, 4, 2, 4, 6, 2],
    plantCap: [4, 4, 2, 4, 6, 2],
    distOn: [true, true, true, true],
    plantTo: [0, 0, 1, 2, 2, 3],
    houseTo: [0, 1, 0, 2, 3, 1, 0, 0, 2],
    houseKind: ['block', 'house', 'block', 'tower', 'block', 'house', 'block', 'block', 'tower'],
    level,
    phase: 'calm',
    seed: seed >>> 0,
  };
}

export function districtProfile(level) {
  if ((level | 0) <= EASY_LEVELS) {
    return { houseMin: 4, houseMax: 6, distMin: 2, distMax: 4, plantMin: 2, plantMax: 4 };
  }
  return { houseMin: 8, houseMax: 12, distMin: 4, distMax: 6, plantMin: 4, plantMax: 6 };
}

export function nextDistrictSeed(state) {
  return ((state.seed || 1) + 0x9E3779B9 + Math.imul((state.level | 0) + 1, 2654435761)) >>> 0;
}

function walkTo(state, sol) {
  const cur = cloneState(state);
  for (let pass = 0; pass < state.plantTo.length + state.houseTo.length + 2; pass++) {
    let moved = false;
    for (let p = 0; p < cur.plantTo.length; p++) {
      if (cur.plantTo[p] === sol.plantTo[p]) continue;
      if (setPlantDist(cur, p, sol.plantTo[p])) moved = true;
    }
    for (let h = 0; h < cur.houseTo.length; h++) {
      if (cur.houseTo[h] === sol.houseTo[h]) continue;
      if (setHouseDist(cur, h, sol.houseTo[h])) moved = true;
    }
    if (isBalanced(cur)) return true;
    if (!moved) break;
  }
  return isBalanced(cur);
}

export function createGame(seed, level = 1, depth = 0) {
  const base = (seed == null ? (Math.random() * 0x100000000) : seed) >>> 0;
  const night = Math.max(1, level | 0);
  for (let k = 0; k < 48; k++) {
    const districtSeed = (base + Math.imul(k + 1, 9973) + Math.imul(night, 7919)) >>> 0;
    const rng = mulberry32(districtSeed);
    const profile = districtProfile(night);
    const houseN = randInt(rng, profile.houseMin, profile.houseMax);
    const distN = randInt(rng, profile.distMin, profile.distMax);
    const groups = buildGroups(rng, houseN, distN);
    if (groups.length < 2 || groups.length > distN) continue;
    const target = 50;
    const needs = groups.map((group) => group.n * houseNorm(group.kind) * target / 100);
    const plantCap = [];
    const plantTo = [];
    let fit = true;
    for (let d = 0; d < groups.length; d++) {
      const caps = capsForNeed(rng, needs[d], 12);
      if (!caps) { fit = false; break; }
      for (const cap of caps) {
        plantCap.push(cap);
        plantTo.push(d);
      }
    }
    if (!fit || plantCap.length < profile.plantMin || plantCap.length > profile.plantMax) continue;
    const state = {
      plantOut: plantCap.slice(),
      plantCap,
      distOn: Array(distN).fill(true),
      plantTo,
      houseTo: [],
      houseKind: [],
      level: night,
      phase: 'calm',
      seed: districtSeed,
    };
    wireGroups(state, groups);
    const houseKind = state.houseKind.slice();
    const houseTo = state.houseTo.slice();
    const order = houseKind.map((_, i) => i);
    shuffle(rng, order);
    state.houseKind = order.map((i) => houseKind[i]);
    state.houseTo = order.map((i) => houseTo[i]);
    if (powerLimit(state) < Math.max(...needs)) continue;
    if (!isBalanced(state) || !withinLimit(state) || compute(state).min < SHARE_FLOOR) continue;
    const alarmProbe = cloneState(state);
    if (!startAlarm(alarmProbe)) continue;
    return state;
  }
  if (depth < 8) return createGame((base + 0x85ebca6b) >>> 0, night, depth + 1);
  return fallbackDistrict(base, night);
}

export function nextLevel(state) {
  return createGame(nextDistrictSeed(state), (state.level | 0) + 1);
}

function damageCandidates(state, rng) {
  const plants = state.plantOut.length;
  const dists = state.distOn.length;
  const full = (state.plantCap || state.plantOut).slice();
  const out = [];
  for (let i = 0; i < 10; i++) {
    const plantOut = full.slice();
    const distOn = Array(dists).fill(true);
    const dead = randInt(rng, 0, plants - 1);
    plantOut[dead] = 0;
    if (plants > 1 && rng() < 0.75) {
      let half = randInt(rng, 0, plants - 1);
      if (half === dead) half = (half + 1) % plants;
      plantOut[half] = full[half] / 2;
    }
    if (dists >= 3 && rng() < 0.5) distOn[randInt(rng, 0, dists - 1)] = false;
    if (plantOut.every((v) => v <= 0)) continue;
    if (distOn.filter(Boolean).length < 2) continue;
    out.push({ plantOut, distOn });
  }
  for (let d = 0; d < dists; d++) {
    if (!state.houseTo.includes(d) && !state.plantTo.includes(d)) continue;
    if (dists < 3) break;
    const distOn = Array(dists).fill(true);
    distOn[d] = false;
    out.push({ plantOut: full.slice(), distOn });
    const plantOut = full.slice();
    plantOut[0] = 0;
    out.push({ plantOut, distOn: distOn.slice() });
  }
  for (let p = 0; p < plants; p++) {
    const plantOut = full.slice();
    plantOut[p] = 0;
    out.push({ plantOut, distOn: Array(dists).fill(true) });
    if (plants > 1) {
      const half = plantOut.slice();
      const other = (p + 1) % plants;
      half[other] = full[other] / 2;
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
  const sol = findSolution(state);
  if (sol && walkTo(state, sol)) return true;
  if (!sol) return false;
  if (assignmentBudget(state) > 250000) return false;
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
    if (liveDists(probe).length < 2) continue;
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
