import {
  createGame, startRound, slideLimits, hero, LEVELS,
  blackoutShuffle, heroAligned, isSolvable, heroEscaped, clonePieces,
  joltPieces, scatterPieces, passengerFidget, CHAOS_FROM_LEVEL, movePiece, EVENT_KINDS,
  tick, RIDE_SEC, DOORS_OPEN_SEC, PLATFORM_SEC, continueJourney, reverseJourney,
  atJourneyGoal, clearKind, missKind, isLineChangeNext, startPlatform,
  oppositeExitSide, scoreSeconds, rollReboardBonus, BONUS_MIN_SEC, BONUS_MAX_SEC,
  NEXT_TRAIN_WAIT_SEC, TERMINALS, WHEEL_ORDER,
  shortestPath, compressPath, pickRandomTrip,
  STATIONS, stationName,
} from './logic.mjs';

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function noOverlap(pieces) {
  const occ = Array.from({ length: 6 }, () => Array(6).fill(null));
  for (const p of pieces) {
    for (let i = 0; i < p.len; i++) {
      const r = p.axis === 'v' ? p.r + i : p.r;
      const c = p.axis === 'h' ? p.c + i : p.c;
      if (r < 0 || c < 0 || r >= 6 || c >= 6) throw new Error(`oob ${p.id}`);
      if (occ[r][c]) throw new Error(`overlap ${p.id}/${occ[r][c]}`);
      occ[r][c] = p.id;
    }
  }
}

function stateKey(pieces) {
  return pieces.map((p) => `${p.id}:${p.r},${p.c}`).sort().join('|');
}

function minMoves(state, maxNodes = 200000) {
  const meta = {
    exitSide: state.exitSide,
    exitIndex: state.exitIndex,
    blackout: 'off',
    started: true,
    over: false,
    doorsOpen: true,
  };
  const start = clonePieces(state.pieces);
  const seen = new Map([[stateKey(start), 0]]);
  const queue = [start];
  let qi = 0;
  let nodes = 0;
  while (qi < queue.length && nodes < maxNodes) {
    const pieces = queue[qi++];
    const dist = seen.get(stateKey(pieces));
    nodes++;
    const probe = { ...meta, pieces };
    for (const p of pieces) {
      const { neg, pos } = slideLimits(probe, p);
      for (const sign of [-1, 1]) {
        const max = sign < 0 ? neg : pos;
        for (let step = 1; step <= max; step++) {
          const next = clonePieces(pieces);
          const np = next.find((x) => x.id === p.id);
          if (np.axis === 'h') np.c += sign * step;
          else np.r += sign * step;
          if (np.kind === 'you' && heroEscaped({ ...meta, pieces: next }, np)) {
            return dist + 1;
          }
          const k = stateKey(next);
          if (seen.has(k)) continue;
          seen.set(k, dist + 1);
          queue.push(next);
        }
      }
    }
  }
  return -1;
}

for (const lvl of LEVELS) noOverlap(lvl.pieces);

assert(LEVELS.length >= 5, 'need 5+ puzzle templates');
assert(RIDE_SEC === 30 && DOORS_OPEN_SEC === 5, '30s ride / 5s doors');
assert(TERMINALS.length === 6, 'six Kyiv metro terminals');
assert(STATIONS.size >= 50, 'full station set');

// Real map paths
{
  const p = shortestPath('akademmistechko', 'lisova');
  assert(p && p[0] === 'akademmistechko' && p[p.length - 1] === 'lisova', 'M1 end to end');
  assert(p.includes('khreshchatyk'), 'M1 via Khreshchatyk');

  const cross = shortestPath('teremky', 'lisova');
  assert(cross && cross.includes('maidan') && cross.includes('khreshchatyk'), 'M2→M1 transfer');

  const g3 = shortestPath('syrets', 'chervonyi_khutir');
  assert(g3 && g3.includes('zoloti_vorota'), 'M3 via Zoloti Vorota');

  const trip = pickRandomTrip(() => 0.2);
  assert(trip.originId !== trip.destId, 'trip ends differ');
  const packed = compressPath(trip.path, 6);
  assert(packed.length >= 2 && packed.length <= trip.path.length, 'compress helper still works');
  assert(packed[0] === trip.path[0] && packed[packed.length - 1] === trip.path[trip.path.length - 1], 'keep ends');
  // Live trips use the full path — no skipped stations
  const fullTrip = createGame(0, { originId: 'chervonyi_khutir', destId: 'heroiv_dnipra' });
  const fullPath = shortestPath('chervonyi_khutir', 'heroiv_dnipra');
  assert(fullTrip.journey.path.length === fullPath.length, 'play every station on the branch');
  assert(fullTrip.journey.path.join() === fullPath.join(), 'path matches graph');

  // Never Lisova→Lisova (or any same terminal), even under degenerate RNG
  let same = 0;
  for (let i = 0; i < 80; i++) {
    const r = (() => {
      let n = i * 9973 + 13;
      return () => {
        n = (n * 1103515245 + 12345) >>> 0;
        return (n % 10000) / 10000;
      };
    })();
    const t = pickRandomTrip(r);
    assert(t.originId !== t.destId, `same terminals at seed ${i}: ${t.originId}`);
    assert(t.path[0] === t.originId && t.path[t.path.length - 1] === t.destId, 'path pins');
    if (t.originId === 'lisova' && t.destId === 'lisova') same++;
  }
  assert(same === 0, 'lisova→lisova never');
}

const EXPECTED_MIN = {
  osokorky: 6,
  pozniaky: 8,
  khreshchatyk: 10,
  teatralna: 9,
  universytet: 8,
};

for (let i = 0; i < LEVELS.length; i++) {
  const g = createGame(i, { fixed: true });
  assert(isSolvable(g), `level ${i} (${g.levelId}) must be solvable`);
  assert(heroAligned(g, hero(g)), `hero aligned ${g.levelId}`);
  assert(g.chaosMode === (i >= CHAOS_FROM_LEVEL), `chaosMode ${g.levelId}`);
  const moves = minMoves(g);
  const expect = EXPECTED_MIN[g.levelId];
  if (expect != null) {
    assert(moves === expect, `${g.levelId} minMoves want ${expect}, got ${moves}`);
  } else {
    assert(moves >= 6, `${g.levelId} should be non-trivial, got ${moves}`);
  }
}

const g0 = createGame(0, { fixed: true });
startRound(g0);
assert(g0.exitSide === 'right', 'level0 exit right');
assert(g0.phase === 'ride' && !g0.doorsOpen, 'starts riding with doors closed');
assert(Math.abs(g0.rideLeft - RIDE_SEC) < 0.01, 'ride length');
assert(EVENT_KINDS.includes('shake') && EVENT_KINDS.includes('brake'), 'event kinds');

{
  const g = createGame(0, { fixed: true });
  startRound(g);
  const h = hero(g);
  const { pos } = slideLimits(g, h);
  assert(h.c + h.len - 1 + pos < 6 || !g.doorsOpen, 'no full exit while closed');
  g.doorsOpen = true;
  g.phase = 'doors';
  slideLimits(g, h);
}

{
  const g = createGame(0, { fixed: true });
  startRound(g);
  g.blackoutEvery = 0;
  g.nextBlackoutIn = 999;
  const opened = tick(g, RIDE_SEC + 0.05);
  assert(opened.doorsOpened && g.phase === 'doors' && g.doorsOpen, 'doors open after ride');
  assert(Math.abs(g.doorsLeft - DOORS_OPEN_SEC) < 0.2, 'door window');
  // Fixed single-station trip is the goal → miss reverses
  const missed = tick(g, DOORS_OPEN_SEC + 0.05);
  assert(missed.missedStop && g.over && !g.won, 'missed terminal when doors close');
  assert(g.failKind === 'reverse', 'terminal miss is reverse');
}

assert(PLATFORM_SEC === 20, 'platform window');
assert(NEXT_TRAIN_WAIT_SEC === 3.5, 'next train wait');
assert(BONUS_MIN_SEC === 5 && BONUS_MAX_SEC === 10, 'bonus range');
{
  const b = rollReboardBonus(() => 0);
  assert(b === BONUS_MIN_SEC, 'bonus low');
  const b2 = rollReboardBonus(() => 0.999);
  assert(b2 === BONUS_MAX_SEC, 'bonus high');
}

// Mid-line miss → skip forward (not reverse)
{
  const path = shortestPath('lisova', 'teremky');
  let idx = 1;
  for (let i = 0; i < path.length - 1; i++) {
    const probe = createGame(0, {
      journey: {
        originId: path[0], destId: path[path.length - 1], path,
        index: i, heading: 1, stopsDone: i, scoreSec: 0, pendingBonus: 0,
      },
    });
    if (missKind(probe) === 'letOff') { idx = i; break; }
  }
  const g = createGame(0, {
    journey: {
      originId: path[0], destId: path[path.length - 1], path,
      index: idx, heading: 1, stopsDone: idx, scoreSec: 12, pendingBonus: 0,
    },
  });
  assert(missKind(g) === 'letOff', 'mid stop is letOff miss');
  startRound(g);
  g.blackoutEvery = 0;
  g.nextBlackoutIn = 999;
  g.phase = 'doors';
  g.doorsOpen = true;
  g.doorsLeft = 0.01;
  const skip = tick(g, 0.05);
  assert(skip.skippedStop && g.failKind === 'skip', 'ordinary miss skips forward');
  assert(!skip.missedStop, 'ordinary miss is not reverse');
}

// Bonus ride time excluded from score
{
  const g = createGame(0, {
    journey: {
      originId: 'lisova', destId: 'akademmistechko',
      path: ['lisova', 'akademmistechko'],
      index: 0, heading: 1, stopsDone: 0, scoreSec: 0, pendingBonus: 8,
    },
  });
  startRound(g);
  g.blackoutEvery = 0;
  g.nextBlackoutIn = 999;
  assert(g.rideBonusLeft === 8, 'pending bonus applied');
  tick(g, 5);
  assert(Math.abs(scoreSeconds(g) - 0) < 0.01, 'bonus seconds not scored');
  assert(Math.abs(g.rideBonusLeft - 3) < 0.01, 'bonus consumed');
  tick(g, 4);
  assert(scoreSeconds(g) > 0.9 && scoreSeconds(g) < 1.2, 'only overflow scored');
}

// Platform start → miss → wait for next train → retry (same station)
{
  const g = createGame(0, { fixed: true });
  startRound(g);
  g.journey.scoreSec = 40;
  g.exitSide = 'right';
  g.exitIndex = 2;
  const plat = startPlatform(g, () => 0.5);
  assert(plat.scene === 'platform', 'platform scene');
  assert(plat.phase === 'doors' && plat.doorsOpen, 'platform doors open');
  assert(plat.trainPhase === 'docked', 'train docked');
  assert(plat.exitSide === 'left', 'platform door opposite car exit');
  assert(oppositeExitSide('left') === 'right', 'opposite left→right');
  assert(oppositeExitSide('top') === 'bottom', 'opposite top→bottom');
  assert(plat.pendingReboardBonus >= BONUS_MIN_SEC, 'reboard bonus ready');
  assert(scoreSeconds(plat) === 40, 'score carried to platform');
  const station = plat.stationId;
  const missP = tick(plat, PLATFORM_SEC + 0.05);
  assert(missP.missedPlatform, 'missed platform');
  assert(!plat.over, 'stay on platform after miss');
  assert(plat.phase === 'waitTrain', 'waiting for next train');
  assert(plat.trainPhase === 'depart', 'train departing');
  const afterPlat = scoreSeconds(plat);
  assert(afterPlat >= 40 + PLATFORM_SEC - 0.2, 'platform time counted');
  // Mid-wait: still waiting, score ticking
  tick(plat, NEXT_TRAIN_WAIT_SEC * 0.3);
  assert(plat.phase === 'waitTrain' && plat.trainAnim > 0.2, 'train sliding away');
  const arrived = tick(plat, NEXT_TRAIN_WAIT_SEC);
  assert(arrived.trainArrived && arrived.doorsOpened, 'next train arrives');
  assert(plat.phase === 'doors' && plat.doorsOpen, 'doors open again');
  assert(plat.trainPhase === 'docked' && plat.trainAnim === 0, 'new train docked');
  assert(plat.stationId === station, 'same station retry');
  assert(!plat.over, 'still playing');
  assert(
    scoreSeconds(plat) >= afterPlat + NEXT_TRAIN_WAIT_SEC - 0.3,
    'wait time counted in score',
  );
}

// Journey reverse / continue on a real compressed path
{
  const path = compressPath(shortestPath('heroiv_dnipra', 'chervonyi_khutir'), 6);
  let g = createGame(0, {
    journey: {
      originId: path[0],
      destId: path[path.length - 1],
      path,
      index: 1,
      heading: 1,
      stopsDone: 1,
    },
  });
  assert(stationName(g.stationId, 'ua').length > 2, 'ua station name');
  assert(!atJourneyGoal(g), 'mid-route not goal');
  const back = reverseJourney(g, () => 0.5);
  assert(back.journey.heading === -1, 'reversed heading');
  assert(back.journey.index === 0, 'rode back one stop');
  g = createGame(0, {
    journey: {
      originId: path[0],
      destId: path[path.length - 1],
      path,
      index: path.length - 2,
      heading: 1,
      stopsDone: 3,
    },
  });
  const fwd = continueJourney(g);
  assert(fwd.journey.index === path.length - 1, 'continue to last');
  assert(atJourneyGoal(fwd), 'last stop is goal');
  assert(clearKind(fwd) === 'final', 'goal clearKind final');
}

// Fortune wheel: opposite seats are never same line
{
  assert(WHEEL_ORDER.length === 6, 'six terminals on wheel');
  for (let i = 0; i < 6; i++) {
    const a = STATIONS.get(WHEEL_ORDER[i]);
    const b = STATIONS.get(WHEEL_ORDER[(i + 3) % 6]);
    assert(a && b && a.line !== b.line, `wheel opposite ${WHEEL_ORDER[i]}≠${WHEEL_ORDER[(i + 3) % 6]}`);
  }
  const spun = createGame(0, { originId: 'akademmistechko', destId: 'teremky' });
  assert(spun.journey.originId === 'akademmistechko', 'forced origin');
  assert(spun.journey.destId === 'teremky', 'forced dest');
  assert(spun.journey.path[0] === 'akademmistechko', 'path starts origin');
  assert(spun.journey.path[spun.journey.path.length - 1] === 'teremky', 'path ends dest');
}

// Transfer hop is a real exit; mid-line stop is let-off
{
  const path = shortestPath('lisova', 'teremky');
  assert(path && path.length > 4, 'cross-line path');
  let transferIdx = -1;
  for (let i = 0; i < path.length - 1; i++) {
    const g = createGame(0, {
      journey: {
        originId: path[0],
        destId: path[path.length - 1],
        path,
        index: i,
        heading: 1,
        stopsDone: i,
      },
    });
    if (isLineChangeNext(g)) {
      transferIdx = i;
      assert(clearKind(g) === 'transfer', 'transfer clearKind');
      break;
    }
  }
  assert(transferIdx >= 0, 'found transfer on path');
  if (transferIdx > 0) {
    const mid = createGame(0, {
      journey: {
        originId: path[0],
        destId: path[path.length - 1],
        path,
        index: transferIdx - 1,
        heading: 1,
        stopsDone: 1,
      },
    });
    assert(clearKind(mid) === 'letOff', 'pre-transfer is letOff');
  }
}

const g1 = createGame(1, { fixed: true });
startRound(g1);
assert(g1.exitSide === 'left', 'level1 exit left');

const g2 = createGame(2, { fixed: true });
startRound(g2);
assert(g2.exitSide === 'bottom', 'level2 exit bottom');
assert(hero(g2).axis === 'v', 'hero vertical');

const g3 = createGame(3, { fixed: true });
assert(g3.exitSide === 'top', 'teatralna top');

const g4 = createGame(4, { fixed: true });
startRound(g4);
assert(g4.chaosMode, 'universytet chaos');

for (let i = 0; i < LEVELS.length; i++) {
  const g = createGame(i, { fixed: true });
  startRound(g);
  for (let n = 0; n < 8; n++) {
    blackoutShuffle(g, Math.random);
    noOverlap(g.pieces);
    assert(isSolvable(g), `blackout left unsolvable on ${g.levelId} #${n}`);
    assert(heroAligned(g, hero(g)), 'hero still exit-aligned');
  }
  for (const dir of ['n', 's', 'e', 'w']) {
    for (let n = 0; n < 4; n++) {
      joltPieces(g, dir, Math.random);
      noOverlap(g.pieces);
      assert(isSolvable(g), `jolt ${dir} unsolvable on ${g.levelId} #${n}`);
      assert(heroAligned(g, hero(g)), 'hero aligned after jolt');
    }
  }
  for (let n = 0; n < 8; n++) {
    scatterPieces(g, Math.random);
    noOverlap(g.pieces);
    assert(isSolvable(g), `scatter unsolvable on ${g.levelId} #${n}`);
    assert(heroAligned(g, hero(g)), 'hero aligned after scatter');
  }
}

{
  const g = createGame(CHAOS_FROM_LEVEL, { fixed: true });
  startRound(g);
  for (let n = 0; n < 20; n++) {
    passengerFidget(g, Math.random);
    noOverlap(g.pieces);
    assert(isSolvable(g), `fidget unsolvable #${n}`);
  }
  const blockers = g.pieces.filter((p) => p.kind !== 'you');
  let moved = false;
  for (const p of blockers) {
    const { neg, pos } = slideLimits(g, p);
    if (pos >= 1) {
      movePiece(g, p.id, 1);
      moved = true;
      break;
    }
    if (neg >= 1) {
      movePiece(g, p.id, -1);
      moved = true;
      break;
    }
  }
  assert(moved, 'should find a move on chaos level');
  noOverlap(g.pieces);
  assert(isSolvable(g), 'after chaos move still solvable');
}

console.log('metro logic-test: ok');
