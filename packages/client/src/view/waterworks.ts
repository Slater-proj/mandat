/** Waterworks: towers, settling basins under their scraper, the pump house with its pipes. Metal walks and their ladders. */
import * as T from 'three';
import { type P2, type P3, rect } from './carve.ts';
import { rod, turned } from './forge.ts';
import { Mason, sides } from './masonry.ts';
import type { Kit } from './models.ts';

const STEEL = '#8b979d',
  DARK = '#59636a',
  CONCRETE = '#d4d2c8';
/** Rail around something round: posts and two bars. `from`, `to`: part of the turn that it closes. */
export function railing(k: Kit, x: number, y: number, z: number, r: number, h = 0.07, from = 0, to = Math.PI * 2) {
  const n = Math.max(6, Math.round(((to - from) * r) / 0.1)),
    at = (i: number, up: number): P3 => {
      const a = from + (i / n) * (to - from);
      return [x + Math.sin(a) * r, y + up, z + Math.cos(a) * r];
    };
  for (let i = 0; i < n; i++) {
    rod(k, at(i, 0), at(i, h), 0.0035, STEEL, 0.0035, 4);
    for (const u of [h * 0.55, h]) rod(k, at(i, u), at(i + 1, u), 0.003, STEEL, 0.003, 4);
  }
}
/** Ladder against a wall that looks towards `a`, with its hoops above the height of a man. */
export function ladder(k: Kit, x: number, z: number, y0: number, y1: number, a = 0) {
  const [s, c] = [Math.sin(a), Math.cos(a)],
    at = (u: number, y: number, out: number): P3 => [x + u * c + out * s, y, z - u * s + out * c];
  for (const u of [-0.017, 0.017]) rod(k, at(u, y0, 0), at(u, y1 + 0.05, 0), 0.0028, STEEL, 0.0028, 4);
  for (let y = y0 + 0.02; y < y1; y += 0.026) rod(k, at(-0.017, y, 0), at(0.017, y, 0), 0.002, STEEL, 0.002, 4);
  const hoop = (i: number): P3 => {
    const q = (i / 6 - 0.5) * Math.PI;
    return at(Math.sin(q) * 0.028, 0, Math.cos(q) * 0.04);
  };
  for (let y = y0 + 0.17; y < y1 + 0.05; y += 0.1)
    for (let i = 0; i < 6; i++) {
      const [p, q] = [hoop(i), hoop(i + 1)];
      rod(k, [p[0], y, p[2]], [q[0], y, q[2]], 0.0022, STEEL, 0.0022, 4);
    }
  if (y1 - y0 > 0.3)
    for (const i of [1, 3, 5]) {
      const p = hoop(i);
      rod(k, [p[0], y0 + 0.17, p[2]], [p[0], y1 + 0.04, p[2]], 0.0018, STEEL, 0.0018, 4);
    }
}
/** Open basin: a wall one can lean on, water, a channel around it, and the bridge that turns to scrape the bottom. */
export function basin(k: Kit, x: number, z: number, r: number, water = '#4fb0d4') {
  turned(
    k,
    x,
    z,
    [
      [r - 0.03, 0.05],
      [r - 0.03, 0.1],
      [r, 0.1],
      [r, 0.012],
    ]
      .map(([a, b]): P2 => [a, b] as const)
      .reverse() as [number, number][],
    CONCRETE,
    40,
  );
  k.cyl(x, 0.03, z, r - 0.03, r - 0.03, 0.045, water, 40, -11).cyl(x, 0.03, z, 0.02, 0.02, 0.1, DARK, 14);
  // The teeth of the weir, then the bridge on its wheels.
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    k.box(x + Math.sin(a) * (r - 0.036), 0.075, z + Math.cos(a) * (r - 0.036), 0.02, 0.01, 0.004, STEEL, 0, a);
  }
  const L = r - 0.012;
  k.box(x + L / 2, 0.112, z, L, 0.007, 0.05, '#aab2b6');
  for (const s of [-1, 1]) {
    rod(k, [x, 0.17, z + s * 0.024], [x + L, 0.17, z + s * 0.024], 0.003, STEEL, 0.003, 6);
    for (let i = 0; i <= 4; i++)
      rod(k, [x + (i / 4) * L, 0.115, z + s * 0.024], [x + (i / 4) * L, 0.17, z + s * 0.024], 0.003, STEEL, 0.003, 6);
  }
  k.box(x + L, 0.1, z, 0.03, 0.03, 0.04, '#e0a93a');
}
/** Pump house: a plinth, a door on the street, small windows under the eaves, and the two mains that come out of it. */
export function pumps(k: Kit, x: number, z: number, w: number, d: number, h: number, roof: string) {
  const m = new Mason(k, ['#e9e4d8', 8], '#f7f3e8', [roof, 1]);
  m.rise(rect(w + 0.012, d + 0.012, x, z), 0.01, 0.06, ['#a9a294', 5]).rise(rect(w, d, x, z), 0.06, h, m.wall);
  for (const [on, l, s] of sides(x, z, w, d)) {
    if (s) m.row(on, l - 0.04, Math.max(1, Math.round(l / 0.12)), h - 0.1, 0.055, 0.06, 'plain');
    else {
      m.door(on, l * 0.18, 0.02, 0.07, 0.13, 0, false);
      m.window(on, -l * 0.22, h - 0.12, 0.07, 0.07, 'plain');
    }
    m.quoins(on, l, 0.06, h);
  }
  m.cornice(x, z, w, d, h, 0.016, 0.014).hipped(x, h + 0.016, z, w, d, 0.1, 0.03);
}
/** A main above the ground on its saddles: points from one end to the other, flanges at each elbow, a valve wheel. */
export function main(k: Kit, l: P3[], r: number, c: string) {
  for (let i = 1; i < l.length; i++) rod(k, l[i - 1], l[i], r, c, r, 16);
  for (const p of l) {
    const g = new T.SphereGeometry(r * 1.02, 16, 10);
    g.translate(...p);
    k.add(g, c);
  }
  const [a, b] = [l[0], l[1]],
    m: P3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  k.cyl(m[0], m[1], m[2], r * 0.6, r * 0.6, r * 2.2, DARK, 12);
  const ring = new T.TorusGeometry(r * 1.1, r * 0.16, 6, 18).rotateX(Math.PI / 2);
  k.add(ring.translate(m[0], m[1] + r * 2.3, m[2]), '#d8433b');
}
/** Water tower, by its outline. `gallery`: height and radius of the walk around it. */
export function tower(
  k: Kit,
  x: number,
  z: number,
  side: [number, number][],
  cover: (y: number) => string,
  gallery?: [number, number],
) {
  turned(k, x, z, side, (y) => cover(y), 44);
  if (!gallery) return;
  const [y, r] = gallery;
  k.cyl(x, y - 0.01, z, r, r, 0.01, DARK, 40);
  railing(k, x, y, z, r - 0.006);
}
/** The three waterworks of a town. */
export function waterworks(k: Kit, look: number) {
  const blue = '#5aa9c9',
    pale = '#dfe6e8';
  if (look === 0) {
    // Steel tower on six legs beside the basin.
    basin(k, -0.17, -0.14, 0.27);
    const [x, z] = [0.29, -0.27],
      top = 0.74,
      foot = (i: number, y: number): P3 => {
        const a = (i * Math.PI) / 3,
          r = 0.17 - (y / top) * 0.045;
        return [x + Math.sin(a) * r, y, z + Math.cos(a) * r];
      };
    for (let i = 0; i < 6; i++) {
      rod(k, foot(i, 0.02), foot(i, top), 0.0095, pale, 0.0095, 10);
      k.box(foot(i, 0)[0], 0.015, foot(i, 0)[2], 0.045, 0.02, 0.045, CONCRETE);
      for (const y of [0.26, 0.5]) rod(k, foot(i, y), foot(i + 1, y), 0.0055, pale, 0.0055, 6);
      for (const [a, b] of [
        [0.03, 0.26],
        [0.26, 0.5],
        [0.5, top],
      ]) {
        rod(k, foot(i, a), foot(i + 1, b), 0.0025, STEEL, 0.0025, 4);
        rod(k, foot(i + 1, a), foot(i, b), 0.0025, STEEL, 0.0025, 4);
      }
    }
    rod(k, [x, 0.02, z], [x, top, z], 0.026, pale, 0.026, 18);
    tower(
      k,
      x,
      z,
      [
        [0.026, 0.67],
        [0.07, 0.685],
        [0.12, 0.715],
        [0.16, 0.765],
        [0.175, 0.82],
        [0.175, 0.98],
        [0.171, 0.99],
        [0.12, 1.035],
        [0.06, 1.06],
        [0.001, 1.066],
      ],
      (y) => (y > 0.88 && y < 0.93 ? blue : pale),
      [0.8, 0.205],
    );
    ladder(k, x, z + 0.178, 0.8, 0.99);
    ladder(k, x + 0.148, z + 0.085, 0.02, 0.8, Math.PI / 3);
    k.cyl(x, 1.06, z, 0.012, 0.008, 0.05, DARK, 10).box(x, 1.11, z, 0.014, 0.014, 0.014, '#ff5a4a', 1);
    pumps(k, 0.24, 0.24, 0.34, 0.28, 0.2, '#4a7f9c');
    main(
      k,
      [
        [-0.02, 0.06, 0.05],
        [-0.02, 0.06, 0.24],
        [0.08, 0.06, 0.24],
      ],
      0.02,
      '#3b7a9e',
    );
    k.tree(-0.37, 0.36, 0.9);
    return;
  }
  if (look === 1) {
    // A mushroom of concrete over the fields: a stem that flares at both ends, ribs under the cap.
    const [x, z] = [0, -0.06];
    tower(
      k,
      x,
      z,
      [
        [0.17, 0.02],
        [0.135, 0.1],
        [0.105, 0.25],
        [0.09, 0.45],
        [0.092, 0.65],
        [0.115, 0.78],
        [0.17, 0.88],
        [0.26, 0.97],
        [0.36, 1.03],
        [0.368, 1.045],
        [0.368, 1.13],
        [0.36, 1.14],
        [0.2, 1.185],
        [0.001, 1.205],
      ],
      (y) => (y > 1.05 && y < 1.12 ? blue : y > 0.8 ? '#e9e6dd' : '#dcd8cd'),
    );
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2,
        at = (r: number, y: number): P3 => [x + Math.sin(a) * r, y, z + Math.cos(a) * r];
      rod(k, at(0.094, 0.68), at(0.12, 0.79), 0.008, '#d2cec2', 0.008, 6);
      rod(k, at(0.12, 0.79), at(0.265, 0.973), 0.008, '#d2cec2', 0.008, 6);
      rod(k, at(0.265, 0.973), at(0.362, 1.032), 0.008, '#d2cec2', 0.008, 6);
    }
    railing(k, x, 1.14, z, 0.35);
    k.cyl(x, 1.2, z, 0.03, 0.03, 0.03, DARK, 16).cyl(x, 1.23, z, 0.006, 0.003, 0.16, STEEL, 8);
    const m = new Mason(k, CONCRETE, '#f1ede2', DARK),
      [front] = sides(x, z, 0.1, 0.318)[0];
    m.rise(rect(0.1, 0.1, x, z + 0.109), 0.01, 0.19, CONCRETE).door(front, 0, 0.02, 0.06, 0.13, 0, false);
    pumps(k, 0.31, 0.27, 0.27, 0.22, 0.17, '#4a7f9c');
    main(
      k,
      [
        [0.08, 0.05, 0.12],
        [0.08, 0.05, 0.27],
        [0.18, 0.05, 0.27],
      ],
      0.018,
      '#3b7a9e',
    );
    k.tree(-0.36, 0.34, 1.1).tree(-0.4, -0.36, 1);
    return;
  }
  // Brick tower of the first waterworks, and the open basins at its foot.
  const [x, z] = [0.22, -0.2],
    BRICK = '#a5573f',
    STONE = '#e4ddcc',
    m = new Mason(k, [BRICK, 3], STONE, ['#56636d', 2]),
    ring = (r: number): P2[] =>
      Array.from({ length: 12 }, (_, i): P2 => {
        const a = ((i + 0.5) / 12) * Math.PI * 2;
        return [x + Math.sin(a) * r, z + Math.cos(a) * r];
      });
  m.rise(ring(0.205), 0.01, 0.08, ['#b0a999', 5]).skirt(ring(0.19), 0.08, ring(0.172), 0.72, m.wall);
  for (const y of [0.3, 0.52]) m.rise(ring(0.188 - y * 0.012), y, y + 0.018, STONE);
  // Corbels, the tank behind its boards, a pointed roof of slates.
  m.skirt(ring(0.172), 0.72, ring(0.225), 0.78, STONE).rise(ring(0.225), 0.78, 0.8, STONE);
  m.rise(ring(0.215), 0.8, 0.97, ['#4c6b5a', 4]);
  m.cone(x, 0.97, z, 0.25, 0.2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    for (const [y, r] of [
      [0.35, 0.176],
      [0.57, 0.17],
    ])
      if (y > 0.5 || i)
        m.window(
          (u, h, out) => [
            x + Math.sin(a) * (r + out) + Math.cos(a) * u,
            h,
            z + Math.cos(a) * (r + out) - Math.sin(a) * u,
          ],
          0,
          y,
          0.045,
          0.11,
          'arch',
        );
  }
  m.door((u, h, out) => [x + u, h, z + 0.183 + out], 0, 0.02, 0.09, 0.2);
  for (const e of [-0.23, 0.23]) basin(k, -0.25, e, 0.205);
  main(
    k,
    [
      [-0.05, 0.05, 0.23],
      [0.12, 0.05, 0.23],
      [0.12, 0.05, 0.05],
    ],
    0.018,
    '#4c6b5a',
  );
  k.tree(0.36, 0.34, 1.1);
}
