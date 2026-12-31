/**
 * Where a new wing fits: on free ground, against a wall high enough to lean on, out of the way of cars. Reads the building
 * as it was drawn, so that nothing has to be written down for each of the hundred models of the town.
 */
import type { Yard } from './models.ts';

/** Fineness of the plan, in cells: thirty centimetres, or a hundred and sixty steps across a large ground. */
const fine = (n: number) => Math.max(0.022, n / 160),
  /** What is lower than that is walked over: paving, lawns, kerbs. */
  LOW = 0.07;
export interface Spot {
  x: number;
  z: number;
  w: number;
  d: number;
  /** Side that touches the building: [1, 0] is towards +x. Null for a pavilion of its own. */
  to: [number, number] | null;
}
export class Plan {
  private m: number;
  private fine: number;
  private h: Float32Array;
  /** Taken cells above and to the left of each corner: tells how many a rectangle holds in one go. */
  private sum: Int32Array | null = null;
  constructor(
    p: ArrayLike<number>,
    private n: number,
    yard?: Pick<Yard, 'mouth' | 'bays'>,
    trees: readonly number[] = [],
  ) {
    const f = (this.fine = fine(n)),
      m = (this.m = Math.ceil(n / f));
    this.h = new Float32Array(m * m);
    for (let i = 0; i < p.length; i += 9) {
      if (Math.max(p[i + 1], p[i + 4], p[i + 7]) < LOW) continue;
      // The three edges, step by step: enough for a wall, which has no surface seen from above.
      for (const [a, b] of [
        [0, 3],
        [3, 6],
        [6, 0],
      ]) {
        const [x, y, z] = [p[i + a], p[i + a + 1], p[i + a + 2]],
          [u, v, w] = [p[i + b] - x, p[i + b + 1] - y, p[i + b + 2] - z],
          q = Math.max(1, Math.ceil(Math.hypot(u, w) / (f * 0.8)));
        for (let t = 0; t <= q; t++) this.mark(x + (u * t) / q, z + (w * t) / q, y + (v * t) / q);
      }
      // Then what a roof covers.
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((j) => p[i + j]),
        all = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
      if (Math.abs(all) < f * f * 2) continue;
      const lo = (...l: number[]) => Math.max(0, Math.floor((Math.min(...l) + n / 2) / f)),
        hi = (...l: number[]) => Math.min(m - 1, Math.floor((Math.max(...l) + n / 2) / f));
      for (let r = lo(az, bz, cz); r <= hi(az, bz, cz); r++)
        for (let e = lo(ax, bx, cx); e <= hi(ax, bx, cx); e++) {
          const [X, Z] = [(e + 0.5) * f - n / 2, (r + 0.5) * f - n / 2],
            s = ((X - ax) * (cz - az) - (cx - ax) * (Z - az)) / all,
            t = ((bx - ax) * (Z - az) - (X - ax) * (bz - az)) / all;
          if (s >= 0 && t >= 0 && s + t <= 1) this.mark(X, Z, ay + (by - ay) * s + (cy - ay) * t);
        }
    }
    // Trees are planted later: x, height and z of each, then its size and colour.
    for (let i = 0; i < trees.length; i += 7) this.fill(trees[i], trees[i + 2], 0.06, 0.06);
    for (const [x, z] of yard?.bays ?? []) this.fill(x, z, 0.17, 0.17);
    const l = yard?.mouth;
    if (l) this.fill(l[0], (l[2] + n / 2) / 2, l[1] / 2, Math.abs(n / 2 - l[2]) / 2);
  }
  private mark(x: number, z: number, y: number) {
    const a = Math.floor((x + this.n / 2) / this.fine),
      b = Math.floor((z + this.n / 2) / this.fine);
    if (a < 0 || b < 0 || a >= this.m || b >= this.m) return;
    const i = b * this.m + a;
    if (y > this.h[i]) this.h[i] = y;
  }
  /** Takes a rectangle, half as wide as `w`, as high as `y`: low, but nobody builds there. */
  fill(x: number, z: number, w: number, d: number, y = 0.01) {
    for (let a = -w; a <= w + this.fine; a += this.fine)
      for (let b = -d; b <= d + this.fine; b += this.fine) this.mark(x + a, z + b, y);
    this.sum = null;
  }
  private taken(x0: number, z0: number, x1: number, z1: number) {
    const m = this.m,
      M = m + 1;
    if (!this.sum) {
      const s = (this.sum = new Int32Array(M * M));
      for (let b = 0; b < m; b++)
        for (let a = 0, row = 0; a < m; a++) {
          if (this.h[b * m + a]) row++;
          s[(b + 1) * M + a + 1] = s[b * M + a + 1] + row;
        }
    }
    const s = this.sum,
      c = (v: number) => Math.max(0, Math.min(m, Math.round((v + this.n / 2) / this.fine))),
      [a, b, e, f] = [c(x0), c(z0), c(x1), c(z1)];
    return s[f * M + e] - s[b * M + e] - s[f * M + a] + s[b * M + a];
  }
  /** Share of a side that runs along a wall at least `y` high. */
  private lean(x: number, z: number, w: number, d: number, [i, j]: [number, number], y: number) {
    let n = 0,
      all = 0;
    const long = i ? d : w;
    for (let s = -long / 2 + this.fine; s < long / 2; s += this.fine * 1.5) {
      all++;
      for (const out of [0.4, 1.4]) {
        const X = x + i * (w / 2 + this.fine * out) + (i ? 0 : s),
          Z = z + j * (d / 2 + this.fine * out) + (j ? 0 : s),
          a = Math.floor((X + this.n / 2) / this.fine),
          b = Math.floor((Z + this.n / 2) / this.fine);
        if (a >= 0 && b >= 0 && a < this.m && b < this.m && this.h[b * this.m + a] >= y) {
          n++;
          break;
        }
      }
    }
    return n / all;
  }
  /** The best place for a wing `w` long, `d` deep and `h` high, or null when the plot is full. */
  spot(w: number, d: number, h: number): Spot | null {
    let best: Spot | null = null,
      top = 0;
    const e = this.n / 2 - 0.035;
    for (const [W, D] of [
      [w, d],
      [d, w],
    ])
      for (let z = -e + D / 2; z <= e - 0.24 - D / 2; z += this.fine)
        for (let x = -e + W / 2; x <= e - W / 2; x += this.fine) {
          if (this.taken(x - W / 2, z - D / 2, x + W / 2, z + D / 2)) continue;
          for (const to of [
            [0, 1],
            [1, 0],
            [-1, 0],
            [0, -1],
          ] as [number, number][]) {
            // Is there anything at all along that side? Told at once, which spares the closer look nearly everywhere.
            const [i, j] = to,
              X = x + i * (W / 2 + this.fine),
              Z = z + j * (D / 2 + this.fine),
              [a, b] = i ? [this.fine, D / 2] : [W / 2, this.fine];
            if (this.taken(X - a, Z - b, X + a, Z + b) * this.fine < (i ? D : W) * 0.6) continue;
            const k = this.lean(x, z, W, D, to, h * 0.75);
            if (k < 0.7) continue;
            // The garden side first; the long side against the wall rather than the short one.
            const v = k + (to[0] ? D : W) * 0.5 - (z / this.n) * 0.4 - (to[1] < 0 ? 1 : 0);
            if (v > top) [top, best] = [v, { x, z, w: W, d: D, to }];
          }
        }
    if (best) return best;
    // A pavilion of its own, with room to walk all around it.
    const g = 0.09;
    for (let z = -e + d / 2; z <= e - 0.3 - d / 2; z += this.fine * 2)
      for (let x = -e + w / 2; x <= e - w / 2; x += this.fine * 2)
        if (!this.taken(x - w / 2 - g, z - d / 2 - g, x + w / 2 + g, z + d / 2 + g)) return { x, z, w, d, to: null };
    return null;
  }
}
