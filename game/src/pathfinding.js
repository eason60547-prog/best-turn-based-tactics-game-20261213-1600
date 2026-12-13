// pathfinding.js — movement ranges and routes over terrain costs.
//
// Dijkstra from a unit's tile: forest and crags cost 2, skywater is a wall,
// allies can be passed through but not stopped on, enemies block outright.

import { COLS, ROWS, inside, terrainAt } from './board.js';

export function key(x, y) {
  return x + ',' + y;
}

export function unitAt(units, x, y) {
  return units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

// Every tile the unit can stop on this turn, with the cheapest cost to reach
// it and the parent tile, so a route can be replayed for the move animation.
export function reachableTiles(map, units, unit) {
  const cost = new Map([[key(unit.x, unit.y), 0]]);
  const parent = new Map();
  const queue = [[0, unit.x, unit.y]];
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0]);
    const [c, x, y] = queue.shift();
    if (c > (cost.get(key(x, y)) ?? Infinity)) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inside(nx, ny)) continue;
      const step = terrainAt(map, nx, ny).cost;
      if (!Number.isFinite(step)) continue;
      const blocker = unitAt(units, nx, ny);
      if (blocker && blocker.side !== unit.side) continue;
      const nc = c + step;
      if (nc > unit.mov) continue;
      if (nc < (cost.get(key(nx, ny)) ?? Infinity)) {
        cost.set(key(nx, ny), nc);
        parent.set(key(nx, ny), [x, y]);
        queue.push([nc, nx, ny]);
      }
    }
  }
  // Tiles occupied by anyone (including allies) are pass-through only.
  const stops = new Map();
  for (const [k, c] of cost) {
    const [x, y] = k.split(',').map(Number);
    const occupant = unitAt(units, x, y);
    if (!occupant || occupant === unit) stops.set(k, c);
  }
  return { stops, parent, cost };
}

export function routeTo(reach, unit, tx, ty) {
  const path = [[tx, ty]];
  let cur = [tx, ty];
  while (!(cur[0] === unit.x && cur[1] === unit.y)) {
    cur = reach.parent.get(key(cur[0], cur[1]));
    if (!cur) return [[unit.x, unit.y]];
    path.unshift(cur);
  }
  return path;
}

// Tiles a unit could strike from where it stands (weapon range ring).
export function strikeTiles(unit, maxR = unit.maxR) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
      if (d >= unit.minR && d <= maxR) tiles.push([x, y]);
    }
  }
  return tiles;
}

// The full danger zone: every tile any living enemy could hit next phase,
// counting its movement. This is the overlay that keeps plans honest.
export function dangerZone(map, units) {
  const danger = new Set();
  for (const enemy of units) {
    if (!enemy.alive || enemy.side !== 'enemy') continue;
    const reach = reachableTiles(map, units, enemy);
    for (const k of reach.stops.keys()) {
      const [x, y] = k.split(',').map(Number);
      const maxR = enemy.maxR + (terrainAt(map, x, y).name === 'High crag' && enemy.classId === 'spitter' ? 0 : 0);
      for (let ty = 0; ty < ROWS; ty++) {
        for (let tx = 0; tx < COLS; tx++) {
          const d = Math.abs(tx - x) + Math.abs(ty - y);
          if (d >= enemy.minR && d <= maxR) danger.add(key(tx, ty));
        }
      }
    }
  }
  return danger;
}

// Can `unit`, standing on (x, y), strike `target`? Archers on a crag reach 4.
export function canStrikeFrom(map, unit, x, y, target) {
  const d = Math.abs(target.x - x) + Math.abs(target.y - y);
  let maxR = unit.maxR;
  if (unit.classId === 'archer' && terrainAt(map, x, y).name === 'High crag') maxR += 1;
  return d >= unit.minR && d <= maxR;
}

export function inWeaponRange(map, unit, target) {
  return canStrikeFrom(map, unit, unit.x, unit.y, target);
}
