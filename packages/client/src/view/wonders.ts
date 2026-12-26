/** Monuments earned by ambitions, their moving parts, and the small things that move above the streets. */
import * as T from 'three';
import { rod, skin, turned } from './forge.ts';
import type { Kit } from './models.ts';
import { flap } from './sculpt.ts';
import { bed, centrepiece } from './squares.ts';

const PAVE = '#cfcdc4',
  LAWN = '#8dbb62',
  STONE = '#f4ecd8',
  BRONZE = '#5f8f7e';
/** Height of the axle of the big wheel, and its radius. */
export const WHEEL = { y: 1.34, r: 1.12, n: 12 },
  /** Room of the great fountain, and how much larger than life its bowls are: the jets start from there. */
  FOUNTAIN = { r: 0.34, big: 2 };
const base = (k: Kit, w: number, c: string) => k.box(0, -1.2, 0, w, 1.22, w, c);

/** Fairground stall: panelled counter, open front with its shelves lit from inside, awning in stripes with a scalloped edge. */
function kiosk(k: Kit, x: number, z: number, a: number, c: string) {
  const [s, q] = [Math.sin(a), Math.cos(a)],
    [W, D, H] = [0.24, 0.17, 0.2],
    at = (u: number, y: number, v: number): [number, number, number] => [x + u * q + v * s, y, z - u * s + v * q],
    box = (u: number, y: number, v: number, w: number, h: number, d: number, col: string, glow = 0) => {
      const [X, , Z] = at(u, y, v);
      k.box(X, y, Z, w, h, d, col, glow, a);
    };
  box(0, 0.02, 0, W, 0.075, D, '#fbf5e6');
  box(0, 0.095, D / 2 - 0.004, W + 0.02, 0.007, 0.04, '#b98d5e');
  box(0, 0.095, -D / 2 + 0.006, W, H - 0.095, 0.012, '#fbf5e6');
  for (const e of [-1, 1]) {
    box(e * (W / 2 - 0.006), 0.095, 0, 0.012, H - 0.095, D, '#fbf5e6');
    box(e * (W / 2 + 0.001), 0.02, D / 2, 0.014, H - 0.02, 0.014, c);
  }
  for (let i = 0; i < 6; i++) box(-W / 2 + (i + 0.5) * (W / 6), 0.032, D / 2 + 0.001, W / 6 - 0.012, 0.05, 0.004, c);
  // What is sold, on two shelves.
  box(0, 0.098, -D / 2 + 0.0135, W - 0.03, H - 0.11, 0.002, '#ffdf9a', 0.8);
  for (const y of [0.115, 0.152]) {
    box(0, y, -D / 2 + 0.026, W - 0.03, 0.004, 0.03, '#b98d5e');
    for (let i = 0; i < 9; i++)
      box(
        -0.088 + i * 0.022,
        y + 0.004,
        -D / 2 + 0.028,
        0.013,
        0.013 + (i % 3) * 0.005,
        0.013,
        ['#e36a86', '#f2c84b', '#6fb0c8', '#8cc06a'][(i + (y > 0.13 ? 2 : 0)) % 4],
      );
  }
  // Roof and awning: one strip in two colours, falling towards the customers.
  box(0, H, -0.01, W + 0.03, 0.008, D + 0.02, '#f7f1e2');
  const n = 8;
  for (let i = 0; i < n; i++) {
    const [u0, u1] = [-W / 2 - 0.015 + (i * (W + 0.03)) / n, -W / 2 - 0.015 + ((i + 1) * (W + 0.03)) / n],
      col = i % 2 ? '#fbf5e6' : c;
    for (const [y0, v0, y1, v1] of [
      [H + 0.06, -0.09, H + 0.045, 0.01],
      [H + 0.045, 0.01, H - 0.005, 0.135],
    ])
      flap(k, [at(u0, y1, v1), at(u1, y1, v1), at(u1, y0, v0), at(u0, y0, v0)], col, 0.02);
    const m = (u0 + u1) / 2,
      w = (u1 - u0) / 2;
    flap(
      k,
      [
        at(u0, H - 0.005, 0.135),
        ...[0, 1, 2, 3, 4].map((e) =>
          at(m - Math.cos((e / 4) * Math.PI) * w, H - 0.012 - Math.sin((e / 4) * Math.PI) * 0.014, 0.137),
        ),
        at(u1, H - 0.005, 0.135),
      ],
      col,
      0.02,
    );
  }
  for (const e of [-1, 1])
    flap(
      k,
      [
        at(e * (W / 2 + 0.013), H + 0.004, -0.09),
        at(e * (W / 2 + 0.013), H + 0.004, 0.1),
        at(e * (W / 2 + 0.013), H + 0.045, 0.01),
        at(e * (W / 2 + 0.013), H + 0.06, -0.09),
      ],
      c,
      0.02,
    );
}

/** Adds the monument to the kit. Returns false for any other type. */
export function wonder(k: Kit, type: string): boolean {
  switch (type) {
    case 'fountain':
      base(k, 0.98, PAVE);
      // Rings of pale stone around the great basin, a round bed at each corner, four benches that look at the water.
      k.cyl(0, 0.02, 0, 0.42, 0.42, 0.004, '#e6dcc4', 48).cyl(0, 0.021, 0, 0.385, 0.385, 0.004, '#c9c4b6', 48);
      centrepiece(k, 0, FOUNTAIN.r, { bloom: 0, v: 0 });
      for (const x of [-0.4, 0.4]) for (const z of [-0.4, 0.4]) bed(k, x, z, 0.065, '#e36a86', '#f2d3dc');
      k.bench(0, 0.445, Math.PI)
        .bench(0, -0.445)
        .bench(-0.445, 0, Math.PI / 2)
        .bench(0.445, 0, -Math.PI / 2);
      return true;
    case 'statue':
      base(k, 0.98, PAVE);
      k.cyl(0, 0.02, 0, 0.42, 0.42, 0.004, '#e6dcc4', 48);
      // The founder, plans under the arm, one hand towards the city, between four beds and four clipped trees.
      centrepiece(k, 2, 0.4, { bloom: 1, v: 0 });
      for (const x of [-0.41, 0.41]) for (const z of [-0.41, 0.41]) k.tree(x, z, 0.8);
      for (const s of [-1, 1]) k.bench(s * 0.445, 0, (-s * Math.PI) / 2);
      return true;
    case 'wheel': {
      base(k, 1.96, PAVE);
      k.cyl(0, 0.02, 0, 0.92, 0.92, 0.012, '#e6dcc4', 24);
      // Four tapered legs on their footings, tied by a strut, an axle with its two bearings, stays down to the ground.
      const top = (z: number): [number, number, number] => [0, WHEEL.y, z];
      for (const z of [-1, 1]) {
        for (const x of [-1, 1]) {
          rod(k, [x * 0.62, 0.05, z * 0.27], top(z * 0.2), 0.036, '#f7f9fa', 0.024, 20);
          k.box(x * 0.62, 0.02, z * 0.27, 0.14, 0.05, 0.14, '#b9bdb8').cyl(
            x * 0.62,
            0.07,
            z * 0.27,
            0.05,
            0.05,
            0.012,
            '#8b979d',
            20,
          );
          rod(k, [x * 0.5, 0.03, z * 0.72], top(z * 0.23), 0.005, '#c9d0d4', 0.005, 8);
          k.cyl(x * 0.5, 0.02, z * 0.72, 0.028, 0.018, 0.03, '#8b979d', 14);
        }
        rod(k, [-0.36, 0.6, z * 0.2415], [0.36, 0.6, z * 0.2415], 0.016, '#f7f9fa', 0.016, 14);
        rod(k, [0, WHEEL.y, z * 0.16], [0, WHEEL.y, z * 0.25], 0.062, '#d8433b', 0.062, 28);
        rod(k, [0, WHEEL.y, z * 0.25], [0, WHEEL.y, z * 0.262], 0.04, '#f2d27a', 0.036, 28);
      }
      rod(k, [0, WHEEL.y, -0.2], [0, WHEEL.y, 0.2], 0.036, '#8b979d', 0.036, 24);
      // The platform where one gets in: steps on both sides, a rail, the booth of whoever drives it.
      k.box(0, 0.02, 0, 0.62, 0.085, 0.36, '#9aa4a8').box(0, 0.105, 0, 0.64, 0.006, 0.38, '#c2a878');
      for (const x of [-1, 1])
        for (let i = 0; i < 4; i++)
          k.box(x * (0.325 + i * 0.026), 0.02, 0, 0.026, 0.068 - i * 0.017, 0.3, i % 2 ? '#aab3b6' : '#b7bfc2');
      for (const z of [-0.18, 0.18]) {
        rod(k, [-0.31, 0.17, z], [0.31, 0.17, z], 0.0045, '#d8433b', 0.0045, 8);
        for (let i = 0; i <= 6; i++)
          rod(k, [-0.31 + i * 0.1033, 0.11, z], [-0.31 + i * 0.1033, 0.17, z], 0.0035, '#f7f9fa', 0.0035, 6);
      }
      // Tickets, sweets, waffles, a shooting stall: counters under striped awnings.
      for (const [x, z, c, a] of [
        [0.72, 0.68, '#d8433b', 0],
        [-0.72, 0.68, '#2f7d57', 0],
        [-0.74, -0.7, '#e8a321', Math.PI],
        [0.74, -0.7, '#7a4a9c', Math.PI],
      ] as const)
        kiosk(k, x, z, a, c);
      // Strings of bulbs from mast to mast, sagging between them.
      for (const s of [-1, 1]) rod(k, [s * 0.5, 0.02, 0.9], [s * 0.5, 0.36, 0.9], 0.009, '#59636a', 0.006, 10);
      const sag = (i: number): [number, number, number] => [
        -0.5 + i / 14,
        0.35 - Math.sin((i / 14) * Math.PI) * 0.07,
        0.9,
      ];
      for (let i = 0; i < 14; i++) {
        rod(k, sag(i), sag(i + 1), 0.0016, '#3a4147', 0.0016, 4);
        if (i) {
          const g = new T.SphereGeometry(0.009, 10, 8);
          g.translate(sag(i)[0], sag(i)[1] - 0.011, 0.9);
          k.add(g, ['#ffe08a', '#ffb0a0', '#a8e0c0'][i % 3], 1);
        }
      }
      return true;
    }
    case 'arch': {
      base(k, 1.96, PAVE);
      k.cyl(0, 0.02, 0, 0.94, 0.94, 0.012, '#d9d4c6', 28);
      for (const s of [-1, 1]) {
        k.box(s * 0.46, 0.03, 0, 0.42, 0.78, 0.5, STONE).box(s * 0.46, 0.03, 0, 0.46, 0.08, 0.54, '#e4ddcc');
        k.box(s * 0.46, 0.34, 0.254, 0.26, 0.3, 0.02, '#e4ddcc').box(
          s * 0.46,
          0.34,
          -0.254,
          0.26,
          0.3,
          0.02,
          '#e4ddcc',
        );
        for (let i = 0; i < 4; i++)
          k.box(s * 0.46 + (i - 1.5) * 0.055, 0.36, 0.268, 0.034, 0.2 + (i % 2) * 0.04, 0.016, STONE);
      }
      // Vault: stones laid along a half circle.
      for (let i = 0; i < 9; i++) {
        const a = ((i + 0.5) / 9) * Math.PI,
          g = new T.BoxGeometry(0.1, 0.12, 0.5);
        g.rotateZ(a - Math.PI / 2);
        g.translate(Math.cos(a) * 0.29, 0.6 + Math.sin(a) * 0.25, 0);
        k.add(g, i % 2 ? STONE : '#e4ddcc');
      }
      k.box(0, 0.88, 0, 1.36, 0.1, 0.54, STONE)
        .box(0, 0.98, 0, 1.44, 0.04, 0.6, '#e4ddcc')
        .box(0, 1.02, 0, 1.3, 0.22, 0.48, STONE)
        .box(0, 1.24, 0, 1.38, 0.03, 0.54, '#e4ddcc')
        .box(0, 1.06, 0.245, 0.9, 0.12, 0.008, '#b8903e', 0.35);
      // Four horses are beyond us; a crown of bronze laurels is not.
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * 6.283;
        k.box(Math.cos(a) * 0.13, 1.3 + Math.sin(a) * 0.13, 0, 0.05, 0.05, 0.06, BRONZE);
      }
      for (const [x, z] of [
        [-0.82, -0.82],
        [0.82, -0.82],
        [-0.82, 0.82],
        [0.82, 0.82],
      ])
        k.box(x, 0.02, z, 0.24, 0.04, 0.24, LAWN).tree(x, z, 1.7);
      return true;
    }
    case 'glasshouse': {
      base(k, 1.96, LAWN);
      const G = ['#a9c6d2', '#9fc3c0', '#a9c6d2'],
        // Half cylinder of glass panes with white ribs.
        vault = (x: number, w: number, d: number, y: number, h: number, seg: number) => {
          for (let i = 0; i < seg; i++) {
            const a = (i / seg) * Math.PI,
              g = new T.CylinderGeometry(1, 1, w, 2, 1, true, a, Math.PI / seg);
            g.rotateZ(Math.PI / 2);
            g.scale(1, h, d / 2);
            g.translate(x, y, 0);
            k.add(g, G[i % 3], 0.3);
          }
          for (const s of [-1, 1]) {
            const g = new T.CircleGeometry(1, 14, 0, Math.PI);
            g.rotateY((s * Math.PI) / 2);
            g.scale(1, h, d / 2);
            g.translate(x + (s * w) / 2, y, 0);
            k.add(g, G[0], 0.3);
          }
        };
      k.box(0, 0.02, 0, 1.66, 0.09, 0.62, '#e4ddcc').box(0, 0.11, 0, 1.6, 0.16, 0.56, G[1], 0.3);
      vault(0, 1.6, 0.58, 0.27, 0.26, 8);
      for (let i = 0; i <= 10; i++) k.box(-0.8 + i * 0.16, 0.11, 0, 0.014, 0.17, 0.6, '#ffffff');
      // Rotunda in the middle.
      k.cyl(0, 0.02, 0, 0.44, 0.44, 0.09, '#e4ddcc', 40).cyl(0, 0.11, 0, 0.41, 0.41, 0.34, G[2], 40, 0.3);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * 6.283;
        k.box(Math.sin(a) * 0.415, 0.11, Math.cos(a) * 0.415, 0.016, 0.36, 0.016, '#ffffff');
      }
      const dome = new T.SphereGeometry(0.42, 40, 14, 0, 6.2832, 0, Math.PI / 2);
      dome.translate(0, 0.46, 0);
      k.add(dome, G[0], 0.3)
        .cyl(0, 0.45, 0, 0.435, 0.435, 0.024, '#ffffff', 16)
        .cyl(0, 0.86, 0, 0.09, 0.09, 0.09, '#ffffff', 10)
        .cyl(0, 0.95, 0, 0.11, 0, 0.09, BRONZE, 10);
      k.box(0, 0.02, 0.44, 0.2, 0.22, 0.1, '#ffffff').box(0, 0.02, 0.495, 0.12, 0.18, 0.01, '#5a8f7a');
      k.box(0, 0.021, 0.74, 0.2, 0.006, 0.46, '#e6dcc4');
      // Beds in box hedging, planted in rows: leaves first, then a head of petals on each.
      const beds = ['#d9577a', '#ecc04a', '#a367ba', '#f3f0ea', '#dc6238'],
        dot = (x: number, y: number, z: number, r: number, c: string) =>
          k.add(new T.IcosahedronGeometry(r, 1).scale(1, 0.75, 1).translate(x, y, z), c);
      for (const s of [-1, 1])
        for (let i = 0; i < 4; i++)
          for (const j of [0, 1]) {
            const [x, z] = [s * (0.25 + i * 0.185), 0.6 + j * 0.23];
            k.box(x, 0.02, z, 0.13, 0.012, 0.16, '#5b4433').rim(x, 0.02, z, 0.15, 0.18, '#3f6b34', 0.026, 0.014);
            for (let q = 0; q < 20; q++) {
              const [u, w] = [((q % 4) - 1.5) * 0.029 + ((q * 7) % 3) * 0.002, ((q >> 2) - 2) * 0.029];
              dot(x + u, 0.036, z + w, 0.012, '#4d7a3a');
              dot(x + u, 0.05 + ((q * 5) % 4) * 0.002, z + w, 0.0085, beds[(i + j * 2 + (s > 0 ? 1 : 0)) % 5]);
            }
          }
      // White iron over the glass: hoops along the wings, meridians and rings over the dome.
      const IRON = '#f4f6f5',
        iron = (l: T.Vector3[], r = 0.006) => k.add(new T.TubeGeometry(new T.CatmullRomCurve3(l), 14, r, 5), IRON);
      for (let i = 0; i <= 10; i++) {
        const x = -0.8 + i * 0.16;
        if (Math.abs(x) < 0.38) continue;
        const arch = (j: number) => (j / 8) * Math.PI;
        iron(
          Array.from(
            { length: 9 },
            (_, j) => new T.Vector3(x, 0.27 + Math.sin(arch(j)) * 0.262, Math.cos(arch(j)) * 0.292),
          ),
        );
      }
      for (const h of [0.35, 0.7, 1.05, Math.PI / 2])
        for (const s of h > 1.5 ? [1] : [-1, 1])
          for (const e of [-1, 1])
            k.box(e * 0.61, 0.267 + Math.sin(h) * 0.262, s * Math.cos(h) * 0.292, 0.42, 0.007, 0.009, IRON);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * 6.283;
        iron(
          Array.from({ length: 7 }, (_, j) => {
            const [c, y] = [Math.cos((j / 6) * 1.4) * 0.423, Math.sin((j / 6) * 1.4) * 0.423];
            return new T.Vector3(Math.sin(a) * c, 0.46 + y, Math.cos(a) * c);
          }),
          0.005,
        );
      }
      for (const e of [0.45, 0.9])
        k.add(
          new T.TorusGeometry(Math.cos(e) * 0.423, 0.005, 5, 48)
            .rotateX(Math.PI / 2)
            .translate(0, 0.46 + Math.sin(e) * 0.423, 0),
          IRON,
        );
      for (const x of [-0.84, -0.5, 0.5, 0.84]) k.tree(x, -0.72, 1.9, x > 0 ? '#5b9a4a' : '#7cb255');
      return true;
    }
    case 'observatory':
      base(k, 0.98, LAWN);
      k.box(0, 0.02, -0.02, 0.78, 0.18, 0.42, '#fbf5e6')
        .windows(0, 0.02, -0.02, 0.78, 0.42, 1, 0.18, 6, 3)
        .rim(0, 0.2, -0.02, 0.8, 0.44, '#e4ddcc', 0.03)
        .cyl(0, 0.02, -0.02, 0.27, 0.27, 0.36, '#fbf5e6', 18)
        .cyl(0, 0.38, -0.02, 0.29, 0.29, 0.03, '#e4ddcc', 18)
        .box(0, 0.02, 0.26, 0.09, 0.14, 0.02, '#3c4a63')
        .box(0, 0.02, 0.38, 0.1, 0.006, 0.22, '#e6dcc4');
      k.tree(-0.4, 0.36, 1.2).tree(0.4, 0.34, 1.4).tree(0.38, -0.4, 1.1).tree(-0.4, -0.38, 1.5);
      return true;
    case 'lighthouse':
      base(k, 0.98, '#b9b4a8');
      for (let i = 0; i < 22; i++) {
        const a = i * 0.286,
          r = 0.4 + ((i * 7) % 5) * 0.012;
        if (Math.abs(a) < 0.45 || a > 5.9) continue;
        boulder(k, Math.sin(a) * r, 0.02, Math.cos(a) * r, 0.045 + ((i * 11) % 4) * 0.011, i);
      }
      // Tower on its plinth, five bands, a window in every second one, the door and its steps.
      turned(
        k,
        0,
        0,
        [
          [0.21, 0.02],
          [0.21, 0.05],
          [0.2, 0.06],
          [0.178, 0.06],
        ],
        '#a8a398',
        40,
      );
      turned(
        k,
        0,
        0,
        Array.from({ length: 11 }, (_, i) => [0.172 - 0.086 * (i / 10) ** 0.8, 0.06 + i * 0.12] as [number, number]),
        (y) => (Math.floor((y - 0.06) / 0.24) % 2 ? '#d8433b' : '#f7f5ef'),
        40,
      );
      for (const [y, a] of [
        [0.36, 0],
        [0.62, 2.1],
        [0.9, 4.2],
        [1.08, 0],
      ]) {
        const r = 0.172 - 0.086 * ((y + 0.02) / 1.2) ** 0.8 + 0.003;
        k.box(Math.sin(a) * r, y, Math.cos(a) * r, 0.036, 0.05, 0.012, '#e4ddcc', 0, a).box(
          Math.sin(a) * (r + 0.005),
          y + 0.006,
          Math.cos(a) * (r + 0.005),
          0.024,
          0.038,
          0.006,
          '#30455e',
          0.3,
          a,
        );
      }
      k.box(0, 0.06, 0.172, 0.08, 0.14, 0.02, '#e4ddcc').box(0, 0.06, 0.18, 0.058, 0.126, 0.008, '#30455e');
      for (let i = 0; i < 3; i++) k.box(0, 0.02, 0.235 - i * 0.014, 0.1, 0.013 * (i + 1), 0.05 - i * 0.012, '#c9c4b6');
      // Gallery on its brackets, lantern room, ribbed dome.
      turned(
        k,
        0,
        0,
        [
          [0.086, 1.24],
          [0.094, 1.258],
          [0.128, 1.275],
          [0.13, 1.288],
          [0.06, 1.288],
        ],
        '#3a4452',
        36,
      );
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        k.cyl(Math.sin(a) * 0.124, 1.288, Math.cos(a) * 0.124, 0.0018, 0.0018, 0.05, '#3a4452', 6);
        if (i % 3 === 0) k.box(Math.sin(a) * 0.066, 1.288, Math.cos(a) * 0.066, 0.005, 0.12, 0.005, '#3a4452', 0, a);
      }
      for (const y of [1.312, 1.336])
        k.add(new T.TorusGeometry(0.124, 0.0022, 8, 40).rotateX(Math.PI / 2).translate(0, y, 0), '#3a4452');
      k.cyl(0, 1.288, 0, 0.063, 0.063, 0.12, '#fff3c4', 28, 1);
      turned(
        k,
        0,
        0,
        [
          [0.074, 1.402],
          [0.082, 1.41],
          [0.07, 1.436],
          [0.042, 1.466],
          [0.012, 1.482],
          [0.012, 1.5],
          [0, 1.508],
        ],
        '#d8433b',
        32,
      );
      // The keeper's house.
      k.box(0.27, 0.02, 0.17, 0.25, 0.13, 0.22, '#fbf5e6').box(0.27, 0.02, 0.17, 0.258, 0.02, 0.228, '#a8a398');
      k.gable(0.27, 0.15, 0.17, 0.3, 0.09, 0.25, '#c25b40').box(0.33, 0.17, 0.1, 0.03, 0.09, 0.03, '#a8664a');
      k.box(0.27, 0.02, 0.281, 0.05, 0.1, 0.006, '#30455e');
      for (const x of [0.19, 0.35])
        k.box(x, 0.06, 0.281, 0.044, 0.05, 0.006, '#fffdf6').box(x, 0.065, 0.2835, 0.034, 0.04, 0.004, '#3d5166', 0.4);
      return true;
    case 'memorial': {
      base(k, 0.98, PAVE);
      // Two rings of paving, seven slabs carved with names around a flame, low hedges, cypresses.
      for (const [r, c] of [
        [0.45, '#9a9b96'],
        [0.38, '#87898a'],
        [0.17, '#a9aaa4'],
      ] as const)
        k.cyl(0, 0.02, 0, r, r, r > 0.4 ? 0.006 : r > 0.2 ? 0.009 : 0.013, c, 48);
      for (let i = 0; i < 16; i++) {
        const a = (i + 0.5) * (Math.PI / 8);
        k.box(Math.sin(a) * 0.275, 0.0293, Math.cos(a) * 0.275, 0.003, 0.0006, 0.2, '#707376', 0, a);
      }
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (0.62 + (i / 6) * 0.76),
          [s, c] = [Math.sin(a), Math.cos(a)],
          h = 0.3 + (i % 2) * 0.05,
          top: [number, number][] = [];
        for (let j = 0; j <= 10; j++) top.push([0.055 - j * 0.011, h + Math.sin((j / 10) * Math.PI) * 0.02]);
        const g = new T.ExtrudeGeometry(
          new T.Shape([new T.Vector2(-0.055, 0), new T.Vector2(0.055, 0), ...top.map((p) => new T.Vector2(...p))]),
          {
            ...{ depth: 0.024, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2 },
          },
        );
        g.translate(0, 0.04, -0.012);
        g.rotateY(a);
        g.translate(s * 0.36, 0, c * 0.36);
        k.add(g, '#2f343b').box(s * 0.36, 0.028, c * 0.36, 0.14, 0.016, 0.06, '#6b6f73', 0, a);
        // Lines of names, too small to read, on the side of the flame.
        for (let q = 0; q < 9; q++)
          k.box(
            s * 0.3443,
            0.1 + q * 0.021,
            c * 0.3443,
            0.076 - ((q * 5 + i) % 3) * 0.012,
            0.005,
            0.0012,
            '#b8a878',
            0,
            a,
          );
      }
      turned(
        k,
        0,
        0,
        [
          [0.13, 0.03],
          [0.128, 0.05],
          [0.1, 0.066],
          [0.05, 0.07],
          [0.046, 0.084],
          [0.062, 0.1],
          [0.052, 0.098],
          [0, 0.09],
        ],
        (y) => (y > 0.072 ? '#b8903e' : '#2f343b'),
        40,
      );
      for (const [r, h, c, x] of [
        [0.026, 0.1, '#ffb84a', 0],
        [0.016, 0.07, '#ffe29a', 0.006],
      ] as const)
        turned(
          k,
          x,
          0,
          [
            [r * 0.6, 0.095],
            [r, 0.095 + h * 0.22],
            [r * 0.6, 0.095 + h * 0.55],
            [r * 0.18, 0.095 + h * 0.85],
            [0, 0.095 + h],
          ],
          () => [c, 1],
          16,
        );
      // Two sprays of flowers.
      for (const [x, c] of [
        [0.05, '#e36a86'],
        [-0.06, '#f4f1e8'],
      ] as const) {
        k.box(x, 0.032, 0.17, 0.09, 0.006, 0.028, '#4f7f46');
        for (let i = 0; i < 9; i++)
          k.add(
            new T.SphereGeometry(0.007, 8, 6).translate(x - 0.036 + i * 0.009, 0.041, 0.17 + ((i % 3) - 1) * 0.008),
            c,
          );
      }
      for (const x of [-0.43, 0.43]) for (const z of [-0.4, 0.4]) cypress(k, x, z, 0.42);
      return true;
    }
  }
  return false;
}

/** A weathered stone: a lump with flat, uneven faces. */
export function boulder(k: Kit, x: number, y: number, z: number, r: number, i: number, c?: string) {
  const g = new T.IcosahedronGeometry(1, 1),
    p = g.attributes.position;
  for (let j = 0; j < p.count; j++) {
    const [a, b, c] = [p.getX(j), p.getY(j), p.getZ(j)],
      q = 1 + Math.sin(a * 3.1 + i) * 0.14 + Math.sin(b * 4.3 + i * 2) * 0.12 + Math.sin(c * 3.7 + i * 5) * 0.14;
    p.setXYZ(j, x + a * r * q * 1.15, y + Math.max(-0.2, b) * r * q * 0.75, z + c * r * q);
  }
  k.add(g, c ?? ['#8f8a80', '#a39d92', '#99948a'][i % 3]);
}
/** Mediterranean cypress: a tall flame of dark needles on a short trunk. */
export function cypress(k: Kit, x: number, z: number, h: number, y = 0.02) {
  k.cyl(x, y, z, 0.008, 0.007, h * 0.12, '#5f4934', 8);
  const rows = Array.from({ length: 19 }, (_, i) => {
    const a = (i / 18) * Math.PI * 2;
    return Array.from({ length: 13 }, (_, j) => {
      const t = j / 12,
        r =
          0.105 *
          h *
          Math.sin(Math.PI * Math.min(1, 0.09 + t ** 0.75 * 0.91)) ** 0.8 *
          (1 + Math.sin(a * 5 + j * 2.3 + x * 40) * 0.13);
      return [x + Math.sin(a + t) * r, y + h * (0.08 + t * 0.92), z + Math.cos(a + t) * r] as [number, number, number];
    });
  });
  skin(k, rows, (i, j) => ((i * 5 + j * 3) % 4 ? '#3f6b42' : '#4a7a49'));
}

/** Moving parts and street furniture that lives in the wind. */
export function motion(q: Kit, k: string): boolean {
  switch (k) {
    case 'wheel': {
      const { r, n } = WHEEL;
      for (const z of [-0.09, 0.09]) {
        const g = new T.TorusGeometry(r, 0.018, 5, 36);
        g.translate(0, 0, z);
        q.add(g, '#ffffff');
        const h = new T.TorusGeometry(r * 0.72, 0.009, 4, 30);
        h.translate(0, 0, z);
        q.add(h, '#dfe5e8');
      }
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.2832;
        for (const z of [-0.09, 0.09]) {
          const g = new T.BoxGeometry(0.012, r, 0.008);
          g.translate(0, r / 2, z);
          g.rotateZ(-a);
          q.add(g, '#dfe5e8');
        }
        q.box(Math.sin(a) * r, Math.cos(a) * r - 0.012, 0, 0.026, 0.026, 0.2, '#c9d0d4');
        // Bulbs along the rim.
        for (const e of [0.18, 0.5, 0.82]) {
          const b = ((i + e) / n) * 6.2832;
          q.box(Math.sin(b) * r, Math.cos(b) * r - 0.014, 0.105, 0.028, 0.028, 0.012, '#ffe08a', 1);
        }
      }
      return true;
    }
    case 'dome': {
      const g = new T.SphereGeometry(0.27, 18, 8, 0, 6.2832, 0, Math.PI / 2);
      q.add(g, '#e6ebee').box(0, 0.02, 0.17, 0.07, 0.2, 0.16, '#23314a');
      const t = new T.CylinderGeometry(0.03, 0.03, 0.24, 8);
      t.rotateX(0.9);
      t.translate(0, 0.21, 0.24);
      q.add(t, '#b8903e');
      return true;
    }
    case 'cloth':
      // One strip of a flag, hinged on its left edge, drawn on both sides.
      q.box(0, 0, 0.0165, 0.0016, 0.13, 0.034, '#ffffff');
      return true;
    case 'tractor': {
      // Bonnet with a rounded nose, glazed cab on four posts, big ribbed wheels behind, a harrow in tow.
      const wheel = (x: number, z: number, r: number, w: number) => {
        const t = new T.CylinderGeometry(r, r, w, 16);
        t.rotateZ(Math.PI / 2);
        t.translate(x, r, z);
        q.add(t, '#1d2024');
        const hub = new T.CylinderGeometry(r * 0.55, r * 0.55, w + 0.004, 12);
        hub.rotateZ(Math.PI / 2);
        hub.translate(x, r, z);
        q.add(hub, '#f2c84b');
      };
      const nose = new T.CylinderGeometry(0.031, 0.034, 0.13, 10);
      nose.rotateX(Math.PI / 2);
      nose.scale(1, 1.1, 1);
      nose.translate(0, 0.082, 0.055);
      q.add(nose, '#c93a30').box(0, 0.045, 0.045, 0.05, 0.03, 0.15, '#2b2f35');
      q.box(0, 0.066, 0.122, 0.044, 0.034, 0.006, '#2b2f35');
      for (const s of [-1, 1]) {
        q.box(s * 0.016, 0.09, 0.125, 0.012, 0.01, 0.004, '#fff3c4', 0.9);
        // Mudguards follow the wheels.
        const guard = new T.CylinderGeometry(0.064, 0.064, 0.03, 12, 1, false, -Math.PI / 2, Math.PI);
        guard.rotateZ(Math.PI / 2);
        guard.rotateX(-Math.PI / 2);
        guard.translate(s * 0.054, 0.056, -0.045);
        q.add(guard, '#c93a30');
        wheel(s * 0.06, -0.045, 0.056, 0.03);
        wheel(s * 0.044, 0.085, 0.033, 0.02);
        for (const z of [-0.082, 0.0]) q.box(s * 0.033, 0.1, z, 0.006, 0.08, 0.006, '#2b2f35');
      }
      q.box(0, 0.1, -0.041, 0.06, 0.074, 0.076, '#9cc3d6').box(0, 0.178, -0.041, 0.084, 0.01, 0.1, '#c93a30');
      q.cyl(0.026, 0.11, 0.07, 0.005, 0.005, 0.07, '#3a3f45', 6).cyl(
        0,
        0.188,
        -0.07,
        0.008,
        0.008,
        0.012,
        '#f2a23a',
        6,
        0.8,
      );
      q.box(0, 0.045, -0.13, 0.012, 0.01, 0.08, '#4a5156').box(0, 0.04, -0.175, 0.22, 0.012, 0.014, '#8a6a48');
      for (let i = 0; i < 7; i++) q.cyl(-0.1 + i * 0.033, 0, -0.175, 0.002, 0.005, 0.045, '#6f777d', 5);
      return true;
    }
  }
  return false;
}
/** Beam of the lighthouse: two opposite cones of light, brightest near the lamp. */
export function beam() {
  const g = new T.BufferGeometry(),
    p: number[] = [],
    c: number[] = [];
  for (const s of [-1, 1])
    for (const [a, b] of [
      [-0.55, 0.55],
      [-0.28, 0.28],
    ])
      for (const flat of [0, 1]) {
        const e = (v: number) => (flat ? [s * 9, v * 0.35, 0] : [s * 9, 0, v]);
        p.push(0, 0, 0, ...e(a), ...e(b));
        c.push(1, 1, 1, 0, 0, 0, 0, 0, 0);
      }
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  return new T.InstancedMesh(
    g,
    new T.MeshBasicMaterial({
      color: '#fff0b8',
      vertexColors: true,
      transparent: true,
      opacity: 0,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    }),
    12,
  );
}
/** Flags: where the pole stands on each public building, in local coordinates. */
export const POLES: Record<string, [number, number][]> = {
  hall: [
    [-0.8, 0.82],
    [0.8, 0.82],
  ],
  courthouse: [[0.82, 0.84]],
  police: [[0.42, 0.43]],
  fire: [[0.43, 0.43]],
  school: [[-0.43, 0.43]],
  hospital: [[-0.84, 0.86]],
  univ: [[0.84, 0.86]],
  barracks: [[-0.84, 0.86]],
  arch: [
    [-0.56, 0.84],
    [0.56, 0.84],
  ],
  stadium: [
    [-0.55, 0.92],
    [0.55, 0.92],
  ],
};
