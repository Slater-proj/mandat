/**
 * Ski resorts. The cable car climbs to the summit that stands over the building, the run comes back down where the ground
 * allows it, and snow decides who comes: skiers in winter, hikers in summer, hardly anybody in between. Nothing is saved:
 * summit, run and snow are read from the map every morning, like the beaches.
 */
import {
  CANNONS,
  idx,
  inMap,
  type Peak,
  peakOf,
  runOf,
  SKI,
  SKIABLE,
  snowline,
  snowOn,
  swath,
  taken,
  WATER,
} from '@mandat/shared';
import { call } from './calls.ts';
import { remember } from './people.ts';
import { clamp } from './rng.ts';
import { outside } from './sky.ts';
import type { Agent, Building, City, World } from './world.ts';

export interface Slope {
  /** Building the lift starts from. */
  b: number;
  peak: Peak;
  run: number[];
  /** Share of the run under snow, 0 to 1. */
  snow: number;
  mode: number;
  /** Visitors of the day, once counted. */
  seen: number;
}
const kept = new WeakMap<World, { day: number; list: Map<number, Slope | null> }>(),
  heights = new WeakMap<World, { day: number; list: boolean[] }>();

/** Cells under a mountain stream. */
function brooks(w: World): Set<number> {
  const out = new Set<number>();
  for (const { line } of w.places)
    for (let k = 0; line && k + 3 < line.length; k += 2)
      for (const t of [0, 0.5, 1]) {
        const x = Math.round(line[k] + (line[k + 2] - line[k]) * t),
          y = Math.round(line[k + 1] + (line[k + 3] - line[k + 1]) * t);
        if (inMap(x, y)) out.add(idx(x, y));
      }
  return out;
}
/** Ground no skier can cross. */
export const blocked = (w: World, i: number) =>
  !!(w.at[i] || w.road[i] || w.rail[i] || w.wall[i] || taken(w.span[i]) || w.height[i] < WATER);

export function slopeOf(w: World, b: Building): Slope | null {
  let k = kept.get(w);
  if (!k || k.day !== w.day) {
    k = { day: w.day, list: new Map() };
    kept.set(w, k);
  }
  let s = k.list.get(b.id);
  if (s === undefined) {
    const peak = peakOf(w.height, b.x, b.y, b.n),
      run = peak ? runOf(w.height, (i) => blocked(w, i), b.x, b.y, b.n, peak, brooks(w)) : [];
    s =
      peak && run.length
        ? {
            b: b.id,
            peak,
            run,
            mode: b.mode,
            // A guess until the till is counted: a server that has just started shows its skiers too.
            seen: 0,
            snow: snowOn(w.height, run, snowline(w.sky.turn) - (b.mode === 1 ? CANNONS : 0), w.snowpack),
          }
        : null;
    if (s && b.on) s.seen = crowdOf(w, w.cities[b.city], s, Math.min(1, b.work.length / 8));
    k.list.set(b.id, s);
  }
  return s;
}
export const slopesOf = (w: World, c: City): Slope[] =>
  w
    .of(c.id, 'ski')
    .filter((b) => b.ready <= w.tick && !b.dead)
    .map((b) => slopeOf(w, b))
    .filter((s) => s !== null);

/** Is there a real summit around this town? Looked at once a day, on a coarse grid. */
export function alpine(w: World, c: City): boolean {
  let k = heights.get(w);
  if (!k || k.day !== w.day) {
    k = {
      day: w.day,
      list: w.cities.map((o) => {
        if (!o.founded) return false;
        const R = SKI.reach + 14,
          base = w.height[idx(o.x, o.y)];
        for (let y = -R; y <= R; y += 2)
          for (let x = -R; x <= R; x += 2)
            if (inMap(o.x + x, o.y + y) && w.height[idx(o.x + x, o.y + y)] >= base + SKI.gain + 3) return true;
        return false;
      }),
    };
    heights.set(w, k);
  }
  return k.list[c.id] ?? false;
}
/** How tempting the mountain is right now, 0 when the cable car does not run. */
export function slopesCall(w: World, c: City, b: Building): number {
  const k = w.weather.kind,
    s = b.on ? slopeOf(w, b) : null;
  if (!s || c.alert > w.tick || k === 'storm' || k === 'hail' || k === 'fog' || w.weather.wind > 0.85) return 0;
  if (s.snow >= SKIABLE) return 8 + s.snow * 16 + (k === 'clear' ? 5 : 0);
  // Walkers want a dry path and a view.
  return w.weather.temp > 11 && (k === 'clear' || k === 'cloudy') ? 9 : 0;
}
/** What a day up there leaves: a good memory most of the time, a broken leg now and then. */
export function onSlopes(w: World, a: Agent, c: City, b: Building) {
  const s = slopeOf(w, b),
    r = w.rng;
  if (!s) return;
  a.need.health = clamp(a.need.health + 2);
  if (s.snow < SKIABLE) {
    if (r.chance(0.08)) remember(w, a, 'Le sommet au petit matin, et toute la région à mes pieds', 11);
    return;
  }
  // The old, the reckless and the last run of the day.
  if (r.chance(0.012 + (w.age(a) > 55 ? 0.012 : 0) + a.tr.agr * 0.00012) && call(w, c, 'slope', { b, who: a })) {
    a.need.health = clamp(a.need.health - 22);
    remember(w, a, 'Une chute à ski, et le bruit que ça fait', -12);
  } else if (r.chance(0.08)) remember(w, a, 'Une journée de poudreuse sous un ciel bleu', 13);
}
/** Lift passes, once a day. The region comes too, as long as a road leads here. */
export function resortDay(w: World, c: City, b: Building, staff: number, k: number): { income: number; out: string } {
  const s = slopeOf(w, b);
  if (!s) return { income: 0, out: 'Plus aucune descente : la piste est coupée par des constructions' };
  // Trees grow back on the run: they are cut every morning.
  for (const i of swath(s.run, (j) => blocked(w, j)))
    if (w.tree[i]) {
      w.tree[i] = 0;
      w.touch(i);
    }
  const skiing = s.snow >= SKIABLE;
  s.seen = crowdOf(w, c, s, k * Math.min(1, staff / 8));
  return {
    income: s.seen * (skiing ? 5.2 : 2.4),
    out: `${s.seen} ${skiing ? `skieurs, neige sur ${Math.round(s.snow * 100)} % de la piste` : 'randonneurs, pas assez de neige'}`,
  };
}
/** Visitors a run draws in a day, `k` being how well the resort works. */
function crowdOf(w: World, c: City, s: Slope, k: number): number {
  const far = c.linked ? w.cities.reduce((q, o) => q + (o.id === c.id ? 0 : o.pop), 0) * 0.3 : 0,
    skiing = s.snow >= SKIABLE,
    sky = clamp(skiing && w.weather.kind === 'snow' ? 0.8 : outside(w, c, 30), 0.1, 1),
    // A resort nobody can climb to in the wind, in fog or in a storm earns nothing.
    draw = skiing ? 0.1 + 0.16 * s.snow : w.weather.temp > 11 ? 0.06 : 0.01;
  return Math.round((c.pop * 0.7 + far) * draw * sky * k * Math.min(1.4, 0.6 + s.peak.gain / 24));
}
