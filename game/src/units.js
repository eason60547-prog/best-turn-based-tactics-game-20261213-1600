// units.js — who fights: the five wardens, the ashborn kinds, and the
// weapon wheel that makes match-ups worth reading before you commit.
//
// Blade beats axe, axe beats lance, lance beats blade. Bows and ember magic
// stand outside the wheel: they win by range and splash, and lose up close.

export const CLASSES = {
  warden:     { label: 'Warden',     weapon: 'blade', hp: 27, atk: 9,  def: 4, spd: 7,  mov: 5, minR: 1, maxR: 1, color: '#ffd166', blurb: 'Sword and shield. Holds a line, shrugs off axes.' },
  lancer:     { label: 'Lancer',     weapon: 'lance', hp: 24, atk: 8,  def: 3, spd: 9,  mov: 7, minR: 1, maxR: 1, color: '#7bd3f7', blurb: 'Sky-steed cavalry. +3 damage after riding 4+ tiles.' },
  archer:     { label: 'Archer',     weapon: 'bow',   hp: 20, atk: 8,  def: 2, spd: 8,  mov: 5, minR: 2, maxR: 3, color: '#a7e08b', blurb: 'Range 2-3, +1 range on a crag. Helpless up close.' },
  pyromancer: { label: 'Pyromancer', weapon: 'ember', hp: 19, atk: 10, def: 1, spd: 6,  mov: 5, minR: 1, maxR: 2, color: '#ff9e6d', blurb: 'Ember magic splashes 3 damage onto neighbours.' },
  mendicant:  { label: 'Mendicant',  weapon: 'staff', hp: 20, atk: 4,  def: 2, spd: 7,  mov: 5, minR: 1, maxR: 2, heal: 11, color: '#f7c8e0', blurb: 'Mends 11 HP at range 1-2. Keep her behind the line.' },
  husk:       { label: 'Ash husk',   weapon: 'axe',   hp: 23, atk: 8,  def: 2, spd: 5,  mov: 4, minR: 1, maxR: 1, color: '#c96f5a', blurb: 'Slow ashborn with a rusted axe.' },
  skitter:    { label: 'Skitter',    weapon: 'blade', hp: 16, atk: 7,  def: 1, spd: 10, mov: 6, minR: 1, maxR: 1, color: '#d98cb3', blurb: 'Fast and fragile. Doubles slow wardens.' },
  spitter:    { label: 'Spitter',    weapon: 'bow',   hp: 17, atk: 7,  def: 1, spd: 6,  mov: 4, minR: 2, maxR: 2, color: '#9db380', blurb: 'Lobs cinders from range 2.' },
  hexer:      { label: 'Hexer',      weapon: 'ember', hp: 18, atk: 9,  def: 1, spd: 6,  mov: 4, minR: 1, maxR: 2, color: '#b39ddb', blurb: 'Ash magic, splash and all.' },
  brute:      { label: 'Cinder brute', weapon: 'axe', hp: 34, atk: 11, def: 5, spd: 3,  mov: 4, minR: 1, maxR: 1, color: '#a85751', blurb: 'A walking kiln. Soften it with magic first.' },
  ashlord:    { label: 'Vexal, Ashlord', weapon: 'ember', hp: 38, atk: 11, def: 4, spd: 7, mov: 5, minR: 1, maxR: 2, color: '#ff5d5d', boss: true, blurb: 'The source of the emberfall.' },
};

export const WARDEN_NAMES = ['Bram', 'Sella', 'Tovin', 'Ilya', 'Miren'];
export const WARDEN_ORDER = ['warden', 'lancer', 'archer', 'pyromancer', 'mendicant'];

const BEATS = { blade: 'axe', axe: 'lance', lance: 'blade' };

// +1 when the attacker's weapon beats the defender's, -1 when it loses, else 0.
export function weaponEdge(attackerClass, defenderClass) {
  const a = CLASSES[attackerClass].weapon;
  const d = CLASSES[defenderClass].weapon;
  if (BEATS[a] === d) return 1;
  if (BEATS[d] === a) return -1;
  return 0;
}

let nextId = 1;

export function makeUnit(classId, side, x, y, name, level = 1) {
  const c = CLASSES[classId];
  const growth = level - 1;
  const maxHp = c.hp + growth * 3;
  return {
    id: nextId++,
    classId, side, x, y,
    name: name || c.label,
    level,
    maxHp, hp: maxHp,
    atk: c.atk + growth, def: c.def + Math.floor(growth / 2),
    spd: c.spd + (growth > 1 ? 1 : 0), mov: c.mov,
    minR: c.minR, maxR: c.maxR, heal: c.heal || 0,
    acted: false, alive: true, movedTiles: 0,
    flash: 0, bobSeed: Math.random() * Math.PI * 2,
  };
}

// The campaign squad: five named wardens who level up between isles.
export function makeSquad(level = 1) {
  return WARDEN_ORDER.map((classId, i) =>
    makeUnit(classId, 'player', 0, 0, WARDEN_NAMES[i], level));
}

export function classOf(unit) {
  return CLASSES[unit.classId];
}
