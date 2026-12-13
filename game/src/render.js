// render.js — drawing the battlefield: sky, terrain, range overlays and the
// little wardens and ashborn themselves, each class with its own silhouette
// (shield, sky-steed, bow, pointed hat, hood; horns and hunched backs opposite).

import { COLS, ROWS, terrainCodeAt } from './board.js';
import { classOf } from './units.js';
import { key } from './pathfinding.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TILE = 68;
export const BOARD_X = 20;
export const BOARD_Y = 96;
export const PANEL_X = 788;
export const PANEL_W = 472;

export function tileCenter(x, y) {
  return [BOARD_X + x * TILE + TILE / 2, BOARD_Y + y * TILE + TILE / 2];
}

export function pixelToTile(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function txt(ctx, text, x, y, size, color, align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

// Deterministic pseudo-random from tile coords, so grass tufts never jitter.
function hash(x, y, salt = 0) {
  let n = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  n = (n ^ (n >> 13)) >>> 0;
  return ((n * 1274126177) >>> 0) / 4294967295;
}

export function drawSky(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#241a3f');
  grad.addColorStop(0.45, '#4a2c5a');
  grad.addColorStop(0.78, '#9a4a5e');
  grad.addColorStop(1, '#e08a5a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Low sun and drifting ember motes.
  const sun = ctx.createRadialGradient(1080, 640, 10, 1080, 640, 340);
  sun.addColorStop(0, 'rgba(255,214,150,0.85)');
  sun.addColorStop(0.25, 'rgba(255,160,100,0.35)');
  sun.addColorStop(1, 'rgba(255,140,90,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffe3b3';
  ctx.beginPath(); ctx.arc(1080, 640, 44, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 70; i++) {
    const x = hash(i, 7) * VIEW_W;
    const y = (hash(i, 13) * VIEW_H + time * (6 + hash(i, 3) * 14)) % VIEW_H;
    ctx.fillStyle = `rgba(255,${170 + Math.floor(hash(i, 5) * 60)},110,${0.25 + hash(i, 9) * 0.5})`;
    ctx.beginPath(); ctx.arc(x, VIEW_H - y, 1.4 + hash(i, 11) * 1.8, 0, Math.PI * 2); ctx.fill();
  }
  // Distant floating isles.
  for (const [ix, iy, s] of [[90, 60, 1], [420, 34, 0.7], [700, 70, 0.85], [1180, 90, 1.1], [240, 676, 0.8]]) {
    ctx.fillStyle = 'rgba(38,26,58,0.55)';
    ctx.beginPath();
    ctx.moveTo(ix - 70 * s, iy);
    ctx.lineTo(ix + 70 * s, iy);
    ctx.lineTo(ix + 18 * s, iy + 34 * s);
    ctx.lineTo(ix - 26 * s, iy + 40 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(90,120,90,0.5)';
    ctx.fillRect(ix - 70 * s, iy - 5 * s, 140 * s, 6 * s);
  }
}

const TILE_FILL = {
  '.': ['#7fae56', '#74a24e'], 'F': ['#5d8a48', '#547e40'], 'H': ['#a08b62', '#94805a'],
  'T': ['#9b8f7d', '#8f8371'], '~': ['#3f7fa8', '#38749c'], '=': ['#8a6a48', '#7d6040'],
  'S': ['#c9b478', '#bda66c'], 'V': ['#6e4a44', '#63423d'],
};

function drawTerrainDetail(ctx, code, x, y, time) {
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  const cx = px + TILE / 2, cy = py + TILE / 2;
  if (code === '.' || code === 'F') {
    ctx.strokeStyle = 'rgba(46,84,36,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const gx = px + 8 + hash(x, y, i) * (TILE - 16);
      const gy = py + 12 + hash(x, y, i + 20) * (TILE - 18);
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 7); ctx.moveTo(gx, gy); ctx.lineTo(gx + 3, gy - 8); ctx.stroke();
    }
  }
  if (code === 'F') {
    for (const [ox, oy, s] of [[-16, 6, 1], [14, 10, 0.85], [0, -12, 0.7]]) {
      ctx.fillStyle = '#5a4030';
      ctx.fillRect(cx + ox - 2.5 * s, cy + oy, 5 * s, 10 * s);
      for (let tier = 0; tier < 3; tier++) {
        const w = (26 - tier * 6) * s, top = cy + oy - 6 - tier * 11 * s;
        ctx.fillStyle = ['#2e5d3a', '#35704a', '#3f8557'][tier];
        ctx.beginPath();
        ctx.moveTo(cx + ox - w / 2, top + 14 * s);
        ctx.lineTo(cx + ox, top);
        ctx.lineTo(cx + ox + w / 2, top + 14 * s);
        ctx.closePath(); ctx.fill();
      }
    }
  } else if (code === 'H') {
    ctx.fillStyle = '#7d6c4e';
    ctx.beginPath();
    ctx.moveTo(px + 6, py + TILE - 8); ctx.lineTo(cx - 6, py + 14); ctx.lineTo(cx + 12, py + 26);
    ctx.lineTo(px + TILE - 8, py + TILE - 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c9b489';
    ctx.beginPath();
    ctx.moveTo(cx - 16, py + 28); ctx.lineTo(cx - 6, py + 14); ctx.lineTo(cx + 4, py + 24); ctx.lineTo(cx - 4, py + 30);
    ctx.closePath(); ctx.fill();
  } else if (code === '~') {
    ctx.strokeStyle = 'rgba(190,230,255,0.65)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 18 + Math.sin(time * 1.6 + x + i * 2) * 2;
      ctx.beginPath();
      ctx.moveTo(px + 10 + (i % 2) * 14, wy);
      ctx.quadraticCurveTo(px + 24 + (i % 2) * 14, wy - 5, px + 38 + (i % 2) * 14, wy);
      ctx.stroke();
    }
  } else if (code === '=') {
    ctx.fillStyle = '#a37c52';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 4, py + 8 + i * 15, TILE - 8, 10);
    ctx.strokeStyle = '#5f4630'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(px + 6, py); ctx.lineTo(px + 6, py + TILE);
    ctx.moveTo(px + TILE - 6, py); ctx.lineTo(px + TILE - 6, py + TILE); ctx.stroke();
  } else if (code === 'T') {
    ctx.fillStyle = '#7c7263';
    ctx.fillRect(px + 8, py + 16, TILE - 16, TILE - 24);
    ctx.fillStyle = '#948a78';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 8 + i * 14, py + 8, 9, 12);
    ctx.fillStyle = '#4c4438';
    ctx.fillRect(cx - 7, py + 34, 14, 22);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.moveTo(cx, py + 2); ctx.lineTo(cx + 14, py + 7); ctx.lineTo(cx, py + 12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5a5040'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, py + 2); ctx.lineTo(cx, py + 18); ctx.stroke();
  } else if (code === 'S') {
    ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, 20 + Math.sin(time * 2.4) * 2, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffe9a3';
    ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e8c96a'; ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + time * 0.4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24);
      ctx.lineTo(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30);
      ctx.stroke();
    }
  } else if (code === 'V') {
    ctx.fillStyle = '#3d2c2c';
    ctx.beginPath(); ctx.ellipse(cx, cy + 8, 20, 11, 0, 0, Math.PI * 2); ctx.fill();
    const glow = 0.65 + Math.sin(time * 3 + x * 2 + y) * 0.3;
    ctx.fillStyle = `rgba(255,${110 + Math.floor(glow * 60)},40,${glow})`;
    ctx.beginPath(); ctx.ellipse(cx, cy + 8, 13, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,150,0.9)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 8, 6, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawBoard(ctx, state) {
  const { map, time } = state;
  // Isle underside: a rocky keel below the grid so the board floats.
  ctx.fillStyle = 'rgba(30,20,44,0.55)';
  ctx.beginPath();
  ctx.moveTo(BOARD_X - 8, BOARD_Y + ROWS * TILE + 6);
  ctx.lineTo(BOARD_X + COLS * TILE + 8, BOARD_Y + ROWS * TILE + 6);
  ctx.lineTo(BOARD_X + COLS * TILE * 0.62, BOARD_Y + ROWS * TILE + 52);
  ctx.lineTo(BOARD_X + COLS * TILE * 0.38, BOARD_Y + ROWS * TILE + 52);
  ctx.closePath(); ctx.fill();
  rr(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 14);
  ctx.fillStyle = '#2c2138'; ctx.fill();
  ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 2.5; ctx.stroke();

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const code = terrainCodeAt(map, x, y);
      const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
      ctx.fillStyle = TILE_FILL[code][(x + y) % 2];
      ctx.fillRect(px, py, TILE, TILE);
      drawTerrainDetail(ctx, code, x, y, time);
      ctx.strokeStyle = 'rgba(30,24,40,0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    }
  }
}

export function drawOverlays(ctx, state) {
  const pulse = 0.4 + Math.sin(state.time * 4) * 0.1;
  if (state.dangerOn) {
    ctx.fillStyle = 'rgba(230,57,70,0.36)';
    for (const k of state.danger) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillRect(BOARD_X + x * TILE + 2, BOARD_Y + y * TILE + 2, TILE - 4, TILE - 4);
    }
  }
  if (state.reach && state.phase === 'player') {
    ctx.fillStyle = `rgba(86,164,255,${pulse})`;
    for (const k of state.reach.stops.keys()) {
      const [x, y] = k.split(',').map(Number);
      rr(ctx, BOARD_X + x * TILE + 3, BOARD_Y + y * TILE + 3, TILE - 6, TILE - 6, 8);
      ctx.fill();
    }
    // Enemies the selected warden could strike after moving glow red.
    ctx.strokeStyle = 'rgba(255,84,84,0.95)';
    ctx.lineWidth = 3;
    for (const t of state.strikeTargets || []) {
      rr(ctx, BOARD_X + t.x * TILE + 4, BOARD_Y + t.y * TILE + 4, TILE - 8, TILE - 8, 9);
      ctx.stroke();
    }
  }
  if (state.previewPath && state.previewPath.length > 1) {
    ctx.strokeStyle = 'rgba(255,240,190,0.95)';
    ctx.lineWidth = 4;
    ctx.setLineDash([2, 9]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    state.previewPath.forEach(([x, y], i) => {
      const [cx, cy] = tileCenter(x, y);
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const focus = state.hoverTile || state.cursor;
  if (focus && state.phase === 'player') {
    ctx.strokeStyle = '#fff7dd';
    ctx.lineWidth = 3;
    rr(ctx, BOARD_X + focus.x * TILE + 2, BOARD_Y + focus.y * TILE + 2, TILE - 4, TILE - 4, 8);
    ctx.stroke();
  }
  if (state.selected && state.selected.alive) {
    const [cx, cy] = tileCenter(state.selected.x, state.selected.y);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 24, 24 + Math.sin(state.time * 5) * 2.5, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (state.forecastTarget && state.forecastTarget.alive) {
    const t = state.forecastTarget;
    ctx.strokeStyle = '#ff5252';
    ctx.lineWidth = 4;
    rr(ctx, BOARD_X + t.x * TILE + 3, BOARD_Y + t.y * TILE + 3, TILE - 6, TILE - 6, 10);
    ctx.stroke();
    if (state.selected) {
      const [ax, ay] = tileCenter(state.selected.x, state.selected.y);
      const [bx, by] = tileCenter(t.x, t.y);
      ctx.strokeStyle = 'rgba(255,90,90,0.85)';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 6]);
      ctx.beginPath(); ctx.moveTo(ax, ay - 18); ctx.lineTo(bx, by - 18); ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}

// One figure, drawn at pixel centre (cx, cy) with feet near cy+24, scaled by s.
export function drawUnitFigure(ctx, unit, cx, cy, s = 1, time = 0) {
  const c = classOf(unit);
  const player = unit.side === 'player';
  const bob = Math.sin(time * 2.6 + unit.bobSeed) * 1.6 * s;
  const baseY = cy + 22 * s;
  ctx.save();
  ctx.translate(cx, baseY + bob);
  ctx.scale(s, s);
  // Ground shadow and team ring.
  ctx.fillStyle = 'rgba(20,14,28,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 2 - bob / s, 19, 6.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = player ? 'rgba(125,211,252,0.9)' : 'rgba(255,107,107,0.9)';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.ellipse(0, 2 - bob / s, 19, 6.5, 0, 0, Math.PI * 2); ctx.stroke();

  const cloak = player ? c.color : '#4a3542';
  const dark = player ? shade(c.color, -42) : '#33242e';
  const skin = player ? '#f2c79b' : '#8a7a72';

  if (unit.classId === 'lancer') {
    // Sky-steed: body, neck, wing, then the rider.
    ctx.fillStyle = '#e8e2d4';
    ctx.beginPath(); ctx.ellipse(0, -14, 21, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(14, -18); ctx.lineTo(26, -34); ctx.lineTo(31, -30); ctx.lineTo(20, -12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#cfc4ae';
    for (const lx of [-14, -6, 9, 16]) ctx.fillRect(lx, -8, 4.5, 11);
    ctx.fillStyle = 'rgba(190,225,255,0.85)';
    ctx.beginPath(); ctx.moveTo(-4, -20); ctx.quadraticCurveTo(-26, -40, -34, -24); ctx.quadraticCurveTo(-18, -16, -4, -14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = cloak;
    ctx.beginPath(); ctx.moveTo(-7, -22); ctx.lineTo(7, -22); ctx.lineTo(5, -40); ctx.lineTo(-5, -40); ctx.closePath(); ctx.fill();
    head(ctx, 0, -46, skin, player);
    ctx.strokeStyle = '#d9d9e3'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(6, -38); ctx.lineTo(30, -52); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.moveTo(30, -52); ctx.lineTo(38, -57); ctx.lineTo(33, -47); ctx.closePath(); ctx.fill();
  } else if (unit.classId === 'brute' || unit.classId === 'ashlord') {
    const big = unit.classId === 'ashlord' ? 1.18 : 1.3;
    ctx.scale(big, big);
    ctx.fillStyle = cloak;
    ctx.beginPath();
    ctx.moveTo(-17, 0); ctx.quadraticCurveTo(-20, -34, -9, -42);
    ctx.lineTo(9, -42); ctx.quadraticCurveTo(20, -34, 17, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = dark;
    ctx.fillRect(-17, -14, 34, 6);
    head(ctx, 0, -48, skin, player);
    horns(ctx, 13, -56);
    if (unit.classId === 'ashlord') {
      ctx.fillStyle = '#ffb347';
      ctx.beginPath(); ctx.arc(17, -34, 7 + Math.sin(time * 6) * 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#2b1c22'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(12, -8); ctx.lineTo(17, -40); ctx.stroke();
    } else {
      ctx.strokeStyle = '#6b4a35'; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(14, -6); ctx.lineTo(24, -40); ctx.stroke();
      ctx.fillStyle = '#9aa3ad';
      ctx.beginPath(); ctx.moveTo(24, -44); ctx.quadraticCurveTo(40, -36, 34, -20); ctx.quadraticCurveTo(26, -28, 22, -30); ctx.closePath(); ctx.fill();
    }
  } else {
    // Cloaked body, wider at the hem.
    ctx.fillStyle = cloak;
    ctx.beginPath();
    ctx.moveTo(-13, 0); ctx.quadraticCurveTo(-15, -26, -7, -36);
    ctx.lineTo(7, -36); ctx.quadraticCurveTo(15, -26, 13, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(-13, 0); ctx.quadraticCurveTo(0, -7, 13, 0); ctx.lineTo(11, -9);
    ctx.quadraticCurveTo(0, -14, -11, -9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = player ? '#fff3d6' : '#ff8a5c';
    ctx.fillRect(-8, -26, 16, 4);
    head(ctx, 0, -43, skin, player);
    if (!player) horns(ctx, 9, -50);
    drawWeapon(ctx, unit, c, time);
  }
  ctx.restore();
}

function head(ctx, x, y, skin, player) {
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(x, y, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = player ? '#3a2c22' : '#1d141c';
  ctx.beginPath(); ctx.arc(x, y - 2.5, 8.5, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  ctx.fillStyle = player ? '#2b2118' : '#ffcf5c';
  ctx.beginPath(); ctx.arc(x - 3, y + 0.5, 1.4, 0, Math.PI * 2); ctx.arc(x + 3, y + 0.5, 1.4, 0, Math.PI * 2); ctx.fill();
}

function horns(ctx, spread, y) {
  ctx.fillStyle = '#d8cdb8';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * spread * 0.55, y + 4);
    ctx.quadraticCurveTo(dir * spread, y - 4, dir * (spread + 3), y - 13);
    ctx.quadraticCurveTo(dir * spread * 0.8, y - 2, dir * spread * 0.35, y + 6);
    ctx.closePath(); ctx.fill();
  }
}

function drawWeapon(ctx, unit, c, time) {
  const id = unit.classId;
  if (id === 'warden' || id === 'skitter') {
    ctx.fillStyle = unit.side === 'player' ? '#5b8dd9' : '#7a4a52';
    ctx.beginPath();
    ctx.moveTo(-19, -34); ctx.lineTo(-7, -34); ctx.lineTo(-7, -16);
    ctx.quadraticCurveTo(-13, -8, -19, -16); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e8edf5'; ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = '#eef2f8'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(10, -24); ctx.lineTo(24, -44); ctx.stroke();
    ctx.strokeStyle = '#8a6a3b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(6, -28); ctx.lineTo(13, -20); ctx.stroke();
  } else if (id === 'archer' || id === 'spitter') {
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.arc(13, -28, 17, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.4;
    const bx = 13 + Math.cos(1.25) * 17, by = -28 + Math.sin(1.25) * 17;
    ctx.beginPath(); ctx.moveTo(bx, -28 - (by + 28)); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = '#d9c9a3'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(2, -28); ctx.lineTo(27, -28); ctx.stroke();
    ctx.fillStyle = '#e8edf5';
    ctx.beginPath(); ctx.moveTo(27, -31); ctx.lineTo(34, -28); ctx.lineTo(27, -25); ctx.closePath(); ctx.fill();
  } else if (id === 'pyromancer' || id === 'hexer') {
    // Pointed hat and a staff with a burning orb.
    ctx.fillStyle = unit.side === 'player' ? '#b3542e' : '#4c3560';
    ctx.beginPath(); ctx.moveTo(-11, -48); ctx.lineTo(3, -74); ctx.lineTo(11, -48); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -48, 14, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6b4a35'; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.moveTo(14, -2); ctx.lineTo(18, -46); ctx.stroke();
    const glow = 6.5 + Math.sin(time * 7 + unit.bobSeed) * 1.5;
    ctx.fillStyle = 'rgba(255,140,60,0.35)';
    ctx.beginPath(); ctx.arc(18, -52, glow + 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(18, -52, glow, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff0c0';
    ctx.beginPath(); ctx.arc(18, -52, 2.8, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'mendicant') {
    ctx.fillStyle = '#f7c8e0';
    ctx.beginPath(); ctx.arc(0, -44, 11.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.strokeStyle = '#a37c52'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(14, -2); ctx.lineTo(16, -44); ctx.stroke();
    ctx.strokeStyle = '#7be0a3'; ctx.lineWidth = 4.4;
    ctx.beginPath(); ctx.moveTo(16, -56); ctx.lineTo(16, -42); ctx.moveTo(9, -49); ctx.lineTo(23, -49); ctx.stroke();
  } else if (id === 'husk') {
    ctx.strokeStyle = '#6b4a35'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(11, -10); ctx.lineTo(21, -40); ctx.stroke();
    ctx.fillStyle = '#9aa3ad';
    ctx.beginPath(); ctx.moveTo(21, -44); ctx.quadraticCurveTo(36, -37, 31, -22); ctx.quadraticCurveTo(24, -29, 19, -31); ctx.closePath(); ctx.fill();
  }
}

export function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const r = clamp((n >> 16) + amount), g = clamp(((n >> 8) & 255) + amount), b = clamp((n & 255) + amount);
  return `rgb(${r},${g},${b})`;
}

export function drawUnits(ctx, state) {
  const sorted = [...state.units].filter((u) => u.alive).sort((a, b) => a.y - b.y);
  for (const unit of sorted) {
    const pos = state.animPos.get(unit.id);
    const fx = pos ? pos[0] : unit.x;
    const fy = pos ? pos[1] : unit.y;
    const [cx, cy] = tileCenter(fx, fy);
    const dimmed = unit.side === 'player' && unit.acted && state.phase === 'player';
    ctx.save();
    if (dimmed) ctx.globalAlpha = 0.55;
    drawUnitFigure(ctx, unit, cx, cy, 1, state.time);
    ctx.restore();
    if (unit.flash > 0) {
      ctx.fillStyle = `rgba(255,70,60,${unit.flash * 0.45})`;
      ctx.beginPath(); ctx.arc(cx, cy - 8, 27, 0, Math.PI * 2); ctx.fill();
    }
    // HP bar with the number, readable at thumbnail size.
    const bw = 46, bx = cx - bw / 2, by = cy + 27;
    ctx.fillStyle = 'rgba(18,12,26,0.82)';
    rr(ctx, bx - 2, by - 2, bw + 4, 13, 5); ctx.fill();
    const frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = unit.side === 'player' ? (frac > 0.35 ? '#5fd68a' : '#ffb347') : (frac > 0.35 ? '#ff7b6b' : '#ff5252');
    if (frac > 0) { rr(ctx, bx, by, bw * frac, 9, 4); ctx.fill(); }
    txt(ctx, `${unit.hp}`, cx, by + 4.5, 10.5, '#ffffff', 'center', 800);
    if (unit.side === 'player' && !unit.acted && state.phase === 'player') {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(cx + 24, cy - 34 + Math.sin(state.time * 4 + unit.bobSeed) * 2, 4, 0, Math.PI * 2); ctx.fill();
    }
  }
}

export function drawFloaters(ctx, state) {
  for (const f of state.floaters) {
    const [cx, cy] = tileCenter(f.x, f.y);
    const rise = f.t * 46;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - f.t / f.life);
    ctx.font = `900 ${f.size || 26}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(24,14,30,0.9)';
    ctx.strokeText(f.text, cx, cy - 34 - rise);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, cx, cy - 34 - rise);
    ctx.restore();
  }
  for (const p of state.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

export { key };
