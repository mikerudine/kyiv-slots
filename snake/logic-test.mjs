import assert from 'node:assert/strict';
import {
  ROWS, COLS, QUEUES, START_LEN, START_LIVES, TICK_MIN_MS, TICK_START_MS, TICK_EVERY,
  hourLabel, createGame, queueTurn, step, spawnFood, spawnPickup, tickMs, currentTickMs,
  emptyCells, cloneState, EFFECT_MS,
} from './logic.mjs';

assert.equal(ROWS, 24);
assert.equal(COLS, 10);
assert.deepEqual(QUEUES, ['1.1', '1.2', '2.1', '2.2', '3.1', '3.2', '4.1', '4.2', '5.1', '5.2']);
assert.equal(hourLabel(0), '00–01');
assert.equal(hourLabel(23), '23–24');
assert.equal(Array.from({ length: ROWS }, (_, r) => hourLabel(r)).length, 24);

assert.equal(tickMs(START_LEN), TICK_START_MS);
assert.equal(tickMs(START_LEN + 1), TICK_START_MS);
assert.equal(tickMs(START_LEN + 2), TICK_START_MS);
assert.ok(tickMs(START_LEN + TICK_EVERY) < tickMs(START_LEN));
assert.equal(tickMs(START_LEN + TICK_EVERY), tickMs(START_LEN + TICK_EVERY + 1));
assert.equal(tickMs(999), TICK_MIN_MS);

{
  const g = createGame(() => 0);
  assert.equal(g.snake.length, START_LEN);
  assert.equal(g.lives, START_LIVES);
  assert.equal(g.dir, 'right');
  assert.equal(g.alive, true);
  assert.equal(g.score, 0);
  assert.ok(g.food);
  const occ = new Set(g.snake.map((p) => p.r + ',' + p.c));
  assert.equal(occ.has(g.food.r + ',' + g.food.c), false);
  assert.equal(emptyCells(g.snake).length, ROWS * COLS - START_LEN);
}

{
  const g = createGame(() => 0.99);
  const head = { ...g.snake[0] };
  step(g, () => 0.5);
  assert.equal(g.snake[0].r, head.r);
  assert.equal(g.snake[0].c, head.c + 1);
  assert.equal(g.snake.length, START_LEN);
  assert.equal(g.steps, 1);
}

{
  const g = createGame(() => 0);
  assert.equal(queueTurn(g, 'left'), false, 'reject reverse');
  assert.equal(queueTurn(g, 'right'), false, 'reject same heading');
  assert.equal(queueTurn(g, 'up'), true);
  assert.equal(queueTurn(g, 'left'), true);
  assert.equal(queueTurn(g, 'down'), false, 'queue capped at 2');
  step(g);
  assert.equal(g.dir, 'up');
  step(g);
  assert.equal(g.dir, 'left');
}

{
  const g = createGame(() => 0);
  g.food = { r: g.snake[0].r, c: g.snake[0].c + 1 };
  const before = g.snake.length;
  step(g, () => 0);
  assert.equal(g.score, 1);
  assert.equal(g.snake.length, before + 1);
  assert.equal(tickMs(g.snake.length), tickMs(before));
  assert.ok(g.food);
  assert.notEqual(g.food.r + ',' + g.food.c, g.snake[0].r + ',' + g.snake[0].c);
}

{
  const g = createGame(() => 0);
  g.snake = [
    { r: 0, c: 4 },
    { r: 0, c: 3 },
    { r: 0, c: 2 },
    { r: 0, c: 1 },
    { r: 1, c: 1 },
  ];
  g.dir = 'up';
  g.food = { r: 5, c: 5 };
  g.score = 4;
  g.lives = 2;
  const before = g.snake.map((p) => ({ r: p.r, c: p.c }));
  step(g);
  assert.equal(g.alive, true, 'wall costs a life');
  assert.equal(g.lives, 1);
  assert.equal(g.stalled, true);
  assert.equal(g.snake.length, before.length, 'tail stays');
  assert.deepEqual(g.snake, before, 'snake stays where it hit the wall');
  assert.equal(g.score, 4);
  step(g);
  assert.equal(g.lives, 1, 'waiting at the wall does not cost another life');
  assert.deepEqual(g.snake, before);
  assert.equal(queueTurn(g, 'right'), true);
  step(g);
  assert.equal(g.stalled, false);
  assert.equal(g.alive, true);
  assert.equal(g.snake.length, before.length);
  assert.deepEqual(g.snake[0], { r: 0, c: 5 });
  g.lives = 1;
  g.snake = [{ r: 0, c: 0 }];
  g.dir = 'up';
  g.stalled = false;
  step(g);
  assert.equal(g.alive, false, 'last life ends the run');
  assert.equal(g.lives, 0);
}

{
  const g = createGame(() => 0);
  g.snake = [
    { r: 4, c: 4 },
    { r: 4, c: 3 },
    { r: 4, c: 2 },
    { r: 5, c: 2 },
    { r: 5, c: 3 },
    { r: 5, c: 4 },
    { r: 5, c: 5 },
    { r: 4, c: 5 },
  ];
  g.dir = 'right';
  g.food = { r: 10, c: 10 };
  g.dir = 'down';
  g.lives = 2;
  const selfBefore = g.snake.map((p) => ({ r: p.r, c: p.c }));
  step(g);
  assert.equal(g.alive, true, 'self collision costs a life');
  assert.equal(g.lives, 1);
  assert.equal(g.stalled, true);
  assert.deepEqual(g.snake, selfBefore, 'self hit keeps the tail in place');
  g.lives = 1;
  g.stalled = false;
  step(g);
  assert.equal(g.alive, false, 'self collision on the last life ends the run');
}

{
  const g = createGame(() => 0);
  g.snake = [
    { r: 2, c: 2 },
    { r: 2, c: 1 },
    { r: 3, c: 1 },
    { r: 3, c: 2 },
  ];
  g.dir = 'down';
  g.food = { r: 10, c: 0 };
  step(g);
  assert.equal(g.alive, true, 'moving into vacating tail is safe');
  assert.deepEqual(g.snake[0], { r: 3, c: 2 });
}

{
  const g = createGame(() => 0);
  g.pickup = { kind: 'life', r: g.snake[0].r, c: g.snake[0].c + 1 };
  g.food = { r: 10, c: 0 };
  const lives = g.lives;
  step(g, () => 0);
  assert.equal(g.lives, lives + 1);
  assert.equal(g.pickup, null);
  assert.equal(g.snake.length, START_LEN);
}

{
  const g = createGame(() => 0);
  g.pickup = { kind: 'fast', r: g.snake[0].r, c: g.snake[0].c + 1 };
  g.food = { r: 10, c: 0 };
  step(g, () => 0);
  assert.equal(g.effect, 'fast');
  assert.equal(g.effectLeftMs, EFFECT_MS);
  assert.ok(currentTickMs(g) < tickMs(g.snake.length));
  g.effect = 'slow';
  assert.ok(currentTickMs(g) > tickMs(g.snake.length));
}

{
  const g = createGame(() => 0);
  spawnPickup(g, () => 0);
  assert.ok(g.pickup);
  assert.ok(['life', 'fast', 'slow'].includes(g.pickup.kind));
  const occ = new Set(g.snake.map((p) => p.r + ',' + p.c));
  occ.add(g.food.r + ',' + g.food.c);
  assert.equal(occ.has(g.pickup.r + ',' + g.pickup.c), false);
}

{
  const g = createGame(() => 0);
  g.snake = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) g.snake.push({ r, c });
  }
  g.snake.pop();
  const cells = [];
  for (let r = 0; r < ROWS; r++) {
    if (r % 2 === 0) {
      for (let c = 0; c < COLS; c++) cells.push({ r, c });
    } else {
      for (let c = COLS - 1; c >= 0; c--) cells.push({ r, c });
    }
  }
  const last = cells[cells.length - 1];
  const prev = cells[cells.length - 2];
  g.snake = cells.slice(0, -1).reverse();
  g.dir = last.r === prev.r ? (last.c > prev.c ? 'right' : 'left') : (last.r > prev.r ? 'down' : 'up');
  g.food = { ...last };
  g.score = 0;
  g.alive = true;
  g.won = false;
  step(g, () => 0);
  assert.equal(g.alive, true);
  assert.equal(g.won, true, 'filling the schedule wins');
  assert.equal(g.food, null);
  assert.equal(g.snake.length, ROWS * COLS);
}

{
  const g = createGame(() => 0.3);
  const copy = cloneState(g);
  copy.snake[0].c = 0;
  copy.lives = 1;
  assert.notEqual(g.snake[0].c, 0);
  assert.equal(g.lives, START_LIVES);
}

{
  const g = createGame(() => 0);
  g.snake = [{ r: 1, c: 1 }];
  spawnFood(g, () => 0);
  assert.ok(g.food);
  assert.notEqual(g.food.r + ',' + g.food.c, '1,1');
}

console.log('snake logic-test: ok');
