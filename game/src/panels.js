// panels.js — everything around the board: top bar, the side panel with the
// objective, unit card and attack forecast, turn order, battle log, banners,
// help overlay, and the title and campaign screens.

import { MAPS, terrainAt } from './board.js';
import { classOf } from './units.js';
import {
  VIEW_W, VIEW_H, PANEL_X, PANEL_W, rr, txt, drawUnitFigure, shade,
} from './render.js';

const INK = '#f5ecd7';
const DIM = '#cbbfa5';
const GOLD = '#ffd166';
const CARD = 'rgba(34,26,50,0.92)';

function card(ctx, x, y, w, h, stroke = 'rgba(201,164,92,0.55)') {
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = CARD; ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 1.6; ctx.stroke();
}

export function addButton(ctx, state, id, x, y, w, h, label, opts = {}) {
  state.buttons.push({ id, x, y, w, h });
  const hover = state.mouse.x >= x && state.mouse.x <= x + w && state.mouse.y >= y && state.mouse.y <= y + h;
  rr(ctx, x, y, w, h, 9);
  ctx.fillStyle = opts.primary ? (hover ? '#ffcf7d' : GOLD) : (hover ? 'rgba(96,74,120,0.95)' : 'rgba(58,45,82,0.92)');
  ctx.fill();
  ctx.strokeStyle = opts.primary ? '#a97b2f' : 'rgba(201,164,92,0.6)';
  ctx.lineWidth = 1.6; ctx.stroke();
  txt(ctx, label, x + w / 2, y + h / 2 + 0.5, opts.size || 15, opts.primary ? '#3a2a12' : INK, 'center', 800);
}

function wrap(ctx, text, x, y, maxW, size, color, lineH = 19) {
  ctx.font = `600 ${size}px "Segoe UI", system-ui, sans-serif`;
  const words = text.split(' ');
  let line = '', cy = y;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxW && line) {
      txt(ctx, line, x, cy, size, color);
      line = word; cy += lineH;
    } else line = trial;
  }
  if (line) txt(ctx, line, x, cy, size, color);
  return cy + lineH;
}

function hpBar(ctx, x, y, w, unit, h = 14) {
  ctx.fillStyle = 'rgba(14,10,22,0.9)';
  rr(ctx, x, y, w, h, 6); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = unit.side === 'player' ? (frac > 0.35 ? '#5fd68a' : '#ffb347') : '#ff7b6b';
  if (frac > 0) { rr(ctx, x + 2, y + 2, (w - 4) * frac, h - 4, 4); ctx.fill(); }
  txt(ctx, `${unit.hp} / ${unit.maxHp} HP`, x + w / 2, y + h / 2 + 0.5, 11.5, '#ffffff', 'center', 800);
}

export function drawTopBar(ctx, state) {
  rr(ctx, 12, 12, VIEW_W - 24, 68, 14);
  ctx.fillStyle = 'rgba(30,22,46,0.92)'; ctx.fill();
  ctx.strokeStyle = 'rgba(201,164,92,0.6)'; ctx.lineWidth = 1.6; ctx.stroke();
  txt(ctx, 'EMBERFALL WARDENS', 32, 38, 24, GOLD, 'left', 900);
  txt(ctx, state.map.name, 32, 64, 14.5, DIM);
  // Turn + phase pills: the turn order, impossible to miss.
  const phaseLabel = state.phase === 'enemy' ? 'ENEMY PHASE' : 'PLAYER PHASE';
  rr(ctx, 470, 24, 150, 44, 22);
  ctx.fillStyle = state.phase === 'enemy' ? '#8e2f3c' : '#2e6b4f'; ctx.fill();
  txt(ctx, phaseLabel, 545, 46, 16.5, '#ffffff', 'center', 900);
  rr(ctx, 632, 24, 104, 44, 22);
  ctx.fillStyle = 'rgba(255,209,102,0.16)'; ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1.4; ctx.stroke();
  txt(ctx, `TURN ${state.turn}`, 684, 46, 16.5, GOLD, 'center', 900);
  const left = state.units.filter((u) => u.alive && u.side === 'enemy').length;
  txt(ctx, `Ashborn left: ${left}`, 756, 46, 15.5, INK, 'left', 700);
  addButton(ctx, state, 'danger', 898, 24, 108, 44, state.dangerOn ? 'Danger: ON' : 'Danger (D)', { size: 14 });
  addButton(ctx, state, 'help', 1014, 24, 74, 44, 'Help (H)', { size: 14 });
  addButton(ctx, state, 'sound', 1096, 24, 62, 44, state.muted ? 'Muted' : 'Sound', { size: 14 });
  if (state.phase === 'player' && !state.busy) {
    addButton(ctx, state, 'endTurn', 1166, 24, 96, 44, 'End Turn', { primary: true, size: 15 });
  }
}

function drawObjective(ctx, state) {
  card(ctx, PANEL_X, 96, PANEL_W, 52);
  txt(ctx, 'OBJECTIVE', PANEL_X + 18, 114, 12, GOLD, 'left', 900);
  let text = state.map.objective;
  if (state.map.objectiveKind === 'seize') text += `  ·  ${Math.max(0, state.map.turnLimit - state.turn + 1)} turns left`;
  txt(ctx, text, PANEL_X + 18, 134, 17.5, INK, 'left', 800);
}

function drawUnitCard(ctx, state, unit) {
  const c = classOf(unit);
  card(ctx, PANEL_X, 158, PANEL_W, 266);
  ctx.fillStyle = shade(c.color, -70);
  rr(ctx, PANEL_X + 16, 174, 104, 128, 12); ctx.fill();
  ctx.strokeStyle = c.color; ctx.lineWidth = 2; ctx.stroke();
  drawUnitFigure(ctx, unit, PANEL_X + 68, 252, 1.45, state.time);
  txt(ctx, unit.name, PANEL_X + 138, 188, 25, INK, 'left', 900);
  txt(ctx, `${c.label} · Lv ${unit.level}${c.boss ? ' · BOSS' : ''}`, PANEL_X + 138, 214, 15, c.color, 'left', 800);
  hpBar(ctx, PANEL_X + 138, 230, 300, unit, 17);
  const range = unit.minR === unit.maxR ? `${unit.minR}` : `${unit.minR}-${unit.maxR}`;
  const stats = [
    ['ATK', unit.atk], ['DEF', unit.def], ['SPD', unit.spd],
    ['MOV', unit.mov], ['RANGE', range], ['WEAPON', c.weapon],
  ];
  stats.forEach(([label, value], i) => {
    const sx = PANEL_X + 138 + (i % 3) * 102;
    const sy = 268 + Math.floor(i / 3) * 38;
    txt(ctx, label, sx, sy, 11.5, DIM, 'left', 800);
    txt(ctx, `${value}`, sx, sy + 18, 19, INK, 'left', 900);
  });
  const ground = terrainAt(state.map, unit.x, unit.y);
  txt(ctx, `Standing on: ${ground.name}`, PANEL_X + 18, 348, 14.5, GOLD, 'left', 800);
  wrap(ctx, ground.blurb, PANEL_X + 18, 366, PANEL_W - 36, 13.5, DIM, 17);
  wrap(ctx, c.blurb, PANEL_X + 18, 392, PANEL_W - 36, 13.5, INK, 17);
  if (unit.side === 'player') {
    txt(ctx, unit.acted ? 'Already acted this turn.' : 'Ready to move and act.',
      PANEL_X + 18, 414, 13.5, unit.acted ? '#ff9e8a' : '#8fe3ae', 'left', 800);
  }
}

function forecastColumn(ctx, state, unit, f, x, title, color) {
  txt(ctx, title, x + 92, 182, 13, color, 'center', 900);
  ctx.fillStyle = shade(classOf(unit).color, -70);
  rr(ctx, x + 32, 194, 120, 104, 12); ctx.fill();
  ctx.strokeStyle = classOf(unit).color; ctx.lineWidth = 2; ctx.stroke();
  drawUnitFigure(ctx, unit, x + 92, 262, 1.25, state.time);
  txt(ctx, unit.name, x + 92, 314, 17, INK, 'center', 900);
  hpBar(ctx, x + 12, 326, 160, unit, 15);
  if (f) {
    txt(ctx, `DMG ${f.damage}${f.strikes > 1 ? ' ×2' : ''}`, x + 92, 360, 19, '#ffffff', 'center', 900);
    txt(ctx, `HIT ${f.hit}% · CRIT ${f.crit}%`, x + 92, 384, 14.5, DIM, 'center', 800);
  } else {
    txt(ctx, 'NO COUNTER', x + 92, 360, 17, '#8fe3ae', 'center', 900);
    txt(ctx, 'out of their range', x + 92, 384, 13.5, DIM, 'center', 700);
  }
}

function drawForecastCard(ctx, state) {
  const { selected, forecastTarget, forecast } = state;
  card(ctx, PANEL_X, 158, PANEL_W, 266, 'rgba(255,107,107,0.75)');
  txt(ctx, 'ATTACK FORECAST', PANEL_X + PANEL_W / 2, 176, 13, '#ff9e8a', 'center', 900);
  forecastColumn(ctx, state, selected, forecast.mine, PANEL_X + 22, 'YOUR WARDEN', '#7bd3f7');
  forecastColumn(ctx, state, forecastTarget, forecast.counter, PANEL_X + 266, 'ASHBORN', '#ff9e8a');
  txt(ctx, 'VS', PANEL_X + PANEL_W / 2, 252, 24, GOLD, 'center', 900);
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(PANEL_X + PANEL_W / 2 - 16, 276); ctx.lineTo(PANEL_X + PANEL_W / 2 + 8, 276);
  ctx.lineTo(PANEL_X + PANEL_W / 2 + 8, 269); ctx.lineTo(PANEL_X + PANEL_W / 2 + 24, 280);
  ctx.lineTo(PANEL_X + PANEL_W / 2 + 8, 291); ctx.lineTo(PANEL_X + PANEL_W / 2 + 8, 284);
  ctx.lineTo(PANEL_X + PANEL_W / 2 - 16, 284); ctx.closePath(); ctx.fill();
  const notes = [];
  if (forecast.mine.edge > 0) notes.push('Weapon wheel: you have the edge (+2 dmg, +12 hit).');
  if (forecast.mine.edge < 0) notes.push('Weapon wheel: they have the edge. Careful.');
  if (forecast.mine.charge) notes.push('Lancer charge: +3 damage for the long ride.');
  if (forecast.mine.defGround === 'Pinewood' || forecast.mine.defGround === 'Old fort') {
    notes.push(`Their ${forecast.mine.defGround.toLowerCase()} cover cuts your hit chance.`);
  }
  if (selected.classId === 'pyromancer') notes.push('Ember splash: neighbours of the target take 3.');
  if (!notes.length) notes.push('Even ground. The dice decide the rest.');
  wrap(ctx, notes.join(' '), PANEL_X + 22, 402, PANEL_W - 44, 13.5, GOLD, 17);
}

function drawRosterCard(ctx, state) {
  card(ctx, PANEL_X, 158, PANEL_W, 266);
  txt(ctx, 'YOUR WARDENS', PANEL_X + 18, 180, 13, GOLD, 'left', 900);
  txt(ctx, 'Click a warden (or Tab) to move and act.', PANEL_X + 18, 202, 14, DIM);
  const wardens = state.units.filter((u) => u.side === 'player');
  wardens.forEach((u, i) => {
    const y = 232 + i * 38;
    ctx.save();
    if (!u.alive || u.acted) ctx.globalAlpha = 0.45;
    drawUnitFigure(ctx, u, PANEL_X + 40, y + 6, 0.62, state.time);
    ctx.restore();
    txt(ctx, u.alive ? u.name : `${u.name} — fallen`, PANEL_X + 76, y, 16, INK, 'left', 800);
    txt(ctx, classOf(u).label, PANEL_X + 196, y, 13.5, DIM);
    if (u.alive) hpBar(ctx, PANEL_X + 300, y - 8, 140, u, 15);
    txt(ctx, !u.alive ? '✕' : u.acted ? 'done' : 'ready', PANEL_X + 76, y + 17, 12,
      !u.alive ? '#ff8a7a' : u.acted ? DIM : '#8fe3ae', 'left', 800);
  });
}

function drawActionsAndOrder(ctx, state) {
  if (state.phase === 'player' && state.selected && state.mode === 'moved' && !state.busy) {
    const onShrine = state.map.rows[state.selected.y][state.selected.x] === 'S';
    let bx = PANEL_X;
    if (onShrine && state.map.objectiveKind === 'seize') {
      addButton(ctx, state, 'seize', bx, 434, 148, 46, 'Seize shrine', { primary: true });
      bx += 158;
    }
    addButton(ctx, state, 'wait', bx, 434, 148, 46, 'Wait', { primary: !onShrine });
    addButton(ctx, state, 'undo', bx + 158, 434, 148, 46, 'Undo move (U)');
    txt(ctx, state.strikeTargets.length
      ? 'Click a red-ringed enemy to strike — hover reads the forecast.'
      : 'No enemy in range from here. Wait, or undo and reposition.',
    PANEL_X + 4, 496, 13.5, DIM);
    return;
  }
  // Turn order strip: who still has to act, at a glance.
  card(ctx, PANEL_X, 434, PANEL_W, 62);
  txt(ctx, 'TURN ORDER', PANEL_X + 16, 452, 11.5, GOLD, 'left', 900);
  const wardens = state.units.filter((u) => u.side === 'player');
  wardens.forEach((u, i) => {
    const x = PANEL_X + 52 + i * 84;
    ctx.save();
    if (!u.alive || u.acted) ctx.globalAlpha = 0.4;
    drawUnitFigure(ctx, u, x, 468, 0.48, state.time);
    ctx.restore();
    txt(ctx, u.name, x, 490, 11, u.alive && !u.acted ? INK : DIM, 'center', 800);
    if (i < wardens.length - 1) txt(ctx, '›', x + 42, 468, 18, DIM, 'center', 900);
  });
  txt(ctx, state.phase === 'enemy' ? '→ ashborn' : '→ ashborn next', PANEL_X + PANEL_W - 16, 452, 12,
    state.phase === 'enemy' ? '#ff9e8a' : DIM, 'right', 800);
}

function drawLog(ctx, state) {
  card(ctx, PANEL_X, 506, PANEL_W, 134);
  txt(ctx, 'BATTLE LOG', PANEL_X + 16, 524, 11.5, GOLD, 'left', 900);
  state.log.slice(-5).forEach((line, i) => {
    txt(ctx, line, PANEL_X + 16, 546 + i * 19, 13.5, i === 4 ? INK : DIM);
  });
}

export function drawSidePanel(ctx, state) {
  drawObjective(ctx, state);
  if (state.forecastTarget && state.selected && state.forecast) drawForecastCard(ctx, state);
  else if (state.focusUnit && state.focusUnit.alive) drawUnitCard(ctx, state, state.focusUnit);
  else drawRosterCard(ctx, state);
  drawActionsAndOrder(ctx, state);
  drawLog(ctx, state);
}

export function drawBottomBar(ctx, state) {
  rr(ctx, 12, 652, VIEW_W - 24, 56, 14);
  ctx.fillStyle = 'rgba(30,22,46,0.92)'; ctx.fill();
  ctx.strokeStyle = 'rgba(201,164,92,0.45)'; ctx.lineWidth = 1.4; ctx.stroke();
  const hint = state.phase === 'enemy'
    ? 'The ashborn are moving… watch who they hunt, then answer next phase.'
    : 'Click warden → blue = movement → hover a red enemy for the forecast → click to strike.   Tab · Arrows+Enter · U undo · D danger · E end turn · H help';
  txt(ctx, hint, VIEW_W / 2, 680, 15, INK, 'center', 700);
}

export function drawBanner(ctx, state) {
  if (!state.banner || state.banner.t > 1.6) return;
  const t = state.banner.t;
  const alpha = t < 0.18 ? t / 0.18 : t > 1.25 ? Math.max(0, (1.6 - t) / 0.35) : 1;
  const slide = (1 - Math.min(1, t / 0.25)) * 60;
  ctx.save();
  ctx.globalAlpha = alpha;
  const w = 580, cx = 394, x = cx - w / 2 + slide, y = 300;
  rr(ctx, x, y, w, 104, 16);
  ctx.fillStyle = state.banner.enemy ? 'rgba(110,32,44,0.94)' : 'rgba(34,84,62,0.94)';
  ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; ctx.stroke();
  txt(ctx, state.banner.text, cx + slide, y + 40, 40, '#ffffff', 'center', 900);
  txt(ctx, state.banner.sub, cx + slide, y + 76, 17, '#ffe9bd', 'center', 700);
  ctx.restore();
}

export function drawHelp(ctx, state) {
  if (!state.helpOn) return;
  ctx.fillStyle = 'rgba(16,10,28,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  card(ctx, 190, 84, 900, 552, GOLD);
  txt(ctx, 'HOW TO PLAY — EMBERFALL WARDENS', VIEW_W / 2, 122, 27, GOLD, 'center', 900);
  const left = [
    ['Your phase', 'Each warden moves once and acts once: attack, heal, seize, or wait. Blue tiles are movement; red-ringed enemies can be struck after moving. Hover one to read the exact forecast before you commit.'],
    ['Terrain decides', 'Pinewood +20 avoid. Crags +15 hit (archers +1 range). Forts heal 6 HP a turn. Skywater blocks all. Ember vents burn whoever ends a turn on them.'],
    ['Weapon wheel', 'Blade beats axe, axe beats lance, lance beats blade (+2 damage, +12 hit). Bows and ember magic ignore the wheel but fear close combat.'],
  ];
  const right = [
    ['Classes combine', 'Lancers charge +3 after riding 4+ tiles. Pyromancers splash neighbours. Archers strike from 2-3 tiles and cannot counter adjacent foes. Mendicants mend 11 HP. Speed 4+ over a foe strikes twice.'],
    ['Enemy phase', 'Ashborn hunt the frail and the healer, take cover, and avoid walking into your whole squad. Press D to see their danger zone before you end your turn.'],
    ['Keys', 'Tab next warden · Arrows/WASD cursor · Enter confirm · Esc cancel · U undo move · D danger · E end turn · M mute · H close help'],
  ];
  const column = (items, x) => {
    let y = 168;
    for (const [head, body] of items) {
      txt(ctx, head, x, y, 17, '#7bd3f7', 'left', 900);
      y = wrap(ctx, body, x, y + 24, 396, 14.5, INK, 20) + 18;
    }
  };
  column(left, 232);
  column(right, 664);
  addButton(ctx, state, 'closeHelp', VIEW_W / 2 - 90, 572, 180, 46, 'Back to battle', { primary: true });
}

function miniMap(ctx, map, x, y, tile) {
  const colors = { '.': '#7fae56', 'F': '#3f7a44', 'H': '#a08b62', 'T': '#9b8f7d', '~': '#3f7fa8', '=': '#a37c52', 'S': '#ffe9a3', 'V': '#ff7b4a' };
  map.rows.forEach((row, ry) => {
    [...row].forEach((code, rx) => {
      ctx.fillStyle = colors[code];
      ctx.fillRect(x + rx * tile, y + ry * tile, tile - 1, tile - 1);
    });
  });
  for (const [px, py] of map.player) {
    ctx.fillStyle = '#7bd3f7';
    ctx.beginPath(); ctx.arc(x + px * tile + tile / 2, y + py * tile + tile / 2, tile * 0.32, 0, Math.PI * 2); ctx.fill();
  }
  for (const [, ex, ey] of map.enemy) {
    ctx.fillStyle = '#ff6b6b';
    ctx.beginPath(); ctx.arc(x + ex * tile + tile / 2, y + ey * tile + tile / 2, tile * 0.32, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(18,12,32,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  txt(ctx, 'EMBERFALL', VIEW_W / 2, 168, 92, GOLD, 'center', 900);
  txt(ctx, 'W A R D E N S', VIEW_W / 2, 240, 54, INK, 'center', 900);
  txt(ctx, 'Turn-based tactics on three burning sky isles. Five wardens, one Ashlord,',
    VIEW_W / 2, 300, 20, INK, 'center', 700);
  txt(ctx, 'and terrain that rewards every careful step.', VIEW_W / 2, 328, 20, INK, 'center', 700);
  const features = [
    'Read the forecast: damage, hit, crit and the counter — before you commit',
    'Forest cover, high crags, forts and ember vents change every plan',
    'A 3-isle campaign: rout, seize the shrine, then face Vexal the Ashlord',
  ];
  features.forEach((f, i) => txt(ctx, '◆  ' + f, VIEW_W / 2, 382 + i * 34, 17.5, '#ffe9bd', 'center', 700));
  addButton(ctx, state, 'start', VIEW_W / 2 - 150, 500, 300, 60, 'Begin the campaign', { primary: true, size: 20 });
  txt(ctx, 'Mouse or keyboard · Tab cycles wardens · D shows the danger zone · H for help',
    VIEW_W / 2, 606, 15, DIM, 'center', 700);
}

export function drawCampaign(ctx, state) {
  ctx.fillStyle = 'rgba(18,12,32,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  txt(ctx, state.justCleared ? 'ISLE SECURED!' : 'THE EMBERFALL CAMPAIGN', VIEW_W / 2, 66, 40, GOLD, 'center', 900);
  txt(ctx, state.justCleared
    ? 'Your wardens level up. The next isle burns brighter.'
    : 'Three isles stand between the wardens and the Ashlord.',
  VIEW_W / 2, 102, 17, INK, 'center', 700);
  MAPS.forEach((map, i) => {
    const x = 70 + i * 398, y = 132, w = 372, h = 330;
    const cleared = state.cleared.has(i);
    const current = i === state.mapIndex && !cleared;
    card(ctx, x, y, w, h, current ? GOLD : 'rgba(201,164,92,0.4)');
    if (current) { ctx.strokeStyle = GOLD; ctx.lineWidth = 3; rr(ctx, x, y, w, h, 12); ctx.stroke(); }
    txt(ctx, map.name, x + w / 2, y + 30, 18.5, current ? GOLD : INK, 'center', 900);
    miniMap(ctx, map, x + (w - 11 * 24) / 2, y + 52, 24);
    txt(ctx, map.objective, x + w / 2, y + 264, 16, '#ffe9bd', 'center', 800);
    txt(ctx, cleared ? '✓ SECURED' : current ? '▶ NEXT BATTLE' : '🔒 Locked',
      x + w / 2, y + 298, 16, cleared ? '#8fe3ae' : current ? GOLD : DIM, 'center', 900);
  });
  txt(ctx, `YOUR SQUAD · LEVEL ${state.squadLevel}`, 70, 502, 14, GOLD, 'left', 900);
  state.squad.forEach((u, i) => {
    const x = 70 + i * 232, y = 522;
    card(ctx, x, y, 216, 104);
    drawUnitFigure(ctx, u, x + 44, y + 66, 0.95, state.time);
    txt(ctx, u.name, x + 84, y + 28, 18, INK, 'left', 900);
    txt(ctx, classOf(u).label, x + 84, y + 52, 13.5, classOf(u).color, 'left', 800);
    txt(ctx, `HP ${u.maxHp} · ATK ${u.atk} · SPD ${u.spd}`, x + 84, y + 76, 13, DIM, 'left', 700);
  });
  const label = state.mapIndex >= MAPS.length ? 'Campaign complete' : `Fight: ${MAPS[state.mapIndex].name.split('· ')[1]}`;
  addButton(ctx, state, 'beginBattle', VIEW_W / 2 - 170, 648, 340, 52, label, { primary: true, size: 18 });
}

export function drawEndOverlay(ctx, state) {
  if (state.screen !== 'victory' && state.screen !== 'defeat') return;
  const won = state.screen === 'victory';
  ctx.fillStyle = won ? 'rgba(20,40,30,0.66)' : 'rgba(44,16,24,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  txt(ctx, won ? 'VICTORY' : 'THE WARDENS FALL', VIEW_W / 2, 250, 76, won ? GOLD : '#ff8a7a', 'center', 900);
  txt(ctx, won
    ? (state.mapIndex >= MAPS.length - 1
      ? 'Vexal is ash on the wind. The sky isles cool, and the emberfall ends.'
      : `${state.map.name.split('· ')[1]} is secured in ${state.turn} turns.`)
    : 'The emberfall claims another isle… this time.',
  VIEW_W / 2, 318, 20, INK, 'center', 700);
  const standing = state.units.filter((u) => u.alive && u.side === 'player').length;
  txt(ctx, `Wardens standing: ${standing} / 5 · Turns taken: ${state.turn}`,
    VIEW_W / 2, 356, 17, DIM, 'center', 700);
  addButton(ctx, state, won ? 'nextIsle' : 'retry', VIEW_W / 2 - 150, 410, 300, 58,
    won ? (state.mapIndex >= MAPS.length - 1 ? 'See the campaign' : 'Onward to the next isle') : 'Try this isle again',
    { primary: true, size: 18 });
}
