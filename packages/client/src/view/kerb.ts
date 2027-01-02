/**
 * Where things on wheels rest. Every car and every bicycle belongs to somebody, or to the town, and stands somewhere at
 * all times: along the kerb in front of the building where its owner went, or in the garage of that building when the
 * street is full. Nothing appears or shrinks: a trip starts from the very place where the last one ended.
 */

import {
  type BuildingDTO,
  CELLS,
  cx,
  cy,
  frontOf,
  HIGHWAY,
  idx,
  inMap,
  isGreen,
  MAP,
  nextNode,
  STROLL_IN,
} from '@mandat/shared';
import { S } from '../state.ts';
import { flight, GATES } from './access.ts';
import { length } from './bends.ts';
import { inside, type Journey, keyOf, kindOf } from './journeys.ts';

export { keyOf, kindOf, ownerOf } from './journeys.ts';

import { drives, LORRY, lanes } from './lanes.ts';
import { BAYS, tailRoom, wayIn } from './lots.ts';
import type { Yard } from './models.ts';
import { facing } from './traffic.ts';

/** Place and heading of a vehicle at rest. */
export interface Stand {
  /** In a yard: too tight for a lorry. */
  light?: true;
  x: number;
  z: number;
  a: number;
  /** Height above the base of the building, in a car park with floors. */
  y?: number;
  /** The garage it goes into: the building, and where its shutter is. */
  shed?: { id: number; x: number; z: number; a: number };
  /** Corners of the way from the street to this place, when one does not simply pull up along the kerb. */
  via?: [number, number][];
  /** How far its tail may swing past the bay when it backs out, in cells. */
  tail?: number;
  /** Round the corner from the front door: for the neighbours who face that street, whose way does not cut the corner. */
  side?: true;
}
/**
 * Across half a street, from its middle, in cells: the lane of the cars, that of the bicycles, the cars parked with two
 * wheels on the pavement, those who walk, and the bicycles against the wall. The widths of the models add up: whoever
 * changes one of them checks that nobody drives through a wing any more (kerb.test.ts).
 */
export const ACROSS = { car: 0.115, bike: 0.168, parked: 0.286, walk: 0.402 };
const SIDE = ACROSS.parked,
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
/** The edge of a square turned to the nearest street, when none runs along it: people come over the grass. */
function across(b: BuildingDTO) {
  const m = b.n / 2,
    [X, Z] = [b.x + m, b.y + m];
  let best = 99,
    a = 0;
  for (let j = -STROLL_IN; j < b.n + STROLL_IN; j++)
    for (let i = -STROLL_IN; i < b.n + STROLL_IN; i++) {
      if (!inMap(b.x + i, b.y + j) || !S.road[idx(b.x + i, b.y + j)]) continue;
      const [u, w] = [b.x + i + 0.5 - X, b.y + j + 0.5 - Z],
        d = Math.hypot(u, w);
      if (d < best) [best, a] = [d, Math.atan2(u, w)];
    }
  // By the gate in the middle of a side.
  a = (Math.round(a / (Math.PI / 2)) * Math.PI) / 2;
  return best < 99 ? { x: X + Math.sin(a) * (m - 0.05), z: Z + Math.cos(a) * (m - 0.05), a } : null;
}
/** Middle of the front, just behind the door. */
export function doorOf(b: BuildingDTO) {
  const far = isGreen(b.type) && frontOf(S.road, b.x, b.y, b.n) < 0 ? across(b) : null;
  if (far) return far;
  const f = facing(b, b.n),
    d = b.n / 2 - 0.05,
    // Some have their gate at a corner.
    g = GATES[b.type]?.gate ?? 0;
  return {
    x: b.x + b.n / 2 + Math.sin(f) * d + Math.cos(f) * g,
    z: b.y + b.n / 2 + Math.cos(f) * d - Math.sin(f) * g,
    a: f,
  };
}
/** Is this spot on the stairs of the metro? `near`: room to leave around them. */
function onStairs(b: BuildingDTO, x: number, z: number, near: number) {
  for (const r of S.cities[b.city]?.routes ?? [])
    if (r.k === 'metro')
      for (const i of r.stops) if (Math.abs(cx(i) + 0.5 - x) + Math.abs(cy(i) + 0.5 - z) < near) return true;
  return false;
}
/** Height of a plot above the street, at a place of the plot. Set by whoever knows the ground. */
export const relief = {
  drop: (_b: BuildingDTO, _x: number, _z: number): number => 0,
  /** Level of the yard, where its own vehicles stand. */
  floor: (_b: BuildingDTO): number => 0,
};
/** Do the steps up to the door run along the wall here? See access.ts. */
function onSteps(b: BuildingDTO, along: number) {
  const f = flight(b.type, b.n, (x, z) => relief.drop(b, x, z));
  if (!f) return false;
  const [from, to] = f.along ? [f.gate - 0.09, f.gate + 0.09 + f.n * 0.02] : [f.gate - 0.16, f.gate + 0.16];
  return along > from - 0.1 && along < to + 0.1;
}
/** Streets with tram rails: they run along the kerb, so nobody parks there. */
let laid: { of: unknown; cells: Set<number> } = { of: null, cells: new Set() };
function tramway(): Set<number> {
  if (laid.of !== S.lines) laid = { of: S.lines, cells: new Set(S.lines.flatMap((l) => (l.k === 'tram' ? l.p : []))) };
  return laid.cells;
}
/** Way in of a ramp: as wide as a gate for one car. */
const SLOPE = 0.22;
/** Every gap in the front of a building that vehicles go through: middle and width. */
function gaps(b: BuildingDTO): [number, number][] {
  const y = yards.get(b.id);
  return [
    ...(y?.mouth ? [[y.mouth[0], y.mouth[1]] as [number, number]] : []),
    ...(y?.under ? [[y.under[0], SLOPE] as [number, number]] : []),
  ];
}
/** The ramp down to the car park of a building, when a street runs past it. */
function slope(b: BuildingDTO): [number, number, number] | null {
  const u = yards.get(b.id)?.under;
  if (!u) return null;
  const [x, z] = placed(b, u[0], b.n / 2 + 0.5);
  return flat(Math.floor(x), Math.floor(z)) ? [u[0], SLOPE, u[1]] : null;
}
/** Places along the kerbs of a building: only where the street runs straight past it, never on a crossing. */
export function carPlaces(b: BuildingDTO): Stand[] {
  const out: Stand[] = [],
    shut = gaps(b);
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
      if (onStairs(b, x, z, 0.8) || tramway().has(idx(X, Z))) continue;
      // Nobody parks across a gate.
      if (f === facing(b, b.n) && shut.some(([u, w]) => Math.abs(along - u) < w / 2 + 0.2)) continue;
      // One drives on the right: the kerb is on the right hand too.
      out.push({ x, z, a: f - Math.PI / 2, ...(f !== facing(b, b.n) && { side: true as const }) });
    }
  }
  return out;
}
/** Marked bays of a car park. */
export function bayPlaces(b: BuildingDTO): Stand[] {
  const f = facing(b, b.n),
    [s, c] = [Math.sin(f), Math.cos(f)];
  return BAYS[b.type].map((q, i) => ({
    via: wayIn(b.type, q).map(([x, z]) => placed(b, x, z)),
    x: b.x + b.n / 2 + q.x * c + q.z * s,
    z: b.y + b.n / 2 - q.x * s + q.z * c,
    a: f + (i % 3 ? 0 : Math.PI),
    y: q.y,
    tail: tailRoom(b.type, q),
  }));
}
/** From the plot of a building to the map. */
export function placed(b: BuildingDTO, x: number, z: number): [number, number] {
  const f = facing(b, b.n),
    [s, c] = [Math.sin(f), Math.cos(f)];
  return [b.x + b.n / 2 + x * c + z * s, b.y + b.n / 2 - x * s + z * c];
}
/** Yard of each building on show, as its model draws it. */
export const yards = new Map<number, Yard>();
/** The yard of a building, when a street runs past its gate: nobody drives over the grass to get there. */
export function gateway(b: BuildingDTO): Yard | undefined {
  const y = yards.get(b.id);
  if (!y?.mouth) return y;
  const [x, z] = placed(b, y.mouth[0], b.n / 2 + 0.5),
    [X, Z] = [Math.floor(x), Math.floor(z)];
  return inMap(X, Z) && S.road[idx(X, Z)] ? y : undefined;
}
/** Does the street turn here? */
function elbow(x: number, z: number) {
  const [X, Z] = [Math.floor(x), Math.floor(z)];
  return inMap(X, Z) && !!S.road[idx(X, Z)] && (flat(X - 1, Z) || flat(X + 1, Z)) && (flat(X, Z - 1) || flat(X, Z + 1));
}
/** Does a plot open on this corner of a street? Whoever turns in there needs all of it: no lamp post on the pavement. */
export function opened(x: number, z: number): boolean {
  for (const [u, v] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const q = inMap(x + u, z + v) ? S.buildings.get(S.at[idx(x + u, z + v)]) : undefined;
    if (!q) continue;
    const f = facing(q, q.n);
    if (Math.round(Math.sin(f)) === -u && Math.round(Math.cos(f)) === -v) return true;
  }
  return false;
}
/** Does something that stands here, in the street, bar the way in and out of a yard or a garage? */
export function bars(x: number, z: number): boolean {
  for (const [a, b] of [
    [0.3, 0],
    [-0.3, 0],
    [0, 0.3],
    [0, -0.3],
  ]) {
    const [X, Z] = [Math.floor(x + a), Math.floor(z + b)],
      q = inMap(X, Z) ? S.buildings.get(S.at[idx(X, Z)]) : undefined,
      m = q && gateway(q)?.mouth,
      r = q && slope(q);
    if (r) {
      const [u, v] = placed(q, r[0], q.n / 2 + 0.1);
      if (Math.hypot(u - x, v - z) < r[1] / 2 + 0.06) return true;
    }
    if (!m) {
      // At the elbow of a street, whoever pulls up at a door in the corner cuts it short.
      const g = q && elbow(x, z) && gateOf(q);
      if (g && Math.hypot(g.x - x, g.z - z) < 0.45) return true;
      continue;
    }
    const [u, v] = placed(q, m[0], q.n / 2 + 0.1);
    if (Math.hypot(u - x, v - z) < m[1] / 2 + 0.06) return true;
    // Some bays open on the street beside the gate.
    for (const p of yardPlaces(q)) {
      const [X0, Z0] = p.via?.[0] ?? [p.x, p.z],
        [X1, Z1] = p.via?.[1] ?? [p.x, p.z];
      if (apart({ x, z }, [X0, Z0], [X1, Z1]) < 0.18) return true;
    }
  }
  return false;
}
/** Bays marked in the yard of a supermarket, a factory, an estate of flats. */
export function yardPlaces(b: BuildingDTO): Stand[] {
  const y = gateway(b);
  if (!y?.mouth) return [];
  const f = facing(b, b.n),
    q = y.ways ? null : (y.plan?.() ?? null),
    ways = (y.ways ??= lanes(y, q, b.n / 2)),
    heavy = (y.heavy ??= ways.map((w, k) => !!w && drives(q, w, y.bays[k], b.n / 2, LORRY)));
  return y.bays.flatMap(([X, Z, a], k) => {
    const way = ways[k];
    // Walled in: nobody parks where no car can go.
    if (!way) return [];
    const [x, z] = placed(b, X, Z);
    return [
      {
        x,
        z,
        a: f + a,
        y: 0.03,
        via: way.map(([u, v]) => placed(b, u, v)),
        ...(!heavy[k] && { light: true as const }),
      },
    ];
  });
}
/** Width of a gate a lorry goes through, and room it needs beyond to stand clear of the street. */
const WIDE_GATE = 0.24;
/**
 * May a lorry enter this yard? Not the drive of a house, nor the back of a shop fourteen metres wide, nor a site where walls
 * are going up: it unloads along the kerb.
 */
export function roomy(b: BuildingDTO): boolean {
  const m = gateway(b)?.mouth;
  return !!m && b.n > 1 && m[1] >= WIDE_GATE && b.st !== 1 && !b.site;
}
/**
 * Where a car goes when every place is taken: in through the gate of the yard and out of sight. Without a gate it stays
 * at the kerb: nobody drives across a park or through the doors of a cinema.
 */
export function gateOf(b: BuildingDTO, lorry = false): Stand {
  const yard = gateway(b),
    // Cars go under the building when they can; lorries keep to the yard.
    m = (!lorry && slope(b)) || (yard?.wall || (lorry && !roomy(b)) ? null : yard?.mouth);
  if (!m) {
    const d = doorOf(b),
      out = 0.55 - SIDE,
      [s, c] = [Math.sin(d.a), Math.cos(d.a)],
      // A door between two cells, with a street that starts in front of one of them only: one pulls up on that side.
      runs = (u: number) => flat(Math.floor(d.x + s * 0.55 + c * u), Math.floor(d.z + c * 0.55 - s * u)),
      on = runs(0.3) === runs(-0.3) ? 0 : runs(0.3) ? 0.5 : -0.5;
    return { x: d.x + s * out + c * on, z: d.z + c * out - s * on, a: d.a - Math.PI / 2 };
  }
  const [x, z] = placed(b, m[0], m[2] - 0.15),
    a = facing(b, b.n),
    [X, Z] = placed(b, m[0], m[2]);
  return {
    x,
    z,
    a,
    ...(yard?.shutter && { shed: { id: b.id, x: X, z: Z, a } }),
    via: [placed(b, m[0], b.n / 2 + 0.24)],
  };
}
export function rackPlaces(b: BuildingDTO): Stand[] {
  const out: Stand[] = [],
    f = facing(b, b.n),
    [s, c] = [Math.sin(f), Math.cos(f)],
    m = Math.floor((b.n - 0.1) / RACK),
    open = gaps(b),
    /** Does a street run past this spot of the front? */
    runs = (u: number) =>
      flat(
        Math.floor(b.x + b.n / 2 + c * u + s * (b.n / 2 + 0.5)),
        Math.floor(b.y + b.n / 2 - s * u + c * (b.n / 2 + 0.5)),
      ),
    some = Array.from({ length: b.n }, (_, k) => k + 0.5 - b.n / 2).some(runs);
  for (let j = 0; j < m; j++) {
    const along = (j + 0.5 - m / 2) * RACK,
      off = b.n / 2 + WALL;
    // Not in front of the door, nor where vehicles come out.
    if (Math.abs(along) < 0.13 || open.some(([u, w]) => Math.abs(along - u) < w / 2 + 0.1)) continue;
    // Nor in the yard of a neighbour, where the street only passes a part of the front.
    if (some && !runs(along)) continue;
    const x = b.x + b.n / 2 + c * along + s * off,
      z = b.y + b.n / 2 - s * along + c * off;
    if (onStairs(b, x, z, 0.95) || onSteps(b, along)) continue;
    // Over the kerb where no car can be parked, then along the pavement, past those who already lean there.
    // At the bottom of a dead end nobody parks, and the neighbour's fence is right there: straight across.
    const edge = Math.round(along / LONG) * LONG,
      gap = edge + (+runs(edge + 0.25) - +runs(edge - 0.25)) * 0.2,
      way = along < gap ? -1 : 1,
      at = (u: number, v: number): [number, number] => [
        b.x + b.n / 2 + c * u + s * (b.n / 2 + 0.5 - v),
        b.y + b.n / 2 - s * u + c * (b.n / 2 + 0.5 - v),
      ],
      // Between two bumpers, a lorry's included.
      up = gap + way * Math.min(0.006, Math.abs(along - gap));
    out.push({
      ...{ x, z, a: f - Math.PI / 2 },
      via: [
        at(up, ACROSS.bike),
        at(up, ACROSS.walk),
        at(along - way * Math.min(0.07, Math.abs(along - up)), ACROSS.walk),
      ],
    });
  }
  return out;
}

/** Room a bicycle leaves around a lamp post. */
const POST = 0.045;
/** Distance from a point to a segment. */
function apart(o: { x: number; z: number }, a: [number, number], b: [number, number]) {
  const [u, w] = [b[0] - a[0], b[1] - a[1]],
    t = Math.max(0, Math.min(1, ((o.x - a[0]) * u + (o.z - a[1]) * w) / (u * u + w * w || 1)));
  return Math.hypot(a[0] + u * t - o.x, a[1] + w * t - o.z);
}

const cellOf = (p: { x: number; z: number }) => idx(Math.floor(p.x), Math.floor(p.z));
/** The street one comes from to reach this place: in front of the gate, when there is one. */
const streetOf = (p: Stand) => cellOf(p.via ? { x: p.via[0][0], z: p.via[0][1] } : p);
/** Cells of street within `n` steps of one of them, closest first, each with the one it is reached from. */
function reach(start: number, n: number): Map<number, number> {
  const from = new Map([[start, -1]]);
  let edge = [start];
  for (let d = 0; d < n && edge.length; d++) {
    const next: number[] = [];
    for (const i of edge)
      for (let k = 0; k < 4; k++) {
        const j = nextNode(S, i, k);
        if (j < 0 || j >= CELLS || from.has(j) || S.road[j] === HIGHWAY) continue;
        from.set(j, i);
        next.push(j);
      }
    edge = next;
  }
  return from;
}
/** Every cell of a route given by its corners, bridges excepted. */
export function cells(p: number[]): number[] {
  const l = [p[0]];
  for (let k = 1; k < p.length; k++) {
    const [dx, dy] = [cx(p[k]) - cx(p[k - 1]), cy(p[k]) - cy(p[k - 1])],
      n = Math.max(Math.abs(dx), Math.abs(dy));
    for (let q = 1; q <= n; q++) l.push(p[k - 1] + (dx / n) * q + (dy / n) * q * MAP);
  }
  return l;
}
/** The same route, but ending in the street where one has found a place to park. */
export function rerouted(p: number[], cell: number): number[] {
  if (p[p.length - 1] === cell || !S.road[cell]) return p;
  // Whatever lies before the last bridge stays as it is.
  const deck = p.findLastIndex((n) => n >= CELLS);
  if (deck >= 0) return deck < p.length - 1 ? [...p.slice(0, deck + 1), ...rerouted(p.slice(deck + 1), cell)] : p;
  const l = cells(p);
  const at = l.lastIndexOf(cell);
  if (at >= 1 && l.length - at <= ROAM + 2) return l.slice(0, at + 1);
  const from = reach(l[l.length - 1], ROAM + 1);
  if (!from.has(cell)) return p;
  const more: number[] = [];
  for (let i = cell; i >= 0; i = from.get(i)!) more.unshift(i);
  // Nobody drives past the place, turns on the spot and comes back: what would be done twice is left out.
  let end = l.length;
  while (more.length > 1 && end > 2 && l[end - 2] === more[1]) {
    end--;
    more.shift();
  }
  return [...l.slice(0, end), ...more.slice(1)];
}
/** Longest way round a block, in cells. */
const BLOCK = 18;
/**
 * A lorry does not turn round between two parked cars: when the way starts behind it, it drives round the block and joins
 * the way further on. `a`: where its bonnet points. The same route when there is no way round.
 */
export function roundBlock(p: number[], a: number): number[] {
  const deck = p.findIndex((n) => n >= CELLS),
    l = cells(deck < 0 ? p : p.slice(0, deck)),
    [u, v] = [Math.round(Math.sin(a)), Math.round(Math.cos(a))];
  if (l.length < 2 || (cx(l[1]) - cx(l[0])) * u + (cy(l[1]) - cy(l[0])) * v >= 0) return p;
  const first = [0, 1, 2, 3].map((k) => nextNode(S, l[0], k)).find((n) => n === l[0] + u + v * MAP);
  if (first === undefined || first < 0) return p;
  const from = new Map([
      [l[0], -1],
      [first, l[0]],
    ]),
    joins = new Map(l.map((n, k) => [n, k]));
  let edge = [first];
  for (let d = 0; d < BLOCK && edge.length; d++) {
    const next: number[] = [];
    for (const i of edge) {
      const k = joins.get(i);
      // Joined the way it goes, not against it.
      if (k !== undefined && from.get(i) !== l[k + 1]) {
        const way: number[] = [];
        for (let n = i; n >= 0; n = from.get(n)!) way.unshift(n);
        return [...way, ...l.slice(k + 1), ...(deck < 0 ? [] : p.slice(deck))];
      }
      for (let w = 0; w < 4; w++) {
        const n = nextNode(S, i, w);
        if (n < 0 || n >= CELLS || from.has(n) || S.road[n] === HIGHWAY) continue;
        from.set(n, i);
        next.push(n);
      }
    }
    edge = next;
  }
  return p;
}
/** How far one looks for a place in other streets, in cells. */
const ROAM = 7;
/** How far one parks from where one goes, in cells along the street. */
const WALK = 3;
interface Berth {
  /** Where they go, and the building whose kerb they found: often the same. */
  to: number;
  b: number;
  k: number;
  /** Parked the other way round, as whoever comes from the other side does. */
  back: boolean;
}
export class Kerb {
  /** Nothing built at this place? Set by the view, which knows the models. Null: they are not on the picture yet. */
  clear: (x: number, z: number) => boolean | null = () => true;
  /** Lamp posts and signs around a point. Set by the view too. */
  posts: (x: number, z: number) => { x: number; z: number }[] = () => [];
  private shut: { x: number; z: number; a: number; half: number }[] = [];
  /** Stretches of kerb where nobody may stay for now: a trench, a crash, the place of a fire engine. */
  close(l: { x: number; z: number; a: number; half: number }[]) {
    this.shut = l;
  }
  /** Streets closed for a feast: cars were moved to the next ones before the stalls came. Null: none today. */
  feast: ((x: number, z: number) => boolean) | null = null;
  /** Is this place along such a stretch? Car parks and yards are never concerned. */
  private barred(p: Stand): boolean {
    if (p.y !== undefined) return false;
    if (this.feast?.(p.x, p.z)) return true;
    for (const o of this.shut) {
      const [x, z] = [p.x - o.x, p.z - o.z];
      if (Math.abs(x) > 1 || Math.abs(z) > 1) continue;
      const [s, c] = [Math.sin(o.a), Math.cos(o.a)];
      if (Math.abs(x * s + z * c) < o.half + 0.18 && Math.abs(x * c - z * s) < 0.19) return true;
    }
    return false;
  }
  private berths = new Map<number, Berth>();
  private taken = new Map<number, (number | undefined)[]>();
  private places = new Map<number, Stand[]>();
  /**
   * Those who found no room and went inside: they stay there until somebody takes them out, even when a place is free again.
   * Otherwise a bicycle would come out by itself.
   */
  private indoors = new Map<number, number>();
  /** Places whose car is pulling out. */
  private leaving = new Map<number, { r: number; k: number }>();
  /** Streets or buildings changed, or a new list came: places are measured again, and those of the vanished are free. */
  survey() {
    this.places.clear();
    for (const key of [...this.berths.keys()]) if (!S.rest.has(key)) this.free(key);
    for (const key of [...this.indoors.keys()]) if (!S.rest.has(key)) this.indoors.delete(key);
    for (const key of [...this.leaving.keys()]) if (!S.trips.has(key >> 3)) this.gone(key);
  }
  /** The ground of a building was drawn, or changed: its places are measured again. */
  ground(id: number, y: Yard | null) {
    const was = yards.get(id);
    if (!was && !y) return;
    const drawn = (q: Yard) => JSON.stringify([q.mouth, q.bays, q.wall, q.shutter, q.under]);
    if (was && y && drawn(was) === drawn(y)) {
      // The same yard, whose picture was made again: nobody moves, unless a wall came closer (see `recheck`).
      if (was !== y) yards.set(id, was.sig === y.sig ? { ...y, ways: was.ways, heavy: was.heavy } : y);
      return;
    }
    if (y) yards.set(id, y);
    else yards.delete(id);
    this.gates++;
    for (const r of [id * 2, id * 2 + 1]) {
      for (const key of this.taken.get(r) ?? []) if (key !== undefined && !this.leaving.has(key)) this.free(key);
      this.places.delete(r);
    }
    for (const [key, b] of this.indoors) if (b === id) this.indoors.delete(key);
  }
  /** Buildings drawn anew: a scaffold went up or came down, a floor was added. Their places are measured on the new walls. */
  private redrawn = new Set<number>();
  recheck(ids: Iterable<number>) {
    for (const id of ids)
      for (const r of [id * 2, id * 2 + 1])
        if (this.places.has(r)) this.redrawn.add(r);
        else this.redrawn.delete(r);
  }
  /** The new list of places of a building: whoever stands on one that is still there does not move. */
  private renew(r: number, was: Stand[], l: Stand[]) {
    const now = new Map(l.map((p, k) => [`${p.x.toFixed(3)} ${p.z.toFixed(3)}`, k])),
      old = this.taken.get(r) ?? [],
      row: (number | undefined)[] = [];
    this.taken.set(r, row);
    old.forEach((key, k) => {
      const p = was[k],
        to = key === undefined || !p ? undefined : now.get(`${p.x.toFixed(3)} ${p.z.toFixed(3)}`);
      if (key === undefined) return;
      const o = this.leaving.get(key),
        q = this.berths.get(key);
      if (to !== undefined) {
        row[to] = key;
        if (o?.r === r) o.k = to;
        if (q && this.row(q.b, kindOf(key)) === r) q.k = to;
      } else {
        if (o?.r === r) this.leaving.delete(key);
        if (q && this.row(q.b, kindOf(key)) === r) {
          // Whoever is reading this berth right now sees that it is gone.
          q.k = -1;
          this.berths.delete(key);
        }
      }
    });
  }
  reset() {
    this.redrawn.clear();
    for (const m of [this.berths, this.taken, this.places, this.leaving, this.indoors, this.unsure]) m.clear();
  }
  /** Lorries (5) share the bays of cars. */
  private row = (b: number, kind: number) => b * 2 + (kind === 1 || kind === 5 ? 0 : 1);
  private at(b: number, kind: number): Stand[] {
    const r = this.row(b, kind);
    let l = this.places.get(r);
    if (!l || this.redrawn.has(r)) {
      // The walls around are still being drawn: no need to measure them again at every picture.
      const lately = this.unsure.get(r);
      if (lately && performance.now() - lately.at < 400) {
        this.vague = true;
        return lately.l;
      }
      const was = l,
        q = S.buildings.get(b);
      this.vague = false;
      l = q
        ? kind !== 1 && kind !== 5
          ? this.open(rackPlaces(q))
          : BAYS[q.type]
            ? bayPlaces(q)
            : [...yardPlaces(q), ...carPlaces(q)]
        : [];
      // Whoever cannot see the wall yet does not lean a bicycle against it for good.
      if (!this.vague) {
        this.places.set(r, l);
        this.redrawn.delete(r);
        this.unsure.delete(r);
        if (was) this.renew(r, was, l);
      } else {
        this.unsure.set(r, { l: was ?? l, at: performance.now() });
        if (was) return was;
      }
    }
    return l;
  }
  /** Is this place, in a yard or along the kerb, one for such a vehicle? */
  private suits(b: number, kind: number, p: Stand): boolean {
    const q = S.buildings.get(b);
    return kind !== 5 || p.y === undefined || (!!q && !BAYS[q.type] && roomy(q) && !p.light);
  }
  /** Every place of a building for such a vehicle, taken or not: for the check of view/audit.ts. */
  every = (b: number, kind: number): readonly Stand[] => this.at(b, kind).filter((p) => this.suits(b, kind, p));
  private vague = false;
  /** Places looked for while some wall could not be seen yet, and when. */
  private unsure = new Map<number, { l: Stand[]; at: number }>();
  /** Changes with every gate that opens, moves or goes away: lamp posts keep clear of them. */
  gates = 0;
  /** Without the places where a wall, a parapet or a sign stands in the way: from wheel to wheel, handlebar included. */
  private open(l: Stand[]) {
    return l.filter((p) => {
      // Neither against a lamp post, nor through it on the way there.
      const way: [number, number][] = [
        ...(p.via ?? []),
        [p.x + Math.sin(p.a) * 0.08, p.z + Math.cos(p.a) * 0.08],
        [p.x - Math.sin(p.a) * 0.08, p.z - Math.cos(p.a) * 0.08],
      ];
      for (const o of this.posts(p.x, p.z))
        for (let i = 1; i < way.length; i++) if (apart(o, way[i - 1], way[i]) < POST) return false;
      const [s, c] = [Math.sin(p.a), Math.cos(p.a)];
      for (const d of [-0.078, -0.04, 0, 0.04, 0.078])
        for (const w of [-0.03, 0, 0.03]) {
          const free = this.clear(p.x + s * d + c * w, p.z + c * d - s * w);
          if (free === null) this.vague = true;
          else if (!free) return false;
        }
      return true;
    });
  }
  free(key: number) {
    this.indoors.delete(key);
    const o = this.berths.get(key);
    if (!o) return;
    this.berths.delete(key);
    const l = this.taken.get(this.row(o.b, kindOf(key)));
    if (l?.[o.k] === key) l[o.k] = undefined;
  }
  /** This vehicle has pulled out: its place is for the next one. */
  gone(key: number) {
    const o = this.leaving.get(key);
    if (!o) return;
    this.leaving.delete(key);
    const l = this.taken.get(o.r);
    if (l?.[o.k] === key) l[o.k] = undefined;
  }
  /** Finds this vehicle a place at a building, and keeps it. Null: no room outside, it is in the garage. */
  seat(key: number, b: number): Stand | null {
    const kind = kindOf(key),
      l = this.at(b, kind);
    let o = this.berths.get(key);
    const mine = o && this.at(o.b, kind)[o.k];
    if (o && (o.to !== b || !mine || this.barred(mine) || !this.suits(o.b, kind, mine))) {
      this.free(key);
      o = undefined;
    }
    if (!o) {
      if (this.indoors.get(key) === b) return null;
      // Not all from the same end: the first free place after one's own habit.
      const h = Math.abs(key * 7919),
        k = l.length ? this.vacant(b, kind, h, (p) => !p.side && this.suits(b, kind, p)) : -1,
        at = k >= 0 ? { b, k } : this.further(b, kind);
      if (!at) {
        // Not while the walls are still being drawn: the next picture may find it a place.
        if (!this.vague) this.indoors.set(key, b);
        return null;
      }
      this.indoors.delete(key);
      const r = this.row(at.b, kind),
        t = this.taken.get(r) ?? [];
      this.taken.set(r, t);
      t[at.k] = key;
      o = { to: b, ...at, back: false };
      this.berths.set(key, o);
    }
    const p = this.at(o.b, kind)[o.k];
    return o.back ? { ...p, a: p.a + Math.PI } : p;
  }
  /** First free place of a building from number `h` on, or -1. */
  private vacant(b: number, kind: number, h: number, ok: (p: Stand) => boolean = () => true): number {
    const l = this.at(b, kind),
      t = this.taken.get(this.row(b, kind));
    for (let q = 0; q < l.length; q++) {
      const k = (h + q) % l.length;
      if (t?.[k] === undefined && ok(l[k]) && !this.barred(l[k])) return k;
    }
    return -1;
  }
  /** Everything is taken in front: a place a little further along the same kerb. The rest is done on foot. */
  private further(id: number, kind: number): { b: number; k: number } | null {
    const b = S.buildings.get(id);
    // Whoever has a yard drives in there.
    if (!b) return null;
    // Bicycles: the next wall. Cars: the garage of the place, when it has one.
    if (kind === 3 || kind === 4) return this.around(b, kind);
    const yard = gateway(b);
    if ((kind !== 5 && slope(b)) || (yard?.mouth && !yard.wall && (kind !== 5 || roomy(b)))) return null;
    const f = facing(b, b.n),
      [s, c] = [Math.round(Math.sin(f)), Math.round(Math.cos(f))],
      // The kerb runs along (c, -s); `line` is what all its places share.
      mid = [b.x + b.n / 2, b.y + b.n / 2],
      line = (x: number, z: number) => x * s + z * c,
      kerb = line(mid[0], mid[1]) + b.n / 2 + 0.5 - SIDE;
    for (let d = 1; d <= WALK; d++)
      for (const way of [1, -1]) {
        const along = way * (b.n / 2 + d - 0.5),
          at = (off: number) => [
            Math.floor(mid[0] + c * along + s * (b.n / 2 + off)),
            Math.floor(mid[1] - s * along + c * (b.n / 2 + off)),
          ],
          [X, Z] = at(0.5),
          [U, V] = at(-0.5);
        if (!inMap(X, Z) || !inMap(U, V) || S.road[idx(X, Z)] !== 1) continue;
        const near = S.at[idx(U, V)];
        if (!near || near === id) continue;
        const k = this.vacant(
          near,
          kind,
          0,
          (p) =>
            p.y === undefined &&
            Math.abs(line(p.x, p.z) - kerb) < 0.02 &&
            Math.abs((p.x - mid[0]) * c - (p.z - mid[1]) * s) < b.n / 2 + WALK,
        );
        if (k >= 0) return { b: near, k };
      }
    return this.around(b, kind);
  }
  /** Not even there: one drives round the block, and takes the first free place in the streets close by. */
  private around(b: BuildingDTO, kind: number): { b: number; k: number } | null {
    const f = facing(b, b.n),
      start = idx(
        Math.floor(b.x + b.n / 2 + Math.sin(f) * (b.n / 2 + 0.5)),
        Math.floor(b.y + b.n / 2 + Math.cos(f) * (b.n / 2 + 0.5)),
      );
    if (!S.road[start]) return null;
    for (const [cell] of reach(start, ROAM))
      for (const [u, v] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const [X, Z] = [cx(cell) + u, cy(cell) + v],
          near = inMap(X, Z) ? S.at[idx(X, Z)] : 0;
        if (!near || near === b.id) continue;
        const k = this.vacant(near, kind, 0, (p) => p.y === undefined && streetOf(p) === cell);
        if (k >= 0) return { b: near, k };
      }
    return null;
  }
  /** Turns the vehicle the way it came. */
  turn(key: number, a: number) {
    const o = this.berths.get(key),
      p = o && this.at(o.b, kindOf(key))[o.k];
    if (o && p) o.back = Math.cos(p.a - a) < 0;
  }
  /** The two ends of a trip on wheels, chosen when it starts and kept until it is over. */
  ends(j: Journey): { from: Stand | null; to: Stand | null } {
    if (j.ends) return j.ends;
    // Fire engines, ambulances and patrols have their garage, not a place in the street.
    if (j.i < 0) return (j.ends = { from: null, to: null });
    let from: Stand | null, to: Stand | null;
    if (j.r) {
      // A hired bicycle too stops where nobody else's leans.
      const spot = (b?: number) => {
        const q = b ? S.buildings.get(b) : undefined,
          k = b ? this.vacant(b, 3, j.i) : -1,
          o = k >= 0 ? { b: b!, k } : q && this.around(q, 3);
        return o ? (this.at(o.b, 3)[o.k] ?? null) : null;
      };
      [from, to] = [spot(j.f), spot(j.t)];
    } else {
      const key = keyOf(j.i, j.m);
      from = j.f ? this.seat(key, j.f) : null;
      const o = this.berths.get(key);
      this.free(key);
      // Nobody else has the place before the car is really out of it.
      if (o && from) {
        const r = this.row(o.b, kindOf(key));
        this.gone(key);
        this.taken.get(r)![o.k] = key;
        this.leaving.set(key, { r, k: o.k });
      }
      // A lorry from beyond the map, a newcomer, a taxi: each of them has a place of its own, never the same spot for all.
      to = j.t ? this.seat(key, j.t) : null;
    }
    j.ends = { from, to };
    // The way starts and ends in the very streets where the car stands. On a slow machine the clock has already given a
    // new trip its first metres: nobody saw them, it starts from its place.
    const fresh = j.age < 3 && j.e < 0.02 + j.v * 1.4 * j.age;
    if (to && (fresh || j.e < j.L - 2)) j.p = rerouted(j.p, streetOf(to));
    if (from && fresh) {
      j.p = rerouted([...j.p].reverse(), streetOf(from)).reverse();
      if (j.m === 5 && !from.via) j.p = roundBlock(j.p, from.a);
      j.e = 0;
    }
    // Whoever is met halfway, on the first picture of a town, may stand too far from that street: no way in or out is drawn.
    j.afar = {
      from: !!from && j.p[0] !== streetOf(from),
      to: !!to && j.p[j.p.length - 1] !== streetOf(to),
    };
    j.L = length(j.p);
    return j.ends;
  }
  /** Where a vehicle stands now. Undefined while it is on the road, null in a garage. */
  where(key: number, b: number): Stand | null | undefined {
    const kind = kindOf(key),
      j = key < 0 ? undefined : S.trips.get(key >> 3);
    if (j?.m === kind && !j.r) {
      if (inside(j) || j.stuck) return j.f ? this.seat(key, j.f) : null;
      return j.rest ? (j.t ? this.seat(key, j.t) : null) : undefined;
    }
    // The next errand is by car: it still waits where that one starts.
    if (j?.next?.m === kind && !j.next.r) return j.next.f ? this.seat(key, j.next.f) : null;
    return this.seat(key, b);
  }
}
export const stands = new Kerb();
