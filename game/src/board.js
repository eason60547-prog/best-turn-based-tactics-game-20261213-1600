// board.js — the sky-isle battlefields: terrain rules and the three maps.
//
// Every map is an 11x8 grid of one-letter terrain codes. Terrain is the
// tactics: forest hides you, high ground sharpens your aim, a fort mends
// whoever holds it, water stops everyone, and an ember vent burns the careless.

export const COLS = 11;
export const ROWS = 8;

export const TERRAIN = {
  '.': { name: 'Meadow',    cost: 1,        avoid: 0,  def: 0, hit: 0,  blurb: 'Open grass. No cover, no bonus.' },
  'F': { name: 'Pinewood',  cost: 2,        avoid: 20, def: 1, hit: 0,  blurb: 'Forest cover: +20 avoid, +1 defence. Slow to cross.' },
  'H': { name: 'High crag', cost: 2,        avoid: 10, def: 1, hit: 15, blurb: 'High ground: +15 hit, +10 avoid. Archers gain +1 range here.' },
  'T': { name: 'Old fort',  cost: 1,        avoid: 20, def: 2, hit: 0,  blurb: 'Fort walls: +20 avoid, +2 defence, heals 6 HP each turn.' },
  '~': { name: 'Skywater',  cost: Infinity, avoid: 0,  def: 0, hit: 0,  blurb: 'A lake in the sky. Nobody crosses.' },
  '=': { name: 'Bridge',    cost: 1,        avoid: 0,  def: 0, hit: 0,  blurb: 'A rope bridge over the skywater. A chokepoint.' },
  'S': { name: 'Sun shrine',cost: 1,        avoid: 10, def: 1, hit: 0,  blurb: 'The shrine. End a warden\'s turn here to seize it.' },
  'V': { name: 'Ember vent',cost: 1,        avoid: 0,  def: 0, hit: 10, blurb: 'Hot ash vents: +10 hit, but burns 4 HP at turn\'s end.' },
};

export const MAPS = [
  {
    id: 'landing',
    name: 'Isle 1 · Cinder Landing',
    objective: 'Rout the ashborn',
    objectiveKind: 'rout',
    intro: 'The ashborn have taken the landing meadow. Drive them off the isle.',
    rows: [
      '..F....F...',
      '.F..~~...H.',
      '....~~..F..',
      '.H..==...T.',
      '....~~..F..',
      '..F.~~.....',
      '.T..~~..H..',
      '....F....F.',
    ],
    player: [[0, 3], [0, 5], [1, 4], [0, 1], [1, 6]],
    enemy: [
      ['husk', 8, 3], ['husk', 9, 5], ['skitter', 7, 1],
      ['spitter', 10, 2], ['husk', 8, 6], ['skitter', 10, 6],
    ],
  },
  {
    id: 'shrine',
    name: 'Isle 2 · Shrine of the Low Sun',
    objective: 'Seize the sun shrine by turn 12',
    objectiveKind: 'seize',
    turnLimit: 12,
    intro: 'Hold the shrine before the sun sets. The bridge is the only dry road north.',
    rows: [
      'F...S....F.',
      '.F.T...T...',
      '..F.~=~.F..',
      'H...~=~...H',
      '....===....',
      '.F..~=~..F.',
      '..H.~=~.H..',
      'F....T....F',
    ],
    player: [[4, 7], [6, 7], [5, 6], [3, 7], [7, 7]],
    enemy: [
      ['husk', 4, 1], ['husk', 6, 1], ['spitter', 2, 0], ['spitter', 8, 0],
      ['skitter', 5, 3], ['hexer', 5, 1], ['husk', 5, 0],
    ],
  },
  {
    id: 'throne',
    name: 'Isle 3 · The Ashlord\'s Throne',
    objective: 'Defeat the Ashlord',
    objectiveKind: 'boss',
    intro: 'Vexal the Ashlord waits among the vents. End the emberfall at its source.',
    rows: [
      '.F..T.T..F.',
      '..V.....V..',
      '.H..F.F..H.',
      '....V.V....',
      '.F.......F.',
      '..H.~~~.H..',
      '.T..~~~..T.',
      '....F.F....',
    ],
    player: [[4, 7], [6, 7], [5, 6], [3, 6], [7, 6]],
    enemy: [
      ['ashlord', 5, 0], ['brute', 4, 1], ['brute', 6, 1], ['hexer', 3, 0],
      ['hexer', 7, 0], ['skitter', 2, 3], ['skitter', 8, 3], ['spitter', 5, 2],
    ],
  },
];

export function terrainAt(map, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return TERRAIN[map.rows[y][x]];
}

export function terrainCodeAt(map, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return map.rows[y][x];
}

export function inside(x, y) {
  return x >= 0 && y >= 0 && x < COLS && y < ROWS;
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}
