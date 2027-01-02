/**
 * Tools of the stonemasons: outlines raised into walls, shapes turned on a lathe, lattices, arches, domes, cliffs. The
 * marvels are drawn with them (see marvels.ts). Everything ends up in a `Kit`, like any other building.
 */
import * as T from 'three';
import { SMALL } from './foliage.ts';
import { MATS } from './mats.ts';
import type { Kit } from './models.ts';

export type P2 = readonly [number, number];
export type P3 = readonly [number, number, number];
/** A colour, and the material it is made of when the colour alone does not say it (see MATS in models.ts). */
export type Paint = string | readonly [string, number];
/** Rows of windows drawn by the shader. `k`: kind (see `Win` in build.ts); `w`, `h`: size of one bay and of one floor. */
export interface Bays {
  k: number;
  w: number;
  h: number;
}
const col = new T.Color(),
  sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  add = (a: P3, b: P3): P3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit = (a: P3): P3 => {
    const l = Math.hypot(...a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Value of a table of [place, value] at `y`, straight between two entries. */
export function along(l: readonly P2[], y: number) {
  for (let i = 1; i < l.length; i++)
    if (y <= l[i][0]) return mix(l[i - 1][1], l[i][1], Math.max(0, (y - l[i - 1][0]) / (l[i][0] - l[i - 1][0] || 1)));
  return l[l.length - 1][1];
}

// --- Outlines, seen from above. Always turning the same way: front left, front right, back right, back left ---
export const rect = (w: number, d = w, x = 0, z = 0): P2[] => [
  [x - w / 2, z + d / 2],
  [x + w / 2, z + d / 2],
  [x + w / 2, z - d / 2],
  [x - w / 2, z - d / 2],
];
/** Regular or starry: the radius may depend on the angle, 0 towards the street. */
export const ring = (r: number | ((a: number, i: number) => number), n: number, x = 0, z = 0, from = 0): P2[] =>
  Array.from({ length: n }, (_, i) => {
    const a = from + (i / n) * Math.PI * 2,
      R = typeof r === 'number' ? r : r(a, i);
    return [x + Math.sin(a) * R, z + Math.cos(a) * R];
  });
/** A rectangle whose corners are cut in small steps, as art deco towers like them. */
export function notched(w: number, d: number, e: number, steps = 1): P2[] {
  const q: P2[] = [];
  // Front right corner, from the street round to the side; the three others mirror it.
  for (let i = 0; i <= steps; i++) {
    q.push([w / 2 - e * (steps - i), d / 2 - e * i]);
    if (i < steps) q.push([w / 2 - e * (steps - i), d / 2 - e * (i + 1)]);
  }
  const back = [...q].reverse();
  return [
    ...q,
    ...back.map(([x, z]): P2 => [x, -z]),
    ...q.map(([x, z]): P2 => [-x, -z]),
    ...back.map(([x, z]): P2 => [-x, z]),
  ];
}
export const turn = (l: readonly P2[], a: number, s = 1, x = 0, z = 0): P2[] =>
  l.map(([X, Z]) => [x + (X * Math.cos(a) + Z * Math.sin(a)) * s, z + (Z * Math.cos(a) - X * Math.sin(a)) * s]);

/** Where a decoration goes on a wall: from how far along it, how high, and how far out, to a point. */
export type Wall = (u: number, y: number, out: number) => P3;
export const flat =
  (x: number, z: number, ry = 0): Wall =>
  (u, y, out) => [x + u * Math.cos(ry) + out * Math.sin(ry), y, z - u * Math.sin(ry) + out * Math.cos(ry)];

export class Carver {
  constructor(public k: Kit) {}
  /** Facet of three or more corners, counter-clockwise from outside. `soft`: its own light at each corner. */
  face(v: readonly P3[], c: Paint, o: { glow?: number; uv?: P2[]; kind?: number; soft?: P3[] } = {}) {
    const { k } = this,
      name = typeof c === 'string' ? c : c[0],
      mat = typeof c === 'string' ? (MATS[c] ?? 0) : c[1],
      // Sum over all its edges: two corners in the same place do not spoil it.
      n = unit(v.slice(1, -1).reduce((s: P3, p, i): P3 => add(s, cross(sub(p, v[0]), sub(v[i + 2], v[0]))), [0, 0, 0])),
      seed = o.kind ? o.kind + 0.05 + k.rnd() * 0.9 : 0;
    col.set(name);
    for (let e = 1; e < v.length - 1; e++)
      for (const i of [0, e, e + 1]) {
        k.p.push(...v[i]);
        k.n.push(...(o.soft?.[i] ?? n));
        k.c.push(col.r, col.g, col.b);
        k.g.push(o.glow || -mat);
        const uv = o.uv?.[i];
        k.w.push(uv?.[0] ?? 0, uv?.[1] ?? 0, uv ? seed : 0);
      }
    return this;
  }
  /** The same facet from both sides: thin things that are seen from everywhere. */
  leaf(v: readonly P3[], c: Paint, glow = 0) {
    return this.face(v, c, { glow }).face([...v].reverse(), c, { glow });
  }
  /** Walls from one outline up to another. They must have the same number of corners. */
  skirt(a: readonly P2[], y0: number, b: readonly P2[], y1: number, c: Paint, o: { win?: Bays; glow?: number } = {}) {
    let u = 0;
    const W = o.win,
      floors = W ? Math.max(1, Math.round((y1 - y0) / W.h)) : 0;
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length,
        l = Math.hypot(a[j][0] - a[i][0], a[j][1] - a[i][1]);
      // Slivers are masonry, not windows.
      const bays = W ? Math.round(l / W.w) : 0,
        v: P3[] = [
          [a[i][0], y0, a[i][1]],
          [a[j][0], y0, a[j][1]],
          [b[j][0], y1, b[j][1]],
          [b[i][0], y1, b[i][1]],
        ];
      if (l < 1e-5 && Math.hypot(b[j][0] - b[i][0], b[j][1] - b[i][1]) < 1e-5) continue;
      this.face(v, c, {
        glow: o.glow,
        kind: bays ? W!.k : 0,
        uv: bays
          ? [
              [u, 0],
              [u + bays, 0],
              [u + bays, floors],
              [u, floors],
            ]
          : undefined,
      });
      u += bays;
    }
    return this;
  }
  /** A flat roof or floor of any outline. */
  lid(a: readonly P2[], y: number, c: Paint, glow = 0) {
    const m = a.reduce(([x, z], p) => [x + p[0] / a.length, z + p[1] / a.length], [0, 0]);
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      this.face(
        [
          [a[i][0], y, a[i][1]],
          [a[j][0], y, a[j][1]],
          [m[0], y, m[1]],
        ],
        c,
        { glow },
      );
    }
    return this;
  }
  /** An outline raised from `y0` to `y1` under a flat roof, narrower at the top by `s`, turned by `a`. */
  rise(
    l: readonly P2[],
    y0: number,
    y1: number,
    c: Paint,
    o: { win?: Bays; top?: Paint; s?: number; a?: number; glow?: number } = {},
  ) {
    const up = o.s !== undefined || o.a ? turn(l, o.a ?? 0, o.s ?? 1) : l;
    this.skirt(l, y0, up, y1, c, o);
    return o.s === 0 ? this : this.lid(up, y1, o.top ?? c, 0);
  }
  /**
   * Turned on a lathe: `profile` goes from the foot to the top as [radius, height]. Its edges stay sharp where it turns
   * by more than a third of a right angle. `paint` may depend on the angle (0 to 1) and on the height reached (0 to 1).
   * `z1`: how deep it is for a width of one.
   */
  spin(
    x: number,
    y: number,
    z: number,
    profile: readonly P2[],
    paint: Paint | ((a: number, h: number) => Paint),
    n = 16,
    o: { glow?: number; z1?: number; win?: Bays; from?: number; to?: number } = {},
  ) {
    const m = profile.length - 1,
      z1 = o.z1 ?? 1,
      from = o.from ?? 0,
      to = o.to ?? 1,
      dir = profile.slice(1).map(([r, h], i): P2 => {
        const l = Math.hypot(r - profile[i][0], h - profile[i][1]) || 1;
        return [(h - profile[i][1]) / l, (profile[i][0] - r) / l];
      }),
      // Light at each end of each segment: shared with its neighbour unless there is an edge between them.
      at = (i: number, end: number): P2 => {
        const q = dir[i + (end ? 1 : -1)],
          s = dir[i];
        if (!q || q[0] * s[0] + q[1] * s[1] < 0.86) return s;
        const l = Math.hypot(q[0] + s[0], q[1] + s[1]) || 1;
        return [(q[0] + s[0]) / l, (q[1] + s[1]) / l];
      },
      top = profile[m][1] - profile[0][1] || 1;
    for (let i = 0; i < m; i++) {
      const [r0, h0] = profile[i],
        [r1, h1] = profile[i + 1],
        [n0, n1] = [at(i, 0), at(i, 1)],
        W = o.win,
        floors = W ? Math.max(1, Math.round((h1 - h0) / W.h)) : 0,
        bays = W ? Math.max(1, Math.round((r0 * 6.283) / W.w / n)) : 0;
      if (Math.hypot(r1 - r0, h1 - h0) < 1e-6) continue;
      for (let s = 0; s < n; s++) {
        const u0 = mix(from, to, s / n),
          u1 = mix(from, to, (s + 1) / n),
          [a, b] = [u0 * Math.PI * 2, u1 * Math.PI * 2],
          p = (w: number, r: number, h: number): P3 => [x + Math.sin(w) * r, y + h, z + Math.cos(w) * r * z1],
          q = (w: number, d: P2): P3 => unit([Math.sin(w) * d[0], d[1], (Math.cos(w) * d[0]) / z1]),
          v = [p(a, r0, h0), p(b, r0, h0), p(b, r1, h1), p(a, r1, h1)],
          soft = [q(a, n0), q(b, n0), q(b, n1), q(a, n1)],
          uv: P2[] | undefined = W && [
            [s * bays, 0],
            [(s + 1) * bays, 0],
            [(s + 1) * bays, floors],
            [s * bays, floors],
          ],
          keep = r0 < 1e-5 ? [0, 2, 3] : r1 < 1e-5 ? [0, 1, 2] : [0, 1, 2, 3];
        this.face(
          keep.map((e) => v[e]),
          typeof paint === 'function' ? paint(mix(u0, u1, 0.5), ((h0 + h1) / 2 - profile[0][1]) / top) : paint,
          {
            glow: o.glow,
            soft: keep.map((e) => soft[e]),
            uv: uv && keep.map((e) => uv[e]),
            kind: W?.k,
          },
        );
      }
    }
    return this;
  }
  ball(x: number, y: number, z: number, r: number, c: Paint, n = 16, glow = 0) {
    const m = Math.max(4, n >> 1);
    return this.spin(
      x,
      y,
      z,
      Array.from({ length: m + 1 }, (_, i): P2 => {
        const a = (i / m) * Math.PI;
        return [Math.sin(a) * r, -Math.cos(a) * r];
      }),
      c,
      n,
      { glow },
    );
  }
  /** A square bar between two points: lattices, struts, cables. Its ends are left open, they are always inside something. */
  bar(a: P3, b: P3, w: number, c: Paint, glow = 0, h = w) {
    const d = unit(sub(b, a)),
      s = unit(Math.abs(d[1]) > 0.98 ? [1, 0, 0] : cross([0, 1, 0], d)),
      t = cross(d, s),
      p = (q: P3, i: number, j: number): P3 => [
        q[0] + (s[0] * i * w + t[0] * j * h) / 2,
        q[1] + (s[1] * i * w + t[1] * j * h) / 2,
        q[2] + (s[2] * i * w + t[2] * j * h) / 2,
      ],
      e: P2[] = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ];
    // `s`, `t`, `d` make a right-handed frame: going round them this way, every side looks out.
    for (let i = 0; i < 4; i++) {
      const [m, n] = [e[i], e[(i + 1) % 4]];
      this.face([p(a, ...m), p(a, ...n), p(b, ...n), p(b, ...m)], c, { glow });
    }
    return this;
  }
  /** A round bar between two points, wider at one end if asked. */
  rod(a: P3, b: P3, r: number, c: Paint, n = 8, r1 = r, glow = 0) {
    const d = unit(sub(b, a)),
      s = unit(Math.abs(d[1]) > 0.98 ? [1, 0, 0] : cross([0, 1, 0], d)),
      t = cross(d, s);
    for (let i = 0; i < n; i++) {
      const w = [i / n, (i + 1) / n].map((q): P3 => {
          const [C, S] = [Math.cos(q * 6.2832), Math.sin(q * 6.2832)];
          return [s[0] * C + t[0] * S, s[1] * C + t[1] * S, s[2] * C + t[2] * S];
        }),
        p = (q: P3, e: P3, R: number): P3 => [q[0] + e[0] * R, q[1] + e[1] * R, q[2] + e[2] * R];
      this.face([p(a, w[0], r), p(a, w[1], r), p(b, w[1], r1), p(b, w[0], r1)], c, {
        glow,
        soft: [w[0], w[1], w[1], w[0]],
      });
    }
    return this;
  }
  /** An opening under an arch, laid on a wall. `point`: 0 for a round arch, up to 1 for a pointed one. */
  arch(
    on: Wall,
    u: number,
    y: number,
    w: number,
    h: number,
    c: Paint,
    o: { out?: number; glow?: number; point?: number } = {},
  ) {
    const r = w / 2,
      e = o.out ?? 0.006,
      p = o.point ?? 0,
      up = r * (1 + p * 0.7),
      foot = Math.max(0, h - up),
      v: P3[] = [on(u - r, y, e), on(u + r, y, e)];
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI,
        x = Math.cos(a) * r,
        // A pointed arch is two arcs that meet: their middle is lifted.
        s = Math.sin(a) * (1 - p) + p * (1 - Math.abs(Math.cos(a)) ** 1.7);
      v.push(on(u + x, y + foot + s * up, e));
    }
    return this.face(v, c, { glow: o.glow });
  }
  /** The stones around an arch, standing out of the wall. */
  hood(
    on: Wall,
    u: number,
    y: number,
    w: number,
    h: number,
    t: number,
    c: Paint,
    o: { out?: number; point?: number } = {},
  ) {
    const r = w / 2,
      e = o.out ?? 0.02,
      p = o.point ?? 0,
      line = (R: number): P2[] => {
        const up = R * (1 + p * 0.7),
          foot = Math.max(0, h - r * (1 + p * 0.7)),
          l: P2[] = [[u + R, y]];
        for (let i = 0; i <= 8; i++) {
          const a = (i / 8) * Math.PI,
            s = Math.sin(a) * (1 - p) + p * (1 - Math.abs(Math.cos(a)) ** 1.7);
          l.push([u + Math.cos(a) * R, y + foot + s * up]);
        }
        l.push([u - R, y]);
        return l;
      },
      [a, b] = [line(r), line(r + t)];
    for (let i = 0; i < a.length - 1; i++) {
      this.face([on(...a[i], e), on(...b[i], e), on(...b[i + 1], e), on(...a[i + 1], e)], c);
      this.face([on(...b[i], e), on(...b[i], 0), on(...b[i + 1], 0), on(...b[i + 1], e)], c);
      this.face([on(...a[i + 1], e), on(...a[i + 1], 0), on(...a[i], 0), on(...a[i], e)], c);
    }
    return this;
  }
  /** Any flat shape cut out of a plate and laid on a wall, `t` thick. Corners as [along, height], counter-clockwise. */
  plate(on: Wall, l: readonly P2[], t: number, c: Paint, glow = 0, out = 0) {
    this.face(
      l.map(([u, y]) => on(u, y, out + t)),
      c,
      { glow },
    );
    for (let i = 0; i < l.length; i++) {
      const [a, b] = [l[i], l[(i + 1) % l.length]];
      this.face([on(...a, out), on(...b, out), on(...b, out + t), on(...a, out + t)], c, { glow });
    }
    return this;
  }
  /** A column: base, shaft a little thinner at the top, capital. */
  column(x: number, y: number, z: number, r: number, h: number, c: Paint, n = 10, cap = 1.45) {
    const e = Math.min(h * 0.09, r * 1.3);
    this.spin(
      x,
      y,
      z,
      [
        [r * 1.35, 0],
        [r * 1.35, e * 0.5],
        [r, e],
        [r * 0.84, h - e],
        [r * cap, h - e * 0.4],
      ],
      c,
      n,
    );
    this.k.box(x, y + h - e * 0.4, z, r * 2.7, e * 0.4, r * 2.7, typeof c === 'string' ? c : c[0]);
    return this;
  }
  /** Draws around the origin, then leans, turns, scales and moves the lot. */
  put(x: number, y: number, z: number, ry: number, draw: () => void, s = 1, lean = 0) {
    const { p, n, trees } = this.k,
      [from, wood] = [p.length, trees.length];
    draw();
    const [c, q, C, Q] = [Math.cos(ry), Math.sin(ry), Math.cos(lean), Math.sin(lean)];
    for (const [l, k, a, b, d] of [
      [p, s, x, y, z],
      [n, 1, 0, 0, 0],
    ] as const)
      for (let i = from; i < l.length; i += 3) {
        // Leaning is a turn around the axis that runs away from the street.
        const X = l[i] * C + l[i + 1] * Q,
          Y = l[i + 1] * C - l[i] * Q,
          Z = l[i + 2];
        l[i] = a + (X * c + Z * q) * k;
        l[i + 1] = b + Y * k;
        l[i + 2] = d + (Z * c - X * q) * k;
      }
    for (let i = wood; i < trees.length; i += 7) {
      const [X, Z] = [trees[i], trees[i + 2]];
      trees[i] = x + (X * c + Z * q) * s;
      trees[i + 1] = y + trees[i + 1] * s;
      trees[i + 2] = z + (Z * c - X * q) * s;
      trees[i + 3] *= s;
    }
    return this;
  }
  /** Bulbous dome with a finial. `paint` as in `spin`. */
  onion(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    paint: Paint | ((a: number, h: number) => Paint),
    n = 20,
    tip: Paint = '#e9c65a',
  ) {
    const l: P2[] = (
      [
        [0.72, 0],
        [0.9, 0.08],
        [1, 0.2],
        [0.98, 0.32],
        [0.86, 0.45],
        [0.64, 0.58],
        [0.4, 0.7],
        [0.2, 0.82],
        [0.08, 0.93],
        [0.02, 1],
      ] as const
    ).map(([a, b]) => [a * r, b * h]);
    this.spin(x, y, z, l, paint, n);
    this.k.cyl(x, y + h * 0.97, z, r * 0.035, r * 0.02, h * 0.28, typeof tip === 'string' ? tip : tip[0], 6);
    return this.ball(x, y + h * 1.06, z, r * 0.09, tip, 8);
  }
  /**
   * A curved roof of the Far East around a tower: it overhangs by `out`, its corners turn up by `lift`. `w`, `d`: size of
   * the storey above, at the height `y + h`.
   */
  eaves(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    out: number,
    c: Paint,
    lift = 0.06,
    edge: Paint = '#efe9dc',
  ) {
    const n = 8,
      m = 4;
    for (let side = 0; side < 4; side++) {
      const [a, b] = side % 2 ? [d / 2, w / 2] : [w / 2, d / 2],
        ry = (side * Math.PI) / 2,
        on = flat(x, z, ry),
        at = (i: number, j: number, under = 0): P3 => {
          const u = (i / n) * 2 - 1,
            t = j / m,
            e = out * (1 - t),
            // Steep near the wall, almost level at the edge, and lifted towards the corners.
            fall = h * (1 - (1 - t) ** 1.9) + lift * Math.abs(u) ** 5 * (1 - t) ** 1.5;
          return on(u * (a + e), y + fall - under, b + e);
        };
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < m; j++) this.face([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], c);
        this.face([at(i, 0, 0.022), at(i + 1, 0, 0.022), at(i + 1, 0), at(i, 0)], edge);
        this.face(
          [
            at(i + 1, 0, 0.022),
            at(i, 0, 0.022),
            on(((i / n) * 2 - 1) * a, y + h * 0.4, b),
            on((((i + 1) / n) * 2 - 1) * a, y + h * 0.4, b),
          ],
          edge,
        );
      }
      // Ridge running down to the corner.
      for (let j = 0; j < m; j++) this.bar(at(n, j), at(n, j + 1), 0.02, c);
    }
    return this;
  }
  /** Living rock: a block whose skin is broken into ledges, layer upon layer. `shape`: half width and depth at a height. */
  rock(
    x: number,
    z: number,
    h: number,
    shape: (t: number, a: number) => number,
    paint: (t: number, a: number) => Paint,
    n = 26,
    m = 12,
    rough = 0.12,
    flatTop = false,
  ) {
    const wob = (i: number, j: number) => {
        const q = Math.sin((i % n) * 12.9898 + j * 78.233) * 43758.5453;
        return q - Math.floor(q);
      },
      at = (i: number, j: number): P3 => {
        const a = (i / n) * Math.PI * 2,
          t = j / m,
          r = Math.max(0, shape(t, a)) * (1 + (wob(i, j) - 0.5) * rough * 2);
        return [
          x + Math.sin(a) * r,
          -0.3 + (h + 0.3) * t + (j && j < m ? (wob(i, j + 40) - 0.5) * (h / m) * 0.5 : 0),
          z + Math.cos(a) * r,
        ];
      };
    // Broken by the frost, then worn by the rain: the edges of the blocks show, none of them cuts.
    const worn = (i: number, j: number) =>
      unit(cross(sub(at(i + 1, j), at(i - 1 + n, j)), sub(at(i, Math.min(m, j + 1)), at(i, Math.max(0, j - 1)))));
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++) {
        const c = paint((j + 0.5) / m, ((i + 0.5) / n) * Math.PI * 2),
          v = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)],
          w = [worn(i, j), worn(i + 1, j), worn(i + 1, j + 1), worn(i, j + 1)];
        for (const l of [
          [0, 1, 2],
          [0, 2, 3],
        ]) {
          const own = unit(cross(sub(v[l[1]], v[l[0]]), sub(v[l[2]], v[l[0]])));
          this.face(
            l.map((q) => v[q]),
            c,
            { soft: l.map((q) => unit(add(add(w[q], w[q]), own))) },
          );
        }
      }
    if (flatTop)
      this.lid(
        Array.from({ length: n }, (_, i): P2 => {
          const p = at(i, m);
          return [p[0], p[2]];
        }),
        h,
        paint(1, 0),
      );
    return this;
  }
  /** A lump of carved stone: from afar, a crowd of statues. */
  tuftStone(at: P3, r: number, c: Paint) {
    return this.spin(
      at[0],
      at[1] - r,
      at[2],
      [
        [r * 0.5, 0],
        [r * 0.7, r * 0.7],
        [r * 0.35, r * 1.3],
        [r * 0.42, r * 1.6],
        [0, r * 2],
      ],
      c,
      6,
    );
  }
  /** Leaves in one tuft, cheap enough to cover a tower with them. */
  tuft(x: number, y: number, z: number, r: number, c = '#5b9a4a') {
    const { k } = this,
      { p, light } = SMALL[Math.floor(r * 997) % 3],
      turn = k.rnd() * 6.28,
      [C, S] = [Math.cos(turn) * r * 1.2, Math.sin(turn) * r * 1.2],
      tall = r * (0.95 + k.rnd() * 0.45);
    col.set(c);
    for (let i = 0; i < light.length; i++) {
      const [a, b, e] = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]],
        [X, Y, Z] = [a * C + e * S, b * tall, e * C - a * S],
        n = unit([X, Y + r * 0.4, Z]),
        q = light[i] * Math.min(1.08, 0.86 + b * 0.24);
      k.p.push(x + X, y + Y, z + Z);
      k.n.push(...n);
      k.c.push(col.r * q, col.g * q, col.b * q);
      k.g.push(-10);
      k.w.push(0, 0, 0);
    }
    return this;
  }
}
