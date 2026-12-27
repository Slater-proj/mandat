/**
 * Walks in the wild, and those who come to see the falls. A trailhead sends people on foot to the best thing around it; a
 * belvedere sells the view of a waterfall. The sky, the season and the height of the fall decide who comes. Nothing is
 * saved: trails are read from the map every morning, like ski runs.
 */
import { fallsOf, idx, inMap, type Land, outlookOf, type Trail, trailOf, WATER } from '@mandat/shared';
import { remember } from './people.ts';
import { clamp } from './rng.ts';
import { blocked } from './ski.ts';
import { outside } from './sky.ts';
import type { Agent, Building, City, World } from './world.ts';

export interface Walk extends Trail {
  /** Building it starts from. */
  b: number;
  /** Walkers of the day, once counted. */
  seen: number;
}
const kept = new WeakMap<World, { day: number; list: Map<string, Walk | null> }>();
/** The land as a walker sees it. */
export const landOf = (w: World): Land => ({
  height: w.height,
  tree: w.tree,
  places: w.places,
  busy: (i) => blocked(w, i),
});

export function walkOf(w: World, b: Building): Walk | null {
  let k = kept.get(w);
  if (!k || k.day !== w.day) {
    k = { day: w.day, list: new Map() };
    kept.set(w, k);
  }
  // Another kind of trail is another trail, right away.
  const key = `${b.id}:${b.mode}`;
  let t = k.list.get(key);
  if (t === undefined) {
    // Asked for something that is not there, it leads to what there is.
    const found = trailOf(landOf(w), b.x, b.y, b.n, b.mode) ?? trailOf(landOf(w), b.x, b.y, b.n);
    t = found && { ...found, b: b.id, seen: 0 };
    if (t && b.on) t.seen = crowdOf(w, w.cities[b.city], t);
    k.list.set(key, t);
  }
  return t;
}
export const walksOf = (w: World, c: City): Walk[] =>
  w
    .of(c.id, 'trail')
    .filter((b) => b.ready <= w.tick && !b.dead)
    .map((b) => walkOf(w, b))
    .filter((t) => t !== null);

/** How good a day it is to be out on a path, 0 to 1. */
const fresh = (w: World, c: City) =>
  w.weather.wind > 0.85 || w.weather.temp < -4 || w.weather.temp > 33 || w.snowpack > 35
    ? 0
    : outside(w, c, 30) * (w.weather.temp < 6 ? 0.55 : 1);
/** How tempting a walk is right now, 0 when nobody in their right mind would go. */
export function trailCall(w: World, c: City, b: Building): number {
  const sky = fresh(w, c),
    t = b.on && c.alert <= w.tick && sky > 0.6 ? walkOf(w, b) : null;
  return t ? sky * (t.goal === 'falls' ? 11 : t.goal === 'summit' ? 9 : 7) : 0;
}
const MEMORIES = {
  falls: 'Le grondement de la chute, et l’embrun sur mon visage',
  summit: 'Le sommet au petit matin, et toute la région à mes pieds',
  lake: 'Le tour du lac, sans un bruit',
  wood: 'Un chevreuil sur le sentier, à dix pas',
} as const;
/** What a walk leaves: fresh air, tired legs, and a memory now and then. */
export function onTrail(w: World, a: Agent, b: Building) {
  const t = walkOf(w, b);
  if (!t) return;
  a.need.health = clamp(a.need.health + 3);
  a.need.fun = clamp(a.need.fun + 6);
  if (w.rng.chance(0.07)) remember(w, a, MEMORIES[t.goal], 9);
}
/** Walkers a trail draws in a day. The region comes too, as long as a road leads here. */
function crowdOf(w: World, c: City, t: Walk): number {
  const far = c.linked ? w.cities.reduce((q, o) => q + (o.id === c.id ? 0 : o.pop), 0) * 0.2 : 0,
    draw = t.goal === 'falls' ? 0.05 : t.goal === 'summit' ? 0.04 : 0.03;
  const sky = fresh(w, c);
  return sky < 0.35 ? 0 : Math.ceil((c.pop * 0.5 + far) * draw * sky);
}
/** Nobody pays to walk: hikers leave a little at the kiosk and in the shops. */
export function trailDay(w: World, c: City, b: Building, k: number): { income: number; out: string } {
  const t = walkOf(w, b);
  if (!t) return { income: 0, out: 'Plus rien à voir : le sentier est coupé par des constructions' };
  t.seen = Math.round(crowdOf(w, c, t) * k);
  return {
    income: t.seen * 0.8,
    out: t.seen ? `${t.seen} randonneur${t.seen > 1 ? 's' : ''}` : 'Personne : le temps n’invite pas à marcher',
  };
}
/** Is there a waterfall around this town, or anything else worth a walk? Looked at once in a while, on a coarse grid. */
export function scenic(w: World, c: City): { falls: boolean; walks: boolean } {
  let falls = false,
    high = 0,
    trees = 0;
  const falling = fallsOf(w.places, w.height),
    base = w.height[idx(c.x, c.y)],
    R = 24;
  for (let y = -R; y <= R; y += 4)
    for (let x = -R; x <= R; x += 4) {
      const [a, b] = [c.x + x, c.y + y];
      if (!inMap(a, b)) continue;
      const i = idx(a, b);
      if (w.height[i] >= WATER) high = Math.max(high, w.height[i] - base);
      if (w.tree[i] > 1) trees++;
      if (!falls && w.owner[i] === c.id + 1 && outlookOf(falling, a, b, 2)) falls = true;
    }
  return { falls, walks: falls || high > 5 || trees > 14 };
}
/** Tickets of a belvedere: the higher the fall, the further people come from. Spring melt doubles the show. */
export function outlookDay(w: World, c: City, b: Building, staff: number, k: number): { income: number; out: string } {
  const f = outlookOf(fallsOf(w.places, w.height), b.x, b.y, b.n);
  if (!f) return { income: 0, out: 'La chute a disparu : il n’y a plus rien à regarder' };
  const far = c.linked ? w.cities.reduce((q, o) => q + (o.id === c.id ? 0 : o.pop), 0) * 0.35 : 0,
    sky = clamp(outside(w, c, 30) * (w.weather.temp < 0 ? 0.6 : 1), 0.08, 1),
    draw = Math.min(0.16, 0.03 + f.drop * 0.007) * [0.8, 1.25, 1.1, 0.95][w.sky.season],
    seen = Math.round((c.pop * 0.25 + far) * draw * sky * k * Math.min(1, staff / 5) * (b.mode === 1 ? 0.8 : 1));
  return {
    income: seen * (b.mode === 1 ? 4.2 : 2.6),
    out: `${seen} visiteurs venus de loin${sky < 0.5 ? ', le temps n’aide pas' : ''}`,
  };
}
