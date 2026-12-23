/** Building library: procedural geometries, one per type, level and variant. */
import { type BType, BUILDINGS } from '@mandat/shared';
import * as T from 'three';
import { estate, hasPlan } from './estates.ts';
import { moving, place, site } from './places.ts';
import { troop } from './troops.ts';
import { motion, wonder } from './wonders.ts';
import { network, rolling } from './works.ts';

type C = string | number;
const col = new T.Color();
/** Materials drawn by the shader: 1 tiles, 2 zinc or slate, 3 bricks, 4 cladding, 5 ashlar, 6 paving, 7 lawn, 8 render. */
const MATS: Record<C, number> = {
  '#c25b40': 1,
  '#c06a3f': 1,
  '#5d7180': 2,
  '#4a7f9c': 2,
  '#56636d': 2,
  '#5f6a4c': 2,
  '#3f7fa8': 2,
  '#c93f33': 3,
  '#b5382d': 3,
  '#f4ecd8': 5,
  '#fbf5e6': 5,
  '#e4ddcc': 5,
  '#f0d7a4': 8,
  '#e9dcc3': 5,
  '#f3ead6': 5,
  '#eef1f4': 8,
  '#ffffff ': 0,
  '#f1f6f7': 8,
  '#d9d4c6': 6,
  '#cfcdc4': 6,
  '#c3bfb2': 6,
  '#c9cbc4': 6,
  '#8dbb62': 7,
  '#86bd5c': 7,
  '#96b872': 7,
  '#86a862': 7,
  '#5fae4e': 7,
  '#a8bd78': 7,
  '#bfd09a': 7,
  '#bcd0a0': 7,
  '#8b98a0': 2,
  '#8d99a0': 8,
  '#dcd8cd': 8,
  '#b0a999': 5,
  '#c9c4b6': 5,
};
/** Mark of the vertices of a town tree in `win.z`: near the player, real leaves take its place. */
export const TREE = -0.3;
export class Kit {
  /** Place, size and colour of each tree: x, y, z, size, r, g, b. */
  trees: number[] = [];
  p: number[] = [];
  n: number[] = [];
  c: number[] = [];
  g: number[] = [];
  w: number[] = [];
  private cur = [0, 0, 0];
  /** Tags the next parts of a character: swing, pivot height, role (see PEOPLE in view.ts). */
  tag(role: number, swing = 0, pivot = 0) {
    this.cur = [swing, pivot, -role];
    return this;
  }
  private seed: number;
  constructor(seed = 1) {
    this.seed = seed * 7919 + 13;
  }
  rnd() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }
  add(geo: T.BufferGeometry, c: C, glow = 0) {
    const q = geo.index ? geo.toNonIndexed() : geo;
    q.computeVertexNormals();
    const P = q.attributes.position,
      N = q.attributes.normal;
    col.set(c);
    for (let i = 0; i < P.count; i++) {
      this.p.push(P.getX(i), P.getY(i), P.getZ(i));
      this.n.push(N.getX(i), N.getY(i), N.getZ(i));
      this.c.push(col.r, col.g, col.b);
      this.g.push(glow || -(MATS[c] ?? 0));
      this.w.push(...this.cur);
    }
    return this;
  }
  /** Standing box: x, z at the centre, y at the base. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: C, glow = 0, ry = 0) {
    const g = new T.BoxGeometry(w, h, d);
    if (ry) g.rotateY(ry);
    g.translate(x, y + h / 2, z);
    return this.add(g, c, glow);
  }
  cyl(x: number, y: number, z: number, r0: number, r1: number, h: number, c: C, seg = 10, glow = 0) {
    const g = new T.CylinderGeometry(r1, r0, h, seg);
    g.translate(x, y + h / 2, z);
    return this.add(g, c, glow);
  }
  gable(x: number, y: number, z: number, w: number, h: number, d: number, c: C, turn = false) {
    const s = new T.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(w / 2, 0);
    s.lineTo(0, h);
    s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    g.translate(0, 0, -d / 2);
    if (turn) g.rotateY(Math.PI / 2);
    g.translate(x, y, z);
    return this.add(g, c);
  }
  hip(x: number, y: number, z: number, w: number, h: number, d: number, c: C, top = 0.6) {
    const g = new T.CylinderGeometry(top * Math.SQRT1_2, Math.SQRT1_2, h, 4, 1);
    g.rotateY(Math.PI / 4);
    g.scale(w, 1, d);
    g.translate(x, y + h / 2, z);
    return this.add(g, c);
  }
  /** Rows of windows on all four facades. */
  windows(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    floors: number,
    fh: number,
    n: number,
    m: number,
    c: C = '#3d5166',
    size = 0.52,
  ) {
    for (let f = 0; f < floors; f++)
      for (let side = 0; side < 4; side++) {
        const k = side % 2 ? m : n,
          L = side % 2 ? d : w,
          s = L / k;
        for (let i = 0; i < k; i++) {
          const o = -L / 2 + s * (i + 0.5),
            wy = y + f * fh + fh * 0.26,
            ww = s * size,
            hh = fh * 0.54,
            gl = this.rnd() < 0.62 ? 0.55 + this.rnd() * 0.45 : 0.04,
            e = 0.006;
          const from = this.w.length;
          if (side % 2) this.box(x + (side === 1 ? 1 : -1) * (w / 2 + e), wy, z + o, e * 2, hh, ww, c, gl);
          else this.box(x + o, wy, z + (side ? -1 : 1) * (d / 2 + e), ww, hh, e * 2, c, gl);
          // Place inside the pane and its proportions: only read from the ground, see real.ts.
          for (let q = from; q < this.w.length; q += 3) {
            const a = side % 2 ? this.p[q + 2] - z - o : this.p[q] - x - o;
            this.w[q] = a / ww + 0.5;
            this.w[q + 1] = (this.p[q + 1] - wy) / hh;
            this.w[q + 2] = -1 - ww / hh;
          }
        }
      }
    return this;
  }
  /** Ornamental tree: three balls with radiating normals, hence soft foliage. */
  tree(x: number, z: number, s = 1, c: C = '#5b9a4a', y = 0) {
    const from = this.w.length;
    this.cyl(x, y, z, 0.015 * s, 0.01 * s, 0.13 * s, '#5f4934', 5);
    const H = y + 0.19 * s;
    col.set(c);
    for (const [a, b, d, R] of [
      [0, 0.02, 0, 0.08],
      [0.05, -0.03, 0.025, 0.058],
      [-0.045, -0.025, 0.03, 0.054],
    ]) {
      const g = new T.IcosahedronGeometry(R * s, 0),
        P = g.attributes.position;
      for (let i = 0; i < P.count; i++) {
        const X = P.getX(i),
          Y = P.getY(i),
          Z = P.getZ(i),
          nx = X + a * s,
          ny = Y + b * s,
          nz = Z + d * s,
          l = Math.hypot(nx, ny, nz) || 1,
          q = 0.72 + Math.max(-0.25, Math.min(0.3, (ny / (0.1 * s)) * 0.3));
        this.p.push(x + nx, H + ny, z + nz);
        this.n.push(nx / l, ny / l, nz / l);
        this.c.push(col.r * q, col.g * q, col.b * q);
        this.g.push(0);
        this.w.push(...this.cur);
      }
    }
    for (let i = from + 2; i < this.w.length; i += 3) this.w[i] = TREE;
    this.trees.push(x, y, z, s, col.r, col.g, col.b);
    return this;
  }
  /** Flat roof rim. */
  rim(x: number, y: number, z: number, w: number, d: number, c: C, h = 0.04, t = 0.028) {
    return this.box(x, y, z + d / 2 - t / 2, w, h, t, c)
      .box(x, y, z - d / 2 + t / 2, w, h, t, c)
      .box(x + w / 2 - t / 2, y, z, t, h, d - t * 2, c)
      .box(x - w / 2 + t / 2, y, z, t, h, d - t * 2, c);
  }
  vent(x: number, y: number, z: number) {
    return this.box(x, y, z, 0.1, 0.05, 0.075, '#c3cace').cyl(x, y + 0.05, z, 0.027, 0.027, 0.008, '#565f66', 8);
  }
  bench(x: number, z: number, ry = 0) {
    return this.box(x, 0.045, z, 0.12, 0.01, 0.036, '#9b6b42', 0, ry).box(
      x,
      0.02,
      z,
      0.09,
      0.026,
      0.02,
      '#50575d',
      0,
      ry,
    );
  }
  /** Parked vehicle, at street scale. */
  van(x: number, z: number, c: C, band: C, long = 0.24, ry = 0) {
    const C = Math.cos(ry),
      S = Math.sin(ry),
      b = (a: number, y: number, e: number, w: number, h: number, d: number, k: C, g = 0) =>
        this.box(x + a * C + e * S, y, z - a * S + e * C, w, h, d, k, g, ry);
    b(0, 0.036, 0, long, 0.075, 0.1, c);
    b(long * 0.36, 0.066, 0, long * 0.2, 0.034, 0.103, '#26323d');
    b(0, 0.062, 0, long * 0.6, 0.014, 0.104, band);
    b(long * 0.1, 0.111, 0, 0.05, 0.012, 0.06, '#4aa3ff', 1);
    for (const q of [-0.32, 0.32]) b(long * q, 0.02, 0, 0.042, 0.036, 0.108, '#1d2024');
    return this;
  }
  build() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute('glow', new T.Float32BufferAttribute(this.g, 1));
    while (this.w.length < this.p.length) this.w.push(0);
    g.setAttribute('win', new T.Float32BufferAttribute(this.w, 3));
    if (this.trees.length) g.userData.trees = this.trees;
    return g;
  }
}
const LAWN = '#8dbb62',
  PAVE = '#cfcdc4';
const base = (k: Kit, w: number, c: C) => k.box(0, -1.2, 0, w, 1.22, w, c);

export function model(type: string, lv: number, v: number, n = BUILDINGS[type as BType]?.size ?? 1): T.BufferGeometry {
  const k = new Kit(v + lv * 11 + type.length * 3);
  // Plots drawn at full scale since 0.8. Older, smaller ones keep the building they were given.
  if (n >= (BUILDINGS[type as BType]?.size ?? 1) && estate(k, type, n, v)) return k.build();
  switch (type) {
    case 'hall': {
      base(k, 1.96, '#d9d4c6');
      k.box(0, 0.02, -0.2, 1.5, 0.12, 1.0, '#e4ddcc')
        .box(0, 0.14, -0.25, 1.36, 0.66, 0.8, '#f4ecd8')
        .windows(0, 0.16, -0.25, 1.36, 0.8, 2, 0.32, 9, 4, '#48607a', 0.5)
        .hip(0, 0.8, -0.25, 1.42, 0.24, 0.86, '#5d7180', 0.8);
      k.box(0, 0.14, 0.16, 0.56, 0.7, 0.14, '#fbf5e6').gable(0, 0.84, 0.16, 0.62, 0.18, 0.2, '#fbf5e6');
      for (let i = 0; i < 4; i++) k.cyl(-0.21 + i * 0.14, 0.14, 0.27, 0.025, 0.022, 0.6, '#ffffff', 8);
      k.box(0, 0.8, -0.25, 0.26, 0.55, 0.26, '#f4ecd8')
        .cyl(0, 1.16, -0.115, 0.085, 0.085, 0.001, '#fff')
        .hip(0, 1.35, -0.25, 0.32, 0.34, 0.32, '#5d7180', 0.08)
        .box(0, 1.1, -0.115, 0.14, 0.14, 0.012, '#fffbe8', 1);
      k.cyl(0, 1.66, -0.25, 0.01, 0.008, 0.36, '#eee', 5)
        .box(0.05, 1.88, -0.25, 0.06, 0.12, 0.01, '#2747a0')
        .box(0.11, 1.88, -0.25, 0.06, 0.12, 0.01, '#ffffff')
        .box(0.17, 1.88, -0.25, 0.06, 0.12, 0.01, '#d8362f');
      for (let i = 0; i < 3; i++) k.box(0, 0.02 + i * 0.04, 0.42 - i * 0.05, 0.7, 0.04, 0.1, '#e4ddcc');
      for (const x of [-0.75, -0.45, 0.45, 0.75]) k.tree(x, 0.72, 1.5, '#5f9f4f');
      if (v === 2) {
        // A hard regime: tall banners, loudspeakers, sentry boxes.
        for (const x of [-0.56, -0.38, 0.38, 0.56])
          k.box(x, 0.2, 0.162, 0.12, 0.56, 0.008, '#2f4a3a')
            .box(x, 0.22, 0.168, 0.022, 0.52, 0.004, '#d9a53a')
            .box(x, 0.7, 0.168, 0.12, 0.02, 0.004, '#d9a53a');
        for (const x of [-0.92, 0.92])
          k.cyl(x, 0.02, 0.9, 0.012, 0.01, 0.62, '#4a5156', 5)
            .box(x, 0.6, 0.9, 0.09, 0.05, 0.05, '#59636a')
            .box(x * 0.84, 0.02, 0.88, 0.11, 0.22, 0.11, '#39424a')
            .hip(x * 0.84, 0.24, 0.88, 0.14, 0.06, 0.14, '#2f4a3a', 0.2);
      } else if (v === 1)
        // An open city: garlands across the square, a speakers' corner and its public.
        for (let i = 0; i < 14; i++) {
          const t = i / 13,
            y = 0.62 - Math.sin(t * Math.PI) * 0.16;
          k.box(
            -0.86 + t * 1.72,
            y,
            0.6,
            0.04,
            0.05,
            0.004,
            ['#d8433b', '#f2c84b', '#2f7d57', '#1f6f8b', '#c96f8c'][i % 5],
          );
          if (i === 0 || i === 13) k.cyl(-0.86 + t * 1.72, 0.02, 0.6, 0.012, 0.01, 0.64, '#c9a878', 5);
        }
      k.cyl(0, 0.02, 0.76, 0.16, 0.16, 0.05, '#cfc7b4', 14).cyl(0, 0.05, 0.76, 0.13, 0.13, 0.025, '#5cb7d6', 14);
      break;
    }
    case 'coal': {
      base(k, 1.96, '#a9a498');
      k.box(-0.45, 0.02, 0.2, 0.8, 0.6, 1.1, '#8d99a0')
        .windows(-0.45, 0.2, 0.2, 0.8, 1.1, 1, 0.3, 4, 6, '#ffd083')
        .box(-0.45, 0.62, 0.2, 0.5, 0.3, 0.6, '#76828a');
      const tower = new T.LatheGeometry(
        [
          [0.4, 0],
          [0.32, 0.35],
          [0.26, 0.75],
          [0.28, 1.15],
          [0.3, 1.25],
        ].map(([a, b]) => new T.Vector2(a, b)),
        16,
      );
      tower.translate(0.45, 0.02, -0.42);
      k.add(tower, '#dcd8cd').cyl(0.45, 1.1, -0.42, 0.265, 0.265, 0.01, '#8c8c88', 16);
      k.cyl(-0.55, 0.02, -0.65, 0.09, 0.06, 1.7, '#ded7ca', 10)
        .cyl(-0.55, 1.45, -0.65, 0.069, 0.066, 0.12, '#d4493d', 10)
        .cyl(-0.2, 0.02, -0.65, 0.09, 0.06, 1.5, '#ded7ca', 10);
      k.cyl(0.5, 0.02, 0.5, 0.36, 0.05, 0.26, '#35383b', 9);
      break;
    }
    case 'wind':
      base(k, 0.96, LAWN);
      k.cyl(0, 0, 0, 0.05, 0.025, 2.0, '#f7f9fa', 10)
        .box(0, 1.96, 0.02, 0.07, 0.07, 0.2, '#eef1f3')
        .cyl(0, 0.0, 0, 0.13, 0.13, 0.05, '#c9ccc9', 10)
        .box(0.3, 0.02, 0.3, 0.14, 0.1, 0.12, '#dfe3e2');
      break;
    case 'solar':
      base(k, 1.96, '#a8bd78');
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 3; i++) {
          const g = new T.BoxGeometry(0.54, 0.02, 0.32);
          g.rotateX(0.5);
          g.translate(-0.6 + i * 0.6, 0.15, -0.68 + j * 0.45);
          k.add(g, i % 2 ? '#23406f' : '#294a80');
          k.box(-0.6 + i * 0.6, 0, -0.72 + j * 0.45, 0.03, 0.15, 0.03, '#b9bfc4');
        }
      break;
    case 'water':
      base(k, 0.98, '#bcd0a0');
      k.cyl(-0.12, 0.02, -0.12, 0.26, 0.26, 0.1, '#d4dadc', 16)
        .cyl(-0.12, 0.1, -0.12, 0.22, 0.22, 0.03, '#4fb0d4', 16)
        .box(0.26, 0.02, 0.2, 0.32, 0.28, 0.34, '#e9e4d8')
        .gable(0.26, 0.3, 0.2, 0.36, 0.12, 0.38, '#4a7f9c')
        .cyl(0.3, 0, -0.3, 0.04, 0.04, 0.75, '#e5e9ea', 8)
        .cyl(0.3, 0.72, -0.3, 0.1, 0.17, 0.12, '#dfe6e8', 12)
        .cyl(0.3, 0.84, -0.3, 0.17, 0.17, 0.18, '#5aa9c9', 12)
        .cyl(0.3, 1.02, -0.3, 0.17, 0.02, 0.09, '#dfe6e8', 12);
      break;
    case 'police':
      base(k, 0.98, PAVE);
      k.box(-0.1, 0.02, -0.12, 0.72, 0.5, 0.6, '#eef1f4')
        .windows(-0.1, 0.03, -0.12, 0.72, 0.6, 2, 0.24, 6, 5, '#3d5166', 0.6)
        .box(-0.1, 0.255, -0.12, 0.735, 0.03, 0.615, '#2453a6')
        .rim(-0.1, 0.52, -0.12, 0.74, 0.62, '#dfe3e6')
        .vent(-0.25, 0.52, -0.2)
        .vent(-0.05, 0.52, -0.25)
        .box(0.36, 0.02, -0.18, 0.2, 0.28, 0.46, '#dfe3e6')
        .box(0.36, 0.03, 0.054, 0.15, 0.2, 0.008, '#59636a')
        .rim(0.36, 0.3, -0.18, 0.21, 0.47, '#cfd6da', 0.025)
        .box(-0.1, 0.02, 0.2, 0.26, 0.018, 0.08, '#c4bdae')
        .box(-0.1, 0.24, 0.24, 0.32, 0.016, 0.14, '#2453a6')
        .box(-0.1, 0.256, 0.3, 0.24, 0.055, 0.014, '#2453a6', 1);
      for (const x of [-0.24, 0.04]) k.box(x, 0.02, 0.295, 0.014, 0.22, 0.014, '#dfe3e6');
      k.cyl(0.2, 0.52, -0.3, 0.01, 0.006, 0.42, '#8b979d', 5)
        .cyl(-0.42, 0.02, 0.36, 0.006, 0.005, 0.5, '#d5d9da', 5)
        .box(-0.375, 0.44, 0.36, 0.08, 0.06, 0.006, '#2453a6');
      k.van(0.22, 0.4, '#f4f4f0', '#2453a6', 0.23).van(0.38, 0.22, '#f4f4f0', '#2453a6', 0.21, Math.PI / 2);
      break;
    case 'fire':
      base(k, 0.98, PAVE);
      k.box(-0.1, 0.02, -0.12, 0.74, 0.4, 0.6, '#c93f33')
        .rim(-0.1, 0.42, -0.12, 0.78, 0.64, '#f3efe6')
        .box(-0.1, 0.415, -0.12, 0.72, 0.008, 0.58, '#9aa3a6')
        .vent(-0.3, 0.42, -0.25)
        .windows(-0.1, 0.27, -0.12, 0.74, 0.6, 1, 0.14, 7, 5, '#3d5166', 0.6)
        .box(-0.1, 0.262, -0.12, 0.755, 0.014, 0.615, '#f3efe6');
      for (let i = 0; i < 3; i++) {
        const x = -0.34 + i * 0.24;
        k.box(x, 0.02, 0.184, 0.2, 0.235, 0.012, '#f3efe6').box(
          x,
          0.02,
          0.191,
          0.17,
          0.21,
          0.008,
          i === 1 ? '#23282d' : '#d8dcdc',
        );
        if (i !== 1) for (let q = 1; q < 5; q++) k.box(x, 0.02 + q * 0.042, 0.196, 0.17, 0.004, 0.004, '#8b979d');
      }
      k.box(0.37, 0.02, -0.26, 0.17, 0.95, 0.2, '#b5382d')
        .windows(0.37, 0.12, -0.26, 0.17, 0.2, 3, 0.24, 1, 1, '#3d5166', 0.4)
        .box(0.37, 0.9, -0.26, 0.2, 0.02, 0.23, '#f3efe6')
        .hip(0.37, 0.97, -0.26, 0.23, 0.12, 0.26, '#5d7180', 0.05)
        .cyl(0.37, 1.09, -0.26, 0.007, 0.004, 0.14, '#8b979d', 5);
      k.van(-0.1, 0.32, '#d63427', '#f3efe6', 0.3, -Math.PI / 2)
        .box(-0.1, 0.112, 0.3, 0.03, 0.012, 0.24, '#d5d9da')
        .van(0.3, 0.4, '#d63427', '#f2b43c', 0.22);
      break;
    case 'clinic':
      base(k, 0.98, PAVE);
      k.box(0, 0.02, -0.08, 0.86, 0.26, 0.7, '#f1f6f7')
        .windows(0, 0.03, -0.08, 0.86, 0.7, 1, 0.25, 8, 7, '#5e97ac', 0.66)
        .rim(0, 0.28, -0.08, 0.88, 0.72, '#dfe6e8')
        .box(-0.1, 0.28, -0.16, 0.56, 0.54, 0.46, '#f1f6f7')
        .windows(-0.1, 0.29, -0.16, 0.56, 0.46, 3, 0.175, 6, 5, '#5e97ac', 0.62);
      for (let i = 1; i < 3; i++) k.box(-0.1, 0.28 + i * 0.175, -0.16, 0.575, 0.012, 0.475, '#3aa57c');
      k.rim(-0.1, 0.82, -0.16, 0.58, 0.48, '#3aa57c')
        .cyl(-0.1, 0.82, -0.16, 0.17, 0.17, 0.015, '#8b979d', 18)
        .cyl(-0.1, 0.836, -0.16, 0.15, 0.15, 0.004, '#e3e7ea', 18)
        .box(-0.13, 0.841, -0.16, 0.022, 0.003, 0.13, '#d6453a')
        .box(-0.07, 0.841, -0.16, 0.022, 0.003, 0.13, '#d6453a')
        .box(-0.1, 0.841, -0.16, 0.05, 0.003, 0.022, '#d6453a');
      k.box(0.3, 0.42, 0.02, 0.16, 0.05, 0.03, '#23a36f', 1)
        .box(0.3, 0.365, 0.02, 0.05, 0.16, 0.03, '#23a36f', 1)
        .box(0.3, 0.28, 0.02, 0.02, 0.09, 0.02, '#8b979d')
        .box(-0.12, 0.02, 0.275, 0.2, 0.18, 0.01, '#26445a')
        .box(-0.12, 0.21, 0.36, 0.34, 0.018, 0.18, '#3aa57c');
      for (const x of [-0.27, 0.03]) k.box(x, 0.02, 0.43, 0.014, 0.19, 0.014, '#dfe3e2');
      k.vent(0.32, 0.28, -0.25).vent(0.32, 0.28, -0.12).van(0.27, 0.4, '#ffffff', '#23a36f', 0.23).tree(-0.4, 0.4, 0.9);
      break;
    case 'school':
      base(k, 1.96, '#d8c79f');
      k.box(-0.25, 0.02, -0.5, 1.3, 0.55, 0.6, '#f0d7a4')
        .windows(-0.25, 0.04, -0.5, 1.3, 0.6, 2, 0.26, 8, 4)
        .gable(-0.25, 0.57, -0.5, 0.68, 0.2, 1.38, '#c25b40', true)
        .box(-0.7, 0.02, 0.25, 0.5, 0.4, 0.9, '#f0d7a4')
        .windows(-0.7, 0.06, 0.25, 0.5, 0.9, 1, 0.3, 3, 5)
        .gable(-0.7, 0.42, 0.25, 0.58, 0.18, 0.96, '#c25b40')
        .box(-0.25, 0.57, -0.18, 0.2, 0.42, 0.14, '#f0d7a4')
        .box(-0.25, 0.78, -0.105, 0.11, 0.11, 0.01, '#fffbe6', 1)
        .hip(-0.25, 0.99, -0.18, 0.24, 0.16, 0.18, '#5d7180', 0.1)
        .box(0.35, 0.021, 0.4, 0.9, 0.006, 0.9, '#c98a62')
        .box(0.35, 0.028, 0.4, 0.02, 0.004, 0.9, '#fff')
        .cyl(0.35, 0.026, 0.4, 0.15, 0.15, 0.005, '#e0a57e', 16);
      k.tree(0.85, 0.85, 1.7).tree(0.85, -0.1, 1.5, '#6aa84f').tree(-0.2, 0.85, 1.4);
      break;
    case 'univ':
      base(k, 1.96, LAWN);
      k.box(0, 0.02, -0.35, 1.7, 0.62, 0.6, '#e9dcc3')
        .windows(0, 0.05, -0.35, 1.7, 0.6, 2, 0.29, 10, 4)
        .hip(0, 0.64, -0.35, 1.76, 0.16, 0.66, '#5d7180', 0.85)
        .box(0, 0.02, -0.2, 0.56, 0.85, 0.66, '#f3ead6')
        .cyl(0, 0.87, -0.25, 0.24, 0.24, 0.16, '#f3ead6', 16);
      {
        const d = new T.SphereGeometry(0.25, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2);
        d.translate(0, 1.03, -0.25);
        k.add(d, '#4f8f86').cyl(0, 1.27, -0.25, 0.03, 0.02, 0.14, '#fff', 8);
      }
      for (let i = 0; i < 5; i++) k.cyl(-0.2 + i * 0.1, 0.02, 0.2, 0.022, 0.02, 0.6, '#fff', 7);
      k.box(0, 0.62, 0.18, 0.56, 0.08, 0.12, '#f3ead6').box(0, 0.021, 0.6, 0.2, 0.006, 0.76, PAVE);
      for (const [x, z] of [
        [-0.7, 0.4],
        [-0.4, 0.75],
        [0.7, 0.4],
        [0.4, 0.75],
        [-0.8, 0.85],
        [0.8, 0.85],
      ])
        k.tree(x, z, 1.6, '#5f9f4f');
      break;
    case 'park':
      base(k, 0.99, '#86bd5c');
      if (v % 2)
        k.cyl(0.12, 0.012, 0.1, 0.23, 0.23, 0.014, '#61b9d8', 14).cyl(
          0.12,
          0.008,
          0.1,
          0.26,
          0.26,
          0.014,
          '#d6cba9',
          14,
        );
      else
        k.box(0, 0.021, 0, 0.12, 0.005, 0.98, '#d9c9a0')
          .box(0, 0.021, 0, 0.98, 0.005, 0.12, '#d9c9a0')
          .cyl(0, 0.02, 0, 0.12, 0.12, 0.05, '#e6e0d0', 12)
          .cyl(0, 0.07, 0, 0.09, 0.09, 0.012, '#61b9d8', 12);
      for (const [x, z, s] of [
        [-0.34, -0.32, 2],
        [0.33, -0.34, 1.7],
        [-0.36, 0.3, 1.6],
        [0.37, 0.38, 1.3],
        [-0.12, -0.4, 1.2],
      ])
        k.tree(x, z, s + v * 0.05, ['#5b9a4a', '#6fb04f', '#4a8a4d'][Math.floor(k.rnd() * 3)]);
      k.box(-0.18, 0.04, 0.12, 0.14, 0.02, 0.05, '#9b6b42').box(0.24, 0.02, -0.12, 0.12, 0.025, 0.07, '#e36a86');
      break;
    case 'stadium': {
      base(k, 1.98, '#c9cbc4');
      const ring = (r0: number, r1: number, y0: number, y1: number, c: C, g = 0) => {
        const s = new T.CylinderGeometry(r1, r0, y1 - y0, 28, 1, true);
        s.scale(1, 1, 0.78);
        s.translate(0, (y0 + y1) / 2, 0);
        k.add(s, c, g);
      };
      ring(0.9, 0.95, 0, 0.5, '#eef0ef');
      const st = new T.RingGeometry(0.52, 0.95, 28, 3);
      st.rotateX(-Math.PI / 2);
      {
        const p = st.attributes.position;
        for (let i = 0; i < p.count; i++) p.setY(i, 0.05 + ((Math.hypot(p.getX(i), p.getZ(i)) - 0.52) / 0.43) * 0.45);
      }
      st.scale(1, 1, 0.78);
      k.add(st, '#3f73b8');
      const f = new T.CircleGeometry(0.55, 28);
      f.rotateX(-Math.PI / 2);
      f.scale(1, 1, 0.78);
      f.translate(0, 0.055, 0);
      k.add(f, '#5fae4e').box(0, 0.06, 0, 0.012, 0.004, 0.66, '#fff').box(0, 0.06, 0, 0.7, 0.003, 0.008, '#6fbe5c');
      for (const [x, z] of [
        [-0.8, -0.8],
        [0.8, -0.8],
        [-0.8, 0.8],
        [0.8, 0.8],
      ])
        k.cyl(x, 0, z, 0.02, 0.015, 1.05, '#c5cbd0', 6).box(
          x,
          1.02,
          z,
          0.16,
          0.1,
          0.05,
          '#fffbe0',
          1,
          x * z > 0 ? -0.8 : 0.8,
        );
      break;
    }
    case 'culture':
      base(k, 0.98, PAVE);
      k.box(-0.02, 0.02, -0.12, 0.84, 0.34, 0.62, '#3c4a63')
        .rim(-0.02, 0.36, -0.12, 0.86, 0.64, '#2d3950')
        .box(-0.02, 0.035, 0.195, 0.72, 0.23, 0.012, '#ffdf9a', 0.8);
      for (let i = 0; i <= 8; i++) k.box(-0.38 + i * 0.09, 0.035, 0.204, 0.008, 0.23, 0.01, '#2d3950');
      k.box(-0.18, 0.36, -0.18, 0.38, 0.36, 0.42, '#c8543f').rim(-0.18, 0.72, -0.18, 0.4, 0.44, '#a5453a');
      for (let i = 0; i < 7; i++) k.box(-0.35 + i * 0.056, 0.38, 0.034, 0.014, 0.31, 0.012, '#a5453a');
      {
        const g = new T.CylinderGeometry(0.17, 0.17, 0.5, 20, 1, false, 0, Math.PI);
        g.rotateZ(Math.PI / 2);
        g.rotateY(Math.PI / 2);
        g.translate(0.24, 0.37, -0.12);
        k.add(g, '#e0a93a');
      }
      k.box(-0.02, 0.29, 0.26, 0.8, 0.022, 0.16, '#f3efe6').box(-0.02, 0.312, 0.33, 0.6, 0.06, 0.012, '#fff6dd', 0.7);
      for (const x of [-0.4, 0.36]) k.box(x, 0.02, 0.325, 0.016, 0.27, 0.016, '#f3efe6');
      for (let i = 0; i < 2; i++)
        k.box(-0.02, 0.02 + i * 0.014, 0.25 - i * 0.02, 0.76 - i * 0.05, 0.014, 0.1, '#d9d4c6');
      k.box(-0.3, 0.02, 0.43, 0.06, 0.15, 0.012, '#c8543f')
        .box(-0.22, 0.02, 0.43, 0.06, 0.15, 0.012, '#3b7a9e')
        .bench(0.12, 0.43)
        .tree(0.4, 0.42, 0.9);
      break;
    case 'temple':
      base(k, 0.98, '#bfd09a');
      k.box(0, 0.021, 0.36, 0.16, 0.006, 0.26, PAVE);
      for (let i = 0; i < 3; i++)
        k.cyl(0, 0.02 + i * 0.022, -0.06, 0.41 - i * 0.035, 0.41 - i * 0.035, 0.022, '#e4ddcc', 24);
      k.cyl(0, 0.086, -0.06, 0.24, 0.24, 0.3, '#f3ead6', 24);
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        k.cyl(Math.sin(a) * 0.305, 0.086, -0.06 + Math.cos(a) * 0.305, 0.019, 0.015, 0.27, '#fbf5e6', 8).box(
          Math.sin(a) * 0.305,
          0.352,
          -0.06 + Math.cos(a) * 0.305,
          0.045,
          0.012,
          0.045,
          '#e4ddcc',
          0,
          a,
        );
        if (i % 3 === 0)
          k.box(Math.sin(a) * 0.24, 0.1, -0.06 + Math.cos(a) * 0.24, 0.075, 0.19, 0.014, '#ffcf80', 0.8, a);
      }
      k.cyl(0, 0.364, -0.06, 0.35, 0.35, 0.03, '#e4ddcc', 24);
      {
        const d = new T.SphereGeometry(0.3, 24, 9, 0, Math.PI * 2, 0, Math.PI / 2);
        d.scale(1, 0.95, 1);
        d.translate(0, 0.394, -0.06);
        k.add(d, '#c9a24c');
      }
      k.cyl(0, 0.67, -0.06, 0.05, 0.045, 0.07, '#fbf5e6', 10)
        .cyl(0, 0.74, -0.06, 0.055, 0.005, 0.09, '#c9a24c', 10)
        .cyl(0, 0.82, -0.06, 0.006, 0.004, 0.09, '#f0cf73', 5, 0.6);
      k.tree(-0.39, 0.38, 1.2).tree(0.39, 0.38, 1.2).tree(-0.41, -0.4, 1.0).bench(-0.2, 0.42).bench(0.2, 0.42);
      break;
    case 'prison':
      base(k, 1.96, '#aaa79c');
      for (const [x, z, w, d] of [
        [0, -0.88, 1.8, 0.06],
        [0, 0.88, 1.8, 0.06],
        [-0.88, 0, 0.06, 1.8],
        [0.88, 0, 0.06, 1.8],
      ])
        k.box(x, 0.02, z, w, 0.34, d, '#c9c4b6');
      for (const [x, z] of [
        [-0.88, -0.88],
        [0.88, -0.88],
        [-0.88, 0.88],
        [0.88, 0.88],
      ])
        k.box(x, 0.02, z, 0.16, 0.6, 0.16, '#b8b2a2')
          .box(x, 0.62, z, 0.2, 0.1, 0.2, '#ffe6a0', 0.9)
          .hip(x, 0.72, z, 0.24, 0.08, 0.24, '#5b6770', 0.2);
      k.box(0, 0.02, -0.2, 1.2, 0.55, 0.42, '#b0a999')
        .windows(0, 0.05, -0.2, 1.2, 0.42, 2, 0.25, 11, 3, '#39434c', 0.35)
        .box(0, 0.02, 0.15, 0.36, 0.55, 0.5, '#b0a999')
        .box(0, 0.57, -0.2, 1.26, 0.04, 0.48, '#6c757b');
      break;
    case 'bus':
      base(k, 0.98, '#cfcdc4');
      k.box(0, 0.021, -0.02, 0.94, 0.004, 0.62, '#5c6268');
      for (const x of [-0.42, -0.14, 0.14, 0.42])
        k.box(x, 0.026, -0.02, 0.01, 0.002, 0.56, '#ffffff')
          .box(x, 0.02, 0.12, 0.022, 0.4, 0.022, '#dfe3e2')
          .box(x, 0.02, -0.34, 0.022, 0.4, 0.022, '#dfe3e2');
      {
        const n = 9;
        for (let i = 0; i < n; i++) {
          const x = -0.42 + (i * 0.84) / (n - 1);
          k.box(
            x,
            0.42 + Math.abs(Math.sin((i * Math.PI) / 2)) * 0.03,
            -0.11,
            0.112,
            0.014,
            0.6,
            i % 2 ? '#bfe0df' : '#2a9d8f',
          );
        }
      }
      k.box(0, 0.02, -0.42, 0.9, 0.3, 0.08, '#eceeea').windows(
        0,
        0.04,
        -0.42,
        0.9,
        0.08,
        1,
        0.26,
        9,
        1,
        '#5e97ac',
        0.7,
      );
      for (let i = 0; i < 3; i++) {
        const x = -0.28 + i * 0.28,
          c = i === 1 ? '#e0a93a' : '#2a9d8f';
        k.box(x, 0.04, -0.06, 0.13, 0.062, 0.42, c)
          .box(x, 0.102, -0.06, 0.126, 0.056, 0.414, '#2c3b47')
          .box(x, 0.158, -0.06, 0.13, 0.02, 0.42, '#f3f4f2')
          .box(x, 0.022, 0.07, 0.136, 0.04, 0.045, '#1d2024')
          .box(x, 0.022, -0.19, 0.136, 0.04, 0.045, '#1d2024');
      }
      k.bench(-0.25, 0.4)
        .bench(0.02, 0.4)
        .box(0.38, 0.02, 0.4, 0.02, 0.34, 0.02, '#8b979d')
        .box(0.38, 0.32, 0.4, 0.13, 0.11, 0.022, '#2a9d8f', 0.8);
      break;
    case 'mine':
      base(k, 1.96, '#b59a78');
      for (let i = 0; i < 4; i++)
        k.cyl(
          -0.3,
          0.05 - i * 0.012,
          -0.2,
          0.62 - i * 0.13,
          0.6 - i * 0.13,
          0.03 - i * 0.004,
          ['#a5835f', '#8f6e4e', '#785a40', '#4d3b2c'][i],
          14,
        );
      k.box(0.62, 0.02, 0.45, 0.5, 0.3, 0.6, '#8b98a0').gable(0.62, 0.32, 0.45, 0.54, 0.14, 0.64, '#c06a3f');
      {
        const g = new T.BoxGeometry(0.08, 0.05, 1.0);
        g.rotateX(-0.42);
        g.rotateY(-0.9);
        g.translate(0.2, 0.28, 0.12);
        k.add(g, '#e8a321');
      }
      for (const x of [-0.08, 0.08])
        k.box(-0.3 + x, 0.02, -0.2, 0.03, 1.0, 0.03, '#d6433a').box(-0.3 + x, 0.02, 0.12, 0.03, 0.85, 0.03, '#d6433a');
      k.box(-0.3, 1.0, -0.2, 0.26, 0.04, 0.26, '#59636a').cyl(-0.3, 1.04, -0.2, 0.1, 0.1, 0.03, '#f2b43c', 12);
      for (const [x, z, h] of [
        [0.7, -0.6, 0.3],
        [0.35, -0.75, 0.2],
        [-0.75, 0.7, 0.26],
      ])
        k.cyl(x, 0.02, z, 0.26, 0.02, h, '#6b5a4c', 9);
      break;
    case 'port':
      base(k, 1.96, '#c3bfb2');
      for (const [x, z, c] of [
        [-0.6, -0.6, '#c8543f'],
        [-0.6, -0.4, '#3b7a9e'],
        [-0.2, -0.6, '#d9a53a'],
        [-0.2, -0.4, '#5d8a56'],
        [-0.6, -0.1, '#7a4a9c'],
        [-0.2, -0.1, '#c8543f'],
      ] as [number, number, string][])
        k.box(x, 0.02, z, 0.36, 0.14, 0.15, c);
      k.box(-0.6, 0.16, -0.6, 0.36, 0.14, 0.15, '#eceeea').box(-0.2, 0.16, -0.4, 0.36, 0.14, 0.15, '#e2683c');
      for (const z of [-0.75, 0.05]) for (const x of [0.25, 0.6]) k.box(x, 0.02, z, 0.05, 1.0, 0.05, '#d6433a');
      k.box(0.42, 1.0, -0.35, 0.42, 0.07, 0.95, '#d6433a')
        .box(0.42, 1.05, -0.35, 1.35, 0.05, 0.09, '#e6584d')
        .box(0.8, 0.55, -0.35, 0.01, 0.5, 0.01, '#333');
      k.box(-0.35, 0.02, 0.55, 0.95, 0.3, 0.5, '#e9e4d8')
        .gable(-0.35, 0.32, 0.55, 0.55, 0.16, 1.0, '#4a7f9c', true)
        .windows(-0.35, 0.04, 0.55, 0.95, 0.5, 1, 0.28, 6, 3)
        .cyl(0.7, 0.02, 0.7, 0.08, 0.05, 0.75, '#ffffff', 10)
        .cyl(0.7, 0.5, 0.7, 0.062, 0.058, 0.12, '#d6433a', 10)
        .cyl(0.7, 0.77, 0.7, 0.05, 0.05, 0.08, '#fff0b0', 8, 1);
      break;
    case 'airport':
      base(k, 1.96, '#a8bd78');
      k.box(0, 0.021, -0.55, 1.9, 0.006, 0.42, '#5c6268');
      for (let i = 0; i < 9; i++) k.box(-0.8 + i * 0.2, 0.028, -0.55, 0.1, 0.003, 0.02, '#ffffff', 0.6);
      k.box(0, 0.021, 0.02, 1.9, 0.005, 0.6, '#b7bab8')
        .box(-0.25, 0.02, 0.6, 1.25, 0.26, 0.42, '#eef1f2')
        .windows(-0.25, 0.03, 0.6, 1.25, 0.42, 1, 0.24, 9, 3, '#6fa7bd', 0.84)
        .box(-0.25, 0.28, 0.6, 1.35, 0.03, 0.52, '#3f7fa8')
        .cyl(0.62, 0.02, 0.6, 0.09, 0.07, 0.8, '#eef1f2', 10)
        .cyl(0.62, 0.82, 0.6, 0.11, 0.16, 0.13, '#6fa7bd', 10, 0.8)
        .cyl(0.62, 0.95, 0.6, 0.17, 0.15, 0.03, '#ffffff', 10);
      for (const x of [-0.6, 0.0])
        k.box(x, 0.06, 0.1, 0.07, 0.07, 0.42, '#ffffff')
          .box(x, 0.07, 0.12, 0.46, 0.012, 0.1, '#e3e7ea')
          .box(x, 0.12, -0.07, 0.012, 0.1, 0.07, '#d8433b');
      break;
    case 'fusion':
      base(k, 1.96, '#d5dbdc');
      {
        const t = new T.TorusGeometry(0.52, 0.17, 10, 26);
        t.rotateX(Math.PI / 2);
        t.translate(-0.1, 0.24, 0);
        k.add(t, '#e9f3f4');
        const u = new T.TorusGeometry(0.52, 0.06, 8, 26);
        u.rotateX(Math.PI / 2);
        u.translate(-0.1, 0.42, 0);
        k.add(u, '#5ce0ff', 1);
      }
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        k.box(-0.1 + Math.sin(a) * 0.52, 0.02, Math.cos(a) * 0.52, 0.08, 0.5, 0.42, '#7aa8c4', 0, a + Math.PI / 2);
      }
      k.cyl(-0.1, 0.02, 0, 0.2, 0.14, 0.85, '#ffffff', 14)
        .cyl(-0.1, 0.87, 0, 0.1, 0.1, 0.05, '#5ce0ff', 14, 1)
        .box(0.78, 0.02, 0, 0.3, 0.4, 1.4, '#eef2f2')
        .windows(0.78, 0.04, 0, 0.3, 1.4, 2, 0.18, 2, 8, '#5e97ac')
        .tree(0.4, 0.8, 1.4)
        .tree(-0.8, -0.82, 1.4);
      break;
    case 'barracks':
      base(k, 1.96, '#a7a98a');
      for (const [x, z] of [
        [-0.55, -0.6],
        [0.15, -0.6],
      ])
        k.box(x, 0.02, z, 0.56, 0.24, 0.4, '#8c9270')
          .windows(x, 0.03, z, 0.56, 0.4, 1, 0.24, 4, 3)
          .gable(x, 0.26, z, 0.46, 0.14, 0.62, '#5f6a4c', true);
      k.box(0.72, 0.02, -0.6, 0.34, 0.5, 0.4, '#9aa07c')
        .windows(0.72, 0.04, -0.6, 0.34, 0.4, 2, 0.23, 2, 3)
        .box(0.72, 0.52, -0.6, 0.38, 0.03, 0.44, '#5f6a4c')
        .cyl(0.72, 0.55, -0.6, 0.012, 0.006, 0.5, '#ccc', 5)
        .box(0, 0.021, 0.3, 1.8, 0.004, 1.2, '#b9b7a4');
      for (const x of [-0.95, 0.95]) k.box(x, 0.02, 0, 0.03, 0.18, 1.9, '#6f7658');
      k.box(0, 0.02, -0.95, 1.9, 0.18, 0.03, '#6f7658')
        .box(-0.6, 0.02, 0.95, 0.7, 0.18, 0.03, '#6f7658')
        .box(0.6, 0.02, 0.95, 0.7, 0.18, 0.03, '#6f7658')
        .box(-0.82, 0.02, 0.8, 0.14, 0.7, 0.14, '#7a8060')
        .hip(-0.82, 0.72, 0.8, 0.24, 0.12, 0.24, '#4d573d', 0.2);
      break;
    case 'airbase':
      base(k, 1.96, '#9ea68c');
      k.box(0, 0.021, 0.5, 1.94, 0.006, 0.44, '#50565b');
      for (let i = 0; i < 9; i++) k.box(-0.8 + i * 0.2, 0.028, 0.5, 0.1, 0.003, 0.02, '#ffe27a', 0.7);
      for (const x of [-0.6, 0.05]) {
        const g = new T.CylinderGeometry(0.29, 0.29, 0.62, 14, 1, false, -Math.PI / 2, Math.PI);
        g.rotateX(-Math.PI / 2);
        g.translate(x, 0.02, -0.5);
        k.add(g, '#7d8772').box(x, 0.03, -0.185, 0.4, 0.17, 0.012, '#3b423a');
      }
      k.box(0.68, 0.02, -0.5, 0.3, 0.6, 0.3, '#8c9270')
        .box(0.68, 0.62, -0.5, 0.36, 0.13, 0.36, '#6fa7bd', 0.8)
        .box(0.68, 0.75, -0.5, 0.4, 0.03, 0.4, '#5f6a4c')
        .cyl(0.68, 0.78, -0.5, 0.01, 0.004, 0.3, '#d7483c', 5, 1);
      break;
    case 'navy':
      base(k, 1.96, '#aeb0a2');
      k.box(-0.35, 0.02, -0.5, 1.1, 0.5, 0.6, '#7f8d97')
        .windows(-0.35, 0.05, -0.5, 1.1, 0.6, 2, 0.23, 8, 4)
        .box(-0.35, 0.52, -0.5, 1.16, 0.04, 0.66, '#56636d')
        .box(-0.5, 0.021, 0.5, 0.3, 0.05, 0.85, '#8c8f86')
        .box(0.2, 0.021, 0.5, 0.3, 0.05, 0.85, '#8c8f86')
        .cyl(0.7, 0.02, -0.6, 0.16, 0.12, 0.9, '#e3e6e6', 10)
        .cyl(0.7, 0.92, -0.6, 0.02, 0.02, 0.2, '#666', 6)
        .box(0.7, 1.08, -0.6, 0.36, 0.1, 0.04, '#cfd6da')
        .cyl(0.75, 0.02, 0.1, 0.2, 0.2, 0.2, '#d9dcd8', 14);
      break;
    case 'sam':
      base(k, 0.98, '#9ea68c');
      k.cyl(0, 0.02, 0, 0.34, 0.3, 0.07, '#7f8769', 12).cyl(-0.05, 0.09, 0.05, 0.13, 0.11, 0.12, '#5f6a4c', 10);
      for (const [x, y] of [
        [-0.09, 0],
        [0.09, 0],
        [-0.09, 0.11],
        [0.09, 0.11],
      ]) {
        const g = new T.BoxGeometry(0.09, 0.09, 0.46);
        g.rotateX(-0.75);
        g.translate(-0.05 + x, 0.33 + y, 0.02);
        k.add(g, '#e6e9e2');
      }
      {
        const g = new T.SphereGeometry(0.17, 10, 6, 0, 6.3, 0, 1.2);
        g.rotateX(1.0);
        g.translate(0.3, 0.42, -0.28);
        k.add(g, '#cfd6da').cyl(0.3, 0.02, -0.3, 0.025, 0.02, 0.36, '#777', 6);
      }
      break;
    case 'bunker':
      base(k, 0.98, '#96b872');
      k.cyl(0, 0, 0, 0.46, 0.2, 0.2, '#86a862', 12)
        .box(0, 0.02, 0.3, 0.34, 0.2, 0.28, '#b4b2a6')
        .box(0, 0.03, 0.445, 0.2, 0.14, 0.012, '#4d5a5f')
        .box(0, 0.2, 0.445, 0.26, 0.05, 0.012, '#f2b43c', 0.8)
        .cyl(-0.12, 0.18, -0.05, 0.03, 0.03, 0.1, '#8a8a80', 6)
        .cyl(0.14, 0.18, -0.1, 0.03, 0.03, 0.1, '#8a8a80', 6);
      break;
    case 'site':
      site(k, lv);
      break;
    default:
      // Unknown types show in pink: easier to notice than an empty plot.
      if (!place(k, type) && !network(k, type) && !wonder(k, type)) base(k, 0.9, '#ff00ff');
  }
  const g = k.build();
  // The great greenhouse grew with its plot.
  if (type === 'glasshouse' && n > 2) g.scale(n / 2, 1.3, n / 2);
  return g;
}
/** Different drawings of the same building. Only those in use are ever built. */
export const variants = (t: string) => (t === 'farm' ? 12 : hasPlan(t) ? 6 : t === 'park' ? 2 : 1);
export function blades() {
  const k = new Kit();
  for (let i = 0; i < 3; i++) {
    const g = new T.BoxGeometry(0.05, 0.85, 0.012);
    g.translate(0, 0.44, 0);
    g.rotateZ((i * Math.PI * 2) / 3);
    k.add(g, '#ffffff');
  }
  return k.build();
}
const wheels = (k: Kit, w: number, z: number[], r: number) => {
  for (const Z of z)
    for (const s of [-1, 1]) {
      const g = new T.CylinderGeometry(r, r, 0.022, 9);
      g.rotateZ(Math.PI / 2);
      g.translate(s * w, r, Z);
      k.add(g, '#1d2024');
    }
  return k;
};
export function car() {
  const k = wheels(new Kit(), 0.056, [-0.078, 0.082], 0.024);
  k.box(0, 0.02, 0, 0.128, 0.036, 0.27, '#ffffff').box(0, 0.018, 0, 0.132, 0.012, 0.276, '#2b2f35');
  const cab = new T.CylinderGeometry(0.62 * Math.SQRT1_2, Math.SQRT1_2, 0.045, 4, 1);
  cab.rotateY(Math.PI / 4);
  cab.scale(0.116, 1, 0.17);
  cab.translate(0, 0.078, -0.018);
  k.add(cab, '#26323d').box(0, 0.0995, -0.018, 0.074, 0.005, 0.108, '#ffffff');
  for (const s of [-1, 1])
    k.box(s * 0.045, 0.036, 0.135, 0.028, 0.012, 0.006, '#fff3c4', 1)
      .box(s * 0.045, 0.038, -0.135, 0.028, 0.012, 0.006, '#e0352b', 0.8)
      .box(s * 0.066, 0.062, 0.045, 0.012, 0.01, 0.012, '#ffffff');
  return k.build();
}
/** Two wheels in line, at a given distance. */
const pair = (k: Kit, z: number, r: number) => {
  for (const Z of [-z, z]) {
    const g = new T.CylinderGeometry(r, r, 0.012, 12);
    g.rotateZ(Math.PI / 2);
    g.translate(0, r, Z);
    k.add(g, '#1d2024');
  }
  return k;
};
/** Rider leaning towards the handlebar. The clothes take the colour of the instance. */
const rider = (k: Kit, y: number, helmet: string) => {
  const g = new T.CylinderGeometry(0.02, 0.017, 0.07, 7);
  g.rotateX(0.35);
  g.translate(0, y + 0.035, -0.005);
  k.add(g, '#ffffff');
  for (const s of [-1, 1]) {
    const leg = new T.BoxGeometry(0.011, 0.06, 0.013);
    leg.rotateX(-0.5);
    leg.translate(s * 0.02, y - 0.022, 0.01);
    k.add(leg, '#2f3a4a');
    const arm = new T.BoxGeometry(0.009, 0.05, 0.01);
    arm.rotateX(-1);
    arm.translate(s * 0.022, y + 0.045, 0.028);
    k.add(arm, '#ffffff');
  }
  const head = new T.SphereGeometry(0.018, 8, 6);
  head.translate(0, y + 0.088, 0.018);
  return k.add(head, helmet);
};
export function bike() {
  const k = pair(new Kit(), 0.045, 0.026);
  k.box(0, 0.05, 0.005, 0.007, 0.007, 0.07, '#c8543f')
    .box(0, 0.03, 0, 0.007, 0.03, 0.008, '#c8543f')
    .box(0, 0.066, 0.04, 0.05, 0.006, 0.006, '#2b2f35')
    .box(0, 0.066, -0.022, 0.014, 0.007, 0.025, '#2b2f35');
  return rider(k, 0.075, '#e9eef0').build();
}
export function moto() {
  const k = pair(new Kit(), 0.058, 0.03);
  k.box(0, 0.032, 0, 0.028, 0.035, 0.07, '#4a4f55')
    .box(0, 0.06, 0.015, 0.03, 0.022, 0.055, '#ffffff')
    .box(0, 0.062, -0.035, 0.026, 0.012, 0.055, '#1d2024')
    .box(0, 0.085, 0.05, 0.06, 0.007, 0.007, '#2b2f35')
    .box(0, 0.068, 0.066, 0.022, 0.02, 0.01, '#fff3c4', 1)
    .box(0, 0.062, -0.066, 0.016, 0.01, 0.006, '#e0352b', 0.8);
  return rider(k, 0.078, '#23252b').build();
}
export function bus() {
  const k = wheels(new Kit(), 0.066, [-0.15, 0.15], 0.028)
    .box(0, 0.022, 0, 0.15, 0.062, 0.48, '#2a9d8f')
    .box(0, 0.084, 0, 0.146, 0.056, 0.474, '#2c3b47')
    .box(0, 0.14, 0, 0.15, 0.022, 0.48, '#f3f4f2')
    .box(0, 0.162, -0.06, 0.09, 0.016, 0.2, '#c9d0d2')
    .box(0, 0.142, 0.241, 0.1, 0.015, 0.004, '#ffc861', 1);
  for (let i = -3; i <= 3; i++) k.box(0, 0.084, i * 0.068, 0.151, 0.056, 0.006, '#2a9d8f');
  for (const s of [-1, 1])
    k.box(s * 0.05, 0.035, 0.241, 0.028, 0.013, 0.004, '#fff3c4', 1).box(
      s * 0.05,
      0.035,
      -0.241,
      0.028,
      0.013,
      0.004,
      '#e0352b',
      0.8,
    );
  return k.build();
}
/** Passer-by: 1 skin, 2 hair, 3 trousers, 4 clothes, 5 dress, 6 backpack, 7 long hair. The shader picks each look and animates walking. */
export function walker(face = false) {
  const k = new Kit(),
    limb = (x: number, y: number, z: number, r0: number, r1: number, h: number, seg = 5) =>
      k.cyl(x, y, z, r0, r1, h, '#ffffff', seg),
    ball = (r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, half = Math.PI) => {
      const g = new T.SphereGeometry(r, 7, 5, 0, Math.PI * 2, 0, half);
      g.scale(sx, sy, sz);
      g.translate(x, y, z);
      const n = k.n.length;
      k.add(g, '#ffffff');
      for (let i = n; i < k.n.length; i += 3) {
        const X = k.p[i] - x,
          Y = k.p[i + 1] - y,
          Z = k.p[i + 2] - z,
          l = Math.hypot(X, Y, Z) || 1;
        k.n[i] = X / l;
        k.n[i + 1] = Y / l;
        k.n[i + 2] = Z / l;
      }
    };
  for (const s of [-1, 1]) {
    k.tag(3, s * 0.55, 0.082);
    limb(s * 0.0135, 0.008, 0, 0.0085, 0.0125, 0.078);
    k.tag(8, s * 0.55, 0.082).box(s * 0.0135, 0, 0.005, 0.016, 0.011, 0.031, '#2a2624');
    k.tag(4, s * -0.5, 0.135);
    limb(s * 0.0335, 0.092, 0, 0.0075, 0.0095, 0.044);
    k.tag(1, s * -0.5, 0.135);
    limb(s * 0.0335, 0.07, 0, 0.006, 0.0068, 0.023);
  }
  k.tag(4);
  const t = new T.CylinderGeometry(0.0285, 0.0215, 0.062, 8);
  t.scale(1, 1, 0.62);
  t.translate(0, 0.11, 0);
  k.add(t, '#ffffff');
  ball(0.0285, 0, 0.141, 0, 1, 0.3, 0.62, Math.PI / 2);
  k.tag(3);
  const p = new T.CylinderGeometry(0.0215, 0.0235, 0.016, 8);
  p.scale(1, 1, 0.68);
  p.translate(0, 0.078, 0);
  k.add(p, '#ffffff');
  k.tag(1);
  limb(0, 0.143, 0, 0.008, 0.0075, 0.014);
  ball(0.0185, 0, 0.17, 0.001, 0.92, 1.12, 1);
  k.tag(2);
  ball(0.0205, 0, 0.173, -0.0025, 0.95, 1.08, 1, Math.PI * 0.52);
  k.tag(7);
  ball(0.017, 0, 0.158, -0.012, 1.05, 1.5, 0.62);
  k.tag(5);
  const d = new T.CylinderGeometry(0.0215, 0.036, 0.055, 9);
  d.scale(1, 1, 0.8);
  d.translate(0, 0.066, 0);
  k.add(d, '#ffffff');
  k.tag(6).box(0, 0.095, -0.026, 0.034, 0.043, 0.02, '#a24b3a');
  if (face) {
    // Seen from close: eyes, brows, nose, mouth, ears, and for some a beard, glasses or a cap.
    const y = 0.172,
      z = 0.0175;
    for (const s of [-1, 1]) {
      k.tag(8).box(s * 0.0068, y - 0.0018, z - 0.0012, 0.0066, 0.004, 0.002, '#f6f2ea');
      k.tag(14).box(s * 0.0068, y - 0.0016, z - 0.0006, 0.0031, 0.0036, 0.0022, '#ffffff');
      k.tag(8).box(s * 0.0068, y - 0.0008, z + 0.0003, 0.0014, 0.0018, 0.0016, '#120d0b');
      k.tag(2).box(s * 0.0069, y + 0.0042, z - 0.0008, 0.0078, 0.0015, 0.0022, '#ffffff', 0, s * 0.18);
      k.tag(1).box(s * 0.0174, y - 0.0048, -0.001, 0.0036, 0.0082, 0.0062, '#ffffff');
      k.tag(11)
        .box(s * 0.0068, y + 0.0036, z + 0.0016, 0.0112, 0.0012, 0.0012, '#1d222c')
        .box(s * 0.0068, y - 0.0044, z + 0.0016, 0.0112, 0.0012, 0.0012, '#1d222c')
        .box(s * 0.0124, y - 0.0044, z + 0.0016, 0.0012, 0.009, 0.0012, '#1d222c')
        .box(s * 0.0012, y - 0.0044, z + 0.0016, 0.0012, 0.009, 0.0012, '#1d222c')
        .box(s * 0.0158, y + 0.0022, 0.009, 0.001, 0.0014, 0.019, '#1d222c');
    }
    k.tag(9).box(0, y - 0.0078, z + 0.0006, 0.0052, 0.0022, 0.0044, '#ffffff');
    k.tag(1).box(0, y - 0.0066, z + 0.0008, 0.0036, 0.0084, 0.0036, '#ffffff');
    k.tag(13).box(0, y - 0.0128, z - 0.0024, 0.0088, 0.0021, 0.0032, '#ffffff');
    k.tag(10);
    ball(0.0168, 0, 0.1625, 0.0036, 0.98, 0.74, 0.92, Math.PI);
    k.tag(12);
    ball(0.0222, 0, 0.1765, -0.001, 1, 0.92, 1.04, Math.PI / 2);
    k.box(0, 0.1762, 0.0215, 0.03, 0.0022, 0.02, '#ffffff');
    // Hands, and a belt.
    for (const s of [-1, 1]) k.tag(1, s * -0.5, 0.135).box(s * 0.0335, 0.062, 0.001, 0.009, 0.012, 0.011, '#ffffff');
    k.tag(15).box(0, 0.0785, 0, 0.0445, 0.0055, 0.0305, '#33261d');
  }
  return k.build();
}
/** Units, animals, boats and planes: the front faces +z. */
export function gear(k: string) {
  const q = new Kit();
  if (troop(q, k) || moving(q, k) || rolling(q, k) || motion(q, k)) return q.build();
  switch (k) {
    // Middle part of a tramway: low floor, wide windows, a bellows at each end and the pantograph.
    case 'tram':
      q.box(0, 0.02, 0, 0.17, 0.05, 0.36, '#e9edf0')
        .box(0, 0.07, 0, 0.172, 0.07, 0.35, '#26343f', 0.35)
        .box(0, 0.14, 0, 0.17, 0.03, 0.36, '#ffffff')
        .box(0, 0.045, 0, 0.176, 0.014, 0.36, '#ffc933')
        .box(0, 0.03, 0.2, 0.14, 0.12, 0.05, '#4b5157')
        .box(0, 0.03, -0.2, 0.14, 0.12, 0.05, '#4b5157')
        .box(0, 0.17, 0, 0.1, 0.014, 0.12, '#8b949b')
        .box(0, 0.184, 0, 0.012, 0.05, 0.012, '#5d6970')
        .box(0, 0.234, 0, 0.13, 0.008, 0.016, '#3f4a51');
      break;
    case 'tramEnd':
      q.box(0, 0.02, -0.01, 0.17, 0.05, 0.38, '#e9edf0')
        .box(0, 0.07, -0.02, 0.172, 0.07, 0.36, '#26343f', 0.35)
        .box(0, 0.14, -0.02, 0.17, 0.03, 0.37, '#ffffff')
        .box(0, 0.045, -0.01, 0.176, 0.014, 0.38, '#ffc933')
        // Rounded nose, windscreen and headlights.
        .box(0, 0.02, 0.2, 0.14, 0.055, 0.05, '#e9edf0')
        .box(0, 0.075, 0.185, 0.14, 0.06, 0.04, '#1d2a34')
        .box(-0.05, 0.045, 0.227, 0.03, 0.014, 0.006, '#fff3c4', 1)
        .box(0.05, 0.045, 0.227, 0.03, 0.014, 0.006, '#fff3c4', 1);
      break;
    // Bus shelter: glass back, roof, bench, and the sign on its pole.
    case 'stop':
      q.box(0, 0, 0, 0.36, 0.012, 0.12, '#cfd4d8')
        .box(0, 0.012, -0.045, 0.3, 0.15, 0.008, '#9fc3cf')
        .box(0, 0.165, -0.01, 0.34, 0.014, 0.12, '#33414c')
        .box(0, 0.05, -0.025, 0.2, 0.012, 0.03, '#8a6a48')
        .box(-0.15, 0.012, -0.04, 0.01, 0.155, 0.01, '#5d6970')
        .box(0.15, 0.012, -0.04, 0.01, 0.155, 0.01, '#5d6970')
        .box(0.2, 0.012, 0.03, 0.01, 0.24, 0.01, '#5d6970')
        .box(0.2, 0.2, 0.03, 0.012, 0.06, 0.06, '#ffc933', 0.3);
      break;
    case 'art':
      q.box(0, 0.05, -0.05, 0.16, 0.06, 0.26, '#6b7552')
        .cyl(-0.11, 0.0, 0, 0.06, 0.06, 0.02, '#33372f', 8)
        .cyl(0.11, 0.0, 0, 0.06, 0.06, 0.02, '#33372f', 8)
        .box(0, 0.11, -0.12, 0.13, 0.01, 0.1, '#ffffff');
      {
        const g = new T.BoxGeometry(0.04, 0.04, 0.46);
        g.rotateX(-0.6);
        g.translate(0, 0.24, 0.14);
        q.add(g, '#4c5540');
      }
      break;
    case 'air':
      q.box(0, 0, 0, 0.07, 0.06, 0.52, '#8f9aa2')
        .box(0, 0.01, -0.04, 0.5, 0.016, 0.15, '#7d8890')
        .box(0, 0.01, -0.22, 0.22, 0.014, 0.08, '#7d8890')
        .box(0, 0.05, -0.22, 0.014, 0.1, 0.09, '#ffffff')
        .box(0, 0.05, 0.12, 0.045, 0.03, 0.12, '#26445a')
        .box(0, 0.015, -0.27, 0.045, 0.035, 0.02, '#ffb14a', 1)
        .box(-0.17, 0.02, -0.04, 0.1, 0.008, 0.06, '#ffffff')
        .box(0.17, 0.02, -0.04, 0.1, 0.008, 0.06, '#ffffff');
      break;
    case 'ship':
      q.box(0, 0, -0.05, 0.24, 0.11, 0.8, '#75848f')
        .add(
          (() => {
            const g = new T.ConeGeometry(0.17, 0.26, 4);
            g.rotateY(Math.PI / 4);
            g.rotateX(Math.PI / 2);
            g.scale(1, 0.46, 1);
            g.translate(0, 0.055, 0.47);
            return g;
          })(),
          '#75848f',
        )
        .box(0, 0.11, -0.1, 0.16, 0.11, 0.3, '#a9b5bd')
        .box(0, 0.22, -0.06, 0.11, 0.08, 0.13, '#dbe2e6')
        .box(0, 0.3, -0.08, 0.02, 0.2, 0.02, '#5d6970')
        .box(0, 0.11, 0.22, 0.08, 0.05, 0.09, '#5d6970')
        .box(0, 0.135, 0.31, 0.018, 0.018, 0.13, '#3f4a51')
        .box(0, 0.11, -0.36, 0.14, 0.01, 0.12, '#ffffff');
      break;
    case 'sub':
      q.add(
        (() => {
          const g = new T.CapsuleGeometry(0.1, 0.56, 4, 10);
          g.rotateX(Math.PI / 2);
          return g;
        })(),
        '#2f3b45',
      )
        .box(0, 0.06, 0.04, 0.06, 0.13, 0.15, '#3b4854')
        .box(0, 0.19, 0.06, 0.01, 0.12, 0.01, '#8b979d')
        .box(0, 0.075, -0.2, 0.08, 0.03, 0.1, '#ffffff');
      break;
    case 'deer':
      q.box(0, 0.1, 0, 0.055, 0.06, 0.15, '#94704c')
        .box(0, 0.14, 0.09, 0.03, 0.08, 0.035, '#94704c')
        .box(0, 0.2, 0.115, 0.032, 0.035, 0.06, '#a5815c')
        .box(0, 0.12, -0.08, 0.025, 0.03, 0.012, '#f3e6d2');
      for (const [x, z] of [
        [-0.018, 0.055],
        [0.018, 0.055],
        [-0.018, -0.055],
        [0.018, -0.055],
      ])
        q.box(x, 0, z, 0.012, 0.105, 0.012, '#7d5230');
      q.box(-0.022, 0.235, 0.1, 0.008, 0.06, 0.008, '#6b4a2e').box(0.022, 0.235, 0.1, 0.008, 0.06, 0.008, '#6b4a2e');
      break;
    case 'goose':
    case 'gooseUp':
    case 'stork':
    case 'storkUp': {
      const tall = k.startsWith('stork'),
        up = k.endsWith('Up'),
        body = tall ? '#f7f5ef' : '#8d8376',
        neck = tall ? '#f7f5ef' : '#5f564c',
        tip = tall ? '#23262b' : '#4d463e',
        bill = tall ? '#d5462f' : '#e08a35',
        L = up ? 0 : tall ? 0.1 : 0.03;
      q.box(0, L, 0, 0.04, 0.036, 0.1, body).box(0, L + 0.012, -0.06, 0.03, 0.014, 0.03, tip);
      if (up) {
        // Neck stretched forward, wings wide open.
        q.box(0, 0.016, 0.085, 0.014, 0.014, 0.08, neck).box(0, 0.014, 0.142, 0.009, 0.008, tall ? 0.05 : 0.024, bill);
        for (const s of [-1, 1])
          q.box(s * 0.075, 0.03, 0.005, 0.12, 0.008, 0.06, body).box(s * 0.16, 0.034, -0.008, 0.06, 0.006, 0.042, tip);
        if (tall) q.box(0, 0.008, -0.11, 0.012, 0.006, 0.09, bill);
      } else {
        q.box(0, L + 0.03, 0.05, 0.014, tall ? 0.075 : 0.06, 0.014, neck)
          .box(0, L + (tall ? 0.1 : 0.085), 0.058, 0.02, 0.018, 0.028, neck)
          .box(0, L + (tall ? 0.102 : 0.087), 0.086, 0.008, 0.008, tall ? 0.05 : 0.02, bill)
          .box(0, L + 0.026, -0.024, 0.044, 0.014, 0.06, tip);
        for (const s of [-1, 1]) q.box(s * 0.01, 0, 0, 0.005, L, 0.005, bill);
      }
      break;
    }
    case 'salmon':
      q.box(0, 0, 0, 0.03, 0.045, 0.13, '#c9786a')
        .box(0, 0.03, 0, 0.026, 0.018, 0.12, '#6d7a78')
        .box(0, 0.006, 0.075, 0.022, 0.032, 0.03, '#8a9390')
        .box(0, 0.002, -0.08, 0.006, 0.044, 0.036, '#6d7a78');
      break;
    case 'dog':
      q.box(0, 0.035, 0, 0.026, 0.028, 0.07, '#ffffff')
        .box(0, 0.055, 0.042, 0.024, 0.026, 0.034, '#ffffff')
        .box(0, 0.06, -0.042, 0.007, 0.03, 0.007, '#ffffff');
      for (const [x, z] of [
        [-0.008, 0.026],
        [0.008, 0.026],
        [-0.008, -0.026],
        [0.008, -0.026],
      ])
        q.box(x, 0, z, 0.007, 0.036, 0.007, '#f2f2f2');
      break;
    case 'bird': {
      const b = new T.SphereGeometry(0.02, 7, 5);
      b.scale(0.8, 0.75, 2.1);
      q.add(b, '#ffffff').cyl(0, -0.004, 0.044, 0.005, 0.001, 0.012, '#e0a93a', 4);
      for (const s of [-1, 1])
        for (const up of [0, 1]) {
          const v = [
              [0, 0.006, 0.022],
              [s * 0.062, 0.03, 0.014],
              [s * 0.062, 0.03, -0.012],
              [0, 0.006, -0.02],
              [s * 0.062, 0.03, 0.014],
              [s * 0.125, 0.016, -0.02],
              [s * 0.062, 0.03, -0.012],
            ],
            t = [
              [0, 1, 2],
              [0, 2, 3],
              [4, 5, 6],
            ],
            P: number[] = [];
          for (const f of t) for (const k of s > 0 === up > 0 ? f : [f[0], f[2], f[1]]) P.push(...v[k]);
          const g = new T.BufferGeometry();
          g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
          q.add(g, '#ffffff');
        }
      const t = new T.ConeGeometry(0.014, 0.03, 4);
      t.rotateX(Math.PI / 2);
      t.scale(1, 0.25, 1);
      t.translate(0, 0, -0.046);
      q.add(t, '#ffffff');
      break;
    }
    case 'sail':
      q.box(0, 0, 0, 0.09, 0.045, 0.26, '#ffffff')
        .cyl(0, 0.04, 0.01, 0.006, 0.004, 0.36, '#c9b28a', 4)
        .add(
          (() => {
            const g = new T.BufferGeometry();
            g.setAttribute(
              'position',
              new T.Float32BufferAttribute(
                [
                  0, 0.08, 0, 0, 0.38, 0.005, 0, 0.08, -0.13, 0, 0.08, 0, 0, 0.08, -0.13, 0, 0.38, 0.005, 0, 0.08, 0.02,
                  0, 0.34, 0.01, 0, 0.08, 0.12, 0, 0.08, 0.02, 0, 0.08, 0.12, 0, 0.34, 0.01,
                ],
                3,
              ),
            );
            return g;
          })(),
          '#fdfbf2',
        );
      break;
    case 'cargo':
      q.box(0, 0, 0, 0.26, 0.12, 0.95, '#b5432f')
        .box(0, 0.12, -0.38, 0.2, 0.2, 0.13, '#f4f4f0')
        .box(0, 0.25, -0.31, 0.18, 0.04, 0.012, '#26445a', 0.8);
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 2; j++)
          q.box(
            -0.06 + j * 0.12,
            0.12,
            -0.2 + i * 0.13,
            0.11,
            0.07 + ((i + j) % 3) * 0.05,
            0.12,
            ['#3b7a9e', '#d9a53a', '#5d8a56', '#c8543f', '#7a4a9c'][(i * 2 + j) % 5],
          );
      break;
    case 'liner':
      q.box(0, 0, 0, 0.12, 0.12, 0.95, '#ffffff')
        .box(0, 0.05, 0.02, 0.124, 0.02, 0.8, '#26445a', 0.6)
        .box(0, 0.02, 0.02, 1.0, 0.018, 0.17, '#e3e7ea')
        .box(0, 0.05, -0.42, 0.34, 0.014, 0.1, '#e3e7ea')
        .box(0, 0.1, -0.42, 0.018, 0.2, 0.13, '#d8433b')
        .cyl(-0.24, -0.03, 0.06, 0.035, 0.035, 0.05, '#8b979d', 8)
        .cyl(0.24, -0.03, 0.06, 0.035, 0.035, 0.05, '#8b979d', 8);
      break;
    case 'sign':
      q.box(0, 0.1, 0, 0.008, 0.16, 0.008, '#a87f52').box(0, 0.22, 0.004, 0.12, 0.07, 0.008, '#ffffff');
      break;
    case 'crane':
      q.box(0, 0, 0, 0.05, 1.5, 0.05, '#f2b43c')
        .box(0.28, 1.45, 0, 0.95, 0.045, 0.045, '#f2b43c')
        .box(-0.16, 1.36, 0, 0.12, 0.1, 0.08, '#8b979d')
        .box(0.6, 0.9, 0, 0.006, 0.55, 0.006, '#333333')
        .box(0.6, 0.84, 0, 0.1, 0.06, 0.06, '#c98a62')
        .box(0, 1.5, 0, 0.03, 0.16, 0.03, '#d6433a');
      break;
  }
  return q.build();
}
