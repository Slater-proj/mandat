/** World dimensions and time. 1 tick = 10 game minutes. */
/**
 * `surf` layer, state of the streets: wear from 0 (new) to 100 (broken up), plus `TRACK` for a dirt track. A track has the
 * traffic rules of a street, but it is narrow, slow and never wears out.
 */
export const TRACK = 128;
/** Farthest a track goes into a zone, in cells. */
export const TRACK_REACH = 9;
export const isTrack = (v: number) => v >= TRACK;
/** From here on a street is broken up: see the last stage. */
export const STREET_BROKEN = 80;
export const wornOf = (v: number) => v % TRACK;
/** What the eye sees of the wear: 0 sound, 1 dull, 2 cracked, 3 potholes. */
export const stageOf = (v: number) => (isTrack(v) ? 0 : v < 30 ? 0 : v < 55 ? 1 : v < 80 ? 2 : 3);
/** Side of a cell on the ground, in metres. */
export const CELL_M = 14;
/** Side of the map in cells. A world keeps the size it was born with; one process holds one world at a time. */
export let MAP = 160;
export let CELLS = MAP * MAP;
/** Sizes offered for a new world: side, name, number of towns. */
export const SIZES = [
  { side: 120, name: 'Petite', towns: 2, desc: 'Votre ville et une voisine. Rapide, même sur téléphone.' },
  { side: 160, name: 'Moyenne', towns: 4, desc: 'Trois voisines, la taille habituelle.' },
  { side: 208, name: 'Grande', towns: 6, desc: 'Cinq voisines et de longues lignes de train.' },
  { side: 256, name: 'Immense', towns: 9, desc: 'Huit voisines. Pour un bon ordinateur et un bon serveur.' },
  {
    side: 384,
    name: 'Continent',
    towns: 12,
    desc: 'Onze voisines sur 29 km², de vraies campagnes entre elles. Pour une bonne carte graphique et un serveur puissant.',
  },
] as const;
const sized: (() => void)[] = [];
/** Runs now and each time a world of another size is opened: for tables computed from the side of the map. */
export function onResize(f: () => void) {
  sized.push(f);
  f();
}
export function resize(side: number) {
  if (side === MAP) return;
  if (!SIZES.some((s) => s.side === side)) throw new Error('Taille de carte inconnue');
  MAP = side;
  CELLS = side * side;
  for (const f of sized) f();
}
export const WATER = 3; // altitude < WATER = water
/** Highest natural summit, and highest mountain a player may raise. */
export const SUMMIT = 45;
export const MAX_H = 50;
export const TICKS_PER_HOUR = 6;
export const TICKS_PER_DAY = 144;
export const DAYS_PER_MONTH = 2;
export const DAYS_PER_YEAR = 24;
export const MANDATE_YEARS = 4;
export const MANDATE_DAYS = MANDATE_YEARS * DAYS_PER_YEAR;
export const CAMPAIGN_DAYS = 10;
export const ADULT = 18;
/** Below this age, people play. */
export const CHILD = 13;
/** Added to the activity of a child in the list of people outdoors. */
export const YOUNG = 32;
export const RETIRE = 64;

export const MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];
export const START_YEAR = 2026;

export function calendar(tick: number) {
  const day = Math.floor(tick / TICKS_PER_DAY);
  const yday = day % DAYS_PER_YEAR;
  const month = Math.floor(yday / DAYS_PER_MONTH);
  return {
    day,
    year: START_YEAR + Math.floor(day / DAYS_PER_YEAR),
    month,
    monthName: MONTHS[month],
    hour: (tick % TICKS_PER_DAY) / TICKS_PER_HOUR,
    season: Math.floor(((month + 1) % 12) / 3), // 0 winter, 1 spring, 2 summer, 3 autumn
    weekend: day % 7 >= 5,
  };
}
export const cx = (i: number) => i % MAP;
export const cy = (i: number) => (i / MAP) | 0;
export const idx = (x: number, y: number) => y * MAP + x;
export const inMap = (x: number, y: number) => x >= 0 && y >= 0 && x < MAP && y < MAP;
export const clampTo = (v: number, lo: number, hi: number) => (v < lo ? lo : Math.min(v, hi));

/**
 * What people can be seen doing, by rank: the crowd travels as numbers. One list for both sides, so that they never drift
 * apart. 'queue' is no activity of its own: somebody at leisure who still waits outside for the film.
 */
export const SIGHTS = [
  'leisure',
  'protest',
  'social',
  'shop',
  'worship',
  'campaign',
  'crime',
  'brawl',
  'study',
  'shelter',
  'work',
  'deal',
  'hunt',
  'forage',
  'wander',
  'beach',
  'clinic',
  'fish',
  'watch',
  'listen',
  'queue',
] as const;
export type Sight = (typeof SIGHTS)[number];
export const sight = (k: Sight) => SIGHTS.indexOf(k);
