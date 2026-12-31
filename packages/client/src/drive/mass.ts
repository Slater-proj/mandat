/**
 * What a building is made of, as somebody who walks into it feels it: its own triangles, sorted into small cubes. Walls,
 * hedges, benches and lamps stop a body and a bullet exactly where they are drawn; gardens and gates let them pass.
 * Pure calculation, in cells.
 */
import type { V3 } from './ballistics.ts';

/** Side of a cube, and height of one level: forty and fifty centimetres. */
const SIDE = 0.03,
  STEP = 0.036,
  LEVELS = 32,
  /** Slabs, lawns and thresholds under this height are walked on, not into. */
  FLOOR = 0.054;
export class Mass {
  private w: number;
  private d: number;
  /** One bit per level, from the base up. */
  private cubes: Uint32Array;
  private tops: Float32Array;
  private floors: Float32Array;
  /** Pools and basins: 1 where there is water under the feet. */
  private water: Uint8Array;
  constructor(
    readonly x: number,
    readonly z: number,
    readonly n: number,
    readonly base: number,
  ) {
    // Balconies and awnings reach a little over the street.
    this.w = this.d = Math.ceil((n + 2 * EDGE) / SIDE);
    this.cubes = new Uint32Array(this.w * this.d);
    this.tops = new Float32Array(this.w * this.d).fill(-9);
    this.floors = new Float32Array(this.w * this.d).fill(-9);
    this.water = new Uint8Array(this.w * this.d);
  }
  private at(x: number, z: number) {
    const a = Math.floor((x - this.x + EDGE) / SIDE),
      b = Math.floor((z - this.z + EDGE) / SIDE);
    return a < 0 || b < 0 || a >= this.w || b >= this.d ? -1 : b * this.w + a;
  }
  private dot(x: number, y: number, z: number, wet: boolean) {
    const i = this.at(x, z),
      h = y - this.base;
    if (i < 0) return;
    if (wet && h < FLOOR) this.water[i] = 1;
    if (h > this.tops[i]) this.tops[i] = h;
    if (h < FLOOR) {
      if (h > this.floors[i]) this.floors[i] = h;
    } else if (h < LEVELS * STEP) this.cubes[i] |= 1 << Math.floor(h / STEP);
  }
  /** One triangle, felt all over by points closer to each other than half a cube. */
  add(a: V3, b: V3, c: V3, wet = false) {
    const l = (p: V3, q: V3) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]),
      n = Math.min(400, Math.max(1, Math.ceil(Math.max(l(a, b), l(b, c), l(c, a)) / (SIDE * 0.48))));
    for (let i = 0; i <= n; i++)
      for (let k = 0; k <= n - i; k++) {
        const u = i / n,
          v = k / n,
          w = 1 - u - v;
        this.dot(a[0] * w + b[0] * u + c[0] * v, a[1] * w + b[1] * u + c[1] * v, a[2] * w + b[2] * u + c[2] * v, wet);
      }
  }
  /** Something between two heights of the world at this point. */
  hit(x: number, z: number, low: number, high: number): boolean {
    const i = this.at(x, z);
    if (i < 0) return false;
    const a = Math.max(0, Math.floor((low - this.base) / STEP + 1e-6)),
      b = Math.floor((high - this.base) / STEP - 1e-6);
    if (b < 0) return false;
    // Too high for the cubes: whatever is under the roof is house.
    if (a >= LEVELS) return low - this.base < this.tops[i];
    const n = Math.min(LEVELS - 1, b) - a + 1;
    return (this.cubes[i] & ((n >= 32 ? 0xffffffff : (1 << n) - 1) << a)) !== 0;
  }
  /** Highest thing above a point, in the world; the base where there is nothing. */
  top(x: number, z: number) {
    const i = this.at(x, z);
    return i < 0 || this.tops[i] < 0 ? -Infinity : this.base + this.tops[i];
  }
  /** Lawn, slab or threshold under the feet. */
  floor(x: number, z: number) {
    const i = this.at(x, z);
    return i < 0 || this.floors[i] < -8 ? -Infinity : this.base + this.floors[i];
  }
  /** Water of a pool, of a pond or of a basin low enough to step into. */
  wet(x: number, z: number) {
    const i = this.at(x, z);
    return i >= 0 && this.water[i] > 0;
  }
  /** First cube on a ray of length 1: distance, and the side it was entered by. */
  ray(o: V3, d: V3, far: number): { t: number; n: V3 } | null {
    const s = SIDE * 0.4;
    // Straight to the edge of the plot.
    let t = 0,
      end = far;
    for (const [k, p] of [
      [0, this.x],
      [2, this.z],
    ] as const) {
      const lo = p - EDGE - o[k],
        hi = p + this.n + EDGE - o[k];
      if (Math.abs(d[k]) < 1e-9) {
        if (lo > 0 || hi < 0) return null;
        continue;
      }
      t = Math.max(t, Math.min(lo / d[k], hi / d[k]));
      end = Math.min(end, Math.max(lo / d[k], hi / d[k]));
    }
    for (; t <= end; t += s) {
      const x = o[0] + d[0] * t,
        y = o[1] + d[1] * t,
        z = o[2] + d[2] * t;
      if (!this.hit(x, z, y, y + 1e-4)) continue;
      const q = Math.max(0, t - s),
        X = o[0] + d[0] * q,
        Z = o[2] + d[2] * q;
      // Which way the surface faces: the axis that, undone, leaves the cube.
      if (!this.hit(X, z, y, y + 1e-4)) return { t, n: [-Math.sign(d[0]) || 1, 0, 0] };
      if (!this.hit(x, Z, y, y + 1e-4)) return { t, n: [0, 0, -Math.sign(d[2]) || 1] };
      return { t, n: [0, -Math.sign(d[1]) || 1, 0] };
    }
    return null;
  }
}
const EDGE = 0.12;
