/**
 * Comic-style top-down Kyiv metro car drawing.
 * Thick ink outlines, flat fills, readable silhouettes — not fillRect primitives.
 */

import { SIZE, cellsOf, isLineChangeNext } from './logic.mjs';

const INK = '#1a1520';
const FLOOR = '#c4b8a8';
const FLOOR_DARK = '#b0a494';
const SEAT = '#d4a574';
const SEAT_BACK = '#b8895c';
const METAL = '#5a7a8c';
const METAL_DARK = '#3d5666';
const ACCENT = '#e8c84a';
const DOOR_GLOW = '#f0e6c8';

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function inkStroke(ctx, width = 2.5) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
}

/** Full scene: car shell + board + pieces. */
export function drawScene(ctx, layout, state, opts = {}) {
  const { W, H, boardX, boardY, cell } = layout;
  const lang = opts.lang || 'ua';
  ctx.clearRect(0, 0, W, H);

  const shake = state.shake || 0;
  const jolting = shake > 0.02 && state.eventKind && state.eventKind !== 'blackout';
  ctx.save();
  if (jolting) {
    const amp = shake * (cell ? cell * 0.12 : 6);
    const bounce = state.blackout === 'out' ? 1 : state.blackout === 'shuffle' ? 0.7 : 0.25;
    const t = state.blackoutT || 0;
    let ox;
    let oy;
    if (state.eventKind === 'shake' || !state.joltDir) {
      // Chaotic tumble — not a neat left/right shove
      ox = Math.sin(t * 53) * amp + Math.cos(t * 31) * amp * 0.55;
      oy = Math.cos(t * 47) * amp + Math.sin(t * 29) * amp * 0.55;
      ctx.translate(ox * bounce, oy * bounce);
      ctx.rotate(Math.sin(t * 37) * shake * 0.045);
    } else {
      const dir = state.joltDir;
      ox = dir === 'e' ? amp : dir === 'w' ? -amp : (Math.sin(t * 48) * amp * 0.45);
      oy = dir === 's' ? amp : dir === 'n' ? -amp : (Math.cos(t * 52) * amp * 0.45);
      ctx.translate(ox * bounce, oy * bounce);
    }
  }

  drawBackdrop(ctx, W, H);
  if (state.scene === 'platform') {
    drawPlatformShell(ctx, layout, state);
  } else {
    drawCarShell(ctx, layout, state);
  }
  drawFloor(ctx, layout, state);
  drawSeatBenches(ctx, boardX, boardY, cell);
  drawPoles(ctx, boardX, boardY, cell);
  drawGridHints(ctx, boardX, boardY, cell);
  drawExitLane(ctx, layout, state);

  const order = [...state.pieces].sort((a, b) => {
    if (a.kind === 'you') return 1;
    if (b.kind === 'you') return -1;
    return a.r - b.r || a.c - b.c;
  });

  for (const p of order) {
    const selected = p.id === state.selectedId;
    const drag = opts.drag && opts.drag.id === p.id ? opts.drag : null;
    drawPiece(ctx, p, boardX, boardY, cell, selected, drag);
  }

  drawDoors(ctx, layout, state, opts.doorOpen || 0, lang);
  if (state.scene === 'platform') drawPlatformTrain(ctx, layout, state);
  ctx.restore();
  drawEventOverlay(ctx, layout, state, lang);
  drawDoorsPhaseBanner(ctx, layout, state, lang);
}

function drawBackdrop(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1e2a38');
  g.addColorStop(0.45, '#243446');
  g.addColorStop(1, '#151c28');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // soft tunnel vignette
  const vg = ctx.createRadialGradient(W * 0.55, H * 0.45, H * 0.1, W * 0.5, H * 0.5, H * 0.75);
  vg.addColorStop(0, '#0000');
  vg.addColorStop(1, '#0a101888');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

function drawCarShell(ctx, layout, state) {
  const { boardX, boardY, cell, padL, padR, padT, padB } = layout;
  const x = boardX - padL;
  const y = boardY - padT;
  const w = SIZE * cell + padL + padR;
  const h = SIZE * cell + padT + padB;

  roundRect(ctx, x, y, w, h, 28);
  const body = ctx.createLinearGradient(x, y, x + w, y);
  body.addColorStop(0, '#3a5f72');
  body.addColorStop(0.5, '#4a7388');
  body.addColorStop(1, '#355a6c');
  ctx.fillStyle = body;
  ctx.fill();
  inkStroke(ctx, 3.5);
  ctx.stroke();

  roundRect(ctx, x + 8, y + 10, w - 16, h - 20, 18);
  ctx.fillStyle = '#2a4554';
  ctx.fill();
  inkStroke(ctx, 2);
  ctx.stroke();

  // Ceiling lamps (dim during blackout)
  const dim = state.blackout === 'out' || state.blackout === 'shuffle';
  ctx.fillStyle = dim ? '#4a5568' : '#d8dde4';
  roundRect(ctx, boardX + 4, boardY - Math.min(22, padT * 0.55), SIZE * cell - 8, 12, 5);
  ctx.fill();
  inkStroke(ctx, 1.5);
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const lx = boardX + cell * (1 + i * 1.5);
    ctx.fillStyle = dim ? '#64748b' : '#fff6c8';
    ctx.beginPath();
    ctx.ellipse(lx, boardY - Math.min(16, padT * 0.4), 9, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Platform apron around the crowd board (tiles + track edge). */
function drawPlatformShell(ctx, layout, state) {
  const { boardX, boardY, cell, padL, padR, padT, padB } = layout;
  const x = boardX - padL;
  const y = boardY - padT;
  const w = SIZE * cell + padL + padR;
  const h = SIZE * cell + padT + padB;

  roundRect(ctx, x, y, w, h, 22);
  const body = ctx.createLinearGradient(x, y, x, y + h);
  body.addColorStop(0, '#3d4654');
  body.addColorStop(0.55, '#2f3642');
  body.addColorStop(1, '#252b36');
  ctx.fillStyle = body;
  ctx.fill();
  inkStroke(ctx, 3.5);
  ctx.stroke();

  // Yellow safety strip toward boarding side
  const side = state.exitSide;
  ctx.fillStyle = '#e8c84a';
  ctx.globalAlpha = 0.85;
  if (side === 'left') ctx.fillRect(x + 6, y + 14, 7, h - 28);
  else if (side === 'right') ctx.fillRect(x + w - 13, y + 14, 7, h - 28);
  else if (side === 'top') ctx.fillRect(x + 14, y + 6, w - 28, 7);
  else ctx.fillRect(x + 14, y + h - 13, w - 28, 7);
  ctx.globalAlpha = 1;
}

/**
 * Simple comic train sliding along the boarding edge.
 * trainAnim: 0 = docked, 1 = fully off-screen.
 */
function drawPlatformTrain(ctx, layout, state) {
  const { boardX, boardY, cell, padL, padR, padT, padB, W, H } = layout;
  const side = state.exitSide || 'right';
  const anim = Math.max(0, Math.min(1, state.trainAnim || 0));
  const phase = state.trainPhase || 'docked';
  if (phase === 'depart' && anim >= 0.98) return;
  if (phase === 'arrive' && anim >= 0.98) return;

  const boardW = SIZE * cell;
  const boardH = SIZE * cell;
  const carLen = boardW * 0.92;
  const carTh = Math.max(22, Math.min(padL, padR, padT, padB) * 0.72 || 28);
  const travel = Math.max(W, H) * 1.15;

  let x;
  let y;
  let w;
  let h;
  let along = 0;

  if (side === 'left' || side === 'right') {
    w = carTh;
    h = carLen;
    const baseX = side === 'left'
      ? boardX - padL + 4
      : boardX + boardW + padR - carTh - 4;
    const baseY = boardY + (boardH - carLen) * 0.5;
    // Depart upward, arrive from below (or reverse on arrive for variety)
    const dir = phase === 'arrive' ? 1 : -1;
    along = dir * anim * travel;
    x = baseX;
    y = baseY + along;
  } else {
    w = carLen;
    h = carTh;
    const baseX = boardX + (boardW - carLen) * 0.5;
    const baseY = side === 'top'
      ? boardY - padT + 4
      : boardY + boardH + padB - carTh - 4;
    const dir = phase === 'arrive' ? 1 : -1;
    along = dir * anim * travel;
    x = baseX + along;
    y = baseY;
  }

  ctx.save();
  ctx.globalAlpha = phase === 'docked' ? 1 : 0.92;

  // Body
  roundRect(ctx, x, y, w, h, 10);
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#5b8fa8');
  g.addColorStop(0.5, '#4a7a92');
  g.addColorStop(1, '#3a6278');
  ctx.fillStyle = g;
  ctx.fill();
  inkStroke(ctx, 2.5);
  ctx.stroke();

  // Windows / doors stripe
  const vertical = side === 'left' || side === 'right';
  ctx.fillStyle = '#dce9f0';
  if (vertical) {
    const ww = Math.max(6, w * 0.45);
    const wx = x + (w - ww) * 0.5;
    for (let i = 0; i < 4; i++) {
      const wy = y + h * (0.12 + i * 0.2);
      roundRect(ctx, wx, wy, ww, h * 0.12, 3);
      ctx.fill();
      inkStroke(ctx, 1.2);
      ctx.stroke();
    }
  } else {
    const wh = Math.max(6, h * 0.45);
    const wy = y + (h - wh) * 0.5;
    for (let i = 0; i < 4; i++) {
      const wx = x + w * (0.12 + i * 0.2);
      roundRect(ctx, wx, wy, w * 0.12, wh, 3);
      ctx.fill();
      inkStroke(ctx, 1.2);
      ctx.stroke();
    }
  }

  // Headlight when arriving
  if (phase === 'arrive' && anim > 0.15) {
    ctx.fillStyle = '#ffe9a8';
    ctx.globalAlpha = 0.75;
    if (vertical) {
      const cy = along > 0 ? y : y + h;
      ctx.beginPath();
      ctx.arc(x + w * 0.5, cy, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const cx = along > 0 ? x : x + w;
      ctx.beginPath();
      ctx.arc(cx, y + h * 0.5, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawFloor(ctx, layout, state) {
  const { boardX, boardY, cell } = layout;
  const w = SIZE * cell;
  const h = SIZE * cell;
  const side = state.exitSide;
  const idx = state.exitIndex;

  ctx.fillStyle = FLOOR;
  ctx.fillRect(boardX, boardY, w, h);

  ctx.save();
  ctx.beginPath();
  ctx.rect(boardX, boardY, w, h);
  ctx.clip();
  for (let i = 0; i < 40; i++) {
    const gx = boardX + ((i * 97) % (w - 4));
    const gy = boardY + ((i * 53) % (h - 4));
    ctx.fillStyle = i % 2 ? '#00000008' : '#ffffff0a';
    ctx.fillRect(gx, gy, 3, 3);
  }

  ctx.fillStyle = FLOOR_DARK;
  ctx.globalAlpha = 0.45;
  ctx.fillRect(boardX, boardY, cell * 0.55, h);
  ctx.fillRect(boardX + w - cell * 0.55, boardY, cell * 0.55, h);
  ctx.globalAlpha = 1;

  // Yellow exit lane toward doors
  if (side === 'left' || side === 'right') {
    const sy = boardY + idx * cell;
    const lane = ctx.createLinearGradient(
      side === 'right' ? boardX : boardX + w,
      sy,
      side === 'right' ? boardX + w : boardX,
      sy,
    );
    lane.addColorStop(0, '#e8c84a00');
    lane.addColorStop(0.4, '#e8c84a44');
    lane.addColorStop(1, '#e8c84aaa');
    ctx.fillStyle = lane;
    ctx.fillRect(boardX, sy + 2, w, cell - 4);
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = '#c9a20e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(boardX + 6, sy + cell * 0.5);
    ctx.lineTo(boardX + w - 6, sy + cell * 0.5);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    const sx = boardX + idx * cell;
    const lane = ctx.createLinearGradient(
      sx,
      side === 'bottom' ? boardY : boardY + h,
      sx,
      side === 'bottom' ? boardY + h : boardY,
    );
    lane.addColorStop(0, '#e8c84a00');
    lane.addColorStop(0.4, '#e8c84a44');
    lane.addColorStop(1, '#e8c84aaa');
    ctx.fillStyle = lane;
    ctx.fillRect(sx + 2, boardY, cell - 4, h);
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = '#c9a20e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx + cell * 0.5, boardY + 6);
    ctx.lineTo(sx + cell * 0.5, boardY + h - 6);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(boardX + 0.5, boardY + 0.5, w - 1, h - 1);
  ctx.restore();
}

function drawExitLane(ctx, layout, state) {
  const { boardX, boardY, cell } = layout;
  const side = state.exitSide;
  const idx = state.exitIndex;
  const pulse = 0.55 + 0.45 * Math.sin(performance.now() / 320);
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = ACCENT;

  const drawChevron = (cx, cy, dir) => {
    ctx.beginPath();
    if (dir === 'right') {
      ctx.moveTo(cx, cy - 10); ctx.lineTo(cx + 12, cy); ctx.lineTo(cx, cy + 10);
    } else if (dir === 'left') {
      ctx.moveTo(cx, cy - 10); ctx.lineTo(cx - 12, cy); ctx.lineTo(cx, cy + 10);
    } else if (dir === 'down') {
      ctx.moveTo(cx - 10, cy); ctx.lineTo(cx, cy + 12); ctx.lineTo(cx + 10, cy);
    } else {
      ctx.moveTo(cx - 10, cy); ctx.lineTo(cx, cy - 12); ctx.lineTo(cx + 10, cy);
    }
    ctx.closePath();
    ctx.fill();
    inkStroke(ctx, 1.5);
    ctx.stroke();
  };

  if (side === 'right') {
    const y = boardY + idx * cell + cell * 0.5;
    for (let i = 0; i < 3; i++) drawChevron(boardX + SIZE * cell - cell * 0.55 - i * 14, y, 'right');
  } else if (side === 'left') {
    const y = boardY + idx * cell + cell * 0.5;
    for (let i = 0; i < 3; i++) drawChevron(boardX + cell * 0.55 + i * 14, y, 'left');
  } else if (side === 'bottom') {
    const x = boardX + idx * cell + cell * 0.5;
    for (let i = 0; i < 3; i++) drawChevron(x, boardY + SIZE * cell - cell * 0.55 - i * 14, 'down');
  } else {
    const x = boardX + idx * cell + cell * 0.5;
    for (let i = 0; i < 3; i++) drawChevron(x, boardY + cell * 0.55 + i * 14, 'up');
  }
  ctx.restore();
}

function drawSeatBenches(ctx, boardX, boardY, cell) {
  // left / right bench suggestions under pieces (decorative, don't block logic)
  for (const side of [0, 5]) {
    for (let r = 0; r < SIZE; r++) {
      const x = boardX + side * cell + 4;
      const y = boardY + r * cell + 6;
      const w = cell - 8;
      const h = cell - 12;
      roundRect(ctx, x, y, w, h, 8);
      ctx.fillStyle = side === 0 ? SEAT : SEAT_BACK;
      ctx.globalAlpha = 0.35;
      ctx.fill();
      ctx.globalAlpha = 1;
      inkStroke(ctx, 1.2);
      ctx.globalAlpha = 0.35;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}

function drawPoles(ctx, boardX, boardY, cell) {
  const poles = [
    [1.05, 1.5],
    [1.05, 4.5],
    [4.95, 1.5],
    [4.95, 4.5],
  ];
  for (const [pc, pr] of poles) {
    const x = boardX + pc * cell;
    const y0 = boardY + 4;
    const y1 = boardY + SIZE * cell - 4;
    ctx.strokeStyle = METAL;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x, y1);
    ctx.stroke();
    inkStroke(ctx, 1.5);
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x, y1);
    ctx.stroke();
    // handhold
    ctx.fillStyle = METAL_DARK;
    ctx.beginPath();
    ctx.arc(x, boardY + pr * cell, 5, 0, Math.PI * 2);
    ctx.fill();
    inkStroke(ctx, 1.5);
    ctx.stroke();
  }
}

function drawGridHints(ctx, boardX, boardY, cell) {
  ctx.save();
  ctx.strokeStyle = '#1a152014';
  ctx.lineWidth = 1;
  for (let i = 1; i < SIZE; i++) {
    ctx.beginPath();
    ctx.moveTo(boardX + i * cell, boardY);
    ctx.lineTo(boardX + i * cell, boardY + SIZE * cell);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(boardX, boardY + i * cell);
    ctx.lineTo(boardX + SIZE * cell, boardY + i * cell);
    ctx.stroke();
  }
  ctx.restore();
}

function drawDoors(ctx, layout, state, openT, lang = 'ua') {
  const { boardX, boardY, cell, doorW } = layout;
  const gap = Math.max(48, doorW);
  const side = state.exitSide;
  const idx = state.exitIndex;
  const open = Math.max(0, Math.min(1, openT));
  const openNow = openT > 0.55 || state.doorsOpen;
  const label = openNow
    ? (lang === 'en' ? 'OPEN' : 'ВІДЧИНЕНО')
    : (lang === 'en' ? 'DOORS' : 'ДВЕРІ');
  const horiz = side === 'left' || side === 'right';

  let frameX;
  let frameY;
  let frameW;
  let frameH;
  let midX;
  let midY;

  if (horiz) {
    midY = boardY + idx * cell + cell * 0.5;
    frameH = cell * 1.55;
    frameW = gap + 10;
    frameY = midY - frameH * 0.5;
    frameX = side === 'right' ? boardX + SIZE * cell - 2 : boardX - frameW + 2;
    midX = frameX + frameW * 0.5;
  } else {
    midX = boardX + idx * cell + cell * 0.5;
    frameW = cell * 1.55;
    frameH = gap + 10;
    frameX = midX - frameW * 0.5;
    frameY = side === 'bottom' ? boardY + SIZE * cell - 2 : boardY - frameH + 2;
    midY = frameY + frameH * 0.5;
  }

  roundRect(ctx, frameX - 2, frameY - 2, frameW + 4, frameH + 4, 10);
  ctx.fillStyle = '#1a2a34';
  ctx.fill();
  inkStroke(ctx, 3);
  ctx.stroke();

  const glow = ctx.createLinearGradient(frameX, frameY, frameX + frameW, frameY + frameH);
  glow.addColorStop(0, '#fff6d0');
  glow.addColorStop(0.55, '#e8d9a8');
  glow.addColorStop(1, '#8fa8b8');
  ctx.fillStyle = glow;
  roundRect(ctx, frameX + 4, frameY + 4, frameW - 8, frameH - 8, 6);
  ctx.fill();

  const panel = Math.max(4, (horiz ? frameH : frameW) * 0.18 * (1 - open * 0.85));
  ctx.fillStyle = '#5a7d8e';
  if (horiz) {
    roundRect(ctx, frameX + 6, frameY + 6, frameW - 12, panel, 4);
    ctx.fill();
    inkStroke(ctx, 2);
    ctx.stroke();
    roundRect(ctx, frameX + 6, frameY + frameH - 6 - panel, frameW - 12, panel, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ACCENT;
    ctx.fillRect(side === 'right' ? frameX : frameX + frameW - 7, frameY + 12, 7, frameH - 24);
  } else {
    roundRect(ctx, frameX + 6, frameY + 6, panel, frameH - 12, 4);
    ctx.fill();
    inkStroke(ctx, 2);
    ctx.stroke();
    roundRect(ctx, frameX + frameW - 6 - panel, frameY + 6, panel, frameH - 12, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ACCENT;
    ctx.fillRect(frameX + 12, side === 'bottom' ? frameY : frameY + frameH - 7, frameW - 24, 7);
  }

  const badgeW = 72;
  const badgeH = 20;
  let bx = midX - badgeW * 0.5;
  let by = horiz ? frameY - 24 : (side === 'top' ? frameY - 24 : frameY + frameH + 4);
  if (side === 'left') {
    bx = frameX - 4;
    by = frameY - 24;
  }
  roundRect(ctx, bx, by, badgeW, badgeH, 5);
  ctx.fillStyle = ACCENT;
  ctx.fill();
  inkStroke(ctx, 2);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = `900 ${Math.max(10, Math.floor(cell * 0.28))}px system-ui,sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, bx + badgeW * 0.5, by + 10);

  ctx.fillStyle = INK;
  ctx.beginPath();
  if (side === 'right') {
    ctx.moveTo(midX - 8, midY - 8); ctx.lineTo(midX + 8, midY); ctx.lineTo(midX - 8, midY + 8);
  } else if (side === 'left') {
    ctx.moveTo(midX + 8, midY - 8); ctx.lineTo(midX - 8, midY); ctx.lineTo(midX + 8, midY + 8);
  } else if (side === 'bottom') {
    ctx.moveTo(midX - 8, midY - 8); ctx.lineTo(midX, midY + 8); ctx.lineTo(midX + 8, midY - 8);
  } else {
    ctx.moveTo(midX - 8, midY + 8); ctx.lineTo(midX, midY - 8); ctx.lineTo(midX + 8, midY + 8);
  }
  ctx.closePath();
  ctx.fill();
}

function drawDoorsPhaseBanner(ctx, layout, state, lang = 'ua') {
  if (state.phase !== 'doors' || state.over || !state.started) return;
  const { W, H, cell } = layout;
  const pulse = 0.65 + 0.35 * Math.sin((state.doorsLeft || 0) * 8);
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#fb7185';
  ctx.font = `900 ${Math.max(14, Math.floor(cell * 0.36))}px system-ui,sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (state.scene === 'platform') {
    if (state.phase === 'waitTrain') {
      ctx.fillStyle = '#94a3b8';
      const waitMsg = state.trainPhase === 'arrive'
        ? (lang === 'en' ? 'NEXT TRAIN…' : 'НАСТУПНИЙ ПОЇЗД…')
        : (lang === 'en' ? 'TRAIN LEFT — WAIT' : 'ПОЇЗД ПІШОВ — ЧЕКАЙ');
      ctx.fillText(waitMsg, W * 0.5, H * 0.11);
    } else {
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(
        lang === 'en' ? 'PLATFORM — BOARD THE TRAIN!' : 'ПЕРРОН — ЗАХОДЬ У ВАГОН!',
        W * 0.5,
        H * 0.11,
      );
    }
  } else {
    const transfer = isLineChangeNext(state);
    if (transfer) ctx.fillStyle = '#7dd3fc';
    const banner = transfer
      ? (lang === 'en' ? 'TRANSFER — EXIT FOR REAL!' : 'ПЕРЕСАДКА — ВИЙДИ ПО-СПРАВЖНЬОМУ!')
      : (lang === 'en' ? 'DOORS — LET THEM OFF!' : 'ДВЕРІ — ВИПУСТИ ПАСАЖИРІВ!');
    ctx.fillText(banner, W * 0.5, H * 0.11);
  }
  ctx.restore();
}

function eventBanner(kind, lang) {
  const ua = {
    blackout: { icon: '💡', title: 'БЛЕКАУТ' },
    shake: { icon: '〰️', title: 'ТРЯСКА' },
    brake: { icon: '🛑', title: 'ГАЛЬМА!' },
    accel: { icon: '🚀', title: 'РУШИЛИ!' },
  };
  const en = {
    blackout: { icon: '💡', title: 'BLACKOUT' },
    shake: { icon: '〰️', title: 'SHAKE' },
    brake: { icon: '🛑', title: 'BRAKE!' },
    accel: { icon: '🚀', title: 'LURCH!' },
  };
  return (lang === 'en' ? en : ua)[kind] || ua.blackout;
}

function drawEventOverlay(ctx, layout, state, lang = 'ua') {
  if (!state.blackout || state.blackout === 'off') return;
  const kind = state.eventKind || 'blackout';
  const { W, H, boardX, boardY, cell } = layout;
  const banner = eventBanner(kind, lang);

  ctx.save();

  if (kind === 'blackout') {
    let alpha = 0;
    if (state.blackout === 'out') alpha = Math.min(0.92, 0.25 + state.blackoutT * 1.4);
    else if (state.blackout === 'shuffle') alpha = 0.88;
    else if (state.blackout === 'back') alpha = Math.max(0, 0.85 - state.blackoutT * 1.6);
    if (alpha > 0.02) {
      ctx.fillStyle = `rgba(4,8,14,${alpha})`;
      ctx.fillRect(0, 0, W, H);
      const you = state.pieces.find((p) => p.kind === 'you');
      if (you && you.r >= 0 && you.c >= 0 && you.r < SIZE && you.c < SIZE) {
        const cx = boardX + (you.c + (you.axis === 'h' ? you.len * 0.5 : 0.5)) * cell;
        const cy = boardY + (you.r + (you.axis === 'v' ? you.len * 0.5 : 0.5)) * cell;
        const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, cell * 1.6);
        g.addColorStop(0, 'rgba(255,240,180,0.35)');
        g.addColorStop(1, 'rgba(255,240,180,0)');
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, cell * 1.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
    }
  } else {
    // Motion flash — warm for accel, cool for brake, yellow for shake
    let alpha = 0;
    if (state.blackout === 'out') alpha = Math.min(0.35, 0.1 + state.blackoutT * 0.7);
    else if (state.blackout === 'shuffle') alpha = 0.28;
    else if (state.blackout === 'back') alpha = Math.max(0, 0.22 - state.blackoutT * 0.5);
    if (alpha > 0.02) {
      const tint = kind === 'brake' ? `rgba(40,80,140,${alpha})`
        : kind === 'accel' ? `rgba(180,90,40,${alpha})`
          : `rgba(200,180,60,${alpha * 0.85})`;
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, W, H);
    }
  }

  if (state.blackout === 'out' || state.blackout === 'shuffle') {
    ctx.fillStyle = '#f8fafc';
    ctx.globalAlpha = 0.95;
    ctx.font = `900 ${Math.max(16, Math.floor(cell * 0.45))}px system-ui,sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.blackout === 'shuffle' ? '…' : banner.icon, W * 0.5, H * 0.18);
    ctx.font = `800 ${Math.max(12, Math.floor(cell * 0.32))}px system-ui,sans-serif`;
    ctx.fillText(banner.title, W * 0.5, H * 0.24);
  }
  ctx.restore();
}

function pieceRect(piece, boardX, boardY, cell, drag) {
  let r = piece.r;
  let c = piece.c;
  if (drag) {
    if (piece.axis === 'h') c += drag.delta;
    else r += drag.delta;
  }
  const x = boardX + c * cell + 3;
  const y = boardY + r * cell + 3;
  const w = (piece.axis === 'h' ? piece.len : 1) * cell - 6;
  const h = (piece.axis === 'v' ? piece.len : 1) * cell - 6;
  return { x, y, w, h, r, c };
}

export function drawPiece(ctx, piece, boardX, boardY, cell, selected, drag) {
  const { x, y, w, h } = pieceRect(piece, boardX, boardY, cell, drag);
  const isYou = piece.kind === 'you';

  if (selected) {
    ctx.save();
    ctx.shadowColor = isYou ? '#f5c518cc' : '#ffffff66';
    ctx.shadowBlur = 12;
    roundRect(ctx, x - 1, y - 1, w + 2, h + 2, 12);
    ctx.fillStyle = isYou ? '#f5c51855' : '#ffffff22';
    ctx.fill();
    ctx.restore();
  }

  switch (piece.kind) {
    case 'you':
      drawYou(ctx, x, y, w, h, piece.axis);
      break;
    case 'stroller':
      drawStroller(ctx, x, y, w, h, piece.tint, piece.axis);
      break;
    case 'bag':
      drawBag(ctx, x, y, w, h, piece.tint, piece.axis);
      break;
    case 'bike':
      drawBike(ctx, x, y, w, h, piece.tint, piece.axis);
      break;
    case 'couple':
      // One person + shopping bags (never two heads)
      drawShopper(ctx, x, y, w, h, piece.tint, piece.axis);
      break;
    case 'sit':
      drawSitter(ctx, x, y, w, h, piece.tint, piece.axis);
      break;
    default:
      drawStandee(ctx, x, y, w, h, piece.tint, piece.axis);
  }
}

function coatBody(ctx, x, y, w, h, fill, radius = 10) {
  roundRect(ctx, x, y, w, h, radius);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, shade(fill, 18));
  g.addColorStop(1, shade(fill, -12));
  ctx.fillStyle = g;
  ctx.fill();
  inkStroke(ctx, 2.4);
  ctx.stroke();
}

/** Single head — always one face per piece. */
function head(ctx, cx, cy, r, skin = '#f0c9a0') {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = skin;
  ctx.fill();
  inkStroke(ctx, 2);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(cx - r * 0.28, cy - r * 0.08, Math.max(1.2, r * 0.11), 0, Math.PI * 2);
  ctx.arc(cx + r * 0.28, cy - r * 0.08, Math.max(1.2, r * 0.11), 0, Math.PI * 2);
  ctx.fill();
}

/** Where the single head sits: near the "front" of a long block. */
function headAnchor(x, y, w, h, axis) {
  const r = Math.min(w, h) * 0.28;
  if (axis === 'h') {
    return { cx: x + Math.min(w * 0.38, h * 0.55), cy: y + h * 0.42, r };
  }
  return { cx: x + w * 0.5, cy: y + Math.min(h * 0.32, w * 0.55), r };
}

function drawYou(ctx, x, y, w, h, axis) {
  coatBody(ctx, x, y, w, h, '#f0c419', 12);
  const { cx, cy, r } = headAnchor(x, y, w, h, axis || 'h');
  // backpack behind head
  ctx.fillStyle = '#3a2e1a';
  roundRect(ctx, cx + r * 0.55, cy - r * 0.35, r * 0.85, r * 1.1, 3);
  ctx.fill();
  inkStroke(ctx, 1.5);
  ctx.stroke();
  head(ctx, cx, cy, r);
  // Я badge — always readable
  const bw = Math.min(28, w * 0.36);
  const bh = Math.min(22, h * 0.32);
  const bx = x + w - bw - 5;
  const by = y + h - bh - 5;
  roundRect(ctx, bx, by, bw, bh, 5);
  ctx.fillStyle = '#fff';
  ctx.fill();
  inkStroke(ctx, 1.8);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = `900 ${Math.floor(bh * 0.7)}px system-ui,sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Я', bx + bw * 0.5, by + bh * 0.52);
}

/** One standing passenger; long blocks = coat / scarf trailing, not extra heads. */
function drawStandee(ctx, x, y, w, h, tint, axis) {
  const fill = tint || '#4a5d3b';
  coatBody(ctx, x, y, w, h, fill, 11);
  const { cx, cy, r } = headAnchor(x, y, w, h, axis);
  head(ctx, cx, cy, r);
  // trailing coat fold / scarf to fill length
  ctx.strokeStyle = shade(fill, -25);
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (axis === 'h') {
    ctx.moveTo(cx + r * 1.1, cy + r * 0.2);
    ctx.quadraticCurveTo(x + w * 0.7, y + h * 0.7, x + w - 8, y + h * 0.55);
  } else {
    ctx.moveTo(cx, cy + r * 1.05);
    ctx.quadraticCurveTo(x + w * 0.65, y + h * 0.55, x + w * 0.45, y + h - 8);
  }
  ctx.stroke();
  // phone
  const pw = Math.min(9, w * 0.16);
  const ph = Math.min(14, h * 0.2);
  roundRect(ctx, x + w - pw - 6, y + h - ph - 6, pw, ph, 2);
  ctx.fillStyle = '#7dd3fc';
  ctx.fill();
  inkStroke(ctx, 1.2);
  ctx.stroke();
}

function drawSitter(ctx, x, y, w, h, tint, axis) {
  const fill = tint || '#3d6b8c';
  coatBody(ctx, x, y, w, h, fill, 10);
  // seat cushion strip (reads as furniture, not people)
  ctx.fillStyle = shade(SEAT, -8);
  if (axis === 'h') {
    roundRect(ctx, x + 5, y + h * 0.62, w - 10, h * 0.28, 5);
  } else {
    roundRect(ctx, x + w * 0.18, y + 5, w * 0.64, h - 10, 5);
  }
  ctx.fill();
  inkStroke(ctx, 1.4);
  ctx.stroke();
  const { cx, cy, r } = headAnchor(x, y, w, h, axis);
  head(ctx, cx, cy, r * 0.95);
}

/** Shopper: one head + bags along the block. */
function drawShopper(ctx, x, y, w, h, tint, axis) {
  const fill = tint || '#6b3a4a';
  coatBody(ctx, x, y, w, h, fill, 12);
  const { cx, cy, r } = headAnchor(x, y, w, h, axis);
  head(ctx, cx, cy, r);
  // shopping bags (rects with handles) — fill length without faces
  const bags = axis === 'h'
    ? [
        [x + w * 0.55, y + h * 0.35, w * 0.18, h * 0.45],
        [x + w * 0.76, y + h * 0.4, w * 0.16, h * 0.4],
      ]
    : [
        [x + w * 0.2, y + h * 0.55, w * 0.28, h * 0.28],
        [x + w * 0.52, y + h * 0.62, w * 0.28, h * 0.26],
      ];
  for (const [bx, by, bw, bh] of bags) {
    roundRect(ctx, bx, by, bw, bh, 3);
    ctx.fillStyle = '#c4a574';
    ctx.fill();
    inkStroke(ctx, 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx + bw * 0.25, by);
    ctx.quadraticCurveTo(bx + bw * 0.5, by - 6, bx + bw * 0.75, by);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawBag(ctx, x, y, w, h, tint, axis = 'h') {
  const fill = tint || '#8a6b2f';
  // Soft pad under luggage
  roundRect(ctx, x + 2, y + 2, w - 4, h - 4, 10);
  ctx.fillStyle = '#d8cfc2';
  ctx.fill();
  inkStroke(ctx, 1.5);
  ctx.stroke();

  // Suitcase body (no head)
  const bx = x + w * 0.12;
  const by = y + h * 0.16;
  const bw = w * 0.76;
  const bh = h * 0.68;
  coatBody(ctx, bx, by, bw, bh, fill, 7);

  // Zipper seam along long axis
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (axis === 'h') {
    ctx.moveTo(bx + 6, by + bh * 0.5);
    ctx.lineTo(bx + bw - 6, by + bh * 0.5);
  } else {
    ctx.moveTo(bx + bw * 0.5, by + 6);
    ctx.lineTo(bx + bw * 0.5, by + bh - 6);
  }
  ctx.stroke();

  // Handle
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  if (axis === 'h') {
    ctx.moveTo(bx + bw * 0.28, by + 2);
    ctx.quadraticCurveTo(bx + bw * 0.5, by - 7, bx + bw * 0.72, by + 2);
  } else {
    ctx.moveTo(bx + 2, by + bh * 0.28);
    ctx.quadraticCurveTo(bx - 7, by + bh * 0.5, bx + 2, by + bh * 0.72);
  }
  ctx.stroke();

  // Tag
  roundRect(ctx, bx + bw * 0.36, by + bh * 0.36, bw * 0.28, bh * 0.18, 2);
  ctx.fillStyle = ACCENT;
  ctx.fill();
  inkStroke(ctx, 1.2);
  ctx.stroke();
}

function drawStroller(ctx, x, y, w, h, tint, axis) {
  const fill = tint || '#2a6f8f';
  roundRect(ctx, x + 2, y + 2, w - 4, h - 4, 10);
  ctx.fillStyle = '#d8cfc2';
  ctx.fill();
  inkStroke(ctx, 1.5);
  ctx.stroke();

  // Canopy
  const canopyH = Math.min(20, h * 0.22);
  roundRect(ctx, x + 8, y + 5, w - 16, canopyH, 6);
  ctx.fillStyle = shade(fill, 18);
  ctx.fill();
  inkStroke(ctx, 1.8);
  ctx.stroke();

  // Bassinet / seat
  coatBody(ctx, x + 9, y + canopyH + 4, w - 18, h * 0.38, fill, 6);

  // Handle bar
  ctx.strokeStyle = METAL_DARK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (axis === 'v') {
    ctx.moveTo(x + 10, y + h * 0.72);
    ctx.lineTo(x + w - 10, y + h * 0.72);
  } else {
    ctx.moveTo(x + w * 0.72, y + 10);
    ctx.lineTo(x + w * 0.72, y + h - 10);
  }
  ctx.stroke();

  const wheels = axis === 'v'
    ? [[0.25, 0.88], [0.75, 0.88], [0.25, 0.55], [0.75, 0.55]]
    : [[0.15, 0.3], [0.15, 0.7], [0.85, 0.3], [0.85, 0.7]];
  for (const [wx, wy] of wheels) {
    ctx.beginPath();
    ctx.arc(x + w * wx, y + h * wy, Math.min(w, h) * 0.08, 0, Math.PI * 2);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + w * wx, y + h * wy, Math.min(w, h) * 0.035, 0, Math.PI * 2);
    ctx.fillStyle = '#e2e8f0';
    ctx.fill();
  }
}

/** Top-down bicycle — wheels + frame, no rider head. */
function drawBike(ctx, x, y, w, h, tint, axis) {
  const fill = tint || '#c45c26';
  roundRect(ctx, x + 2, y + 2, w - 4, h - 4, 10);
  ctx.fillStyle = '#d8cfc2';
  ctx.fill();
  inkStroke(ctx, 1.5);
  ctx.stroke();

  const along = axis === 'h';
  const wheelR = Math.min(w, h) * 0.22;
  const c1 = along
    ? { cx: x + w * 0.22, cy: y + h * 0.5 }
    : { cx: x + w * 0.5, cy: y + h * 0.22 };
  const c2 = along
    ? { cx: x + w * 0.78, cy: y + h * 0.5 }
    : { cx: x + w * 0.5, cy: y + h * 0.78 };

  // Frame
  ctx.strokeStyle = fill;
  ctx.lineWidth = Math.max(3, Math.min(w, h) * 0.08);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(c1.cx, c1.cy);
  if (along) {
    const midX = (c1.cx + c2.cx) / 2;
    ctx.lineTo(midX, y + h * 0.28);
    ctx.lineTo(c2.cx, c2.cy);
    ctx.moveTo(midX, y + h * 0.28);
    ctx.lineTo(midX, y + h * 0.62);
    ctx.lineTo(c1.cx, c1.cy);
  } else {
    const midY = (c1.cy + c2.cy) / 2;
    ctx.lineTo(x + w * 0.28, midY);
    ctx.lineTo(c2.cx, c2.cy);
    ctx.moveTo(x + w * 0.28, midY);
    ctx.lineTo(x + w * 0.62, midY);
    ctx.lineTo(c1.cx, c1.cy);
  }
  ctx.stroke();
  inkStroke(ctx, 1.4);
  ctx.stroke();

  // Handlebars near front wheel
  ctx.strokeStyle = METAL_DARK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  if (along) {
    ctx.moveTo(c2.cx, c2.cy - wheelR * 0.9);
    ctx.lineTo(c2.cx, c2.cy + wheelR * 0.9);
  } else {
    ctx.moveTo(c1.cx - wheelR * 0.9, c1.cy);
    ctx.lineTo(c1.cx + wheelR * 0.9, c1.cy);
  }
  ctx.stroke();

  for (const c of [c1, c2]) {
    ctx.beginPath();
    ctx.arc(c.cx, c.cy, wheelR, 0, Math.PI * 2);
    ctx.fillStyle = '#1a1520';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(c.cx, c.cy, wheelR * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = '#94a3b8';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(c.cx, c.cy, wheelR * 0.18, 0, Math.PI * 2);
    ctx.fillStyle = ACCENT;
    ctx.fill();
    inkStroke(ctx, 1.8);
    ctx.beginPath();
    ctx.arc(c.cx, c.cy, wheelR, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function shade(hex, amt) {
  const n = hex.replace('#', '');
  const full = n.length === 3 ? n.split('').map((c) => c + c).join('') : n;
  const num = parseInt(full, 16);
  let r = (num >> 16) + amt;
  let g = ((num >> 8) & 0xff) + amt;
  let b = (num & 0xff) + amt;
  r = Math.max(0, Math.min(255, r));
  g = Math.max(0, Math.min(255, g));
  b = Math.max(0, Math.min(255, b));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

/** Hit-test: which piece under pointer in board space. */
export function hitPiece(state, boardX, boardY, cell, px, py) {
  // reverse order — topmost first (you last drawn = first hit)
  const ordered = [...state.pieces].reverse();
  // prefer you if overlapping visually
  ordered.sort((a, b) => (a.kind === 'you' ? -1 : b.kind === 'you' ? 1 : 0));
  for (const p of ordered) {
    for (const { r, c } of cellsOf(p)) {
      const x0 = boardX + c * cell;
      const y0 = boardY + r * cell;
      if (px >= x0 && px < x0 + cell && py >= y0 && py < y0 + cell) return p;
    }
  }
  return null;
}

export function computeLayout(W, H, exitSide = 'right') {
  const doorW = Math.min(72, Math.max(48, Math.min(W, H) * 0.14));
  const sidePad = Math.min(28, W * 0.06);
  const topHud = 100;
  const bottomHud = 64;
  const availW = W - 12;
  const availH = H - topHud - bottomHud;

  const padL = exitSide === 'left' ? doorW : sidePad;
  const padR = exitSide === 'right' ? doorW : sidePad;
  const padT = exitSide === 'top' ? doorW : Math.min(36, sidePad * 1.2);
  const padB = exitSide === 'bottom' ? doorW : Math.min(28, sidePad);

  const cell = Math.floor(Math.min(
    (availW - padL - padR) / SIZE,
    (availH - padT - padB) / SIZE,
  ));
  const boardW = cell * SIZE;
  const boardH = cell * SIZE;
  const boardX = Math.floor((W - boardW - padL - padR) / 2 + padL);
  const boardY = Math.floor(topHud + (availH - boardH - padT - padB) / 2 + padT);
  return {
    W, H, boardX, boardY, cell, doorW, padL, padR, padT, padB, boardW, boardH,
    carPad: sidePad,
  };
}
