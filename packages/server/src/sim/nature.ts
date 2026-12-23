/**
 * Weather. The sky evolves like a real one: clouds gather before rain, storms end heat, fog lifts in the morning.
 * A short forecast is drawn in advance, so that citizens, mayors and players can all prepare.
 */
import { calendar, TICKS_PER_HOUR, type Weather, type WrathId } from '@mandat/shared';
import { hazardsHourly, storm } from './hazards.ts';
import type { World } from './world.ts';
import { wrathHourly } from './wrath.ts';

/** Relative frequency of each sky, by season: winter, spring, summer, autumn. */
const CLIMATE: Record<Weather, [number, number, number, number]> = {
  clear: [3, 5, 8, 3],
  cloudy: [4, 4, 2.5, 5],
  drizzle: [1, 1.5, 0.4, 2],
  rain: [1.5, 3, 1.4, 4],
  storm: [0.2, 1, 2, 1],
  hail: [0.2, 0.5, 0.35, 0.2],
  wind: [1, 1.2, 0.6, 1.6],
  fog: [1.5, 0.6, 0.1, 2],
  snow: [3.6, 0.15, 0, 0.1],
  coldsnap: [1.6, 0, 0, 0],
  heatwave: [0, 0, 1.9, 0],
};
/** What tends to follow what: multiplies the climate. Anything not listed counts for 1. */
const NEXT: Partial<Record<Weather, Partial<Record<Weather, number>>>> = {
  clear: { rain: 0.15, storm: 0.1, hail: 0, drizzle: 0.2, cloudy: 2.2, snow: 0.3, heatwave: 1.6, coldsnap: 1.5 },
  cloudy: { rain: 2.2, drizzle: 2, storm: 1.5, snow: 2.4, clear: 1.2, heatwave: 0.2, cloudy: 0.1 },
  drizzle: { rain: 2, cloudy: 1.5, clear: 0.6, heatwave: 0, drizzle: 0 },
  rain: { cloudy: 1.6, clear: 1, storm: 1.4, fog: 2, heatwave: 0, rain: 0.2 },
  storm: { clear: 2, rain: 2, cloudy: 1.4, heatwave: 0, storm: 0, hail: 0 },
  hail: { rain: 2, clear: 1.5, heatwave: 0, hail: 0 },
  wind: { clear: 1.6, rain: 1.6, storm: 1.4, fog: 0, wind: 0.1 },
  fog: { clear: 2.2, cloudy: 1.4, storm: 0, wind: 0.4, fog: 0 },
  snow: { coldsnap: 2.2, clear: 1.4, cloudy: 1.2, snow: 0.3, rain: 0.4 },
  coldsnap: { clear: 2, snow: 1.6, rain: 0.1, fog: 1.4, coldsnap: 0.1 },
  heatwave: { storm: 5, hail: 3, clear: 1.6, rain: 0.8, heatwave: 0.1, fog: 0 },
};
/** Shortest and longest spell, in hours. */
const SPELL: Record<Weather, [number, number]> = {
  clear: [16, 60],
  cloudy: [8, 26],
  drizzle: [4, 14],
  rain: [7, 30],
  storm: [4, 11],
  hail: [1, 3],
  wind: [8, 26],
  fog: [5, 13],
  snow: [10, 36],
  coldsnap: [24, 72],
  heatwave: [36, 96],
};
const HEAT: Partial<Record<Weather, number>> = {
  heatwave: 12,
  clear: 2,
  coldsnap: -11,
  snow: -7,
  rain: -3,
  drizzle: -2,
  storm: -4,
  hail: -5,
  wind: -2,
  fog: -2,
};
/** Degrees added by a great disaster. */
const GRIP: Partial<Record<WrathId, number>> = { freeze: -8, scorch: 5 };
/** Three spells ahead: enough for a forecast, short enough to stay uncertain beyond. */
const AHEAD = 3;

/** Draws the sky that follows `after`, for the season it will really happen in. */
function draw(w: World, after: Weather, tick: number): Weather {
  const s = calendar(tick).season,
    l = (Object.keys(CLIMATE) as Weather[]).map((k) => [k, CLIMATE[k][s] * (NEXT[after]?.[k] ?? 1)] as const);
  let t = w.rng.next() * l.reduce((n, x) => n + x[1], 0);
  for (const [k, p] of l) if ((t -= p) <= 0 && p) return k;
  return 'clear';
}
/** Tops up the forecast after the current spell. */
export function foresee(w: World) {
  const W = w.weather;
  while (W.next.length < AHEAD) {
    const last = W.next.at(-1),
      kind = last?.[0] ?? W.kind,
      from = last ? last[1] + w.rng.int(...SPELL[kind]) * TICKS_PER_HOUR : Math.max(W.until, w.tick);
    W.next.push([draw(w, kind, from), from]);
  }
}
/** Imposes a sky (administration, god mode): the forecast starts again from there. */
export function impose(w: World, kind: Weather, ticks: number) {
  Object.assign(w.weather, { kind, until: w.tick + ticks, next: [], wind: windOf(w, kind) });
  foresee(w);
  thermometer(w);
}
/** Season, hour and sky. A sky ordered out of season brings its own air: no snow at twenty degrees. */
function thermometer(w: World) {
  const W = w.weather,
    { season, hour } = w.cal,
    temp = [4, 14, 25, 13][season] + (HEAT[W.kind] ?? 0) + Math.sin(((hour - 9) / 24) * Math.PI * 2) * 5,
    low = W.kind === 'heatwave' ? 29 : -40,
    high = W.kind === 'snow' ? 1 : W.kind === 'coldsnap' ? -4 : 50;
  // Dust in the high atmosphere: the nuclear winter comes on top of any sky.
  W.temp = Math.round(
    Math.max(low, Math.min(high, temp)) -
      w.dim * 0.14 +
      (w.wrath && w.tick >= w.wrath.from ? (GRIP[w.wrath.k] ?? 0) : 0),
  );
}
const windOf = (w: World, k: Weather) =>
  k === 'storm' || k === 'wind' || k === 'hail'
    ? w.rng.range(0.8, 1)
    : k === 'fog' || k === 'coldsnap' || k === 'heatwave'
      ? w.rng.range(0.05, 0.3)
      : w.rng.range(0.1, 0.7);

export function weatherHourly(w: World) {
  const W = w.weather,
    r = w.rng;
  foresee(w);
  if (w.tick >= W.until) {
    const [k] = W.next.shift()!;
    W.kind = k;
    foresee(w);
    W.until = W.next[0][1];
    W.wind = windOf(w, k);
    if (k === 'storm' && r.chance(0.3 * Math.min(2, w.opts.quakes))) storm(w);
  }
  // The wind veers slowly: smoke and fires follow a direction, not a coin toss.
  W.dir = (W.dir + r.range(-0.09, 0.09) + Math.PI * 2) % (Math.PI * 2);
  thermometer(w);
  hazardsHourly(w);
  wrathHourly(w);
}
