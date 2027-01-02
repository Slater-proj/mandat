/**
 * The year and the day as one sees them, without a step anywhere: how far a season has turned into the next one, when each
 * tree changes its leaves, and how many windows are lit. Pure functions, tested in almanac.test.ts.
 */
import { along, lean, next, soft } from '@mandat/shared';

export { along, lean, next };
/** What a plant looks like, `own` being its character (0 early, 1 late): from one season to another, and how far. */
export function turning(turn: number, own: number) {
  const season = Math.floor(turn) % 4,
    from = 0.45 + own * 0.42;
  return { season, next: next(season), k: soft(from, from + 0.13, turn - Math.floor(turn)) };
}
/** The season most plants have reached. */
export const mostly = (turn: number) => Math.floor(turn + 0.3) % 4;
/** Steps of the year at which the plants are drawn again: often while they change, never in between. */
export const phase = (turn: number) =>
  Math.floor(turn) * 100 + Math.max(0, Math.floor((turn - Math.floor(turn) - 0.45) * 36));
/**
 * Share of the windows lit at an hour, for facades too far away to tell one from another. Near by, each window has its own
 * hours: see `litAt` in facade.ts, of which this is the average.
 */
export function awake(h: number) {
  const t = h < 4.5 ? h + 24 : h,
    evening = soft(16.6, 20.6, t) * (1 - soft(21.2, 24.6, t)),
    morning = soft(5.2, 7.4, t) * (1 - soft(6.6, 9.6, t));
  // Even at the height of the evening, one room in two is dark.
  return 0.012 + 0.5 * Math.max(evening, morning * 0.7);
}
