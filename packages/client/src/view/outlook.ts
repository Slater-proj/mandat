/**
 * Two buildings for those who come to look at the land: the belvedere of a waterfall, round because the water may be on any
 * side of it, and the shelter where a walking trail starts.
 */
import * as T from 'three';
import type { Plot } from './estates.ts';
import { rod, turned } from './forge.ts';
import type { Kit } from './models.ts';

type P3 = [number, number, number];
const WOOD = '#a9825a',
  DARK = '#6d5138',
  STEEL = '#8b989f',
  IRON = '#39424a',
  STONE = '#a9a294',
  GLASS = '#6fa7bd',
  WHITE = '#eef1f2';
const around = (n: number, draw: (a: number, i: number) => void, from = 0) => {
  for (let i = 0; i < n; i++) draw(from + (i / n) * Math.PI * 2, i);
};
/** A pair of binoculars on its post, that looks away from the middle. */
function binoculars(k: Kit, x: number, y: number, z: number, a: number) {
  const [s, c] = [Math.sin(a), Math.cos(a)],
    to = (u: number, v: number): P3 => [x + s * u + c * v, y + 0.095 - u * 0.12, z + c * u - s * v];
  k.cyl(x, y, z, 0.013, 0.011, 0.006, IRON, 14).cyl(x, y + 0.006, z, 0.0055, 0.0045, 0.076, STEEL, 12);
  k.box(x, y + 0.08, z, 0.026, 0.018, 0.026, '#2f6f8f', 0, a);
  for (const v of [-0.0085, 0.0085]) {
    rod(k, to(-0.02, v), to(0.026, v), 0.0066, STEEL, 0.0084, 14);
    rod(k, to(0.0262, v), to(0.0268, v), 0.0072, '#1d2a33', 0.0072, 14);
  }
}
/** Round table, its chairs and a parasol. */
function table(k: Kit, x: number, y: number, z: number, c: string) {
  k.cyl(x, y, z, 0.016, 0.014, 0.004, IRON, 14)
    .cyl(x, y + 0.004, z, 0.003, 0.003, 0.165, WHITE, 8)
    .cyl(x, y + 0.05, z, 0.034, 0.034, 0.004, WHITE, 24);
  turned(
    k,
    x,
    z,
    [
      [0.092, y + 0.138],
      [0.09, y + 0.142],
      [0.045, y + 0.16],
      [0.002, y + 0.17],
    ],
    c,
    24,
  );
  around(
    3,
    (a) => {
      const [u, v] = [x + Math.sin(a) * 0.055, z + Math.cos(a) * 0.055];
      k.box(u, y + 0.03, v, 0.026, 0.004, 0.026, WOOD, 0, a).box(
        u + Math.sin(a) * 0.012,
        y + 0.034,
        v + Math.cos(a) * 0.012,
        0.026,
        0.032,
        0.004,
        WOOD,
        0,
        a,
      );
      for (const p of [-0.01, 0.01])
        for (const q of [-0.01, 0.01])
          k.box(
            u + Math.cos(a) * p + Math.sin(a) * q,
            y,
            v - Math.sin(a) * p + Math.cos(a) * q,
            0.003,
            0.03,
            0.003,
            IRON,
          );
    },
    x * 7 + z * 3,
  );
}
export function lookout(p: Plot) {
  const { k } = p,
    X = 0,
    Z = -0.34,
    R = 0.47,
    floor = 0.05,
    roof = 0.3,
    c = p.pick(['#c4562b', '#2a6f97', '#2f7d57', '#d9a53a']),
    at = (a: number, r: number, y: number): P3 => [X + Math.sin(a) * r, y, Z + Math.cos(a) * r],
    ring = (r: number, y: number, t: number, col: string) => {
      const g = new T.TorusGeometry(r, t, 8, 72);
      g.rotateX(Math.PI / 2);
      g.translate(X, y, Z);
      g.userData.round = true;
      k.add(g, col);
    };
  p.ground('#cfcabb');
  p.park(0, 0.75, 1.42, 0.38).open();
  // Plinth of rough stone, floor, glass room between slim posts.
  turned(
    k,
    X,
    Z,
    [
      [R + 0.1, 0.015],
      [R + 0.085, 0.04],
      [R + 0.05, floor],
      [0.001, floor],
    ],
    STONE,
    64,
  );
  k.cyl(X, floor, Z, R, R, roof - floor, GLASS, 64, 0.35);
  around(24, (a) => rod(k, at(a, R + 0.006, floor), at(a, R + 0.006, roof), 0.0045, WHITE, 0.0045, 8));
  for (const y of [floor + 0.006, floor + 0.15]) ring(R + 0.004, y, 0.005, WHITE);
  // Door towards the car park, under a small porch.
  k.box(X, floor - 0.03, Z + R + 0.05, 0.24, 0.03, 0.14, STONE)
    .box(X, 0.015, Z + R + 0.135, 0.28, 0.018, 0.05, STONE)
    .box(X, floor, Z + R + 0.006, 0.13, 0.17, 0.02, IRON)
    .box(X - 0.031, floor + 0.006, Z + R + 0.0175, 0.055, 0.155, 0.003, GLASS, 0.4)
    .box(X + 0.031, floor + 0.006, Z + R + 0.0175, 0.055, 0.155, 0.003, GLASS, 0.4)
    .box(X, floor + 0.185, Z + R + 0.07, 0.24, 0.01, 0.15, c);
  for (const s of [-0.1, 0.1]) k.box(X + s, floor, Z + R + 0.128, 0.009, 0.186, 0.009, IRON);
  // Terrace on the roof, a boarded floor inside a white edge.
  turned(
    k,
    X,
    Z,
    [
      [R + 0.02, roof - 0.004],
      [R + 0.1, roof + 0.006],
      [R + 0.108, roof + 0.03],
      [R + 0.085, roof + 0.036],
      [0.001, roof + 0.036],
    ],
    WHITE,
    72,
  );
  const deck = roof + 0.036;
  k.cyl(X, deck, Z, R + 0.075, R + 0.075, 0.003, WOOD, 72);
  around(36, (a) => {
    const g = new T.BoxGeometry(0.0022, 0.0008, R - 0.12);
    g.rotateY(a);
    g.translate(X + Math.sin(a) * (R * 0.5 + 0.13), deck + 0.0034, Z + Math.cos(a) * (R * 0.5 + 0.13));
    k.add(g, DARK);
  });
  around(30, (a) => rod(k, at(a, R + 0.07, deck), at(a, R + 0.07, deck + 0.078), 0.0026, IRON, 0.0026, 6));
  ring(R + 0.07, deck + 0.08, 0.004, WOOD);
  for (const y of [0.018, 0.036, 0.054]) ring(R + 0.07, deck + y, 0.0013, STEEL);
  // Tea room in the middle, with the stairs that come up through it.
  k.cyl(X, deck, Z, 0.15, 0.15, 0.13, '#e9dfcb', 40).cyl(X, deck + 0.045, Z, 0.1515, 0.1515, 0.055, GLASS, 40, 0.5);
  around(12, (a) => rod(k, at(a, 0.152, deck), at(a, 0.152, deck + 0.13), 0.003, WHITE, 0.003, 6));
  k.box(X, deck, Z + 0.149, 0.062, 0.118, 0.008, IRON).box(X, deck + 0.004, Z + 0.1535, 0.05, 0.108, 0.002, GLASS, 0.4);
  turned(
    k,
    X,
    Z,
    [
      [0.15, deck + 0.128],
      [0.2, deck + 0.132],
      [0.2, deck + 0.14],
      [0.12, deck + 0.172],
      [0.02, deck + 0.192],
      [0.001, deck + 0.194],
    ],
    c,
    48,
  );
  k.cyl(X, deck + 0.19, Z, 0.0045, 0.003, 0.16, WHITE, 8).box(X + 0.036, deck + 0.29, Z, 0.068, 0.045, 0.002, c);
  around(6, (a) => binoculars(k, ...at(a, R + 0.025, deck + 0.003), a), 0.4);
  around(
    5,
    (a, i) => table(k, X + Math.sin(a) * 0.31, deck + 0.003, Z + Math.cos(a) * 0.31, i % 2 ? '#f2f0ea' : c),
    0.75,
  );
  // Garden around, a board with the story of the water, lamps along the way in.
  for (const [x, z, s] of [
    [-0.82, -0.82, 0.8],
    [0.82, -0.84, 0.7],
    [-0.84, 0.12, 0.55],
    [0.85, 0.16, 0.5],
  ] as const)
    k.tree(x, z, s, p.pick(['#5b9a4a', '#6da552', '#4f8a50']));
  for (const s of [-1, 1]) {
    k.lantern(s * 0.24, 0.36, 0.17);
    k.bench(s * 0.62, 0.3, Math.PI);
  }
  k.box(-0.4, 0.02, 0.36, 0.008, 0.1, 0.008, WOOD).box(-0.3, 0.02, 0.36, 0.008, 0.1, 0.008, WOOD);
  k.box(-0.35, 0.065, 0.36, 0.13, 0.07, 0.006, WOOD).box(-0.35, 0.071, 0.3645, 0.118, 0.058, 0.002, '#e9e4d3');
  k.box(-0.375, 0.083, 0.3658, 0.05, 0.034, 0.001, GLASS).box(-0.35, 0.137, 0.36, 0.15, 0.006, 0.03, DARK);
  for (let i = 0; i < 4; i++) k.box(-0.32, 0.112 - i * 0.009, 0.3658, 0.04, 0.003, 0.001, '#5a5348');
}
export function trailhead(p: Plot) {
  const { k } = p,
    c = p.pick(['#7d8a5a', '#8a5a44', '#5f7180']);
  p.ground('#b7a27c');
  // Shelter of timber: four posts on stones, a table under the roof.
  const [x, z, w, d] = [-0.17, -0.2, 0.38, 0.3];
  for (const s of [-1, 1])
    for (const e of [-1, 1]) {
      const [a, b] = [x + (s * w) / 2, z + (e * d) / 2];
      k.box(a, 0.015, b, 0.034, 0.016, 0.034, STONE).box(a, 0.031, b, 0.016, 0.179, 0.016, WOOD);
      rod(k, [a, 0.15, b], [a - s * 0.055, 0.205, b], 0.0045, DARK, 0.0045, 6);
    }
  for (const e of [-1, 1]) k.box(x, 0.206, z + (e * d) / 2, w + 0.06, 0.016, 0.016, WOOD);
  k.gable(x, 0.22, z, w + 0.09, 0.11, d + 0.1, c, true);
  k.box(x, 0.066, z, 0.2, 0.007, 0.07, WOOD);
  for (const s of [-1, 1]) {
    k.box(x + s * 0.07, 0.02, z, 0.008, 0.048, 0.055, DARK).box(x + s * 0.07, 0.034, z, 0.01, 0.006, 0.165, DARK);
    k.box(x, 0.043, z + s * 0.07, 0.2, 0.006, 0.03, WOOD);
    k.box(x + s * 0.07, 0.02, z + 0.07, 0.008, 0.023, 0.008, DARK).box(
      x + s * 0.07,
      0.02,
      z - 0.07,
      0.008,
      0.023,
      0.008,
      DARK,
    );
  }
  // Map of the walks under its own little roof.
  const bx = 0.24;
  for (const s of [-1, 1]) k.box(bx + s * 0.088, 0.015, 0.08, 0.012, 0.175, 0.012, WOOD);
  k.box(bx, 0.066, 0.08, 0.168, 0.105, 0.008, WOOD).box(bx, 0.072, 0.0855, 0.155, 0.093, 0.002, '#dfe6cc');
  k.box(bx - 0.03, 0.1, 0.0868, 0.05, 0.034, 0.001, '#8fb574').box(bx + 0.03, 0.082, 0.0868, 0.04, 0.026, 0.001, GLASS);
  for (const [u, v, l, a] of [
    [-0.045, 0.088, 0.05, 0.5],
    [-0.005, 0.106, 0.04, -0.2],
    [0.03, 0.12, 0.045, 0.4],
  ] as const) {
    const g = new T.BoxGeometry(l, 0.003, 0.001);
    g.rotateZ(a);
    g.translate(bx + u, v + 0.012, 0.0875);
    k.add(g, '#d8433b');
  }
  k.gable(bx, 0.188, 0.08, 0.23, 0.036, 0.075, c, true);
  // Racks for those who came by bicycle, a bin, a boulder, and what grows by itself.
  for (let i = 0; i < 4; i++) {
    const X = 0.14 + i * 0.058;
    rod(k, [X, 0.016, -0.26], [X, 0.075, -0.26], 0.0032, STEEL, 0.0032, 8);
    rod(k, [X, 0.016, -0.2], [X, 0.075, -0.2], 0.0032, STEEL, 0.0032, 8);
    rod(k, [X, 0.074, -0.262], [X, 0.074, -0.198], 0.0032, STEEL, 0.0032, 8);
  }
  k.cyl(0.4, 0.015, 0.1, 0.015, 0.018, 0.05, '#4e6a4a', 16).cyl(0.4, 0.065, 0.1, 0.0195, 0.0195, 0.004, IRON, 16);
  k.bench(-0.2, 0.2, Math.PI * 0.94);
  k.tree(-0.4, 0.38, 0.42, p.pick(['#5b9a4a', '#6da552'])).tree(0.41, -0.41, 0.5, '#4f8a50');
}
export const OUTLOOK_PLANS: Record<string, (p: Plot) => void> = { lookout, trail: trailhead };
