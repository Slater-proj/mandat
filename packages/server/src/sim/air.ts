/**
 * What the city breathes, drinks and hears. Smoke has a source, a wind that carries it and a sky that traps or washes it.
 * Sources are counted by city, so that a mayor knows where to act.
 */
import { AIR_KEYS, type Air, BUILDINGS, CELLS, cx, cy, depth, GEN, HIGHWAY, idx, MAP } from '@mandat/shared';
import { wetSky } from './fire.ts';
import { lever } from './levers.ts';
import { knows } from './progress.ts';
import { local } from './quarters.ts';
import { clamp } from './rng.ts';
import { efficiency, modeOf } from './works.ts';
import type { City, World } from './world.ts';

/** Citizens whose waste water one treatment plant can clean. */
const TREATED = 500;

/** Discs already measured, one per radius: steps from the middle, and how much is left at each. */
const discs = new Map<number, { dx: Int8Array; dy: Int8Array; k: Float64Array }>();
function disc(r: number) {
  let o = discs.get(r);
  if (o) return o;
  const l: [number, number, number][] = [];
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) {
      const d = Math.hypot(dx, dy);
      if (d <= r) l.push([dx, dy, 1 - d / (r + 1)]);
    }
  o = { dx: Int8Array.from(l, (q) => q[0]), dy: Int8Array.from(l, (q) => q[1]), k: Float64Array.from(l, (q) => q[2]) };
  discs.set(r, o);
  return o;
}
/** Calls `f` on every cell of a disc, with what is left of the source there: 1 in the middle, almost nothing at the edge. */
export function paint(x: number, y: number, r: number, f: (i: number, k: number) => void) {
  const { dx, dy, k } = disc(r);
  for (let n = 0; n < k.length; n++) {
    const px = x + dx[n],
      py = y + dy[n];
    if (px >= 0 && py >= 0 && px < MAP && py < MAP) f(py * MAP + px, k[n]);
  }
}
/** Adds the same disc straight to a map, and returns how much was laid down. The nightly maps do this a hundred thousand times. */
export function pour(to: Float32Array, x: number, y: number, r: number, v: number, sum = 0) {
  const { dx, dy, k } = disc(r);
  for (let n = 0; n < k.length; n++) {
    const px = x + dx[n],
      py = y + dy[n];
    if (px < 0 || py < 0 || px >= MAP || py >= MAP) continue;
    to[py * MAP + px] += v * k[n];
    sum += v * k[n];
  }
  return sum;
}
const noAir = (): Air => ({ traffic: 0, industry: 0, energy: 0, heating: 0, fire: 0 });
/** How cold it is for a house, 0 to 1. */
export const chill = (w: World) => clamp((13 - w.weather.temp) / 20, 0, 1);

/** Recomputes pollution and noise. Yesterday's air drifts downwind and thins out. */
export function airDaily(w: World) {
  const E = new Float32Array(CELLS),
    N = w.noise.fill(0),
    sum = w.cities.map(noAir),
    cold = chill(w);
  const emit = (city: number, kind: keyof Air, x: number, y: number, r: number, v: number) => {
    const all = pour(E, x, y, r, v, sum[city][kind]);
    if (v > 0) sum[city][kind] = all;
  };
  const hum = (x: number, y: number, r: number, v: number) => pour(N, x, y, r, v);
  for (const b of w.buildings.values()) {
    if (b.dead) continue;
    const d = BUILDINGS[b.type],
      c = w.cities[b.city];
    if (b.type === 'res') {
      // Stoves and boilers. Gas is cleaner than wood and oil, a subsidy cleans both.
      if (cold && b.on)
        emit(
          b.city,
          'heating',
          b.x,
          b.y,
          2,
          cold * b.lv * (c.gas[0] ? 1.1 : 2) * (c.policies.includes('boilers') ? 0.5 : 1),
        );
      continue;
    }
    if (b.type === 'farm' && b.on && modeOf(b).pollution) emit(b.city, 'industry', b.x, b.y, 6, modeOf(b).pollution!);
    if (d.pollution && (b.on || d.pollution < 0)) {
      const k =
        d.pollution > 0
          ? (0.6 + b.lv * 0.4) *
            (modeOf(b).pollution ?? 1) *
            (c.policies.includes('recycling') ? 0.8 : 1) *
            lever(c, 'smoke') *
            (b.type === 'ind' && knows(c, 'materials') ? 0.5 : 1) *
            (knows(c, 'filters') ? 0.75 : 1)
          : 1;
      emit(
        b.city,
        d.cat === 'energy' ? 'energy' : 'industry',
        b.x,
        b.y,
        d.pollution > 9 ? 11 : 6,
        d.pollution * k * 1.4 * (d.pollution > 0 ? GEN.clean ** b.gen * (1 + b.ext * 0.3) : 1),
      );
    }
    if (!b.on) continue;
    if (b.type === 'ind') hum(b.x, b.y, 3, 6 + b.lv * 4);
    else if (b.type === 'intl') hum(b.x + (b.n >> 1), b.y + (b.n >> 1), 14, 46 * (b.mode === 1 ? 1.4 : 1));
    else if (b.type === 'airport' || b.type === 'airbase') hum(b.x + (b.n >> 1), b.y + (b.n >> 1), 9, 30);
    else if (b.type === 'quarry' || b.type === 'mine' || b.type === 'coal')
      hum(b.x + (b.n >> 1), b.y + (b.n >> 1), 5, 22);
    else if (b.type === 'wind') hum(b.x + (b.n >> 1), b.y + (b.n >> 1), 4, 6 + 12 * w.weather.wind);
    else if (b.type === 'stadium' || b.type === 'station') hum(b.x + (b.n >> 1), b.y + (b.n >> 1), 4, 16);
  }
  for (let i = 0; i < CELLS; i++) {
    const o = w.owner[i] - 1,
      oc = o >= 0 ? w.cities[o] : undefined;
    if (w.road[i] && w.traffic[i] > 4) {
      const v =
        w.traffic[i] *
        (oc && knows(oc, 'mobility') ? 0.02 * 0.9 ** depth(oc.tech.done, 'move') : 0.07) *
        (oc?.smog && oc.policies.includes('altTraffic') ? 0.5 : 1) *
        (local(w, i, 'lowEmission') ? 0.4 : 1);
      E[i] += v;
      if (o >= 0) sum[o].traffic += v;
      hum(
        cx(i),
        cy(i),
        w.road[i] === HIGHWAY ? 3 : 1,
        Math.min(24, w.traffic[i] * 0.3) + (w.road[i] === HIGHWAY || w.span[i] ? 8 : 0),
      );
    }
    if (w.rail[i]) hum(cx(i), cy(i), 2, 5);
    if (w.tree[i]) E[i] -= 2;
  }
  // Smoke of the fires, heavier over the hottest ones.
  for (const i of w.flames) {
    const h = w.heat.get(i) ?? 1,
      o = w.owner[i] - 1;
    E[i] += 18 + h * 16;
    if (o >= 0) sum[o].fire += 18 + h * 16;
  }
  const W = w.weather,
    still = W.wind < 0.32 && !wetSky(w),
    lid = still ? 1.3 : W.wind > 0.75 ? 0.8 : 1,
    kept = 0.26 * (wetSky(w) ? 0.6 : still ? 1.3 : 1),
    dx = Math.round(Math.cos(W.dir) * W.wind * 4),
    dy = Math.round(Math.sin(W.dir) * W.wind * 4),
    before = w.pollution.slice();
  for (let i = 0; i < CELLS; i++) {
    const x = cx(i) - dx,
      y = cy(i) - dy,
      from = x >= 0 && y >= 0 && x < MAP && y < MAP ? before[idx(x, y)] : 0;
    w.pollution[i] = clamp(E[i] * 0.7 * lid + from * kept);
    // A quiet night is worth a good mayor.
    const o = w.owner[i] - 1;
    N[i] = clamp(
      N[i] * (o >= 0 && w.cities[o].policies.includes('quietNights') ? 0.67 : 1) * (local(w, i, 'calm') ? 0.5 : 1) +
        (local(w, i, 'nightlife') ? 7 : 0),
    );
  }
  for (const c of w.cities) {
    const s = sum[c.id],
      total = AIR_KEYS.reduce((n, k) => n + s[k], 0);
    for (const k of AIR_KEYS) c.air[k] = total ? Math.round((100 * s[k]) / total) : 0;
    river(w, c);
  }
}
/** Waste water reaches the river unless a plant cleans it; the river heals by itself, slowly. */
function river(w: World, c: City) {
  let clean = 0,
    dirt = c.pop > 120 ? c.pop * 0.8 : 0;
  for (const b of w.of(c.id, 'sewer')) if (b.on) clean += TREATED * efficiency(w, b);
  dirt = Math.max(0, dirt - clean);
  for (const b of w.of(c.id, 'ind')) if (b.on) dirt += b.lv * 5;
  for (const b of w.of(c.id, 'farm')) if (b.on && b.mode === 1) dirt += 60;
  for (const b of w.of(c.id, 'mine')) if (b.on) dirt += 40;
  const target = clamp(100 - dirt / 9, 5, 100);
  c.river = Math.round((c.river + (target - c.river) * 0.08) * 100) / 100;
}
/** Called with fresh averages: declares and lifts smog alerts. */
export function smogDaily(w: World, c: City) {
  const trapped = w.weather.wind < 0.35 && !wetSky(w),
    was = c.smog;
  c.smog = c.pop > 60 && c.pollution > (was ? 20 : 27) && (trapped || c.pollution > 45);
  // Told once in a while: a chronic problem is no longer news.
  if (c.smog && !was && (c.cool.smog ?? 0) <= w.day) {
    c.cool.smog = w.day + 16;
    const top = AIR_KEYS.reduce((a, k) => (c.air[k] > c.air[a] ? k : a));
    w.say(
      c.id,
      'weather',
      `Pic de pollution à ${c.name} : ${{ traffic: 'la circulation', industry: 'les usines', energy: 'les centrales', heating: 'le chauffage', fire: 'la fumée des incendies' }[top]} en première ligne`,
      { big: true },
    );
  }
  if (c.smog) c.boost -= 0.4;
}
