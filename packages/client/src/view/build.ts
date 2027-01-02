/**
 * Building generator: no two alike. Each facade is computed from the building seed, the style imposed by the planning
 * rules, the decade of construction, the number of floors and its immediate neighbours.
 * Windows are drawn by the shader (see `lit` in view.ts): a tower costs a few dozen triangles.
 */

import type { BuildingDTO } from '@mandat/shared';
import * as T from 'three';
import { coatBuilding } from './cladding.ts';
import { PAINT, still, stillOf } from './fleet.ts';
import { clipped, garden, SMALL } from './foliage.ts';
import { oddHouse, oddRow, oddTower, oddWorks } from './forms.ts';
import { grown, scars } from './grown.ts';
import { CAR, DOOR, GARAGE, HOME, OFFICE, TERRACE } from './measures.ts';
import { blind, chimney, gate, porch, sill, silo, solar, teeth, wicket } from './millwork.ts';
import { BANK, CAP, MANSARD, TREE, type Yard } from './models.ts';
import { MOODS, moodOf, PLAIN, washOf } from './moods.ts';
import { type Outdoor, outdoor, ROOM } from './outdoor.ts';
import { patina } from './patina.ts';
import { bare, cut, footing, props, steps, top, turned } from './rise.ts';
import { equip } from './rooftop.ts';
import { plant, storefront } from './shops.ts';
import { renewed, reskin } from './upgrades.ts';
import { around } from './wrap.ts';

type C = string;
/** Greens of the garden trees. */
const LEAVES = ['#5b9a4a', '#6fae4d', '#4a8a4d', '#7cb255', '#8fbf5a'],
  tmp = new T.Color(),
  cache = new Map<C, [number, number, number]>();
const rgb = (c: C) => {
  let r = cache.get(c);
  if (!r) {
    tmp.set(c);
    r = [tmp.r, tmp.g, tmp.b];
    cache.set(c, r);
  }
  return r;
};
/** Windows: 1 classic, 2 glazed bands, 3 shopfront, 4 shutters, 5 workshop glazing. */
export interface Win {
  k: number;
  u: number;
  v: number;
  d?: number;
}
interface O {
  win?: Win;
  glow?: number;
  ry?: number;
  top?: C;
  /** Walls shared with a neighbour, left and right: nobody opens a window there. */
  shut?: readonly [boolean, boolean];
}

export class Raw {
  /** See `Kit.trees`. */
  trees: number[] = [];
  /** See `Kit.loose`: those of the building being drawn. */
  loose: number[] = [];
  p: number[] = [];
  n: number[] = [];
  c: number[] = [];
  g: number[] = [];
  w: number[] = [];
  /** Shader material (see SURFACE) for each colour, given the style of the current building. */
  mat = new Map<C, number>();
  /** Where the car of the house stands, see `drive`. */
  yard: Yard | null = null;
  /** Where the building being drawn starts among the corners. */
  private first = 0;
  private ox = 0;
  private oy = 0;
  /** Height of the ground under the building being drawn. */
  get floor() {
    return this.oy;
  }
  /** Middle of the plot being drawn, and which way it looks. */
  get place() {
    return { x: this.ox, z: this.oz, turn: Math.atan2(this.sn, this.cs) };
  }
  private oz = 0;
  private cs = 1;
  private sn = 0;
  private s = 1;
  private f = 1;
  private dark = false;
  /** Nuance of this very building, laid over its walls and roof. White: none. */
  wash: readonly number[] = PLAIN;
  at(x: number, y: number, z: number, rot: number, seed: number, shade = 1, dark = false) {
    this.ox = x;
    this.oy = y;
    this.oz = z;
    this.cs = Math.cos(rot);
    this.sn = Math.sin(rot);
    this.s = (seed % 2147483646) + 1;
    this.first = this.p.length;
    this.yard = null;
    this.f = shade;
    this.dark = dark;
    this.wash = PLAIN;
    for (let i = 0; i < 4; i++) this.r();
    return this;
  }
  r() {
    this.s = (this.s * 16807) % 2147483647;
    return this.s / 2147483647;
  }
  pick<X>(l: readonly X[]) {
    return l[Math.min(l.length - 1, (this.r() * l.length) | 0)];
  }
  has(p: number) {
    return this.r() < p;
  }
  rng(a: number, b: number) {
    return a + (b - a) * this.r();
  }
  /** Height of the roof above a point of the plot, among what was drawn since `from`. 0 when only the sky is there. */
  deck(from: number, x: number, z: number) {
    const X = this.ox + x * this.cs + z * this.sn,
      Z = this.oz - x * this.sn + z * this.cs,
      p = this.p;
    let best = 0;
    for (let i = from; i < p.length; i += 9) {
      if (this.n[i + 1] < 0.45) continue;
      // Most of them are nowhere near.
      if ((p[i] < X && p[i + 3] < X && p[i + 6] < X) || (p[i] > X && p[i + 3] > X && p[i + 6] > X)) continue;
      if ((p[i + 2] < Z && p[i + 5] < Z && p[i + 8] < Z) || (p[i + 2] > Z && p[i + 5] > Z && p[i + 8] > Z)) continue;
      const side = (a: number, b: number) =>
          (p[i + b] - p[i + a]) * (Z - p[i + a + 2]) - (p[i + b + 2] - p[i + a + 2]) * (X - p[i + a]),
        [s, t, u] = [side(0, 3), side(3, 6), side(6, 0)];
      if (!((s >= 0 && t >= 0 && u >= 0) || (s <= 0 && t <= 0 && u <= 0))) continue;
      const all = s + t + u;
      if (!all) continue;
      // Weights of the three corners give the height at that very point.
      best = Math.max(best, (p[i + 1] * t + p[i + 4] * u + p[i + 7] * s) / all - this.oy);
    }
    return best;
  }
  /** Largest wall that looks away from the street, or at it with `front`, among what was drawn since `from`: things hang on it, not in the air. */
  back(from: number, front = false) {
    let best: { x0: number; x1: number; y0: number; y1: number; z: number } | null = null,
      top = 0.02;
    for (let i = from; i < this.p.length; i += 9) {
      const nz = this.n[i] * this.sn + this.n[i + 2] * this.cs;
      if ((front ? -nz : nz) > -0.95) continue;
      const w = { x0: 9, x1: -9, y0: 9, y1: -9, z: 0 };
      for (let j = i; j < i + 9; j += 3) {
        const dx = this.p[j] - this.ox,
          dz = this.p[j + 2] - this.oz,
          x = dx * this.cs - dz * this.sn,
          y = this.p[j + 1] - this.oy;
        w.x0 = Math.min(w.x0, x);
        w.x1 = Math.max(w.x1, x);
        w.y0 = Math.min(w.y0, y);
        w.y1 = Math.max(w.y1, y);
        w.z = dx * this.sn + dz * this.cs;
      }
      // Each triangle of a wall spans it from corner to corner.
      const area = (w.x1 - w.x0) * (w.y1 - Math.max(0, w.y0));
      if (area > top) {
        top = area;
        best = w;
      }
    }
    return best;
  }
  /** Words are written last, once a mirrored building has been turned over: `m` is -1 there, see millwork.ts. */
  words: ((m: number) => void)[] = [];
  /** People live here: see `face`. */
  home = false;
  /** Facet with 3 or 4 vertices, counter-clockwise when seen from outside. */
  /** `own`: normals of a bent sheet, one for each corner; without them the face is flat. */
  face(v: number[][], c: C, glow = 0, uv?: number[][], kind = 0, own?: number[][]) {
    const [a, b, d] = v,
      ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = d[0] - a[0],
      vy = d[1] - a[1],
      vz = d[2] - a[2];
    let nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const L = Math.hypot(nx, ny, nz) || 1;
    nx /= L;
    ny /= L;
    nz /= L;
    const q = rgb(c),
      f = this.f,
      mt = this.mat.get(c) ?? 0,
      // Built stuff only: stone, brick, render, wood, metal, tiles. Never lawns, paving or cars.
      t = (mt > 0 && mt < 6) || mt === 8 ? this.wash : PLAIN,
      // Glazed homes (6) look like offices (2), but light up when their people come home.
      sd = kind ? (kind === 2 && this.home ? 6 : kind) + (this.dark ? 10 : 0) + 0.05 + this.r() * 0.9 : 0;
    // Lawns and their banks are lit like the ground around them.
    if (mt === 9) [nx, ny, nz] = [0, 1, 0];
    for (const i of v.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) {
      const e = v[i];
      this.p.push(this.ox + e[0] * this.cs + e[2] * this.sn, this.oy + e[1], this.oz - e[0] * this.sn + e[2] * this.cs);
      const [X, Y, Z] = own?.[i] ?? [nx, ny, nz];
      this.n.push(X * this.cs + Z * this.sn, Y, -X * this.sn + Z * this.cs);
      this.c.push(q[0] * f * t[0], q[1] * f * t[1], q[2] * f * t[2]);
      this.g.push(glow ? (this.dark ? 0 : glow) : -mt);
      if (uv) this.w.push(uv[i][0], uv[i][1], sd);
      else this.w.push(0, 0, 0);
    }
    return this;
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: C, o: O = {}) {
    const a = w / 2,
      b = d / 2,
      C = o.ry ? Math.cos(o.ry) : 1,
      S = o.ry ? Math.sin(o.ry) : 0,
      P = (X: number, Y: number, Z: number) => [x + X * C + Z * S, y + Y, z - X * S + Z * C],
      W = o.win,
      gl = o.glow ?? 0;
    const side = (p: number[], q: number[], n: number, open = true) => {
      const l = P(p[0], 0, p[1]),
        r = P(q[0], 0, q[1]),
        t = P(q[0], h, q[1]),
        s = P(p[0], h, p[1]);
      this.face(
        [l, r, t, s],
        c,
        gl,
        open
          ? W && [
              [0, 0],
              [n, 0],
              [n, W.v],
              [0, W.v],
            ]
          : undefined,
        open ? W?.k : 0,
      );
    };
    // A name board runs over two shop windows: never half a board at the end of a wall.
    const fit = (n: number) => (W?.k === 3 ? Math.max(2, Math.round(n / 2) * 2) : n),
      nd = W ? fit(W.d ?? Math.max(1, Math.round((W.u * d) / w))) : 0,
      nu = fit(W?.u ?? 0);
    side([-a, b], [a, b], nu);
    side([a, b], [a, -b], nd, !o.shut?.[1]);
    side([a, -b], [-a, -b], nu);
    side([-a, -b], [-a, b], nd, !o.shut?.[0]);
    return this.face([P(-a, h, b), P(a, h, b), P(a, h, -b), P(-a, h, -b)], o.top ?? (W?.k === 2 ? '#c9c6bd' : c), gl);
  }
  /** Gable roof; `turn`: ridge running front to back. */
  gable(x: number, y: number, z: number, w: number, h: number, d: number, roof: C, wall: C, turn = false) {
    const a = w / 2,
      b = d / 2,
      P = (X: number, Y: number, Z: number) => [x + X, y + Y, z + Z];
    if (turn)
      return this.face([P(a, 0, b), P(a, 0, -b), P(0, h, -b), P(0, h, b)], roof)
        .face([P(-a, 0, -b), P(-a, 0, b), P(0, h, b), P(0, h, -b)], roof)
        .face([P(-a, 0, b), P(a, 0, b), P(0, h, b)], wall)
        .face([P(a, 0, -b), P(-a, 0, -b), P(0, h, -b)], wall);
    return this.face([P(-a, 0, b), P(a, 0, b), P(a, h, 0), P(-a, h, 0)], roof)
      .face([P(a, 0, -b), P(-a, 0, -b), P(-a, h, 0), P(a, h, 0)], roof)
      .face([P(a, 0, b), P(a, 0, -b), P(a, h, 0)], wall)
      .face([P(-a, 0, -b), P(-a, 0, b), P(-a, h, 0)], wall);
  }
  /** Mansard between two party walls: steep at the front and at the back, upright where the neighbours are. */
  attic(x: number, y: number, z: number, w: number, h: number, d: number, c: C, wall: C, top: C, win: Win) {
    const a = w / 2,
      b = d / 2,
      B = b - h * 0.42,
      P = (X: number, Y: number, Z: number) => [x + X, y + Y, z + Z],
      u = [
        [0, 0],
        [win.u, 0],
        [win.u, 1],
        [0, 1],
      ];
    return this.face([P(-a, 0, b), P(a, 0, b), P(a, h, B), P(-a, h, B)], c, 0, u, win.k)
      .face([P(a, 0, -b), P(-a, 0, -b), P(-a, h, -B), P(a, h, -B)], c, 0, u, win.k)
      .face([P(a, 0, b), P(a, 0, -b), P(a, h, -B), P(a, h, B)], wall)
      .face([P(-a, 0, -b), P(-a, 0, b), P(-a, h, B), P(-a, h, -B)], wall)
      .gable(x, y + h, z, w, h * 0.3, B * 2, top, wall);
  }
  /** Hip or mansard roof depending on `t`, the share of its width where the slopes stop; see `Kit.hip`. */
  hip(x: number, y: number, z: number, w: number, h: number, d: number, c: C, t = 0.5, top?: C, win?: Win): this {
    const a = w / 2,
      b = d / 2,
      lawn = this.mat.get(c) === 9,
      // Nobody leaves a hole in a roof: slopes meet along a ridge, or stop under the second roof of a mansard.
      i = Math.min(a, b) * (lawn || t >= MANSARD ? 1 - t : 0.998),
      A = a - i,
      B = b - i,
      P = (X: number, Y: number, Z: number) => [x + X, y + Y, z + Z],
      u = win && [
        [0, 0],
        [win.u, 0],
        [win.u, 1],
        [0, 1],
      ];
    for (const [e, w, x0, z0] of [
      [a, A, 0, 1],
      [b, B, 1, 0],
      [a, A, 0, -1],
      [b, B, -1, 0],
    ]) {
      // `s` along the eaves from the left, seen from outside; `o`: how far out, below and above.
      const q = (s: number, y: number, o: number) => P(x0 * o + z0 * s, y, z0 * o - x0 * s),
        [o0, o1] = x0 ? [a, A] : [b, B];
      if (u)
        // Windows stand upright between the slanted corners.
        this.face([q(-w, 0, o0), q(w, 0, o0), q(w, h, o1), q(-w, h, o1)], c, 0, u, win?.k)
          .face([q(-e, 0, o0), q(-w, 0, o0), q(-w, h, o1)], c)
          .face([q(w, 0, o0), q(e, 0, o0), q(w, h, o1)], c);
      else this.face([q(-e, 0, o0), q(e, 0, o0), q(w, h, o1), q(-w, h, o1)], c);
    }
    if (!lawn && t >= MANSARD) return this.hip(x, y + h, z, A * 2, Math.min(A, B) * CAP, B * 2, top ?? c, 0);
    if (B > 0.004 || A > 0.004) this.face([P(-A, h, B), P(A, h, B), P(A, h, -B), P(-A, h, -B)], top ?? c);
    return this;
  }
  cyl(x: number, y: number, z: number, r0: number, r1: number, h: number, c: C, sides = 8, o: O = {}) {
    // Tanks, silos and chimneys are round: enough sides for their size, lit as one curve. Up to six sides, or with
    // windows, the corners are meant: posts, turrets, towers.
    const R = Math.max(r0, r1),
      curved = sides > 6 && !o.win,
      n = curved ? Math.max(sides, R > 0.3 ? 28 : R > 0.12 ? 20 : R > 0.05 ? 14 : 10) : sides,
      lean = (r0 - r1) / (Math.hypot(h, r0 - r1) || 1),
      flat = h / (Math.hypot(h, r0 - r1) || 1);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832,
        b = ((i + 1) / n) * 6.2832,
        A = [Math.sin(a), Math.cos(a)],
        B = [Math.sin(b), Math.cos(b)],
        W = o.win,
        u = W && [
          [(i * W.u) / n, 0],
          [((i + 1) * W.u) / n, 0],
          [((i + 1) * W.u) / n, W.v],
          [(i * W.u) / n, W.v],
        ];
      const v = [
        [x + A[0] * r0, y, z + A[1] * r0],
        [x + B[0] * r0, y, z + B[1] * r0],
        [x + B[0] * r1, y + h, z + B[1] * r1],
        [x + A[0] * r1, y + h, z + A[1] * r1],
      ];
      const from = this.n.length;
      this.face(r1 > 0.001 ? v : v.slice(0, 3), c, o.glow ?? 0, u, W?.k);
      if (curved)
        for (let q = from, k = 0; q < this.n.length; q += 3, k++) {
          const p = (r1 > 0.001 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2])[k];
          [this.w[q], this.w[q + 1], this.w[q + 2]] = around(v[p][0] - x, v[p][2] - z, R);
          const [s, e] = (r1 > 0.001 ? [A, B, B, A, B, A] : [A, B, B])[k];
          this.n[q] = (s * this.cs + e * this.sn) * flat;
          this.n[q + 1] = lean;
          this.n[q + 2] = (e * this.cs - s * this.sn) * flat;
        }
      if (r1 > 0.001) this.face([v[3], v[2], [x, y + h, z]], o.top ?? c, o.glow ?? 0);
    }
    return this;
  }
  /** What the building stands on: see `plot` in models.ts. */
  plot(c: C) {
    const w = 0.98;
    if (this.mat.get(c) === 9) {
      this.hip(0, 0.02 - BANK, 0, w + BANK, BANK, w + BANK, c, w / (w + BANK));
      return this.box(0, -1.2, 0, w + BANK / 2, 1.18, w + BANK / 2, '#b0a999');
    }
    return this.box(0, -1.2, 0, w - 0.03, 1.2, w - 0.03, '#b0a999').box(0, -0.012, 0, w, 0.032, w, c);
  }
  /** Parapet: the hollow rim of a flat roof. */
  rim(x: number, y: number, z: number, w: number, d: number, c: C, h = 0.045, t = 0.028) {
    return this.box(x, y, z + d / 2 - t / 2, w, h, t, c)
      .box(x, y, z - d / 2 + t / 2, w, h, t, c)
      .box(x + w / 2 - t / 2, y, z, t, h, d - t * 2, c)
      .box(x - w / 2 + t / 2, y, z, t, h, d - t * 2, c);
  }
  /** Masonry chimney and its pots. */
  stack(x: number, y: number, z: number, h: number, w = 0.05, d = 0.07) {
    this.box(x, y, z, w, h, d, '#9a5a45').box(x, y + h, z, w + 0.014, 0.012, d + 0.014, '#cbbfae');
    // Pots of baked clay under their collar, black inside.
    for (const s of [-1, 1])
      this.cyl(x, y + h + 0.012, z + s * d * 0.22, 0.0115, 0.009, 0.02, '#b8694a', 9)
        .cyl(x, y + h + 0.032, z + s * d * 0.22, 0.0112, 0.0112, 0.004, '#a65c40', 9)
        .cyl(x, y + h + 0.0362, z + s * d * 0.22, 0.0068, 0.0068, 0.0006, '#2b2624', 9);
    return this;
  }
  /** Rooftop ventilation unit. */
  vent(x: number, y: number, z: number, s = 1) {
    return this.box(x, y, z, 0.1 * s, 0.05 * s, 0.075 * s, '#c3cace', { top: '#8d979d' }).cyl(
      x,
      y + 0.05 * s,
      z,
      0.027 * s,
      0.027 * s,
      0.008,
      '#565f66',
      7,
    );
  }
  /** Remembers where a bush stands, for the leaves it gets when seen from the ground. `from`: its first corner. */
  private leafy(from: number, x: number, y: number, z: number, s: number, c: C) {
    for (let i = from + 2; i < this.w.length; i += 3) this.w[i] = TREE;
    this.trees.push(
      this.ox + x * this.cs + z * this.sn,
      this.oy + y,
      this.oz - x * this.sn + z * this.cs,
      -s,
      ...(rgb(c) as [number, number, number]),
    );
  }
  /**
   * A tuft of leaves at `at`, `R` wide, in a plant whose heart is `heart`: the light turns around the whole plant, and its
   * underside stays dark.
   */
  private puff(at: number[], R: number, heart: number[], reach: number, c: C, fine = false, tall = 0.92) {
    const { p: round, light } = SMALL[Math.floor(R * 997) % 3],
      wide = R * (fine ? 1.05 : 1.12),
      q = rgb(c),
      mt = LEAVES.includes(c) ? 10 : (this.mat.get(c) ?? 10),
      turn = this.r() * 6.28,
      [C, S] = [Math.cos(turn), Math.sin(turn)];
    for (let i = 0; i < round.length; i += 3) {
      const a = round[i] * C + round[i + 2] * S,
        e = round[i + 1],
        b = round[i + 2] * C - round[i] * S,
        [vx, vy, vz] = [at[0] + a * wide, at[1] + e * wide * tall, at[2] + b * wide],
        [nx, ny, nz] = [vx - heart[0] + a * R * 0.6, vy - heart[1] + e * R * 0.6, vz - heart[2] + b * R * 0.6],
        l = Math.hypot(nx, ny, nz) || 1,
        f = this.f * Math.min(1.08, 0.8 + ((vy - heart[1]) / reach) * 0.4) * light[i / 3];
      this.p.push(this.ox + vx * this.cs + vz * this.sn, this.oy + vy, this.oz - vx * this.sn + vz * this.cs);
      this.n.push((nx * this.cs + nz * this.sn) / l, ny / l, (nz * this.cs - nx * this.sn) / l);
      this.c.push(q[0] * f, q[1] * f, q[2] * f);
      this.g.push(-mt);
      this.w.push(0, 0, 0);
    }
  }
  bush(x: number, z: number, r: number, c: C) {
    const from = this.w.length;
    for (const [a, b, e, q] of [
      [0, 0.55, 0, 0.85],
      [0.5, 0.4, 0.25, 0.6],
      [-0.4, 0.42, -0.3, 0.62],
    ])
      this.puff([x + a * r, b * r, z + e * r], q * r, [x, 0, z], r, c);
    this.leafy(from, x, 0, z, r * 5.6, c);
    return this;
  }
  /** A shrub on a roof, or anywhere above the ground. */
  shrub(x: number, y: number, z: number, r: number) {
    const from = this.w.length,
      oy = this.oy,
      c = this.pick(LEAVES);
    this.oy += y;
    this.puff([x, r * 0.55, z], r, [x, 0, z], r, c);
    this.leafy(from, x, 0, z, r * 5.6, c);
    this.oy = oy;
    return this;
  }
  /** A clipped hedge, `w` by `d`. */
  hedge(x: number, z: number, w: number, h: number, d: number, c: C, y = 0.02) {
    const from = this.w.length,
      long = Math.max(w, d),
      n = Math.max(1, Math.round(long / 0.05));
    for (const [v, own] of clipped(x, z, w, h, d, 0.16))
      this.face(
        v.map(([X, Y, Z]) => [X, Y + y, Z]),
        c,
        0,
        undefined,
        0,
        own,
      );
    for (let i = 0; i < n; i++) {
      const at = ((i + 0.5) / n - 0.5) * (long - 0.03);
      this.leafy(from, w > d ? x + at : x, y - 0.005, w > d ? z : z + at, h * 5.4, c);
    }
    return this;
  }
  tree(x: number, z: number, s: number, y = 0.02) {
    // Nothing takes root in a slab: up there, trees grow in tubs.
    if (y > 0.15) {
      this.cyl(x, y, z, 0.006 + 0.034 * s, 0.008 + 0.046 * s, 0.056 * s, '#8f8a80', 6);
      y += 0.05 * s;
    }
    const c = this.pick(LEAVES),
      from = this.w.length;
    this.cyl(x, y, z, 0.013 * s, 0.009 * s, 0.11 * s, '#5f4934', 7);
    // The form comes from the place, not from the dice: the rest of the building stays as it was.
    for (const [X, Y, Z, R, tall, fine] of garden(x, z, s))
      this.puff([x + X * s, y + Y * s, z + Z * s], R * s, [x, y + 0.15 * s, z], 0.17 * s, c, !!fine, tall);
    for (let i = from + 2; i < this.w.length; i += 3) this.w[i] = TREE;
    this.trees.push(
      this.ox + x * this.cs + z * this.sn,
      this.oy + y,
      this.oz - x * this.sn + z * this.cs,
      s,
      ...(rgb(c) as [number, number, number]),
    );
    return this;
  }
  /**
   * Is this place of the plot free? `low` is the half-size kept clear of everything on the lawn (beds, paths, pools),
   * `high` the one kept clear of what is taller than a hedge.
   */
  private room(x: number, z: number, low: readonly [number, number], high: readonly [number, number]) {
    const X = this.ox + x * this.cs + z * this.sn,
      Z = this.oz - x * this.sn + z * this.cs,
      turned = Math.abs(this.sn) > 0.7,
      p = this.p;
    for (let i = this.first; i < p.length; i += 9) {
      const top = Math.max(p[i + 1], p[i + 4], p[i + 7]) - this.oy;
      if (top < 0.022) continue;
      const [a, b] = top < 0.09 ? low : high,
        [w, d] = turned ? [b, a] : [a, b];
      if (
        Math.min(p[i], p[i + 3], p[i + 6]) < X + w &&
        Math.max(p[i], p[i + 3], p[i + 6]) > X - w &&
        Math.min(p[i + 2], p[i + 5], p[i + 8]) < Z + d &&
        Math.max(p[i + 2], p[i + 5], p[i + 8]) > Z - d
      )
        return false;
    }
    return true;
  }
  /** Puts something on the lawn, on this side if it can, where it touches neither the house nor a path. */
  settle(kind: Outdoor, side: number, c?: C) {
    const h = ROOM[kind];
    for (const x of [side * 0.3, side * 0.36, -side * 0.3, -side * 0.36])
      for (const z of [0.27, 0.32, 0.2, 0.36]) {
        if (z + h[1] > 0.445 || Math.abs(x) + h[0] > 0.465 || !this.room(x, z, h, h)) continue;
        this.thing(kind, x, z, c);
        return true;
      }
    return false;
  }
  /** Garden trees where nothing else stands. A crowded plot gets smaller ones, or fewer. */
  plant(n: number, small: number, tall: number) {
    for (let i = 0; i < n; i++) {
      const s = this.rng(small, tall);
      for (let t = 0; t < 14; t++) {
        const q = t < 7 ? s : s * 0.65,
          x = (this.has(0.5) ? -1 : 1) * this.rng(0.3, 0.42),
          z = this.rng(-0.42, 0.41);
        if (!this.room(x, z, [0.035, 0.035], [q * 0.135, q * 0.135])) continue;
        this.tree(x, z, q);
        break;
      }
    }
    return this;
  }
  /**
   * A drive from the street to `z`, with room for the cars of those who live here: nobody at home, no car. `bays`: middle
   * of each place across the plot.
   */
  drive(x: number, z: number, w = 0.17, c: C = '#b9b4a8', bays = [x], shutter = false) {
    this.yard = {
      mouth: [x, w, z],
      bays: bays.map((q) => [q, z + 0.17, Math.PI]),
      ...(shutter ? { shutter } : { wall: true }),
    };
    return this.box(x, 0.02, (z + 0.49) / 2, w, 0.006, 0.49 - z, c);
  }
  /** Where a fence can stand along the street, middle and length: open for the path at `dx`, and for the car. */
  stretches(dx: number): [number, number][] {
    const m = this.yard?.mouth,
      gaps = [[dx - 0.07, dx + 0.07], ...(m ? [[m[0] - m[1] / 2 - 0.05, m[0] + m[1] / 2 + 0.05]] : [])].sort(
        (p, q) => p[0] - q[0],
      ),
      out: [number, number][] = [];
    let a = -0.47;
    for (const [b, c] of [...gaps, [0.47, 0.47]]) {
      if (b - a > 0.05) out.push([(a + b) / 2, b - a]);
      a = Math.max(a, c);
    }
    return out;
  }
  /** Turns what was drawn since corner `from` and tree `trees` into its mirror image, left for right. */
  mirror(from: number, trees: number) {
    if (this.yard?.mouth) {
      this.yard.mouth[0] *= -1;
      for (const b of this.yard.bays) b[0] *= -1;
    }
    const flip = (l: number[], i: number, ox: number, oz: number) => {
      const x = (l[i] - ox) * this.cs - (l[i + 2] - oz) * this.sn;
      l[i] -= 2 * x * this.cs;
      l[i + 2] += 2 * x * this.sn;
    };
    for (let i = from; i < this.p.length; i += 3) {
      flip(this.p, i, this.ox, this.oz);
      flip(this.n, i, 0, 0);
    }
    for (let i = trees; i < this.trees.length; i += 7) flip(this.trees, i, this.ox, this.oz);
    // Names over the shops still read from left to right.
    for (let i = from; i < this.w.length; i += 9) {
      const ends = this.w[i] + this.w[i + 3] + this.w[i + 6],
        [lo, hi] = [
          Math.min(this.w[i], this.w[i + 3], this.w[i + 6]),
          Math.max(this.w[i], this.w[i + 3], this.w[i + 6]),
        ];
      if (this.w[i + 2] > 0 && ends) for (let q = 0; q < 9; q += 3) this.w[i + q] = lo + hi - this.w[i + q];
    }
    // A mirror turns every triangle inside out: two of its corners change places.
    for (let i = from / 3; i < this.g.length; i += 3) {
      for (const l of [this.p, this.n, this.c, this.w])
        for (let q = 0; q < 3; q++) {
          const [a, b] = [(i + 1) * 3 + q, (i + 2) * 3 + q];
          [l[a], l[b]] = [l[b], l[a]];
        }
      [this.g[i + 1], this.g[i + 2]] = [this.g[i + 2], this.g[i + 1]];
    }
  }
  /** Something from outdoor.ts, copied as it is. */
  thing(kind: Outdoor, x: number, z: number, c?: C, ry = 0, y = 0.02, size = 1) {
    const q = outdoor(kind, c),
      [C, S] = [Math.cos(ry), Math.sin(ry)],
      f = this.f;
    for (let i = 0; i < q.p.length; i += 3) {
      const [a, b, d] = [q.p[i] * size, q.p[i + 1] * size, q.p[i + 2] * size],
        [X, Z] = [x + a * C + d * S, z - a * S + d * C],
        [u, v] = [q.n[i] * C + q.n[i + 2] * S, q.n[i + 2] * C - q.n[i] * S],
        g = q.g[i / 3];
      this.p.push(this.ox + X * this.cs + Z * this.sn, this.oy + y + b, this.oz - X * this.sn + Z * this.cs);
      this.n.push(u * this.cs + v * this.sn, q.n[i + 1], -u * this.sn + v * this.cs);
      this.c.push(q.c[i] * f, q.c[i + 1] * f, q.c[i + 2] * f);
      this.g.push(g > 0 && this.dark ? 0 : g);
      this.w.push(0, 0, 0);
    }
    return this;
  }
  /** A car at rest, one of the models of the roads. */
  car(x: number, z: number, ry = 0, c: C = this.pick(PAINT), y = 0.022, size = 0.96) {
    const [C, S] = [Math.cos(ry), Math.sin(ry)],
      [q, s] = [C * size, S * size];
    for (const t of still(stillOf(this.r())))
      this.face(
        t.v.map(([a, b, d]) => [x + a * q + d * s, y + b * size, z - a * s + d * q]),
        t.c || c,
        0,
        undefined,
        0,
        t.n.map(([a, b, d]) => [a * C + d * S, b, d * C - a * S]),
      );
    return this;
  }
  build() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute('glow', new T.Float32BufferAttribute(this.g, 1));
    g.setAttribute('win', new T.Float32BufferAttribute(this.w, 3));
    if (this.trees.length) g.userData.trees = this.trees;
    return g;
  }
}

export interface Look {
  wall: C[];
  roof: C[];
  trim: C[];
  roofs: ('gable' | 'hip' | 'flat' | 'green' | 'mansard')[];
  win: number;
  balc: number;
}
export const LOOK: Look[] = [
  {
    wall: ['#f2e6d0', '#ece0c8', '#f6f1e7', '#e6d8bd', '#efe3d3', '#e3d0b8', '#dcdcd2', '#e9cdbb'],
    roof: ['#7f919e', '#6d7986', '#8896a2', '#59656f', '#7b8a80', '#8a6f63'],
    trim: ['#ffffff', '#d9cdb4'],
    roofs: ['mansard', 'mansard', 'hip', 'gable'],
    win: 1,
    balc: 0.5,
  },
  {
    wall: ['#b8664b', '#a85a44', '#c47c5c', '#9c5545', '#bd7a63', '#d9c3a5', '#8a4a40', '#cfa58a'],
    roof: ['#5f666d', '#7a4438', '#6f7880', '#4d5a58', '#8d7a6a'],
    trim: ['#f1e8da', '#d8c9b4'],
    roofs: ['gable', 'gable', 'flat', 'hip'],
    win: 1,
    balc: 0.2,
  },
  {
    wall: [
      '#efcf9a',
      '#e9b98a',
      '#f3dcb4',
      '#e2a47c',
      '#f0c987',
      '#dfae9a',
      '#f6efe2',
      '#cfd9cf',
      '#e8c4bd',
      '#d98b6a',
    ],
    roof: ['#c9744f', '#bd6845', '#d58a5f', '#a9583c', '#b98a62', '#8f5a44'],
    trim: ['#fff6e4', '#8fae9a', '#6f9bb0'],
    roofs: ['hip', 'hip', 'gable'],
    win: 4,
    balc: 0.45,
  },
  {
    wall: ['#c89b68', '#b5875a', '#d8b183', '#a97c55', '#e6dccb'],
    roof: ['#8a765c', '#5b6a5f', '#76695a', '#6d7b74'],
    trim: ['#f5efe2', '#7a5a3f'],
    roofs: ['green', 'gable', 'green', 'flat'],
    win: 1,
    balc: 0.7,
  },
  {
    wall: ['#f4f4f0', '#dfe3e4', '#ffffff', '#c9d0d4', '#3f474f'],
    roof: ['#cfd4d6', '#aab2b7', '#e8eae8'],
    trim: ['#2f3a44', '#e2683c', '#f2b43c'],
    roofs: ['flat', 'flat', 'green'],
    win: 2,
    balc: 0.55,
  },
  {
    wall: ['#e9f3f4', '#d3e6ea', '#f6fbfa', '#bcd9df'],
    roof: ['#7fc09a', '#a9dcd2', '#dff1ee'],
    trim: ['#4fd0c4', '#7aa8ff', '#ffb45c'],
    roofs: ['green', 'flat', 'green'],
    win: 2,
    balc: 0.6,
  },
];
const SHOP = ['#d8433b', '#1f6f8b', '#e8a321', '#2f7d57', '#7a4a9c', '#e2683c', '#c23a6b', '#22586e'],
  PAVE = '#cfcdc4',
  LAWN = ['#8dbb62', '#9ac46c', '#82b05c'],
  FH = HOME;

/** Colour to material, per style: ashlar, bricks, render and tiles, cladding, concrete. */
const MATTER = LOOK.map((L, i) => {
  const m = new Map<C, number>([
    [PAVE, 6],
    ['#b9b4a8', 6],
    ['#7fb060', 7],
    ['#a07a52', 4],
    ['#b08a5e', 4],
    ['#b46a4c', 3],
    ['#a35d4a', 3],
    ['#c98a70', 3],
    ['#9a5a45', 3],
    ['#8b98a0', 2],
    ['#93a3ae', 2],
    ['#7d8f86', 2],
    ['#8f9aa0', 2],
    ['#a5afb4', 2],
    ['#8d979c', 2],
    ['#4c8248', 10],
    ['#5a9150', 10],
    ...LAWN.map((c) => [c, 9] as [C, number]),
    ...LEAVES.map((c) => [c, 10] as [C, number]),
  ]);
  for (const c of L.roof) m.set(c, [2, 2, 1, 2, 8, 8][i]);
  for (const c of L.wall) m.set(c, [5, 3, 8, 4, 8, 8][i]);
  if (i === 1) m.set('#7a4438', 1);
  return m;
});
/** What the building knows about its surroundings. */
export interface Around {
  left: boolean;
  right: boolean;
  corner: number;
  green: number;
  /** Up where snow stays for months. */
  high?: boolean;
  /** In a village: thatch, and houses as people built them there before the town. */
  rustic?: boolean;
}
/** Look of a building: the style asked by the planning rules, in the colours of its district. */
const looks = new Map<string, { L: Look; mat: Map<C, number> }>();
function dressed(b: BuildingDTO) {
  const s = LOOK[b.s] ? b.s : 0,
    m = moodOf(b, MOODS[s].length),
    key = `${s}/${m}`;
  let l = looks.get(key);
  if (!l) {
    const { wall, roof, trim, brick, tile } = MOODS[s][m],
      mat = new Map(MATTER[s]);
    for (const c of wall) mat.set(c, brick?.includes(c) ? 3 : [5, 3, 8, 4, 8, 8][s]);
    for (const c of roof) mat.set(c, tile ? 1 : [2, 2, 1, 2, 8, 8][s]);
    l = { L: { ...LOOK[s], wall, roof, trim }, mat };
    looks.set(key, l);
  }
  return l;
}
const BROKEN = ['#8d5340', '#a0634c', '#77675b', '#9a9084'];
const base = (k: Raw, c: C) => k.plot(c);
/** Roof matching the style; returns the added height. */
function roof(
  k: Raw,
  L: Look,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  wall: C,
  col: C,
  big: boolean,
  era: number,
  /** Between neighbours: ridge along the street, nothing over their walls. */
  tight = false,
): number {
  const drawn = k.pick(L.roofs),
    t = tight && drawn === 'hip' ? 'gable' : drawn,
    o = 0.035,
    brim = tight ? 0 : 0.02;
  if (t === 'gable') {
    const turn = tight ? false : w < d ? true : k.has(0.3),
      h = (turn ? w : d) * k.rng(0.36, 0.52);
    k.gable(x, y, z, w + (turn ? o * 2 : brim / 2), h, d + (turn ? 0.01 : o * 2), col, wall, turn);
    if (k.has(0.75)) k.stack(x + w * 0.26, y + h * 0.3, z - d * 0.16, h * 0.95);
    if (!turn && w > 0.42 && k.has(0.55))
      for (const q of w > 0.52 ? [-0.24, 0.24] : [0]) {
        const dz = z + d * 0.27;
        k.box(x + q * w, y + h * 0.28, dz, 0.085, h * 0.42, 0.12, wall, { win: { k: 1, u: 1, v: 1, d: 1 } }).gable(
          x + q * w,
          y + h * 0.7,
          dz,
          0.105,
          0.045,
          0.14,
          col,
          wall,
          true,
        );
      }
    return h;
  }
  if (t === 'hip') {
    const h = Math.min(w, d) * k.rng(0.24, 0.36);
    k.hip(x, y, z, w + o * 2, h, d + o * 2, col, 0.02);
    if (k.has(0.7)) k.stack(x - w * 0.22, y + h * 0.25, z, h);
    return h;
  }
  if (t === 'mansard') {
    const h = big ? 0.19 : 0.15;
    const lit = { k: 1, u: Math.max(2, Math.round(w * 6)), v: 1 };
    if (tight) k.attic(x, y, z, w, h, d + 0.02, col, wall, '#8f9da8', lit);
    else k.hip(x, y, z, w + 0.02, h, d + 0.02, col, 0.76, '#8f9da8', lit);
    k.stack(x - w * 0.3, y + h, z - 0.08, 0.075, 0.05, 0.15);
    if (k.has(0.6)) k.stack(x + w * 0.3, y + h, z + 0.06, 0.065, 0.05, 0.12);
    k.box(x, y - 0.012, z, w + brim * 2.5, 0.018, d + 0.05, '#e9e2d2');
    return h;
  }
  // Flat roofs: parapet, then greenery, panels or plant rooms.
  k.box(x, y, z, w, 0.012, d, wall, { top: t === 'green' ? '#7fb060' : col }).rim(x, y, z, w + brim, d + 0.02, wall);
  if (t === 'green') {
    // Low plants between bands of gravel: a roof carries a garden, not a wood. A tree needs a tub, and a large building.
    k.rim(x, y + 0.012, z, w - 0.036, d - 0.036, '#cbc4b5', 0.005, 0.03);
    const n = 2 + ((k.r() * (big ? 5 : 3)) | 0);
    for (let i = 0; i < n; i++)
      k.shrub(x + k.rng(-0.36, 0.36) * w, y + 0.012, z + k.rng(-0.36, 0.36) * d, k.rng(0.022, 0.036));
    if (big && k.has(0.4)) {
      const [X, Z] = [x + w * 0.24, z + d * 0.2];
      k.box(X, y + 0.012, Z, 0.15, 0.006, 0.17, '#a07a52');
      k.tree(X, Z, 0.55, y + 0.018);
    }
  } else if (big) {
    const X = x + k.rng(-0.18, 0.18) * w;
    k.box(X, y + 0.012, z - d * 0.2, 0.17, 0.1, 0.15, wall)
      .box(X, y + 0.112, z - d * 0.2, 0.19, 0.012, 0.17, col)
      .box(X + 0.03, y + 0.012, z - d * 0.2 + 0.077, 0.05, 0.075, 0.006, '#4b545b');
  } else {
    const q = k.r();
    if (q < 0.25) k.box(x - w * 0.15, y + 0.012, z, w * 0.42, 0.012, d * 0.5, '#a07a52');
    else if (q < 0.5) k.vent(x + w * 0.2, y + 0.012, z - d * 0.15, 0.8);
    else if (q < 0.7) k.box(x, y + 0.012, z, w * 0.2, 0.02, d * 0.22, '#dfe6e8', { top: '#8fb4c4' });
  }
  if (big && t === 'green')
    for (let i = 0; i < 1 + ((k.r() * 3) | 0); i++)
      k.vent(x + k.rng(-0.34, 0.34) * w, y + 0.012, z + k.rng(0.02, 0.32) * d, k.rng(0.8, 1.1));
  if (era >= 2040 && k.has(0.55))
    for (let i = 0; i < 3; i++) solar(k, x - w * 0.28 + i * w * 0.28, y + 0.012, z + d * 0.22, w * 0.22, d * 0.24);
  return 0.05;
}
function house(k: Raw, b: BuildingDTO, L: Look, a: Around) {
  const wall = k.pick(L.wall),
    col = k.pick(L.roof),
    trim = k.pick(L.trim),
    lawn = k.pick(LAWN);
  base(k, lawn);
  // One house in three has its garage, built against it: the house leaves it the room, and its drive goes to the street.
  const shed = k.has(0.38) ? (k.has(0.5) ? 1 : -1) : 0,
    w = k.rng(0.4, shed ? 0.56 : 0.6),
    d = k.rng(0.34, 0.46),
    h = b.f * FH + 0.03,
    x = shed ? shed * (0.455 - GARAGE.w - w / 2) : k.rng(-0.09, 0.09),
    z = -0.1 + k.rng(-0.05, 0.03),
    u = Math.max(2, Math.round(w * 6.4)),
    kind = L.win === 2 && k.has(0.65) ? 1 : L.win;
  k.box(x, 0.02, z, w, h, d, wall, { win: { k: kind, u, v: b.f } });
  if (L.win === 2 && b.f > 1 && k.has(0.7))
    k.box(x + 0.05, 0.02 + h * 0.5, z + 0.05, w * 0.8, h * 0.5, d + 0.06, k.pick(L.wall), {
      win: { k: 2, u: 2, v: 1 },
    });
  roof(k, L, x, 0.02 + h, z, w, d, wall, col, false, b.e);
  k.box(x, 0.02, z, w + 0.016, 0.03, d + 0.016, '#b3aa9a');
  if (L.win !== 2) k.box(x, 0.02 + h - 0.014, z, w + 0.03, 0.016, d + 0.03, trim);
  // A wing never comes forward next to the drive: the car would have to be lifted in.
  const s = shed ? -shed : k.has(0.5) ? 1 : -1,
    fz = z + d / 2;
  if (k.has(0.42)) {
    // Its ridge stays under the eaves of the house: a flat roof has nothing to stop it.
    const ww = 0.2,
      dd = 0.24,
      low = h * (b.f > 1 ? 0.55 : 0.68);
    k.box(x + s * (w / 2 - ww / 2), 0.02, fz + dd / 2 - 0.02, ww, low, dd, wall, {
      win: { k: L.win, u: 1, v: 1 },
    });
    k.gable(
      x + s * (w / 2 - ww / 2),
      0.02 + low,
      fz + dd / 2 - 0.02,
      ww + 0.05,
      Math.min(0.09, h - low - 0.004),
      dd + 0.04,
      col,
      wall,
      true,
    );
  }
  // The door takes the place of a window, frame included, instead of cutting through one.
  const bay = w / u,
    dx = x - w / 2 + (Math.round((0.5 - s * 0.18) * u - 0.5) + 0.5) * bay;
  k.box(dx, 0.02, fz + 0.003, Math.min(bay * 0.86, DOOR.w + 0.05), DOOR.h + 0.02, 0.006, trim);
  k.box(dx, 0.02, fz + 0.007, DOOR.w, DOOR.h, 0.01, k.pick(['#7b4a32', '#2f5d50', '#8c2f2f', '#30455e', '#c98a2c']));
  k.box(dx, 0.02, fz + 0.035, 0.12, 0.018, 0.07, '#cbc4b5').box(dx, 0.19, fz + 0.045, 0.15, 0.014, 0.1, col);
  for (const q of [-1, 1]) k.box(dx + q * 0.062, 0.03, fz + 0.085, 0.01, 0.16, 0.01, trim);
  k.box(dx, 0.02, (fz + 0.49) / 2, 0.075, 0.005, 0.49 - fz, '#d8d2c2');
  if (shed) {
    const gx = shed * (0.455 - GARAGE.w / 2),
      // Room for the whole car between the door and the pavement.
      gz = Math.min(fz - 0.02, 0.49 - CAR.l - 0.02);
    k.box(gx, 0.02, gz - GARAGE.l / 2, GARAGE.w, GARAGE.h, GARAGE.l, wall);
    k.box(gx, 0.02 + GARAGE.h, gz - GARAGE.l / 2, GARAGE.w + 0.016, 0.016, GARAGE.l + 0.016, col);
    k.box(gx, 0.02, gz + 0.002, GARAGE.door + 0.02, GARAGE.rise + 0.01, 0.004, trim);
    k.box(gx, 0.02, gz + 0.004, GARAGE.door, GARAGE.rise, 0.006, '#e6e8e5');
    for (let i = 1; i < 4; i++)
      k.box(gx, 0.02 + (GARAGE.rise * i) / 4, gz + 0.006, GARAGE.door, 0.002, 0.004, '#b9bdbb');
    k.drive(gx, gz + 0.008, GARAGE.door, '#b9b4a8', [gx], true);
  } else if (k.has(0.5)) {
    const X = x > 0 ? -0.34 : 0.34;
    k.box(X, 0.02, 0.06, 0.21, 0.01, 0.21, '#b08a5e').thing('table', X, 0.06, k.pick(SHOP), k.rng(0, 1.5), 0.03);
  }
  // The side of the garage or of the terrace is taken; the other one gets a pool, vegetables or nothing at all.
  if (k.has(0.16)) k.settle('pool', x > 0 ? 1 : -1);
  else if (k.has(0.35)) k.settle('patch', x > 0 ? 1 : -1);
  // The garden-city rule makes the garden more generous.
  k.plant(1 + a.green + ((k.r() * 2) | 0), 0.7, 1.35);
  const hedge = k.pick(['#4c8248', '#5a9150', '#c9b79a', '#f0ede4']);
  const green = hedge.startsWith('#4') || hedge.startsWith('#5');
  for (const [q, l] of k.stretches(dx)) {
    if (green) k.hedge(q, 0.452, l, 0.055, 0.032, hedge);
    else {
      k.box(q, 0.034, 0.452, l, 0.008, 0.008, hedge).box(q, 0.056, 0.452, l, 0.008, 0.008, hedge);
      const n = Math.max(1, Math.round(l / 0.065));
      for (let i = 0; i <= n; i++) k.box(q - l / 2 + (l * i) / n, 0.02, 0.452, 0.012, 0.055, 0.012, hedge);
    }
  }
  for (const q of [-1, 1]) k.hedge(q * 0.482, 0, 0.022, green ? 0.055 : 0.036, 0.94, green ? hedge : '#5a9150');
  k.thing('letterbox', dx + s * 0.08, 0.47, k.pick(['#c8433a', '#2f5d50', '#30455e', '#e8a321']));
  if (b.e >= 2040 && k.has(0.4)) k.box(s * 0.33, 0.02, -0.42, 0.22, 0.05, 0.1, '#e6ebee', { top: '#294a80' });
}
/** Offices of a few floors: long glass bands between pale slabs, a set-back top, a lobby and the name of the firm on a totem. */
function offices(k: Raw, b: BuildingDTO, L: Look, a: Around) {
  const skin = k.pick(['#6fa7bd', '#7f9fc4', '#8fb8b4', '#5f8fb0', '#a9bccb']),
    slab = L.win === 2 ? k.pick(L.wall) : k.pick(['#e9e7e1', '#d9dcdd', '#cfc7ba', '#b98d72']),
    ink = k.pick(SHOP),
    f = Math.max(2, b.f);
  base(k, PAVE);
  const joined = a.left || a.right,
    shut = [a.left, a.right] as const,
    x0 = a.left ? -0.5 : -k.rng(0.36, 0.43),
    x1 = a.right ? 0.5 : k.rng(0.36, 0.43),
    w = x1 - x0,
    x = (x0 + x1) / 2,
    d = joined ? TERRACE.deep : k.rng(0.52, 0.64),
    z = (joined ? TERRACE.front : 0.33) - d / 2,
    front = z + d / 2,
    back = f > 3 && k.has(0.6) ? 1 : 0,
    // Everything drawn over a wall stops at the wall of the neighbour.
    [ex, ew] = overlap(x, w, a, 0.012);
  // Lobby: glass from floor to ceiling, a step back under the first slab.
  k.box(x, 0.02, z - 0.02, w - 0.05, 0.2, d - 0.05, skin, { win: { k: 3, u: 4, v: 1 }, shut });
  for (let i = 0; i < 4; i++) k.box(x0 + 0.05 + (i * (w - 0.1)) / 3, 0.02, front - 0.012, 0.022, 0.2, 0.022, slab);
  for (let i = 1; i < f; i++) {
    const y = 0.22 + (i - 1) * OFFICE,
      s = back && i === f - 1 ? 0.82 : 1;
    k.box(x, y, z, w * s, 0.034, d * s + 0.012, slab);
    k.box(x, y + 0.034, z, w * s - 0.02, OFFICE - 0.034, d * s - 0.012, skin, {
      win: { k: 2, u: Math.round(w * 6), v: 1 },
      shut: s < 1 ? undefined : shut,
    });
  }
  const top = 0.22 + (f - 1) * OFFICE,
    s = back ? 0.82 : 1;
  k.box(back ? x : ex, top, z, back ? w * s + 0.012 : ew, 0.03, d * s + 0.016, slab, {
    top: a.green ? '#8dbb62' : '#c9cccb',
  });
  // Machines on the roof, behind a screen.
  k.box(x - w * 0.16, top + 0.03, z - d * 0.12, w * 0.3, 0.055, d * 0.3, '#aeb4b6');
  k.box(x + w * 0.2, top + 0.03, z - d * 0.16, 0.09, 0.035, 0.09, '#d5d8d8');
  if (b.e >= 2030 || k.has(0.4))
    for (let i = 0; i < 3; i++) k.box(x + w * 0.02 + i * 0.09, top + 0.045, z + d * 0.2, 0.075, 0.008, 0.13, '#294a80');
  // Way in: a canopy, two planters, and the totem at the edge of the pavement.
  k.box(x, 0.19, front + 0.04, 0.26, 0.014, 0.11, ink);
  for (const q of [-1, 1]) {
    k.box(x + q * 0.2, 0.02, 0.42, 0.13, 0.03, 0.05, '#b9b4a8');
    k.hedge(x + q * 0.2, 0.42, 0.11, 0.035, 0.035, '#5a9150');
  }
  k.box(x0 + 0.07, 0.02, 0.44, 0.05, 0.17, 0.018, ink).box(x0 + 0.07, 0.135, 0.44, 0.034, 0.02, 0.022, '#f4f2ec');
}
/** Middle and width of what sticks out of a wall by `e` / 2, on the free sides only. */
const overlap = (x: number, w: number, a: Around, e: number): [number, number] => {
  const l = a.left ? 0 : e / 2,
    r = a.right ? 0 : e / 2;
  return [x + (r - l) / 2, w + l + r];
};
/** Apartment block: shares walls with neighbours of the same scale, forming a real street front. */
function block(k: Raw, b: BuildingDTO, L: Look, a: Around, shop: boolean) {
  const wall = k.pick(L.wall),
    col = k.pick(L.roof),
    trim = k.pick(L.trim),
    f = b.f;
  base(k, PAVE);
  // A street front is one line: whoever shares a wall gives up a setback of its own.
  const joined = a.left || a.right,
    shut = [a.left, a.right] as const,
    x0 = a.left ? -0.5 : -k.rng(0.39, 0.44),
    x1 = a.right ? 0.5 : k.rng(0.39, 0.44),
    w = x1 - x0,
    x = (x0 + x1) / 2,
    d = joined ? TERRACE.deep : k.rng(0.58, 0.72),
    z = (joined ? TERRACE.front : 0.4 - k.rng(0, 0.05)) - d / 2,
    lip = (e: number) => overlap(x, w, a, e),
    gh = 0.22,
    h = (f - 1) * FH,
    u = Math.round(w * k.rng(5, 6.6));
  k.box(x, 0.02, z, w, gh, d, shop ? '#efece4' : wall, {
    win: { k: shop ? 3 : L.win, u: shop ? 3 : u, v: 1 },
    shut,
  });
  k.box(x, 0.02 + gh, z, w, h, d, wall, { win: { k: L.win, u, v: f - 1 }, shut });
  let [ex, ew] = lip(0.025);
  k.box(ex, 0.02 + gh - 0.012, z, ew, 0.022, d + 0.025, trim);
  if (shop) {
    const s = k.pick(SHOP),
      n = 1 + ((k.r() * 3) | 0);
    for (let i = 0; i < n; i++) {
      const c = n > 1 ? k.pick(SHOP) : s;
      blind(k, x0 + (w / n) * (i + 0.5), 0.02 + gh * 0.735, z + d / 2, (w / n) * 0.84, c, k.has(0.5) ? '#f4efe2' : c);
    }
  } else porch(k, x + 0.05, z + d / 2 + 0.006, 0.17, trim, 0.08);
  [ex, ew] = lip(0.012);
  k.box(ex, 0.02, z, ew, 0.035, d + 0.012, '#a29a8b');
  [ex, ew] = lip(0.04);
  if (L.win !== 2) k.box(ex, 0.02 + gh + h - 0.03, z, ew, 0.03, d + 0.04, trim);
  for (const q of [x0 + 0.02, x1 - 0.02])
    if (f > 2 && L.win !== 2) k.box(q, 0.02 + gh, z + d / 2 + 0.004, 0.035, h - 0.03, 0.012, trim);
  // Facade rhythm: running balconies, bay windows or loggias.
  if (k.has(L.balc))
    for (let i = 0; i < f - 1; i++) {
      const n = w > 0.7 ? 2 : 1,
        bw = (w * 0.8) / n - (n > 1 ? 0.05 : 0);
      for (let q = 0; q < n; q++) {
        const X = x + (n > 1 ? (q ? 1 : -1) * (bw / 2 + 0.03) : 0),
          Y = 0.02 + gh + i * FH;
        k.box(X, Y, z + d / 2 + 0.032, bw, 0.012, 0.064, '#d9d4c8').box(
          X,
          Y + 0.012,
          z + d / 2 + 0.061,
          bw,
          0.05,
          0.006,
          L.win === 2 ? '#cfe0e5' : '#3f464c',
        );
        if (L.win !== 2) {
          // One steps out through a French window, which takes the place of the window nearest to the middle.
          const e = w / u;
          sill(k, x - w / 2 + (Math.round((X - x + w / 2) / e - 0.5) + 0.5) * e, Y + 0.012, z + d / 2, trim);
        }
        if (k.has(0.4))
          k.box(
            X + bw * k.rng(-0.35, 0.35),
            Y + 0.012,
            z + d / 2 + 0.045,
            0.05,
            0.075,
            0.022,
            k.pick(['#5a9150', '#4c8248', '#c8604f']),
          );
      }
    }
  else if (k.has(0.5)) {
    const n = w > 0.85 ? 2 : 1;
    for (let i = 0; i < n; i++)
      k.box(x + (n > 1 ? (i ? 0.24 : -0.24) : 0), 0.02 + gh, z + d / 2 + 0.03, 0.17, h * 0.96, 0.07, k.pick(L.wall), {
        win: { k: L.win, u: 1, v: f - 1, d: 1 },
      });
  }
  const T0 = 0.02 + gh + h;
  let rh = roof(k, L, x, T0, z, w, d, wall, col, true, b.e, joined);
  // Street corner: a turret marks the crossing.
  if (a.corner && k.has(0.75)) {
    const cx = a.corner > 0 ? x1 - 0.1 : x0 + 0.1,
      cz = z + d / 2 - 0.08;
    k.cyl(cx, 0.02, cz, 0.15, 0.15, T0 + 0.05, wall, 8, { win: { k: L.win, u: 8, v: f } });
    k.cyl(cx, T0 + 0.07, cz, 0.17, L.win === 2 ? 0.15 : 0, L.win === 2 ? 0.05 : 0.24, col, 8);
    rh = 0.3;
  }
  // Courtyard wing behind.
  if (0.5 - (0.4 - d) > 0.18) {
    const back = z - d / 2;
    if (k.has(0.4))
      k.box(
        x - w * 0.24,
        0.02,
        (back - 0.48) / 2,
        w * 0.36,
        gh + FH * ((k.r() * 2) | 0),
        Math.max(0.05, back + 0.48),
        wall,
        { win: { k: L.win, u: 2, v: 1 } },
      );
    k.box(x + w * 0.2, 0.021, (back - 0.48) / 2, w * 0.5, 0.004, Math.max(0.05, back + 0.46), '#8dbb62');
    if (a.green) k.tree(x + w * 0.26, back - 0.08, 0.9);
  }
  return T0 + rh;
}
function tower(k: Raw, b: BuildingDTO, L: Look, a: Around, office: boolean) {
  const wall = k.pick(L.wall),
    col = k.pick(L.roof),
    trim = k.pick(L.trim),
    f = b.f,
    fh = office ? OFFICE : HOME,
    glass = k.pick(['#6fa7bd', '#7f9fc4', '#8fb8b4', '#5f8fb0', '#a9bccb', '#88b0a0']);
  base(k, PAVE);
  const pod = 1 + ((k.r() * 2.4) | 0),
    ph = pod * 0.2;
  k.box(0, 0.02, 0, a.left && a.right ? 1 : 0.92, ph, 0.9, office ? '#e8e9e6' : wall, {
    win: { k: pod > 1 && L.win !== 2 ? 1 : 3, u: 4, v: pod },
    top: a.green ? '#8dbb62' : '#d6d9d6',
  });
  if (a.green || k.has(0.4))
    for (const [x, z] of [
      [-0.38, 0.36],
      [0.38, 0.36],
      [-0.38, -0.36],
      [0.38, -0.36],
    ])
      if (k.has(0.4 + a.green * 0.25)) k.tree(x, z, 0.7, 0.02 + ph);
  let y = 0.02 + ph,
    w = k.rng(0.54, 0.7),
    d = k.rng(0.5, 0.66),
    left = f - pod;
  const form =
      b.s === 5
        ? k.pick(['twist', 'round', 'steps'])
        : L.win === 2
          ? k.pick(['slab', 'steps', 'shift', 'round'])
          : k.pick(['slab', 'steps', 'steps', 'slab']),
    skin = office ? glass : wall,
    kind = office || L.win === 2 ? 2 : L.win,
    u = Math.round(w * 7),
    ox = k.rng(-0.05, 0.05);
  /** Middle of the top floor, front to back. */
  let oz = 0;
  if (form === 'twist') {
    const t = k.rng(0.05, 0.12) * (k.has(0.5) ? 1 : -1);
    for (let i = 0; i < left; i++) {
      k.box(0, y, 0, w, fh * 0.84, w, skin, { win: { k: 2, u: 4, v: 1 }, ry: i * t }).box(
        0,
        y + fh * 0.84,
        0,
        w + 0.05,
        fh * 0.16,
        w + 0.05,
        i % 4 === 3 ? '#8cc48a' : '#f4f8f8',
        { ry: i * t, glow: i % 4 === 3 ? 0.12 : 0 },
      );
      y += fh;
    }
  } else if (form === 'round') {
    const r = Math.min(w, d) * 0.54;
    k.cyl(ox, y, 0, r, r * (b.s === 5 ? 0.86 : 1), left * fh, skin, 14, { win: { k: 2, u: 14, v: left } });
    for (let i = 2; i < left; i += 3) k.cyl(ox, y + i * fh - 0.01, 0, r + 0.02, r + 0.02, 0.02, '#ffffff', 14);
    y += left * fh;
    w = d = r * 1.3;
  } else if (form === 'steps') {
    const n = 2 + ((k.r() * 2) | 0);
    for (let i = 0; i < n; i++) {
      const q = i === n - 1 ? left : Math.max(1, Math.round((left / (n - i)) * k.rng(0.8, 1.2)));
      if (q < 1) break;
      k.box(ox, y, 0, w, q * fh, d, skin, {
        win: { k: kind, u: Math.max(2, Math.round(w * 7)), v: q },
        top: a.green ? '#8dbb62' : '#dfe2df',
      });
      y += q * fh;
      left -= q;
      if (i < n - 1) {
        if (a.green) k.tree(ox + w * 0.4, d * 0.38, 0.5, y);
        w *= k.rng(0.72, 0.86);
        d *= k.rng(0.72, 0.88);
      }
      if (left < 1) break;
    }
  } else if (form === 'shift') {
    // Terraces stepping back from the street, all against the same back wall: never slices slid over one another.
    const n = Math.min(3, left),
      q = Math.floor(left / n),
      back = -d / 2;
    for (let i = 0; i < n; i++) {
      const m = i === n - 1 ? left - q * (n - 1) : q,
        e = d * (1 - i * 0.2);
      k.box(ox, y, back + e / 2, w, m * fh, e, skin, {
        win: { k: kind, u, v: m, d: Math.max(1, Math.round(e * 7)) },
        top: a.green ? '#8dbb62' : '#d6d1c4',
      });
      y += m * fh;
      if (i < n - 1) {
        k.rim(ox, y, back + e / 2, w + 0.01, e + 0.01, trim, 0.035, 0.018);
        if (k.has(0.7)) k.tree(ox + k.rng(-0.3, 0.3) * w, back + e - d * 0.08, 0.32, y);
      }
    }
    // What crowns the tower stands on the last block.
    d *= 1 - (n - 1) * 0.2;
    oz = back + d / 2;
  } else {
    k.box(ox, y, 0, w, left * fh, d, skin, { win: { k: kind, u, v: left } });
    if (!office && k.has(0.75))
      for (let i = 1; i < left; i++)
        k.box(
          ox + (i % 2 && L.win === 2 ? 0.08 : 0),
          y + i * fh,
          d / 2 + 0.03,
          w * (L.win === 2 ? 0.5 : 0.8),
          0.045,
          0.06,
          i % 3 ? '#ffffff' : trim,
        );
    else for (const s of [-1, 1]) k.box(ox + s * (w / 2 + 0.008), y, 0, 0.025, left * fh + 0.05, d * 0.3, trim);
    y += left * fh;
  }
  // Entrance: canopy and glazed doors.
  porch(k, 0, 0.45, 0.34, trim, 0.2);
  k.rim(0, 0.02 + ph, 0, a.left && a.right ? 1 : 0.92, 0.9, '#d9dcd8', 0.03, 0.02);
  if (form !== 'round' && form !== 'twist' && form !== 'shift')
    for (const q of [-1, 1])
      for (const e of [-1, 1])
        if (form === 'slab')
          k.box(ox + q * (w / 2 - 0.012), 0.02 + ph, e * (d / 2 - 0.012), 0.034, y - ph - 0.02, 0.034, trim);
  // Crown
  k.box(ox, y, oz, w * 0.94, 0.02, d * 0.94, '#eef0ee', {
    // Tiles belong on houses: towers end in gravel, membrane, copper, or a garden.
    top:
      a.green > 1 || b.s === 5 ? '#7fb060' : k.pick(['#c9c6bd', '#b4b9bb', '#d8d5cb', '#8fa7a0', '#a3a9ad', '#c2b7a3']),
  }).rim(ox, y, oz, w + 0.012, d + 0.012, office ? '#dfe4e4' : wall, 0.06, 0.024);
  const c = k.r();
  // One tower in four carries something you would recognise from afar.
  if (k.has(0.26)) {
    const form2 = (k.r() * 3) | 0,
      h = k.rng(0.35, 0.75);
    if (form2 === 0)
      k.hip(ox, y + 0.03, oz, w * 0.86, h, d * 0.86, k.pick(['#6f9f92', '#54707f', '#8d6b4f']), 0.04).cyl(
        ox,
        y + h,
        oz,
        0.012,
        0.003,
        0.4,
        '#dfe5e8',
        5,
        { glow: 0.5 },
      );
    else if (form2 === 1) {
      k.cyl(ox, y + 0.03, oz, w * 0.3, w * 0.3, h * 0.5, glass, 12, { win: { k: 2, u: 10, v: 2 } });
      k.cyl(ox, y + 0.03 + h * 0.5, oz, w * 0.34, w * 0.05, 0.14, '#e8ecec', 12);
    }
    // Two floors set back, as tall as the others: smaller ones would look like a toy put on the roof.
    else
      for (let i = 0; i < 2; i++)
        k.box(ox, y + 0.03 + i * fh, oz, w * (0.74 - i * 0.24), fh, d * (0.74 - i * 0.24), skin, {
          win: { k: kind, u: 4 - i, v: 1 },
          top: '#cfcabd',
        }).rim(ox, y + 0.03 + (i + 1) * fh, oz, w * (0.75 - i * 0.24), d * (0.75 - i * 0.24), trim, 0.022, 0.014);
  } else if (c < 0.35)
    k.box(ox + w * 0.1, y + 0.02, oz - d * 0.1, w * 0.36, 0.11, d * 0.36, '#8b979d').cyl(
      ox + w * 0.1,
      y + 0.13,
      oz - d * 0.1,
      0.012,
      0.004,
      k.rng(0.2, 0.5),
      '#d7483c',
      5,
      { glow: 0.8 },
    );
  else if (c < 0.6) {
    k.tree(ox - w * 0.25, oz + d * 0.2, 0.7, y + 0.03).tree(ox + w * 0.25, oz - d * 0.2, 0.6, y + 0.03);
  } else if (c < 0.75 && office)
    k.cyl(ox, y + 0.03, oz, w * 0.32, w * 0.32, 0.02, '#5d6970', 12).box(
      ox,
      y + 0.052,
      oz,
      0.03,
      0.004,
      w * 0.3,
      '#ffffff',
    );
  else if (L.win === 1) k.hip(ox, y + 0.03, oz, w * 0.9, 0.2, d * 0.9, col, 0.2);
  return y;
}
function store(k: Raw, b: BuildingDTO, L: Look, a: Around) {
  const s = k.pick(SHOP),
    wall = k.pick(L.wall);
  if (b.f > 1 || a.left || a.right) {
    block(k, { ...b, f: Math.max(2, b.f) }, L, a, true);
    const x = k.rng(-0.25, 0.25);
    k.box(x, 0.24, 0.41, 0.3, 0.06, 0.02, s, { glow: 0.8 });
    return;
  }
  base(k, PAVE);
  const w = k.rng(0.7, 0.88),
    d = k.rng(0.5, 0.66);
  k.box(0, 0.02, -0.08, w, 0.27, d, wall, { win: { k: 3, u: 3, v: 1 } });
  roof(k, L, 0, 0.29, -0.08, w, d, wall, k.pick(L.roof), true, b.e);
  const z = -0.08 + d / 2,
    n = 6 + ((k.r() * 4) | 0);
  for (let i = 0; i < n; i++)
    k.box(-w * 0.43 + (i + 0.5) * ((w * 0.86) / n), 0.2, z + 0.07, (w * 0.86) / n, 0.018, 0.15, i % 2 ? '#ffffff' : s);
  k.box(0, 0.25, z + 0.012, w * 0.6, 0.07, 0.02, s, { glow: 0.7 });
  // Terrace
  const t = 1 + ((k.r() * 4) | 0);
  for (let i = 0; i < t; i++) {
    const x = -0.33 + i * 0.22;
    k.thing(i % 3 === 2 ? 'bistro' : 'table', x, 0.4, i % 2 ? '#dfe6ea' : s, i * 0.7, 0.02, 0.85);
  }
}
function works(k: Raw, b: BuildingDTO, L: Look): number[][] {
  const wall = k.pick(['#b46a4c', '#8b98a0', '#c49a62', '#7d8f86', '#a35d4a', '#93a3ae', '#d6d0c2']),
    tops: number[][] = [],
    modern = b.e >= 2050 || b.s >= 4,
    c = modern ? k.pick(L.wall) : wall;
  base(k, '#b9b4a8');
  const w = k.rng(0.62, 0.84),
    d = k.rng(0.56, 0.72),
    h = 0.24 + b.lv * 0.07,
    x = -(0.9 - w) / 2 + 0.02,
    y = 0.02 + h,
    z = -0.06,
    bays = Math.round(w * 6),
    bay = w / bays;
  k.box(x, 0.02, z, w, h, d, c, { win: { k: 5, u: bays, v: 1 }, top: '#8d979c' });
  if (!modern || k.has(0.3)) teeth(k, x, y, z, w, d, 2 + ((k.r() * 3) | 0), c, k.pick(['#8f9aa0', '#a5afb4']));
  else {
    k.rim(x, y, z, w + 0.01, d + 0.01, k.pick(L.trim), 0.022, 0.016);
    // Solar panels on their frames, leaning to the south.
    for (let i = 0; i < 4; i++)
      for (const s of [-0.22, 0.22]) {
        solar(k, x - w * 0.36 + i * w * 0.24, y, z + s * d, w * 0.2, d * 0.32);
      }
  }
  // Doors take whole bays: half a window beside a door frame would be a mistake of the mason.
  const at = (i: number) => x - w / 2 + (i + 0.5) * bay;
  gate(
    k,
    (at(0) + at(1)) / 2,
    z + d / 2,
    bay * 1.72,
    Math.min(0.2, h * 0.7),
    k.pick(['#59636a', '#3b7a9e', '#2f7d57', '#e8a321']),
  );
  wicket(k, at(bays - 1), z + d / 2, k.pick(['#2f5d50', '#8c2f2f', '#30455e']));
  const n = b.lv > 1 ? b.lv - 1 + (k.has(0.5) ? 1 : 0) : 0;
  for (let i = 0; i < n; i++)
    chimney(
      k,
      tops,
      0.425,
      -0.4 + i * 0.2,
      k.rng(0.75, 1.15),
      modern ? '#eef2f2' : '#c98a70',
      modern ? '#d4493d' : '#eceeea',
    );
  if (k.has(0.55))
    for (let i = 0; i < 1 + ((k.r() * 3) | 0); i++)
      silo(k, 0.38 - i * 0.15, 0.395, 0.06, 0.16 + b.lv * 0.05, '#eceeea');
  else
    for (let i = 0; i < 4; i++)
      k.thing('pallet', -0.36 + i * 0.13, 0.415, k.pick(['#c8543f', '#3b7a9e', '#d9a53a', '#5d8a56']));
  if (b.lv === 3) {
    // Offices over the workshop, on the side without teeth.
    const [X, W, D] = [x - w * 0.2, w * 0.4, d * 0.4];
    k.box(X, y, -0.2, W, 0.3, D, '#8b979d', { win: { k: 5, u: 3, v: 2 }, top: '#8d979c' });
    k.rim(X, y + 0.3, -0.2, W + 0.01, D + 0.01, '#c9d0d2', 0.02, 0.014).vent(X, y + 0.302, -0.2, 0.9);
  }
  return tops;
}
/** Draws a zoned building. Returns chimney outlets in local coordinates. */
export function construct(k: Raw, b: BuildingDTO, a: Around): number[][] {
  const { L, mat } = dressed(b);
  k.mat = mat;
  k.wash = washOf(b);
  k.home = b.type === 'res';
  k.loose.length = 0;
  let out: number[][] = [];
  const from = k.p.length;
  if (b.type === 'res') {
    if (b.lv === 1) oddHouse(k, b, L, a) || house(k, b, L, a);
    else if (b.lv === 2) {
      const shop = k.has(0.35);
      grown(k, b, L, a, shop, false) || oddRow(k, b, L, a, shop) || block(k, b, L, a, shop);
    } else grown(k, b, L, a, false, true) || oddTower(k, b, L, a, false) || tower(k, b, L, a, false);
  } else if (b.type === 'com') {
    if (b.lv === 1) storefront(k, b, L) || store(k, b, L, a);
    else if (b.lv === 2)
      (!a.left && !a.right && k.has(0.8) && storefront(k, b, L)) ||
        grown(k, b, L, a, true, false) ||
        oddRow(k, b, L, a, true) ||
        block(k, b, L, a, true);
    else grown(k, b, L, a, true, true) || oddTower(k, b, L, a, true) || tower(k, b, L, a, true);
  } else if (b.type === 'off') {
    if (b.lv < 3) offices(k, b, L, a);
    else oddTower(k, b, L, a, true) || tower(k, b, L, a, true);
  } else out = (k.has(0.85) ? plant(k, b) : null) ?? oddWorks(k, b) ?? works(k, b, L);
  if ((b.ext || b.gen > 1) && b.st !== 2) {
    reskin(k, from, k.floor, b.gen, b.g);
    renewed(k, b, from);
  }
  // Every flat roof carries what keeps the building alive, whoever drew it.
  if (b.type !== 'ind' && (b.type !== 'res' || b.lv > 1)) equip(k, from, b.type === 'res');
  if (b.st !== 2) coatBuilding(k, from, k.floor, b);
  scars(k, from, b.hp);
  if (b.hp < 70) {
    // What fell from it lies at its foot: broken bricks, and beams black with fire.
    const [x, z] = [(k.has(0.5) ? 1 : -1) * k.rng(0.13, 0.17), k.rng(0.28, 0.32)],
      far = () => (k.r() + k.r() - 1) * 0.1;
    for (let i = 0; i < 22; i++)
      k.box(x + far(), 0.018, z + far() * 0.7, k.rng(0.01, 0.022), k.rng(0.006, 0.016), 0.011, k.pick(BROKEN), {
        ry: k.r() * 3,
      });
    for (let i = 0; i < 4; i++)
      k.box(x + far(), 0.024 + i * 0.006, z + far() * 0.6, k.rng(0.09, 0.16), 0.009, 0.011, '#2c2622', {
        ry: k.r() * 3,
      });
  }
  return out;
}

/** Construction site of a home, shop or workshop at one of its `steps`. Returns where one walks there. */
export function scaffold(k: Raw, b: BuildingDTO, a: Parameters<typeof construct>[2], at: number) {
  const from = k.g.length,
    trees = k.trees.length,
    ground = k.floor,
    all = steps(b);
  construct(k, b, a);
  // Gardens are planted at the very end, unless they were already there.
  const around = b.site?.k === 'mend' || b.site?.k === 'gear';
  if (!around) k.trees.length = trees;
  const full = top(k, from) - ground,
    last = at >= all - 1,
    h = last ? full : 0.05 + (full - 0.05) * (at / (all - 1));
  if (!last) {
    if (!around) bare(k, from, ground);
    cut(k, from, ground + h);
  }
  const { x, z, turn } = k.place,
    floor = footing(k.p, from, 1, h, x, z, ground),
    // The drawing is turned towards its street: back to its own axes for what is added to it.
    own = turned(floor, -turn);
  if (!around) base(k, '#b3a184');
  props(k, 1, Math.min(h, full * 0.8), last, own);
  return floor;
}
/** Scaffolding against the walls drawn since corner `from`, while a facade is made new. The drive stays open: people live there. */
export function veil(k: Raw, from: number) {
  const { x, z, turn } = k.place,
    h = top(k, from) - k.floor,
    own = turned(footing(k.p, from, 1, h, x, z, k.floor), -turn);
  props(k, 1, Math.min(h * 0.8, 2.6), true, own, k.yard?.mouth);
}
/** What life adds to a building: the marks of time, air conditioners, a pool behind a villa, brambles around a ruin. */
export function dress(k: Raw, b: BuildingDTO, ac: boolean, from = k.p.length) {
  patina(k, b, from);
  if (b.st === 2) {
    // Brambles close in on the walls, and a notice waits for a buyer while there is still something to buy.
    for (let i = 0; i < Math.round(b.w / 11); i++) {
      const s = k.rng(-0.44, 0.44),
        far = k.rng(0.37, 0.46) * (k.has(0.5) ? 1 : -1);
      if (k.has(0.5)) k.tree(s, far, k.rng(0.25, 0.3 + b.w * 0.006));
      else k.tree(far, s, k.rng(0.25, 0.3 + b.w * 0.006));
    }
    if (b.w < 60)
      k.box(-0.3, 0.02, 0.45, 0.012, 0.17, 0.012, '#8a7a66')
        .box(-0.3, 0.115, 0.458, 0.13, 0.075, 0.006, '#f4f1ea')
        .box(-0.3, 0.15, 0.4615, 0.1, 0.016, 0.002, '#d8433b')
        .box(-0.3, 0.13, 0.4615, 0.07, 0.008, 0.002, '#59636a');
    return;
  }
  const wall = ac && b.type !== 'ind' ? k.back(from) : null;
  if (wall && wall.x1 - wall.x0 > 0.2)
    for (let i = 0; i < b.lv + 1; i++) {
      const x = k.rng(wall.x0 + 0.06, wall.x1 - 0.06),
        y = Math.max(0.1, wall.y0) + 0.06 + i * 0.27;
      if (y > wall.y1 - 0.1) break;
      k.box(x, y, wall.z - 0.02, 0.075, 0.05, 0.04, '#eef1f2').box(
        x,
        y + 0.008,
        wall.z - 0.042,
        0.034,
        0.034,
        0.004,
        '#59636a',
      );
    }
  if (b.type === 'res' && b.lv === 1 && b.q === 3) {
    k.box(0.27, 0.021, -0.38, 0.26, 0.012, 0.15, '#e4ddcc').box(0.27, 0.03, -0.38, 0.22, 0.006, 0.11, '#49b6d6', {
      glow: 0.12,
    });
    for (const x of [-0.476, 0.476]) k.box(x, 0.02, 0, 0.024, 0.1, 0.9, '#4d7a3c');
  }
}
