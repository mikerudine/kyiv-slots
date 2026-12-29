import assert from 'node:assert/strict';
import {
  PLANT_FULL, PLANT_HALF, SHARE_OK, HOUSE_KINDS, HOUSE_NORM,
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
  if (g.houseTo.length >= 3) {
    for (const kind of HOUSE_KINDS) assert.ok(g.houseKind.includes(kind), 'all house kinds');
  }
  assert.ok(g.plantOut.every((v) => v === PLANT_FULL));
  assert.ok(g.distOn.every(Boolean));
  assert.equal(g.phase, 'calm');
  assert.equal(isBalanced(g), true, 'calm district ' + seed + ' balanced');
  assert.equal(withinLimit(g), true);
  assert.ok(compute(g).spread <= SHARE_OK);
  assert.ok(compute(g).houseShare.every((v) => v > 0));

  const live = liveDists(g);
  assert.ok(live.length >= 2);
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
  assert.ok(g.plantOut.some((v) => v < PLANT_FULL) || g.distOn.some((on) => !on));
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
  while (distPower(g, target) + PLANT_FULL <= powerLimit(g)) {
    const mover = g.plantTo.findIndex((d, i) => d !== target && g.plantOut[i] > 0);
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
}

{
  const g = {
    plantOut: [6],
    distOn: [true],
    plantTo: [0],
    houseTo: [0, 0],
    houseKind: ['house', 'tower'],
    level: 1,
    phase: 'calm',
    seed: 1,
  };
  const c = compute(g);
  assert.equal(HOUSE_NORM.tower, HOUSE_NORM.house * 3);
  assert.equal(c.houseShare[0], c.houseShare[1], 'one distributor gives every house the same share of its norm');
  assert.ok(c.houseLight[1] > c.houseLight[0], 'a tower draws more power than a private house');
}

console.log('dispatch logic ok');
