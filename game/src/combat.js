// combat.js — the forecast you read before committing, and the exchange
// itself: hit chance, damage, crits, doubling, counters and ember splash.
//
// The forecast is exact about everything except the dice, and when a shot
// misses the log says why (forest cover, the weapon wheel, raw speed).

import { terrainAt } from './board.js';
import { weaponEdge } from './units.js';
import { inWeaponRange } from './pathfinding.js';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// One direction of an exchange: attacker swinging at defender.
export function strikeForecast(map, attacker, defender) {
  const edge = weaponEdge(attacker.classId, defender.classId);
  const atkGround = terrainAt(map, attacker.x, attacker.y);
  const defGround = terrainAt(map, defender.x, defender.y);
  const charge = attacker.classId === 'lancer' && attacker.movedTiles >= 4 ? 3 : 0;
  const damage = Math.max(0, attacker.atk + edge * 2 + charge - defender.def - defGround.def);
  const hit = clamp(
    78 + (attacker.spd - defender.spd) * 4 + edge * 12 + atkGround.hit - defGround.avoid,
    5, 100,
  );
  const crit = clamp(4 + Math.max(0, attacker.spd - defender.spd) * 2, 0, 40);
  const strikes = attacker.spd - defender.spd >= 4 ? 2 : 1;
  return { damage, hit, crit, strikes, edge, charge, defGround: defGround.name };
}

// The whole forecast panel: your blow, their counter, who doubles.
export function forecast(map, attacker, defender) {
  const mine = strikeForecast(map, attacker, defender);
  const counter = inWeaponRange(map, defender, attacker)
    ? strikeForecast(map, defender, attacker)
    : null;
  return { mine, counter };
}

// Why a miss happened, in words the player can plan around next time.
export function missReason(map, attacker, defender, roll) {
  const defGround = terrainAt(map, defender.x, defender.y);
  if (defGround.avoid >= 20) return `${defender.name} slips behind the ${defGround.name.toLowerCase()} cover`;
  if (weaponEdge(attacker.classId, defender.classId) < 0) return 'the weapon wheel favours the defender';
  if (defender.spd - attacker.spd >= 3) return `${defender.name} is simply too quick`;
  return `the blow goes wide (rolled ${roll})`;
}

// Resolve one swing. Returns an event the renderer animates and logs.
export function resolveStrike(map, attacker, defender, rng = Math.random) {
  const f = strikeForecast(map, attacker, defender);
  const roll = Math.floor(rng() * 100);
  if (roll >= f.hit) {
    return { kind: 'miss', attacker, defender, roll, hit: f.hit, reason: missReason(map, attacker, defender, roll) };
  }
  const crit = rng() * 100 < f.crit;
  const damage = crit ? f.damage * 2 : f.damage;
  defender.hp = Math.max(0, defender.hp - damage);
  defender.flash = 1;
  if (defender.hp <= 0) defender.alive = false;
  return { kind: crit ? 'crit' : 'hit', attacker, defender, damage, roll, killed: !defender.alive };
}

// Ember magic splashes onto the target's neighbours (never the caster's side).
export function splashVictims(units, caster, target) {
  if (caster.classId !== 'pyromancer' && caster.classId !== 'hexer' && caster.classId !== 'ashlord') return [];
  return units.filter((u) =>
    u.alive && u !== target && u.side !== caster.side &&
    Math.abs(u.x - target.x) + Math.abs(u.y - target.y) === 1);
}

export function applySplash(units, caster, target, amount = 3) {
  const events = [];
  for (const victim of splashVictims(units, caster, target)) {
    victim.hp = Math.max(0, victim.hp - amount);
    victim.flash = 1;
    if (victim.hp <= 0) victim.alive = false;
    events.push({ kind: 'splash', attacker: caster, defender: victim, damage: amount, killed: !victim.alive });
  }
  return events;
}

export function healAmount(healer) {
  return healer.heal || 0;
}
