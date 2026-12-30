/**
 * Everything on wheels, and where it is. A vehicle is never invented for a trip: a car, a motorbike or a bicycle belongs
 * to somebody, waits at home or where its owner left it, and the town's own bicycles wait at racks.
 */
import { type BType, HOBBIES, kicks, OPEN_AIR } from '@mandat/shared';
import type { Agent, Building, City, World } from './world.ts';

const CYCLING = HOBBIES.indexOf('vélo');
/**
 * Cyclists are green, sporty, or simply young. What they believe deep down counts, not the mood of the day: nobody buys
 * and sells a bicycle every week. The young and those who hurry to the office stand on an electric scooter instead.
 */
export const cycles = (a: Agent, age: number) =>
  kicks(a.id) && age > 13 && age < 45
    ? a.core[0] > 5 || a.id % 2 === 0
    : age > 10 && age < 68 && !kicks(a.id) && (a.core[0] > 25 || a.hobby === CYCLING || a.id % 6 === 0);
/** One driver in nine prefers two wheels. */
export const rides = (a: Agent, age: number) => a.id % 9 === 0 && age < 58;

// --- Bicycles of the town ---
/** Places that have a rack, and bicycles each of them holds at dawn. */
const RACKS: BType[] = [
  'hall',
  ...OPEN_AIR,
  'school',
  'univ',
  'station',
  'stadium',
  'clinic',
  'hospital',
  'museum',
  'library',
];
export const RACK = 8;
/** How far one walks to a bicycle, in cells. */
const NEAR = 5;
/** Closest rack to a building, among those that still have what is needed. */
export function rackNear(w: World, c: City, at: Building, take: boolean): Building | null {
  if (!c.policies.includes('bikeShare')) return null;
  let best: Building | null = null,
    top = NEAR + 1;
  for (const t of RACKS)
    for (const b of w.of(c.id, t)) {
      const n = w.docks.get(b.id) ?? 0,
        d = Math.abs(b.x - at.x) + Math.abs(b.y - at.y);
      if (d >= top || b.road < 0 || (take ? !n : n >= RACK * 2)) continue;
      top = d;
      best = b;
    }
  return best;
}
/** At night the van of the town brings bicycles back where they are missing. */
export function docksDaily(w: World) {
  for (const id of w.docks.keys()) if (!w.buildings.has(id)) w.docks.delete(id);
  for (const c of w.cities) {
    const on = c.founded && c.policies.includes('bikeShare');
    for (const t of RACKS)
      for (const b of w.of(c.id, t)) {
        if (on && b.on) w.docks.set(b.id, RACK);
        else w.docks.delete(b.id);
      }
  }
}

/** Vehicle number: owner and kind (1 car, 3 bicycle, 4 motorbike). Bicycles of the town are below zero. */
export function vehicles(w: World): Map<number, number> {
  const all = new Map<number, number>(),
    // Very large worlds show one owner in two, or in three: always the same ones.
    thin = Math.ceil(w.agents.size / 5000);
  for (const a of w.agents.values()) {
    if (a.id % thin || a.way || a.jail || !a.home) continue;
    const age = w.age(a),
      out = w.rides.get(a.id);
    // What is not out with its owner is at home.
    if (a.car) all.set(a.id * 8 + 1, out === 1 ? (w.parked.get(a.id) ?? (a.at || a.home)) : a.home);
    if (a.car && rides(a, age)) all.set(a.id * 8 + 4, out === 4 ? a.at || a.home : a.home);
    if (cycles(a, age)) all.set(a.id * 8 + 3, out === 3 ? a.at || a.home : a.home);
  }
  for (const [b, n] of w.docks) for (let i = 0; i < n; i++) all.set(-(b * 32 + i) - 1, b);
  return all;
}
/** What changed between two lists, as pairs: vehicle, building; 0 when it is gone. */
export function moved(was: Map<number, number>, now: Map<number, number>): number[] {
  const l: number[] = [];
  for (const [k, b] of now) if (was.get(k) !== b) l.push(k, b);
  for (const k of was.keys()) if (!now.has(k)) l.push(k, 0);
  return l;
}
