import assert from 'node:assert/strict';
import {
  PLANTS, DISTS, HOUSES, PLANT_FULL, WAVES, SPREAD_OK,
  createGame, compute, isBalanced, setPlantDist, setHouseDist,
  startAlarm, applyWave, advanceWave, findSolution, waveIsSolvable, cloneState,
} from './logic.mjs';

assert.equal(PLANTS, 4);
assert.equal(DISTS, 3);
assert.equal(HOUSES, 6);
assert.equal(WAVES.length, 3);

{
  const g = createGame(7);
  assert.deepEqual(g.plantOut, [6, 6, 6, 6]);
  assert.equal(g.phase, 'calm');
  assert.equal(isBalanced(g), true);
  const c = compute(g);
  assert.equal(c.plantTotal, 24);
  assert.ok(c.houseLight.every((v) => v === 4));
}

{
  const g = createGame(1);
  assert.equal(setPlantDist(g, 0, 2), true);
  assert.equal(g.plantTo[0], 2);
  assert.equal(isBalanced(g), false);
  assert.equal(setHouseDist(g, 0, 1), true);
  assert.equal(g.houseTo[0], 1);
}

{
  const g = createGame(1);
  assert.equal(startAlarm(g), true);
  assert.equal(g.phase, 'repair');
  assert.equal(g.wave, 1);
  assert.deepEqual(g.plantOut, [0, 3, 6, 6]);
  assert.equal(isBalanced(g), false);
  const sol = findSolution(g);
  assert.ok(sol, 'wave 1 must be solvable');
  g.plantTo = sol.plantTo;
  g.houseTo = sol.houseTo;
  assert.equal(isBalanced(g), true);
  assert.ok(compute(g).spread <= SPREAD_OK);
}

{
  const g = createGame(1);
  startAlarm(g);
  const sol = findSolution(g);
  g.plantTo = sol.plantTo;
  g.houseTo = sol.houseTo;
  assert.equal(advanceWave(g), true);
  assert.equal(g.wave, 2);
  assert.equal(g.distOn[0], false);
  assert.equal(setHouseDist(g, 0, 0), false, 'cannot feed a dead distributor');
  assert.ok(findSolution(g), 'wave 2 must be solvable');
}

{
  const g = createGame(1);
  applyWave(g, 2);
  assert.deepEqual(g.plantOut, [0, 3, 3, 6]);
  assert.equal(g.distOn[0], false);
  assert.ok(waveIsSolvable(0) && waveIsSolvable(1) && waveIsSolvable(2));
  const sol = findSolution(g);
  assert.ok(sol, 'wave 3 must be solvable');
  g.plantTo = sol.plantTo;
  g.houseTo = sol.houseTo;
  assert.equal(isBalanced(g), true);
  assert.equal(advanceWave(g), true);
  assert.equal(g.phase, 'won');
}

{
  const g = createGame(1);
  const copy = cloneState(g);
  copy.plantTo[0] = 2;
  assert.equal(g.plantTo[0], 0);
}

console.log('dispatch logic ok');
