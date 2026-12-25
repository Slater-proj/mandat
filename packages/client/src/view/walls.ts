/**
 * Where one cannot stand. Every building is cut at the height of a person, from the very model on screen: walls, bins,
 * parapets, signs on the pavement. Whoever is about to be drawn there steps aside, so that nobody goes through anything.
 */
import { type BuildingDTO, idx, inMap } from '@mandat/shared';
import * as T from 'three';
import { S } from '../state.ts';
import type { Shape } from './openings.ts';

/** Samples per cell: one every 58 cm. */
const FINE = 24;
/** Heights of the cuts above the plot, in cells: knee and chest. */
const CUTS = [0.055, 0.1] as const;

export interface Cut {
  x: number;
  z: number;
  w: number;
  d: number;
  full: Uint8Array;
}
/**
 * Plan of a model cut at these heights. Closed shapes face outwards: along a line, each wall going in adds one and each
 * wall coming out takes one away, however many of them overlap.
 */
export function slice(q: Shape, heights: readonly number[]): Cut | null {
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
  const w = Math.ceil((x1 - x0) * FINE) + 1,
    d = Math.ceil((z1 - z0) * FINE) + 1;
  if (w * d > 4e5) return null;
  const full = new Uint8Array(w * d);
  for (const y of heights) {
    const rows: [number, number][][] = Array.from({ length: d }, () => []);
    for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of walls) {
      if ((ay > y && by > y && cy > y) || (ay < y && by < y && cy < y)) continue;
      const area = (by - ay) * (cz - az) - (cy - ay) * (bz - az);
      if (Math.abs(area) < 1e-12) continue;
      // A hair off the grid: walls often stand exactly on it.
      const from = Math.max(0, Math.ceil((Math.min(az, bz, cz) - z0) * FINE - 0.37)),
        to = Math.min(d - 1, Math.floor((Math.max(az, bz, cz) - z0) * FINE - 0.37));
      for (let j = from; j <= to; j++) {
        const z = z0 + (j + 0.37) / FINE,
          u = ((y - ay) * (cz - az) - (cy - ay) * (z - az)) / area,
          v = ((by - ay) * (z - az) - (y - ay) * (bz - az)) / area;
        if (u >= 0 && v >= 0 && u + v <= 1) rows[j].push([ax + u * (bx - ax) + v * (cx - ax), Math.sign(area)]);
      }
    }
    rows.forEach((l, j) => {
      l.sort((m, n) => m[0] - n[0]);
      let depth = 0;
      for (let k = 0; k + 1 < l.length; k++) {
        depth -= l[k][1];
        if (depth <= 0) continue;
        const s = Math.max(0, Math.floor((l[k][0] - x0) * FINE)),
          e = Math.min(w - 1, Math.floor((l[k + 1][0] - x0) * FINE));
        for (let i = s; i <= e; i++) full[j * w + i] = 1;
      }
    });
  }
  return { x: x0, z: z0, w, d, full };
}
export const within = (q: Cut, x: number, z: number) => {
  const i = Math.floor((x - q.x) * FINE),
    j = Math.floor((z - q.z) * FINE);
  return i >= 0 && j >= 0 && i < q.w && j < q.d && q.full[j * q.w + i] === 1;
};

export class Walls {
  private cuts = new Map<number, { geo: T.BufferGeometry; from: number; cut: Cut | null; at: number }>();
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
  private cut(id: number): Cut | null {
    const b = S.buildings.get(id);
    if (!b) return null;
    const had = this.cuts.get(id);
    // Finding the model again costs something: once a second is enough to notice works or a new floor.
    if (had && (this.spent > 3 || this.frame - had.at < 40 + (id % 20))) return had.cut;
    const q = this.shape(id);
    if (!q) return null;
    if (had && had.geo === q.geo && had.from === q.from) {
      had.at = this.frame;
      return had.cut;
    }
    if (this.spent > 3) return null;
    this.spent++;
    if (this.cuts.size > 900) this.cuts.clear();
    const y = this.base(b),
      cut = slice(
        q,
        CUTS.map((h) => y + h),
      );
    this.cuts.set(id, { geo: q.geo, from: q.from, cut, at: this.frame });
    return cut;
  }
  /** Is there something built here? Awnings and signs reach over the pavement: the neighbours are asked too. */
  solid(x: number, z: number): boolean {
    let last = 0;
    for (const [a, b] of AROUND) {
      const X = Math.floor(x + a),
        Z = Math.floor(z + b),
        id = inMap(X, Z) ? S.at[idx(X, Z)] : 0;
      if (!id || id === last) continue;
      last = id;
      const q = this.cut(id);
      if (q && within(q, x, z)) return true;
    }
    return false;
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
