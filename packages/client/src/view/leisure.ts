/**
 * Places where a town spends its free time: library, nursery, pool, museum, pitches, animal park, funfair, cemetery.
 * Two halves: what is built once with the plot, and what moves afterwards (rides, animals), placed by `rides` and `pens`
 * from the clock alone. Local coordinates, street towards +z, like every other plot.
 */
import * as T from 'three';
import { cypress } from './antiquity.ts';
import { type P2, type P3, type Paint, rect, ring } from './carve.ts';
import type { Plot } from './estates.ts';
import { pin, rod, shell, slab, soft, turned } from './forge.ts';
import { carpark, garage } from './lots.ts';
import { Mason, sides } from './masonry.ts';
import type { Kit } from './models.ts';
import { lay } from './outdoor.ts';
import { OUTLOOK_PLANS } from './outlook.ts';
import { flap, loft } from './sculpt.ts';
import { hall } from './sheds.ts';
import { VENUE_PLANS } from './venues.ts';

/** Material of water that ripples (see SURFACE in view.ts). */
const WATER = -11;
const LAWN = '#8dbb62',
  WHITE = '#eef1f2',
  WOOD = '#a9825a',
  SAND = '#e2cf9f',
  GLASS = '#6fa7bd',
  // One shade away from the zinc of the roofs, which comes with its seams: posts are plain.
  STEEL = '#8b989f',
  BRIGHT = ['#d8433b', '#3b7a9e', '#e8a321', '#2f7d57', '#7a4a9c', '#e2683c'];
const water = (k: Kit, x: number, z: number, w: number, d: number, y = 0.03) =>
  k.box(x, y, z, w, 0.004, d, '#4fb3d0', WATER);

/** Seat of a visitor, umbrella, or both. */
const lounger = (k: Kit, x: number, z: number, c: string) =>
  k.box(x, 0.03, z, 0.035, 0.014, 0.09, '#fbf7ee').box(x, 0.044, z - 0.03, 0.035, 0.012, 0.03, c);
const parasol = (k: Kit, x: number, z: number, c: string) =>
  k.cyl(x, 0.02, z, 0.005, 0.005, 0.15, '#d9d4c8', 5).cyl(x, 0.155, z, 0.085, 0.004, 0.035, c, 8);

// --- Funfair ------------------------------------------------------------------------------------
/** Track of the roller coaster at `u` (0 to 1): a closed loop around the back of the plot. */
export function track(u: number): [number, number, number] {
  const a = u * Math.PI * 2,
    x = 1.55 * Math.cos(a) - 0.12 * Math.cos(3 * a),
    z = -0.95 + 0.72 * Math.sin(a) + 0.2 * Math.sin(2 * a),
    // One slow climb, one great fall, then hills that get smaller.
    q = (u + 0.02) % 1,
    y =
      q < 0.2
        ? 0.12 + (0.98 * (1 - Math.cos((q / 0.2) * Math.PI))) / 2
        : 0.12 +
          0.98 *
            Math.exp(-(q - 0.2) * 3.4) *
            (0.5 + 0.5 * Math.cos((q - 0.2) * 23.56)) ** 0.8 *
            (1 - (q - 0.2) / 0.8) ** 0.4;
  return [x, y, z];
}
/** Where along the track the train is after `t` seconds: slow under the chain, fast at the bottom of the hills. */
const LAP: number[] = [];
let round = 0;
export function along(t: number): number {
  const n = 240;
  if (!LAP.length)
    for (let i = 0; i < n; i++) {
      const p = track(i / n),
        q = track((i + 1) / n),
        climb = i / n < 0.18,
        v = climb ? 0.28 : 0.35 + 1.15 * Math.sqrt(Math.max(0, 1.16 - p[1]));
      LAP.push(round);
      round += Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / v;
    }
  const s = ((t % round) + round) % round;
  let lo = 0,
    hi = n - 1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (LAP[m] <= s) lo = m;
    else hi = m - 1;
  }
  const end = lo + 1 < n ? LAP[lo + 1] : round;
  return (lo + (s - LAP[lo]) / (end - LAP[lo])) / n;
}
export const CAROUSEL = [-1.05, 0.95] as const,
  DROP = [1.4, 0.7, 1.9] as const;
function fair(p: Plot) {
  const { k } = p,
    rail = p.pick(BRIGHT),
    m = 120;
  p.ground('#d3c9b4');
  p.flat(0, -0.95, 3.5, 1.75, '#8dbb62', 1);
  // Rails, ties and pillars follow the same curve as the train.
  for (let i = 0; i < m; i++) {
    const [ax, ay, az] = track(i / m),
      [bx, by, bz] = track((i + 1) / m),
      h = Math.atan2(bx - ax, bz - az),
      cx = Math.cos(h) * 0.04,
      sz = -Math.sin(h) * 0.04;
    for (const s of [-1, 1]) p.beam([ax + cx * s, ay, az + sz * s], [bx + cx * s, by, bz + sz * s], 0.014, 0.014, rail);
    if (i % 2 === 0) k.box(ax, ay - 0.012, az, 0.1, 0.008, 0.016, '#f4f4f0', 0, h);
    if (i % 5 === 0 && ay > 0.16) {
      k.cyl(ax, 0.02, az, 0.016, 0.012, ay - 0.03, '#f4f4f0', 6);
      if (ay > 0.55)
        for (const s of [-1, 1])
          p.beam([ax + cx * s * 4, 0.02, az + sz * s * 4], [ax, ay - 0.08, az], 0.012, 0.012, '#e3e3dd');
    }
  }
  // Boarding platform under its awning.
  const [sx, , sz] = track(0);
  k.box(sx + 0.16, 0.02, sz, 0.16, 0.08, 0.5, '#b9b2a2').box(sx + 0.16, 0.42, sz, 0.3, 0.02, 0.62, rail);
  for (const e of [-0.26, 0.26]) k.box(sx + 0.24, 0.02, sz + e, 0.014, 0.4, 0.014, '#6a7278');
  // Carousel: base, central drum, scalloped roof. The horses turn on their own.
  const [cx, cz] = CAROUSEL;
  k.cyl(cx, 0.02, cz, 0.44, 0.44, 0.03, '#b98a5a', 24).cyl(cx, 0.05, cz, 0.1, 0.1, 0.42, '#f2e3c2', 14);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.2832;
    k.box(cx + Math.sin(a) * 0.45, 0.43, cz + Math.cos(a) * 0.45, 0.2, 0.07, 0.012, BRIGHT[i % 2 ? 0 : 2], 0, a)
      .box(cx + Math.sin(a) * 0.46, 0.425, cz + Math.cos(a) * 0.46, 0.022, 0.022, 0.022, '#ffe08a', 1)
      .box(cx + Math.sin(a) * 0.101, 0.2, cz + Math.cos(a) * 0.101, 0.03, 0.14, 0.004, '#e8c04a', 0.3, a);
  }
  k.cyl(cx, 0.49, cz, 0.48, 0.05, 0.24, '#fbf1de', 24).cyl(cx, 0.73, cz, 0.03, 0.002, 0.12, '#e8c04a', 8);
  // Drop tower: a mast, lit from top to bottom.
  const [tx, tz, th] = DROP;
  k.cyl(tx, 0.02, tz, 0.24, 0.24, 0.05, '#8f969b', 16).cyl(tx, 0.07, tz, 0.06, 0.05, th, '#e9edf0', 8);
  for (let i = 0; i < 12; i++) k.box(tx, 0.2 + i * 0.14, tz, 0.125, 0.018, 0.125, i % 2 ? '#ff6a4a' : '#ffe08a', 0.9);
  k.cyl(tx, 0.07 + th, tz, 0.09, 0.02, 0.1, '#d8433b', 8).cyl(tx, 0.17 + th, tz, 0.006, 0.004, 0.16, '#d8433b', 5);
  // Stalls along the walk, bulbs between them, gate on the street.
  for (let i = 0; i < 6; i++) {
    const x = -0.42 + i * 0.27,
      z = i % 2 ? 0.42 : 1.42,
      c = BRIGHT[(i + p.v) % 6];
    k.box(x, 0.02, z, 0.2, 0.13, 0.15, '#fbf5e6')
      .box(x, 0.08, z + (i % 2 ? 0.078 : -0.078), 0.15, 0.05, 0.004, '#ffdf9a', 0.8)
      .hip(x, 0.15, z, 0.26, 0.1, 0.21, c, 0.1);
  }
  for (const s of [-1, 1])
    k.cyl(s * 0.42, 0.02, 1.82, 0.045, 0.045, 0.46, '#fbf5e6', 8).cyl(
      s * 0.42,
      0.48,
      1.82,
      0.07,
      0.004,
      0.12,
      '#d8433b',
      8,
    );
  k.box(0, 0.4, 1.82, 0.84, 0.13, 0.03, p.pick(BRIGHT));
  for (let i = 0; i < 9; i++) k.box(-0.36 + i * 0.09, 0.455, 1.838, 0.026, 0.026, 0.006, '#fff0b8', 1);
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 9; i++)
      k.box(
        -0.42 + i * 0.17,
        0.34 - Math.sin((i / 8) * Math.PI) * 0.07,
        0.62 + j * 0.3,
        0.018,
        0.018,
        0.018,
        BRIGHT[(i + j) % 6],
        1,
      );
  p.row(-1.85, 1.75, -0.7, 1.8, 4)
    .row(0.7, 1.8, 1.85, 1.75, 4)
    .row(-1.85, 0.3, -1.85, -1.8, 6)
    .fence(0.1, '#e3e6e6', [0, 0.8]);
}

// --- Animal park --------------------------------------------------------------------------------
/** Pens of the animal park: centre, half sizes, who lives there and how many. */
export const PENS = [
  { k: 'elephant', x: -1.0, z: -1.0, w: 0.72, d: 0.68, m: 3 },
  { k: 'giraffe', x: 0.98, z: -1.02, w: 0.72, d: 0.66, m: 4 },
  { k: 'zebra', x: 1.12, z: 0.72, w: 0.58, d: 0.5, m: 5 },
] as const;
function zoo(p: Plot) {
  const { k } = p;
  p.ground('#8dbb62');
  p.flat(0, 0.1, 0.34, 3.6, '#d9c9a3', 1).flat(0, -0.12, 3.6, 0.3, '#d9c9a3', 1);
  for (const q of PENS) {
    p.flat(q.x, q.z, q.w * 2, q.d * 2, q.k === 'zebra' ? '#b9b06a' : SAND, 1);
    for (const s of [-1, 1]) {
      k.box(q.x, 0.02, q.z + s * q.d, q.w * 2, 0.035, 0.03, '#a89d86')
        .box(q.x, 0.085, q.z + s * q.d, q.w * 2, 0.01, 0.012, WOOD)
        .box(q.x + s * q.w, 0.02, q.z, 0.03, 0.035, q.d * 2, '#a89d86')
        .box(q.x + s * q.w, 0.085, q.z, 0.012, 0.01, q.d * 2, WOOD);
      for (let i = 0; i <= 6; i++)
        k.box(q.x + (i / 3 - 1) * q.w, 0.02, q.z + s * q.d, 0.016, 0.085, 0.016, WOOD).box(
          q.x + s * q.w,
          0.02,
          q.z + (i / 3 - 1) * q.d,
          0.016,
          0.085,
          0.016,
          WOOD,
        );
    }
    // Night house at the back, shade, rocks.
    const tall = q.k === 'giraffe';
    hall(k, q.x - q.w * 0.55, q.z - q.d * 0.78, 0.46, tall ? 0.42 : 0.24, 0.2, '#a9835a', '#5f6a4c', true, '#5a4632');
    k.tree(q.x + q.w * 0.8, q.z - q.d * 0.8, 1.7, '#7f9c4a');
    for (let i = 0; i < 3; i++)
      k.cyl(q.x + q.w * p.r(0.4, 0.9), 0.02, q.z + q.d * p.r(-0.5, 0.8), 0.05, 0.025, p.r(0.03, 0.07), '#9d968a', 6);
  }
  // Bathing pool of the elephants, pond of the flamingos.
  water(k, -0.62, -0.62, 0.5, 0.36);
  k.cyl(-1.12, 0.02, 0.82, 0.52, 0.52, 0.01, '#cdbb8c', 20).cyl(
    -1.12,
    0.024,
    0.82,
    0.44,
    0.44,
    0.012,
    '#4fb3d0',
    20,
    WATER,
  );
  k.cyl(-1.12, 0.02, 0.82, 0.12, 0.08, 0.05, '#7fae55', 10).tree(-1.12, 0.82, 1.1, '#6fa04f', 0.05);
  // Aviary: ribs of a dome.
  for (let i = 0; i < 6; i++) {
    const g = new T.TorusGeometry(0.3, 0.007, 4, 18, Math.PI);
    g.rotateY((i / 6) * Math.PI);
    g.translate(0.06, 0.02, 0.42);
    k.add(g, '#5f7a6a');
  }
  for (const [y, r] of [
    [0.1, 0.285],
    [0.2, 0.225],
  ]) {
    const g = new T.TorusGeometry(r, 0.006, 4, 22);
    g.rotateX(Math.PI / 2);
    g.translate(0.06, y + 0.02, 0.42);
    k.add(g, '#5f7a6a');
  }
  k.tree(0.06, 0.42, 1.15, '#6fa04f');
  // Entrance: ticket office, gate, coaches of schoolchildren.
  k.box(-0.36, 0.02, 1.68, 0.36, 0.2, 0.24, '#e8d9b4')
    .windows(-0.36, 0.03, 1.68, 0.36, 0.24, 1, 0.18, 3, 2)
    .hip(-0.36, 0.22, 1.68, 0.46, 0.13, 0.34, '#6b8f4a', 0.2);
  for (const s of [-1, 1]) k.box(s * 0.14, 0.02, 1.86, 0.04, 0.34, 0.04, WOOD);
  k.box(0, 0.32, 1.86, 0.4, 0.07, 0.03, '#2f7d57').box(0, 0.335, 1.877, 0.3, 0.035, 0.004, '#fff0b8', 0.8);
  p.row(-1.86, -1.86, 1.86, -1.86, 7, 1.4)
    .row(0.5, 1.75, 1.8, 1.75, 5)
    .row(-1.8, 1.55, -0.8, 1.75, 3)
    .fence(0.12, '#7c8a78', [0, 0.36]);
}

// --- Everyday places ----------------------------------------------------------------------------
function pool(p: Plot) {
  const { k, v } = p;
  p.ground('#d9d4c6');
  p.flat(-0.02, 0.36, 1.84, 1.04, '#e9e3d3', 1);
  // Hall: a wave for a roof, a wall of glass.
  const c = p.pick(['#3f7fa8', '#2a8f8a', '#5f8fb0']);
  k.box(0, 0.02, -0.55, 1.7, 0.34, 0.62, WHITE)
    .windows(0, 0.03, -0.55, 1.7, 0.62, 1, 0.32, 14, 4, GLASS, 0.88)
    .box(-0.6, 0.02, -0.2, 0.32, 0.16, 0.12, c);
  for (let i = 0; i < 16; i++) {
    const x = -0.85 + (i + 0.5) * 0.10625;
    k.box(
      x,
      0.36 + Math.sin((i / 15) * Math.PI * (v % 2 ? 2 : 3)) ** 2 * 0.13,
      -0.55,
      0.109,
      0.035,
      0.74,
      i % 2 ? WHITE : c,
    );
  }
  // Lanes with their ropes, starting blocks, paddling pool with a slide.
  k.box(-0.24, 0.02, 0.4, 1.06, 0.022, 0.6, '#f7f5ee');
  water(k, -0.24, 0.4, 1.0, 0.54, 0.04);
  for (let i = 1; i < 4; i++)
    for (let j = 0; j < 12; j++)
      k.box(-0.72 + j * 0.086, 0.044, 0.13 + i * 0.135, 0.05, 0.007, 0.008, j % 2 ? '#d8433b' : '#ffffff');
  for (let i = 0; i < 4; i++) k.box(-0.775, 0.04, 0.2 + i * 0.135, 0.035, 0.03, 0.05, '#dfe6e9');
  k.cyl(0.66, 0.02, 0.32, 0.23, 0.23, 0.022, '#f7f5ee', 20).cyl(
    0.66,
    0.026,
    0.32,
    0.2,
    0.2,
    0.02,
    '#5cc3dc',
    20,
    WATER,
  );
  k.box(0.82, 0.02, 0.1, 0.05, 0.22, 0.05, '#e8a321');
  p.beam([0.82, 0.24, 0.12], [0.7, 0.06, 0.3], 0.06, 0.016, '#e8a321');
  for (let i = 0; i < 9; i++) lounger(k, -0.74 + i * 0.13, 0.8, BRIGHT[(i + v) % 6]);
  for (let i = 0; i < 3; i++) parasol(k, -0.6 + i * 0.42, 0.88, BRIGHT[(i * 2 + v) % 6]);
  p.fence(0.12, '#7fa7b8', [0.8, 0.2], false, 0.05).row(0.6, 0.84, 0.9, 0.84, 2, 1.1);
}
/** A palm: a slender trunk that leans, a crown of drooping leaves. */
function palm(p: Plot, x: number, z: number, h: number) {
  const a = p.r(0, 6.28),
    lean = 0.05 * h,
    top: [number, number, number] = [x + Math.cos(a) * lean, h, z + Math.sin(a) * lean];
  p.beam([x, 0.02, z], top, 0.02, 0.02, '#9a7f5f');
  for (let i = 0; i < 9; i++) {
    const t = (i / 9) * 6.283 + a,
      r = 0.13 + (i % 3) * 0.02,
      mid: [number, number, number] = [top[0] + Math.cos(t) * r * 0.55, h + 0.03, top[2] + Math.sin(t) * r * 0.55],
      end: [number, number, number] = [top[0] + Math.cos(t) * r, h - 0.05, top[2] + Math.sin(t) * r],
      c = i % 2 ? '#5f8f45' : '#6f9f4d';
    p.beam(top, mid, 0.034, 0.004, c).beam(mid, end, 0.026, 0.004, c);
  }
}
/** Seaside resort: a white hotel with awnings, a casino with a dome, beach huts, palms along the promenade. */
function riviera(p: Plot) {
  const { k, v } = p,
    wall = p.pick(['#f6f1e6', '#f3e3cf', '#eef0ee', '#f5ead9']),
    slate = p.pick(['#6d7f8c', '#7b8a80', '#5f7f86']),
    cloth = p.pick(BRIGHT);
  p.ground('#e9dfc8');
  p.flat(0, 1.0, 2.9, 0.62, '#d9cdb4', 1);
  // The hotel: a long front between two towers, four floors of balconies.
  const Z = -0.42,
    H = 0.72;
  k.box(0, 0.02, Z, 1.5, H, 0.5, wall).windows(0, 0.04, Z, 1.5, 0.5, 4, 0.17, 13, 4, '#7fa9bd', 0.55);
  k.hip(0, 0.02 + H, Z, 1.6, 0.17, 0.6, slate, 0.7);
  for (let f = 1; f < 4; f++) k.box(0, 0.04 + f * 0.17, Z + 0.275, 1.46, 0.01, 0.06, '#ffffff');
  for (const s of [-1, 1]) {
    k.box(s * 0.84, 0.02, Z + 0.03, 0.3, 0.88, 0.56, wall)
      .windows(s * 0.84, 0.04, Z + 0.03, 0.3, 0.56, 5, 0.17, 2, 4, '#7fa9bd', 0.5)
      .box(s * 0.84, 0.9, Z + 0.03, 0.34, 0.03, 0.6, '#ffffff')
      .hip(s * 0.84, 0.93, Z + 0.03, 0.34, 0.3, 0.6, slate, 0.3)
      .cyl(s * 0.84, 1.2, Z + 0.03, 0.006, 0.004, 0.16, '#d9cdb4', 6);
    k.box(s * 0.84 + 0.045, 1.3, Z + 0.03, 0.08, 0.05, 0.003, cloth);
  }
  // Striped awning over the terrace, tables under it.
  for (let i = 0; i < 15; i++)
    k.box(-0.65 + i * 0.093, 0.2 - 0.002 * (i % 2), Z + 0.35, 0.093, 0.012, 0.2, i % 2 ? '#ffffff' : cloth);
  for (let i = 0; i < 6; i++) k.cyl(-0.6 + i * 0.24, 0.02, Z + 0.42, 0.04, 0.04, 0.05, '#ffffff', 8);
  // Casino: a rotunda under a copper dome.
  k.cyl(1.12, 0.02, 0.36, 0.27, 0.27, 0.3, wall, 20).cyl(1.12, 0.32, 0.36, 0.3, 0.3, 0.025, '#ffffff', 20);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283;
    k.box(
      1.12 + Math.cos(a) * 0.27,
      0.07,
      0.36 + Math.sin(a) * 0.27,
      0.05,
      0.19,
      0.05,
      i % 2 ? '#7fa9bd' : '#ffffff',
      i % 2 ? 0.7 : 0,
    );
  }
  const dome = new T.SphereGeometry(0.25, 20, 8, 0, 6.2832, 0, Math.PI / 2);
  dome.translate(1.12, 0.345, 0.36);
  k.add(dome, '#6fae9c').cyl(1.12, 0.58, 0.36, 0.04, 0.03, 0.07, '#ffffff', 10);
  // Pool of the hotel, loungers around it.
  k.box(-0.62, 0.02, 0.28, 0.9, 0.018, 0.4, '#f7f5ee');
  water(k, -0.62, 0.28, 0.82, 0.32, 0.036);
  for (let i = 0; i < 6; i++) lounger(k, -1.0 + i * 0.15, 0.56, BRIGHT[(i + v) % 6]);
  for (let i = 0; i < 3; i++) parasol(k, -0.92 + i * 0.3, 0.6, cloth);
  // Beach huts, each its own colour.
  for (let i = 0; i < 8; i++) {
    const x = 0.44 + i * 0.12;
    k.box(x, 0.02, -1.02, 0.09, 0.12, 0.1, i % 2 ? '#ffffff' : BRIGHT[(i + v) % 6])
      .gable(x, 0.14, -1.02, 0.1, 0.05, 0.12, i % 2 ? BRIGHT[(i + v) % 6] : '#ffffff')
      .box(x, 0.02, -0.968, 0.045, 0.09, 0.004, '#fbf7ee');
  }
  // The car park lies behind the hotel: its lane runs down the side of the plot, past the pool and the tower.
  p.park(-0.55, -1.1, 1.4, 0.5).mouth(-1.26, 0.26, -1.3);
  for (let i = 0; i < 7; i++) palm(p, -1.0 + i * 0.39, 1.18, 0.42 + (i % 3) * 0.05);
  palm(p, 1.38, 0.02, 0.5);
  for (let i = 0; i < 5; i++) k.bench(-0.92 + i * 0.5, 0.84, Math.PI);
}
/** Valley station: cabins turn in the hall, whichever way the summit lies; tickets, skis to rent, and a hot chocolate. */
function ski(p: Plot) {
  const { k, v } = p,
    timber = p.pick(['#b98d5e', '#a97c55', '#c89b68']),
    dark = '#7d5a3c',
    slate = p.pick(['#5d6670', '#6b5a4c', '#4f5a63']),
    m = new Mason(k, [timber, 4], dark, [slate, 2]),
    STONE: Paint = ['#a9a294', 5];
  p.ground('#cfcabd');
  p.flat(0, 0.78, 2.8, 0.62, '#ddd8cb', 1);
  // The hall: open on every side at the height of the rope, a wheel under a roof that floats.
  m.rise(rect(0.86, 0.86), 0.01, 0.38, STONE);
  for (const [on, l, s] of sides(0, 0, 0.86, 0.86))
    if (s) m.row(on, l - 0.1, 3, 0.12, 0.15, 0.17, 'plain');
    else for (const u of [-0.32, 0.32]) m.window(on, u, 0.12, 0.12, 0.17, 'plain');
  k.box(0, 0.38, 0, 1.0, 0.03, 1.0, timber);
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      k.box(a * 0.43, 0.41, b * 0.43, 0.045, 0.48, 0.045, timber);
      // Struts under the roof, both ways.
      rod(k, [a * 0.43, 0.72, b * 0.43], [a * 0.25, 0.885, b * 0.43], 0.013, dark);
      rod(k, [a * 0.43, 0.72, b * 0.43], [a * 0.43, 0.885, b * 0.25], 0.013, dark);
    }
  k.cyl(0, 0.41, 0, 0.05, 0.05, 0.42, STEEL, 16);
  // The return wheel: rim with its groove, spokes, hub.
  const rim = new T.TorusGeometry(0.17, 0.011, 8, 40).rotateX(Math.PI / 2);
  k.add(rim.translate(0, 0.8, 0), '#d8a021').cyl(0, 0.785, 0, 0.034, 0.034, 0.03, '#59636a', 16);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    rod(k, [0, 0.8, 0], [Math.sin(a) * 0.165, 0.8, Math.cos(a) * 0.165], 0.006, '#d8a021', 0.006, 6);
  }
  k.box(0, 0.88, 0, 1.12, 0.025, 1.12, dark);
  m.hipped(0, 0.905, 0, 1.08, 1.08, 0.27, 0.05);
  // Railing around the platform, open where the stairs arrive.
  for (let s = 0; s < 4; s++) {
    const [c, q] = [Math.cos((s * Math.PI) / 2), Math.sin((s * Math.PI) / 2)],
      at = (u: number, y: number): P3 => [u * c + 0.47 * q, y, -u * q + 0.47 * c],
      gaps = s
        ? [[-0.47, 0.47]]
        : [
            [-0.47, -0.17],
            [0.17, 0.47],
          ];
    for (const [a, b] of gaps) {
      for (const y of [0.45, 0.49]) rod(k, at(a, y), at(b, y), 0.0045, dark, 0.0045, 6);
      for (let u = a; u <= b + 0.001; u += (b - a) / Math.round((b - a) / 0.1))
        rod(k, at(u, 0.41), at(u, 0.49), 0.005, dark, 0.005, 6);
    }
  }
  // Wide stairs up to the platform, a wall and a handrail on each side.
  const N = 16,
    RUN = 0.36;
  for (let i = 0; i < N; i++)
    k.box(
      0,
      0.02,
      0.48 + ((i + 0.5) / N) * RUN,
      0.3,
      0.385 * (1 - (i + 0.5) / N),
      RUN / N,
      i % 2 ? '#c9c3b5' : '#bfb8a9',
    );
  for (const s of [-1, 1]) {
    slab(
      k,
      [
        [0.47, 0.02],
        [0.47 + RUN + 0.02, 0.02],
        [0.47 + RUN + 0.02, 0.045],
        [0.47, 0.425],
      ],
      0.024,
      '#a9a294',
      s * 0.162,
      0.002,
    );
    rod(k, [s * 0.162, 0.49, 0.48], [s * 0.162, 0.115, 0.48 + RUN], 0.005, dark, 0.005, 6);
    for (const t of [0, 0.33, 0.66, 1])
      rod(
        k,
        [s * 0.162, 0.41 - t * 0.375, 0.48 + RUN * t],
        [s * 0.162, 0.49 - t * 0.375, 0.48 + RUN * t],
        0.005,
        dark,
        0.005,
        6,
      );
  }
  // Rental shop and ticket office, two chalets side by side: a stone floor, logs above, a balcony under wide eaves.
  for (const [x, z, w, d, h] of [
    [-1.02, -0.12, 0.66, 0.72, 0.36],
    [1.04, -0.3, 0.6, 0.6, 0.3],
  ]) {
    m.rise(rect(w, d, x, z), 0.01, 0.17, STONE).rise(rect(w, d, x, z), 0.17, h, [timber, 4]);
    const rise = 0.23,
      half = w / 2;
    for (const [on, l, s] of sides(x, z, w, d)) {
      if (!s) {
        m.door(on, 0, 0.03, 0.1, 0.13, 0, false);
        for (const u of [-0.32, 0.32]) m.window(on, u * w, 0.055, 0.12, 0.085, 'plain');
        // Upstairs, behind the balcony, and under the ridge.
        for (const u of [-0.28, 0, 0.28]) m.window(on, u * w, 0.2, 0.07, Math.min(0.1, h - 0.22), 'plain');
      } else m.row(on, l - 0.08, 3, 0.2, 0.07, Math.min(0.09, h - 0.22), 'plain');
      if (s % 2) m.row(on, l - 0.08, 2, 0.06, 0.08, 0.08, 'plain');
      else {
        // Gable of boards, front and back.
        m.face([on(-half, h, 0), on(half, h, 0), on(0, h + rise * 0.9, 0)], [timber, 4]);
        m.window(on, 0, h + 0.03, 0.06, 0.07, 'plain');
      }
    }
    // Two slopes with a real thickness, their boards at the edge, round stones along the ridge as in the old days.
    const deep = d / 2 + 0.1,
      out = half + 0.09,
      low = h - (0.09 / half) * rise * 0.9;
    for (const s of [-1, 1]) {
      const P = (e: number, y: number, Z: number): P3 => [x + s * e, y, z + Z],
        top = h + rise * 0.9 + 0.022,
        o = (l: P3[]) => (s > 0 ? l : l.reverse());
      m.face(o([P(out, low + 0.022, deep), P(out, low + 0.022, -deep), P(0, top, -deep), P(0, top, deep)]), [slate, 2]);
      m.face(o([P(0, top - 0.022, deep), P(0, top - 0.022, -deep), P(out, low, -deep), P(out, low, deep)]), dark);
      for (const e of [-1, 1])
        rod(k, P(out, low + 0.01, e * deep), P(0, top - 0.012, e * deep), 0.0115, dark, 0.0115, 6);
      rod(k, P(out, low + 0.01, deep), P(out, low + 0.01, -deep), 0.0115, dark, 0.0115, 6);
    }
    rod(k, [x, h + rise * 0.9 + 0.024, z - deep], [x, h + rise * 0.9 + 0.024, z + deep], 0.009, '#6f7a80', 0.009, 8);
    // Balcony, its railing of boards, geraniums.
    const f = z + d / 2;
    k.box(x, 0.17, f + 0.045, w * 0.96, 0.012, 0.09, dark).box(x, 0.23, f + 0.087, w * 0.96, 0.008, 0.012, dark);
    for (let i = 0; i <= 14; i++) k.box(x + (i / 14 - 0.5) * w * 0.94, 0.182, f + 0.087, 0.022, 0.05, 0.005, timber);
    for (const s of [-1, 0, 1])
      rod(k, [x + s * w * 0.44, 0.1, f], [x + s * w * 0.44, 0.17, f + 0.075], 0.008, dark, 0.008, 6);
    for (let i = 0; i < 6; i++)
      lay(k, 'posy', x + (i - 2.5) * w * 0.15, 0.236, f + 0.087, BRIGHT[(i + v) % 2 ? 0 : 2], i, 0.6);
    m.chimney(x + w * 0.2, h + 0.06, z - 0.12, 0.2, 1, true, STONE);
  }
  // Rack of skis in front of the shop, benches to put the boots on.
  for (const y of [0.05, 0.12]) k.box(-1.02, y, 0.42, 0.5, 0.008, 0.012, WOOD);
  for (const s of [-1, 1]) k.box(-1.02 + s * 0.25, 0.02, 0.42, 0.014, 0.12, 0.05, WOOD);
  for (let i = 0; i < 11; i++)
    for (const s of [-1, 1])
      slab(
        k,
        [
          [0.436, 0.022],
          [0.442, 0.022],
          [0.418, 0.168],
          [0.426, 0.186],
          [0.412, 0.166],
        ],
        0.0065,
        BRIGHT[(i * 5 + v) % 6],
        -1.24 + i * 0.044 + s * 0.005,
        0,
      );
  k.bench(-0.62, 0.7, 0).bench(-0.98, 0.7, 0);
  // Terrace of the café.
  for (let i = 0; i < 3; i++) {
    const x = 0.8 + i * 0.24;
    lay(k, 'table', x, 0.02, 0.36, BRIGHT[(i + v) % 6], i);
    parasol(k, x, 0.36, BRIGHT[(i + v) % 6]);
  }
  // Map of the runs under its little roof, flags.
  for (const s of [-1, 1]) k.box(-0.3 + s * 0.13, 0.02, 0.98, 0.012, 0.21, 0.012, WOOD);
  k.box(-0.3, 0.08, 0.98, 0.26, 0.125, 0.012, '#eef6fb').box(-0.3, 0.205, 0.98, 0.32, 0.01, 0.05, dark);
  for (const [a, b, h] of [
    [-0.08, 0.05, 0.075],
    [0.03, 0.06, 0.095],
    [0.085, 0.03, 0.05],
  ])
    m.face(
      [
        [-0.3 + a - b, 0.09, 0.9872],
        [-0.3 + a + b, 0.09, 0.9872],
        [-0.3 + a, 0.09 + h, 0.9872],
      ],
      '#7fb3cf',
    );
  for (let i = 0; i < 4; i++) {
    const x = 0.8 + i * 0.13;
    rod(k, [x, 0.02, 1.02], [x, 0.42, 1.02], 0.0045, '#e9e4d8', 0.003, 8);
    const wave = (q: number, y: number): P3 => [x + q * 0.017, y - q * 0.003, 1.02 + Math.sin(q * 1.3 + y * 4) * 0.006];
    flap(
      k,
      [...[0, 1, 2, 3, 4].map((q) => wave(q, 0.31)), ...[4, 3, 2, 1, 0].map((q) => wave(q, 0.41))].map((q) => [...q]),
      BRIGHT[(i * 2 + v) % 6],
      0.2,
    );
  }
  // Between the hall and the building beside it, to the cars behind.
  p.park(-0.1, -1.08, 2.3, 0.62).mouth(0.585, 0.25, -1.28);
  for (const [x, z] of [
    [-1.34, 0.66],
    [1.36, 0.62],
    [1.32, 0.94],
    [-1.36, 1.0],
  ])
    k.tree(x, z, 0.62, '#3f6b4a');
}
function museum(p: Plot) {
  const { k, v } = p;
  p.ground('#d6d0c0');
  if (v % 3 === 2) {
    // The modern one: stacked boxes, one of them over nothing.
    const c = p.pick(['#e9e6df', '#b5533c', '#3a4249']);
    k.box(-0.2, 0.02, -0.4, 1.3, 0.3, 0.9, GLASS, 0.4)
      .box(0.1, 0.32, -0.35, 1.5, 0.3, 0.8, c)
      .box(-0.35, 0.62, -0.5, 0.9, 0.26, 0.7, c)
      .box(0.852, 0.36, -0.35, 0.006, 0.22, 0.66, GLASS, 0.6)
      .box(-0.35, 0.68, -0.147, 0.7, 0.14, 0.006, GLASS, 0.6);
    for (let i = 0; i < 8; i++) k.box(0.1 - 0.7 + i * 0.2, 0.32, 0.054, 0.012, 0.3, 0.012, '#cfd4d6');
  } else {
    // The classical one: steps, columns, pediment, wings.
    const stone = p.pick(['#eadfc6', '#e4ddcc', '#dcd2c0']),
      roof = p.pick(['#5d7180', '#56636d', '#8b98a0']);
    for (let i = 0; i < 4; i++) k.box(0, 0.02 + i * 0.022, 0.02 - i * 0.035, 0.94, 0.024, 0.36, '#d3cab6');
    k.box(0, 0.02, -0.5, 1.0, 0.56, 0.8, stone);
    for (const s of [-1, 1])
      k.box(s * 0.7, 0.02, -0.5, 0.46, 0.42, 0.7, stone)
        .windows(s * 0.7, 0.05, -0.5, 0.46, 0.7, 1, 0.36, 3, 4)
        .box(s * 0.7, 0.44, -0.5, 0.52, 0.03, 0.76, '#f3ead6')
        .hip(s * 0.7, 0.47, -0.5, 0.5, 0.12, 0.74, roof, 0.4);
    for (let i = 0; i < 6; i++)
      k.cyl(-0.4 + i * 0.16, 0.108, -0.02, 0.028, 0.023, 0.4, '#f3ead6', 10).box(
        -0.4 + i * 0.16,
        0.5,
        -0.02,
        0.066,
        0.02,
        0.066,
        '#f3ead6',
      );
    k.box(0, 0.12, -0.095, 0.16, 0.28, 0.01, '#5a4030')
      .box(0, 0.52, -0.02, 1.02, 0.07, 0.2, '#f3ead6')
      .gable(0, 0.59, -0.46, 1.06, 0.2, 1.0, roof)
      .gable(0, 0.6, 0.045, 0.9, 0.16, 0.02, stone);
    // Banners of the season, between the columns.
    for (const s of [-1, 1]) k.box(s * 0.32, 0.16, -0.095, 0.08, 0.28, 0.006, BRIGHT[(v + (s > 0 ? 2 : 0)) % 6]);
  }
  // Forecourt: sculptures, benches, trees in line.
  const g = new T.TorusKnotGeometry(0.07, 0.018, 48, 6);
  g.translate(-0.55, 0.2, 0.5);
  k.box(-0.55, 0.02, 0.5, 0.14, 0.07, 0.14, '#b9b2a2').add(g, '#c8543f');
  k.box(0.55, 0.02, 0.5, 0.14, 0.07, 0.14, '#b9b2a2').cyl(0.55, 0.09, 0.5, 0.05, 0.004, 0.24, '#b8903e', 4);
  for (const x of [-0.2, 0.2]) k.box(x, 0.02, 0.62, 0.16, 0.03, 0.04, WOOD);
  p.row(-0.86, 0.86, -0.3, 0.86, 3).row(0.3, 0.86, 0.86, 0.86, 3).lamp(-0.16, 0.36).lamp(0.16, 0.36);
}
function sports(p: Plot) {
  const { k, v } = p,
    line = (x: number, z: number, w: number, d: number) => k.box(x, 0.032, z, w, 0.002, d, '#ffffff'),
    clay = p.pick(['#c8683f', '#3f7fa8', '#4f8f6a']);
  p.ground('#8dbb62');
  // Tennis.
  p.flat(-0.48, 0.42, 0.82, 0.92, clay, 2);
  for (const s of [-1, 1]) {
    line(-0.48 + s * 0.2, 0.42, 0.008, 0.72);
    line(-0.48, 0.42 + s * 0.36, 0.408, 0.008);
    line(-0.48, 0.42 + s * 0.18, 0.31, 0.008);
    line(-0.48 + s * 0.155, 0.42, 0.006, 0.72);
  }
  line(-0.48, 0.42, 0.006, 0.36);
  k.box(-0.48, 0.03, 0.42, 0.46, 0.045, 0.004, '#e8ecee');
  // Basketball: two hoops.
  p.flat(0.48, 0.42, 0.82, 0.92, v % 2 ? '#5b6a78' : '#7a5a8c', 2);
  line(0.48, 0.42, 0.6, 0.008);
  for (const s of [-1, 1]) {
    line(0.48 + s * 0.3, 0.42, 0.008, 0.8);
    line(0.48, 0.42 + s * 0.4, 0.608, 0.008);
    line(0.48, 0.42 + s * 0.24, 0.2, 0.008);
    k.cyl(0.48, 0.02, 0.42 + s * 0.44, 0.01, 0.01, 0.2, '#59636a', 5).box(
      0.48,
      0.17,
      0.42 + s * 0.42,
      0.12,
      0.08,
      0.008,
      '#f4f5f5',
    );
    const hoop = new T.TorusGeometry(0.022, 0.004, 5, 12);
    hoop.rotateX(Math.PI / 2);
    hoop.translate(0.48, 0.18, 0.42 + s * 0.392);
    k.add(hoop, '#e2683c');
  }
  // Running track around a lawn, and the changing rooms.
  for (const [r, c] of [
    [0.36, '#b5533c'],
    [0.23, '#7fb85c'],
  ] as const) {
    k.box(-0.2, 0.02, -0.52, 0.76, r > 0.3 ? 0.008 : 0.011, r * 2, c);
    for (const s of [-1, 1]) k.cyl(-0.2 + s * 0.38, 0.02, -0.52, r, r, r > 0.3 ? 0.0078 : 0.0108, c, 24);
  }
  for (const s of [-1, 1]) line(-0.2, -0.52 + s * 0.295, 0.76, 0.005);
  k.box(0.76, 0.02, -0.55, 0.32, 0.2, 0.6, '#efe6d2')
    .windows(0.76, 0.03, -0.55, 0.32, 0.6, 1, 0.18, 2, 4)
    .box(0.76, 0.22, -0.55, 0.38, 0.025, 0.66, p.pick(BRIGHT));
  for (const [x, z] of [
    [-0.92, -0.06],
    [0.0, 0.9],
    [0.92, -0.06],
  ])
    k.cyl(x, 0.02, z, 0.012, 0.008, 0.6, STEEL, 5).box(x, 0.6, z, 0.12, 0.05, 0.03, '#fffbe0', 1);
  p.fence(0.14, '#6f8a78', [0, 0.3], false, 0.04);
}
function library(p: Plot) {
  const { k, v } = p,
    c = p.pick(['#b5533c', '#e6ddc8', '#4f7f8c', '#d9a53a']);
  p.ground('#cfcdc4');
  if (v % 2) {
    // Shelves of coloured books for a façade.
    k.box(0, 0.02, -0.12, 0.8, 0.5, 0.56, '#efe9dc').windows(0, 0.03, -0.12, 0.8, 0.56, 2, 0.24, 5, 4);
    for (let f = 0; f < 2; f++)
      for (let i = 0; i < 17; i++)
        if (f || Math.abs(i - 8) > 1)
          k.box(
            -0.36 + i * 0.045,
            0.05 + f * 0.24,
            0.17,
            0.036,
            0.15 + p.r() * 0.045,
            0.02,
            BRIGHT[(i * 5 + v + f) % 6],
          );
    k.box(0, 0.52, -0.12, 0.86, 0.03, 0.64, '#5d666c').box(0, 0.02, 0.165, 0.1, 0.16, 0.012, '#3a4a55');
  } else {
    const m = new Mason(k, [c, 8], '#efe9dc', ['#5d7180', 2]),
      W = 0.62,
      D = 0.56,
      at = (a: number, r: number, y: number): P3 => [0.28 + Math.sin(a) * r, y, 0.06 + Math.cos(a) * r];
    m.rise(rect(W + 0.02, D + 0.02, -0.1, -0.14), 0.01, 0.07, ['#a9a294', 5]).rise(
      rect(W, D, -0.1, -0.14),
      0.07,
      0.44,
      m.wall,
    );
    for (const [on, l, s] of sides(-0.1, -0.14, W, D)) {
      // The drum hides one corner: no window behind it.
      const skip = (u: number) => (s === 0 && u > 0.1) || (s === 1 && u < -0.02);
      const n = s % 2 ? 4 : 5;
      m.row(on, l - 0.04, n, 0.1, 0.062, 0.11, 'plain', (u) => skip(u) || (s === 0 && Math.abs(u + 0.232) < 0.05));
      m.row(on, l - 0.04, n, 0.28, 0.062, 0.12, 'arch', skip);
      m.band(on, -l / 2, l / 2, 0.245, 0.012, 0.01).quoins(on, l, 0.07, 0.44);
      if (!s) m.door(on, -0.232, 0.02, 0.075, 0.17, 0, true);
    }
    m.cornice(-0.1, -0.14, W, D, 0.44, 0.03, 0.026).hipped(-0.1, 0.47, -0.14, W, D, 0.17, 0.03);
    // Reading room in a glass drum: mullions, a floor that shows behind them, a shallow dome with its lantern.
    k.cyl(0.28, 0.02, 0.06, 0.2, 0.2, 0.03, '#a9a294', 36).cyl(0.28, 0.05, 0.06, 0.185, 0.185, 0.33, GLASS, 36, 0.55);
    for (let i = 0; i < 18; i++)
      rod(k, at(i * 0.349, 0.188, 0.05), at(i * 0.349, 0.188, 0.38), 0.0045, WHITE, 0.0045, 8);
    for (const y of [0.05, 0.21, 0.375]) k.cyl(0.28, y, 0.06, 0.193, 0.193, 0.012, WHITE, 36);
    turned(
      k,
      0.28,
      0.06,
      [
        [0.2, 0.385],
        [0.212, 0.392],
        [0.212, 0.404],
        [0.19, 0.412],
        [0.13, 0.438],
        [0.06, 0.452],
        [0.055, 0.452],
        [0.055, 0.49],
        [0.062, 0.494],
        [0.03, 0.512],
        [0.001, 0.518],
      ],
      (y) => (y > 0.455 && y < 0.488 ? '#cfe2e8' : y > 0.405 ? '#8fa3ad' : WHITE),
      40,
    );
    // Shelves of books behind the glass.
    for (let i = 0; i < 22; i++) {
      const a = 0.9 + i * 0.2;
      k.box(...at(a, 0.19, 0.07 + (i % 2) * 0.16), 0.03, 0.085, 0.003, BRIGHT[(i * 5 + v) % 6], 0.12, a);
    }
  }
  // An open book in bronze, benches, a box for returns.
  for (const s of [-1, 1])
    k.box(s * 0.028 - 0.28, 0.09, 0.33, 0.055, 0.008, 0.075, '#f6efdc').box(
      s * 0.028 - 0.28,
      0.084,
      0.33,
      0.06,
      0.006,
      0.08,
      '#8a6a3a',
    );
  k.box(-0.28, 0.02, 0.33, 0.05, 0.064, 0.05, '#b9b2a2')
    .bench(0.02, 0.4)
    .box(0.4, 0.02, 0.38, 0.05, 0.08, 0.04, '#d8433b')
    .box(0.4, 0.075, 0.401, 0.034, 0.006, 0.003, '#2b3a45')
    .box(0.4, 0.1, 0.38, 0.056, 0.006, 0.046, '#b5362f');
  k.tree(-0.42, 0.4, 1.1).tree(0.42, -0.42, 1.2);
}
function nursery(p: Plot) {
  const { k, v } = p;
  p.ground('#8dbb62');
  // Three little houses side by side, each in its own colour, behind one long porch.
  const l = [0, 1, 2].map((i) => ['#f2c84b', '#e2683c', '#6fb0c8', '#8cc06a', '#d98ab0'][(i * 2 + v) % 5]),
    m = new Mason(k, ['#fbf5e6', 8], '#f7f1e2', '#8b98a0');
  const [H, UP, Z, D] = [0.21, 0.13, -0.22, 0.4];
  l.forEach((c, i) => {
    const x = -0.28 + i * 0.28,
      w = 0.26;
    m.rise(rect(w, D, x, Z), 0.01, 0.05, c).rise(rect(w, D, x, Z), 0.05, H, ['#fbf5e6', 8]);
    for (const [on, len, s] of sides(x, Z, w, D)) {
      // Only the outer walls are seen.
      if ((s === 1 && i < 2) || (s === 3 && i > 0)) continue;
      if (s % 2) m.row(on, len - 0.06, 3, 0.08, 0.07, 0.085, 'plain');
      else {
        m.face([on(-w / 2, H, 0), on(w / 2, H, 0), on(0, H + UP, 0)], ['#fbf5e6', 8]);
        // A round window under the ridge: a sun, a moon, a flower for those who cannot read yet.
        m.plate(
          on,
          ring(0.03, 20).map(([a, b]): P2 => [-a, H + 0.05 + b]),
          0.006,
          c,
        ).plate(
          on,
          ring(0.021, 20).map(([a, b]): P2 => [-a, H + 0.05 + b]),
          0.008,
          '#ffe3a0',
          0.6,
        );
        if (s || i !== 1) for (const u of [-0.06, 0.06]) m.window(on, u, 0.075, 0.075, 0.095, 'plain');
      }
    }
    const [deep, out] = [D / 2 + 0.035, w / 2 + 0.01];
    for (const s of [-1, 1]) {
      const P = (e: number, y: number, z: number): P3 => [x + s * e, y, Z + z],
        o = (q: P3[]) => (s > 0 ? q : q.reverse()),
        top = H + UP + 0.016;
      m.face(o([P(out, H + 0.016, deep), P(out, H + 0.016, -deep), P(0, top, -deep), P(0, top, deep)]), [c, 1]);
      m.face(o([P(0, top - 0.016, deep), P(0, top - 0.016, -deep), P(out, H, -deep), P(out, H, deep)]), '#f7f1e2');
      for (const e of [-1, 1])
        rod(k, P(out, H + 0.008, e * deep), P(0, top - 0.008, e * deep), 0.0085, '#ffffff', 0.0085, 6);
    }
    rod(k, [x, H + UP + 0.018, Z - deep], [x, H + UP + 0.018, Z + deep], 0.0075, c, 0.0075, 8);
  });
  const [front] = sides(0, Z, 0.82, D)[0];
  // The door in the middle, low enough for a child, wide enough for two prams.
  m.door(front, 0, 0.02, 0.1, 0.13, 0, false);
  // Porch on coloured posts: this is where one takes off one's boots.
  k.box(0, 0.02, 0.03, 0.82, 0.012, 0.1, '#d8cdb4').box(0, 0.178, 0.03, 0.84, 0.01, 0.11, '#ffffff');
  for (let i = 0; i < 7; i++)
    rod(k, [-0.39 + i * 0.13, 0.03, 0.072], [-0.39 + i * 0.13, 0.18, 0.072], 0.0065, BRIGHT[(i + v) % 6], 0.0065, 10);
  for (const s of [-1, 1]) k.box(s * 0.26, 0.032, 0.0, 0.16, 0.026, 0.03, WOOD);
  // Garden: sandpit in its frame of logs, slide, hopscotch.
  p.flat(-0.27, 0.25, 0.2, 0.18, SAND, 1);
  for (const s of [-1, 1]) {
    rod(k, [-0.37, 0.034, 0.25 + s * 0.09], [-0.17, 0.034, 0.25 + s * 0.09], 0.008, WOOD, 0.008, 8);
    rod(k, [-0.27 + s * 0.1, 0.034, 0.16], [-0.27 + s * 0.1, 0.034, 0.34], 0.008, WOOD, 0.008, 8);
  }
  lay(k, 'toys', -0.28, 0.031, 0.25, '#d8433b', 0.4);
  lay(k, 'slide', 0.3, 0.02, 0.24, '#e8a321');
  lay(k, 'swing', 0.14, 0.02, 0.26, '#3b7a9e', 1.57);
  for (let i = 0; i < 6; i++)
    k.box((i % 2 ? 0.018 : -0.018) * (i > 1 ? 1 : 0), 0.022, 0.12 + i * 0.045, 0.034, 0.003, 0.034, BRIGHT[i]);
  // A fence like a box of crayons, with a gate in the middle.
  for (let i = 0; i < 31; i++)
    if (Math.abs(i - 15) > 1) {
      const x = -0.457 + i * 0.0305,
        h = 0.05 + (i % 2) * 0.01;
      k.cyl(x, 0.02, 0.455, 0.0085, 0.0085, h, BRIGHT[i % 6], 8).cyl(
        x,
        0.02 + h,
        0.455,
        0.0085,
        0.001,
        0.014,
        '#f2dcb8',
        8,
      );
    }
  for (const s of [-1, 1]) for (const y of [0.034, 0.056]) k.box(s * 0.257, y, 0.446, 0.4, 0.006, 0.005, WOOD);
  k.tree(-0.43, 0.09, 0.8).tree(0.43, 0.4, 0.8);
}
/** A grave: slab with its kerb, a headstone of one of six cuts, flowers when somebody still comes. */
function grave(p: Plot, x: number, z: number) {
  const { k } = p,
    c = p.pick(['#c9c5ba', '#b3afa6', '#7f7d7a', '#d8d3c6', '#5b5a5c', '#c3b4a4']),
    cut = Math.floor(p.r(0, 6)),
    plate = (l: P2[], t = 0.012) =>
      slab(
        k,
        l.map(([u, y]): [number, number] => [z - 0.012 + u, y]),
        t,
        c,
        x,
        0.0015,
      ),
    // A plate that faces the walk: its side view is turned by a quarter.
    stone = (l: P2[]) => {
      const m = new Mason(k, c, c, c);
      m.plate((u, y, out) => [x + u, y, z - 0.018 + out], l, 0.013, c).plate(
        (u, y, out) => [x - u, y, z - 0.005 - out],
        l.map(([u, y]): P2 => [-u, y]).reverse(),
        0.013,
        c,
      );
    },
    curve = (r: number, y: number, up = r): P2[] =>
      Array.from({ length: 9 }, (_, i): P2 => [Math.cos((i / 8) * Math.PI) * r, y + Math.sin((i / 8) * Math.PI) * up]);
  k.box(x, 0.02, z + 0.052, 0.07, 0.008, 0.116, '#a7a297').box(x, 0.026, z + 0.052, 0.058, 0.009, 0.104, c);
  k.box(x, 0.02, z - 0.011, 0.064, 0.012, 0.022, '#a7a297');
  if (cut === 0) {
    plate([
      [-0.005, 0.03],
      [0.005, 0.03],
      [0.005, 0.12],
      [-0.005, 0.12],
    ]);
    k.box(x, 0.088, z - 0.012, 0.05, 0.012, 0.01, c);
  } else if (cut === 1) stone([[-0.027, 0.03], [0.027, 0.03], ...curve(0.027, 0.075, 0.02)]);
  else if (cut === 2) stone([[-0.025, 0.03], [0.025, 0.03], ...curve(0.025, 0.07, 0.032)]);
  else if (cut === 3)
    stone([
      [-0.028, 0.03],
      [0.028, 0.03],
      [0.028, 0.078],
      [0, 0.096],
      [-0.028, 0.078],
    ]);
  else if (cut === 4) {
    // An urn on its pedestal.
    k.box(x, 0.03, z - 0.012, 0.03, 0.035, 0.022, c);
    turned(
      k,
      x,
      z - 0.012,
      [
        [0, 0.065],
        [0.008, 0.065],
        [0.004, 0.072],
        [0.012, 0.086],
        [0.011, 0.096],
        [0.005, 0.1],
        [0, 0.106],
      ],
      c,
      10,
    );
  } else
    stone([
      [-0.03, 0.03],
      [0.03, 0.03],
      [0.03, 0.066],
      [-0.03, 0.066],
    ]);
  if (p.r() < 0.5)
    lay(
      k,
      'posy',
      x + p.r(-0.012, 0.012),
      0.035,
      z + p.r(0.03, 0.07),
      p.pick(['#e36a86', '#f2c84b', '#ffffff', '#b06fc4']),
    );
}
function cemetery(p: Plot) {
  const { k } = p,
    STONE = '#d9ceb6',
    m = new Mason(k, STONE, '#efe6d2', ['#5d6a72', 2]);
  p.ground(LAWN);
  // Walks of gravel between kerbs, a round place where they meet.
  for (const [x, z, w, d] of [
    [0, 0.12, 0.17, 1.62],
    [0, -0.1, 1.66, 0.12],
  ])
    k.box(x, 0.018, z, w + 0.016, 0.005, d + 0.016, '#a49c8a').box(x, 0.019, z, w, 0.0055, d, '#d3c8b0');
  k.cyl(0, 0.0185, -0.1, 0.165, 0.165, 0.0055, '#a49c8a', 32).cyl(0, 0.02, -0.1, 0.155, 0.155, 0.0055, '#d3c8b0', 32);
  // Cross of the calvary in the middle.
  k.cyl(0, 0.024, -0.1, 0.055, 0.055, 0.014, '#c6bca6', 8).cyl(0, 0.038, -0.1, 0.04, 0.04, 0.014, STONE, 8);
  soft(k, 0, 0.05, -0.1, 0.016, 0.24, 0.014, STONE, 0.003);
  soft(k, 0, 0.21, -0.1, 0.09, 0.016, 0.014, STONE, 0.003);
  for (const sx of [-1, 1])
    for (const [z0, rows] of [
      [-0.62, 3],
      [0.08, 4],
    ])
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < 6; i++) {
          const x = sx * (0.21 + i * 0.118),
            z = z0 + j * 0.195;
          // Room is left round the calvary, and for those to come.
          if (p.r() < 0.14 || Math.hypot(x, z + 0.1) < 0.24) continue;
          grave(p, x, z);
        }
  // Chapel at the end of the walk: buttresses, a rose window, a slate roof with its little bell.
  const [cz, w, d, h] = [-0.77, 0.25, 0.28, 0.2];
  k.box(0, 0.02, cz, w + 0.05, 0.014, d + 0.05, '#c6bca6');
  m.rise(rect(w, d, 0, cz), 0.03, h, STONE);
  const front = sides(0, cz, w, d)[0][0],
    ridge = h + 0.15;
  for (const [on, , s] of sides(0, cz, w, d)) {
    if (s % 2) {
      for (const u of [-0.075, 0.045])
        m.arch(on, u, 0.085, 0.032, 0.085, '#3c5a78', { point: 1, glow: 0.35 }).hood(
          on,
          u,
          0.085,
          0.032,
          0.085,
          0.007,
          '#efe6d2',
          { point: 1, out: 0.008 },
        );
      for (const u of [-0.125, -0.015, 0.1]) m.band(on, u, u + 0.022, 0.03, h - 0.055, 0.018);
      continue;
    }
    m.face([on(-w / 2, h, 0), on(w / 2, h, 0), on(0, ridge - 0.008, 0)], STONE);
  }
  for (const s of [-1, 1]) {
    const e = w / 2 + 0.02,
      y = h - (0.02 * (ridge - h)) / (w / 2),
      [a, b] = [cz - d / 2 - 0.016, cz + d / 2 + 0.016],
      l: P3[] = [
        [s * e, y, s > 0 ? b : a],
        [s * e, y, s > 0 ? a : b],
        [0, ridge, s > 0 ? a : b],
        [0, ridge, s > 0 ? b : a],
      ];
    m.face(l, m.roof).face(
      [...l].reverse().map(([X, Y, Z]): P3 => [X, Y - 0.006, Z]),
      '#4a3a30',
    );
  }
  k.box(0, ridge - 0.004, cz, 0.012, 0.009, d + 0.036, '#7f8b92');
  m.arch(front, 0, 0.034, 0.066, 0.118, '#5a3d2a', { point: 0.6 }).hood(
    front,
    0,
    0.034,
    0.066,
    0.118,
    0.012,
    '#efe6d2',
    { point: 0.6, out: 0.014 },
  );
  for (const u of [-0.013, 0.013]) m.band(front, u - 0.0012, u + 0.0012, 0.036, 0.09, 0.0075, '#3d281b');
  const rose = front(0, 0.215, 0.002);
  for (const [r, t, c, glow] of [
    [0.032, 0.008, '#efe6d2', 0],
    [0.024, 0.01, '#6b4f8c', 0.5],
    [0.008, 0.013, '#efe6d2', 0],
  ] as const) {
    const g = new T.CylinderGeometry(r, r, t, 20).rotateX(Math.PI / 2);
    k.add(g.translate(rose[0], rose[1], rose[2]), c, glow);
  }
  for (const s of [-1, 1]) k.box(s * 0.013, ridge - 0.01, cz + d / 2 - 0.02, 0.006, 0.05, 0.016, STONE);
  k.box(0, ridge + 0.038, cz + d / 2 - 0.02, 0.04, 0.007, 0.024, '#efe6d2').cyl(
    0,
    ridge + 0.012,
    cz + d / 2 - 0.02,
    0.0085,
    0.004,
    0.022,
    '#a9803a',
    12,
  );
  k.box(0, ridge + 0.045, cz + d / 2 - 0.02, 0.0035, 0.036, 0.0035, '#3a4148').box(
    0,
    ridge + 0.064,
    cz + d / 2 - 0.02,
    0.018,
    0.0035,
    0.0035,
    '#3a4148',
  );
  for (let i = 0; i < 7; i++)
    for (const s of [-1, 1]) {
      const z = -0.52 + i * 0.22;
      if (Math.abs(z + 0.1) > 0.16) cypress(m, s * 0.122, z, p.r(0.3, 0.4));
    }
  // Wall of rough stone under its coping, pillars at the gate, and two leaves of wrought iron left open.
  const T0 = 0.93;
  for (const [x, z, long, turn] of [
    [0, -T0, T0 * 2, 0],
    [-T0, 0, T0 * 2, 1],
    [T0, 0, T0 * 2, 1],
    [-(T0 + 0.12) / 2, T0, T0 - 0.12, 0],
    [(T0 + 0.12) / 2, T0, T0 - 0.12, 0],
  ]) {
    const size = (t: number): [number, number] => (turn ? [t, long + t - 0.03] : [long + t - 0.03, t]);
    m.rise(rect(...size(0.03), x, z), 0.018, 0.115, ['#c2b69c', 5]);
    m.rise(rect(...size(0.046), x, z), 0.115, 0.123, '#e4dac4').lid(
      [...rect(...size(0.046), x, z)].reverse(),
      0.115,
      '#e4dac4',
    );
    m.skirt(rect(...size(0.046), x, z), 0.123, rect(...size(0.008), x, z), 0.136, '#e4dac4');
  }
  for (const s of [-1, 1]) {
    k.box(s * 0.125, 0.018, T0, 0.052, 0.17, 0.052, STONE).box(s * 0.125, 0.186, T0, 0.066, 0.012, 0.066, '#efe6d2');
    turned(
      k,
      s * 0.125,
      T0,
      [
        [0.02, 0.198],
        [0.012, 0.206],
        [0.021, 0.222],
        [0.016, 0.238],
        [0, 0.246],
      ],
      '#efe6d2',
      14,
    );
    // Seen from its hinge, a leaf leans back into the walk.
    for (let i = 0; i < 7; i++) {
      const z = T0 - 0.03 - i * 0.0125;
      k.box(s * 0.097, 0.03, z, 0.0026, 0.1 + i * 0.006, 0.0026, '#2c3238');
    }
    for (const y of [0.036, 0.09]) k.box(s * 0.097, y, T0 - 0.067, 0.0032, 0.0035, 0.08, '#2c3238');
    k.bench(s * 0.118, -0.27, (-s * Math.PI) / 2);
  }
}
export const LEISURE: Record<string, (p: Plot) => void> = {
  fair,
  ski,
  riviera,
  zoo,
  pool,
  museum,
  sports,
  library,
  nursery,
  cemetery,
  carpark,
  garage,
  ...VENUE_PLANS,
  ...OUTLOOK_PLANS,
};

/** Where visitors walk on these plots: middle and half sizes, off the pens, the graves and the water. */
export const STROLL: Record<string, [number, number, number, number]> = {
  fair: [0.3, 0.95, 0.75, 0.42],
  ski: [-0.2, 0.78, 0.6, 0.16],
  riviera: [0.12, 0.98, 1.05, 0.14],
  zoo: [0, -0.12, 1.65, 0.1],
  pool: [0, 0.8, 0.8, 0.1],
  sports: [0, 0.42, 0.85, 0.36],
  lookout: [0, 0.36, 0.55, 0.06],
  trail: [0.02, 0.3, 0.24, 0.1],
  cemetery: [0, 0.2, 0.05, 0.6],
};

// --- What moves ---------------------------------------------------------------------------------
/** Parts of the rides, drawn once and moved by `Life`. */
export function ride(q: Kit, k: string): boolean {
  switch (k) {
    // Car of the big dipper: a shell open at the top, two seats, lamps, wheels that grip the rail.
    case 'cart': {
      shell(
        q,
        [
          { z: -0.062, w: 0.026, y0: 0.012, y1: 0.05, e: 4 },
          { z: -0.056, w: 0.035, y0: 0.008, y1: 0.062, e: 5 },
          { z: -0.03, w: 0.038, y0: 0.006, y1: 0.06, e: 5 },
          { z: 0.025, w: 0.038, y0: 0.006, y1: 0.052, e: 5 },
          { z: 0.05, w: 0.032, y0: 0.008, y1: 0.044, e: 4 },
          { z: 0.064, w: 0.02, y0: 0.014, y1: 0.034, e: 3 },
          { z: 0.068, w: 0.004, y0: 0.02, y1: 0.026 },
        ],
        (z, up, x) => (up > 0.86 && Math.abs(x) < 0.03 && z < 0.025 && z > -0.05 ? '#2b2f35' : '#ffffff'),
        30,
      );
      for (const s of [-1, 1]) {
        soft(q, s * 0.017, 0.055, -0.042, 0.03, 0.044, 0.014, '#2b2f35', 0.004);
        soft(q, s * 0.017, 0.024, 0.061, 0.013, 0.008, 0.012, '#ffe08a', 0.003, 0.8);
        // Bar across the knees.
        rod(q, [s * 0.034, 0.05, 0.02], [s * 0.034, 0.075, 0.004], 0.0022, '#c9ced1');
        for (const z of [-0.036, 0.036]) pin(q, s * 0.024, z, 0.006, 0.0085, 0.008, '#3a3f45');
      }
      rod(q, [-0.034, 0.075, 0.004], [0.034, 0.075, 0.004], 0.003, '#e8c04a');
      return true;
    }
    // Wooden horse at the gallop, on its brass pole.
    case 'horsey': {
      loft(
        q,
        [
          [0, 0.018, -0.05, 0.005, 0.006],
          [0, 0.018, -0.042, 0.0125, 0.0145],
          [0, 0.014, -0.02, 0.0135, 0.0155],
          [0, 0.013, 0.008, 0.0135, 0.0155],
          [0, 0.02, 0.028, 0.0125, 0.0155],
          [0, 0.037, 0.041, 0.0085, 0.0125],
          [0, 0.055, 0.049, 0.0065, 0.0095],
          [0, 0.064, 0.054, 0.0062, 0.0085],
          [0, 0.06, 0.067, 0.0052, 0.0065],
          [0, 0.053, 0.078, 0.0042, 0.0045],
          [0, 0.051, 0.081, 0.001, 0.001],
        ],
        '#ffffff',
        12,
      );
      // Mane and tail carved in locks, harness, saddle.
      loft(
        q,
        [
          [0, 0.074, 0.053, 0.001, 0.001],
          [0, 0.066, 0.043, 0.0035, 0.006],
          [0, 0.05, 0.034, 0.0038, 0.0075],
          [0, 0.034, 0.024, 0.0035, 0.006],
          [0, 0.026, 0.016, 0.001, 0.001],
        ],
        '#5a3a2a',
        8,
      );
      loft(
        q,
        [
          [0, 0.024, -0.048, 0.003, 0.003],
          [0, 0.024, -0.06, 0.0052, 0.0055],
          [0, 0.008, -0.068, 0.0055, 0.006],
          [0, -0.014, -0.066, 0.001, 0.001],
        ],
        '#5a3a2a',
        8,
      );
      soft(q, 0, 0.027, -0.006, 0.022, 0.006, 0.034, '#d8433b', 0.002);
      soft(q, 0, 0.029, -0.022, 0.02, 0.01, 0.005, '#e8c04a', 0.002);
      for (const s of [-1, 1]) {
        loft(
          q,
          [
            [s * 0.004, 0.068, 0.051, 0.0022, 0.0016],
            [s * 0.0052, 0.079, 0.05, 0.0004, 0.0004],
          ],
          '#ffffff',
          6,
        );
        q.box(s * 0.0128, 0.002, -0.002, 0.0016, 0.026, 0.008, '#e8c04a');
        rod(q, [s * 0.0058, 0.055, 0.074], [s * 0.0095, 0.034, 0.02], 0.0009, '#e8c04a', 0.0009, 6);
        // Forelegs folded and flung out, hind legs pushing.
        for (const [z, l] of [
          [0.026, s > 0 ? [0.026, -0.006, 0.012, -0.022] : [0.034, 0.002, 0.05, -0.016]],
          [-0.04, s > 0 ? [-0.012, -0.02, -0.03, -0.036] : [-0.02, -0.016, -0.034, -0.036]],
        ] as [number, number[]][]) {
          const [kz, ky, hz, hy] = l;
          loft(
            q,
            [
              [s * 0.0075, 0.012, z, 0.0055, 0.0068],
              [s * 0.0085, ky, z + kz * 0.62, 0.0034, 0.0038],
              [s * 0.0085, hy, z + hz, 0.0022, 0.0024],
            ],
            '#ffffff',
            8,
          );
          soft(q, s * 0.0085, hy - 0.006, z + hz + 0.0015, 0.0055, 0.0065, 0.0075, '#4a3426', 0.0015);
        }
      }
      q.cyl(0, -0.14, 0, 0.0032, 0.0032, 0.4, '#e8c04a', 12);
      return true;
    }
    // Ring of seats of the drop tower, with their shoulder bars.
    case 'lift':
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2,
          from = q.p.length,
          c = BRIGHT[i % 6];
        soft(q, 0, 0, 0.128, 0.058, 0.02, 0.046, c, 0.006);
        soft(q, 0, 0, 0.106, 0.058, 0.098, 0.014, c, 0.006);
        for (const s of [-1, 1]) {
          rod(q, [s * 0.016, 0.092, 0.112], [s * 0.016, 0.086, 0.136], 0.0045, '#2b2f35');
          rod(q, [s * 0.016, 0.086, 0.136], [s * 0.014, 0.04, 0.146], 0.0045, '#2b2f35');
        }
        const [C, S] = [Math.cos(a), Math.sin(a)];
        for (const l of [q.p, q.n])
          for (let j = from; j < l.length; j += 3)
            [l[j], l[j + 2]] = [l[j] * C + l[j + 2] * S, l[j + 2] * C - l[j] * S];
      }
      turned(
        q,
        0,
        0,
        [
          [0.05, 0],
          [0.103, 0.002],
          [0.106, 0.02],
          [0.103, 0.05],
          [0.05, 0.056],
        ],
        '#39424a',
        32,
      );
      return true;
  }
  return false;
}
type Put = (k: 'cart' | 'horsey' | 'lift', x: number, y: number, z: number, ry: number, rx: number, c?: string) => void;
/** Every ride stops to let people on and off: seconds at rest, then seconds of ride. */
export const REST = 11;
const SPIN = 34,
  // Radians of one ride: a whole number of turns, so that the horses always stop at the same places.
  TURN = Math.PI * 2 * 3,
  smooth = (u: number) => u * u * (3 - 2 * u);
/** For each ride, train, carousel, tower: number of the current run, and whether it stands still at its platform. */
export function phase(t: number, i: number): [run: number, still: boolean] {
  along(0);
  const long = [round + REST, SPIN + REST, FALL + REST][i],
    n = Math.floor(t / long);
  return [n, t - n * long < REST];
}
/** One clock for each ride, in seconds. */
export type Clocks = [train: number, carousel: number, tower: number];
/** Places every moving part of a funfair, in the coordinates of the plot. */
export function rides([t, t1, t2]: Clocks, put: Put) {
  // The train: five cars nose to tail.
  along(0);
  const lap = ((t % (round + REST)) + round + REST) % (round + REST) || 0,
    head = along(Math.max(0, lap - REST));
  for (let i = 0; i < 5; i++) {
    const u = (head - i * 0.0185 + 1) % 1,
      [x, y, z] = track(u),
      [a, b, c] = track((u + 0.006) % 1);
    put(
      'cart',
      x,
      y + 0.008,
      z,
      Math.atan2(a - x, c - z),
      -Math.atan2(b - y, Math.hypot(a - x, c - z)),
      i ? '#ffffff' : '#ffd24a',
    );
  }
  const [cx, cz] = CAROUSEL,
    s = Math.max(0, (t1 % (SPIN + REST)) - REST) / SPIN,
    w = smooth(s) * TURN;
  for (let i = 0; i < 14; i++) {
    const inner = i > 8,
      a = -w + (inner ? ((i - 9) / 5) * 6.2832 + 0.3 : (i / 9) * 6.2832),
      r = inner ? 0.21 : 0.35,
      // Up and down as the platform turns: four times a turn, each at its own moment.
      up = w * 4 + i * 2.2;
    put(
      'horsey',
      cx + Math.sin(a) * r,
      0.106 + Math.sin(up) * 0.018,
      cz + Math.cos(a) * r,
      a - Math.PI / 2,
      Math.sin(up + 1.2) * 0.12,
      ['#ffffff', '#c9a27a', '#8d9aa5', '#f0d9b0'][i % 4],
    );
  }
  put('lift', DROP[0], drop(t2), DROP[1], 0, 0);
}
/** Seats of a car, of a horse and of the tower, from their middle: across, up, along, and the way one faces. */
export const SEATS: Record<'cart' | 'horsey' | 'lift', [x: number, y: number, z: number, a: number][]> = {
  cart: [
    [-0.017, 0.05, -0.022, 0],
    [0.017, 0.05, -0.022, 0],
  ],
  horsey: [[0, 0.033, -0.008, 0]],
  lift: Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2;
    return [Math.sin(a) * 0.126, 0.02, Math.cos(a) * 0.126, a];
  }),
};
const FALL = 14;
/** Height of the seats of the drop tower: up slowly, a pause, a fall, two rebounds on the brakes. */
export function drop(t: number): number {
  const long = FALL + REST,
    s = (((t % long) + long) % long) - REST,
    top = DROP[2] - 0.12,
    low = 0.088;
  if (s < 0) return low;
  if (s < 7) return low + (top - low) * (0.5 - 0.5 * Math.cos((s / 7) * Math.PI));
  if (s < 9) return top;
  const f = s - 9,
    fall = Math.sqrt((2 * (top - low)) / 3.4);
  if (f < fall) return top - 1.7 * f * f;
  return low + Math.abs(Math.sin((f - fall) * 3.2)) * 0.26 * Math.exp(-(f - fall) * 1.7);
}
