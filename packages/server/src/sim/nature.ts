/**
 * Weather. The sky evolves like a real one: clouds gather before rain, storms end heat, fog lifts in the morning.
 * A short forecast is drawn in advance, so that citizens, mayors and players can all prepare.
 */
import { calendar, TICKS_PER_DAY, TICKS_PER_HOUR, type Weather, type WrathId } from '@mandat/shared';
import { storm } from './hazards.ts';
import type { World } from './world.ts';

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
  clear: { rain: 0.1, storm: 0.05, hail: 0, drizzle: 0.2, cloudy: 2.2, snow: 0.3, heatwave: 1.6, coldsnap: 1.5 },
  cloudy: { rain: 2.2, drizzle: 2, storm: 1.5, snow: 2.4, clear: 1.2, heatwave: 0.2, cloudy: 0.1 },
  drizzle: { rain: 2, cloudy: 1.5, clear: 0.6, storm: 0.4, hail: 0, heatwave: 0, coldsnap: 0.3, drizzle: 0 },
  rain: { cloudy: 1.6, clear: 1, storm: 1.4, fog: 2, heatwave: 0, coldsnap: 0.3, rain: 0.2 },
  storm: { clear: 1.2, rain: 2, cloudy: 2, heatwave: 0, coldsnap: 0, fog: 0.5, storm: 0, hail: 0 },
  hail: { rain: 2, clear: 1.5, heatwave: 0, coldsnap: 0, fog: 0.2, hail: 0 },
  wind: { clear: 1.6, rain: 1.6, storm: 1.4, hail: 0.3, fog: 0, wind: 0.1 },
  fog: { clear: 2.2, cloudy: 1.4, storm: 0, hail: 0, wind: 0.4, fog: 0 },
  snow: { coldsnap: 2.2, clear: 1.4, cloudy: 1.2, snow: 0.3, rain: 0.4, storm: 0, hail: 0 },
  coldsnap: { clear: 2, snow: 1.6, rain: 0.1, drizzle: 0.2, storm: 0, hail: 0, fog: 1.4, coldsnap: 0.1 },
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
/** The same, when an hour is a true hour: a storm is over before the evening. */
const TRUE_SPELL: Record<Weather, [number, number]> = {
  clear: [8, 40],
  cloudy: [4, 18],
  drizzle: [1, 5],
  rain: [2, 9],
  storm: [1, 4],
  hail: [1, 1],
  wind: [4, 16],
  fog: [2, 7],
  snow: [3, 12],
  coldsnap: [24, 60],
  heatwave: [24, 72],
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
  const s = w.free ? Math.floor(w.turn + (tick - w.sun) / (TICKS_PER_DAY * w.opts.season)) % 4 : calendar(tick).season,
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
      from = last
        ? last[1] + w.rng.int(...(w.free ? TRUE_SPELL : SPELL)[kind]) * TICKS_PER_HOUR
        : Math.max(W.until, w.sun);
    W.next.push([draw(w, kind, from), from]);
  }
}
/** Imposes a sky (administration, god mode) for a time counted in ticks of the town: the forecast starts from there. */
export function impose(w: World, kind: Weather, ticks: number) {
  Object.assign(w.weather, { kind, until: w.sun + ticks * w.pace, next: [], wind: windOf(w, kind) });
  foresee(w);
  w.weather.temp = airOf(w, kind);
}
/** Usual temperature of each season, reached in its middle: the year warms and cools a little every day. */
const MILD = [4, 14, 25, 13];
export function warmth(turn: number) {
  const t = (turn + 3.5) % 4,
    a = Math.floor(t),
    u = t - a;
  return MILD[a] + (MILD[(a + 1) % 4] - MILD[a]) * u;
}
/** Drops fall from it, not flakes. */
const LIQUID = new Set<Weather>(['rain', 'drizzle', 'storm']);
/** Dust in the high atmosphere and great disasters: the nuclear winter comes on top of any sky. */
const burden = (w: World) => (w.wrath && w.tick >= w.wrath.from ? (GRIP[w.wrath.k] ?? 0) : 0) - w.dim * 0.14;
/** Season, hour and sky. A sky ordered out of season brings its own air: no snow at twenty degrees. */
function airOf(w: World, kind: Weather) {
  const { turn, hour } = w.sky,
    temp = warmth(turn) + (HEAT[kind] ?? 0) + Math.sin(((hour - 9) / 24) * Math.PI * 2) * 5,
    low = kind === 'heatwave' ? 29 : LIQUID.has(kind) ? 1 : -40,
    high = kind === 'snow' ? 1 : kind === 'coldsnap' ? -4 : 50;
  return Math.round(Math.max(low, Math.min(high, temp)) + burden(w));
}
/** Hours before a change of sky during which the new air already makes itself felt, and degrees gained or lost in one. */
const FRONT = 7,
  PACE = 3;
/** The air warms and cools step by step, and begins to do so before the sky turns: that is how one feels snow coming. */
function thermometer(w: World) {
  const W = w.weather,
    now = airOf(w, W.kind),
    left = (W.until - w.sun) / TICKS_PER_HOUR,
    then = left < FRONT && W.next.length ? airOf(w, W.next[0][0]) : now,
    goal = now + (then - now) * Math.max(0, 1 - left / FRONT);
  W.temp = Math.round(Math.max(W.temp - PACE, Math.min(W.temp + PACE, goal)));
  // As long as it snows, it is cold enough to snow.
  if (W.kind === 'snow') W.temp = Math.min(W.temp, 2);
}
const windOf = (w: World, k: Weather) =>
  k === 'storm' || k === 'wind' || k === 'hail'
    ? w.rng.range(0.8, 1)
    : k === 'fog' || k === 'coldsnap' || k === 'heatwave'
      ? w.rng.range(0.05, 0.3)
      : w.rng.range(0.1, 0.7);

/** The sun moves on. Called at every tick of the town, does its work once an hour of the sky. */
export function skyTick(w: World) {
  const before = Math.floor(w.sun / TICKS_PER_HOUR);
  if (w.free) {
    w.sun += w.pace;
    w.turn = (w.turn + w.pace / (TICKS_PER_DAY * w.opts.season)) % 4;
  } else {
    w.pace = 1;
    w.sun = w.tick;
    w.turn = w.cal.season;
  }
  const hours = Math.min(48, Math.floor(w.sun / TICKS_PER_HOUR) - before);
  for (let i = 0; i < hours; i++) weatherHourly(w);
}
/**
 * Lets the sky run on its own, `pace` ticks for each tick of the town. `hour`: time on the clock of the host, for a sun
 * that rises when theirs does; the sky only ever moves forward to meet it.
 */
export function runSky(w: World, pace: number, hour = -1) {
  if (!w.free) {
    w.free = true;
    w.turn = w.cal.season + 0.1;
    // Spells were drawn for days that last a minute and a half.
    w.weather.until = Math.min(w.weather.until, w.sun + w.rng.int(1, 4) * TICKS_PER_HOUR);
    w.weather.next = [];
  }
  w.pace = pace;
  if (hour < 0) return;
  const late = (((hour * TICKS_PER_HOUR - w.sun) % TICKS_PER_DAY) + TICKS_PER_DAY) % TICKS_PER_DAY;
  // A few minutes ahead of the clock on the wall is no reason to skip a day.
  if (late > 1 && late < TICKS_PER_DAY - 6) w.sun += late;
}
export function weatherHourly(w: World) {
  const W = w.weather,
    r = w.rng;
  foresee(w);
  if (w.sun >= W.until) {
    W.began = w.tick;
    let [k] = W.next.shift()!;
    // Rain that would fall through freezing air is snow.
    if (LIQUID.has(k) && warmth(w.sky.turn) + burden(w) < 0) k = 'snow';
    W.kind = k;
    foresee(w);
    W.until = W.next[0][1];
    W.wind = windOf(w, k);
    if (k === 'storm' && r.chance(0.3 * Math.min(2, w.opts.quakes))) storm(w);
  }
  // It drops and rises within a spell too: smog does not hang over a town for days.
  if (w.free) W.wind = Math.max(0.05, Math.min(1, W.wind + r.range(-0.08, 0.08) + (0.4 - W.wind) * 0.05));
  // The wind veers slowly: smoke and fires follow a direction, not a coin toss.
  W.dir = (W.dir + r.range(-0.09, 0.09) + Math.PI * 2) % (Math.PI * 2);
  thermometer(w);
}
/**
 * Share of an hour of weather that falls in an hour of the town: what the sky pours, dries or freezes. Counted several
 * times over when the sky runs in true time, since true showers are shorter than the old ones.
 */
export const fall = (w: World) => (w.free ? Math.min(1, w.pace * 4) : 1);
/**
 * Bodies get used to a sky that lasts. A heatwave of two true days is years for the town: only its first days hurt as
 * much as they did when both clocks were one.
 */
export const harsh = (w: World) => (!w.free || w.tick - (w.weather.began ?? 0) < 5 * TICKS_PER_DAY ? 1 : 0.15);
