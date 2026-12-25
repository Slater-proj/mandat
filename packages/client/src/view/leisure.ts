/**
 * Places where a town spends its free time: library, nursery, pool, museum, pitches, animal park, funfair, cemetery.
 * Two halves: what is built once with the plot, and what moves afterwards (rides, animals), placed by `rides` and `pens`
 * from the clock alone. Local coordinates, street towards +z, like every other plot.
 */
import * as T from 'three';
import type { Plot } from './estates.ts';
import { carpark, garage } from './lots.ts';
import type { Kit } from './models.ts';
import { VENUE_PLANS } from './venues.ts';

/** Material of water that ripples (see SURFACE in view.ts). */
const WATER = -11;
const WHITE = '#eef1f2',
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
    k.box(q.x - q.w * 0.55, 0.02, q.z - q.d * 0.78, 0.46, q.k === 'giraffe' ? 0.44 : 0.26, 0.2, '#c9b48c');
    k.box(
      q.x - q.w * 0.55,
      0.02,
      q.z - q.d * 0.78 + 0.102,
      0.2,
      q.k === 'giraffe' ? 0.36 : 0.2,
      0.005,
      '#5a4632',
    ).gable(q.x - q.w * 0.55, q.k === 'giraffe' ? 0.46 : 0.28, q.z - q.d * 0.78, 0.28, 0.1, 0.52, '#8f6b43', true);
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
    const x = -1.32 + i * 0.12;
    k.box(x, 0.02, -1.02, 0.09, 0.12, 0.1, i % 2 ? '#ffffff' : BRIGHT[(i + v) % 6])
      .gable(x, 0.14, -1.02, 0.1, 0.05, 0.12, i % 2 ? BRIGHT[(i + v) % 6] : '#ffffff')
      .box(x, 0.02, -0.968, 0.045, 0.09, 0.004, '#fbf7ee');
  }
  p.park(0.72, -1.1, 1.3, 0.5, 0.7);
  for (let i = 0; i < 7; i++) palm(p, -1.32 + i * 0.44, 1.18, 0.42 + (i % 3) * 0.05);
  for (const x of [-1.35, 1.38]) palm(p, x, 0.02, 0.5);
  for (let i = 0; i < 5; i++) k.bench(-1.1 + i * 0.55, 0.84, Math.PI);
}
/** Valley station: cabins turn in the hall, whichever way the summit lies; tickets, skis to rent, and a hot chocolate. */
function ski(p: Plot) {
  const { k, v } = p,
    timber = p.pick(['#b98d5e', '#a97c55', '#c89b68']),
    slate = p.pick(['#5d6670', '#6b5a4c', '#4f5a63']);
  p.ground('#cfcabd');
  p.flat(0, 0.78, 2.8, 0.62, '#ddd8cb', 1);
  // The hall: open on every side at the height of the rope, a wheel under a roof that floats.
  k.box(0, 0.02, 0, 0.84, 0.36, 0.84, '#a9a294')
    .windows(0, 0.05, 0, 0.84, 0.84, 1, 0.26, 7, 7, GLASS, 0.8)
    .box(0, 0.38, 0, 0.98, 0.03, 0.98, timber);
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(a * 0.43, 0.41, b * 0.43, 0.045, 0.5, 0.045, timber);
  k.cyl(0, 0.41, 0, 0.05, 0.05, 0.42, STEEL, 10).cyl(0, 0.79, 0, 0.17, 0.17, 0.02, '#d8a021', 18);
  k.hip(0, 0.9, 0, 1.12, 0.26, 1.12, slate, 0.35).box(0, 0.88, 0, 1.12, 0.025, 1.12, timber);
  for (const s of [-1, 1])
    k.box(0, 0.41, s * 0.47, 0.9, 0.05, 0.014, timber).box(s * 0.47, 0.41, 0, 0.014, 0.05, 0.9, timber);
  // Wide stairs up to the platform.
  for (let i = 0; i < 7; i++) k.box(0, 0.02, 0.47 + i * 0.05, 0.3, 0.33 - i * 0.047, 0.05, '#c4beb0');
  // Rental shop and ticket office, two chalets side by side.
  for (const [x, z, w, d, h] of [
    [-1.02, -0.12, 0.66, 0.72, 0.3],
    [1.04, -0.3, 0.6, 0.6, 0.22],
  ]) {
    k.box(x, 0.02, z, w, 0.09, d, '#a9a294')
      .box(x, 0.11, z, w, h, d, timber)
      .windows(x, 0.12, z, w, d, 1, h - 0.03, 4, 4, '#8fc0cf', 0.55)
      .gable(x, 0.11 + h, z, w + 0.16, 0.24, d + 0.18, slate, true)
      .box(x, 0.11 + h - 0.05, z + d / 2 + 0.05, w * 0.94, 0.012, 0.1, timber)
      .box(x, 0.11 + h - 0.038, z + d / 2 + 0.096, w * 0.94, 0.045, 0.008, timber)
      .box(x + w * 0.24, 0.11 + h + 0.1, z - 0.1, 0.06, 0.2, 0.06, '#a9a294');
    for (let i = 0; i < 5; i++)
      k.box(x - w * 0.36 + i * w * 0.18, 0.11 + h + 0.008, z + d / 2 + 0.1, 0.035, 0.022, 0.02, BRIGHT[(i + v) % 6]);
  }
  // Rack of skis against the wall, benches to put the boots on.
  for (let i = 0; i < 9; i++) k.box(-1.26 + i * 0.05, 0.04, 0.3, 0.014, 0.13, 0.012, BRIGHT[(i * 5 + v) % 6], 0, 0.2);
  k.box(-1.06, 0.02, 0.31, 0.5, 0.03, 0.03, WOOD).bench(-0.62, 0.7, 0).bench(-0.98, 0.7, 0);
  // Terrace of the café.
  for (let i = 0; i < 3; i++) {
    const x = 0.78 + i * 0.24;
    k.cyl(x, 0.02, 0.24, 0.05, 0.05, 0.05, '#f4f1ea', 8);
    parasol(k, x, 0.24, BRIGHT[(i + v) % 6]);
  }
  // Map of the runs, flags, sledges for hire.
  k.box(-0.36, 0.02, 0.98, 0.012, 0.2, 0.012, WOOD).box(-0.12, 0.02, 0.98, 0.012, 0.2, 0.012, WOOD);
  k.box(-0.24, 0.1, 0.98, 0.3, 0.17, 0.014, '#eef6fb').box(-0.24, 0.13, 0.989, 0.2, 0.09, 0.002, '#7fb3cf');
  for (let i = 0; i < 4; i++) {
    k.box(0.36 + i * 0.16, 0.02, 1.02, 0.008, 0.4, 0.008, '#e9e4d8');
    k.box(0.395 + i * 0.16, 0.3, 1.02, 0.066, 0.11, 0.003, BRIGHT[(i * 2 + v) % 6]);
  }
  p.park(-0.1, -1.08, 2.3, 0.62, 0.7);
  for (const [x, z] of [
    [-1.34, 0.66],
    [1.36, 0.5],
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
      roof = p.pick(['#5f8f7e', '#6c757b', '#8c5a44']);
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
    k.box(-0.1, 0.02, -0.14, 0.62, 0.42, 0.56, c).windows(-0.1, 0.04, -0.14, 0.62, 0.56, 2, 0.2, 5, 4);
    k.gable(-0.1, 0.44, -0.14, 0.66, 0.16, 0.62, '#5d7180');
    // Reading room in a glass drum.
    k.cyl(0.28, 0.02, 0.06, 0.19, 0.19, 0.38, GLASS, 18, 0.55).cyl(0.28, 0.4, 0.06, 0.21, 0.21, 0.025, WHITE, 18);
    for (let i = 0; i < 9; i++)
      k.box(0.28 + Math.sin(i * 0.698) * 0.192, 0.02, 0.06 + Math.cos(i * 0.698) * 0.192, 0.01, 0.38, 0.01, WHITE);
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
    .box(0.02, 0.02, 0.4, 0.16, 0.028, 0.035, WOOD)
    .box(0.4, 0.02, 0.38, 0.05, 0.08, 0.04, '#d8433b');
  k.tree(-0.42, 0.4, 1.1).tree(0.42, -0.42, 1.2);
}
function nursery(p: Plot) {
  const { k, v } = p;
  p.ground('#8dbb62');
  // Three little houses side by side, each in its own colour.
  const l = [0, 1, 2].map((i) => ['#f2c84b', '#e2683c', '#6fb0c8', '#8cc06a', '#d98ab0'][(i * 2 + v) % 5]);
  l.forEach((c, i) => {
    const x = -0.27 + i * 0.27;
    k.box(x, 0.02, -0.2, 0.25, 0.2, 0.42, '#fbf5e6').gable(x, 0.22, -0.2, 0.28, 0.14, 0.46, c);
    k.box(x, 0.06, 0.012, 0.12, 0.11, 0.005, '#ffe3a0', 0.6).cyl(x, 0.25, 0.012, 0.001, 0.001, 0.001, c, 4);
  });
  k.box(0, 0.02, 0.016, 0.07, 0.14, 0.008, '#c23a6b');
  // Garden: sandpit, slide, hopscotch, low coloured fence.
  p.flat(-0.26, 0.26, 0.24, 0.22, SAND, 1);
  k.box(-0.3, 0.02, 0.22, 0.03, 0.022, 0.03, '#d8433b').box(-0.22, 0.02, 0.29, 0.025, 0.018, 0.025, '#3b7a9e');
  k.box(0.3, 0.02, 0.14, 0.05, 0.12, 0.05, '#3b7a9e');
  p.beam([0.3, 0.14, 0.16], [0.3, 0.035, 0.36], 0.05, 0.01, '#e8a321');
  for (let i = 0; i < 6; i++)
    k.box(0.04 + (i % 2) * 0.03 * (i > 1 ? 1 : 0), 0.022, 0.1 + i * 0.045, 0.034, 0.003, 0.034, BRIGHT[i]);
  for (let i = 0; i < 27; i++)
    if (Math.abs(i - 13) > 1)
      k.box(-0.455 + i * 0.035, 0.02, 0.455, 0.022, 0.05 + (i % 2) * 0.012, 0.01, BRIGHT[i % 6]);
  k.tree(-0.42, 0.02, 1.1).tree(0.43, 0.42, 1);
}
function cemetery(p: Plot) {
  const { k } = p;
  p.ground('#86b05e').flat(0, 0.1, 0.16, 1.7, '#cdc3ac', 1).flat(0, -0.1, 1.7, 0.12, '#cdc3ac', 1);
  for (const sx of [-1, 1])
    for (const [z0, rows] of [
      [-0.62, 3],
      [0.14, 4],
    ])
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < 5; i++) {
          if (p.r() < 0.16) continue;
          const x = sx * (0.2 + i * 0.145),
            z = z0 + j * 0.17,
            c = p.pick(['#c9c5ba', '#b3afa6', '#8f8c86', '#dcd8cc']);
          k.box(x, 0.02, z + 0.045, 0.06, 0.012, 0.1, c);
          if (p.r() < 0.3)
            k.box(x, 0.02, z - 0.01, 0.012, 0.09, 0.012, c).box(x, 0.075, z - 0.01, 0.045, 0.012, 0.012, c);
          else k.box(x, 0.02, z - 0.01, 0.05, p.r(0.045, 0.07), 0.014, c);
          if (p.r() < 0.45)
            k.box(x + 0.01, 0.032, z + 0.05, 0.018, 0.02, 0.018, p.pick(['#e36a86', '#f2c84b', '#ffffff', '#b06fc4']));
        }
  // Chapel at the end of the walk, cypresses on both sides.
  k.box(0, 0.02, -0.8, 0.24, 0.24, 0.26, '#e8e0cc')
    .gable(0, 0.26, -0.8, 0.28, 0.16, 0.3, '#6c5a50')
    .box(0, 0.02, -0.668, 0.08, 0.15, 0.006, '#5a4030');
  k.cyl(0, 0.19, -0.667, 0.026, 0.026, 0.001, '#ffd88a', 10, 0.7);
  for (let i = 0; i < 7; i++)
    for (const s of [-1, 1]) {
      const z = -0.55 + i * 0.22,
        h = p.r(0.26, 0.36);
      if (Math.abs(z + 0.1) > 0.09)
        k.cyl(s * 0.115, 0.02, z, 0.012, 0.01, 0.05, '#5f4934', 5).cyl(
          s * 0.115,
          0.05,
          z,
          0.034,
          0.003,
          h,
          '#3f6b42',
          7,
          -10,
        );
    }
  p.fence(0.11, '#b3a994', [0, 0.22], true, 0.04);
  for (const s of [-1, 1]) k.box(s * 0.12, 0.02, 0.94, 0.05, 0.2, 0.05, '#cfc6b0');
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
};

/** Where visitors walk on these plots: middle and half sizes, off the pens, the graves and the water. */
export const STROLL: Record<string, [number, number, number, number]> = {
  fair: [0.3, 0.95, 0.75, 0.42],
  ski: [-0.2, 0.78, 0.6, 0.16],
  riviera: [0, 0.98, 1.2, 0.14],
  zoo: [0, -0.12, 1.65, 0.1],
  pool: [0, 0.8, 0.8, 0.1],
  sports: [0, 0.42, 0.85, 0.36],
  cemetery: [0, 0.2, 0.05, 0.6],
};

// --- What moves ---------------------------------------------------------------------------------
/** Parts of the rides, drawn once and moved by `Life`. */
export function ride(q: Kit, k: string): boolean {
  switch (k) {
    case 'cart':
      q.box(0, 0.012, 0, 0.075, 0.034, 0.12, '#ffffff')
        .box(0, 0.046, -0.044, 0.066, 0.04, 0.014, '#2b2f35')
        .box(0, 0.024, 0.062, 0.05, 0.016, 0.01, '#ffe08a', 0.8);
      // Two passengers with their arms up.
      for (const s of [-1, 1]) {
        const c = s > 0 ? '#3b7a9e' : '#e2683c';
        q.box(s * 0.018, 0.046, -0.012, 0.022, 0.03, 0.018, c).box(
          s * 0.018,
          0.076,
          -0.012,
          0.014,
          0.016,
          0.014,
          '#e2b190',
        );
        for (const e of [-1, 1]) q.box(s * 0.018 + e * 0.011, 0.072, -0.008, 0.005, 0.034, 0.005, c);
      }
      return true;
    case 'horsey':
      // Wooden horse on its brass pole.
      q.cyl(0, -0.14, 0, 0.004, 0.004, 0.4, '#e8c04a', 5)
        .box(0, 0, 0, 0.026, 0.032, 0.085, '#ffffff')
        .box(0, 0.02, 0.046, 0.018, 0.05, 0.022, '#ffffff')
        .box(0, 0.058, 0.062, 0.016, 0.018, 0.04, '#ffffff')
        .box(0, 0.03, 0.034, 0.008, 0.05, 0.012, '#5a3a2a')
        .box(0, 0.032, -0.004, 0.03, 0.01, 0.034, '#d8433b')
        .box(0, 0.004, -0.05, 0.01, 0.03, 0.012, '#5a3a2a');
      for (const s of [-1, 1])
        for (const [z, a] of [
          [0.03, 0.6],
          [-0.03, -0.5],
        ]) {
          const g = new T.BoxGeometry(0.007, 0.045, 0.009);
          g.translate(0, -0.02, 0);
          g.rotateX(-a);
          g.translate(s * 0.009, 0.004, z);
          q.add(g, '#ffffff');
        }
      return true;
    case 'lift':
      // Ring of seats of the drop tower.
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.2832,
          x = Math.sin(a) * 0.125,
          z = Math.cos(a) * 0.125;
        q.box(x, 0, z, 0.06, 0.05, 0.05, BRIGHT[i % 6], 0, a).box(
          x * 1.16,
          0.03,
          z * 1.16,
          0.018,
          0.04,
          0.018,
          '#e2b190',
          0,
          a,
        );
      }
      q.cyl(0, 0.01, 0, 0.1, 0.1, 0.03, '#39424a', 12);
      return true;
  }
  return false;
}
type Put = (k: 'cart' | 'horsey' | 'lift', x: number, y: number, z: number, ry: number, rx: number, c?: string) => void;
/** Places every moving part of a funfair, in the coordinates of the plot. `t` stops when the park is closed. */
export function rides(t: number, put: Put) {
  // The train: five cars nose to tail.
  const head = along(t);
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
  const [cx, cz] = CAROUSEL;
  for (let i = 0; i < 14; i++) {
    const inner = i > 8,
      a = -t * 0.55 + (inner ? ((i - 9) / 5) * 6.2832 + 0.3 : (i / 9) * 6.2832),
      r = inner ? 0.21 : 0.35;
    put(
      'horsey',
      cx + Math.sin(a) * r,
      0.19 + Math.sin(t * 2.1 + i * 2.2) * 0.035,
      cz + Math.cos(a) * r,
      a - Math.PI / 2,
      Math.sin(t * 2.1 + i * 2.2 + 1.2) * 0.12,
      ['#ffffff', '#c9a27a', '#8d9aa5', '#f0d9b0'][i % 4],
    );
  }
  put('lift', DROP[0], drop(t), DROP[1], t * 0.12, 0);
}
/** Height of the seats of the drop tower: up slowly, a pause, a fall, two rebounds on the brakes. */
export function drop(t: number): number {
  const s = ((t % 17) + 17) % 17,
    top = DROP[2] - 0.12,
    low = 0.12;
  if (s < 3) return low;
  if (s < 10) return low + (top - low) * (0.5 - 0.5 * Math.cos(((s - 3) / 7) * Math.PI));
  if (s < 12) return top;
  const f = s - 12,
    fall = Math.sqrt((2 * (top - low)) / 3.4);
  if (f < fall) return top - 1.7 * f * f;
  return low + Math.abs(Math.sin((f - fall) * 3.2)) * 0.26 * Math.exp(-(f - fall) * 1.7);
}
