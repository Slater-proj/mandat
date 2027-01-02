/** Bicycles and motorbikes at their true size: a cell is fourteen metres. Whoever rides them is drawn by crowd.ts. */
import * as T from 'three';
import { type P3, pin, rod, shell, skin, soft, thrift } from './forge.ts';
import { Kit } from './models.ts';
import { CRANK } from './mount.ts';

type P = readonly [number, number, number];
const PAINTED = '#ffffff',
  BLACK = '#1b1e22',
  DARK = '#2c3036',
  STEEL = '#a9afb5',
  CHROME = '#c9ced3',
  LEATHER = '#23211f',
  /** Models are drawn in metres, a cell being fourteen of them. */
  M = 1 / 14;

/** A round tube from `a` to `b`. */
const tube = (k: Kit, a: P, b: P, r: number, c: string, r2 = r, seg = 8) =>
  rod(k, [...a], [...b], r, c, r2, light ? Math.min(seg, 4) : seg);
/** A ring standing on edge in the axis of the machine: tyres, rims, discs, mudguards when it is only an arc. */
function ring(k: Kit, x: number, y: number, z: number, r: number, thick: number, c: string, wide = 1, arc?: P) {
  const g = new T.TorusGeometry(r, thick, light ? 3 : 8, light ? 14 : 30, arc ? arc[1] : Math.PI * 2);
  if (arc) g.rotateZ(arc[0]);
  g.scale(1, 1, wide);
  // From the plane of the screen to the one of the machine: angle 0 is then the front.
  g.rotateY(-Math.PI / 2);
  g.translate(x, y, z);
  g.userData.round = true;
  k.add(g, c);
}
function spokes(k: Kit, y: number, z: number, r: number, half: number, most: number, thick: number, c: string) {
  const n = light ? 6 : most;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    tube(k, [(i % 2 ? 1 : -1) * half, y, z], [0, y + Math.cos(a) * r, z + Math.sin(a) * r], thick, c, thick, 3);
  }
}
/** Finished shape, from metres to cells. */
const reduced = (k: Kit) => k.build().scale(M, M, M);
/** What goes on the head of whoever rides, from the top of the skull down. `full`: the one of a motorbike. */
export function helmet(full: boolean) {
  const k = new Kit();
  if (full) {
    const [n, m] = [36, 18],
      at = (i: number, j: number) => [(j / m) * 2.42, (i / n) * Math.PI * 2] as const,
      visor = (t: number, a: number) => t > 1.12 && t < 1.78 && Math.cos(a) < -0.34,
      rows = Array.from({ length: n + 1 }, (_, i) =>
        Array.from({ length: m + 1 }, (_, j): P3 => {
          // From the crown to the rim, and round the head from the back; the chin bar stands out.
          const [t, a] = at(i, j),
            chin = t > 1.7 ? Math.max(0, -Math.cos(a)) * 0.1 * (t - 1.7) : 0,
            r = (visor(t, a) ? 0.985 : 1) * (1 + chin);
          return [
            Math.sin(t) * Math.sin(a) * 0.133 * r,
            0.022 - 0.148 + Math.cos(t) * 0.148 * r,
            -Math.sin(t) * Math.cos(a) * 0.158 * r,
          ];
        }),
      );
    skin(k, rows, (i, j) => (visor(...at(i + 0.5, j + 0.5)) ? '#10151b' : PAINTED));
    return reduced(k);
  }
  // Ribs from the brow to the nape, and long vents between them with a bridge in the middle.
  const [n, m] = [21, 12],
    vent = (i: number, j: number) => i > 1 && i < n - 2 && i % 3 !== 2 && j > 1 && j < m - 2 && Math.abs(j - 6.5) > 0.6,
    rows = Array.from({ length: n + 1 }, (_, i) =>
      Array.from({ length: m + 1 }, (_, j): P3 => {
        const u = (i / n - 0.5) * 3.3,
          v = (0.5 - j / m) * Math.PI,
          deep = i % 3 === 1 && j > 1 && j < m - 1 && i > 1 && i < n - 1 ? 0.95 : 1;
        return [
          Math.sin(u) * Math.cos(v) * 0.11 * deep,
          0.024 - 0.118 + Math.cos(u) * Math.cos(v) * 0.118 * deep,
          Math.sin(v) * 0.15 - 0.004,
        ];
      }),
    );
  skin(k, rows, (i, j) => (vent(i, j) ? BLACK : PAINTED));
  return reduced(k);
}

/** Chainring, cranks and pedals about (y, z): the left one up. */
function pedals(k: Kit, y: number, z: number) {
  const [r, side] = [CRANK.r / M, CRANK.side / M];
  ring(k, -0.045, y, z, 0.082, 0.007, STEEL, 0.6);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    tube(k, [-0.045, y, z], [-0.045, y + Math.cos(a) * 0.08, z + Math.sin(a) * 0.08], 0.006, STEEL, 0.006, 4);
  }
  pin(k, 0, z, y, 0.02, 0.12, STEEL, 10);
  for (const s of [-1, 1]) {
    const foot = y + s * r;
    tube(k, [s * 0.056, y, z], [s * 0.066, foot, z], 0.013, STEEL, 0.01, 6);
    // Round, so that it lies flat under the shoe all the way round.
    pin(k, s * side, z, foot, 0.022, 0.096, BLACK, 8);
  }
}
/** What the feet of a cyclist push round, about its own axle. */
export function crankset() {
  const k = new Kit();
  pedals(k, 0, 0);
  return reduced(k);
}
/** Leaning on its stand, the wheels on the ground. */
const leaning = (g: T.BufferGeometry, a: number) => g.rotateZ(a);
/** From further away: fewer sides to every tube, and the wheels one can still see through. */
let light = false;
export function afar<G>(draw: () => G): G {
  let g!: G;
  light = true;
  thrift(() => {
    g = draw();
  });
  light = false;
  return g;
}
/** The frame takes the colour of its owner. `rest`: on its stand, pedals included. */
export function bike(rest = false) {
  const k = new Kit(),
    R = 0.34,
    hub = 0.525,
    [cy, cz] = [CRANK.y / M, CRANK.z / M],
    neck: P = [0, 0.8, 0.355],
    fork: P = [0, 0.69, 0.385],
    seat: P = [0, 0.78, -0.22];
  for (const z of [-hub, hub]) {
    ring(k, 0, R, z, R - 0.018, 0.018, BLACK);
    ring(k, 0, R, z, R - 0.041, 0.01, STEEL, 1.2);
    spokes(k, R, z, R - 0.045, 0.028, 16, 0.0028, STEEL);
    pin(k, 0, z, R, 0.019, 0.09, STEEL, 8);
    // Mudguards, from the front of the tyre over the top.
    ring(k, 0, R, z, R + 0.022, 0.012, PAINTED, 2.1, z > 0 ? [0.55, 1.9, 0] : [0.75, 2.2, 0]);
  }
  tube(k, [0, cy, cz], seat, 0.018, PAINTED);
  tube(k, [0, 0.755, -0.21], neck, 0.017, PAINTED);
  tube(k, [0, cy, cz], fork, 0.021, PAINTED);
  tube(k, [0, 0.66, 0.393], [0, 0.85, 0.342], 0.021, PAINTED);
  for (const s of [-1, 1]) {
    tube(k, [s * 0.03, cy, cz], [s * 0.05, R, -hub], 0.01, PAINTED, 0.008, 6);
    tube(k, [s * 0.015, 0.755, -0.213], [s * 0.05, R, -hub], 0.009, PAINTED, 0.007, 6);
    tube(k, [s * 0.036, 0.67, 0.39], [s * 0.046, R, hub], 0.013, PAINTED, 0.008, 6);
    // Chain, seen as its two strands on the right side.
    if (s < 0)
      for (const d of [0.075, -0.075])
        tube(k, [-0.045, cy + d, cz], [-0.045, R + d * 0.4, -hub], 0.005, DARK, 0.005, 4);
    // Swept bar, grips and brake levers.
    const grip: P = [s * 0.205, 1.029, 0.285];
    tube(k, [0, 1.0, 0.31], [s * 0.1, 1.022, 0.315], 0.012, STEEL);
    tube(k, [s * 0.1, 1.022, 0.315], grip, 0.012, STEEL);
    tube(k, grip, [s * 0.305, 1.029, 0.26], 0.018, BLACK);
    tube(k, [s * 0.17, 1.02, 0.31], [s * 0.27, 1.005, 0.315], 0.006, STEEL, 0.006, 4);
  }
  tube(k, [0, 0.85, 0.342], [0, 1.0, 0.31], 0.013, STEEL);
  tube(k, seat, [0, 0.905, -0.262], 0.013, STEEL);
  // A saddle: broad under the hips, a nose in front.
  shell(
    k,
    [
      { z: -0.4, w: 0.045, y0: 0.905, y1: 0.945 },
      { z: -0.36, w: 0.082, y0: 0.895, y1: 0.95 },
      { z: -0.29, w: 0.075, y0: 0.9, y1: 0.948 },
      { z: -0.2, w: 0.032, y0: 0.905, y1: 0.944 },
      { z: -0.12, w: 0.017, y0: 0.91, y1: 0.938 },
    ],
    () => LEATHER,
    light ? 6 : 12,
  );
  k.box(0, 0.8, -0.29, 0.05, 0.035, 0.02, '#e0352b', 0.8).box(0, 0.86, 0.39, 0.05, 0.05, 0.03, '#f4f0dc', 0.35);
  if (rest) {
    pedals(k, cy, cz);
    // The stand reaches the ground once the bicycle leans on it.
    tube(k, [-0.04, 0.28, -0.17], [-0.23, 0.029, -0.24], 0.012, STEEL);
  }
  return rest ? leaning(reduced(k), 0.13) : reduced(k);
}
/** An electric scooter: a deck one stands on, two small wheels, a stem that folds. `rest`: on its stand. */
export function kick(rest = false) {
  const k = new Kit(),
    R = 0.11,
    [front, back] = [0.46, -0.42],
    head: P = [0, 0.27, 0.385],
    top: P = [0, 1.06, 0.3];
  for (const z of [front, back]) {
    ring(k, 0, R, z, R - 0.026, 0.026, BLACK);
    pin(k, 0, z, R, 0.062, 0.034, DARK, 14);
    pin(k, 0, z, R, 0.014, 0.1, STEEL, 8);
  }
  // Deck: the battery underneath, a rough mat on top, its edge in the colour of the owner.
  soft(k, 0, 0.1, 0.0, 0.15, 0.062, 0.6, DARK, 0.018);
  soft(k, 0, 0.142, 0.0, 0.17, 0.018, 0.62, PAINTED, 0.008);
  k.box(0, 0.16, 0.0, 0.13, 0.004, 0.54, BLACK);
  for (const s of [-1, 1]) {
    tube(k, [s * 0.035, 0.13, -0.28], [s * 0.045, R, back], 0.014, PAINTED, 0.01, 6);
    tube(k, [s * 0.03, 0.25, 0.4], [s * 0.045, R, front], 0.014, DARK, 0.011, 6);
    // Bar, grips, brake lever.
    tube(k, top, [s * 0.13, 1.065, 0.3], 0.013, DARK);
    tube(k, [s * 0.13, 1.065, 0.3], [s * 0.245, 1.06, 0.285], 0.018, BLACK);
    tube(k, [s * 0.12, 1.055, 0.33], [s * 0.2, 1.045, 0.335], 0.006, STEEL, 0.006, 4);
  }
  // From the deck up to the head, then the stem with the ring it folds at.
  tube(k, [0, 0.13, 0.27], head, 0.026, PAINTED, 0.024);
  tube(k, [0, 0.2, 0.41], [0, 0.34, 0.375], 0.024, DARK);
  tube(k, [0, 0.34, 0.375], top, 0.019, PAINTED, 0.017);
  tube(k, [0, 0.36, 0.373], [0, 0.42, 0.367], 0.027, STEEL);
  soft(k, 0, 1.055, 0.305, 0.07, 0.035, 0.06, BLACK, 0.01);
  k.box(0, 0.92, 0.335, 0.036, 0.036, 0.02, '#fff3c4', 0.45).box(0, 0.2, -0.545, 0.05, 0.026, 0.012, '#e0352b', 0.8);
  // Mudguards.
  ring(k, 0, R, back, R + 0.014, 0.008, DARK, 3.4, [1.2, 1.7, 0]);
  ring(k, 0, R, front, R + 0.014, 0.008, DARK, 3.4, [0.5, 1.5, 0]);
  if (rest) tube(k, [-0.06, 0.1, 0.1], [-0.15, 0.012, 0.06], 0.009, STEEL);
  return rest ? leaning(reduced(k), 0.09) : reduced(k);
}
/** A roadster, in the colour of its owner. `rest`: on its side stand. */
export function moto(rest = false) {
  const k = new Kit(),
    R = 0.32,
    [front, back] = [0.7, -0.68];
  for (const [z, wide] of [
    [front, 1],
    [back, 1.35],
  ]) {
    ring(k, 0, R, z, R - 0.055, 0.055, BLACK, wide);
    ring(k, 0, R, z, R - 0.108, 0.014, DARK, 3.2);
    // Cast wheels, and the discs of the brakes.
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      tube(k, [0, R, z], [0, R + Math.cos(a) * 0.21, z + Math.sin(a) * 0.21], 0.024, DARK, 0.017, 6);
    }
    pin(k, 0, z, R, 0.045, 0.17, STEEL, 12);
    for (const s of z > 0 ? [-1, 1] : [-1]) pin(k, s * 0.078, z, R, 0.13, 0.006, STEEL, 24);
  }
  // Fork, calipers, mudguard.
  for (const s of [-1, 1]) {
    tube(k, [s * 0.105, R, front], [s * 0.105, 0.62, front - 0.13], 0.03, DARK);
    tube(k, [s * 0.105, 0.6, front - 0.12], [s * 0.1, 1.0, front - 0.3], 0.021, CHROME);
    k.box(s * 0.09, R + 0.06, front - 0.12, 0.05, 0.1, 0.055, DARK);
    // Swinging arm and its springs.
    tube(k, [s * 0.09, R, back], [s * 0.11, 0.4, -0.16], 0.026, DARK);
    tube(k, [s * 0.12, 0.36, back + 0.08], [s * 0.125, 0.7, -0.45], 0.024, CHROME);
    // Frame around the engine.
    tube(k, [s * 0.05, 0.86, 0.38], [s * 0.12, 0.42, 0.27], 0.02, DARK);
    tube(k, [s * 0.12, 0.42, 0.27], [s * 0.12, 0.24, 0.12], 0.02, DARK);
    tube(k, [s * 0.12, 0.24, 0.12], [s * 0.12, 0.26, -0.22], 0.02, DARK);
    tube(k, [s * 0.12, 0.26, -0.22], [s * 0.11, 0.7, -0.28], 0.02, DARK);
    tube(k, [s * 0.05, 0.84, 0.36], [s * 0.1, 0.7, -0.3], 0.02, DARK);
    tube(k, [s * 0.1, 0.7, -0.3], [s * 0.08, 0.79, -0.76], 0.017, DARK);
    // Handlebar, grips, levers, mirrors.
    tube(k, [0, 1.03, 0.38], [s * 0.16, 1.085, 0.385], 0.013, DARK);
    tube(k, [s * 0.16, 1.085, 0.385], [s * 0.25, 1.09, 0.35], 0.013, DARK);
    tube(k, [s * 0.25, 1.09, 0.35], [s * 0.385, 1.09, 0.31], 0.021, BLACK);
    tube(k, [s * 0.24, 1.09, 0.39], [s * 0.37, 1.08, 0.375], 0.007, STEEL, 0.006, 4);
    tube(k, [s * 0.22, 1.09, 0.365], [s * 0.29, 1.24, 0.37], 0.007, DARK, 0.007, 4);
    shell(
      k,
      [
        { z: 0.355, w: 0.055, y0: 1.215, y1: 1.285 },
        { z: 0.385, w: 0.045, y0: 1.222, y1: 1.278 },
      ],
      () => DARK,
      10,
    );
    // Foot rests.
    tube(k, [s * 0.12, 0.3, -0.056], [s * 0.25, 0.3, -0.056], 0.015, BLACK, 0.015, 6);
    // Indicators, dark until they blink.
    for (const z of [0.53, -0.8]) tube(k, [s * 0.05, 0.86, z], [s * 0.17, 0.86, z], 0.012, DARK, 0.012, 5);
    for (const z of [0.53, -0.8]) soft(k, s * 0.18, 0.837, z, 0.05, 0.046, 0.05, '#c9742a', 0.015);
  }
  ring(k, 0, R, front, R + 0.025, 0.02, PAINTED, 3, [0.7, 1.75, 0]);
  // Crankcase, cylinders with their fins, covers.
  soft(k, 0, 0.23, -0.04, 0.27, 0.23, 0.4, DARK, 0.05);
  for (const [z, tilt] of [
    [0.1, 0.06],
    [-0.06, -0.02],
  ]) {
    soft(k, 0, 0.44, z, 0.17, 0.26, 0.12, '#4a4f55', 0.02);
    for (let i = 0; i < (light ? 2 : 6); i++) k.box(0, 0.46 + i * 0.035, z + tilt * 0.2, 0.24, 0.012, 0.15, STEEL);
  }
  for (const s of [-1, 1]) {
    pin(k, s * 0.14, 0.06, 0.34, 0.085, 0.03, STEEL, 20);
    pin(k, s * 0.14, -0.13, 0.33, 0.065, 0.03, STEEL, 18);
  }
  // Exhausts sweep under the engine and end in a silencer on the right.
  for (const x of [-0.05, 0.05]) {
    tube(k, [x, 0.62, 0.16], [x, 0.56, 0.28], 0.021, CHROME);
    tube(k, [x, 0.56, 0.28], [x - 0.04, 0.24, 0.24], 0.021, CHROME);
    tube(k, [x - 0.04, 0.24, 0.24], [-0.15, 0.2, -0.05], 0.021, CHROME);
  }
  tube(k, [-0.15, 0.2, -0.05], [-0.18, 0.3, -0.42], 0.024, CHROME);
  tube(k, [-0.18, 0.3, -0.42], [-0.19, 0.42, -0.86], 0.05, CHROME, 0.056, 14);
  tube(k, [-0.19, 0.42, -0.86], [-0.191, 0.424, -0.875], 0.036, BLACK, 0.036, 12);
  // Tank, seat, side panels, tail.
  shell(
    k,
    [
      { z: 0.4, w: 0.05, y0: 0.8, y1: 0.9 },
      { z: 0.34, w: 0.105, y0: 0.75, y1: 0.955 },
      { z: 0.22, w: 0.14, y0: 0.72, y1: 0.98 },
      { z: 0.08, w: 0.13, y0: 0.71, y1: 0.95 },
      { z: -0.04, w: 0.09, y0: 0.71, y1: 0.87 },
      { z: -0.1, w: 0.06, y0: 0.72, y1: 0.82 },
    ].map((q) => ({ ...q, e: 2.6 })),
    () => PAINTED,
    light ? 8 : 20,
  );
  pin(k, 0, 0.24, 0.975, 0.03, 0.001, STEEL, 12);
  shell(
    k,
    [
      { z: 0.0, w: 0.075, y0: 0.72, y1: 0.8 },
      { z: -0.12, w: 0.115, y0: 0.72, y1: 0.815 },
      { z: -0.36, w: 0.135, y0: 0.72, y1: 0.82 },
      { z: -0.5, w: 0.125, y0: 0.74, y1: 0.87 },
      { z: -0.72, w: 0.09, y0: 0.78, y1: 0.89 },
    ].map((q) => ({ ...q, e: 3 })),
    () => LEATHER,
    light ? 8 : 18,
  );
  shell(
    k,
    [
      { z: -0.3, w: 0.13, y0: 0.6, y1: 0.76 },
      { z: -0.5, w: 0.135, y0: 0.68, y1: 0.8 },
      { z: -0.72, w: 0.1, y0: 0.75, y1: 0.845 },
      { z: -0.88, w: 0.05, y0: 0.8, y1: 0.86 },
    ].map((q) => ({ ...q, e: 2.8 })),
    () => PAINTED,
    light ? 8 : 18,
  );
  ring(k, 0, R, back, R + 0.035, 0.018, DARK, 4, [0.9, 1.5, 0]);
  k.box(0, 0.8, -0.895, 0.1, 0.045, 0.02, '#e0352b', 0.8).box(0, 0.62, -0.95, 0.16, 0.11, 0.008, '#e8e6dc');
  // Headlight in its shell, and the dial above it.
  shell(
    k,
    [
      { z: 0.4, w: 0.05, y0: 0.88, y1: 0.98 },
      { z: 0.45, w: 0.09, y0: 0.84, y1: 1.02 },
      { z: 0.52, w: 0.1, y0: 0.83, y1: 1.03 },
    ],
    () => DARK,
    light ? 8 : 20,
  );
  rod(k, [0, 0.93, 0.52], [0, 0.93, 0.535], 0.09, '#fff3c4', 0.082, 20, 0.5);
  rod(k, [0, 1.05, 0.43], [0, 1.08, 0.41], 0.045, DARK, 0.045, 14);
  if (rest) tube(k, [-0.1, 0.28, -0.06], [-0.27, 0.043, -0.12], 0.016, STEEL);
  return rest ? leaning(reduced(k), 0.16) : reduced(k);
}
