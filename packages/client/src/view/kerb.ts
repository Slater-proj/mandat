/**
 * Where things on wheels rest. Every car and every bicycle belongs to somebody, or to the town, and stands somewhere at
 * all times: along the kerb in front of the building where its owner went, or in the garage of that building when the
 * street is full. Nothing appears or shrinks: a trip starts from the very place where the last one ended.
 */
import { type BuildingDTO, idx, inMap } from '@mandat/shared';
import { S } from '../state.ts';
import { inside, type Journey } from './journeys.ts';
import { BAYS } from './lots.ts';
import { facing } from './traffic.ts';

/** Place and heading of a vehicle at rest. */
export interface Stand {
  x: number;
  z: number;
  a: number;
  /** Height above the base of the building, in a car park with floors. */
  y?: number;
}
/** What stands where, as the server tells it: one number for the owner and the kind (1 car, 3 bicycle, 4 motorbike). */
export const keyOf = (id: number, kind: number) => id * 8 + kind;
/** Bicycles of the town have no owner: their numbers are below zero. */
export const ownerOf = (key: number) => (key < 0 ? 0 : key >> 3);
export const kindOf = (key: number) => (key < 0 ? 3 : key & 7);

/** From the middle of the street to a car along the kerb, and room it takes along it. */
const SIDE = 0.262,
  LONG = 0.5,
  /** Two wheels lean against the wall, one behind the other, and leave the door free. */
  RACK = 0.16,
  WALL = 0.05;

const flat = (x: number, y: number) => inMap(x, y) && S.road[idx(x, y)] > 0;
/** Direction in which each side of a building looks, the front first. */
const sides = (b: BuildingDTO) => {
  const f = facing(b, b.n);
  return [f, f + Math.PI / 2, f - Math.PI / 2, f + Math.PI];
};
/** Middle of the front, just behind the door. */
export function doorOf(b: BuildingDTO) {
  const f = facing(b, b.n),
    d = b.n / 2 - 0.05;
  return { x: b.x + b.n / 2 + Math.sin(f) * d, z: b.y + b.n / 2 + Math.cos(f) * d, a: f };
}
/** Places along the kerbs of a building: only where the street runs straight past it, never on a crossing. */
export function carPlaces(b: BuildingDTO): Stand[] {
  const out: Stand[] = [];
  for (const f of sides(b)) {
    const [s, c] = [Math.round(Math.sin(f)), Math.round(Math.cos(f))];
    for (let j = 0; j < b.n / LONG; j++) {
      const along = (j + 0.5) * LONG - b.n / 2,
        off = b.n / 2 + 0.5 - SIDE,
        x = b.x + b.n / 2 + c * along + s * off,
        z = b.y + b.n / 2 - s * along + c * off,
        [X, Z] = [Math.floor(x), Math.floor(z)];
      if (!inMap(X, Z) || S.road[idx(X, Z)] !== 1 || S.rail[idx(X, Z)]) continue;
      const [u, v] = [Math.abs(c), Math.abs(s)];
      if (!flat(X + u, Z + v) || !flat(X - u, Z - v) || flat(X + v, Z + u) || flat(X - v, Z - u)) continue;
      // One drives on the right: the kerb is on the right hand too.
      out.push({ x, z, a: f - Math.PI / 2 });
    }
  }
  return out;
}
/** Marked bays of a car park. */
export function bayPlaces(b: BuildingDTO): Stand[] {
  const f = facing(b, b.n),
    [s, c] = [Math.sin(f), Math.cos(f)];
  return BAYS[b.type].map((q, i) => ({
    x: b.x + b.n / 2 + q.x * c + q.z * s,
    z: b.y + b.n / 2 - q.x * s + q.z * c,
    a: f + (i % 3 ? 0 : Math.PI),
    y: q.y,
  }));
}
export function rackPlaces(b: BuildingDTO): Stand[] {
  const out: Stand[] = [],
    f = facing(b, b.n),
    [s, c] = [Math.sin(f), Math.cos(f)],
    m = Math.floor((b.n - 0.1) / RACK);
  for (let j = 0; j < m; j++) {
    const along = (j + 0.5 - m / 2) * RACK,
      off = b.n / 2 + WALL;
    if (Math.abs(along) < 0.13) continue;
    out.push({ x: b.x + b.n / 2 + c * along + s * off, z: b.y + b.n / 2 - s * along + c * off, a: f - Math.PI / 2 });
  }
  return out;
}

interface Berth {
  b: number;
  k: number;
  /** Parked the other way round, as whoever comes from the other side does. */
  back: boolean;
}
export class Kerb {
  private berths = new Map<number, Berth>();
  private taken = new Map<number, (number | undefined)[]>();
  private places = new Map<number, Stand[]>();
  /** Streets or buildings changed, or a new list came: places are measured again, and those of the vanished are free. */
  survey() {
    this.places.clear();
    for (const key of [...this.berths.keys()]) if (!S.rest.has(key)) this.free(key);
  }
  reset() {
    for (const m of [this.berths, this.taken, this.places]) m.clear();
  }
  private row = (b: number, kind: number) => b * 2 + (kind === 1 ? 0 : 1);
  private at(b: number, kind: number): Stand[] {
    const r = this.row(b, kind);
    let l = this.places.get(r);
    if (!l) {
      const q = S.buildings.get(b);
      l = q ? (kind !== 1 ? rackPlaces(q) : BAYS[q.type] ? bayPlaces(q) : carPlaces(q)) : [];
      this.places.set(r, l);
    }
    return l;
  }
  free(key: number) {
    const o = this.berths.get(key);
    if (!o) return;
    this.berths.delete(key);
    const l = this.taken.get(this.row(o.b, kindOf(key)));
    if (l?.[o.k] === key) l[o.k] = undefined;
  }
  /** Finds this vehicle a place at a building, and keeps it. Null: no room outside, it is in the garage. */
  seat(key: number, b: number): Stand | null {
    const kind = kindOf(key),
      l = this.at(b, kind);
    let o = this.berths.get(key);
    if (o && (o.b !== b || o.k >= l.length)) {
      this.free(key);
      o = undefined;
    }
    if (!o) {
      if (!l.length) return null;
      const r = this.row(b, kind);
      let t = this.taken.get(r);
      if (!t) this.taken.set(r, (t = []));
      // Not all from the same end: the first free place after one's own habit.
      const h = Math.abs(key * 7919) % l.length;
      let k = -1;
      for (let q = 0; q < l.length && k < 0; q++) if (t[(h + q) % l.length] === undefined) k = (h + q) % l.length;
      if (k < 0) return null;
      t[k] = key;
      o = { b, k, back: false };
      this.berths.set(key, o);
    }
    const p = l[o.k];
    return o.back ? { ...p, a: p.a + Math.PI } : p;
  }
  /** Turns the vehicle the way it came. */
  turn(key: number, a: number) {
    const o = this.berths.get(key),
      p = o && this.at(o.b, kindOf(key))[o.k];
    if (o && p) o.back = Math.cos(p.a - a) < 0;
  }
  /** The two ends of a trip on wheels, chosen when it starts and kept until it is over. */
  ends(j: Journey): { from: Stand | null; to: Stand | null } {
    if (!j.ends && j.r) {
      const spot = (b?: number) => (b ? (this.at(b, 3)[j.i % Math.max(1, this.at(b, 3).length)] ?? null) : null);
      j.ends = { from: spot(j.f), to: spot(j.t) };
    } else if (!j.ends) {
      const key = keyOf(j.i, j.m),
        from = j.f ? this.seat(key, j.f) : null;
      this.free(key);
      // Whoever drives a car that is not theirs, a taxi, goes into the garage.
      j.ends = { from, to: j.t && S.rest.has(key) ? this.seat(key, j.t) : null };
    }
    return j.ends;
  }
  /** Where a vehicle stands now. Undefined while it is on the road, null in a garage. */
  where(key: number, b: number): Stand | null | undefined {
    const kind = kindOf(key),
      j = key < 0 ? undefined : S.trips.get(key >> 3);
    if (j?.m === kind && !j.r) {
      if (inside(j)) return j.f ? this.seat(key, j.f) : null;
      return j.rest ? (j.t ? this.seat(key, j.t) : null) : undefined;
    }
    // The next errand is by car: it still waits where that one starts.
    if (j?.next?.m === kind && !j.next.r) return j.next.f ? this.seat(key, j.next.f) : null;
    return this.seat(key, b);
  }
}
export const stands = new Kerb();
