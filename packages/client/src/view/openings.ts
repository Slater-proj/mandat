/** Windows and flat roofs of a building, read from its triangles as drawn: where somebody can stand and look out. */
import * as T from 'three';

/** A place to fire from: middle of a window sill, or edge of a roof. `a`: way it looks. */
export interface Slot {
  x: number;
  y: number;
  z: number;
  a: number;
  /** Width of the bay and height of the floor, 0 on a roof. */
  w: number;
  h: number;
  floor: number;
}
/** Triangles of one building, and where they stand if they are shared by several. */
export interface Shape {
  geo: T.BufferGeometry;
  from: number;
  to: number;
  at: T.Matrix4 | null;
  /** Height of the floor it was drawn on. */
  y?: number;
}
/** The triangles of a building on their own, with whatever is fixed to its walls (`trim`, placed on the map). */
export function lifted(q: Shape, trim?: T.BufferGeometry | null): Shape {
  const g = new T.BufferGeometry(),
    ix = q.geo.index,
    n = (q.to - q.from) * 3,
    // The building may be drawn in a frame of its own: the trimmings follow.
    more = trim ? trim.clone() : null,
    extra = more?.getAttribute('position').count ?? 0;
  if (more && q.at) more.applyMatrix4(q.at.clone().invert());
  for (const [name, k] of [
    ['position', 3],
    ['normal', 3],
    ['color', 3],
    ['glow', 1],
    ['win', 3],
  ] as const) {
    const a = q.geo.getAttribute(name),
      b = more?.getAttribute(name),
      out = new Float32Array((n + extra) * k);
    if (a)
      for (let i = 0; i < n; i++) {
        const v = q.from * 3 + i,
          at = ix ? ix.getX(v) : v;
        for (let j = 0; j < k; j++) out[i * k + j] = a.getComponent(at, j);
      }
    if (b) out.set(b.array as Float32Array, n * k);
    g.setAttribute(name, new T.BufferAttribute(out, k));
  }
  more?.dispose();
  return { ...q, geo: g, from: 0, to: (n + extra) / 3 };
}
/** Sill and lintel of a painted window, as shares of its floor (see WINDOWS in view.ts). */
export const SILL = 0.24,
  LINTEL = 0.8;
const A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3(),
  U = new T.Vector3(),
  V = new T.Vector3(),
  N = new T.Vector3();
/** One painted wall: where it stands, its bays and floors, and what is painted on it. */
export interface Face {
  /** Way it looks, distance to the origin that way, and extent along it (see `along`) and upwards. */
  a: number;
  off: number;
  s0: number;
  s1: number;
  y0: number;
  y1: number;
  /** Width of a bay, height of a floor, and place of the first bay and floor. */
  w: number;
  h: number;
  u0: number;
  v0: number;
  /** Number of that bay and of that floor as the shader counts them, which way bays go, and number of the building. */
  bay: number;
  floor: number;
  way: 1 | -1;
  house: number;
  /** 1 windows, 2 glass wall, 3 shop fronts, 4 shutters, 5 wide windows: see WINDOWS in view.ts. */
  kind: number;
  tint: [number, number, number];
}
/**
 * Windows a blaze comes out of, `n` of them at most: the point of the wall, on its sill, and how wide it is. The fire goes
 * from one to the next, always in the same order: `seed` tells where it broke out.
 */
export function burning(l: Face[], n: number, seed: number): [x: number, y: number, z: number, wide: number][] {
  const all: [number, number, number, number][] = [];
  for (const f of l) {
    if (!f.kind || f.y1 - f.y0 < f.h * 0.5) continue;
    const [sin, cos] = [Math.sin(f.a), Math.cos(f.a)],
      bays = Math.min(40, Math.floor((f.s1 - f.u0) / f.w + 0.02)),
      floors = Math.min(40, Math.floor((f.y1 - f.v0) / f.h + 0.02));
    for (let k = 0; k < floors; k++)
      for (let b = 0; b < bays; b++) {
        const s = f.u0 + (b + 0.5) * f.w,
          d = f.off + 0.03;
        all.push([d * sin + s * cos, f.v0 + (k + 0.3) * f.h, d * cos - s * sin, f.w]);
      }
  }
  if (!all.length) return [];
  const [x, y, z] = all[Math.floor(seed * all.length) % all.length],
    far = (q: (typeof all)[0]) => Math.hypot(q[0] - x, q[1] - y, q[2] - z);
  return all.sort((p, q) => far(p) - far(q)).slice(0, n);
}
/**
 * Where flames stand on a building known by its heights alone: `n` along its walls, `m` on its roof. `top` is what lies under
 * a point, `x, z` the middle of the plot, `side` its width, `y` the ground.
 */
export function ablaze(
  top: (x: number, z: number) => number,
  x: number,
  z: number,
  side: number,
  y: number,
  n: number,
  m: number,
  seed: (i: number) => number,
): { walls: [number, number, number][]; roof: [number, number, number][] } {
  const walls: [number, number, number][] = [],
    roof: [number, number, number][] = [],
    LOW = 0.15;
  for (let i = 0; i < n; i++) {
    const a = seed(i) * Math.PI * 2;
    // From the edge of the plot inwards, until a wall comes up.
    for (let r = side * 0.7; r > 0.05; r -= 0.025) {
      const X = x + Math.sin(a) * r,
        Z = z + Math.cos(a) * r,
        h = top(X, Z) - y;
      if (Math.max(Math.abs(X - x), Math.abs(Z - z)) > side / 2 || h < LOW) continue;
      walls.push([
        X + Math.sin(a) * 0.04,
        y + Math.min(h - 0.06, h * (0.2 + seed(i + 50) * 0.6)),
        Z + Math.cos(a) * 0.04,
      ]);
      break;
    }
  }
  for (let i = 0; i < m * 4 && roof.length < m; i++) {
    const X = x + (seed(i + 100) - 0.5) * side * 0.9,
      Z = z + (seed(i + 200) - 0.5) * side * 0.9,
      h = top(X, Z);
    if (h - y > LOW) roof.push([X, h - 0.02, Z]);
  }
  return { walls, roof };
}
/** Kind of wall in the numbers its vertices carry: power cuts and offices in flats put aside. */
export const kindOf = (z: number) => {
  let k = Math.floor(z);
  if (k > 9.5) k -= 10;
  return k > 5.5 ? k - 4 : k;
};
/** The painted walls of a building, as drawn. */
export function facesOf(q: Shape): Face[] {
  const p = q.geo.getAttribute('position'),
    g = q.geo.getAttribute('win'),
    col = q.geo.getAttribute('color'),
    ix = q.geo.index,
    seen = new Map<string, Face>();
  if (!p || !g) return [];
  for (let t = q.from; t < q.to; t++) {
    const [i, j, k] = [0, 1, 2].map((n) => (ix ? ix.getX(t * 3 + n) : t * 3 + n));
    if (g.getZ(i) < 0.5) continue;
    A.fromBufferAttribute(p, i);
    B.fromBufferAttribute(p, j);
    C.fromBufferAttribute(p, k);
    if (q.at) for (const v of [A, B, C]) v.applyMatrix4(q.at);
    N.crossVectors(U.subVectors(B, A), V.subVectors(C, A)).normalize();
    if (Math.abs(N.y) > 0.02) continue;
    const a = Math.atan2(N.x, N.z),
      s = [A, B, C].map((v) => v.x * Math.cos(a) - v.z * Math.sin(a)),
      y = [A.y, B.y, C.y],
      u = [i, j, k].map((n) => g.getX(n)),
      v = [i, j, k].map((n) => g.getY(n)),
      [s0, s1, y0, y1] = [Math.min(...s), Math.max(...s), Math.min(...y), Math.max(...y)],
      du = Math.max(...u) - Math.min(...u),
      dv = Math.max(...v) - Math.min(...v);
    if (du < 0.5 || dv < 0.5 || s1 - s0 < 0.05) continue;
    // Bays may be counted from either end.
    const lead = u[s.indexOf(s0)] <= u[s.indexOf(s1)],
      w = (s1 - s0) / du,
      from = Math.min(...u),
      last = Math.max(...u),
      f: Face = {
        a,
        off: A.x * Math.sin(a) + A.z * Math.cos(a),
        s0,
        s1,
        y0,
        y1,
        w,
        h: (y1 - y0) / dv,
        u0: lead ? s0 + (Math.ceil(from - 1e-3) - from) * w : s0 + (last - Math.floor(last + 1e-3)) * w,
        v0: y0 + (Math.ceil(Math.min(...v) - 1e-3) - Math.min(...v)) * ((y1 - y0) / dv),
        bay: lead ? Math.ceil(from - 1e-3) : Math.floor(last + 1e-3) - 1,
        floor: Math.ceil(Math.min(...v) - 1e-3),
        way: lead ? 1 : -1,
        house: Math.floor((g.getZ(i) - Math.floor(g.getZ(i))) * 512),
        kind: kindOf(g.getZ(i)),
        tint: col ? [col.getX(i), col.getY(i), col.getZ(i)] : [0.7, 0.68, 0.62],
      };
    seen.set([a, f.off, s0, s1, y0, y1].map((n) => n.toFixed(2)).join(), f);
  }
  return [...seen.values()];
}
/** Bays that already have something in front of them: a modelled balcony, an awning, a drain. Keys as in `spotOf`. */
export const clutter = (q: Shape, l: Face[]) => whole(cluttering(q, l));
/** Lets a job cut into slices run to its end. */
export function whole<R>(job: Generator<void, R, void>): R {
  for (;;) {
    const r = job.next();
    if (r.done) return r.value;
  }
}
/** The same, a slice at a time. */
export function* cluttering(q: Shape, l: Face[]): Generator<void, Set<string>, void> {
  const p = q.geo.getAttribute('position'),
    g = q.geo.getAttribute('win'),
    ix = q.geo.index,
    out = new Set<string>();
  for (let t = q.from; t < q.to; t++) {
    if (t % 300 === 299) yield;
    const k = [0, 1, 2].map((n) => (ix ? ix.getX(t * 3 + n) : t * 3 + n));
    if (g.getZ(k[0]) > 0.5) continue;
    A.fromBufferAttribute(p, k[0]);
    B.fromBufferAttribute(p, k[1]);
    C.fromBufferAttribute(p, k[2]);
    if (q.at) for (const v of [A, B, C]) v.applyMatrix4(q.at);
    for (const [n, f] of l.entries()) {
      const [sin, cos] = [Math.sin(f.a), Math.cos(f.a)],
        d = [A, B, C].map((v) => v.x * sin + v.z * cos - f.off);
      if (Math.max(...d) < 0.015 || Math.min(...d) > 0.12) continue;
      const s = [A, B, C].map((v) => v.x * cos - v.z * sin),
        y = [A.y, B.y, C.y],
        [b0, b1] = [Math.min(...s), Math.max(...s)].map((v) => (v - f.u0) / f.w),
        [k0, k1] = [Math.min(...y), Math.max(...y)].map((v) => (v - f.v0) / f.h);
      if (b1 < 0 || k1 < 0 || b0 > (f.s1 - f.u0) / f.w || k0 > (f.y1 - f.v0) / f.h) continue;
      for (let b = Math.max(0, Math.floor(b0 + 0.05)); b < b1 - 0.05 && b < 80; b++)
        for (let e = Math.max(0, Math.floor(k0 + 0.02)); e < k1 - 0.02 && e < 80; e++) out.add(spotOf(n, b, e));
    }
  }
  return out;
}
export const spotOf = (face: number, bay: number, floor: number) => `${face}:${bay}:${floor}`;
/** Every window of a building: those painted on its walls, from the grid its facades carry, and panes set in them. */
export function windowsOf(q: Shape): Slot[] {
  const p = q.geo.getAttribute('position'),
    g = q.geo.getAttribute('win'),
    ix = q.geo.index,
    seen = new Map<string, Slot>();
  if (!p || !g) return [];
  const mid = new T.Vector3(),
    low = { y: 1e9 },
    panes: { o: Slot; n: T.Vector3 }[] = [];
  let count = 0;
  for (let t = q.from; t < q.to; t++) {
    const [i, j, k] = [0, 1, 2].map((n) => (ix ? ix.getX(t * 3 + n) : t * 3 + n)),
      kind = g.getZ(i),
      // A pane is a thin box that carries its own place, 0 to 1 each way: see `windows` in models.ts.
      pane = kind < -1;
    if (kind < 0.5 && !pane) continue;
    A.fromBufferAttribute(p, i);
    B.fromBufferAttribute(p, j);
    C.fromBufferAttribute(p, k);
    if (q.at) for (const v of [A, B, C]) v.applyMatrix4(q.at);
    const u0 = g.getX(i),
      v0 = g.getY(i),
      [a, b, c, d] = [g.getX(j) - u0, g.getY(j) - v0, g.getX(k) - u0, g.getY(k) - v0],
      det = a * d - b * c;
    if (Math.abs(det) < 1e-6) continue;
    B.sub(A);
    C.sub(A);
    N.crossVectors(B, C).normalize();
    if (Math.abs(N.y) > 0.25) continue;
    // One step along the wall, one step up.
    U.copy(B)
      .multiplyScalar(d / det)
      .addScaledVector(C, -b / det);
    V.copy(C)
      .multiplyScalar(a / det)
      .addScaledVector(B, -c / det);
    const w = U.length(),
      h = V.length();
    if (pane) {
      if (w < 0.04 || h < 0.06 || Math.abs(U.y) > 1e-3) continue;
      const at = new T.Vector3()
        .copy(A)
        .addScaledVector(U, 0.5 - u0)
        .addScaledVector(V, -v0);
      mid.add(at);
      count++;
      low.y = Math.min(low.y, at.y);
      panes.push({
        o: { x: at.x, y: at.y, z: at.z, a: Math.atan2(N.x, N.z), w: w / 0.62, h: h / (LINTEL - SILL), floor: 0 },
        n: N.clone(),
      });
      continue;
    }
    if (w < 0.07 || h < 0.12 || h > 0.6) continue;
    const us = [u0, u0 + a, u0 + c],
      vs = [v0, v0 + b, v0 + d];
    for (let y = Math.floor(Math.min(...vs) + 0.01); y + 0.5 < Math.max(...vs); y++)
      for (let x = Math.floor(Math.min(...us) + 0.01); x + 0.5 < Math.max(...us); x++) {
        const du = x + 0.5 - u0,
          dv = y + 0.5 - v0,
          s = (du * d - dv * c) / det,
          r = (dv * a - du * b) / det;
        if (s < -1e-3 || r < -1e-3 || s + r > 1.001) continue;
        const o = {
          x: A.x + U.x * du + V.x * (dv - 0.5 + SILL),
          y: A.y + U.y * du + V.y * (dv - 0.5 + SILL),
          z: A.z + U.z * du + V.z * (dv - 0.5 + SILL),
          a: Math.atan2(N.x, N.z),
          w,
          h,
          floor: y,
        };
        seen.set(`${o.x.toFixed(2)},${o.y.toFixed(2)},${o.z.toFixed(2)}`, o);
      }
  }
  // Of the two faces of a pane, the one that looks away from the building.
  if (count) mid.divideScalar(count);
  for (const { o, n } of panes) {
    if ((o.x - mid.x) * n.x + (o.z - mid.z) * n.z <= 0) continue;
    o.floor = Math.round((o.y - low.y) / (o.h * 1.04));
    seen.set(`${o.x.toFixed(2)},${o.y.toFixed(2)},${o.z.toFixed(2)}`, o);
  }
  return open([...seen.values()], q);
}
const RAY = new T.Ray(),
  HIT = new T.Vector3();
/** Walls go on under the slope of a roof, windows included: nobody looks out of those. */
function open(l: Slot[], q: Shape): Slot[] {
  const p = q.geo.getAttribute('position'),
    ix = q.geo.index,
    slopes: T.Vector3[][] = [];
  for (let t = q.from; t < q.to; t++) {
    const v = [0, 1, 2].map((n) => new T.Vector3().fromBufferAttribute(p, ix ? ix.getX(t * 3 + n) : t * 3 + n));
    if (q.at) for (const o of v) o.applyMatrix4(q.at);
    N.crossVectors(U.subVectors(v[1], v[0]), V.subVectors(v[2], v[0]));
    const s = N.length(),
      up = Math.abs(N.y) / s;
    if (s > 0.02 && up > 0.2 && up < 0.97) slopes.push(v);
  }
  if (!slopes.length) return l;
  return l.filter((o) => {
    RAY.direction.set(Math.sin(o.a), 0, Math.cos(o.a));
    RAY.origin.set(o.x, o.y + o.h * 0.35, o.z).addScaledVector(RAY.direction, 0.01);
    return !slopes.some((v) => RAY.intersectTriangle(v[0], v[1], v[2], false, HIT) && HIT.distanceTo(RAY.origin) < 0.6);
  });
}
/** Places along the rim of the highest flat roof, none under a ridge. */
export function roofOf(q: Shape): Slot[] {
  const p = q.geo.getAttribute('position'),
    ix = q.geo.index;
  if (!p) return [];
  let top = -1e9;
  const l: { y: number; x0: number; x1: number; z0: number; z1: number; s: number }[] = [];
  for (let t = q.from; t < q.to; t++) {
    const [i, j, k] = [0, 1, 2].map((n) => (ix ? ix.getX(t * 3 + n) : t * 3 + n));
    A.fromBufferAttribute(p, i);
    B.fromBufferAttribute(p, j);
    C.fromBufferAttribute(p, k);
    if (q.at) for (const v of [A, B, C]) v.applyMatrix4(q.at);
    top = Math.max(top, A.y, B.y, C.y);
    if (Math.abs(A.y - B.y) + Math.abs(A.y - C.y) > 1e-3) continue;
    const s = ((B.z - A.z) * (C.x - A.x) - (B.x - A.x) * (C.z - A.z)) / 2;
    if (s < 0.03) continue;
    l.push({
      y: A.y,
      x0: Math.min(A.x, B.x, C.x),
      x1: Math.max(A.x, B.x, C.x),
      z0: Math.min(A.z, B.z, C.z),
      z1: Math.max(A.z, B.z, C.z),
      s,
    });
  }
  // The widest one near the top: not the lawn, not the lid of a chimney.
  const low = Math.min(...l.map((r) => r.y)),
    r = l.filter((o) => o.y > low + 0.2 && o.y > top - 0.5).sort((o, n) => n.s - o.s || n.y - o.y)[0];
  if (!r || r.x1 - r.x0 < 0.24 || r.z1 - r.z0 < 0.24) return [];
  const out: Slot[] = [],
    along = (x0: number, z0: number, x1: number, z1: number, a: number) => {
      const n = Math.max(1, Math.min(4, Math.floor(Math.hypot(x1 - x0, z1 - z0) / 0.17)));
      for (let i = 0; i < n; i++) {
        const k = (i + 0.5) / n;
        out.push({ x: x0 + (x1 - x0) * k, y: r.y, z: z0 + (z1 - z0) * k, a, w: 0, h: 0, floor: 99 });
      }
    },
    e = 0.075;
  along(r.x0 + e, r.z1 - e, r.x1 - e, r.z1 - e, 0);
  along(r.x1 - e, r.z1 - e, r.x1 - e, r.z0 + e, Math.PI / 2);
  along(r.x1 - e, r.z0 + e, r.x0 + e, r.z0 + e, Math.PI);
  along(r.x0 + e, r.z0 + e, r.x0 + e, r.z1 - e, -Math.PI / 2);
  return out;
}
