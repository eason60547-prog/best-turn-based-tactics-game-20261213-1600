// enemy-ai.js — how the ashborn choose: every reachable tile and every
// warden in reach is scored, and the best-scoring plan wins.
//
// The score rewards expected damage and kills, punishes standing somewhere
// the whole squad can answer, and prefers cover. With nobody in reach, an
// ashborn advances toward the nearest warden but still ends in cover if it can.

import { terrainAt, manhattan } from './board.js';
import { reachableTiles, canStrikeFrom, routeTo } from './pathfinding.js';
import { strikeForecast } from './combat.js';

function coverValue(map, x, y) {
  const t = terrainAt(map, x, y);
  return t.avoid * 0.06 + t.def * 1.2 - (t.name === 'Ember vent' ? 3 : 0);
}

// How much return fire a tile invites from wardens who can reach it.
function exposure(map, units, enemy, x, y) {
  let risk = 0;
  for (const w of units) {
    if (!w.alive || w.side !== 'player') continue;
    const reach = w.mov + w.maxR;
    if (manhattan(w.x, w.y, x, y) <= reach) risk += Math.max(0, w.atk - enemy.def) * 0.35;
  }
  return risk;
}

export function planEnemyTurn(map, units, enemy) {
  const reach = reachableTiles(map, units, enemy);
  const wardens = units.filter((u) => u.alive && u.side === 'player');
  let best = null;

  for (const k of reach.stops.keys()) {
    const [x, y] = k.split(',').map(Number);
    const moved = reach.cost.get(k) ?? 0;
    for (const target of wardens) {
      if (!canStrikeFrom(map, enemy, x, y, target)) continue;
      // Score the swing as if already standing there.
      const ghost = { ...enemy, x, y, movedTiles: moved };
      const f = strikeForecast(map, ghost, target);
      const expected = (f.damage * f.strikes * f.hit) / 100;
      const killBonus = f.damage * f.strikes >= target.hp ? 14 : 0;
      const frailBonus = (1 - target.hp / target.maxHp) * 5;
      const healerBonus = target.classId === 'mendicant' ? 4 : 0;
      const score = expected * 2 + killBonus + frailBonus + healerBonus
        + coverValue(map, x, y) - exposure(map, units, enemy, x, y) * 0.5;
      if (!best || score > best.score) {
        best = { score, destX: x, destY: y, target, path: routeTo(reach, enemy, x, y) };
      }
    }
  }
  if (best) return best;

  // Nobody in reach: close the distance, preferring a covered tile, and
  // don't walk into the whole squad's range for nothing.
  let bestAdvance = null;
  for (const k of reach.stops.keys()) {
    const [x, y] = k.split(',').map(Number);
    const nearest = Math.min(...wardens.map((w) => manhattan(w.x, w.y, x, y)));
    const score = -nearest * 2 + coverValue(map, x, y) - exposure(map, units, enemy, x, y) * 0.25;
    if (!bestAdvance || score > bestAdvance.score) {
      bestAdvance = { score, destX: x, destY: y, target: null, path: routeTo(reach, enemy, x, y) };
    }
  }
  return bestAdvance;
}
