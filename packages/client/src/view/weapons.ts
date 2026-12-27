/**
 * What a soldier holds, at its true size: one unit is a metre, the barrel along +z, the eye at the origin when it aims.
 * The right hand is on -x. Built once in the workshop, then shared by the player and by everybody else.
 */
import * as T from 'three';
import type { Model } from '../drive/arsenal.ts';
import { M } from '../drive/ballistics.ts';
import { Body, type Stuff } from './shop.ts';

type P3 = [number, number, number];
const BLACK = '#1b1d1f',
  STEEL = '#2a2d30',
  POLY = '#3a3a33',
  TAN = '#7d6c4e',
  WORN = '#8b9095',
  BRASS = '#b08a3e',
  GLOVE = '#4a4436',
  SLEEVE = '#5f6b49';
export interface Grip {
  /** Palm, thumb and fingers. */
  p: P3;
  thumb: P3;
  fingers: P3;
}
interface Layout {
  /** Tip of the barrel. */
  muzzle: P3;
  right: Grip;
  left: Grip;
  /** Where cases fly out. */
  port: P3;
  /** Where the left hand finds the magazine. */
  well: P3;
}
const HAND = (p: P3): Grip => ({ p, thumb: [0, 1, 0], fingers: [0.25, -0.25, 0.92] }),
  UNDER = (p: P3): Grip => ({ p, thumb: [0.85, 0.5, 0], fingers: [-0.35, 0.2, 0.9] });
export const LAYOUT: Record<Model, Layout> = {
  rifle: {
    muzzle: [0, -0.066, 0.79],
    right: HAND([-0.022, -0.158, 0.06]),
    left: UNDER([0.03, -0.118, 0.4]),
    port: [-0.02, -0.066, 0.25],
    well: [0.02, -0.2, 0.24],
  },
  carbine: {
    muzzle: [0, -0.066, 0.66],
    right: HAND([-0.022, -0.158, 0.06]),
    left: UNDER([0.03, -0.118, 0.36]),
    port: [-0.02, -0.066, 0.25],
    well: [0.02, -0.2, 0.24],
  },
  mg: {
    muzzle: [0, -0.085, 1.0],
    right: HAND([-0.024, -0.2, 0.07]),
    left: UNDER([0.045, -0.165, 0.4]),
    port: [-0.045, -0.12, 0.28],
    well: [0.06, -0.17, 0.27],
  },
  marksman: {
    muzzle: [0, -0.075, 0.98],
    right: HAND([-0.022, -0.166, 0.06]),
    left: UNDER([0.032, -0.135, 0.42]),
    port: [-0.02, -0.075, 0.25],
    well: [0.02, -0.2, 0.25],
  },
  pistol: {
    muzzle: [0, -0.018, 0.545],
    right: { p: [-0.012, -0.075, 0.325], thumb: [0.1, 1, 0], fingers: [0.12, -0.18, 0.97] },
    left: { p: [0.035, -0.09, 0.345], thumb: [0.45, 0.85, 0], fingers: [-0.55, 0.05, 0.83] },
    port: [-0.01, -0.012, 0.44],
    well: [0.01, -0.16, 0.36],
  },
  tube: {
    muzzle: [-0.15, -0.09, 0.86],
    right: HAND([-0.165, -0.245, 0.15]),
    left: UNDER([-0.09, -0.21, 0.42]),
    port: [-0.15, -0.09, -0.3],
    well: [-0.08, -0.2, 0.2],
  },
};
const ring = (r0: number, r1: number, long: number, z: number, y = 0, x = 0) =>
  new T.LatheGeometry(
    [
      [r0, 0],
      [r1, 0],
      [r1, long],
      [r0, long],
      [r0, 0],
    ].map(([r, l]) => new T.Vector2(r, l)),
    32,
  )
    .rotateX(Math.PI / 2)
    .translate(x, y, z);
const pane = (r: number, z: number, y = 0, x = 0) => new T.CircleGeometry(r, 28).rotateY(Math.PI).translate(x, y, z);
/** Picatinny rail along the barrel. */
function rail(b: Body, y: number, z0: number, z1: number, up = 1) {
  b.box('steel', 0, up > 0 ? y - 0.004 : y, (z0 + z1) / 2, 0.0155, 0.004, z1 - z0, BLACK);
  for (let z = z0 + 0.004; z < z1 - 0.002; z += 0.01)
    b.box('steel', 0, up > 0 ? y : y - 0.0028, z + 0.0026, 0.0208, 0.0028, 0.0052, STEEL);
}
/** Slots of a hand guard, seen as dark hollows on both sides. */
function slots(b: Body, y: number, z0: number, z1: number, half: number, n: number) {
  for (const s of [-1, 1])
    for (let i = 0; i < n; i++) {
      const z = z0 + ((z1 - z0) * (i + 0.5)) / n;
      b.box('matte', s * half, y - 0.0036, z, 0.0016, 0.0072, ((z1 - z0) / n) * 0.72, '#07080a');
    }
}
/** Red dot: a thick-walled tube one looks through, on its mount. */
function dot(b: Body, z: number, rail: number) {
  b.add('matte', ring(0.0135, 0.0176, 0.062, z), BLACK)
    .add('steel', ring(0.0132, 0.0184, 0.006, z - 0.002), STEEL)
    .add('steel', ring(0.0132, 0.0184, 0.006, z + 0.058), STEEL)
    .rod('steel', [-0.015, 0.002, z + 0.034], [-0.027, 0.002, z + 0.034], 0.0085, BLACK, undefined, 18)
    .rod('steel', [-0.027, 0.002, z + 0.034], [-0.029, 0.002, z + 0.034], 0.0075, WORN, undefined, 18)
    .rod('steel', [0, 0.016, z + 0.03], [0, 0.0225, z + 0.03], 0.0062, BLACK, undefined, 14)
    .box('steel', 0, rail, z + 0.03, 0.016, -0.016 - rail, 0.036, BLACK)
    .box('steel', 0, rail, z + 0.03, 0.03, 0.009, 0.042, BLACK)
    .rod('steel', [-0.02, rail + 0.005, z + 0.03], [0.02, rail + 0.005, z + 0.03], 0.0036, WORN, undefined, 8)
    .add('glass', pane(0.0136, z + 0.05), '#7d97a8')
    .add('lamp', new T.SphereGeometry(0.00042, 8, 6).translate(0, 0, z + 0.048), '#ff2310');
}
function trigger(b: Body, z: number, y: number) {
  b.rod('steel', [0, y - 0.028, z - 0.024], [0, y - 0.028, z + 0.024], 0.0024, STEEL, undefined, 8)
    .rod('steel', [0, y - 0.028, z + 0.024], [0, y - 0.002, z + 0.034], 0.0024, STEEL, undefined, 8)
    .rod('steel', [0, y, z + 0.004], [0, y - 0.012, z + 0.001], 0.0028, WORN, undefined, 8)
    .rod('steel', [0, y - 0.012, z + 0.001], [0, y - 0.022, z + 0.006], 0.0024, WORN, undefined, 8);
}
/** A pistol grip with its finger grooves. */
function handle(b: Body, z: number, y: number, long: number, c: string, back = 0.42) {
  const bz = z - long * back,
    k = 0.019;
  b.slab(
    'matte',
    [
      [z - k, y],
      [z + k, y],
      [z + k * 0.75 - long * back * 0.35, y - long * 0.38],
      [bz + k * 1.15, y - long * 0.94],
      [bz + k * 0.9, y - long],
      [bz - k * 1.15, y - long * 0.96],
      [z - k * 1.15 - long * back * 0.3, y - long * 0.3],
    ],
    0.029,
    c,
    0,
    0.007,
  );
  for (let i = 0; i < 6; i++)
    b.box(
      'matte',
      0,
      y - long * (0.3 + i * 0.1),
      z - long * back * (0.32 + i * 0.1) - 0.001,
      0.0302,
      0.0022,
      0.026,
      BLACK,
      0.4,
    );
}
/** Curved magazine; returns its own group so that it can be pulled out. */
function magazine(z: number, y: number, w: number, d: number, long: number, bend: number, c: string) {
  const b = new Body(),
    pts: [number, number][] = [],
    n = 7;
  for (let i = 0; i <= n; i++) pts.push([z + d / 2 + bend * (i / n) ** 2, y - (long * i) / n]);
  for (let i = n; i >= 0; i--)
    pts.push([z - d / 2 + bend * (i / n) ** 2 * 0.96, y - (long * i) / n + (i === n ? 0.006 : 0)]);
  b.slab('matte', pts, w, c, 0, 0.0035);
  for (const s of [-1, 1])
    for (let i = 2; i < n; i++)
      b.box(
        'matte',
        s * (w / 2 + 0.0002),
        y - (long * (i + 0.2)) / n,
        z + bend * ((i + 0.2) / n) ** 2,
        0.0014,
        0.0032,
        d * 0.78,
        BLACK,
      );
  b.slab(
    'matte',
    [
      [z + d / 2 + bend + 0.004, y - long + 0.003],
      [z + d / 2 + bend + 0.004, y - long - 0.007],
      [z - d / 2 + bend - 0.004, y - long],
      [z - d / 2 + bend - 0.004, y - long + 0.009],
    ],
    w + 0.004,
    BLACK,
    0,
    0.002,
  );
  // The first cartridges, seen when it comes out.
  b.rod('steel', [0.002, y + 0.003, z - d * 0.4], [0.002, y + 0.003, z + d * 0.16], w * 0.2, BRASS, undefined, 10).rod(
    'steel',
    [0.002, y + 0.003, z + d * 0.16],
    [0.002, y + 0.003, z + d * 0.42],
    w * 0.12,
    '#a5673a',
    0.0006,
    10,
  );
  return b.build(false);
}
function rifle(short: boolean) {
  const b = new Body(),
    guard = short ? 0.47 : 0.585,
    tip = short ? 0.66 : 0.79,
    fur = short ? BLACK : TAN;
  // Receivers.
  b.slab(
    'steel',
    [
      [0.015, -0.09],
      [0.315, -0.09],
      [0.315, -0.046],
      [0.02, -0.046],
      [0.008, -0.058],
    ],
    0.031,
    STEEL,
    0,
    0.005,
  )
    .slab(
      'steel',
      [
        [0.012, -0.088],
        [0.268, -0.088],
        [0.272, -0.142],
        [0.202, -0.142],
        [0.196, -0.122],
        [0.1, -0.12],
        [0.03, -0.116],
      ],
      0.027,
      BLACK,
      0,
      0.004,
    )
    .slab(
      'steel',
      [
        [0.202, -0.12],
        [0.27, -0.12],
        [0.274, -0.146],
        [0.2, -0.146],
      ],
      0.032,
      BLACK,
      0,
      0.003,
    )
    .box('matte', -0.0158, -0.077, 0.232, 0.0016, 0.019, 0.066, '#0a0b0c')
    .slab(
      'steel',
      [
        [0.258, -0.052],
        [0.282, -0.06],
        [0.258, -0.074],
      ],
      0.009,
      STEEL,
      -0.018,
      0.001,
    )
    .rod('steel', [-0.012, -0.062, 0.148], [-0.027, -0.062, 0.138], 0.0062, STEEL, undefined, 12)
    .rod('steel', [0.013, -0.1, 0.155], [0.0165, -0.1, 0.155], 0.0068, WORN, undefined, 12)
    .rod('steel', [-0.013, -0.1, 0.155], [-0.0165, -0.1, 0.155], 0.0068, WORN, undefined, 12)
    .box('steel', 0.0175, -0.1035, 0.143, 0.004, 0.006, 0.026, STEEL, 0.5)
    .box('steel', 0.0172, -0.108, 0.196, 0.005, 0.022, 0.012, STEEL)
    .box('steel', 0, -0.054, 0.012, 0.05, 0.007, 0.013, STEEL);
  for (const z of [0.045, 0.105, 0.29])
    b.rod('steel', [-0.0162, -0.082, z], [0.0162, -0.082, z], 0.0034, WORN, undefined, 10);
  rail(b, -0.04, 0.02, guard - 0.004);
  trigger(b, 0.125, -0.117);
  handle(b, 0.062, -0.116, 0.098, short ? POLY : TAN);
  // Buffer tube and stock.
  b.rod('steel', [0, -0.073, 0.012], [0, -0.073, -0.12], 0.0148, BLACK, undefined, 20)
    .slab(
      'matte',
      [
        [-0.185, -0.158],
        [-0.178, -0.048],
        [-0.035, -0.052],
        [-0.03, -0.094],
        [-0.098, -0.106],
        [-0.142, -0.158],
      ],
      0.034,
      fur,
      0,
      0.008,
    )
    .slab(
      'rubber',
      [
        [-0.196, -0.162],
        [-0.192, -0.042],
        [-0.18, -0.046],
        [-0.183, -0.158],
      ],
      0.036,
      '#141516',
      0,
      0.004,
    );
  for (const s of [-1, 1])
    b.slab(
      'matte',
      [
        [-0.15, -0.105],
        [-0.075, -0.09],
        [-0.075, -0.075],
        [-0.15, -0.075],
      ],
      0.002,
      BLACK,
      s * 0.017,
      0,
    );
  // Hand guard: eight faces, rails, hollows.
  const g = new T.CylinderGeometry(0.0285, 0.0285, guard - 0.315, 8, 1)
    .rotateY(Math.PI / 8)
    .rotateX(Math.PI / 2)
    .scale(0.86, 1, 1);
  b.add('matte', g.translate(0, -0.07, (guard + 0.315) / 2), fur);
  slots(b, -0.07, 0.33, guard - 0.01, 0.0228, short ? 3 : 5);
  slots(b, -0.05, 0.34, guard - 0.02, 0.0176, short ? 3 : 5);
  // Barrel, gas block, flash hider.
  b.rod('steel', [0, -0.066, guard - 0.02], [0, -0.066, tip - 0.045], 0.0088, STEEL, undefined, 18)
    .rod('steel', [0, -0.066, guard + 0.006], [0, -0.066, guard + 0.03], 0.0135, BLACK, undefined, 16)
    .rod('steel', [0, -0.066, tip - 0.05], [0, -0.066, tip - 0.042], 0.0125, BLACK, undefined, 18)
    .add('steel', ring(0.0045, 0.011, 0.042, tip - 0.042, -0.066), BLACK);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    b.box(
      'matte',
      Math.cos(a) * 0.0108,
      -0.066 + Math.sin(a) * 0.0108 - 0.0014,
      tip - 0.021,
      0.003,
      0.0028,
      0.027,
      '#050607',
    );
  }
  // Folded sights, laser box, fore grip.
  b.box('steel', 0, -0.038, 0.045, 0.02, 0.009, 0.03, BLACK).box(
    'steel',
    0,
    -0.038,
    guard - 0.03,
    0.018,
    0.009,
    0.028,
    BLACK,
  );
  if (!short)
    b.box('matte', 0, -0.036, 0.47, 0.045, 0.024, 0.066, TAN)
      .rod('steel', [0.012, -0.023, 0.502], [0.012, -0.023, 0.506], 0.0068, BLACK, undefined, 14)
      .rod('steel', [-0.011, -0.023, 0.502], [-0.011, -0.023, 0.506], 0.0055, '#40242c', undefined, 14)
      .rod('rubber', [0, -0.02, 0.44], [0, -0.0095, 0.44], 0.0058, BLACK, undefined, 12);
  b.rod('matte', [0, -0.094, 0.39], [0, -0.102, 0.39], 0.014, BLACK, undefined, 14).rod(
    'matte',
    [0, -0.1, 0.39],
    [0, -0.166, 0.382],
    0.0125,
    fur,
    0.0145,
    16,
  );
  dot(b, 0.2, -0.0372);
  const bolt = new Body()
      .box('steel', -0.0167, -0.0745, 0.228, 0.0018, 0.0145, 0.05, WORN)
      .rod('steel', [-0.0172, -0.067, 0.222], [-0.0172, -0.067, 0.234], 0.004, '#c5cacd', undefined, 8)
      .build(false),
    mag = magazine(0.236, -0.13, 0.022, 0.058, 0.15, 0.03, short ? BLACK : TAN);
  return { b, bolt, mag };
}
function machineGun() {
  const b = new Body();
  b.slab(
    'steel',
    [
      [0.0, -0.145],
      [0.43, -0.145],
      [0.43, -0.065],
      [0.02, -0.065],
      [0.0, -0.085],
    ],
    0.052,
    STEEL,
    0,
    0.006,
  )
    // Feed cover, hinged at the front.
    .slab(
      'steel',
      [
        [0.13, -0.066],
        [0.4, -0.066],
        [0.4, -0.046],
        [0.36, -0.04],
        [0.15, -0.04],
        [0.13, -0.05],
      ],
      0.058,
      BLACK,
      0,
      0.005,
    )
    .box('steel', 0.034, -0.075, 0.27, 0.02, 0.02, 0.11, BLACK)
    .box('steel', -0.032, -0.12, 0.27, 0.014, 0.034, 0.1, BLACK)
    .rod('steel', [-0.03, -0.1, 0.12], [-0.03, -0.1, 0.4], 0.0052, WORN, undefined, 10)
    .rod('steel', [-0.03, -0.1, 0.2], [-0.056, -0.1, 0.2], 0.0062, STEEL, undefined, 12);
  trigger(b, 0.13, -0.146);
  handle(b, 0.068, -0.146, 0.1, POLY);
  // Skeleton stock.
  b.rod('steel', [0, -0.092, 0.01], [0, -0.092, -0.12], 0.0135, BLACK, undefined, 16)
    .slab(
      'matte',
      [
        [-0.19, -0.19],
        [-0.182, -0.06],
        [-0.06, -0.066],
        [-0.055, -0.11],
        [-0.13, -0.135],
        [-0.155, -0.19],
      ],
      0.036,
      POLY,
      0,
      0.008,
    )
    .slab(
      'rubber',
      [
        [-0.202, -0.195],
        [-0.196, -0.055],
        [-0.184, -0.058],
        [-0.188, -0.19],
      ],
      0.04,
      '#141516',
      0,
      0.004,
    );
  // Barrel under its shield, gas tube, bipod folded along it.
  b.rod('steel', [0, -0.085, 0.42], [0, -0.085, 0.94], 0.0118, STEEL, 0.0105, 20)
    .rod('steel', [0, -0.122, 0.42], [0, -0.122, 0.76], 0.0105, BLACK, undefined, 16)
    .add('steel', ring(0.006, 0.0155, 0.062, 0.938, -0.085), BLACK)
    .slab(
      'matte',
      [
        [0.43, -0.112],
        [0.66, -0.112],
        [0.66, -0.142],
        [0.64, -0.152],
        [0.43, -0.152],
      ],
      0.05,
      POLY,
      0,
      0.008,
    )
    .box('steel', 0, -0.13, 0.75, 0.036, 0.026, 0.024, BLACK);
  for (let i = 0; i < 9; i++) b.box('matte', 0, -0.069, 0.455 + i * 0.026, 0.027, 0.004, 0.013, BLACK);
  b.box('matte', 0, -0.073, 0.56, 0.032, 0.005, 0.25, STEEL);
  for (const s of [-1, 1])
    b.rod('steel', [s * 0.019, -0.124, 0.75], [s * 0.026, -0.134, 0.47], 0.0062, STEEL, 0.0045, 10).box(
      'steel',
      s * 0.026,
      -0.146,
      0.462,
      0.013,
      0.016,
      0.03,
      BLACK,
    );
  // Carrying handle, tilted out of the way.
  b.rod('steel', [0.012, -0.075, 0.47], [0.052, -0.03, 0.47], 0.0045, BLACK, undefined, 8).rod(
    'matte',
    [0.052, -0.03, 0.42],
    [0.052, -0.03, 0.53],
    0.0105,
    POLY,
    undefined,
    14,
  );
  rail(b, -0.034, 0.16, 0.355);
  dot(b, 0.2, -0.032);
  const mag = new Body()
      // Soft pouch for a hundred rounds, and the belt that climbs to the feed tray.
      .box('matte', 0.052, -0.262, 0.265, 0.062, 0.12, 0.105, '#5a5438')
      .box('matte', 0.052, -0.152, 0.265, 0.066, 0.012, 0.11, '#4a4530')
      .box('matte', 0.0835, -0.235, 0.265, 0.003, 0.07, 0.05, '#4a4530'),
    n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / (n - 1)) * 1.45,
      x = 0.032 + Math.sin(a) * 0.036,
      y = -0.066 - (1 - Math.cos(a)) * 0.085;
    mag
      .rod('steel', [x, y, 0.232], [x, y, 0.274], 0.0052, BRASS, 0.005, 10)
      .rod('steel', [x, y, 0.274], [x, y, 0.303], 0.0038, '#a5673a', 0.0008, 10)
      .box('steel', x, y - 0.0062, 0.254, 0.011, 0.0022, 0.012, BLACK, 0, 0, -a);
  }
  const bolt = new Body()
    .rod('steel', [-0.052, -0.1, 0.2], [-0.064, -0.1, 0.2], 0.007, WORN, undefined, 12)
    .build(false);
  return { b, bolt, mag: mag.build(false) };
}
function marksman() {
  const b = new Body();
  b.slab(
    'steel',
    [
      [0.0, -0.1],
      [0.33, -0.1],
      [0.33, -0.052],
      [0.0, -0.052],
    ],
    0.033,
    STEEL,
    0,
    0.005,
  )
    // Chassis in one piece, from the grip to the hand guard.
    .slab(
      'matte',
      [
        [0.0, -0.098],
        [0.6, -0.094],
        [0.6, -0.12],
        [0.3, -0.128],
        [0.295, -0.146],
        [0.2, -0.146],
        [0.19, -0.128],
        [0.03, -0.126],
      ],
      0.036,
      TAN,
      0,
      0.006,
    )
    .box('matte', -0.017, -0.085, 0.235, 0.0016, 0.02, 0.08, '#0a0b0c');
  rail(b, -0.046, 0.02, 0.32);
  trigger(b, 0.125, -0.126);
  handle(b, 0.062, -0.124, 0.1, TAN, 0.3);
  b.slab(
    'matte',
    [
      [-0.2, -0.17],
      [-0.2, -0.062],
      [-0.09, -0.062],
      [-0.07, -0.05],
      [0.0, -0.056],
      [0.0, -0.1],
      [-0.09, -0.112],
      [-0.12, -0.17],
    ],
    0.036,
    TAN,
    0,
    0.008,
  )
    // Cheek rest and its knobs.
    .slab(
      'matte',
      [
        [-0.17, -0.058],
        [-0.17, -0.036],
        [-0.05, -0.036],
        [-0.045, -0.054],
      ],
      0.032,
      BLACK,
      0,
      0.008,
    )
    .slab(
      'rubber',
      [
        [-0.214, -0.174],
        [-0.214, -0.056],
        [-0.2, -0.058],
        [-0.2, -0.17],
      ],
      0.04,
      '#141516',
      0,
      0.004,
    );
  slots(b, -0.108, 0.34, 0.59, 0.0182, 5);
  b.rod('steel', [0, -0.075, 0.33], [0, -0.075, 0.9], 0.0125, STEEL, 0.0098, 20)
    .add('steel', ring(0.0045, 0.0145, 0.075, 0.9, -0.075), BLACK)
    .rod('steel', [0, -0.123, 0.57], [0, -0.135, 0.57], 0.013, BLACK, undefined, 14);
  for (let i = 0; i < 3; i++)
    for (const s of [-1, 1]) b.box('matte', s * 0.0142, -0.08, 0.918 + i * 0.019, 0.003, 0.011, 0.009, '#050607');
  for (const s of [-1, 1])
    b.rod('steel', [s * 0.014, -0.133, 0.57], [s * 0.022, -0.14, 0.36], 0.0055, STEEL, 0.004, 10).rod(
      'rubber',
      [s * 0.022, -0.14, 0.36],
      [s * 0.0225, -0.14, 0.345],
      0.0075,
      BLACK,
    );
  // Scope: bell, tube, ocular, turrets, two rings.
  const L = new T.LatheGeometry(
    (
      [
        [0.018, 0.045],
        [0.0215, 0.05],
        [0.0215, 0.115],
        [0.0155, 0.14],
        [0.0155, 0.29],
        [0.0268, 0.345],
        [0.0268, 0.4],
        [0.0235, 0.4],
        [0.0235, 0.34],
        [0.0125, 0.29],
        [0.0125, 0.14],
        [0.017, 0.11],
        [0.017, 0.045],
        [0.018, 0.045],
      ] as const
    ).map(([r, z]) => new T.Vector2(r, z)),
    36,
  ).rotateX(Math.PI / 2);
  b.add('matte', L, BLACK)
    .add('glass', pane(0.0238, 0.388), '#5b6fa0')
    .add('glass', new T.CircleGeometry(0.0168, 28).rotateY(Math.PI).translate(0, 0, 0.052), '#445a55')
    .rod('steel', [0, 0.013, 0.21], [0, 0.034, 0.21], 0.0118, BLACK, undefined, 24)
    .rod('steel', [-0.013, 0, 0.21], [-0.032, 0, 0.21], 0.0118, BLACK, undefined, 24)
    .rod('steel', [0.013, 0, 0.21], [0.028, 0, 0.21], 0.0135, BLACK, undefined, 24);
  for (const z of [0.155, 0.265])
    b.box('steel', 0, -0.046, z, 0.026, 0.034, 0.018, STEEL).add(
      'steel',
      ring(0.0153, 0.0195, 0.018, z - 0.009),
      STEEL,
    );
  const bolt = new Body().box('steel', -0.0178, -0.081, 0.235, 0.0018, 0.016, 0.06, WORN).build(false);
  return { b, bolt, mag: magazine(0.245, -0.138, 0.026, 0.078, 0.085, 0.006, BLACK) };
}
function pistol() {
  const b = new Body(),
    s = new Body();
  // The slide moves, frame and grip stay.
  s.slab(
    'steel',
    [
      [0.355, -0.031],
      [0.545, -0.031],
      [0.545, -0.012],
      [0.538, -0.005],
      [0.355, -0.005],
    ],
    0.026,
    STEEL,
    0,
    0.004,
  )
    .box('matte', -0.0125, -0.02, 0.445, 0.0022, 0.012, 0.036, '#0a0b0c')
    .rod('steel', [0, -0.018, 0.542], [0, -0.018, 0.5465], 0.0062, WORN, undefined, 14)
    .box('steel', -0.006, -0.006, 0.362, 0.0046, 0.0062, 0.007, BLACK)
    .box('steel', 0.006, -0.006, 0.362, 0.0046, 0.0062, 0.007, BLACK)
    .box('steel', 0, -0.006, 0.534, 0.0032, 0.0062, 0.005, BLACK)
    .add('lamp', new T.SphereGeometry(0.0011, 8, 6).translate(0, -0.0015, 0.5312), '#5cff7a');
  for (const x of [-0.006, 0.006])
    s.add('lamp', new T.SphereGeometry(0.001, 8, 6).translate(x, -0.0015, 0.3582), '#5cff7a');
  for (const k of [-1, 1])
    for (let i = 0; i < 6; i++)
      s.box('steel', k * 0.0129, -0.027, 0.364 + i * 0.006, 0.0014, 0.018, 0.0024, BLACK, 0.12);
  b.slab(
    'matte',
    [
      [0.36, -0.032],
      [0.535, -0.032],
      [0.535, -0.046],
      [0.44, -0.05],
      [0.39, -0.056],
      [0.352, -0.046],
    ],
    0.026,
    BLACK,
    0,
    0.004,
  );
  trigger(b, 0.425, -0.05);
  handle(b, 0.375, -0.046, 0.108, BLACK, 0.26);
  return { b, bolt: s.build(false), mag: magazine(0.362, -0.062, 0.021, 0.03, 0.1, -0.026, BLACK) };
}
function launcher() {
  const b = new Body(),
    [X, Y] = [-0.15, -0.09],
    OLIVE = '#5d6846',
    DEEP = '#454f36',
    tube = (k: Stuff, z0: number, z1: number, r: number, c: string, r2 = r) =>
      b.rod(k, [X, Y, z0], [X, Y, z1], r, c, r2, 36);
  tube('paint', -0.34, 0.76, 0.068, OLIVE);
  tube('matte', 0.76, 0.86, 0.068, BLACK, 0.086);
  tube('matte', -0.34, -0.42, 0.068, BLACK, 0.088);
  for (const z of [-0.2, 0.05, 0.36, 0.62]) b.add('paint', ring(0.066, 0.0715, 0.018, z, Y, X), DEEP);
  b.add('paint', ring(0.067, 0.0692, 0.03, 0.66, Y, X), '#c9a63a')
    .add('matte', new T.CircleGeometry(0.066, 28).translate(X, Y, 0.8), '#0b0c0c')
    // Sight and firing post, at the height of the eye.
    .slab(
      'paint',
      [
        [0.1, -0.06],
        [0.36, -0.06],
        [0.38, -0.035],
        [0.38, 0.03],
        [0.13, 0.034],
        [0.1, 0.01],
      ],
      0.082,
      OLIVE,
      0,
      0.009,
    )
    .add('rubber', ring(0.017, 0.031, 0.04, 0.062), '#141516')
    .add('glass', pane(0.018, 0.09), '#3a4a48')
    .add('glass', pane(0.021, 0.383, 0.004, 0.012), '#6a5fa8')
    .add('steel', ring(0.02, 0.0245, 0.008, 0.378, 0.004, 0.012), BLACK)
    .box('steel', -0.06, -0.085, 0.24, 0.05, 0.05, 0.13, DEEP)
    .box('matte', X, -0.178, 0.05, 0.05, 0.024, 0.16, '#26282a');
  b.slab(
    'matte',
    [
      [0.17, -0.155],
      [0.23, -0.155],
      [0.2, -0.265],
      [0.14, -0.255],
    ],
    0.032,
    BLACK,
    X,
    0.008,
  ).rod('steel', [X, -0.19, 0.24], [X, -0.2, 0.22], 0.004, WORN);
  for (let i = 0; i < 2; i++)
    b.rod('matte', [X + 0.05, -0.15, 0.42], [X + 0.05, -0.24, 0.41], 0.0145, BLACK, 0.013, 16);
  return { b, bolt: null, mag: null };
}
const MAKE: Record<Model, () => { b: Body; bolt: T.Group | null; mag: T.Group | null }> = {
  rifle: () => rifle(false),
  carbine: () => rifle(true),
  mg: machineGun,
  marksman,
  pistol,
  tube: launcher,
};
export interface Held {
  /** In cells: the eye at the origin. */
  g: T.Group;
  bolt: T.Object3D | null;
  mag: T.Object3D | null;
  model: Model;
}
const kept = new Map<Model, { all: T.Group; bolt: T.Group | null; mag: T.Group | null }>();
function forge(k: Model) {
  let m = kept.get(k);
  if (!m) {
    const { b, bolt, mag } = MAKE[k]();
    kept.set(k, (m = { all: b.build(false), bolt, mag }));
  }
  return m;
}
/** A weapon for the eyes of the player. `bare`: held by the hands of a real body, otherwise by gloves of our own. */
export function held(k: Model, bare: boolean): Held {
  const f = forge(k),
    g = new T.Group(),
    all = new T.Group(),
    bolt = f.bolt?.clone() ?? null,
    mag = f.mag?.clone() ?? null;
  all.add(f.all.clone());
  if (bolt) all.add(bolt);
  if (mag) all.add(mag);
  if (!bare) {
    const b = new Body(),
      l = LAYOUT[k];
    fist(b, l.right.p, -1);
    sleeve(b, l.right.p, [l.right.p[0] - 0.2, -0.5, -0.32]);
    fist(b, l.left.p, 1);
    sleeve(b, l.left.p, [l.left.p[0] + 0.28, -0.56, -0.12]);
    all.add(b.build(false));
  }
  all.scale.setScalar(M);
  g.add(all);
  return { g, bolt, mag, model: k };
}
/** The same in the hands of somebody else, in metres: cast.ts lays it there. */
export function carried(k: Model): T.Object3D {
  const f = forge(k),
    g = f.all.clone();
  if (f.mag) g.add(f.mag.clone());
  if (f.bolt) g.add(f.bolt.clone());
  return g;
}
function cap(b: Body, k: Stuff, p: P3, q: P3, r: number, c: string) {
  const A = new T.Vector3(...p),
    d = new T.Vector3(...q).sub(A),
    g = new T.CapsuleGeometry(r, d.length(), 5, 12);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()));
  g.translate(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2);
  b.add(k, g, c);
}
/** A gloved hand closed around something. `s`: side of the palm. */
function fist(b: Body, [x, y, z]: P3, s: number) {
  b.box('matte', x + s * 0.012, y - 0.04, z - 0.005, 0.03, 0.082, 0.075, GLOVE);
  for (let i = 0; i < 4; i++) {
    const h = y + 0.03 - i * 0.02;
    cap(b, 'matte', [x + s * 0.018, h, z + 0.036], [x - s * 0.026, h - 0.002, z + 0.045], 0.0098, GLOVE);
    cap(b, 'matte', [x - s * 0.028, h - 0.002, z + 0.042], [x - s * 0.031, h - 0.004, z + 0.012], 0.0094, GLOVE);
  }
  cap(b, 'matte', [x + s * 0.014, y + 0.034, z - 0.01], [x - s * 0.004, y + 0.05, z + 0.03], 0.0112, GLOVE);
}
function sleeve(b: Body, p: P3, elbow: P3) {
  const at = (k: number): P3 => [
    p[0] + (elbow[0] - p[0]) * k,
    p[1] - 0.02 + (elbow[1] - p[1]) * k,
    p[2] + (elbow[2] - p[2]) * k,
  ];
  b.rod('matte', at(0.04), at(0.17), 0.034, GLOVE, 0.03, 18).rod('matte', at(0.15), at(1), 0.062, SLEEVE, 0.04, 20);
  for (let i = 0; i < 4; i++)
    b.rod('matte', at(0.2 + i * 0.13), at(0.235 + i * 0.13), 0.046 + i * 0.0035, '#566242', 0.044 + i * 0.0035, 20);
}

/** Small things for one hand: grenade, smoke pot, dressing. Metres, held at the origin. */
export function trinket(k: 'nade' | 'fog' | 'aid'): T.Group {
  const b = new Body(),
    g = new T.Group();
  if (k === 'nade') {
    b.add('paint', new T.SphereGeometry(0.031, 24, 18).scale(1, 1.08, 1), '#4d5638')
      .rod('steel', [0, 0.03, 0], [0, 0.052, 0], 0.0125, STEEL, 0.011, 16)
      .slab(
        'steel',
        [
          [-0.006, 0.056],
          [0.012, 0.056],
          [0.036, 0.03],
          [0.036, -0.018],
          [0.032, -0.018],
          [0.031, 0.028],
          [0.01, 0.05],
          [-0.006, 0.05],
        ],
        0.011,
        WORN,
        0,
        0.001,
      )
      .add('steel', new T.TorusGeometry(0.0115, 0.0013, 8, 20).translate(-0.02, 0.05, -0.004), WORN)
      .add(
        'paint',
        ring(0.0305, 0.0314, 0.005, -0.0025)
          .rotateX(Math.PI / 2)
          .translate(0, 0.012, 0),
        '#c9a63a',
      );
  } else if (k === 'fog') {
    b.rod('paint', [0, -0.06, 0], [0, 0.06, 0], 0.029, '#6e756c', undefined, 24)
      .rod('paint', [0, 0.012, 0], [0, 0.03, 0], 0.0294, '#d8dbd6', undefined, 24)
      .rod('steel', [0, 0.06, 0], [0, 0.08, 0], 0.0115, STEEL, 0.01, 14)
      .slab(
        'steel',
        [
          [-0.005, 0.084],
          [0.012, 0.084],
          [0.034, 0.062],
          [0.034, 0.0],
          [0.031, 0.0],
          [0.03, 0.06],
          [0.01, 0.079],
          [-0.005, 0.079],
        ],
        0.011,
        WORN,
        0,
        0.001,
      );
  } else {
    b.rod('matte', [-0.03, 0, 0], [0.03, 0, 0], 0.024, '#d9d4c6', undefined, 24)
      .rod('matte', [-0.0304, 0, 0], [0.0304, 0, 0], 0.008, '#b8b2a1', undefined, 16)
      .box('matte', 0, -0.024, 0.03, 0.058, 0.0014, 0.05, '#e4dfd2', 0.3);
  }
  const m = b.build(false);
  m.scale.setScalar(M);
  g.add(m);
  return g;
}
