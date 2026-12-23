/** World dimensions and time. 1 tick = 10 game minutes. */
export const MAP = 160;
export const CELLS = MAP * MAP;
export const WATER = 3; // altitude < WATER = water
/** Highest natural summit, and highest mountain a player may raise. */
export const SUMMIT = 33;
export const MAX_H = 36;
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
