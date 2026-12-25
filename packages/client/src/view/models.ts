/** Building library: procedural geometries, one per type, level and variant. */

import { type BType, BUILDINGS, CAR_PARKS, isFleetBase, isMarvel } from '@mandat/shared';
import * as T from 'three';
import { aircraft } from './aircraft.ts';
import { beast } from './beasts.ts';
import { boat } from './boats.ts';
import { civic, faces } from './civic.ts';
import { estate, hasPlan } from './estates.ts';
import { coach, utility } from './fleet.ts';
import { garden, SMALL } from './foliage.ts';
import { hall } from './halls.ts';
import { hauling } from './hauling.ts';
import { ride } from './leisure.ts';
import { marvel } from './marvels.ts';
import { parcel } from './parcels.ts';
import { moving, place, site } from './places.ts';
import { troop } from './troops.ts';
import { annex, pod, reskin } from './upgrades.ts';
import { motion, wonder } from './wonders.ts';
import { network, rolling } from './works.ts';

type C = string | number;
const col = new T.Color();
/** Materials drawn by the shader: 1 tiles, 2 zinc or slate, 3 bricks, 4 cladding, 5 ashlar, 6 paving, 7 planted roof, 8 render,
 *  9 lawn (drawn like the ground of the map), 10 foliage, 11 pool, 12 polished marble or steel, 13 bare rock. */
export const MATS: Record<C, number> = {
  '#c25b40': 1,
  '#c06a3f': 1,
  '#5d7180': 2,
  '#4a7f9c': 2,
  '#56636d': 2,
  '#5f6a4c': 2,
  '#3f7fa8': 2,
  '#a84c3c': 3,
  '#9c4534': 3,
  '#a5573f': 3,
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
  '#8dbb62': 9,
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
  // Marble, tiles and steel of the marvels, then the rocks they are cut from.
  '#93cbb6': 12,
  '#7ab29d': 12,
  '#eeece4': 12,
  '#d8d5ca': 12,
  '#f8f6ef': 12,
  '#ece7da': 12,
  '#dfe6eb': 12,
  '#ccd5da': 12,
  '#b4bfc6': 12,
  '#9eaab2': 12,
  '#f2efe7': 12,
  '#9a9a90': 13,
  '#a8a79b': 13,
  '#8d8e86': 13,
  '#b0aea0': 13,
  '#9b978b': 13,
  '#8f8b80': 13,
  '#a5a092': 13,
  '#969180': 13,
};
/** Drawn by revolution, with enough sides for a circle rather than a hexagon. */
function round(g: T.BufferGeometry) {
  const { widthSegments: a = 0, radialSegments: b = 0 } =
    (g as { parameters?: { widthSegments?: number; radialSegments?: number } }).parameters ?? {};
  return g.userData.round || (/Sphere/.test(g.type) && a >= 7) || (/Cylinder|Cone|Torus/.test(g.type) && b >= 12);
}
/** Ground of a building open to vehicles: `mouth` is the lane from the street (x, width, how far in), bays are x, z, heading. */
export interface Yard {
  mouth: [number, number, number] | null;
  bays: [number, number, number][];
}
/** Any green ground is the grass of the map: it grows, yellows and whitens with it. */
const grassy = (c: C) => {
  const { r, g, b } = col.set(c);
  return g > r * 1.05 && g > b * 1.4;
};
/**
 * What a building stands on. A garden slopes down into the land around it; a paved yard is held by a low stone wall with
 * a coping. Neither is a block laid on the grass.
 */
export function plot(k: Kit, w: number, c: C) {
  if (MATS[c] === 9 || grassy(c)) {
    const from = k.n.length;
    k.hip(0, -1.2, 0, w + BANK, 1.22, w + BANK, LAWN, w / (w + BANK));
    // Lit like the ground around it.
    for (let i = from; i < k.n.length; i += 3) [k.n[i], k.n[i + 1], k.n[i + 2]] = [0, 1, 0];
    return k;
  }
  return k.box(0, -1.2, 0, w - 0.03, 1.2, w - 0.03, '#b0a999').box(0, -0.012, 0, w, 0.032, w, c);
}
/** How far a bank spreads at its foot, 1.2 under the lawn. */
export const BANK = 1.7;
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
  /** Tag given to whatever is added now. */
  get held() {
    return this.cur;
  }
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
    // Tanks, domes and drums are round; everything else has edges.
    if (!round(geo)) q.computeVertexNormals();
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
  /** An aerial dish leaning by `lean`, with its hollow side too: seen from the front, a bare bowl would vanish. */
  dish(x: number, y: number, z: number, r: number, open: number, lean: number, c: C) {
    for (const s of [1, -1]) {
      const g = new T.SphereGeometry(r * (s > 0 ? 1 : 0.985), 18, 6, 0, Math.PI * 2, 0, open),
        l = g.index!;
      if (s < 0) for (let i = 0; i < l.count; i += 3) l.setXYZ(i, l.getX(i), l.getX(i + 2), l.getX(i + 1));
      // Its own normals follow the outside: the hollow needs them turned.
      if (s < 0)
        for (let i = 0, n = g.attributes.normal; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
      this.add(g.rotateX(lean).translate(x, y, z), c);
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
  /** A round plate facing the street: clock, seal, top of an arch. */
  disc(x: number, y: number, z: number, r: number, c: C, glow = 0) {
    const g = new T.CylinderGeometry(r, r, 0.01, 18);
    g.rotateX(Math.PI / 2);
    g.translate(x, y, z);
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
  /** Ornamental tree: balls with radiating normals, hence soft foliage. See `garden` for its form. */
  tree(x: number, z: number, s = 1, c: C = '#5b9a4a', y = 0) {
    const from = this.w.length;
    this.cyl(x, y, z, 0.015 * s, 0.01 * s, 0.13 * s, '#5f4934', 5);
    const H = y + 0.19 * s;
    col.set(c);
    for (const [a, up, d, R, tall, fine] of garden(x, z, s)) {
      const b = up - 0.17,
        { p: P, light } = SMALL[Math.floor(R * 997) % 3],
        r = R * s * (fine ? 1.05 : 1.12);
      for (let i = 0; i < light.length; i++) {
        const X = P[i * 3] * r,
          Y = P[i * 3 + 1] * tall * r,
          Z = P[i * 3 + 2] * r,
          nx = X + a * s,
          ny = Y + b * s,
          nz = Z + d * s,
          l = Math.hypot(nx, ny, nz) || 1,
          q = (0.72 + Math.max(-0.25, Math.min(0.3, (ny / (0.1 * s)) * 0.3))) * light[i];
        this.p.push(x + nx, H + ny, z + nz);
        this.n.push(nx / l, ny / l, nz / l);
        this.c.push(col.r * q, col.g * q, col.b * q);
        this.g.push(-10);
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
    // On two rails, with louvres on its long sides and a fan under its guard.
    for (const s of [-1, 1]) {
      this.box(x + s * 0.034, y, z, 0.008, 0.007, 0.084, '#6b757c');
      for (let i = 0; i < 4; i++) this.box(x, y + 0.015 + i * 0.009, z + s * 0.0372, 0.082, 0.0035, 0.002, '#8d979d');
    }
    return this.box(x, y + 0.007, z, 0.1, 0.043, 0.073, '#c3cace')
      .cyl(x, y + 0.05, z, 0.031, 0.029, 0.005, '#aab2b6', 14)
      .cyl(x, y + 0.055, z, 0.025, 0.025, 0.0012, '#3a4147', 14)
      .box(x, y + 0.0562, z, 0.05, 0.0012, 0.005, '#8d979d')
      .box(x, y + 0.0562, z, 0.005, 0.0012, 0.05, '#8d979d');
  }
  /** Lamp of a square or a porch: a post on its foot, a glass globe on its collar, a small cap. `h`: where the globe starts. */
  lantern(x: number, z: number, h: number, r = 0.024, y = 0.02, post: C = '#39424a', glow = 1) {
    const ball = new T.SphereGeometry(r, 14, 10);
    return this.cyl(x, y, z, r * 0.62, r * 0.42, h * 0.12, post, 10)
      .cyl(x, y + h * 0.12, z, r * 0.3, r * 0.22, h * 0.84, post, 8)
      .cyl(x, y + h * 0.95, z, r * 0.34, r * 0.6, h * 0.05, post, 12)
      .add(ball.translate(x, y + h + r * 0.86, z), '#fff1c4', glow)
      .cyl(x, y + h + r * 1.68, z, r * 0.5, r * 0.12, r * 0.3, post, 12);
  }
  bench(x: number, z: number, ry = 0) {
    // Three slats to sit on, two for the back, two feet of cast iron.
    const [c, s] = [Math.cos(ry), Math.sin(ry)],
      part = (u: number, y: number, w: number, a: number, h: number, d: number, col: C) =>
        this.box(x + u * c + w * s, y, z - u * s + w * c, a, h, d, col, 0, ry);
    for (let i = 0; i < 3; i++) part(0, 0.05, (i - 0.6) * 0.0125, 0.128, 0.004, 0.0105, '#9b6b42');
    for (let i = 0; i < 2; i++) part(0, 0.062 + i * 0.0135, -0.0215 - i * 0.002, 0.128, 0.0105, 0.004, '#a5744a');
    for (const u of [-0.046, 0.046]) {
      part(u, 0.02, 0.014, 0.005, 0.03, 0.005, '#3a4147');
      part(u, 0.02, -0.018, 0.005, 0.066, 0.005, '#3a4147');
      part(u, 0.046, -0.002, 0.005, 0.004, 0.034, '#3a4147');
    }
    return this;
  }
  /** Parked vehicle, at street scale. */
  van(x: number, z: number, c: string, band: string, long = 0.24, ry = 0) {
    // Those who may be called at any time keep their light on the roof.
    utility(this, x, z, ry + Math.PI / 2, long, c, band, c === '#ffffff' || c === '#d63427');
    return this;
  }
  /** Where vehicles come in from the street, along the front, and the bays marked on the ground: see `Yard`. */
  yard: Yard = { mouth: null, bays: [] };
  build() {
    const g = new T.BufferGeometry();
    g.userData.yard = this.yard;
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
const base = plot;

/** What a building lays on the pavement of a street, in front of its plot, is shortened by this on that of an avenue. */
const NARROW = 0.66;
/** Tarmac from the street into a plot of half side `L`: see `Plot.mouth`. */
export function driveway(k: Kit, L: number, x: number, w: number, to: number) {
  const out = L + 0.24;
  k.yard.mouth = [x, w, to];
  k.box(x, 0.0215, (to + out) / 2, w, 0.0095, out - to, '#5c6268');
  // Sloping kerb stones on both sides, and a bollard that keeps the wheels off the pavement.
  for (const s of [-1, 1])
    k.box(x + s * (w / 2 + 0.012), 0.02, L + 0.11, 0.024, 0.012, 0.26, '#d9d4c6').cyl(
      x + s * (w / 2 + 0.03),
      0.02,
      L + 0.02,
      0.009,
      0.009,
      0.07,
      '#59636a',
      12,
    );
  for (let i = 0; i < 4; i++) k.box(x + w * (0.08 + i * 0.12), 0.0312, L + 0.21, w * 0.075, 0.001, 0.014, '#f3f4f2');
}
/** Services with vehicles of their own whose ground is open to the street: where these come out, how wide, how deep. */
const DRIVES: Partial<Record<BType, [number, number, number]>> = {
  fire: [-0.1, 0.7, 0.22],
  police: [0.3, 0.24, 0.2],
  clinic: [0.27, 0.24, 0.3],
  prison: [0.9, 0.36, 0.9],
  hall: [0.7, 0.26, 0.6],
  bus: [-0.55, 0.7, 0.68],
  depot: [0, 1.5, 0.8],
  market: [-0.75, 0.3, 0.6],
  lumber: [0.5, 0.5, 1.1],
  quarry: [0.6, 0.5, 1.9],
  farm: [0.8, 0.4, 2.2],
  reserve: [0.6, 0.3, 0.6],
  biogas: [0.6, 0.34, 0.6],
  hydro: [0.9, 0.34, 1],
  port: [-1, 0.6, 1.4],
};

/** A building, with the wings and the generation of equipment it was given. */
export function model(
  type: string,
  lv: number,
  v: number,
  n = BUILDINGS[type as BType]?.size ?? 1,
  ext = 0,
  gen = 0,
  avenue = false,
): T.BufferGeometry {
  const k = shape(type, lv, v, n),
    d = DRIVES[type as BType];
  if (d && !k.yard.mouth && n >= (BUILDINGS[type as BType]?.size ?? 1)) driveway(k, n / 2, ...d);
  // A marvel stays as it was drawn, whatever the century.
  if (type !== 'site' && !isMarvel(type)) {
    reskin(k, 0, 0, gen, type.length);
    annex(k, CAR_PARKS[type as BType] ? 0 : ext, gen, n);
  }
  // The carriageway of an avenue is wider: the way in stops at its kerb, not on the tarmac.
  if (avenue && k.yard.mouth)
    for (let i = 2; i < k.p.length; i += 3)
      if (k.p[i] > n / 2 && k.p[i - 1] > 0) k.p[i] = n / 2 + (k.p[i] - n / 2) * NARROW;
  return k.build();
}
function shape(type: string, lv: number, v: number, n: number): Kit {
  const k = new Kit((type === 'hall' ? 0 : v) + lv * 11 + type.length * 3);
  // Plots drawn at full scale since 0.8. Older, smaller ones keep the building they were given.
  // Airfields of older games are smaller, and have a plan of their own.
  if (n >= (isFleetBase(type as BType) ? 5 : (BUILDINGS[type as BType]?.size ?? 1)) && estate(k, type, n, v)) return k;
  if (n > 1 && parcel(k, type, lv, n, v)) return k;
  if (type !== 'hall' && civic(k, type, v)) return k;
  switch (type) {
    case 'hall':
      // Low bits: what the mayor chose. High bits: the regime (see halls.ts).
      hall(k, v & 4095, v >> 12);
      break;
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
    case 'wind': {
      base(k, 0.96, LAWN);
      k.cyl(0, 0.02, 0, 0.046, 0.024, 1.95, '#f1f3f4', 24).cyl(0, 0, 0, 0.15, 0.14, 0.04, '#b9b8b2', 28);
      // Joints of the three lengths of the mast, the door and its two steps.
      for (const y of [0.62, 1.3]) k.cyl(0, y, 0, 0.0475 - y * 0.0113, 0.0475 - y * 0.0113, 0.008, '#d5dadd', 24);
      k.box(0, 0.05, 0.046, 0.034, 0.09, 0.006, '#7d878d').box(0, 0.02, 0.07, 0.05, 0.02, 0.05, '#8d979d');
      // Nacelle: a long rounded hood, its vane, its red lamp.
      const hood = new T.CapsuleGeometry(0.036, 0.13, 8, 22).rotateX(Math.PI / 2).translate(0, 1.99, 0.015);
      hood.userData.round = true;
      k.add(hood, '#eef1f3');
      k.cyl(0, 2.02, -0.05, 0.002, 0.002, 0.05, '#6b747a', 8).box(0, 2.06, -0.06, 0.002, 0.012, 0.03, '#6b747a');
      k.add(new T.SphereGeometry(0.006, 10, 8).translate(0, 2.035, -0.015), '#d8433b', 1);
      // Transformer behind its fence.
      k.box(0.3, 0.02, 0.3, 0.14, 0.1, 0.12, '#dfe3e2').box(0.3, 0.12, 0.3, 0.155, 0.01, 0.135, '#8d979d');
      for (let i = 0; i < 4; i++) k.box(0.3, 0.045 + i * 0.016, 0.361, 0.08, 0.006, 0.003, '#8d979d');
      break;
    }
    case 'solar':
      base(k, 1.96, '#8dbb62');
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
      k.box(-0.1, 0.02, -0.12, 0.74, 0.4, 0.6, '#a84c3c')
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
      k.box(0.37, 0.02, -0.26, 0.17, 0.95, 0.2, '#9c4534')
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
      base(k, 0.99, '#8dbb62');
      if (v % 2) {
        // A pond behind its rim of stones, reeds on the far side.
        k.cyl(0.12, 0.012, 0.1, 0.235, 0.235, 0.012, '#61b9d8', 40);
        for (let i = 0; i < 34; i++) {
          const a = (i / 34) * Math.PI * 2;
          k.box(
            0.12 + Math.sin(a) * 0.245,
            0.012,
            0.1 + Math.cos(a) * 0.245,
            0.041,
            0.018 + k.rnd() * 0.005,
            0.03,
            ['#cfc6ae', '#d9d1bb', '#c2b99f'][i % 3],
            0,
            a,
          );
        }
        for (let i = 0; i < 26; i++) {
          const a = Math.PI * (0.78 + k.rnd() * 0.5),
            r = 0.17 + k.rnd() * 0.05,
            h = 0.05 + k.rnd() * 0.05;
          k.cyl(
            0.12 + Math.sin(a) * r,
            0.02,
            0.1 + Math.cos(a) * r,
            0.0028,
            0.0008,
            h,
            i % 3 ? '#6f9a4a' : '#8aa85a',
            5,
          );
          if (i % 5 === 0)
            k.cyl(0.12 + Math.sin(a) * r, 0.02 + h * 0.8, 0.1 + Math.cos(a) * r, 0.004, 0.004, 0.017, '#6b4630', 8);
        }
      } else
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
      // A bench that looks at the middle, and a bed of flowers in its frame of boards.
      k.bench(-0.2, 0.12, Math.PI / 2);
      k.box(0.3, 0.02, -0.2, 0.2, 0.016, 0.09, '#8f6a43').box(0.3, 0.03, -0.2, 0.188, 0.009, 0.078, '#5b4632');
      for (let i = 0; i < 36; i++) {
        const X = 0.3 + ((i % 9) - 4) * 0.021 + (k.rnd() - 0.5) * 0.008,
          Z = -0.2 + ((i / 9) | 0) * 0.019 - 0.029 + (k.rnd() - 0.5) * 0.006,
          h = 0.012 + k.rnd() * 0.008;
        k.cyl(X, 0.036, Z, 0.0045, 0.001, h, '#5f8f4d', 6).add(
          new T.SphereGeometry(0.0062, 7, 5).translate(X, 0.04 + h, Z),
          ['#e36a86', '#f2c84b', '#f7f1ea', '#b06fc4'][(i + ((i / 9) | 0)) % 4],
        );
      }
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
    case 'culture': {
      // A theatre: curved glass foyer, fly tower, marquee and posters.
      base(k, 0.96, '#d6cfc0');
      const foyer = new T.CylinderGeometry(0.4, 0.4, 0.3, 20, 1, false, -Math.PI / 2, Math.PI);
      foyer.scale(1, 1, 0.72);
      foyer.translate(0, 0.17, 0.02);
      k.add(foyer, '#8fb9cc');
      for (let i = 0; i <= 8; i++) {
        const a = -Math.PI / 2 + (i / 8) * Math.PI;
        k.cyl(Math.sin(a) * 0.4, 0.02, 0.02 + Math.cos(a) * 0.288, 0.011, 0.011, 0.3, '#fbf5e6', 6);
      }
      const eave = new T.CylinderGeometry(0.44, 0.44, 0.035, 20, 1, false, -Math.PI / 2, Math.PI);
      eave.scale(1, 1, 0.74);
      eave.translate(0, 0.335, 0.02);
      k.add(eave, '#b5402f');
      k.box(0, 0.02, -0.2, 0.84, 0.4, 0.42, '#e8dcc4').box(0, 0.42, -0.2, 0.87, 0.025, 0.45, '#8a765c');
      k.box(0, 0.44, -0.26, 0.42, 0.24, 0.28, '#dccdb0').hip(0, 0.68, -0.26, 0.46, 0.08, 0.32, '#8a765c', 0.6);
      for (const s of [-1, 1]) k.box(s * 0.425, 0.12, -0.2, 0.012, 0.22, 0.16, ['#c96f8c', '#d9a53a'][s > 0 ? 1 : 0]);
      k.box(0, 0.355, 0.3, 0.36, 0.06, 0.02, '#fff1c4', 0.9).box(0, 0.02, 0.33, 0.14, 0.17, 0.02, '#5a3d28');
      k.tree(-0.4, 0.4, 0.9, '#5f9f4f').tree(0.4, 0.4, 0.9, '#5f9f4f');
      break;
    }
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
        .add(new T.SphereGeometry(0.05, 14, 10).translate(0.7, 0.81, 0.7), '#fff0b0', 1);
      break;
    case 'airport':
      base(k, 1.96, '#8dbb62');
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
        k.dish(0.3, 0.42, -0.15, 0.17, 1.2, -2.1, '#cfd6da').cyl(0.3, 0.02, -0.3, 0.025, 0.02, 0.32, '#777', 6);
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
      if (!place(k, type) && !network(k, type) && !wonder(k, type) && !marvel(k, type)) base(k, 0.9, '#ff00ff');
  }
  // The great greenhouse grew with its plot.
  if (type === 'glasshouse' && n > 2) for (let i = 0; i < k.p.length; i++) k.p[i] *= i % 3 === 1 ? 1.3 : n / 2;
  return k;
}
/** Different drawings of the same building. Only those in use are ever built. */
export const variants = (t: string) =>
  t === 'farm' ? 12 : hasPlan(t) ? 6 : t === 'park' ? 2 : LARGE.has(t) ? 6 : faces(t);
/** Zoned kinds: on more than one cell they have a plan each, see parcels.ts. */
const LARGE = new Set(['res', 'com', 'ind']);
/** One blade of a wind turbine: round at the hub, widest at a fifth of its length, thin and twisted at the tip. */
function blade(): T.BufferGeometry {
  const RINGS = 14,
    AROUND = 10,
    p: number[] = [],
    id: number[] = [];
  for (let i = 0; i <= RINGS; i++) {
    const u = i / RINGS,
      // Chord, thickness, twist, and how round the section still is.
      swell = Math.min(1, u / 0.2),
      root = 1 - swell,
      chord = 0.018 * root + swell * (0.052 * (1 - u) ** 0.8 + 0.006),
      thick = 0.018 * root + swell * (0.011 * (1 - u) + 0.0022),
      twist = 0.32 * (1 - u) ** 2 - 0.05;
    for (let j = 0; j < AROUND; j++) {
      const a = (j / AROUND) * Math.PI * 2,
        // The leading edge is blunt, the trailing one sharp.
        x = Math.cos(a) * chord * 0.5 + chord * 0.22 * swell,
        z = Math.sin(a) * thick * 0.5 * (1 - 0.55 * swell * Math.max(0, Math.cos(a)));
      p.push(x * Math.cos(twist) - z * Math.sin(twist), 0.03 + u * 0.85, x * Math.sin(twist) + z * Math.cos(twist));
      if (!i) continue;
      const [q, r] = [i * AROUND + j, i * AROUND + ((j + 1) % AROUND)];
      id.push(q, q - AROUND, r, r, q - AROUND, r - AROUND);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setIndex(id);
  g.computeVertexNormals();
  g.userData.round = true;
  return g;
}
export function blades() {
  const k = new Kit();
  // The nose they are bolted to.
  k.add(new T.SphereGeometry(0.036, 18, 12).scale(1, 1, 1.25), '#eef1f3');
  for (let i = 0; i < 3; i++) {
    const g = blade();
    g.rotateZ((i * Math.PI * 2) / 3);
    k.add(g, '#f4f6f7');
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
export const capsule = () => pod(wheels(new Kit(), 0.052, [-0.08, 0.08], 0.02)).build();
export function bus() {
  const k = new Kit();
  coach(k);
  return k.build();
}
/** Passer-by, in parts: see COLOURS in figures.ts, whose shader dresses each of them and makes them walk. */
export function walker(face = false) {
  const k = new Kit(),
    // Lit as something round: a thigh with five flat sides would look like a crate.
    round = (from: number, x: number, z: number, flat = 1) => {
      for (let i = from; i < k.n.length; i += 3) {
        const X = k.p[i] - x,
          Z = (k.p[i + 2] - z) / flat,
          l = Math.hypot(X, Z);
        if (Math.abs(k.n[i + 1]) > 0.8 || l < 1e-4) continue;
        k.n[i] = X / l;
        k.n[i + 2] = Z / l;
      }
    },
    limb = (x: number, y: number, z: number, r0: number, r1: number, h: number, seg = face ? 9 : 5) => {
      const n = k.n.length;
      k.cyl(x, y, z, r0, r1, h, '#ffffff', seg);
      round(n, x, z);
    },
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
    limb(s * 0.0135, 0.045, 0, 0.0104, 0.0125, 0.041);
    k.tag(16, s * 0.55, 0.082);
    limb(s * 0.0135, 0.008, 0, 0.0085, 0.0104, 0.037);
    k.tag(17, s * 0.55, 0.082).box(s * 0.0135, 0, 0.005, 0.016, 0.011, 0.031, '#2a2624');
    k.tag(18, s * -0.5, 0.135);
    limb(s * 0.0325, 0.092, 0, 0.0075, 0.0095, 0.042);
    // The round of the shoulder, joined to the body whatever the swing of the arm.
    ball(0.0112, s * 0.0305, 0.134, 0, 1, 0.92, 1);
    k.tag(19, s * -0.5, 0.135);
    limb(s * 0.0325, 0.0765, 0, 0.0061, 0.0068, 0.0165);
    k.tag(1, s * -0.5, 0.135);
    limb(s * 0.0325, 0.066, 0, 0.0048, 0.0061, 0.011);
  }
  k.tag(4);
  const t = new T.CylinderGeometry(0.0285, 0.0215, 0.062, face ? 14 : 8);
  t.scale(1, 1, 0.62);
  t.translate(0, 0.11, 0);
  let from = k.n.length;
  k.add(t, '#ffffff');
  round(from, 0, 0, 0.62);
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
  const d = new T.CylinderGeometry(0.0215, 0.036, 0.055, face ? 16 : 9);
  d.scale(1, 1, 0.8);
  d.translate(0, 0.066, 0);
  from = k.n.length;
  k.add(d, '#ffffff');
  round(from, 0, 0, 0.8);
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
    // A belt.
    k.tag(15).box(0, 0.0785, 0, 0.0445, 0.0055, 0.0305, '#33261d');
  }
  return k.build();
}
/** Height of one length of a crane's mast. */
export const MAST = 0.29;
const CRANE = '#f2b43c';
/** One length of lattice mast, from `y` up: four legs, rungs on every side. */
function mastPiece(q: Kit, y: number, tone: string) {
  for (const x of [-0.024, 0.024]) for (const z of [-0.024, 0.024]) q.box(x, y, z, 0.01, MAST, 0.01, tone);
  for (let i = 0; i < 4; i++)
    for (const s of [-0.024, 0.024])
      if (i % 2) q.box(s, y + i * (MAST / 4), 0, 0.007, 0.007, 0.048, tone);
      else q.box(0, y + i * (MAST / 4), s, 0.048, 0.007, 0.007, tone);
}
/** Units, animals, boats and planes: the front faces +z. */
export function gear(k: string) {
  const q = new Kit();
  if (
    beast(q, k) ||
    boat(q, k) ||
    aircraft(q, k) ||
    troop(q, k) ||
    moving(q, k) ||
    rolling(q, k) ||
    motion(q, k) ||
    ride(q, k) ||
    hauling(q, k)
  )
    return q.build();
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
    // Traffic lights: the three lamps are lit by whoever draws the traffic.
    case 'signStop': {
      q.box(0, 0, -0.006, 0.009, 0.2, 0.009, '#8b9399');
      const disc = (r: number, z: number, c: string) => {
        const g = new T.CylinderGeometry(r, r, 0.004, 8);
        g.rotateY(Math.PI / 8);
        g.rotateX(Math.PI / 2);
        g.translate(0, 0.205, z);
        q.add(g, c);
      };
      disc(0.042, 0, '#f4f4f2');
      disc(0.038, 0.001, '#c8202c');
      // STOP, five dots high.
      ['11110111010111', '10001101101101', '11101101010111', '00101101010100', '11101100100100'].forEach((l, j) => {
        for (let i = 0; i < l.length; i++)
          if (l[i] === '1') q.box((i - 6.5) * 0.0042, 0.2105 - j * 0.0042, 0.0032, 0.0042, 0.0042, 0.001, '#ffffff');
      });
      break;
    }
    case 'signYield': {
      q.box(0, 0, -0.006, 0.009, 0.2, 0.009, '#8b9399');
      const flag = (r: number, z: number, c: string) => {
        const g = new T.CylinderGeometry(r, r, 0.004, 3);
        g.rotateX(Math.PI / 2);
        g.rotateZ(Math.PI);
        g.translate(0, 0.205, z);
        q.add(g, c);
      };
      flag(0.052, 0, '#c8202c');
      flag(0.034, 0.001, '#f7f7f4');
      break;
    }
    case 'light':
      // Post on its foot, a housing with rounded ends on a dark plate, and a visor over each lamp.
      q.cyl(0, 0, 0, 0.0095, 0.0085, 0.03, '#3f474e', 10).cyl(0, 0.03, 0, 0.0062, 0.0055, 0.226, '#4b5157', 8);
      q.box(0, 0.262, 0, 0.026, 0.076, 0.022, '#23282c');
      for (const [y, up] of [
        [0.262, 0],
        [0.338, Math.PI],
      ]) {
        const cap = new T.CylinderGeometry(0.013, 0.013, 0.022, 12, 1, false, up - Math.PI / 2, Math.PI);
        q.add(cap.rotateX(Math.PI / 2).translate(0, y, 0), '#23282c');
      }
      q.add(
        new T.CylinderGeometry(0.0195, 0.0195, 0.002, 20).rotateX(Math.PI / 2).translate(0, 0.338, -0.0115),
        '#1a1e21',
      )
        .add(
          new T.CylinderGeometry(0.0195, 0.0195, 0.002, 20).rotateX(Math.PI / 2).translate(0, 0.262, -0.0115),
          '#1a1e21',
        )
        .box(0, 0.262, -0.0115, 0.039, 0.076, 0.002, '#1a1e21');
      for (const y of [0.27, 0.3, 0.33])
        for (let i = 0; i < 5; i++) {
          const a = -1.2 + i * 0.6,
            g = new T.BoxGeometry(0.0072, 0.0012, 0.013);
          q.add(g.rotateZ(-a).translate(Math.sin(a) * 0.0112, y + Math.cos(a) * 0.0112, 0.0165), '#1a1e21');
        }
      break;
    // Way down to the metro: a stair between two railings, and the sign that shows from afar.
    case 'mouth':
      q.box(0, 0, 0, 0.17, 0.008, 0.36, '#cfd4d8').box(0, 0.008, 0.015, 0.11, 0.002, 0.3, '#14181c');
      for (let i = 0; i < 6; i++)
        q.box(0, 0.009, 0.15 - i * 0.045, 0.11, 0.004 - i * 0.0005, 0.022, i < 3 ? '#a9b0b5' : '#6b737a');
      for (const s of [-1, 1]) {
        q.box(s * 0.068, 0.008, 0, 0.01, 0.05, 0.33, '#3c6b53').box(s * 0.068, 0.082, 0, 0.012, 0.008, 0.34, '#2c5140');
        for (const z of [-0.16, -0.08, 0, 0.08, 0.16]) q.box(s * 0.068, 0.05, z, 0.008, 0.036, 0.008, '#2c5140');
      }
      q.box(0, 0.008, -0.165, 0.14, 0.05, 0.01, '#3c6b53').box(0, 0.082, -0.165, 0.146, 0.008, 0.012, '#2c5140');
      for (const s of [-1, 1]) q.box(s * 0.068, 0, 0.165, 0.012, 0.25, 0.012, '#2c5140');
      q.box(0, 0.215, 0.165, 0.15, 0.04, 0.014, '#2f5f9e', 0.4);
      // M, seen from both sides.
      for (const z of [0.1735, 0.1565])
        ['10001', '11011', '10101', '10001', '10001'].forEach((l, j) => {
          for (let i = 0; i < 5; i++)
            if (l[i] === '1') q.box((i - 2) * 0.0055, 0.246 - j * 0.0055, z, 0.0055, 0.0055, 0.001, '#ffffff', 0.9);
        });
      break;
    // A metro car: short, wide doors, one coloured band.
    case 'metro':
      q.box(0, 0.02, 0, 0.17, 0.055, 0.5, '#e9edf0')
        .box(0, 0.075, 0, 0.172, 0.06, 0.48, '#26343f', 0.6)
        .box(0, 0.135, 0, 0.17, 0.025, 0.5, '#ffffff')
        .box(0, 0.05, 0, 0.176, 0.016, 0.5, '#2f9a75', 0.3);
      for (const z of [-0.17, 0, 0.17])
        for (const s of [-1, 1]) q.box(s * 0.0865, 0.024, z, 0.003, 0.1, 0.07, '#c7ced3', 0.3);
      for (const s of [-1, 1])
        q.box(0, 0.075, s * 0.2505, 0.13, 0.055, 0.004, '#1d2a34')
          .box(-0.05, 0.045, s * 0.252, 0.03, 0.014, 0.004, '#fff3c4', 1)
          .box(0.05, 0.045, s * 0.252, 0.03, 0.014, 0.004, '#fff3c4', 1);
      break;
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
    case 'sign':
      q.box(0, 0.1, 0, 0.008, 0.16, 0.008, '#a87f52').box(0, 0.22, 0.004, 0.12, 0.07, 0.008, '#ffffff');
      break;
    case 'podium':
      // A boarded platform with its skirt, a lectern with two microphones, a loudspeaker on each side.
      q.box(0, -0.12, 0, 0.42, 0.15, 0.18, '#26407c')
        .box(0, 0.03, 0, 0.44, 0.012, 0.2, '#b98a5a')
        .box(0, -0.02, 0.092, 0.42, 0.012, 0.004, '#f2c84b')
        .box(-0.25, -0.12, -0.02, 0.07, 0.134, 0.09, '#8f8a80');
      q.box(0, 0.042, 0.055, 0.052, 0.074, 0.03, '#7a4f30')
        .box(0, 0.116, 0.05, 0.068, 0.006, 0.044, '#96683f')
        .box(0, 0.07, 0.0715, 0.026, 0.026, 0.003, '#f2c84b');
      for (const x of [-0.013, 0.013])
        q.box(x, 0.122, 0.06, 0.002, 0.022, 0.002, '#2b2f35').box(x, 0.142, 0.057, 0.005, 0.006, 0.008, '#2b2f35');
      for (const x of [-0.185, 0.185])
        q.box(x, 0.042, -0.03, 0.005, 0.13, 0.005, '#2b2f35')
          .box(x, 0.15, -0.03, 0.04, 0.066, 0.034, '#2b2f35')
          .disc(x, 0.17, -0.012, 0.013, '#59636a')
          .disc(x, 0.199, -0.012, 0.008, '#59636a');
      break;
    case 'load':
      // Hangs from its cable: the origin is the hook.
      q.box(0, -0.075, 0, 0.13, 0.012, 0.04, '#7a868c')
        .box(0, -0.062, 0, 0.11, 0.05, 0.05, '#c98a62')
        .box(-0.045, -0.012, 0, 0.004, 0.02, 0.004, '#333333')
        .box(0.045, -0.012, 0, 0.004, 0.02, 0.004, '#333333');
      break;
    case 'cable':
      q.box(0, 0, 0, 0.007, 1, 0.007, '#33373b');
      break;
    case 'crane':
      for (let i = 0; i < 5; i++) mastPiece(q, i * MAST, CRANE);
      // Jib: two bottom rails and a top one, tied together; the counterweight behind.
      for (const s of [-0.02, 0.02]) q.box(0.28, 1.45, s, 0.95, 0.009, 0.009, CRANE);
      q.box(0.36, 1.5, 0, 0.76, 0.009, 0.009, CRANE);
      for (let x = 0.02; x < 0.74; x += 0.08)
        q.box(x, 1.455, 0, 0.007, 0.05, 0.007, CRANE).box(x, 1.45, 0, 0.007, 0.007, 0.04, CRANE);
      q.box(-0.16, 1.37, 0, 0.1, 0.09, 0.06, '#8b979d')
        .box(0.045, 1.36, 0.045, 0.05, 0.075, 0.045, '#f1f4f5')
        .box(0.071, 1.385, 0.045, 0.004, 0.04, 0.036, '#4d6a7a')
        .box(0, 1.45, 0, 0.022, 0.17, 0.022, CRANE)
        .box(0, 1.62, 0, 0.014, 0.014, 0.014, '#d6433a');
      break;
    case 'mast':
      mastPiece(q, 0, CRANE);
      break;
  }
  return q.build();
}
