// main.js — Emberfall Wardens: game state, turn flow, input and animation.
//
// The loop: select a warden, see their movement in blue and every enemy they
// could strike ringed in red, hover to read the forecast, click to commit.
// Clicking a red enemy moves and strikes in one motion; clicking a blue tile
// moves first and lets you choose (attack, heal, seize, wait, or undo).
// End the turn and the ashborn answer, one animated move at a time.

import { MAPS, terrainAt, terrainCodeAt } from './board.js';
import { makeUnit, makeSquad, classOf } from './units.js';
import { reachableTiles, routeTo, canStrikeFrom, dangerZone, unitAt, key } from './pathfinding.js';
import { forecast, resolveStrike, applySplash, healAmount } from './combat.js';
import { planEnemyTurn } from './enemy-ai.js';
import { sfx, setMuted, isMuted } from './audio.js';
import {
  VIEW_W, VIEW_H, drawSky, drawBoard, drawOverlays, drawUnits, drawFloaters,
  pixelToTile, tileCenter,
} from './render.js';
import {
  drawTopBar, drawSidePanel, drawBottomBar, drawBanner, drawHelp,
  drawTitle, drawCampaign, drawEndOverlay,
} from './panels.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const state = {
  screen: 'title',
  mapIndex: 0,
  map: MAPS[0],
  units: [],
  squad: makeSquad(1),
  squadLevel: 1,
  cleared: new Set(),
  justCleared: false,
  turn: 1,
  phase: 'player',
  selected: null,
  reach: null,
  strikeTargets: [],
  strikePlans: new Map(),
  healPlans: new Map(),
  mode: 'idle',
  preMove: null,
  hoverTile: null,
  hoverUnit: null,
  focusUnit: null,
  forecastTarget: null,
  forecast: null,
  previewPath: null,
  cursor: { x: 0, y: 3 },
  dangerOn: false,
  danger: new Set(),
  helpOn: false,
  muted: false,
  busy: false,
  log: [],
  banner: null,
  floaters: [],
  particles: [],
  animPos: new Map(),
  mouse: { x: -99, y: -99 },
  buttons: [],
  time: 0,
  shake: 0,
};

function log(line) {
  state.log.push(line);
  if (state.log.length > 30) state.log.shift();
}

function setupBattle(mapIndex) {
  state.mapIndex = mapIndex;
  state.map = MAPS[mapIndex];
  state.squad = makeSquad(state.squadLevel);
  state.squad.forEach((u, i) => {
    [u.x, u.y] = state.map.player[i];
  });
  const foes = state.map.enemy.map(([classId, x, y]) => makeUnit(classId, 'enemy', x, y));
  state.units = [...state.squad, ...foes];
  state.turn = 1;
  state.phase = 'player';
  state.selected = null;
  state.reach = null;
  state.strikeTargets = [];
  state.forecastTarget = null;
  state.forecast = null;
  state.previewPath = null;
  state.mode = 'idle';
  state.busy = false;
  state.floaters = [];
  state.particles = [];
  state.animPos.clear();
  state.danger = dangerZone(state.map, state.units);
  state.focusUnit = state.squad[0];
  state.cursor = { x: state.squad[0].x, y: state.squad[0].y };
  state.log = [state.map.intro, `Objective: ${state.map.objective}.`];
}

function showBanner(text, sub, enemy = false) {
  state.banner = { text, sub, enemy, t: 0 };
}

// ---------- selection, movement plans, forecasts ----------

function refreshPlans(unit) {
  state.reach = reachableTiles(state.map, state.units, unit);
  state.strikePlans = new Map();
  state.healPlans = new Map();
  for (const k of state.reach.stops.keys()) {
    const [x, y] = k.split(',').map(Number);
    const cost = state.reach.cost.get(k) ?? 0;
    for (const other of state.units) {
      if (!other.alive || other === unit) continue;
      if (!canStrikeFrom(state.map, unit, x, y, other)) continue;
      const plans = other.side !== unit.side ? state.strikePlans : state.healPlans;
      if (other.side === unit.side && !(unit.heal > 0 && other.hp < other.maxHp)) continue;
      const cover = terrainAt(state.map, x, y).avoid;
      const prev = plans.get(other.id);
      if (!prev || cost < prev.cost || (cost === prev.cost && cover > prev.cover)) {
        plans.set(other.id, { x, y, cost, cover, path: routeTo(state.reach, unit, x, y) });
      }
    }
  }
  state.strikeTargets = state.units.filter((u) => state.strikePlans.has(u.id));
}

function selectUnit(unit) {
  state.selected = unit;
  state.focusUnit = unit;
  state.mode = 'idle';
  state.preMove = null;
  state.forecastTarget = null;
  state.forecast = null;
  refreshPlans(unit);
  sfx.select();
}

function clearSelection() {
  state.selected = null;
  state.reach = null;
  state.strikeTargets = [];
  state.forecastTarget = null;
  state.forecast = null;
  state.previewPath = null;
  state.mode = 'idle';
}

function updateForecast(target) {
  const unit = state.selected;
  if (!unit || !target || target.side === unit.side || !state.strikePlans.has(target.id)) {
    state.forecastTarget = null;
    state.forecast = null;
    return;
  }
  const plan = state.strikePlans.get(target.id);
  const ghost = { ...unit, x: plan.x, y: plan.y, movedTiles: plan.path.length - 1 };
  state.forecastTarget = target;
  state.forecast = forecast(state.map, ghost, target);
  state.previewPath = plan.path;
}

// ---------- animation helpers ----------

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function animateMove(unit, path) {
  if (path.length < 2) return;
  for (let i = 1; i < path.length; i++) {
    const [sx, sy] = path[i - 1];
    const [ex, ey] = path[i];
    const steps = 7;
    for (let s = 1; s <= steps; s++) {
      state.animPos.set(unit.id, [sx + ((ex - sx) * s) / steps, sy + ((ey - sy) * s) / steps]);
      await wait(16);
    }
    sfx.moveStep();
  }
  unit.x = path[path.length - 1][0];
  unit.y = path[path.length - 1][1];
  unit.movedTiles = path.length - 1;
  state.animPos.delete(unit.id);
}

function addFloater(unit, text, color, size = 26) {
  state.floaters.push({ x: unit.x, y: unit.y, text, color, size, t: 0, life: 1.25 });
}

function burst(unit, color, count = 16) {
  const [cx, cy] = tileCenter(unit.x, unit.y);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 40 + Math.random() * 130;
    state.particles.push({
      x: cx, y: cy - 14, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      r: 2 + Math.random() * 3.4, color, t: 0, life: 0.55 + Math.random() * 0.4,
    });
  }
}

function reportStrike(event) {
  const { attacker, defender } = event;
  if (event.kind === 'miss') {
    addFloater(defender, 'MISS', '#cfe8ff', 24);
    log(`${attacker.name} misses ${defender.name} — ${event.reason}.`);
    sfx.miss();
    return;
  }
  const verb = event.kind === 'splash' ? 'splashes' : event.kind === 'crit' ? 'CRITS' : 'hits';
  addFloater(defender, `${event.kind === 'crit' ? 'CRIT ' : ''}-${event.damage}`,
    event.kind === 'crit' ? '#ffd166' : defender.side === 'player' ? '#ff8a7a' : '#ffffff',
    event.kind === 'crit' ? 32 : 26);
  burst(defender, attacker.classId === 'pyromancer' || attacker.classId === 'hexer' || attacker.classId === 'ashlord'
    ? '#ff9e4a' : '#ffe9bd', event.kind === 'crit' ? 26 : 14);
  if (event.kind === 'crit') { sfx.crit(); state.shake = 6; }
  else if (classOf(attacker).weapon === 'ember') sfx.ember();
  else if (classOf(attacker).weapon === 'bow') sfx.bow();
  else sfx.sword();
  log(`${attacker.name} ${verb} ${defender.name} for ${event.damage}.`);
  if (event.killed) {
    addFloater(defender, 'FALLEN', '#ff6b6b', 24);
    burst(defender, '#9a8fb0', 30);
    log(`${defender.name} falls!`);
    sfx.death();
  }
}

// A full exchange: attacker strikes (twice if much faster), defender counters
// if still standing and in range, ember splash lands after the first blow.
async function runExchange(attacker, defender) {
  const first = resolveStrike(state.map, attacker, defender);
  reportStrike(first);
  await wait(430);
  for (const splash of applySplash(state.units, attacker, defender)) {
    reportStrike(splash);
    await wait(260);
  }
  const counterReady = defender.alive
    && Math.abs(attacker.x - defender.x) + Math.abs(attacker.y - defender.y) >= defender.minR
    && Math.abs(attacker.x - defender.x) + Math.abs(attacker.y - defender.y) <= defender.maxR;
  if (counterReady) {
    reportStrike(resolveStrike(state.map, defender, attacker));
    await wait(430);
    for (const splash of applySplash(state.units, defender, attacker)) {
      reportStrike(splash);
      await wait(260);
    }
  }
  if (attacker.alive && defender.alive && attacker.spd - defender.spd >= 4) {
    log(`${attacker.name} is fast enough to strike again!`);
    reportStrike(resolveStrike(state.map, attacker, defender));
    await wait(430);
  }
  state.danger = dangerZone(state.map, state.units);
}

function checkBattleEnd() {
  const wardensAlive = state.units.some((u) => u.alive && u.side === 'player');
  const foesAlive = state.units.some((u) => u.alive && u.side === 'enemy');
  const bossAlive = state.units.some((u) => u.alive && u.classId === 'ashlord');
  if (!wardensAlive) { state.screen = 'defeat'; sfx.defeat(); return true; }
  if (state.map.objectiveKind === 'rout' && !foesAlive) return winBattle();
  if (state.map.objectiveKind === 'boss' && !bossAlive) return winBattle();
  if (state.map.objectiveKind === 'seize' && !foesAlive) return winBattle();
  return false;
}

function winBattle() {
  state.screen = 'victory';
  sfx.victory();
  return true;
}

async function finishWardenAction(unit) {
  unit.acted = true;
  unit.movedTiles = 0;
  clearSelection();
  state.focusUnit = unit;
  if (checkBattleEnd()) return;
  const next = state.units.find((u) => u.alive && u.side === 'player' && !u.acted);
  if (!next) {
    log('All wardens have acted — the ashborn answer.');
    await wait(500);
    await enemyPhase();
  } else {
    selectUnit(next);
  }
}

// ---------- player actions ----------

async function playerStrike(target) {
  const unit = state.selected;
  const plan = state.strikePlans.get(target.id);
  if (!unit || !plan || state.busy) return;
  state.busy = true;
  state.forecastTarget = null;
  state.forecast = null;
  state.previewPath = null;
  await animateMove(unit, plan.path);
  state.reach = null;
  state.strikeTargets = [];
  await runExchange(unit, target);
  state.busy = false;
  await finishWardenAction(unit);
}

async function playerHeal(target) {
  const unit = state.selected;
  const plan = state.healPlans.get(target.id);
  if (!unit || !plan || state.busy) return;
  state.busy = true;
  await animateMove(unit, plan.path);
  const amount = Math.min(healAmount(unit), target.maxHp - target.hp);
  target.hp += amount;
  addFloater(target, `+${amount}`, '#7be0a3', 28);
  burst(target, '#7be0a3', 18);
  log(`${unit.name} mends ${target.name} for ${amount} HP.`);
  sfx.heal();
  await wait(450);
  state.busy = false;
  await finishWardenAction(unit);
}

async function playerMoveTo(tile) {
  const unit = state.selected;
  if (!unit || state.busy || !state.reach) return;
  if (!state.reach.stops.has(key(tile.x, tile.y))) return;
  state.busy = true;
  state.preMove = { x: unit.x, y: unit.y };
  const path = routeTo(state.reach, unit, tile.x, tile.y);
  state.previewPath = null;
  await animateMove(unit, path);
  state.mode = 'moved';
  refreshPlans(unit);
  // After moving, only strikes from the tile you stand on are offered.
  state.reach = { stops: new Map([[key(unit.x, unit.y), 0]]), parent: new Map(), cost: new Map() };
  const here = { x: unit.x, y: unit.y, cost: 0, cover: 0, path: [[unit.x, unit.y]] };
  for (const [id, plan] of state.strikePlans) {
    const target = state.units.find((u) => u.id === id);
    if (plan.x === unit.x && plan.y === unit.y) state.strikePlans.set(id, here);
    else if (!canStrikeFrom(state.map, unit, unit.x, unit.y, target)) state.strikePlans.delete(id);
    else state.strikePlans.set(id, here);
  }
  for (const [id, plan] of state.healPlans) {
    const target = state.units.find((u) => u.id === id);
    if (!canStrikeFrom(state.map, unit, unit.x, unit.y, target)) state.healPlans.delete(id);
    else state.healPlans.set(id, here);
    void plan;
  }
  state.strikeTargets = state.units.filter((u) => state.strikePlans.has(u.id));
  state.busy = false;
  sfx.confirm();
}

function undoMove() {
  const unit = state.selected;
  if (!unit || state.mode !== 'moved' || !state.preMove) return;
  unit.x = state.preMove.x;
  unit.y = state.preMove.y;
  unit.movedTiles = 0;
  state.mode = 'idle';
  state.preMove = null;
  refreshPlans(unit);
  log(`${unit.name} steps back. Choose again.`);
  sfx.cancel();
}

async function seizeShrine() {
  const unit = state.selected;
  if (!unit) return;
  log(`${unit.name} seizes the sun shrine!`);
  addFloater(unit, 'SEIZED!', '#ffd166', 30);
  burst(unit, '#ffd166', 34);
  sfx.victory();
  await wait(600);
  winBattle();
}

// ---------- phases ----------

function applyGroundEffects(side) {
  for (const unit of state.units) {
    if (!unit.alive || unit.side !== side) continue;
    const code = terrainCodeAt(state.map, unit.x, unit.y);
    if (code === 'T' && unit.hp < unit.maxHp) {
      const amount = Math.min(6, unit.maxHp - unit.hp);
      unit.hp += amount;
      addFloater(unit, `+${amount}`, '#7be0a3', 22);
      log(`The fort mends ${unit.name} for ${amount} HP.`);
    }
    if (code === 'V') {
      unit.hp = Math.max(0, unit.hp - 4);
      addFloater(unit, '-4 burn', '#ff9e4a', 22);
      log(`The ember vent burns ${unit.name} for 4.`);
      if (unit.hp <= 0) { unit.alive = false; log(`${unit.name} falls to the vent!`); }
    }
  }
}

async function enemyPhase() {
  if (state.screen !== 'battle') return;
  state.phase = 'enemy';
  clearSelection();
  state.busy = true;
  showBanner('ENEMY PHASE', 'The ashborn hunt — watch who they choose', true);
  sfx.hornEnemy();
  applyGroundEffects('enemy');
  await wait(1050);
  for (const enemy of state.units.filter((u) => u.side === 'enemy')) {
    if (!enemy.alive || state.screen !== 'battle') continue;
    if (!state.units.some((u) => u.alive && u.side === 'player')) break;
    const plan = planEnemyTurn(state.map, state.units, enemy);
    if (!plan) continue;
    state.focusUnit = enemy;
    await animateMove(enemy, plan.path);
    if (plan.target && plan.target.alive) {
      log(`${enemy.name} goes for ${plan.target.name}!`);
      await wait(220);
      await runExchange(enemy, plan.target);
    }
    await wait(240);
    if (checkBattleEnd()) { state.busy = false; return; }
  }
  state.busy = false;
  startPlayerPhase();
}

function startPlayerPhase() {
  state.turn += 1;
  state.phase = 'player';
  for (const u of state.units) if (u.side === 'player') { u.acted = false; u.movedTiles = 0; }
  applyGroundEffects('player');
  state.danger = dangerZone(state.map, state.units);
  if (state.map.objectiveKind === 'seize' && state.turn > state.map.turnLimit) {
    log('The sun sets on an unclaimed shrine.');
    state.screen = 'defeat';
    sfx.defeat();
    return;
  }
  if (checkBattleEnd()) return;
  showBanner('PLAYER PHASE', `Turn ${state.turn} · ${state.map.objective}`);
  sfx.hornPlayer();
  const first = state.units.find((u) => u.alive && u.side === 'player' && !u.acted);
  if (first) selectUnit(first);
}

// ---------- input ----------

function handleButton(id) {
  if (id === 'danger') { state.dangerOn = !state.dangerOn; sfx.select(); }
  else if (id === 'help') { state.helpOn = true; sfx.select(); }
  else if (id === 'closeHelp') { state.helpOn = false; sfx.cancel(); }
  else if (id === 'sound') { state.muted = !state.muted; setMuted(state.muted); }
  else if (id === 'endTurn' && state.phase === 'player' && !state.busy) {
    for (const u of state.units) if (u.side === 'player') u.acted = true;
    clearSelection();
    enemyPhase();
  } else if (id === 'wait' && state.selected) {
    log(`${state.selected.name} waits.`);
    finishWardenAction(state.selected);
  } else if (id === 'undo') undoMove();
  else if (id === 'seize') seizeShrine();
  else if (id === 'start') {
    state.screen = 'campaign';
    state.justCleared = false;
    sfx.confirm();
  } else if (id === 'beginBattle') {
    if (state.mapIndex >= MAPS.length) {
      state.cleared.clear();
      state.mapIndex = 0;
      state.squadLevel = 1;
      state.justCleared = false;
      state.squad = makeSquad(1);
      sfx.confirm();
      return;
    }
    setupBattle(state.mapIndex);
    state.screen = 'battle';
    showBanner('PLAYER PHASE', `Turn 1 · ${state.map.objective}`);
    sfx.hornPlayer();
    selectUnit(state.squad[0]);
  } else if (id === 'nextIsle') {
    state.cleared.add(state.mapIndex);
    state.mapIndex += 1;
    state.squadLevel = Math.min(4, state.cleared.size + 1);
    state.squad = makeSquad(state.squadLevel);
    state.justCleared = true;
    state.screen = 'campaign';
    sfx.confirm();
  } else if (id === 'retry') {
    setupBattle(state.mapIndex);
    state.screen = 'battle';
    showBanner('PLAYER PHASE', `Turn 1 · ${state.map.objective}`);
    selectUnit(state.squad[0]);
  }
}

function clickTile(tile) {
  if (state.screen !== 'battle' || state.phase !== 'player' || state.busy || state.helpOn) return;
  const occupant = unitAt(state.units, tile.x, tile.y);
  if (state.selected && occupant && occupant.side === 'enemy' && state.strikePlans.has(occupant.id)) {
    playerStrike(occupant);
    return;
  }
  if (state.selected && occupant && occupant.side === 'player' && occupant !== state.selected
      && state.healPlans.has(occupant.id)) {
    playerHeal(occupant);
    return;
  }
  if (occupant && occupant.side === 'player' && !occupant.acted && state.mode !== 'moved') {
    selectUnit(occupant);
    return;
  }
  if (occupant) { state.focusUnit = occupant; return; }
  if (state.selected && state.mode === 'idle') playerMoveTo(tile);
}

function toViewCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
    y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
  };
}

canvas.addEventListener('pointermove', (event) => {
  state.mouse = toViewCoords(event);
  const tile = pixelToTile(state.mouse.x, state.mouse.y);
  state.hoverTile = tile;
  state.hoverUnit = tile ? unitAt(state.units, tile.x, tile.y) : null;
  if (state.screen === 'battle' && state.phase === 'player' && !state.busy) {
    if (state.hoverUnit && state.selected && state.hoverUnit.side === 'enemy') {
      updateForecast(state.hoverUnit);
    } else if (state.forecastTarget) {
      state.forecastTarget = null;
      state.forecast = null;
      state.previewPath = null;
    }
    if (!state.forecastTarget && state.hoverUnit) state.focusUnit = state.hoverUnit;
    else if (!state.forecastTarget && state.selected) state.focusUnit = state.selected;
    if (state.selected && state.mode === 'idle' && tile && state.reach
        && state.reach.stops.has(key(tile.x, tile.y)) && !state.forecastTarget) {
      state.previewPath = routeTo(state.reach, state.selected, tile.x, tile.y);
    } else if (!state.forecastTarget) {
      state.previewPath = null;
    }
  }
});

canvas.addEventListener('pointerdown', (event) => {
  state.mouse = toViewCoords(event);
  const button = [...state.buttons].reverse().find((b) =>
    state.mouse.x >= b.x && state.mouse.x <= b.x + b.w
    && state.mouse.y >= b.y && state.mouse.y <= b.y + b.h);
  if (button) { handleButton(button.id); return; }
  const tile = pixelToTile(state.mouse.x, state.mouse.y);
  if (tile) { state.cursor = tile; clickTile(tile); }
});

window.addEventListener('keydown', (event) => {
  const k = event.key.toLowerCase();
  if (k === 'h') { state.helpOn = !state.helpOn; return; }
  if (k === 'm') { state.muted = !state.muted; setMuted(state.muted); return; }
  if (state.screen !== 'battle' || state.phase !== 'player' || state.busy) return;
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (k === 'd' && event.shiftKey === false && state.cursor.x === undefined) return;
  if (moves[k] && k !== 'd') {
    event.preventDefault();
    state.cursor = {
      x: Math.max(0, Math.min(10, state.cursor.x + moves[k][0])),
      y: Math.max(0, Math.min(7, state.cursor.y + moves[k][1])),
    };
    state.hoverTile = state.cursor;
    const occupant = unitAt(state.units, state.cursor.x, state.cursor.y);
    if (occupant && state.selected && occupant.side === 'enemy') updateForecast(occupant);
    else { state.forecastTarget = null; state.forecast = null; }
    if (occupant) state.focusUnit = occupant;
  } else if (k === 'd') {
    // D is both "move right" (WASD) and danger toggle: danger wins, arrows move.
    state.dangerOn = !state.dangerOn;
  } else if (k === 'enter' || k === ' ') {
    event.preventDefault();
    clickTile(state.cursor);
  } else if (k === 'tab') {
    event.preventDefault();
    const ready = state.units.filter((u) => u.alive && u.side === 'player' && !u.acted);
    if (ready.length) {
      const idx = ready.indexOf(state.selected);
      const next = ready[(idx + 1) % ready.length];
      selectUnit(next);
      state.cursor = { x: next.x, y: next.y };
    }
  } else if (k === 'escape') {
    if (state.helpOn) state.helpOn = false;
    else if (state.mode === 'moved') undoMove();
    else clearSelection();
  } else if (k === 'u') undoMove();
  else if (k === 'e') handleButton('endTurn');
});

// ---------- deterministic screenshot scenes (?shot=1..4) ----------

function place(unit, x, y, hp) {
  unit.x = x; unit.y = y;
  if (hp !== undefined) unit.hp = hp;
}

function shotScene(n) {
  if (n === 4) {
    state.cleared = new Set([0, 1]);
    state.mapIndex = 2;
    state.squadLevel = 3;
    state.squad = makeSquad(3);
    state.justCleared = true;
    setupBattle(2);
    state.squad = makeSquad(3);
    state.screen = 'campaign';
    return;
  }
  if (n === 1) {
    setupBattle(0);
    state.screen = 'battle';
    state.turn = 3;
    const [bram, sella, tovin, ilya, miren] = state.squad;
    place(bram, 5, 3, 21); place(sella, 6, 5, 18); place(tovin, 6, 2, 20);
    place(ilya, 3, 5, 15); place(miren, 3, 4, 20);
    const foes = state.units.filter((u) => u.side === 'enemy');
    place(foes[0], 7, 3, 14); place(foes[1], 8, 5, 23); place(foes[2], 8, 1, 9);
    place(foes[3], 9, 2, 12); place(foes[4], 8, 6, 23); place(foes[5], 9, 6, 16);
    sella.acted = true;
    state.log = [
      'Sella charges the husk for 11 — the long ride pays off.',
      'Bram holds the bridge so the squad can cross.',
      'Objective: rout the ashborn. 6 remain.',
    ];
    selectUnit(tovin);
    updateForecast(foes[2]);
    state.cursor = { x: 8, y: 1 };
    state.hoverTile = state.cursor;
    return;
  }
  if (n === 2) {
    state.squadLevel = 2;
    setupBattle(1);
    state.screen = 'battle';
    state.turn = 4;
    state.phase = 'enemy';
    state.dangerOn = true;
    const [bram, sella, tovin, ilya, miren] = state.squad;
    place(bram, 5, 4, 17); place(sella, 4, 4, 22); place(tovin, 7, 5, 20);
    place(ilya, 7, 6, 19); place(miren, 3, 6, 20);
    for (const u of state.squad) u.acted = true;
    const foes = state.units.filter((u) => u.side === 'enemy');
    place(foes[4], 5, 3, 13); // skitter closing down the causeway
    state.animPos.set(foes[4].id, [5, 3.45]);
    state.danger = dangerZone(state.map, state.units);
    state.focusUnit = foes[5];
    state.log = [
      'Bram holds the bridge — the only dry road north.',
      'The hexer marks Miren. Keep the mendicant covered!',
      'Danger zone on: red tiles are where ashborn can strike.',
    ];
    addFloater(bram, '-7', '#ff8a7a', 28);
    state.floaters[0].t = 0.35;
    showBanner('ENEMY PHASE', 'The ashborn hunt — watch who they choose', true);
    state.banner.t = 0.55;
    return;
  }
  if (n === 3) {
    state.squadLevel = 3;
    setupBattle(2);
    state.screen = 'battle';
    state.turn = 6;
    const [bram, sella, tovin, ilya, miren] = state.squad;
    place(bram, 4, 3, 19); place(sella, 6, 4, 21); place(tovin, 3, 5, 17);
    place(ilya, 5, 3, 14); place(miren, 3, 4, 18);
    const foes = state.units.filter((u) => u.side === 'enemy');
    place(foes[1], 4, 2, 12); place(foes[2], 6, 2, 20); place(foes[5], 3, 3, 8);
    place(foes[6], 7, 3, 16); place(foes[7], 5, 2, 6);
    bram.acted = true; sella.acted = true;
    state.log = [
      'Ilya\'s ember crits the spitter — splash scorches both brutes!',
      'Vexal watches from the throne. Magic ignores his armour.',
      'Objective: defeat the Ashlord.',
    ];
    selectUnit(ilya);
    updateForecast(foes[7]);
    addFloater(foes[7], 'CRIT -18', '#ffd166', 32);
    addFloater(foes[1], '-3 splash', '#ff9e4a', 22);
    addFloater(foes[2], '-3 splash', '#ff9e4a', 22);
    state.floaters.forEach((f, i) => { f.t = [0.5, 0.08, 0.08][i]; });
    burst(foes[7], '#ff9e4a', 22);
    state.particles.forEach((p) => { p.t = 0.18; });
    state.cursor = { x: 5, y: 2 };
    state.hoverTile = state.cursor;
  }
}

// ---------- main loop ----------

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
  canvas.style.left = `${Math.floor((window.innerWidth - VIEW_W * scale) / 2)}px`;
  canvas.style.top = `${Math.floor((window.innerHeight - VIEW_H * scale) / 2)}px`;
  canvas.style.position = 'fixed';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

setupBattle(0);
const shotParam = new URLSearchParams(window.location.search).get('shot');
if (shotParam) shotScene(Number(shotParam));

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  if (state.banner) state.banner.t += dt;
  for (const f of state.floaters) f.t += dt;
  state.floaters = state.floaters.filter((f) => f.t < f.life);
  for (const p of state.particles) {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
  }
  state.particles = state.particles.filter((p) => p.t < p.life);
  for (const u of state.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 2.4);
  state.shake = Math.max(0, state.shake - dt * 22);

  state.buttons = [];
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawSky(ctx, state.time);
  drawBoard(ctx, state);
  drawOverlays(ctx, state);
  drawUnits(ctx, state);
  drawFloaters(ctx, state);
  ctx.restore();

  if (state.screen === 'title') {
    drawTitle(ctx, state);
  } else if (state.screen === 'campaign') {
    drawCampaign(ctx, state);
  } else {
    drawTopBar(ctx, state);
    drawSidePanel(ctx, state);
    drawBottomBar(ctx, state);
    drawBanner(ctx, state);
    drawEndOverlay(ctx, state);
  }
  drawHelp(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
