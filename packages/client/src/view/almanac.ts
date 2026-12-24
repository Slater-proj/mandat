/**
 * The year and the day as one sees them, without a step anywhere: how far a season has turned into the next one, when each
 * tree changes its leaves, when the sun rises, and how many windows are lit. Pure functions, tested in almanac.test.ts.
 */
const soft = (a: number, b: number, v: number) => {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
/** `turn`: season and how much of it has gone, 0 to 4. A season is itself for its first half, then leans to the next. */
export const lean = (turn: number) => soft(0.45, 1, turn - Math.floor(turn));
export const next = (season: number) => (season + 1) % 4;
/** What a plant looks like, `own` being its character (0 early, 1 late): from one season to another, and how far. */
export function turning(turn: number, own: number) {
  const season = Math.floor(turn) % 4,
    from = 0.45 + own * 0.42;
  return { season, next: next(season), k: soft(from, from + 0.13, turn - Math.floor(turn)) };
}
/** The season most plants have reached. */
export const mostly = (turn: number) => Math.floor(turn + 0.3) % 4;
/** A value given for each season, sliding from one to the next. */
export const along = (l: readonly number[], turn: number) => {
  const s = Math.floor(turn) % 4;
  return l[s] + (l[next(s)] - l[s]) * lean(turn);
};
/** Steps of the year at which the plants are drawn again: often while they change, never in between. */
export const phase = (turn: number) =>
  Math.floor(turn) * 100 + Math.max(0, Math.floor((turn - Math.floor(turn) - 0.45) * 36));
/** Sunrise and sunset: short days in the middle of winter, long ones in the middle of summer. */
export function sunHours(turn: number) {
  const cold = Math.cos(((turn - 0.5) / 4) * Math.PI * 2);
  return { rise: 6.4 + 1.7 * cold, set: 19.3 - 2.1 * cold };
}
/** Height of the sun, 1 at noon, below 0 at night. */
export function sunHeight(h: number, turn: number) {
  const { rise, set } = sunHours(turn);
  if (h >= rise && h <= set) return Math.sin(((h - rise) / (set - rise)) * Math.PI);
  const down = 24 - set + rise,
    since = h > set ? h - set : h + 24 - set;
  return -Math.sin((since / down) * Math.PI);
}
/**
 * Share of the windows lit at an hour, for facades too far away to tell one from another. Near by, each window has its own
 * hours: see `litAt` in facade.ts, of which this is the average.
 */
export function awake(h: number) {
  const t = h < 4.5 ? h + 24 : h,
    evening = soft(16.6, 20.6, t) * (1 - soft(21.2, 25.6, t)),
    morning = soft(5.2, 7.4, t) * (1 - soft(6.6, 9.6, t));
  return 0.07 + 0.8 * Math.max(evening, morning * 0.85);
}
