/** Weather: drawn by season, it drives heating, traffic, fires and floods. */
import { TICKS_PER_HOUR, type Weather } from '@mandat/shared';
import { hazardsHourly, storm } from './hazards.ts';
import type { World } from './world.ts';

const BY_SEASON: [Weather, number][][] = [
  [
    ['clear', 3],
    ['cloudy', 4],
    ['snow', 3],
    ['fog', 2],
    ['rain', 2],
  ],
  [
    ['clear', 5],
    ['cloudy', 3],
    ['rain', 3],
    ['storm', 1],
  ],
  [
    ['clear', 7],
    ['cloudy', 2],
    ['storm', 1.4],
    ['heatwave', 1.6],
    ['rain', 1],
  ],
  [
    ['cloudy', 4],
    ['rain', 4],
    ['fog', 2],
    ['clear', 3],
    ['storm', 1],
  ],
];
export function weatherHourly(w: World) {
  const W = w.weather,
    cal = w.cal,
    r = w.rng;
  if (w.tick >= W.until) {
    const l = BY_SEASON[cal.season];
    let t = r.next() * l.reduce((s, x) => s + x[1], 0),
      k: Weather = 'clear';
    for (const [n, p] of l)
      if ((t -= p) <= 0) {
        k = n;
        break;
      }
    W.kind = k;
    W.until = w.tick + r.int(8, 40) * TICKS_PER_HOUR;
    W.wind = k === 'storm' ? r.range(0.8, 1) : r.range(0.1, 0.8);
    if (k === 'storm' && r.chance(0.3 * Math.min(2, w.opts.quakes))) storm(w);
  }
  const base =
    [4, 14, 25, 13][cal.season] + (W.kind === 'heatwave' ? 12 : W.kind === 'snow' ? -7 : W.kind === 'rain' ? -3 : 0);
  W.temp = Math.round(base + Math.sin(((cal.hour - 9) / 24) * Math.PI * 2) * 5);
  hazardsHourly(w);
}
