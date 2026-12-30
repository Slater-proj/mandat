/**
 * Where cars sleep during the day. Everyone who drives somewhere has to leave the car: in front, when there is room; in
 * a car park a few steps away; or nowhere, and then they go round the block, which is a good part of all traffic.
 */
import {
  type BType,
  BUILDINGS,
  BURIED,
  CAR_PARKS,
  isCarPark,
  MARKED,
  MARKED_ZONE,
  ROAD_CAPACITY,
} from '@mandat/shared';
import { local } from './quarters.ts';
import type { Agent, Building, City, World } from './world.ts';

/** How far people accept to walk from their car, in cells. */
const STROLL = 11;
/** What a driver pays for the day. */
export const FEE = 4;
/** Places of a building: along its kerbs, marked on its ground, and under it. What is counted here is what one sees. */
export const room = (b: Building) => {
  const lot = CAR_PARKS[b.type];
  if (lot) return b.on ? lot : 0;
  const kerb = 2 + b.n * 4;
  if (BUILDINGS[b.type].cat === 'zone')
    // Under a tower there are always a few levels of cars.
    return kerb + (MARKED_ZONE[b.type]?.[b.n] ?? 0) + (b.lv - 1) * 3 * b.n * b.n;
  // Smaller plots of older games keep the car park that goes with them.
  const share = Math.min(1, (b.n / BUILDINGS[b.type].size) ** 2);
  return kerb + Math.round(((MARKED[b.type] ?? 0) + (BURIED[b.type] ?? 0)) * share);
};
const used = (w: World, id: number) => w.lots.get(id) ?? 0;
/** The driver takes the car back. */
export function unpark(w: World, a: Agent) {
  const at = w.parked.get(a.id);
  if (at === undefined) return;
  w.parked.delete(a.id);
  const n = used(w, at) - 1;
  if (n > 0) w.lots.set(at, n);
  else w.lots.delete(at);
}
/** Finds a place for a car near `b`. Null: none, and the driver goes round and round. */
export function park(w: World, a: Agent, b: Building): Building | null {
  // Visitors squeeze in: nobody keeps count of the cars in front of a house.
  let at: Building | null = b.type === 'res' || used(w, b.id) < room(b) ? b : null;
  if (!at) {
    let best = STROLL;
    for (const t of Object.keys(CAR_PARKS) as BType[])
      for (const l of w.of(b.city, t)) {
        const d = Math.abs(l.x - b.x) + Math.abs(l.y - b.y);
        if (d >= best || l.road < 0 || used(w, l.id) >= room(l)) continue;
        best = d;
        at = l;
      }
  }
  if (!at) return null;
  w.parked.set(a.id, at.id);
  w.lots.set(at.id, used(w, at.id) + 1);
  if (isCarPark(at.type)) w.fees[b.city] = (w.fees[b.city] ?? 0) + FEE;
  return at;
}
/** Somebody found nowhere to stop: the town remembers where. */
export function circled(w: World, b: Building) {
  w.seek.set(b.id, (w.seek.get(b.id) ?? 0) + 1);
}
/** Drivers who went round in circles in a town since yesterday, and the building where it was worst. */
export function hunted(w: World, c: City): { n: number; at: Building | null } {
  let n = 0,
    top = 0,
    at: Building | null = null;
  for (const [id, k] of w.seek) {
    const b = w.buildings.get(id);
    if (b?.city !== c.id) continue;
    n += k;
    if (k > top) {
      top = k;
      at = b;
    }
  }
  return { n, at };
}
/** For the mayor's desk: drivers who found nothing, places taken, places built. */
export function parkingOf(w: World, c: City): [number, number, number] {
  let full = 0,
    all = 0;
  for (const t of Object.keys(CAR_PARKS) as BType[])
    for (const b of w.of(c.id, t)) {
      all += room(b);
      full += used(w, b.id);
    }
  return [Math.round(hunted(w, c).n), full, all];
}
/** Once a day: yesterday fades, and those who left for good free their place. */
export function parkingDaily(w: World) {
  for (const [id, k] of w.seek) {
    const n = k * 0.5;
    if (n < 0.5) w.seek.delete(id);
    else w.seek.set(id, n);
  }
  for (const id of w.rides.keys()) if (!w.agents.has(id)) w.rides.delete(id);
  for (const [id, at] of w.parked) if (!w.agents.has(id) || !w.buildings.has(at)) w.parked.delete(id);
  w.lots.clear();
  for (const at of w.parked.values()) w.lots.set(at, used(w, at) + 1);
}
/** Straight stretch of street where the crowd is worst, as the two ends of a line, or null when streets breathe. */
export function bottleneck(w: World, c: City): { x0: number; y0: number; x1: number; y1: number; load: number } | null {
  const W = Math.sqrt(w.road.length),
    load = (i: number) => (w.road[i] === 1 && w.owner[i] === c.id + 1 ? w.traffic[i] / ROAD_CAPACITY[1] : 0);
  let top = 1,
    at = -1;
  for (let i = 0; i < w.road.length; i++) {
    const v = load(i);
    if (v > top && !local(w, i, 'calm')) {
      top = v;
      at = i;
    }
  }
  if (at < 0) return null;
  const x = at % W,
    y = Math.floor(at / W);
  // The avenue follows the crowd as far as it goes, both ways, along the busier axis...
  const reach = (d: number, max: number) => {
    let n = 0;
    while (n < Math.min(max, 14) && load(at + d * (n + 1)) > 0.8) n++;
    // ...and on to another avenue, or to the end of the street: none stops short between two houses.
    let m = n;
    while (m < Math.min(max, 30) && w.road[at + d * (m + 1)] === 1 && w.owner[at + d * (m + 1)] === c.id + 1) m++;
    return m;
  };
  const [l, r, u, v] = [reach(-1, x), reach(1, W - 1 - x), reach(-W, y), reach(W, W - 1 - y)];
  const crowd = (d: number) => load(at + d) + load(at - d);
  return crowd(1) > crowd(W) || (crowd(1) === crowd(W) && l + r >= u + v)
    ? { x0: x - l, y0: y, x1: x + r, y1: y, load: top }
    : { x0: x, y0: y - u, x1: x, y1: y + v, load: top };
}
