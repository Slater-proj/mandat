/**
 * The ground as somebody standing on it sees it. The map gives one height every twelve metres: from above that is
 * plenty, from the ground each hill is a pyramid. Here every cell gets a finer grid, rounded wherever nothing is built.
 * The heights of the map itself never move: the curve goes through all of them.
 */
import { BufferAttribute, BufferGeometry } from 'three';

/** Samples per cell, along one side. */
export const STEPS = 4;

/** Curve through `b` and `c`, with `a` before and `d` after. */
const through = (a: number, b: number, c: number, d: number, t: number) =>
  b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

/**
 * `c`: heights at the corners of a map of `n` cells a side. `hard`: corners that must keep their straight edges, next to
 * streets and buildings. Fills `out`, `n * STEPS + 1` samples a side, and says which cells are curved. `way`: cells under a
 * street, where the ground twists exactly as the tarmac does.
 */
export function rounded(
  c: Float32Array,
  hard: Uint8Array,
  n: number,
  out: Float32Array,
  way?: (i: number) => boolean,
): Uint8Array {
  const g = rounding(c, hard, n, out, way);
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
}
/** The same, a few rows at a time. */
export function* rounding(
  c: Float32Array,
  hard: Uint8Array,
  n: number,
  out: Float32Array,
  way: (i: number) => boolean = () => false,
): Generator<void, Uint8Array, void> {
  const M = n + 1,
    F = n * STEPS + 1,
    soft = new Uint8Array(M * M),
    curved = new Uint8Array(n * n),
    at = (x: number, z: number) => c[Math.min(n, Math.max(0, z)) * M + Math.min(n, Math.max(0, x))];
  for (let z = 1; z < n; z++)
    for (let x = 1; x < n; x++) {
      const i = z * M + x;
      if (hard[i]) continue;
      // A plain, or a regular slope, needs no curve.
      const bend =
        Math.abs(c[i - 1] + c[i + 1] - 2 * c[i]) +
        Math.abs(c[i - M] + c[i + M] - 2 * c[i]) +
        Math.abs(c[i - M - 1] + c[i + M + 1] - 2 * c[i]) +
        Math.abs(c[i - M + 1] + c[i + M - 1] - 2 * c[i]);
      soft[i] = bend > 0.012 ? 1 : 0;
    }
  const row = [0, 0, 0, 0];
  for (let z = 0; z < n; z++) {
    if (z % 16 === 0) yield;
    for (let x = 0; x < n; x++) {
      const i = z * M + x,
        [a, b, d, e] = [c[i], c[i + 1], c[i + M], c[i + M + 1]],
        [A, B, D, E] = [soft[i], soft[i + 1], soft[i + M], soft[i + M + 1]],
        // Same diagonal as the ground of the map.
        main = Math.abs(a - e) < Math.abs(b - d),
        twist = way(z * n + x) && Math.abs(a + e - b - d) > 0.02;
      curved[z * n + x] = A | B | D | E | +twist;
      for (let q = 0; q <= STEPS; q++)
        for (let p = 0; p <= STEPS; p++) {
          const u = p / STEPS,
            v = q / STEPS,
            flat = twist
              ? (a + (b - a) * u) * (1 - v) + (d + (e - d) * u) * v
              : main
                ? u > v
                  ? a + (b - a) * u + (e - b) * v
                  : a + (e - d) * u + (d - a) * v
                : u + v < 1
                  ? a + (b - a) * u + (d - a) * v
                  : e + (d - e) * (1 - u) + (b - e) * (1 - v),
            w = (A * (1 - u) + B * u) * (1 - v) + (D * (1 - u) + E * u) * v;
          let y = flat;
          if (w > 0) {
            for (let k = 0; k < 4; k++)
              row[k] = through(at(x - 1, z + k - 1), at(x, z + k - 1), at(x + 1, z + k - 1), at(x + 2, z + k - 1), u);
            y += (through(row[0], row[1], row[2], row[3], v) - flat) * w;
          }
          out[(z * STEPS + q) * F + x * STEPS + p] = y;
        }
    }
  }
  return curved;
}

/**
 * Holes and heaps left by the machines, on top of the relief: one measure for each sample of `out`. Next to a street or a
 * house (`built`) the ground keeps its level. Cells that moved are drawn finely.
 */
export function carve(
  out: Float32Array,
  curved: Uint8Array,
  n: number,
  digs: Map<number, number[]>,
  unit: number,
  built: (i: number) => boolean,
) {
  const F = n * STEPS + 1;
  for (const [i, l] of digs) {
    const [x, z] = [i % n, Math.floor(i / n)],
      side = (a: number, b: number) => x + a >= 0 && z + b >= 0 && built(i + a + b * n);
    if (built(i)) continue;
    // Samples on the edge belong to both sides: a street never loses its shoulder.
    const [left, top, corner] = [side(-1, 0), side(0, -1), side(-1, -1)];
    for (let q = 0; q < STEPS; q++)
      for (let p = 0; p < STEPS; p++) {
        if ((!p && left) || (!q && top) || (!p && !q && corner)) continue;
        out[(z * STEPS + q) * F + x * STEPS + p] += l[q * STEPS + p] * unit;
      }
    for (const [a, b] of [
      [0, 0],
      [-1, 0],
      [0, -1],
      [-1, -1],
    ])
      if (x + a >= 0 && z + b >= 0) curved[i + a + b * n] = 1;
  }
}

/** Drawing of a block of cells: thirty-two triangles where it curves, two where it does not. */
export function block(h: Float32Array, curved: Uint8Array, n: number, x0: number, z0: number, size: number) {
  const F = n * STEPS + 1,
    pos: number[] = [],
    nor: number[] = [],
    uv: number[] = [],
    ix: number[] = [],
    at = (x: number, z: number) => h[Math.min(F - 1, Math.max(0, z)) * F + Math.min(F - 1, Math.max(0, x))],
    r = STEPS - 1;
  for (let z = z0; z < Math.min(n, z0 + size); z++)
    for (let x = x0; x < Math.min(n, x0 + size); x++) {
      const s = curved[z * n + x] ? 1 : STEPS,
        k = STEPS / s,
        o = pos.length / 3;
      for (let q = 0; q <= k; q++)
        for (let p = 0; p <= k; p++) {
          const X = x * STEPS + p * s,
            Z = z * STEPS + q * s,
            dx = ((at(X - r, Z) - at(X + r, Z)) * STEPS) / (2 * r),
            dz = ((at(X, Z - r) - at(X, Z + r)) * STEPS) / (2 * r),
            l = Math.hypot(dx, 1, dz);
          pos.push(X / STEPS, at(X, Z), Z / STEPS);
          nor.push(dx / l, 1 / l, dz / l);
          uv.push(X / STEPS / n, Z / STEPS / n);
        }
      for (let q = 0; q < k; q++)
        for (let p = 0; p < k; p++) {
          const a = o + q * (k + 1) + p,
            b = a + 1,
            d = a + k + 1,
            e = d + 1,
            y = (i: number) => pos[i * 3 + 1];
          if (Math.abs(y(a) - y(e)) < Math.abs(y(b) - y(d))) ix.push(a, d, e, a, e, b);
          else ix.push(a, d, b, b, d, e);
        }
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(ix);
  g.computeBoundingSphere();
  return g;
}

/** Height at a point, between the samples. */
export function between(h: Float32Array, n: number, x: number, z: number) {
  const F = n * STEPS + 1,
    X = Math.min(n - 0.001, Math.max(0, x)) * STEPS,
    Z = Math.min(n - 0.001, Math.max(0, z)) * STEPS,
    a = X | 0,
    b = Z | 0,
    u = X - a,
    v = Z - b,
    i = b * F + a;
  return (h[i] * (1 - u) + h[i + 1] * u) * (1 - v) + (h[i + F] * (1 - u) + h[i + F + 1] * u) * v;
}
