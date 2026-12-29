import assert from 'node:assert/strict';
import {
  PLANT_CAPS, SHARE_OK, HOUSE_KINDS, HOUSE_NORM,
  createGame, nextLevel, compute, isBalanced, setPlantDist, setHouseDist,
  startAlarm, findSolution, canSolve, cloneState, powerLimit, houseLimit, liveDists, withinLimit,
  distPower, distHouseCount,
} from './logic.mjs';

for (let seed = 1; seed <= 24; seed++) {
  const g = createGame(seed, 1);
  assert.ok(g.plantOut.length >= 2 && g.plantOut.length <= 4, 'plants 2-4');
  assert.ok(g.distOn.length >= 2 && g.distOn.length <= 4, 'dists 2-4');
  assert.ok(g.houseTo.length >= 4 && g.houseTo.length <= 6, 'houses 4-6');
  assert.equal(g.houseKind.length, g.houseTo.length);
  assert.ok(g.houseKind.every((k) => HOUSE_KINDS.includes(k)));
  const kinds = new Set(g.houseKind);
  assert.ok(kinds.size >= Math.min(2, g.distOn.length), 'early district mixes house types');
  if (g.distOn.length >= 3) {
    for (const kind of HOUSE_KINDS) assert.ok(kinds.has(kind), 'all house kinds');
  }
  assert.ok(g.plantCap.every((v) => PLANT_CAPS.includes(v)));
  assert.deepEqual(g.plantOut, g.plantCap);
  assert.ok(g.distOn.every(Boolean));
  assert.equal(g.phase, 'calm');
  assert.equal(isBalanced(g), true, 'calm district ' + seed + ' balanced');
  assert.equal(withinLimit(g), true);
  assert.ok(compute(g).spread <= SHARE_OK);
  assert.ok(compute(g).houseShare.every((v) => v >= 40));

  const live = liveDists(g);
  assert.ok(live.length >= 2);
  assert.ok(g.distOn.length >= 2 && g.distOn.length <= 4);
  assert.ok(powerLimit(g) < g.plantOut.reduce((a, b) => a + b, 0), 'one distributor cannot take every live plant');
  assert.ok(houseLimit(g) < g.houseTo.length, 'one distributor cannot feed every house');

  const funnel = cloneState(g);
  funnel.plantTo = funnel.plantTo.map(() => 0);
  funnel.houseTo = funnel.houseTo.map(() => 0);
  assert.equal(withinLimit(funnel), false, 'funnel ' + seed + ' overloads one distributor');
  assert.equal(isBalanced(funnel), false);

  assert.equal(startAlarm(g), true, 'alarm ' + seed);
  assert.equal(g.phase, 'repair');
  assert.equal(isBalanced(g), false, 'alarm breaks the calm layout');
  assert.ok(liveDists(g).length >= 2, 'alarm ' + seed + ' keeps two distributors');
  assert.ok(g.plantOut.some((v, i) => v < g.plantCap[i]) || g.distOn.some((on) => !on));
  const sol = findSolution(g);
  assert.ok(sol, 'alarm ' + seed + ' solvable');
  assert.equal(canSolve(g), true, 'alarm ' + seed + ' reachable');
  g.plantTo = sol.plantTo.slice();
  g.houseTo = sol.houseTo.slice();
  assert.equal(isBalanced(g), true);
  assert.ok(compute(g).spread <= SHARE_OK);

  const dead = g.distOn.findIndex((on) => !on);
  if (dead >= 0) {
    const house = g.houseTo.findIndex((d) => d !== dead);
    if (house >= 0) assert.equal(setHouseDist(g, house, dead), false, 'dead distributor rejects cables');
  }
}

{
  const g = createGame(3, 1);
  const target = 0;
  while (true) {
    const mover = g.plantTo.findIndex((d, i) => d !== target && g.plantOut[i] > 0 && distPower(g, target) + g.plantOut[i] <= powerLimit(g));
    if (mover < 0) break;
    assert.equal(setPlantDist(g, mover, target), true);
  }
  const extra = g.plantTo.findIndex((d, i) => d !== target && g.plantOut[i] > 0);
  if (extra >= 0) {
    assert.equal(setPlantDist(g, extra, target), false, 'power overload is rejected');
    assert.ok(distPower(g, target) <= powerLimit(g));
  }

  while (distHouseCount(g, target) < houseLimit(g)) {
    const mover = g.houseTo.findIndex((d) => d !== target);
    if (mover < 0) break;
    assert.equal(setHouseDist(g, mover, target), true);
  }
  const extraHouse = g.houseTo.findIndex((d) => d !== target);
  if (extraHouse >= 0) assert.equal(setHouseDist(g, extraHouse, target), false, 'feeding every house from one distributor is rejected');
}

{
  const g = createGame(3, 1);
  const copy = cloneState(g);
  copy.plantTo[0] = copy.plantTo[0] === 0 ? 1 : 0;
  assert.notEqual(copy.plantTo[0], g.plantTo[0]);
  const nxt = nextLevel(g);
  assert.equal(nxt.level, 2);
  assert.equal(nxt.phase, 'calm');
  assert.equal(isBalanced(nxt), true);
  assert.ok(nxt.houseTo.length >= 4 && nxt.houseTo.length <= 6);
  const later = nextLevel(nxt);
  assert.equal(later.level, 3);
  assert.equal(isBalanced(later), true);
  assert.ok(later.plantOut.length >= 4 && later.plantOut.length <= 6);
  assert.ok(later.distOn.length >= 4 && later.distOn.length <= 6);
  assert.ok(later.houseTo.length >= 8 && later.houseTo.length <= 12);
}

{
  const g = {
    plantOut: [2],
    distOn: [true],
    plantTo: [0],
    houseTo: [0, 0],
    houseKind: ['house', 'tower'],
    level: 1,
    phase: 'calm',
    seed: 1,
  };
  const c = compute(g);
  assert.equal(c.houseLight[0], 1);
  assert.equal(c.houseLight[1], 1);
  assert.equal(c.houseShare[0], 50, '1 kW is 50% of a private house');
  assert.equal(c.houseShare[1], 10, '1 kW is 10% of a tower');
  assert.equal(HOUSE_NORM.block, 4);
  assert.equal(HOUSE_NORM.tower, 10);
}

{
  const counts = new Set();
  for (let seed = 1; seed <= 36; seed++) {
    const g = createGame(seed, 1);
    counts.add(g.distOn.length);
    assert.ok(g.distOn.length >= 2 && g.distOn.length <= 4, 'generated distributors stay 2-4');
    assert.ok(liveDists(g).length >= 2);
  }
  assert.ok(counts.has(2) && counts.has(3) && counts.has(4), 'early distributor count varies from 2 to 4');
}

{
  for (let seed = 1; seed <= 6; seed++) {
    const g = createGame(seed, 3);
    assert.ok(g.plantOut.length >= 4 && g.plantOut.length <= 6, 'later plants 4-6');
    assert.ok(g.distOn.length >= 4 && g.distOn.length <= 6, 'later dists 4-6');
    assert.ok(g.houseTo.length >= 8 && g.houseTo.length <= 12, 'later houses 8-12');
    assert.equal(isBalanced(g), true, 'later district ' + seed + ' balanced');
    assert.equal(startAlarm(g), true, 'later alarm ' + seed);
    assert.ok(liveDists(g).length >= 2);
    assert.equal(canSolve(g), true, 'later alarm ' + seed + ' reachable');
  }
}

console.log('dispatch logic ok');
