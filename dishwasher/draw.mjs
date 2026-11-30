/**
 * Detailed top-down dish + wire-rack drawing for dishwasher mini-game.
 * Canvas API (ctx) and SVG string builders share the same shapes.
 */

import { DISHES, dimsFor } from './logic.mjs';

const STYLE = {
  cup:   { body: '#7dd3fc', rim: '#0284c7', shine: '#e0f2fe', accent: '#0ea5e9' },
  mug:   { body: '#38bdf8', rim: '#0369a1', shine: '#e0f2fe', accent: '#f97316', handle: '#bae6fd' },
  glass: { body: '#a5f3fc88', rim: '#67e8f9', shine: '#ffffffaa', accent: '#22d3ee' },
  plate: { body: '#f1f5f9', rim: '#94a3b8', shine: '#ffffff', accent: '#cbd5e1' },
  bowl:  { body: '#93c5fd', rim: '#2563eb', shine: '#dbeafe', accent: '#60a5fa' },
  tray:  { body: '#cbd5e1', rim: '#475569', shine: '#f8fafc', accent: '#64748b' },
  pan:   { body: '#475569', rim: '#0f172a', shine: '#94a3b8', accent: '#1e293b', handle: '#a16207' },
  pot:   { body: '#334155', rim: '#0f172a', shine: '#94a3b8', accent: '#1e293b', handle: '#64748b' },
};

function s(typeId) {
  return STYLE[typeId] || STYLE.cup;
}

/** Bounding box helpers for board placement. */
export function dishBounds(p, boardX, boardY, cell, pad = 3) {
  const { w, h } = dimsFor(p.typeId, p.rot);
  return {
    x: boardX + p.col * cell + pad,
    y: boardY + p.row * cell + pad,
    w: w * cell - pad * 2,
    h: h * cell - pad * 2,
  };
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function fillStroke(ctx, fill, stroke, lw = 1.5) {
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

/** Soft highlight arc on glossy ceramics. */
function shineArc(ctx, cx, cy, rx, ry, color) {
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.15, cy - ry * 0.2, rx * 0.35, ry * 0.22, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.55;
  ctx.fill();
  ctx.globalAlpha = 1;
}

/**
 * Draw one dish into its footprint rectangle (top-down).
 * rot 0–3 rotates content for handle orientation on elongated pieces.
 */
export function drawDish(ctx, typeId, x, y, w, h, rot = 0, selected = false) {
  const st = s(typeId);
  const cx = x + w / 2;
  const cy = y + h / 2;
  const min = Math.min(w, h);

  ctx.save();
  if (selected) {
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 14;
  }

  // Selection plate under dish
  if (selected) {
    roundRectPath(ctx, x - 2, y - 2, w + 4, h + 4, Math.max(6, min * 0.18));
    ctx.fillStyle = '#38bdf833';
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Footprint w×h already matches rot via dimsFor — draw into that box.
  void rot;

  switch (typeId) {
    case 'plate':
      drawPlate(ctx, cx, cy, w, h, st);
      break;
    case 'bowl':
      drawBowl(ctx, cx, cy, w, h, st);
      break;
    case 'cup':
      drawCup(ctx, cx, cy, w, h, st, false);
      break;
    case 'mug':
      drawCup(ctx, cx, cy, w, h, st, true);
      break;
    case 'glass':
      drawGlass(ctx, cx, cy, w, h, st);
      break;
    case 'tray':
      drawTray(ctx, x, y, w, h, st);
      break;
    case 'pan':
      drawPan(ctx, x, y, w, h, st);
      break;
    case 'pot':
      drawPot(ctx, x, y, w, h, st);
      break;
    default:
      roundRectPath(ctx, x + 2, y + 2, w - 4, h - 4, 6);
      fillStroke(ctx, st.body, st.rim, 2);
  }

  ctx.restore();
}

function drawPlate(ctx, cx, cy, w, h, st) {
  const rx = w * 0.46;
  const ry = h * 0.46;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  fillStroke(ctx, st.body, st.rim, 2.2);
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
  fillStroke(ctx, '#ffffff', st.accent, 1.4);
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.38, ry * 0.38, 0, 0, Math.PI * 2);
  ctx.strokeStyle = st.accent;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.globalAlpha = 1;
  shineArc(ctx, cx, cy, rx, ry, st.shine);
}

function drawBowl(ctx, cx, cy, w, h, st) {
  const rx = w * 0.44;
  const ry = h * 0.44;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  fillStroke(ctx, st.body, st.rim, 2.2);
  // Inner well (deeper)
  const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx * 0.7);
  g.addColorStop(0, '#1e3a8a55');
  g.addColorStop(1, st.shine);
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.62, ry * 0.62, 0, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = st.rim;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  shineArc(ctx, cx, cy, rx, ry, '#ffffffcc');
}

function drawCup(ctx, cx, cy, w, h, st, withHandle) {
  const rw = w * 0.34;
  const rh = h * 0.34;
  // Body
  roundRectPath(ctx, cx - rw, cy - rh, rw * 2, rh * 2, Math.min(rw, rh) * 0.35);
  fillStroke(ctx, st.body, st.rim, 2);
  // Inner
  roundRectPath(ctx, cx - rw * 0.55, cy - rh * 0.55, rw * 1.1, rh * 1.1, Math.min(rw, rh) * 0.25);
  ctx.fillStyle = '#0c122055';
  ctx.fill();
  ctx.strokeStyle = st.rim;
  ctx.lineWidth = 1;
  ctx.stroke();
  if (withHandle) {
    ctx.beginPath();
    ctx.arc(cx + rw + rh * 0.35, cy, rh * 0.42, -Math.PI * 0.55, Math.PI * 0.55);
    ctx.strokeStyle = st.handle || st.rim;
    ctx.lineWidth = Math.max(2.5, rh * 0.28);
    ctx.lineCap = 'round';
    ctx.stroke();
    // Accent chip on mug
    ctx.beginPath();
    ctx.arc(cx - rw * 0.25, cy + rh * 0.1, rh * 0.18, 0, Math.PI * 2);
    ctx.fillStyle = st.accent;
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  shineArc(ctx, cx, cy, rw * 1.4, rh * 1.4, st.shine);
}

function drawGlass(ctx, cx, cy, w, h, st) {
  // Tall tumbler top-down ≈ oval with thick rim
  const rx = Math.min(w, h) * 0.28;
  const ry = Math.max(w, h) * 0.42;
  // Prefer tall axis along longer side (already rotated by caller)
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.min(w, h) * 0.32, Math.max(w, h) * 0.42, 0, 0, Math.PI * 2);
  fillStroke(ctx, st.body, st.rim, 2);
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.min(w, h) * 0.18, Math.max(w, h) * 0.28, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#0ea5e922';
  ctx.fill();
  ctx.strokeStyle = st.rim;
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.globalAlpha = 1;
  // Rim highlight
  ctx.beginPath();
  ctx.ellipse(cx, cy - ry * 0.05, rx * 0.9, ry * 0.12, 0, Math.PI, Math.PI * 2);
  ctx.strokeStyle = st.shine;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTray(ctx, x, y, w, h, st) {
  const pad = Math.min(w, h) * 0.08;
  roundRectPath(ctx, x + pad, y + pad, w - pad * 2, h - pad * 2, Math.min(w, h) * 0.12);
  fillStroke(ctx, st.body, st.rim, 2);
  // Raised rim inset
  roundRectPath(
    ctx,
    x + pad * 2.2,
    y + pad * 2.2,
    w - pad * 4.4,
    h - pad * 4.4,
    Math.min(w, h) * 0.08,
  );
  ctx.strokeStyle = st.accent;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Grip notches on short ends
  const alongW = w >= h;
  ctx.fillStyle = st.rim;
  if (alongW) {
    const ny = y + h / 2;
    for (const nx of [x + pad * 1.4, x + w - pad * 1.4]) {
      ctx.beginPath();
      ctx.ellipse(nx, ny, pad * 0.55, pad * 1.1, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const nx = x + w / 2;
    for (const ny of [y + pad * 1.4, y + h - pad * 1.4]) {
      ctx.beginPath();
      ctx.ellipse(nx, ny, pad * 1.1, pad * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPan(ctx, x, y, w, h, st) {
  // Pan body takes ~70% along long axis, handle the rest
  const long = w >= h;
  let bx; let by; let bw; let bh; let hx; let hy; let hw; let hh;
  if (long) {
    bw = w * 0.68; bh = h * 0.86;
    bx = x + w * 0.02; by = y + (h - bh) / 2;
    hw = w * 0.28; hh = h * 0.28;
    hx = x + w * 0.7; hy = y + (h - hh) / 2;
  } else {
    bw = w * 0.86; bh = h * 0.68;
    bx = x + (w - bw) / 2; by = y + h * 0.02;
    hw = w * 0.28; hh = h * 0.28;
    hx = x + (w - hw) / 2; hy = y + h * 0.7;
  }
  roundRectPath(ctx, bx, by, bw, bh, Math.min(bw, bh) * 0.22);
  fillStroke(ctx, st.body, st.rim, 2.2);
  // Inner nonstick
  roundRectPath(ctx, bx + bw * 0.12, by + bh * 0.12, bw * 0.76, bh * 0.76, Math.min(bw, bh) * 0.16);
  const g = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
  g.addColorStop(0, '#64748b');
  g.addColorStop(1, '#1e293b');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = st.rim;
  ctx.lineWidth = 1;
  ctx.stroke();
  // Wooden handle
  roundRectPath(ctx, hx, hy, hw, hh, Math.min(hw, hh) * 0.35);
  fillStroke(ctx, st.handle, '#713f12', 1.5);
  // Rivet
  ctx.beginPath();
  ctx.arc(
    long ? hx + hw * 0.2 : hx + hw / 2,
    long ? hy + hh / 2 : hy + hh * 0.2,
    Math.min(hw, hh) * 0.18,
    0,
    Math.PI * 2,
  );
  ctx.fillStyle = '#cbd5e1';
  ctx.fill();
}

function drawPot(ctx, x, y, w, h, st) {
  const pad = Math.min(w, h) * 0.06;
  roundRectPath(ctx, x + pad, y + pad, w - pad * 2, h - pad * 2, Math.min(w, h) * 0.16);
  fillStroke(ctx, st.body, st.rim, 2.2);
  // Lid ring
  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, w * 0.28, h * 0.22, 0, 0, Math.PI * 2);
  fillStroke(ctx, '#475569', st.rim, 1.5);
  ctx.beginPath();
  ctx.arc(cx, cy, Math.min(w, h) * 0.07, 0, Math.PI * 2);
  fillStroke(ctx, st.handle, st.rim, 1);
  // Side handles
  const long = w >= h;
  ctx.strokeStyle = st.handle;
  ctx.lineWidth = Math.max(2.5, Math.min(w, h) * 0.08);
  ctx.lineCap = 'round';
  if (long) {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(cx + side * w * 0.42, cy, h * 0.14, side < 0 ? Math.PI * 0.3 : -Math.PI * 0.3, side < 0 ? Math.PI * 1.7 : Math.PI * 0.3);
      ctx.stroke();
    }
  } else {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(cx, cy + side * h * 0.42, w * 0.14, side < 0 ? Math.PI * 1.2 : Math.PI * 0.2, side < 0 ? Math.PI * 1.8 : Math.PI * 0.8);
      ctx.stroke();
    }
  }
}

/** Wire dishwasher rack basin + mesh (under dishes). */
export function drawRackChrome(ctx, boardX, boardY, boardW, boardH, cell, size, roundRectFn) {
  const pad = 10;
  roundRectFn(boardX - pad, boardY - pad, boardW + pad * 2, boardH + pad * 2, 14);
  const shell = ctx.createLinearGradient(boardX, boardY, boardX, boardY + boardH);
  shell.addColorStop(0, '#334155');
  shell.addColorStop(0.5, '#1e293b');
  shell.addColorStop(1, '#0f172a');
  ctx.fillStyle = shell;
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  roundRectFn(boardX - 2, boardY - 2, boardW + 4, boardH + 4, 6);
  ctx.fillStyle = '#0b1220';
  ctx.fill();

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const x = boardX + c * cell;
      const y = boardY + r * cell;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#1a2336' : '#152032';
      ctx.fillRect(x, y, cell, cell);
      ctx.strokeStyle = '#33415588';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 3, y + cell / 2);
      ctx.lineTo(x + cell - 3, y + cell / 2);
      ctx.moveTo(x + cell / 2, y + 3);
      ctx.lineTo(x + cell / 2, y + cell - 3);
      ctx.stroke();
      ctx.fillStyle = '#475569aa';
      const t = Math.max(1.2, cell * 0.06);
      ctx.beginPath();
      ctx.arc(x + cell * 0.28, y + cell * 0.28, t, 0, Math.PI * 2);
      ctx.arc(x + cell * 0.72, y + cell * 0.28, t, 0, Math.PI * 2);
      ctx.arc(x + cell * 0.28, y + cell * 0.72, t, 0, Math.PI * 2);
      ctx.arc(x + cell * 0.72, y + cell * 0.72, t, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  roundRectFn(boardX, boardY, boardW, boardH, 5);
  ctx.stroke();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.2;
  roundRectFn(boardX + 3, boardY + 3, boardW - 6, boardH - 6, 3);
  ctx.stroke();
}

/** Chrome section walls — draw above dishes so maze stays readable. */
export function drawRackWalls(ctx, boardX, boardY, cell, size, maze) {
  const { hWalls, vWalls } = maze;
  const lw = Math.max(3.5, cell * 0.14);
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size; c++) {
      if (!hWalls[r][c]) continue;
      const x0 = boardX + c * cell + 4;
      const x1 = boardX + (c + 1) * cell - 4;
      const y = boardY + (r + 1) * cell;
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x1, y);
      ctx.stroke();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = lw * 0.45;
      ctx.beginPath();
      ctx.moveTo(x0 + 2, y - 1);
      ctx.lineTo(x1 - 2, y - 1);
      ctx.stroke();
    }
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size - 1; c++) {
      if (!vWalls[r][c]) continue;
      const y0 = boardY + r * cell + 4;
      const y1 = boardY + (r + 1) * cell - 4;
      const x = boardX + (c + 1) * cell;
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y1);
      ctx.stroke();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = lw * 0.45;
      ctx.beginPath();
      ctx.moveTo(x - 1, y0 + 2);
      ctx.lineTo(x - 1, y1 - 2);
      ctx.stroke();
    }
  }
}

/** Soft kitchen atmosphere behind the rack (canvas full frame). */
export function drawKitchenBackdrop(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1a2740');
  g.addColorStop(0.45, '#0f172a');
  g.addColorStop(1, '#0a101c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Warm undercabinet glow
  const glow = ctx.createRadialGradient(W * 0.75, H * 0.08, 10, W * 0.7, H * 0.2, W * 0.55);
  glow.addColorStop(0, '#fbbf2433');
  glow.addColorStop(0.45, '#f59e0b11');
  glow.addColorStop(1, '#00000000');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Window suggestion
  ctx.fillStyle = '#0c1220cc';
  roundRectPath(ctx, W * 0.72, H * 0.06, W * 0.22, H * 0.14, 4);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.stroke();
  // City dots
  ctx.fillStyle = '#fde68a';
  for (let i = 0; i < 12; i++) {
    const px = W * 0.74 + (i % 4) * W * 0.045;
    const py = H * 0.08 + Math.floor(i / 4) * H * 0.035;
    ctx.globalAlpha = 0.35 + (i % 3) * 0.15;
    ctx.fillRect(px, py, 3, 4);
  }
  ctx.globalAlpha = 1;
}

/**
 * SVG glyph for hand slots — simplified but matching the canvas silhouettes.
 */
export function dishGlyphSvg(typeId, rot, size) {
  const d = DISHES[typeId];
  const st = s(typeId);
  const { w, h } = dimsFor(typeId, rot);
  const vb = 64;
  const unit = (vb / Math.max(w, h)) * 0.78;
  const pw = w * unit;
  const ph = h * unit;
  const x = (vb - pw) / 2;
  const y = (vb - ph) / 2;
  const cx = vb / 2;
  const cy = vb / 2;
  let inner = '';

  if (typeId === 'plate') {
    inner = `
      <ellipse cx="${cx}" cy="${cy}" rx="${pw * 0.46}" ry="${ph * 0.46}" fill="${st.body}" stroke="${st.rim}" stroke-width="2.2"/>
      <ellipse cx="${cx}" cy="${cy}" rx="${pw * 0.32}" ry="${ph * 0.32}" fill="#fff" stroke="${st.accent}" stroke-width="1.4"/>
      <ellipse cx="${cx}" cy="${cy}" rx="${pw * 0.16}" ry="${ph * 0.16}" fill="none" stroke="${st.accent}" stroke-width="1" opacity=".5"/>`;
  } else if (typeId === 'bowl') {
    inner = `
      <ellipse cx="${cx}" cy="${cy}" rx="${pw * 0.44}" ry="${ph * 0.44}" fill="${st.body}" stroke="${st.rim}" stroke-width="2.2"/>
      <ellipse cx="${cx}" cy="${cy}" rx="${pw * 0.28}" ry="${ph * 0.28}" fill="#1e3a8a55" stroke="${st.rim}" stroke-width="1.2"/>`;
  } else if (typeId === 'cup' || typeId === 'mug') {
    const rw = pw * 0.34;
    const rh = ph * 0.34;
    inner = `
      <rect x="${cx - rw}" y="${cy - rh}" width="${rw * 2}" height="${rh * 2}" rx="${Math.min(rw, rh) * 0.35}" fill="${st.body}" stroke="${st.rim}" stroke-width="2"/>
      <rect x="${cx - rw * 0.55}" y="${cy - rh * 0.55}" width="${rw * 1.1}" height="${rh * 1.1}" rx="${Math.min(rw, rh) * 0.25}" fill="#0c122055" stroke="${st.rim}" stroke-width="1"/>
      ${typeId === 'mug' ? `<path d="M${cx + rw} ${cy - rh * 0.35} A ${rh * 0.42} ${rh * 0.42} 0 0 1 ${cx + rw} ${cy + rh * 0.35}" fill="none" stroke="${st.handle || st.rim}" stroke-width="3" stroke-linecap="round"/>` : ''}`;
  } else if (typeId === 'glass') {
    inner = `
      <ellipse cx="${cx}" cy="${cy}" rx="${Math.min(pw, ph) * 0.32}" ry="${Math.max(pw, ph) * 0.42}" fill="${st.body}" stroke="${st.rim}" stroke-width="2"/>
      <ellipse cx="${cx}" cy="${cy}" rx="${Math.min(pw, ph) * 0.18}" ry="${Math.max(pw, ph) * 0.28}" fill="#0ea5e922" stroke="${st.rim}" stroke-width="1" opacity=".8"/>`;
  } else if (typeId === 'tray') {
    inner = `
      <rect x="${x}" y="${y}" width="${pw}" height="${ph}" rx="${Math.min(pw, ph) * 0.12}" fill="${st.body}" stroke="${st.rim}" stroke-width="2"/>
      <rect x="${x + pw * 0.1}" y="${y + ph * 0.14}" width="${pw * 0.8}" height="${ph * 0.72}" rx="${Math.min(pw, ph) * 0.08}" fill="none" stroke="${st.accent}" stroke-width="1.4"/>`;
  } else if (typeId === 'pan') {
    const long = w >= h;
    inner = long
      ? `<rect x="${x}" y="${y + ph * 0.07}" width="${pw * 0.68}" height="${ph * 0.86}" rx="${ph * 0.18}" fill="${st.body}" stroke="${st.rim}" stroke-width="2"/>
         <rect x="${x + pw * 0.12}" y="${y + ph * 0.22}" width="${pw * 0.46}" height="${ph * 0.56}" rx="${ph * 0.12}" fill="#1e293b" stroke="${st.rim}" stroke-width="1"/>
         <rect x="${x + pw * 0.68}" y="${y + ph * 0.36}" width="${pw * 0.3}" height="${ph * 0.28}" rx="${ph * 0.1}" fill="${st.handle}" stroke="#713f12" stroke-width="1.4"/>`
      : `<rect x="${x + pw * 0.07}" y="${y}" width="${pw * 0.86}" height="${ph * 0.68}" rx="${pw * 0.18}" fill="${st.body}" stroke="${st.rim}" stroke-width="2"/>
         <rect x="${x + pw * 0.22}" y="${y + ph * 0.12}" width="${pw * 0.56}" height="${ph * 0.46}" rx="${pw * 0.12}" fill="#1e293b" stroke="${st.rim}" stroke-width="1"/>
         <rect x="${x + pw * 0.36}" y="${y + ph * 0.68}" width="${pw * 0.28}" height="${ph * 0.3}" rx="${pw * 0.1}" fill="${st.handle}" stroke="#713f12" stroke-width="1.4"/>`;
  } else if (typeId === 'pot') {
    inner = `
      <rect x="${x}" y="${y}" width="${pw}" height="${ph}" rx="${Math.min(pw, ph) * 0.16}" fill="${st.body}" stroke="${st.rim}" stroke-width="2"/>
      <ellipse cx="${cx}" cy="${cy}" rx="${pw * 0.28}" ry="${ph * 0.22}" fill="#475569" stroke="${st.rim}" stroke-width="1.4"/>
      <circle cx="${cx}" cy="${cy}" r="${Math.min(pw, ph) * 0.07}" fill="${st.handle}" stroke="${st.rim}" stroke-width="1"/>`;
  } else {
    inner = `<rect x="${x}" y="${y}" width="${pw}" height="${ph}" rx="6" fill="${d.fill}" stroke="${d.stroke}" stroke-width="2"/>`;
  }

  return `<svg class="glyph" viewBox="0 0 ${vb} ${vb}" width="${size}" height="${size}" aria-hidden="true">${inner}</svg>`;
}
