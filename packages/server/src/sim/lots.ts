/**
 * Plots. A zone is filled as it was drawn: from the street to its heart, reached by dirt tracks that developers lay as
 * they go. The size of a plot follows what the town needs there: a corner shop or a shopping centre, a cottage, a villa
 * in its grounds or an estate of flats. The planning rules of the mayor set the largest plot allowed.
 */

import {
  cx,
  cy,
  idx,
  inMap,
  isTrack,
  LOTS,
  type Lots,
  MAP,
  riverbed,
  steepAt,
  stretchOf,
  TOWN,
  TRACK,
  TRACK_REACH,
  taken,
} from '@mandat/shared';
import { classOf, landPrice } from './estate.ts';
import { allowed } from './heights.ts';
import { remember, setHome } from './people.ts';
import { clamp } from './rng.ts';
import { abandon } from './works.ts';
import type { Agent, Building, City, World } from './world.ts';

/** Is this cell of a zone free to be built on? */
export const vacant = (w: World, c: City, i: number) =>
  w.zone[i] > 0 &&
  w.owner[i] === c.id + 1 &&
  !w.at[i] &&
  !w.road[i] &&
  !w.rail[i] &&
  !taken(w.span[i]) &&
  !w.wall[i] &&
  !w.rubble[i] &&
  !w.isWater(i) &&
  !inBed(w, i);

/** Inhabitants from which shops, then workshops, of each size open. */
const SHOPS: [number, number][] = [
    [2600, 8],
    [1600, 6],
    [900, 4],
    [480, 3],
    [200, 2],
  ],
  PLANTS: [number, number][] = [
    [1500, 5],
    [800, 4],
    [400, 3],
    [150, 2],
  ],
  /** Offices climb instead of spreading. */
  OFFICES: [number, number][] = [],
  /** Estates of flats. */
  FLATS: [number, number][] = [
    [1400, 4],
    [700, 3],
    [260, 2],
  ];
/** Inhabitants needed for one more plot of this size: a town has one shopping centre, not five. */
const REACH = [0, 0, 170, 420, 850, 1300, 1700, 2200, 2700];

/** Largest plot of a kind that this town can feed today, from 1 up. */
export function largest(w: World, c: City, zone: number): number {
  const steps = [FLATS, SHOPS, PLANTS, OFFICES][zone],
    type = (['res', 'com', 'ind', 'off'] as const)[zone];
  for (const [pop, n] of steps) {
    if (c.pop < pop || n > c.plu.lots) continue;
    if (w.of(c.id, type).filter((b) => b.n >= n).length < c.pop / REACH[n]) return n;
  }
  return 1;
}
/** Side of the plot wanted at a place. `owner`: the family that builds its own house there, if any. */
export function wanted(w: World, c: City, zone: number, i: number, owner: Agent | null): number {
  if (c.plu.lots < 2) return 1;
  if (zone) {
    const n = largest(w, c, zone);
    // Not every new shop is the biggest possible one.
    return n > 1 && w.rng.chance(0.45) ? n : n > 2 && w.rng.chance(0.3) ? 2 : 1;
  }
  if (owner) {
    // Fortune shows by the size of the garden.
    const k = classOf(w, owner);
    if (k < 3 || owner.money < landPrice(w, i, c.realty.index) * 4 + 9000) return 1;
    return Math.min(c.plu.lots, k === 4 && owner.money > 60000 && w.rng.chance(0.4) ? 3 : 2);
  }
  // Flats go up where many people of modest means look for a roof.
  const crowded = c.demand[0] > 22 || c.homeless > 3,
    modest = w.value[i] < 52 || c.policies.includes('socialHousing');
  return allowed(w, c, cx(i), cy(i)) > 1 && crowded && modest && w.rng.chance(0.5) ? largest(w, c, 0) : 1;
}
/** Would a house there need more wall or more digging than anybody pays for, or stand in a river? */
export const steep = (w: World, x: number, y: number, n: number) =>
  steepAt(w, x, y, n) || w.footprint(x, y, n).some((i) => inBed(w, i));
const beds = new WeakMap<World, { v: number; land: number; l: Set<number> }>();
/** Does a river run there? Its bed is kept clear, and read again only when a stream or the ground has moved. */
export function inBed(w: World, i: number): boolean {
  let k = beds.get(w);
  if (k?.v !== w.placesVersion || k.land !== w.landVersion)
    beds.set(w, (k = { v: w.placesVersion, land: w.landVersion, l: riverbed(w.places, w.height) }));
  return k.l.has(i);
}
/** Corner of a plot of `n` cells a side that holds cell `i`, stands on a street and hardly slopes. -1 when there is none. */
export function plotAt(w: World, c: City, i: number, n: number, taken: (i: number) => boolean): number {
  const z = w.zone[i];
  let best = -1,
    top = 1e9;
  for (let b = 0; b < n; b++)
    for (let a = 0; a < n; a++) {
      const [x, y] = [cx(i) - a, cy(i) - b];
      if (!inMap(x, y) || !inMap(x + n - 1, y + n - 1)) continue;
      const l = w.footprint(x, y, n);
      if (l.some((j) => w.zone[j] !== z || !vacant(w, c, j) || taken(j)) || w.roadBeside(x, y, n) < 0) continue;
      const h = l.map((j) => w.height[j]),
        slope = Math.max(...h) - Math.min(...h);
      if (slope > n + 1 || slope >= top || locks(w, c, x, y, n) || steep(w, x, y, n)) continue;
      top = slope;
      best = idx(x, y);
    }
  return best;
}
/** Would this plot shut a neighbour, or waiting land, away from every street? */
export function locks(w: World, c: City, x: number, y: number, n: number): boolean {
  const inside = (i: number) => cx(i) >= x && cx(i) < x + n && cy(i) >= y && cy(i) < y + n;
  for (let k = -1; k <= n; k++)
    for (const [a, b] of [
      [x + k, y - 1],
      [x + k, y + n],
      [x - 1, y + k],
      [x + n, y + k],
    ]) {
      if (!inMap(a, b)) continue;
      const i = idx(a, b);
      if (vacant(w, c, i) && !way(w, c, i, inside)) return true;
    }
  return false;
}
/**
 * Shortest way from a street to cell `i` over free zoned land, street excluded, `i` last. Null when nothing leads there.
 * `shut`: cells about to be built on.
 */
export function way(w: World, c: City, i: number, shut: (i: number) => boolean = () => false): number[] | null {
  const from = new Map<number, number>([[i, -1]]);
  let edge = [i];
  for (let d = 0; d < TRACK_REACH && edge.length; d++) {
    const next: number[] = [];
    for (const j of edge) {
      if (w.roadBeside(cx(j), cy(j), 1) >= 0) {
        const l: number[] = [];
        for (let k = j; k >= 0; k = from.get(k)!) l.push(k);
        return l;
      }
      for (const q of [j + 1, j - 1, j + MAP, j - MAP]) {
        if (from.has(q) || q < 0 || q >= MAP * MAP || Math.abs(cx(q) - cx(j)) > 1) continue;
        if (!vacant(w, c, q) || shut(q)) continue;
        from.set(q, j);
        next.push(q);
      }
    }
    edge = next;
  }
  return null;
}
/** Developers open a dirt track into the heart of a zone. True when new plots now have an address. */
export function openTrack(w: World, c: City, zone: number, taken: (i: number) => boolean): boolean {
  let best: number[] | null = null,
    top = 0;
  for (let i = 0; i < w.zone.length; i++) {
    if (w.zone[i] !== zone + 1 || w.owner[i] !== c.id + 1 || !vacant(w, c, i) || taken(i)) continue;
    if (w.roadBeside(cx(i), cy(i), 1) >= 0) continue;
    const l = way(w, c, i, taken);
    if (!l) continue;
    l.pop();
    // What counts is the land it opens, not its length.
    const opens = new Set<number>();
    for (const j of l)
      for (const q of [j + 1, j - 1, j + MAP, j - MAP])
        if (!l.includes(q) && w.zone[q] === zone + 1 && vacant(w, c, q) && w.roadBeside(cx(q), cy(q), 1) < 0)
          opens.add(q);
    const score = opens.size - l.length * 0.6 + w.value[i] * 0.01;
    if (score > top) {
      top = score;
      best = l;
    }
  }
  if (!best) return false;
  // At the hamlet a cart track is enough; a developer who sells plots in a town delivers a street.
  for (const i of best)
    if (c.pop >= TOWN.signs) w.setRoad(i, 1);
    else layTrack(w, i);
  return true;
}
/** A track: a street of beaten earth, narrow and slow, until the town paves it. */
export function layTrack(w: World, i: number) {
  w.setRoad(i, 1);
  w.surf[i] = TRACK;
}
/** Homes on a track from which its people, and those who sold them the land, have it paved. */
const ESTATE = 3;
/** The village has grown into a town: one stretch of track a day, among those lined with homes, becomes a street. */
export function paveEstates(w: World, c: City) {
  if (c.pop < TOWN.signs) return;
  for (let i = 0; i < w.road.length; i++) {
    if (w.road[i] !== 1 || !isTrack(w.surf[i]) || w.owner[i] !== c.id + 1) continue;
    const l = stretchOf(i, w.road, w.surf).filter((j) => w.owner[j] === c.id + 1),
      homes = new Set<number>();
    for (const j of l)
      for (const d of [1, -1, MAP, -MAP]) {
        const b = w.buildings.get(w.at[j + d]);
        if (b && !b.dead && (b.type === 'res' || b.type === 'com' || b.type === 'off')) homes.add(b.id);
      }
    // A long lane to a lone farm stays what it is.
    if (homes.size < ESTATE || homes.size * 3 < l.length) continue;
    for (const j of l) w.surf[j] = 0;
    for (const j of l) w.touch(j);
    w.roads.bump();
    return;
  }
}
/** Days a home may stay cut off before its people give up. */
const CUT_OFF = 6;
/**
 * No street, no track, no life: a house that nobody can reach any more empties, then falls to the brambles.
 * A town that has land for it lays a track first.
 */
export function stranded(w: World, c: City) {
  for (const b of [...w.buildings.values()]) {
    if (b.city !== c.id || b.dead || b.keep || b.road >= 0) continue;
    // Whoever lives in a cabin chose it for that: they walk there.
    if (b.type !== 'res' && b.type !== 'com' && b.type !== 'off' && b.type !== 'ind') continue;
    if (rescueTrack(w, c, b)) continue;
    b.cut = (b.cut ?? 0) + 1;
    if (b.cut < CUT_OFF) continue;
    for (const id of [...b.res]) {
      const a = w.agents.get(id);
      if (!a) continue;
      setHome(w, a, null);
      a.trust = clamp(a.trust - 12);
      remember(w, a, 'Plus aucun chemin ne menait à la maison', -20);
    }
    abandon(w, b);
    w.say(c.id, 'city', 'Plus aucun chemin n’y mène : une adresse est abandonnée', { x: b.x, y: b.y });
  }
  for (const b of w.buildings.values()) if (b.cut && b.road >= 0) b.cut = 0;
}
/** Right of way: a track of a few cells over free land of the town, zoned or not. */
function rescueTrack(w: World, c: City, b: Building): boolean {
  const from = new Map<number, number>(),
    free = (i: number) =>
      w.owner[i] === c.id + 1 &&
      !w.at[i] &&
      !w.rail[i] &&
      !taken(w.span[i]) &&
      !w.wall[i] &&
      !w.isWater(i) &&
      !w.road[i];
  let edge: number[] = [];
  const add = (x: number, y: number, was: number, to: number[]) => {
    if (!inMap(x, y)) return;
    const i = idx(x, y);
    if (from.has(i) || !free(i)) return;
    from.set(i, was);
    to.push(i);
  };
  for (let k = 0; k < b.n; k++) {
    add(b.x + k, b.y + b.n, -1, edge);
    add(b.x + b.n, b.y + k, -1, edge);
    add(b.x + k, b.y - 1, -1, edge);
    add(b.x - 1, b.y + k, -1, edge);
  }
  for (let d = 0; d < TRACK_REACH && edge.length; d++) {
    const next: number[] = [];
    for (const i of edge) {
      if (w.roadBeside(cx(i), cy(i), 1) >= 0) {
        for (let k = i; k >= 0; k = from.get(k)!) layTrack(w, k);
        b.road = w.access(b);
        return true;
      }
      add(cx(i) + 1, cy(i), i, next);
      add(cx(i) - 1, cy(i), i, next);
      add(cx(i), cy(i) + 1, i, next);
      add(cx(i), cy(i) - 1, i, next);
    }
    edge = next;
  }
  return false;
}
/** Largest plot a computer mayor or a deputy allows: old stones keep them small, growth opens them up. */
export const plotsFor = (c: City): Lots => {
  const n = c.persona.tradition > 45 ? 0 : 1;
  return LOTS[Math.min(LOTS.length - 1, n + (c.pop > 420 ? 1 : 0) + (c.pop > 1500 ? 1 : 0))];
};
