/**
 * What people keep outside: tables and parasols, swings, trampolines, greenhouses, vegetable patches, wells, washing,
 * letterboxes, pools. Drawn once per kind and colour, at the origin, ground at y = 0, then copied into the gardens.
 */

import * as T from 'three';
import { type P2, type P3, rod, skin, soft, thrift, turned } from './forge.ts';
import { Kit } from './models.ts';
import { flap } from './sculpt.ts';
import { WARES, WARES_ROOM } from './wares.ts';

const WOOD = '#9a7650',
  IRON = '#4a5258',
  PALE = '#f4f1ea',
  LEAF = ['#5b8f3f', '#6b9c46', '#7dab52'],
  BLOOMS = ['#e36a86', '#f2c84b', '#b06fc4', '#f4f1ea', '#e8733c'];
const jitter = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};
/** Stretched canvas on eight ribs: hollow edges between them, seen from below too. */
function canopy(k: Kit, x: number, y: number, z: number, r: number, h: number, a: string, b = PALE) {
  for (const inner of [false, true]) {
    const rows = Array.from({ length: 17 }, (_, i) => {
      const t = ((inner ? 16 - i : i) / 16) * Math.PI * 2,
        rib = i % 2 === 0,
        R = r * (rib ? 1 : 0.955);
      return [
        [0, h],
        [0.45, h * 0.66],
        [1, rib ? 0 : h * 0.05],
        [1, -h * 0.16],
      ].map(([q, u]) => [x + Math.sin(t) * R * q, y + u - (inner ? 0.0012 : 0), z + Math.cos(t) * R * q] as P3);
    });
    skin(k, rows, (i) => (((inner ? 15 - i : i) >> 1) % 2 ? b : a));
  }
}
const chair = (k: Kit, x: number, z: number, a: number, c: string) => {
  const [s, q] = [Math.sin(a), Math.cos(a)],
    at = (u: number, y: number, v: number): P3 => [x + u * q + v * s, y, z - u * s + v * q];
  k.box(x, 0.031, z, 0.032, 0.003, 0.032, c, 0, a);
  const back = at(0, 0, -0.0165);
  k.box(back[0], 0.045, back[2], 0.032, 0.02, 0.0028, c, 0, a);
  for (const u of [-1, 1]) {
    rod(k, at(u * 0.0145, 0, -0.016), at(u * 0.0145, 0.064, -0.0165), 0.0014, IRON, 0.0014, 6);
    rod(k, at(u * 0.0145, 0, 0.0145), at(u * 0.0145, 0.031, 0.0135), 0.0014, IRON, 0.0014, 6);
  }
};
const DRAW = {
  /** Round table, chairs around it, a parasol through the middle. */
  table(k: Kit, c: string) {
    turned(
      k,
      0,
      0,
      [
        [0.042, 0.049],
        [0.043, 0.051],
        [0.042, 0.0535],
        [0, 0.0535],
      ],
      PALE,
      20,
    );
    turned(
      k,
      0,
      0,
      [
        [0.022, 0],
        [0.019, 0.004],
        [0.004, 0.007],
        [0.004, 0.05],
      ],
      IRON,
      14,
    );
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI / 2) + 0.5;
      chair(k, Math.sin(a) * 0.062, Math.cos(a) * 0.062, a + Math.PI, c);
    }
    rod(k, [0, 0.05, 0], [0, 0.172, 0], 0.0022, WOOD, 0.0022, 8);
    canopy(k, 0, 0.146, 0, 0.088, 0.026, c);
  },
  /** The same without its parasol, for terraces and roofs. */
  bistro(k: Kit, c: string) {
    turned(
      k,
      0,
      0,
      [
        [0.03, 0.049],
        [0.031, 0.051],
        [0.03, 0.053],
        [0, 0.053],
      ],
      PALE,
      18,
    );
    turned(
      k,
      0,
      0,
      [
        [0.018, 0],
        [0.016, 0.003],
        [0.0035, 0.006],
        [0.0035, 0.05],
      ],
      IRON,
      12,
    );
    for (const a of [0.4, 0.4 + Math.PI]) chair(k, Math.sin(a) * 0.052, Math.cos(a) * 0.052, a + Math.PI, c);
  },
  trampoline(k: Kit, c: string) {
    turned(
      k,
      0,
      0,
      [
        [0.078, 0.0525],
        [0.078, 0.0535],
        [0, 0.0515],
      ],
      '#22272d',
      28,
    );
    turned(
      k,
      0,
      0,
      [
        [0.103, 0.047],
        [0.105, 0.052],
        [0.1, 0.0565],
        [0.082, 0.0565],
        [0.077, 0.052],
        [0.082, 0.047],
      ],
      c,
      28,
    );
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2,
        [s, q] = [Math.sin(a), Math.cos(a)];
      rod(k, [s * 0.1, 0, q * 0.1], [s * 0.1, 0.05, q * 0.1], 0.0024, '#aab2b8', 0.0024, 8);
      rod(k, [s * 0.107, 0.03, q * 0.107], [s * 0.107, 0.175, q * 0.107], 0.0022, '#3a4248', 0.0022, 8);
    }
    for (const y of [0.172])
      k.add(new T.TorusGeometry(0.107, 0.0016, 6, 28).rotateX(Math.PI / 2).translate(0, y, 0), '#3a4248');
  },
  /** Panes on a white frame, tomatoes inside. */
  greenhouse(k: Kit) {
    const [w, h, r, l] = [0.075, 0.07, 0.115, 0.1],
      side: P2[] = [
        [-w, 0],
        [-w, h],
        [0, r],
        [w, h],
        [w, 0],
      ];
    k.box(0, 0, 0, w * 2 + 0.006, 0.012, l * 2 + 0.006, '#b7b0a2');
    for (let i = 0; i < 4; i++)
      skin(
        k,
        [
          [
            [side[i][0], side[i][1], l],
            [side[i][0], side[i][1], -l],
          ],
          [
            [side[i + 1][0], side[i + 1][1], l],
            [side[i + 1][0], side[i + 1][1], -l],
          ],
        ],
        () => ['#cfe6ea', 0.08],
      );
    for (const z of [-l, l]) {
      const g = new T.ShapeGeometry(new T.Shape(side.map(([x, y]) => new T.Vector2(x, y))));
      if (z < 0) g.rotateY(Math.PI);
      k.add(g.translate(0, 0, z), '#c4dfe4', 0.08);
    }
    for (let j = 0; j <= 4; j++) {
      const z = -l + (j * l) / 2;
      for (let i = 0; i < 4; i++)
        rod(k, [side[i][0], side[i][1], z], [side[i + 1][0], side[i + 1][1], z], 0.0018, PALE, 0.0018, 5);
    }
    for (const [x, y] of side.slice(1, 4)) rod(k, [x, y, -l], [x, y, l], 0.0018, PALE, 0.0018, 5);
    k.box(0, 0.006, l + 0.0015, 0.044, 0.086, 0.002, PALE).box(0, 0.01, l + 0.0025, 0.036, 0.078, 0.002, '#a9cdd4');
  },
  /** Four beds edged with boards: lettuces, cabbages, beans on their canes, earth just turned. */
  patch(k: Kit) {
    for (let i = 0; i < 4; i++) {
      const z = -0.1 + i * 0.066;
      k.box(0, 0, z, 0.2, 0.012, 0.044, WOOD).box(0, 0.002, z, 0.193, 0.0125, 0.038, '#5d4632');
      if (i === 3) continue;
      for (let j = 0; j < 8; j++) {
        const x = -0.083 + j * 0.0237,
          q = jitter(i * 9 + j);
        if (i === 1) {
          rod(k, [x, 0.012, z], [x * 0.98, 0.075, z], 0.0009, '#c9a878', 0.0009, 5);
          k.add(
            new T.SphereGeometry(1, 7, 5).scale(0.0085, 0.026 + q * 0.006, 0.0085).translate(x, 0.042, z),
            LEAF[j % 3],
          );
        } else
          k.add(
            new T.SphereGeometry(1, 7, 4).scale(0.0098, 0.0075 + q * 0.002, 0.0098).translate(x, 0.0165, z),
            i ? '#8fb86a' : LEAF[(j + 1) % 3],
          );
      }
    }
  },
  /** A well under its little roof, flowers at its foot. */
  well(k: Kit) {
    const stone = (y: number, a: number) =>
      Math.floor(a * 3.2 + Math.floor(y * 90) * 0.5) % 2 ? '#a9a294' : '#99917f';
    turned(
      k,
      0,
      0,
      [
        [0.042, 0],
        [0.0415, 0.012],
        [0.0415, 0.024],
        [0.041, 0.036],
        [0.041, 0.046],
        [0.044, 0.048],
        [0.044, 0.055],
        [0.031, 0.055],
        [0.031, 0.03],
      ],
      stone,
      24,
    );
    turned(
      k,
      0,
      0,
      [
        [0.031, 0.031],
        [0, 0.031],
      ],
      '#2f5f72',
      24,
    );
    for (const s of [-1, 1]) rod(k, [s * 0.038, 0.05, 0], [s * 0.038, 0.125, 0], 0.0032, WOOD, 0.0032, 8);
    rod(k, [-0.044, 0.1, 0], [0.05, 0.1, 0], 0.0036, '#7a5a40', 0.0036, 10);
    rod(k, [0.05, 0.1, 0], [0.05, 0.088, 0.006], 0.0014, IRON, 0.0014, 6);
    rod(k, [0.004, 0.1, 0], [0.004, 0.07, 0], 0.0008, '#c9b48a', 0.0008, 5);
    k.cyl(0.004, 0.056, 0, 0.0085, 0.0105, 0.016, '#8a949a', 14);
    k.gable(0, 0.122, 0, 0.1, 0.034, 0.105, '#8d5a40', true);
    flowers(k, 0.075, 7, 1);
  },
  /** A bed of flowers in a ring of stones. */
  flowers(k: Kit) {
    flowers(k, 0.03, 9, 4);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      k.add(
        new T.SphereGeometry(0.0095, 7, 5).scale(1.1, 0.7, 1).translate(Math.sin(a) * 0.05, 0.003, Math.cos(a) * 0.05),
        i % 2 ? '#b8b2a4' : '#a39d90',
      );
    }
  },
  /** A frame of tubes, two seats on their ropes. */
  swing(k: Kit, c: string) {
    for (const x of [-0.075, 0.075])
      for (const z of [-0.042, 0.042]) rod(k, [x * 1.12, 0, z], [x, 0.15, 0], 0.0032, c, 0.0032, 8);
    rod(k, [-0.08, 0.15, 0], [0.08, 0.15, 0], 0.0034, c, 0.0034, 8);
    for (const x of [-0.034, 0.034]) {
      const z = x > 0 ? 0.012 : -0.004;
      for (const u of [-0.012, 0.012]) rod(k, [x + u, 0.15, 0], [x + u, 0.036, z], 0.0006, '#d8cdb4', 0.0006, 4);
      soft(k, x, 0.033, z, 0.031, 0.0035, 0.013, '#5a4632', 0.001);
    }
  },
  /** Washing on its lines: shirts, sheets, trousers, none quite straight. */
  laundry(k: Kit) {
    for (const z of [-0.13, 0.13]) {
      rod(k, [0, 0, z], [0, 0.128, z], 0.003, WOOD, 0.003, 8);
      rod(k, [-0.034, 0.122, z], [0.034, 0.122, z], 0.0024, WOOD, 0.0024, 6);
    }
    for (const x of [-0.03, 0.03]) {
      rod(k, [x, 0.122, -0.13], [x, 0.122, 0.13], 0.0006, '#e4ddcc', 0.0006, 4);
      let z = -0.115,
        i = 0;
      while (z < 0.08) {
        const n = jitter(i * 7 + x * 90),
          w = 0.03 + n * 0.038,
          h = 0.045 + jitter(i + 3) * 0.028,
          c = [PALE, '#d8433b', '#6f9bb0', '#e8c04a', '#dfe6ea', '#7a9a6a'][Math.floor(jitter(i * 5 + x * 31) * 6)];
        for (const side of [1, -1]) {
          const rows: P3[][] = [];
          for (let u = 0; u <= 5; u++)
            rows.push(
              [0, 0.5, 1].map((v) => [
                x + Math.sin(u * 1.7 + i) * 0.0042 * v + side * 0.0004,
                0.1222 - h * v,
                z + (side > 0 ? 5 - u : u) * (w / 5),
              ]),
            );
          skin(k, rows, () => c);
        }
        z += w + 0.008;
        i++;
      }
    }
  },
  letterbox(k: Kit, c: string) {
    k.box(0, 0, 0, 0.007, 0.066, 0.007, WOOD);
    soft(k, 0, 0.066, 0, 0.022, 0.02, 0.03, c, 0.005);
    k.box(0, 0.078, 0.0152, 0.014, 0.0022, 0.0008, '#22272b');
  },
  /** Kidney-shaped pool with its stone rim and its ladder. */
  pool(k: Kit) {
    const edge = (a: number, q: number): P2 => {
      const r = (0.074 + Math.cos(a * 2) * 0.012 + Math.cos(a) * 0.006) * 1 + q;
      return [Math.sin(a) * (r + 0.026), Math.cos(a) * (r - 0.006)];
    };
    const rows = (q: [number, number][]) =>
      Array.from({ length: 33 }, (_, i) => {
        const a = (i / 32) * Math.PI * 2;
        return q.map(([d, y]) => {
          const [x, z] = edge(a, d);
          return [x, y, z] as P3;
        });
      });
    skin(
      k,
      rows([
        [0.012, 0],
        [0.012, 0.007],
        [0, 0.007],
        [0, 0.002],
      ]),
      () => '#e9e2d2',
    );
    const g = new T.ShapeGeometry(
      new T.Shape(
        Array.from(
          { length: 32 },
          (_, i) => new T.Vector2(edge((i / 32) * Math.PI * 2, 0)[0], -edge((i / 32) * Math.PI * 2, 0)[1]),
        ),
      ),
    );
    k.add(g.rotateX(-Math.PI / 2).translate(0, 0.0035, 0), '#4fb3d0', -11);
    for (const z of [-0.008, 0.008]) {
      rod(k, [0.098, 0.004, z], [0.098, 0.027, z], 0.0013, '#c3cace', 0.0013, 6);
      rod(k, [0.098, 0.027, z], [0.112, 0.027, z], 0.0013, '#c3cace', 0.0013, 6);
      rod(k, [0.112, 0.027, z], [0.114, 0.003, z], 0.0013, '#c3cace', 0.0013, 6);
    }
  },
  /** Plants of all heights along a wall, a third of a cell long. */
  border(k: Kit) {
    k.box(0, 0, 0, 0.32, 0.004, 0.044, '#6b5138');
    // Lower than the bonnet of a car: whoever parks beside it may lean over.
    // Clumps that run into each other: a low cushion, blades that lean out of it, heads of flowers above.
    for (let i = 0; i < 9; i++) {
      const q = jitter(i * 3 + 1),
        x = -0.124 + i * 0.031 + (jitter(i + 9) - 0.5) * 0.016,
        z = (jitter(i + 40) - 0.5) * 0.014,
        h = 0.02 + q * 0.021,
        leaf = LEAF[i % 3];
      k.add(new T.SphereGeometry(1, 7, 4).scale(0.029 + q * 0.006, h * 0.3, 0.021).translate(x, h * 0.16, z), leaf);
      for (let j = 0; j < 7; j++) {
        const a = j * 0.9 + i * 1.7,
          [s, c] = [Math.sin(a), Math.cos(a)],
          out = 0.011 + 0.007 * jitter(i * 7 + j),
          top = h * (0.8 + 0.35 * jitter(i * 5 + j)),
          w = 0.0032;
        flap(
          k,
          [
            [x - c * w, h * 0.2, z + s * w],
            [x + c * w, h * 0.2, z - s * w],
            [x + s * out, top, z + c * out * 0.9],
          ],
          leaf,
        );
        if (i % 4 !== 3 && j % 2 === 0)
          k.add(
            new T.OctahedronGeometry(0.0048).scale(1, 0.7, 1).translate(x + s * out, top + 0.002, z + c * out * 0.9),
            BLOOMS[(i * 2) % 5],
          );
      }
    }
  },
  /** A bunch of flowers left on the ground, or on a grave. */
  posy(k: Kit, c: string) {
    k.cyl(0, 0, 0, 0.006, 0.0075, 0.013, '#a8674a', 10);
    for (let j = 0; j < 5; j++) {
      const a = j * 1.257,
        r = j ? 0.0075 : 0;
      k.add(new T.OctahedronGeometry(0.0064).translate(Math.sin(a) * r, 0.018 + (j ? 0 : 0.004), Math.cos(a) * r), c);
    }
    k.add(new T.SphereGeometry(1, 7, 4).scale(0.0105, 0.004, 0.0105).translate(0, 0.0135, 0), LEAF[0]);
  },
  /** A trestle of the garden centre, with its pots in rows. */
  tray(k: Kit, c: string) {
    k.box(0, 0.026, 0, 0.07, 0.004, 0.13, WOOD);
    for (const x of [-0.03, 0.03]) for (const z of [-0.058, 0.058]) k.box(x, 0, z, 0.005, 0.026, 0.005, WOOD);
    for (let i = 0; i < 15; i++) {
      const [x, z] = [((i % 3) - 1) * 0.021, ((i / 3) | 0) * 0.025 - 0.05];
      k.cyl(x, 0.03, z, 0.0055, 0.0075, 0.01, '#a8674a', 6);
      k.add(new T.SphereGeometry(1, 6, 3).scale(0.009, 0.0085, 0.009).translate(x, 0.045, z), LEAF[i % 3]);
      k.add(new T.OctahedronGeometry(0.006).translate(x, 0.0535, z), c);
    }
  },
  /** A child's slide: ladder, platform, chute with its edges. */
  slide(k: Kit, c: string) {
    const top = 0.09;
    for (const x of [-0.017, 0.017]) {
      rod(k, [x, 0, -0.1], [x, top + 0.042, -0.068], 0.0022, IRON, 0.0022, 7);
      rod(k, [x, 0, -0.035], [x, top + 0.042, -0.035], 0.0022, IRON, 0.0022, 7);
      rod(k, [x, top + 0.04, -0.068], [x, top + 0.04, -0.035], 0.0018, IRON, 0.0018, 6);
    }
    for (let i = 1; i < 6; i++) {
      const u = i / 6;
      rod(k, [-0.017, top * u, -0.1 + 0.024 * u], [0.017, top * u, -0.1 + 0.024 * u], 0.0018, IRON, 0.0018, 6);
    }
    k.box(0, top - 0.004, -0.053, 0.038, 0.005, 0.04, c);
    // The chute eases out at the bottom.
    const line = Array.from({ length: 11 }, (_, i): P2 => {
      const u = i / 10;
      return [-0.035 + 0.15 * u, 0.012 + (top - 0.012) * (1 - u) ** 1.35];
    });
    const section: P2[] = [
      [-0.0195, 0.013],
      [-0.017, 0.013],
      [-0.016, 0.0015],
      [0.016, 0.0015],
      [0.017, 0.013],
      [0.0195, 0.013],
      [0.0185, -0.002],
      [-0.0185, -0.002],
      [-0.0195, 0.013],
    ];
    skin(
      k,
      line.map(([z, y]) => section.map(([x, h]): P3 => [x, y + h, z])),
      () => c,
    );
    rod(k, [0, 0, 0.06], [0, 0.034, 0.06], 0.002, IRON, 0.002, 6);
  },
  /** Bucket, spade and a castle in the sand. */
  toys(k: Kit, c: string) {
    k.cyl(-0.03, 0, 0, 0.0085, 0.011, 0.018, c, 14);
    k.add(new T.TorusGeometry(0.0105, 0.0008, 5, 12, Math.PI).translate(-0.03, 0.018, 0), PALE);
    k.cyl(0.03, 0, 0.012, 0.015, 0.0125, 0.016, '#d9c08c', 14).cyl(
      0.03,
      0.016,
      0.012,
      0.0085,
      0.006,
      0.011,
      '#d9c08c',
      12,
    );
    rod(k, [0, 0.003, 0.03], [0.022, 0.003, 0.042], 0.0014, '#3b7a9e', 0.0014, 6);
    soft(k, -0.006, 0.001, 0.027, 0.011, 0.003, 0.012, '#3b7a9e', 0.0012);
  },
  ...WARES,
} satisfies Record<string, (k: Kit, c: string) => void>;
function flowers(k: Kit, r: number, n: number, rings: number) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4,
      R = rings > 1 ? r * Math.sqrt((i + 0.5) / n) * 1.2 : r * (0.82 + jitter(i) * 0.3),
      [x, z, h] = [Math.sin(a) * R, Math.cos(a) * R, 0.012 + jitter(i + 5) * 0.01];
    k.add(new T.SphereGeometry(1, 6, 4).scale(0.0095, h * 0.6, 0.0095).translate(x, h * 0.5, z), LEAF[i % 3]);
    for (let j = 0; j < 3; j++)
      k.add(
        new T.OctahedronGeometry(0.004).translate(
          x + Math.sin(j * 2.1 + i) * 0.006,
          h + 0.002 * j,
          z + Math.cos(j * 2.1 + i) * 0.006,
        ),
        BLOOMS[(i * 3 + (j >> 1)) % 5],
      );
  }
}
export type Outdoor = keyof typeof DRAW;
/** Half the width and half the depth each one needs, with room to walk around it. */
export const ROOM: Record<Outdoor, readonly [number, number]> = {
  table: [0.095, 0.095],
  bistro: [0.05, 0.075],
  trampoline: [0.115, 0.115],
  greenhouse: [0.085, 0.11],
  patch: [0.105, 0.125],
  well: [0.085, 0.085],
  flowers: [0.062, 0.062],
  swing: [0.09, 0.055],
  laundry: [0.045, 0.14],
  letterbox: [0.015, 0.02],
  pool: [0.12, 0.085],
  border: [0.16, 0.025],
  posy: [0.012, 0.012],
  tray: [0.036, 0.066],
  slide: [0.022, 0.12],
  toys: [0.05, 0.05],
  ...WARES_ROOM,
};
const made = new Map<string, Kit>();
/** One thing for the garden, ready to be copied. */
/** Without the faces turned to the ground: they are small things that stand on it, and nobody looks from below. */
function seen(k: Kit): Kit {
  const o = new Kit();
  for (let i = 0; i < k.p.length; i += 9) {
    if (k.n[i + 1] < -0.9 && k.n[i + 4] < -0.9 && k.n[i + 7] < -0.9) continue;
    for (let j = i; j < i + 9; j++) {
      o.p.push(k.p[j]);
      o.n.push(k.n[j]);
      o.c.push(k.c[j]);
      o.w.push(k.w[j]);
    }
    for (let j = i / 3; j < i / 3 + 3; j++) o.g.push(k.g[j]);
  }
  return o;
}
export function outdoor(kind: Outdoor, c = '#c8433a'): Kit {
  const key = `${kind} ${c}`;
  let k = made.get(key);
  if (!k) {
    k = new Kit();
    const q = k;
    thrift(() => DRAW[kind](q, c));
    k = seen(k);
    made.set(key, k);
  }
  return k;
}

/** The same, laid down inside another model. */
export function lay(k: Kit, kind: Outdoor, x: number, y: number, z: number, c?: string, ry = 0, size = 1) {
  const q = outdoor(kind, c),
    [C, S] = [Math.cos(ry), Math.sin(ry)];
  for (let i = 0; i < q.p.length; i += 3) {
    const [a, b, d] = [q.p[i] * size, q.p[i + 1] * size, q.p[i + 2] * size];
    k.p.push(x + a * C + d * S, y + b, z - a * S + d * C);
    k.n.push(q.n[i] * C + q.n[i + 2] * S, q.n[i + 1], q.n[i + 2] * C - q.n[i] * S);
    k.c.push(q.c[i], q.c[i + 1], q.c[i + 2]);
    k.g.push(q.g[i / 3]);
    k.w.push(...k.held);
  }
}
