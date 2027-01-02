/**
 * Where one cannot stand. Every building is cut at the height of a person, from the very model on screen: walls, bins,
 * parapets, signs on the pavement. Whoever is about to be drawn there steps aside, so that nobody goes through anything.
 */
import { type BuildingDTO, idx, inMap } from '@mandat/shared';
import * as T from 'three';
import { S } from '../state.ts';
import type { Shape } from './openings.ts';

/** Samples per cell: one every 58 cm. */
const FINE = 24,
  /** And one every 16 cm where somebody is about to touch: a clipped hedge is not a wall a metre thick. */
  SHARP = 88,
  /** Squares of a plan drawn for vehicles: twenty-nine centimetres. */
  NARROW = 48;
/** A plan that misses nothing thin, for whoever draws ways between what stands there. */
export const survey = (q: Shape, heights: readonly number[]) => blunt(slice(q, heights, SHARP)) ?? slice(q, heights);
/** Heights of the cuts above the plot, in cells: knee and chest. */
const CUTS = [0.055, 0.1] as const;

/** Where a plot is cut to know what bars the way of a car: hub, bumper, wing. */
export const BUMPER = [0.05, 0.055, 0.09, 0.1] as const;

export interface Cut {
  x: number;
  z: number;
  w: number;
  d: number;
  full: Uint8Array;
  /** Samples per cell, when they are not the usual ones. */
  grain?: number;
}
/**
 * Plan of a model cut at these heights. Closed shapes face outwards: along a line, each wall going in adds one and each
 * wall coming out takes one away, however many of them overlap.
 */
export function slice(q: Shape, heights: readonly number[], grain = FINE): Cut | null {
  const p = q.geo.getAttribute('position'),
    ix = q.geo.index,
    [a, b, c] = [new T.Vector3(), new T.Vector3(), new T.Vector3()],
    walls: number[][] = [];
  let [x0, z0, x1, z1] = [1e9, 1e9, -1e9, -1e9];
  const [low, high] = [Math.min(...heights), Math.max(...heights)];
  for (let t = q.from; t < q.to; t++) {
    [a, b, c].forEach((v, k) => {
      v.fromBufferAttribute(p, ix ? ix.getX(t * 3 + k) : t * 3 + k);
      if (q.at) v.applyMatrix4(q.at);
    });
    if (Math.max(a.y, b.y, c.y) < low || Math.min(a.y, b.y, c.y) > high) continue;
    walls.push([a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z]);
    x0 = Math.min(x0, a.x, b.x, c.x);
    z0 = Math.min(z0, a.z, b.z, c.z);
    x1 = Math.max(x1, a.x, b.x, c.x);
    z1 = Math.max(z1, a.z, b.z, c.z);
  }
  if (!walls.length) return null;
  const w = Math.ceil((x1 - x0) * grain) + 1,
    d = Math.ceil((z1 - z0) * grain) + 1;
  if (w * d > (grain === SHARP ? 2e6 : 4e5)) return null;
  const full = new Uint8Array(w * d);
  for (const y of heights) {
    const rows: [number, number][][] = Array.from({ length: d }, () => []);
    for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of walls) {
      if ((ay > y && by > y && cy > y) || (ay < y && by < y && cy < y)) continue;
      const area = (by - ay) * (cz - az) - (cy - ay) * (bz - az);
      if (Math.abs(area) < 1e-12) continue;
      // A hair off the grid: walls often stand exactly on it.
      const from = Math.max(0, Math.ceil((Math.min(az, bz, cz) - z0) * grain - 0.37)),
        to = Math.min(d - 1, Math.floor((Math.max(az, bz, cz) - z0) * grain - 0.37));
      for (let j = from; j <= to; j++) {
        const z = z0 + (j + 0.37) / grain,
          u = ((y - ay) * (cz - az) - (cy - ay) * (z - az)) / area,
          v = ((by - ay) * (z - az) - (y - ay) * (bz - az)) / area;
        if (u >= 0 && v >= 0 && u + v <= 1) rows[j].push([ax + u * (bx - ax) + v * (cx - ax), Math.sign(area)]);
      }
    }
    rows.forEach((l, j) => {
      l.sort((m, n) => m[0] - n[0]);
      // Each wall that comes out closes the last one that went in. A lone leaf, or a hull without a bottom, closes
      // nothing: it is no wall across the whole plot.
      const open: number[] = [];
      for (const [x, way] of l) {
        if (way < 0) open.push(x);
        else if (open.length) {
          const s = Math.max(0, Math.floor((open.pop()! - x0) * grain)),
            e = Math.min(w - 1, Math.floor((x - x0) * grain));
          for (let i = s; i <= e; i++) full[j * w + i] = 1;
        }
      }
    });
  }
  return { x: x0, z: z0, w, d, full, grain };
}
/** The rough plan of a sharp one, where a square counts as soon as anything stands in it: a bollard, a lamp post. */
export function blunt(q: Cut | null): Cut | null {
  if (!q) return null;
  const k = NARROW / (q.grain ?? FINE),
    [w, d] = [Math.ceil(q.w * k) + 1, Math.ceil(q.d * k) + 1],
    full = new Uint8Array(w * d);
  for (let j = 0; j < q.d; j++)
    for (let i = 0; i < q.w; i++) if (q.full[j * q.w + i]) full[Math.floor(j * k) * w + Math.floor(i * k)] = 1;
  return { x: q.x, z: q.z, w, d, full, grain: NARROW };
}
export const within = (q: Cut, x: number, z: number) => {
  const i = Math.floor((x - q.x) * (q.grain ?? FINE)),
    j = Math.floor((z - q.z) * (q.grain ?? FINE));
  return i >= 0 && j >= 0 && i < q.w && j < q.d && q.full[j * q.w + i] === 1;
};

// --- Ways between the walls ---------------------------------------------------------------------
type P = [number, number];
/** Free samples kept around the plan, so that one can also walk around the building. */
const EDGE = 5;
/** What a step costs: straight, slanted, more when it brushes a wall, and a great deal through one. */
const [STRAIGHT, SLANT, BRUSH, THROUGH] = [5, 7, 9, 900];
/** Can one walk straight from `a` to `b`? Shoulders count, except `ease` cells from the end: one sits against a table. */
export function clear(q: Cut, a: P, b: P, ease = 0): boolean {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]],
    L = Math.hypot(dx, dz),
    m = Math.ceil((L * FINE) / 0.4);
  if (!m) return true;
  const [ux, uz] = [(dz / L) * 0.022, (-dx / L) * 0.022];
  for (let i = 0; i <= m; i++) {
    if (L * (1 - i / m) < ease) break;
    const [x, z] = [a[0] + (dx * i) / m, a[1] + (dz * i) / m];
    if (within(q, x + ux, z + uz) || within(q, x - ux, z - uz)) return false;
  }
  return true;
}
/**
 * Shortest way on foot from `a` to `b` around whatever stands on this plan: doors, gaps between two benches, corridors.
 * Corners only, without the starting point. Whoever starts or ends inside something, on a seat, leaves it the short way.
 */
export function route(q: Cut, a: P, b: P): P[] {
  if (clear(q, a, b, 0.06)) return [b];
  const w = q.w + EDGE * 2,
    d = q.d + EDGE * 2,
    cell = (p: P) =>
      Math.min(d - 1, Math.max(0, Math.floor((p[1] - q.z) * FINE) + EDGE)) * w +
      Math.min(w - 1, Math.max(0, Math.floor((p[0] - q.x) * FINE) + EDGE)),
    spot = (i: number): P => [q.x + ((i % w) - EDGE + 0.5) / FINE, q.z + (Math.floor(i / w) - EDGE + 0.5) / FINE],
    full = (x: number, z: number) => x >= 0 && z >= 0 && x < q.w && z < q.d && q.full[z * q.w + x] === 1,
    toll = (i: number) => {
      const [x, z] = [(i % w) - EDGE, Math.floor(i / w) - EDGE];
      if (full(x, z)) return THROUGH;
      return full(x + 1, z) || full(x - 1, z) || full(x, z + 1) || full(x, z - 1) ? BRUSH : 0;
    },
    [from, to] = [cell(a), cell(b)],
    cost = new Int32Array(w * d).fill(1e9),
    back = new Int32Array(w * d).fill(-1),
    done = new Uint8Array(w * d),
    // What is left at best: the search leans towards the goal.
    left = (i: number) => {
      const [x, z] = [Math.abs((i % w) - (to % w)), Math.abs(Math.floor(i / w) - Math.floor(to / w))];
      return STRAIGHT * Math.max(x, z) + (SLANT - STRAIGHT) * Math.min(x, z);
    },
    // A heap of cells, cheapest on top.
    heap: number[] = [from],
    rank: number[] = [0];
  cost[from] = 0;
  while (heap.length) {
    const i = heap[0],
      c = cost[i],
      [li, lc] = [heap.pop()!, rank.pop()!];
    if (heap.length) {
      let k = 0;
      for (;;) {
        let s = k * 2 + 1;
        if (s >= heap.length) break;
        if (s + 1 < heap.length && rank[s + 1] < rank[s]) s++;
        if (rank[s] >= lc) break;
        [heap[k], rank[k]] = [heap[s], rank[s]];
        k = s;
      }
      [heap[k], rank[k]] = [li, lc];
    }
    if (i === to) break;
    if (done[i]) continue;
    done[i] = 1;
    const x = i % w,
      z = Math.floor(i / w);
    for (let v = -1; v <= 1; v++)
      for (let u = -1; u <= 1; u++) {
        if ((!u && !v) || x + u < 0 || z + v < 0 || x + u >= w || z + v >= d) continue;
        const j = i + v * w + u;
        // No slipping between two corners that touch.
        const n = c + (u && v ? SLANT + Math.max(toll(i + u), toll(i + v * w)) : STRAIGHT) + toll(j);
        if (n >= cost[j]) continue;
        cost[j] = n;
        back[j] = i;
        const f = n + left(j);
        let k = heap.length;
        while (k > 0 && rank[(k - 1) >> 1] > f) {
          [heap[k], rank[k]] = [heap[(k - 1) >> 1], rank[(k - 1) >> 1]];
          k = (k - 1) >> 1;
        }
        [heap[k], rank[k]] = [j, f];
      }
  }
  const all: P[] = [b];
  for (let i = back[to]; i >= 0 && i !== from; i = back[i]) all.push(spot(i));
  all.push(a);
  all.reverse();
  // Only the turns that matter: as far as one sees, one walks straight.
  const out: P[] = [];
  for (let i = 0; i < all.length - 1; ) {
    let k = all.length - 1;
    while (k > i + 1 && !clear(q, all[i], all[k], k === all.length - 1 ? 0.06 : 0)) k--;
    out.push(all[k]);
    i = k;
  }
  return out;
}

export class Walls {
  private cuts = new Map<
    number,
    { geo: T.BufferGeometry; from: number; y: number; cut: Cut | null; sharp?: Cut | null; at: number }
  >();
  /** Plans drawn since the last picture: a new district is measured over several of them. */
  private spent = 0;
  private frame = 0;
  constructor(
    private shape: (id: number) => Shape | null,
    private base: (b: BuildingDTO) => number,
  ) {}
  begin() {
    this.spent = 0;
    this.frame++;
  }
  private cut(id: number, sure = false): Cut | null {
    const b = S.buildings.get(id);
    if (!b) return null;
    const had = this.cuts.get(id);
    // Finding the model again costs something: once a second is enough to notice works or a new floor.
    if (had && !sure && (this.spent > 3 || this.frame - had.at < 40 + (id % 20))) return had.cut;
    const q = this.shape(id);
    if (!q) return null;
    // Measured from where the walls stand on the picture: the ground under them may just have been levelled, and a cut
    // at the wrong height runs through the lawn.
    const y = q.y ?? this.base(b);
    if (had && had.geo === q.geo && had.from === q.from && Math.abs(had.y - y) < 0.004) {
      had.at = this.frame;
      return had.cut;
    }
    if (this.spent > 3 && !sure) return null;
    this.spent++;
    if (this.cuts.size > 900) this.cuts.clear();
    const cut = slice(
      q,
      CUTS.map((h) => y + h),
    );
    this.cuts.set(id, { geo: q.geo, from: q.from, y, cut, at: this.frame });
    return cut;
  }
  /** The way between two places of a plot, or null while its plan is not drawn yet. Costly: once per walk. */
  way(id: number, a: P, b: P): P[] | null {
    const q = this.cut(id);
    return q ? route(q, a, b) : null;
  }
  /** Nothing between two people of the same plot? */
  sees(id: number, a: P, b: P): boolean {
    const q = this.cut(id);
    return !q || clear(q, a, b, 0.06);
  }
  /**
   * Is there something built here? For what will stay for hours, a bicycle against a wall: the answer never comes from a
   * plan that is still to be drawn. Null: the building itself is not on the picture yet.
   */
  sure(x: number, z: number): boolean | null {
    let known = true;
    for (const id of this.around(x, z)) {
      const q = this.cut(id, true);
      if (q && within(q, x, z)) return true;
      if (!q && !this.cuts.has(id)) known = false;
    }
    return known ? false : null;
  }
  private around(x: number, z: number): Set<number> {
    const l = new Set<number>();
    for (const [a, b] of AROUND) {
      const [X, Z] = [Math.floor(x + a), Math.floor(z + b)],
        id = inMap(X, Z) ? S.at[idx(X, Z)] : 0;
      if (id) l.add(id);
    }
    return l;
  }
  /** Is there something built here? Awnings and signs reach over the pavement: the neighbours are asked too. */
  solid(x: number, z: number, sure = false): boolean {
    let last = 0;
    for (const [a, b] of AROUND) {
      const X = Math.floor(x + a),
        Z = Math.floor(z + b),
        id = inMap(X, Z) ? S.at[idx(X, Z)] : 0;
      if (!id || id === last) continue;
      last = id;
      const q = this.cut(id);
      if (q && within(q, x, z) && this.touches(id, x, z, sure)) return true;
    }
    return false;
  }
  /** Looked at closely: is it the wall itself, or only the square it stands in? */
  private touches(id: number, x: number, z: number, sure: boolean): boolean {
    const had = this.cuts.get(id);
    if (!had) return true;
    if (had.sharp === undefined) {
      // Not everything at once: until its turn comes, the rough plan says it all.
      if (this.spent > 3 && !sure) return true;
      const q = this.shape(id);
      if (!q || q.geo !== had.geo || q.from !== had.from) return true;
      this.spent++;
      had.sharp = slice(
        q,
        CUTS.map((h) => had.y + h),
        SHARP,
      );
    }
    return !had.sharp || within(had.sharp, x, z);
  }
  /** The closest place where one can stand with `r` of room around, or null when there is none within reach. */
  aside(x: number, z: number, r = 0.035, reach = 0.5): [number, number] | null {
    const ok = (X: number, Z: number) =>
      !this.solid(X, Z) &&
      !this.solid(X + r, Z) &&
      !this.solid(X - r, Z) &&
      !this.solid(X, Z + r) &&
      !this.solid(X, Z - r);
    if (ok(x, z)) return [x, z];
    for (let d = 0.04; d <= reach; d += 0.045)
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2,
          [s, c] = [Math.sin(a), Math.cos(a)];
        if (!ok(x + s * d, z + c * d)) continue;
        // Back towards the wall as far as it goes: whoever walks along it slides instead of jumping.
        let [near, far] = [d - 0.045, d];
        for (let q = 0; q < 4; q++) {
          const m = (near + far) / 2;
          if (ok(x + s * m, z + c * m)) far = m;
          else near = m;
        }
        return [x + s * far, z + c * far];
      }
    return null;
  }
}
const AROUND = [
  [0, 0],
  [0.25, 0],
  [-0.25, 0],
  [0, 0.25],
  [0, -0.25],
];
