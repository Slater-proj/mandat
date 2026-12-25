/**
 * How much room each model takes on the ground, measured on the model itself: whatever changes shape changes room. Read by
 * contact.ts, which keeps people out of it, and by the audit, which refuses two things in the same place.
 */
import type * as T from 'three';
import type { Hull } from './contact.ts';

/** One box of a model, before it is placed: middle, half length ahead, half width, foot and top. */
export interface Foot {
  x: number;
  z: number;
  long: number;
  wide: number;
  low: number;
  high: number;
}
/** What a body meets, between the ankle and the waist, in cells: an awning or a wing mirror stops nobody. */
const BAND = [0.012, 0.06] as const,
  /** Side of the squares in which an open shape, a shelter or a staircase, is cut. */
  FINE = 0.014;
const kept = new WeakMap<T.BufferGeometry, Foot[]>();
/** `open`: one goes inside; only its walls are solid. */
export function footOf(g: T.BufferGeometry, open = false): Foot[] {
  let l = kept.get(g);
  if (l) return l;
  l = open ? carve(g) : whole(g);
  kept.set(g, l);
  return l;
}
/** Triangles between the ankle and the waist, as boxes: x0, z0, x1, z1. */
function* met(g: T.BufferGeometry): Generator<[number, number, number, number]> {
  const p = g.getAttribute('position'),
    ix = g.index,
    n = ix ? ix.count : p.count,
    at = (i: number) => (ix ? ix.getX(i) : i);
  for (let i = 0; i + 2 < n; i += 3) {
    const [a, b, c] = [at(i), at(i + 1), at(i + 2)],
      y = [p.getY(a), p.getY(b), p.getY(c)];
    if (Math.max(...y) < BAND[0] || Math.min(...y) > BAND[1]) continue;
    const [x, z] = [
      [p.getX(a), p.getX(b), p.getX(c)],
      [p.getZ(a), p.getZ(b), p.getZ(c)],
    ];
    yield [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)];
  }
}
function whole(g: T.BufferGeometry): Foot[] {
  let [x0, z0, x1, z1] = [1e9, 1e9, -1e9, -1e9];
  for (const [a, b, c, d] of met(g)) {
    x0 = Math.min(x0, a);
    z0 = Math.min(z0, b);
    x1 = Math.max(x1, c);
    z1 = Math.max(z1, d);
  }
  return x1 < x0 ? [] : [box(g, x0, z0, x1, z1)];
}
function box(g: T.BufferGeometry, x0: number, z0: number, x1: number, z1: number): Foot {
  if (!g.boundingBox) g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  return {
    ...{ x: (x0 + x1) / 2, z: (z0 + z1) / 2, long: (z1 - z0) / 2, wide: (x1 - x0) / 2 },
    low: min.y,
    high: max.y,
  };
}
/** Walls of something hollow: squares that hold something, joined in rectangles as large as possible. */
function carve(g: T.BufferGeometry): Foot[] {
  const l = [...met(g)],
    out: Foot[] = [];
  if (!l.length) return out;
  const x0 = Math.min(...l.map((q) => q[0])),
    z0 = Math.min(...l.map((q) => q[1])),
    w = Math.ceil((Math.max(...l.map((q) => q[2])) - x0) / FINE) + 1,
    d = Math.ceil((Math.max(...l.map((q) => q[3])) - z0) / FINE) + 1,
    full = new Uint8Array(w * d);
  for (const [a, b, c, e] of l) {
    // A floor is not an obstacle: only what is thin one way or the other.
    if (Math.min(c - a, e - b) > 0.045) continue;
    for (let z = Math.floor((b - z0) / FINE); z <= Math.floor((e - z0) / FINE); z++)
      for (let x = Math.floor((a - x0) / FINE); x <= Math.floor((c - x0) / FINE); x++) full[z * w + x] = 1;
  }
  for (let z = 0; z < d; z++)
    for (let x = 0; x < w; x++) {
      if (!full[z * w + x]) continue;
      let [m, n] = [1, 1];
      while (x + m < w && full[z * w + x + m]) m++;
      for (; z + n < d; n++) if (!full.subarray((z + n) * w + x, (z + n) * w + x + m).every((v) => v)) break;
      for (let k = 0; k < n; k++) full.fill(0, (z + k) * w + x, (z + k) * w + x + m);
      out.push(box(g, x0 + x * FINE, z0 + z * FINE, x0 + (x + m) * FINE, z0 + (z + n) * FINE));
    }
  return out;
}
/** Every copy of a model that stands within `R` of a place, as boxes on the ground. */
export function* placed(m: T.InstancedMesh, tx: number, tz: number, R: number): Generator<Hull & { n: number }> {
  if (!m.count || !m.visible) return;
  const e = m.instanceMatrix.array,
    l = footOf(m.geometry, m.userData.hard === 'open');
  for (let i = 0; i < m.count; i++) {
    const o = i * 16,
      x = e[o + 12],
      z = e[o + 14];
    if (Math.abs(x - tx) > R || Math.abs(z - tz) > R) continue;
    // Felled lamp posts and wrecks on their side are stepped over.
    const tall = Math.hypot(e[o + 4], e[o + 5], e[o + 6]);
    if (e[o + 5] < tall * 0.5 || tall < 1e-4) continue;
    const [sx, sz] = [Math.hypot(e[o], e[o + 1], e[o + 2]), Math.hypot(e[o + 8], e[o + 9], e[o + 10])];
    for (const f of l)
      yield {
        n: i,
        x: x + e[o] * f.x + e[o + 8] * f.z,
        z: z + e[o + 2] * f.x + e[o + 10] * f.z,
        a: Math.atan2(e[o + 8], e[o + 10]),
        long: f.long * sz,
        wide: f.wide * sx,
        y: e[o + 13] + f.low * tall,
        tall: (f.high - f.low) * tall,
      };
  }
}
