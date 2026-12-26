/**
 * What drives through the streets. Each body is given by its side view and bent by bodywork.ts, with more or fewer
 * stations according to how close one looks. White takes the colour of the instance.
 */
import * as T from 'three';
import { bend, disc, type Pod, plate, pod, type Shape, wheel } from './bodywork.ts';
import { Kit } from './models.ts';

const GLASS = '#22303c',
  DARK = '#2b2f35',
  RIM = '#b4bbc0';
/** Set while a model is made for close views: same car, finer hands (see bodywork.ts). */
let fine = false;
function wheels(k: Kit, w: number, z: number[], r: number) {
  if (fine) {
    for (const Z of z)
      for (const s of [-1, 1]) {
        wheel(k, s * (w - 0.001), Z, r);
      }
    return;
  }
  for (const Z of z) for (const s of [-1, 1]) disc(k, s * w, Z, r, 0.022);
}
/** Lamps at the back of an open bed. They only shine at night. */
function tails(k: Kit, x: number, y: number, z: number, w = 0.021) {
  for (const s of [-1, 1]) k.box(s * x, y, z, w, 0.01, 0.005, '#d8281f', 0.7);
}
/** Mirrors of whatever is too tall for a mirror inside. */
function mirrors(k: Kit, x: number, y: number, z: number) {
  for (const s of [-1, 1])
    k.box(s * (x + 0.006), y + 0.004, z, 0.012, 0.016, 0.005, DARK).box(s * x, y + 0.017, z, 0.014, 0.002, 0.002, DARK);
}
/** Body, windows all around, roof: any private car. At rest its lamps are out. */
const motor = (k: Kit, s: Shape, rest = false) => bend(k, s, !rest, fine && !rest);
const sedan: Shape = {
  body: [
    [-0.136, 0.02],
    [-0.14, 0.05],
    [-0.128, 0.061],
    [-0.08, 0.064],
    [0.062, 0.064],
    [0.126, 0.054],
    [0.138, 0.042],
    [0.136, 0.02],
  ],
  glass: [
    [-0.098, 0.062],
    [-0.062, 0.1],
    [0.018, 0.1],
    [0.066, 0.062],
  ],
  roof: [-0.064, 0.02, 0.1],
  wheels: [-0.084, 0.086],
};
const hatch: Shape = {
  body: [
    [-0.127, 0.02],
    [-0.132, 0.066],
    [0.056, 0.066],
    [0.114, 0.057],
    [0.13, 0.044],
    [0.128, 0.02],
  ],
  glass: [
    [-0.127, 0.064],
    [-0.102, 0.107],
    [0.012, 0.107],
    [0.066, 0.064],
  ],
  roof: [-0.108, 0.014, 0.107],
  wheels: [-0.083, 0.084],
};
const suv: Shape = {
  body: [
    [-0.132, 0.026],
    [-0.136, 0.078],
    [0.056, 0.078],
    [0.122, 0.07],
    [0.134, 0.054],
    [0.132, 0.026],
  ],
  glass: [
    [-0.132, 0.076],
    [-0.12, 0.124],
    [0.014, 0.124],
    [0.06, 0.076],
  ],
  roof: [-0.123, 0.017, 0.124],
  wheels: [-0.084, 0.084],
  r: 0.029,
  half: 0.067,
};
const sport: Shape = {
  body: [
    [-0.134, 0.018],
    [-0.138, 0.054],
    [-0.09, 0.058],
    [0.05, 0.056],
    [0.098, 0.052],
    [0.13, 0.042],
    [0.14, 0.03],
    [0.136, 0.018],
  ],
  glass: [
    [-0.112, 0.054],
    [-0.05, 0.082],
    [-0.004, 0.082],
    [0.056, 0.048],
  ],
  roof: [-0.054, -0.002, 0.082],
  wheels: [-0.086, 0.088],
  half: 0.066,
};
/** What people drive once a town has moved on from petrol: one line from the nose to the tail. */
const pebble: Shape = {
  body: [
    [-0.13, 0.02],
    [-0.137, 0.05],
    [-0.128, 0.068],
    [-0.06, 0.071],
    [0.05, 0.067],
    [0.112, 0.056],
    [0.133, 0.043],
    [0.132, 0.02],
  ],
  glass: [
    [-0.12, 0.066],
    [-0.058, 0.106],
    [0.012, 0.108],
    [0.082, 0.062],
  ],
  roof: [-0.062, 0.014, 0.108],
  wheels: [-0.086, 0.088],
  r: 0.027,
  half: 0.065,
  volt: true,
};
/** Straight load space behind a cab: vans, campers, ambulances. */
function box(k: Kit, long: number, tall: number, c: string, cab = 0.05) {
  const f = long / 2,
    h = 0.066,
    axles = [-f * 0.6, f * 0.62];
  k.box(0, 0.016, 0, h * 2 - 0.05, 0.012, long * 0.97, DARK);
  pod(
    k,
    {
      top: [
        [-f, tall],
        [f - cab - 0.036, tall],
        [f - cab - 0.02, tall - 0.008],
        [f - cab * 0.55, 0.079],
        [f - 0.007, 0.062],
        [f, 0.044],
      ],
      ...{ half: h, sill: 0.0165, belt: 0.074, lintel: Math.min(0.111, tall - 0.014), paint: c, screen: 0.08 },
      ...{ panes: [], door: f - cab - 0.05, wheels: axles, r: 0.026, lamps: [0.044, 0.056], tail: [0.044, 0.07] },
    },
    fine,
  );
  mirrors(k, h + 0.004, 0.076, f - cab * 0.55 - 0.012);
  if (!fine) return;
  for (const s of [-1, 1]) {
    k.box(s * (h + 0.0002), 0.064, f - cab - 0.043, 0.0024, 0.0024, 0.013, RIM);
    // The sliding door on its rail, wipers, hinges.
    k.box(s * h, 0.068, -f * 0.2, 0.0012, 0.0016, long * 0.36, DARK);
    k.box(s * h * 0.3 - 0.006, 0.0815, f - cab * 0.55 + 0.0035, 0.036, 0.0012, 0.0016, DARK, 0, 0.1);
    for (const y of [0.05, tall - 0.026]) k.box(s * (h - 0.004), y, -f - 0.001, 0.008, 0.007, 0.004, RIM);
  }
  k.box(0, 0.019, -f - 0.001, h * 1.8, 0.01, 0.008, DARK);
  plate(k, 0.031, f + 0.0004, 1);
  plate(k, 0.04, -f - 0.0014, -1);
}
/** Draws at the origin, facing +z, then sets the result down somewhere else. */
function set(k: Kit, x: number, y: number, z: number, ry: number, s: number, draw: (k: Kit) => void) {
  const { p, n } = k,
    from = p.length,
    [c, q] = [Math.cos(ry), Math.sin(ry)];
  draw(k);
  for (let i = from; i < p.length; i += 3) {
    const [a, b, e, f] = [p[i] * s, p[i + 2] * s, n[i], n[i + 2]];
    p[i] = x + a * c + b * q;
    p[i + 1] = y + p[i + 1] * s;
    p[i + 2] = z - a * q + b * c;
    n[i] = e * c + f * q;
    n[i + 2] = -e * q + f * c;
  }
}
/** Working van with the band of its service along the sides, and a blue light if it is in a hurry. */
export function utility(
  k: Kit,
  x: number,
  z: number,
  ry: number,
  long: number,
  c: string,
  band: string,
  blue: boolean,
) {
  set(k, x, 0.02, z, ry, long / 0.29, () => {
    box(k, 0.29, 0.128, c);
    for (const s of [-1, 1]) k.box(s * 0.0648, 0.05, -0.035, 0.004, 0.016, 0.205, band);
    k.box(0, 0.026, -0.1455, 0.004, 0.094, 0.002, DARK);
    if (blue) k.box(0, 0.128, 0.035, 0.09, 0.012, 0.018, '#4aa3ff', 1);
  });
}
/** Town bus: a raked windscreen, panes from end to end, two doors on the kerb side. */
export function coach(k: Kit, c = '#2a9d8f') {
  const f = 0.24,
    h = 0.073;
  k.box(0, 0.018, 0, h * 2 - 0.05, 0.012, f * 1.95, DARK);
  pod(
    k,
    {
      top: [
        [-f, 0.162],
        [f - 0.03, 0.162],
        [f - 0.016, 0.148],
        [f - 0.002, 0.07],
        [f, 0.05],
      ],
      ...{ half: h, sill: 0.018, belt: 0.08, lintel: 0.142, paint: c, roof: '#f3f4f2', rear: true, screen: 0.062 },
      panes: Array.from({ length: 6 }, (_, i) => [-f + 0.026 + i * 0.0605, -f + 0.084 + i * 0.0605]),
      ...{ door: 0.154, wheels: [-0.145, 0.125], r: 0.029, lamps: [0.04, 0.051], tail: [0.05, 0.08] },
    },
    fine,
  );
  for (const s of [-1, 1]) k.box(s * h * 1.001, 0.064, -0.01, 0.0012, 0.006, 0.4, '#f3f4f2');
  // Doors on the kerb side: two leaves of glass each.
  for (const z of [0.182, -0.03]) {
    k.box(-h * 0.99, 0.024, z, 0.004, 0.112, 0.05, '#23292f');
    for (const d of [-0.0118, 0.0118]) k.box(-h * 1.008, 0.029, z + d, 0.002, 0.1, 0.0205, '#3a4a57');
  }
  // Air conditioning on the roof, destination above the windscreen.
  k.box(0, 0.161, -0.07, 0.085, 0.014, 0.16, '#c9d0d2').box(0, 0.144, f - 0.0165, 0.1, 0.012, 0.004, '#ffc861', 1);
  mirrors(k, h + 0.004, 0.118, f - 0.01);
}
/** Cab forward: one tall pane in front, a window in each door. */
const CAB: Pod = {
  top: [
    [0.108, 0.148],
    [0.172, 0.148],
    [0.186, 0.138],
    [0.2005, 0.088],
    [0.206, 0.05],
  ],
  ...{ half: 0.068, sill: 0.02, belt: 0.09, lintel: 0.134, paint: '#ffffff', panes: [], door: 0.124, screen: 0.088 },
  ...{ wheels: [0.15], r: 0.03, lamps: [0.036, 0.047] },
};
/** Fire engine: cab, lockers with their shutters, and the ladder on the roof. */
export function engine(k: Kit) {
  k.box(0, 0.026, -0.01, 0.1, 0.018, 0.4, DARK);
  pod(k, { ...CAB, half: 0.072, paint: '#d63427' }, fine);
  mirrors(k, 0.076, 0.104, 0.188);
  k.box(0, 0.044, -0.06, 0.146, 0.104, 0.29, '#d63427').box(0, 0.066, 0, 0.1475, 0.012, 0.39, '#f3efe6');
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) k.box(s * 0.073, 0.082, -0.155 + i * 0.088, 0.003, 0.056, 0.074, '#b9c0c4');
    k.box(s * 0.024, 0.16, -0.03, 0.006, 0.008, 0.38, '#d5d9da');
  }
  for (let i = 0; i < 9; i++) k.box(0, 0.161, -0.2 + i * 0.043, 0.048, 0.005, 0.006, '#d5d9da');
  k.box(0, 0.148, -0.16, 0.05, 0.012, 0.03, '#8b979d').box(0, 0.142, 0.13, 0.11, 0.014, 0.02, '#4aa3ff', 1);
  wheels(k, 0.064, [-0.125], 0.03);
  tails(k, 0.056, 0.05, -0.2065);
}
const beacon = (k: Kit, y: number, z: number, c: string) => k.box(0, y, z, 0.05, 0.011, 0.014, c, 1);
type Model = (k: Kit) => void;
/** Chassis and cab of a lorry, cab forward. White takes the colour of the company. */
export function truck(k: Kit, paint = '#ffffff') {
  k.box(0, 0.026, -0.02, 0.09, 0.018, 0.42, DARK);
  pod(k, { ...CAB, paint }, fine);
  mirrors(k, 0.072, 0.104, 0.188);
  wheels(k, 0.06, [-0.17, -0.106], 0.03);
  tails(k, 0.05, 0.04, -0.234);
}
/** What a tipper carries, unless its owner says otherwise. */
export const EARTH = '#7d7468';
/** Lorry of the army engineers: tool lockers, spare timber, and a folding crane behind the cab. */
export function sapper(k: Kit) {
  const OLIVE = '#6b7552',
    ARM = '#d9a53a',
    rod = (a: [number, number, number], b: [number, number, number], w: number, c: string) => {
      const A = new T.Vector3(...a),
        d = new T.Vector3(...b).sub(A),
        g = new T.BoxGeometry(w, d.length(), w);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()));
      g.translate(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2);
      k.add(g, c);
    };
  truck(k, OLIVE);
  k.box(0, 0.05, -0.085, 0.134, 0.012, 0.29, '#565f42');
  for (const s of [-1, 1]) {
    // Lockers under the bed, low sides with their posts, a mudguard over each axle.
    k.box(s * 0.054, 0.02, 0.02, 0.022, 0.03, 0.1, '#565f42').box(
      s * 0.0655,
      0.033,
      0.02,
      0.002,
      0.004,
      0.012,
      '#c9cfb8',
    );
    k.box(s * 0.066, 0.062, -0.115, 0.004, 0.022, 0.23, OLIVE);
    for (const z of [-0.225, -0.15, -0.075, -0.005]) k.box(s * 0.0685, 0.056, z, 0.003, 0.032, 0.006, '#565f42');
    // Feet that hold the lorry when it lifts.
    k.box(s * 0.072, 0.012, 0.075, 0.012, 0.05, 0.012, '#8d999f').box(
      s * 0.072,
      0.008,
      0.075,
      0.022,
      0.005,
      0.022,
      DARK,
    );
  }
  k.box(0, 0.062, -0.232, 0.134, 0.022, 0.004, OLIVE);
  for (let i = 0; i < 4; i++)
    k.box(-0.036 + (i % 2) * 0.018, 0.062 + (i >> 1) * 0.013, -0.13, 0.016, 0.011, 0.19, i % 3 ? '#b98f58' : '#a57d4a');
  k.box(0.034, 0.062, -0.18, 0.05, 0.034, 0.07, '#4c5540').box(0.034, 0.062, -0.1, 0.044, 0.024, 0.05, '#7d6a48');
  k.cyl(0, 0.062, 0.078, 0.022, 0.026, 0.028, DARK, 10);
  rod([0, 0.085, 0.078], [0, 0.205, 0.07], 0.017, ARM);
  rod([0, 0.2, 0.074], [0.01, 0.172, -0.09], 0.014, ARM);
  rod([0.01, 0.174, -0.086], [0.014, 0.12, -0.15], 0.01, ARM);
  rod([0, 0.13, 0.066], [0.004, 0.19, 0.014], 0.007, '#c9d0d2');
  rod([0.014, 0.12, -0.15], [0.014, 0.102, -0.15], 0.004, DARK);
  k.box(0.014, 0.092, -0.15, 0.012, 0.012, 0.007, '#c8543f');
  // The mark of the town on the roof, and a beacon.
  k.box(0, 0.147, 0.138, 0.07, 0.004, 0.034, '#ffffff').box(-0.045, 0.147, 0.14, 0.014, 0.012, 0.014, '#ffa726', 0.7);
}
const MODELS = {
  sedan: (k) => motor(k, sedan),
  hatch: (k) => motor(k, hatch),
  suv: (k) => {
    motor(k, suv);
    for (const s of [-1, 1]) k.box(s * 0.04, 0.129, -0.05, 0.005, 0.005, 0.12, '#8b9298');
  },
  // Low, wide, with a wing nobody needs in town.
  sport: (k) => {
    motor(k, sport);
    k.box(0, 0.068, -0.126, 0.116, 0.004, 0.02, '#ffffff');
    for (const s of [-1, 1]) k.box(s * 0.042, 0.054, -0.126, 0.005, 0.015, 0.012, DARK);
  },
  taxi: (k) => {
    motor(k, sedan);
    k.box(0, 0.105, -0.02, 0.05, 0.013, 0.018, '#ffe9a0', 1);
    for (const s of [-1, 1])
      for (let i = 0; i < 6; i++) k.box(s * 0.0642, 0.044, -0.06 + i * 0.022, 0.002, 0.009, 0.011, '#23262b');
  },
  pickup: (k) => {
    motor(k, {
      ...suv,
      glass: [
        [-0.034, 0.076],
        [-0.03, 0.12],
        [0.018, 0.12],
        [0.06, 0.076],
      ],
      roof: [-0.033, 0.021, 0.12],
    });
    // The load bed, and what it carries.
    k.box(0, 0.0785, -0.086, 0.108, 0.002, 0.088, DARK)
      .box(0.02, 0.079, -0.098, 0.05, 0.026, 0.05, '#a9814f')
      .box(-0.03, 0.079, -0.07, 0.032, 0.018, 0.036, '#6f8c4a');
  },
  van: (k) => {
    // As long as a car: it parks in the same places.
    box(k, 0.276, 0.128, '#ffffff');
    k.box(0, 0.026, -0.1385, 0.004, 0.094, 0.002, DARK);
  },
  camper: (k) => {
    // A van one sleeps in: no longer than the place it parks in either.
    box(k, 0.272, 0.142, '#f1ede2', 0.052);
    for (const s of [-1, 1])
      k.box(s * 0.0652, 0.052, -0.038, 0.003, 0.012, 0.185, '#ffffff')
        .box(s * 0.0642, 0.086, -0.082, 0.004, 0.026, 0.055, GLASS)
        .box(s * 0.0642, 0.086, -0.006, 0.004, 0.026, 0.046, GLASS);
    k.box(0, 0.142, -0.075, 0.05, 0.01, 0.045, '#cfd4d6').box(0, 0.142, 0.0, 0.07, 0.004, 0.055, '#24405e');
    k.box(0, 0.05, -0.139, 0.05, 0.03, 0.006, '#5b6167');
  },
  // Lorries: the same cab, in the colours of the company, and a body for each trade.
  lorry: (k) => {
    truck(k);
    k.box(0, 0.046, -0.068, 0.142, 0.124, 0.33, '#e9e4d8').box(0, 0.17, -0.068, 0.134, 0.006, 0.322, '#d8d2c2');
    for (let i = 0; i < 5; i++) k.box(0, 0.046, -0.21 + i * 0.071, 0.1445, 0.1245, 0.005, '#c9c2b0');
    // Name of the company along the sheet.
    for (const s of [-1, 1]) k.box(s * 0.0725, 0.078, -0.068, 0.002, 0.044, 0.25, '#ffffff');
  },
  tipper: (k) => {
    truck(k);
    k.box(0, 0.044, -0.068, 0.12, 0.012, 0.32, '#59636a');
    for (const s of [-1, 1]) {
      k.box(s * 0.066, 0.056, -0.068, 0.008, 0.07, 0.32, '#ffffff');
      for (let i = 0; i < 6; i++) k.box(s * 0.071, 0.056, -0.21 + i * 0.057, 0.005, 0.068, 0.008, '#8b9298');
    }
    k.box(0, 0.056, 0.092, 0.138, 0.094, 0.008, '#ffffff').box(0, 0.056, -0.228, 0.138, 0.07, 0.008, '#8b9298');
    // Gravel, heaped a little unevenly.
    const g = new T.SphereGeometry(1, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [X, Y, Z] = [p.getX(i), p.getY(i), p.getZ(i)],
        square = Math.max(Math.abs(X), Math.abs(Z)) / Math.hypot(X, Z) || 1,
        n = 1 + 0.1 * Math.sin(X * 7 + Z * 5) * Math.cos(Z * 9);
      p.setXYZ(i, (X / square) * 0.0615, 0.108 + Y * 0.03 * n, -0.068 + (Z / square) * 0.155);
    }
    g.computeVertexNormals();
    k.add(g, EARTH);
  },
  tanker: (k) => {
    truck(k);
    const g = new T.CylinderGeometry(0.056, 0.056, 0.32, 14);
    g.rotateX(Math.PI / 2);
    g.scale(1.18, 1, 1);
    g.translate(0, 0.106, -0.068);
    k.add(g, '#e6eaec');
    for (const z of [-0.2, -0.068, 0.064]) {
      const r = new T.CylinderGeometry(0.0575, 0.0575, 0.01, 14);
      r.rotateX(Math.PI / 2);
      r.scale(1.18, 1, 1);
      r.translate(0, 0.106, z);
      k.add(r, '#ffffff');
      k.box(0, 0.16, z, 0.03, 0.01, 0.03, '#59636a');
    }
    k.box(0, 0.163, -0.068, 0.034, 0.003, 0.29, '#8b9298').box(0, 0.085, -0.2295, 0.03, 0.02, 0.003, '#f08a24');
    for (const s of [-1, 1]) k.box(s * 0.045, 0.042, -0.068, 0.02, 0.02, 0.24, '#59636a');
  },
  logger: (k) => {
    truck(k);
    k.box(0, 0.044, -0.068, 0.1, 0.012, 0.33, '#39424a');
    for (const z of [-0.2, -0.09, 0.03])
      for (const s of [-1, 1]) k.box(s * 0.064, 0.05, z, 0.006, 0.1, 0.008, '#59636a');
    k.box(0, 0.05, 0.095, 0.13, 0.11, 0.006, '#59636a');
    const bark = ['#7a5a3c', '#84664a', '#6f5238', '#8d6d4c'];
    let n = 0;
    for (const [y, l] of [
      [0.07, [-0.044, -0.015, 0.015, 0.044]],
      [0.096, [-0.03, 0, 0.03]],
      [0.121, [-0.015, 0.016]],
    ] as [number, number[]][])
      for (const x of l) {
        const log = new T.CylinderGeometry(0.0145, 0.0135, 0.31 + (n % 3) * 0.012, 14, 1, true);
        log.rotateX(Math.PI / 2);
        log.translate(x, y, -0.072);
        k.add(log, bark[n++ % 4]);
        k.add(new T.CircleGeometry(0.0135, 14).rotateY(Math.PI).translate(x, y, -0.2275 - (n % 3) * 0.001), '#d9b98a');
      }
  },
  carrier: (k) => {
    truck(k);
    for (const y of [0.044, 0.118]) k.box(0, y, -0.068, 0.13, 0.006, 0.34, '#59636a');
    for (const z of [-0.23, -0.068, 0.09])
      for (const s of [-1, 1]) k.box(s * 0.064, 0.044, z, 0.007, 0.08, 0.01, '#ffffff');
    const tint = ['#a8322b', '#2f4f80', '#e4e6e6', '#3b4046'];
    // New cars, the same as on the roads.
    [
      [0.05, -0.158],
      [0.05, 0.012],
      [0.124, -0.158],
      [0.124, 0.012],
    ].forEach(([y, z], i) => {
      const from = k.c.length;
      set(k, 0, y - 0.003, z, 0, 0.7, () => bend(k, i % 3 ? hatch : sedan, false, false));
      // Their own paint, not the one of the haulier.
      const c = new T.Color(tint[i]);
      for (let j = from; j < k.c.length; j += 3)
        if (k.c[j] > 0.98 && k.c[j + 2] > 0.98) k.c.splice(j, 3, c.r, c.g, c.b);
    });
  },
  // Concrete: a drum with its spiral in the colours of the firm, the hopper above, the chute behind.
  mixer: (k) => {
    truck(k);
    k.box(0, 0.044, -0.068, 0.1, 0.014, 0.33, '#39424a');
    const turn = (g: T.BufferGeometry) => {
        g.rotateX(Math.PI / 2 - 0.16);
        g.translate(0, 0.116, -0.062);
        return g;
      },
      ring = (y: number, r: number, R: number, h: number) => {
        const g = new T.CylinderGeometry(R, r, h, 14, 1, true);
        g.translate(0, y, 0);
        return turn(g);
      };
    k.add(ring(0.075, 0.062, 0.045, 0.07), '#e6e2d8')
      .add(ring(0, 0.064, 0.062, 0.08), '#e6e2d8')
      .add(ring(-0.085, 0.032, 0.064, 0.09), '#e6e2d8');
    for (const [y, r] of [
      [0.07, 0.056],
      [0.02, 0.0655],
      [-0.03, 0.0655],
      [-0.075, 0.052],
    ])
      k.add(ring(y, r, r * 0.985, 0.014), '#ffffff');
    k.box(0, 0.05, 0.075, 0.06, 0.075, 0.016, '#59636a').box(0, 0.05, -0.185, 0.09, 0.062, 0.012, '#59636a');
    k.box(0, 0.158, -0.212, 0.056, 0.026, 0.034, '#8b9298')
      .box(-0.024, 0.1, -0.215, 0.006, 0.06, 0.008, '#59636a')
      .box(0.024, 0.1, -0.215, 0.006, 0.06, 0.008, '#59636a')
      .box(0, 0.066, -0.236, 0.03, 0.052, 0.01, '#8b9298');
    k.box(0.05, 0.05, 0.088, 0.03, 0.04, 0.026, '#cfd6da');
  },
  // Beams and planks strapped on an open bed, with a small crane behind the cab.
  flatbed: (k) => {
    truck(k);
    k.box(0, 0.044, -0.068, 0.134, 0.012, 0.33, '#6b5a45').box(0, 0.056, 0.094, 0.13, 0.07, 0.008, '#ffffff');
    for (const s of [-1, 1]) k.box(s * 0.066, 0.048, -0.068, 0.005, 0.016, 0.33, '#ffffff');
    for (const x of [-0.042, -0.014, 0.014, 0.042])
      k.box(x, 0.058, -0.075, 0.02, 0.004, 0.3, '#a4532f')
        .box(x, 0.062, -0.075, 0.005, 0.014, 0.3, '#a4532f')
        .box(x, 0.076, -0.075, 0.02, 0.004, 0.3, '#b9623a');
    for (const [y, w] of [
      [0.081, 0.09],
      [0.09, 0.09],
      [0.099, 0.074],
    ])
      k.box(0, y, -0.085, w, 0.008, 0.24, y > 0.095 ? '#d8b071' : '#c99f5f');
    for (const z of [-0.17, 0.0]) k.box(0, 0.058, z, 0.102, 0.051, 0.006, '#f0a92e');
    k.box(0, 0.056, 0.078, 0.02, 0.1, 0.02, '#f0a92e').box(0.03, 0.146, 0.06, 0.075, 0.014, 0.016, '#f0a92e');
  },
  police: (k) => {
    motor(k, hatch);
    for (const s of [-1, 1]) k.box(s * 0.0638, 0.042, 0, 0.0022, 0.012, 0.094, '#1f4fa3');
    beacon(k, 0.113, -0.04, '#3f8cff');
  },
} satisfies Record<string, Model>;
export type VehicleKind = keyof typeof MODELS;
export const FLEET = Object.keys(MODELS) as VehicleKind[];
/** Colours cars are really sold in: white, greys and black first, then blue, red, and the odd original. */
export const PAINT = [
  ...['#f1f3f4', '#f1f3f4', '#e4e6e6', '#b9bfc3', '#b9bfc3', '#8b9298', '#8b9298', '#5b6167', '#3b4046', '#3b4046'],
  ...['#24272b', '#24272b', '#2f4f80', '#3f6fa0', '#22395c', '#a8322b', '#c0453a', '#7a2a2c', '#d8cdb6', '#5a6b50'],
  ...['#d08a35', '#6fa3b5'],
];
/** Something at rest in a yard, triangle by triangle: corners, their normals, colour. No colour: the paint of its owner. */
export type Still = { v: number[][]; n: number[][]; c: string }[];
const STILL = { sedan, hatch, suv, sport },
  stills = new Map<string, Still>();
/** Which car stands in a drive. `u`: 0 to 1. */
export const stillOf = (u: number) => (u < 0.34 ? 'hatch' : u < 0.66 ? 'sedan' : u < 0.95 ? 'suv' : 'sport');
/** The same cars as on the roads, for drives, forecourts and staff car parks: nothing in town is a box on four wheels. */
export function still(kind: keyof typeof STILL | 'lorry' | 'tipper'): Still {
  let l = stills.get(kind);
  if (!l) {
    const k = new Kit(),
      hex = new T.Color();
    if (kind === 'lorry' || kind === 'tipper') MODELS[kind](k);
    else motor(k, STILL[kind], true);
    const three = (a: number[], i: number) => [0, 3, 6].map((j) => a.slice(i + j, i + j + 3));
    l = Array.from({ length: k.p.length / 9 }, (_, t) => {
      const [r, g, b] = k.c.slice(t * 9, t * 9 + 3);
      return {
        v: three(k.p, t * 9),
        n: three(k.n, t * 9),
        c: r + g + b > 2.99 ? '' : `#${hex.setRGB(r, g, b).getHexString()}`,
      };
    });
    stills.set(kind, l);
  }
  return l;
}
/** How common each kind is, out of a hundred. */
const SHARE: Record<VehicleKind, number> = {
  sedan: 26,
  hatch: 28,
  suv: 19,
  sport: 4,
  taxi: 5,
  pickup: 7,
  van: 9,
  camper: 2,
  // Those belong to a company, or to the town: nobody goes shopping in them.
  lorry: 0,
  mixer: 0,
  flatbed: 0,
  tipper: 0,
  tanker: 0,
  logger: 0,
  carrier: 0,
  police: 0,
};
/** The vehicle somebody drives, the same all their life. `u`: 0 to 1, drawn from their number. */
export function vehicleOf(u: number): VehicleKind {
  let left = u * 100;
  for (const k of FLEET) {
    left -= SHARE[k];
    if (left < 0) return k;
  }
  return 'sedan';
}
/** Colour a trade gives to its vehicles, or '' for the taste of the owner. */
export const LIVERY: Partial<Record<VehicleKind, string>> = { taxi: '#f2b92e', police: '#f3f5f6', camper: '#3f8f8a' };
/** Those a driver can be drawn in, seen from the pavement (see saloon.ts). */
export const isCar = (k: VehicleKind) =>
  k === 'sedan' || k === 'hatch' || k === 'taxi' || k === 'police' || k === 'sport';
/** The same car inside a bigger model. */
export const sketch = (k: Kit, kind: VehicleKind) => MODELS[kind](k);
/** Whatever is drawn meanwhile has everything one sees from the pavement. */
export function finely(draw: () => void) {
  const was = fine;
  fine = true;
  draw();
  fine = was;
}
const HEAVY = new Set<string>(['lorry', 'tipper', 'tanker', 'logger', 'carrier', 'mixer', 'flatbed']),
  /** Half the length of a lorry: two of them parked in a row leave room for somebody who wheels a motorbike between. */
  LORRY = 0.206;
/** Brings a lorry to its length, the middle of it over the middle of its place. */
function trim(k: Kit) {
  let [a, b] = [1e9, -1e9];
  for (let i = 2; i < k.p.length; i += 3) {
    a = Math.min(a, k.p[i]);
    b = Math.max(b, k.p[i]);
  }
  const s = (LORRY * 2) / (b - a),
    mid = (a + b) / 2;
  for (let i = 2; i < k.p.length; i += 3) k.p[i] = (k.p[i] - mid) * s;
}
export function vehicle(kind: VehicleKind | 'volt', close = false) {
  const k = new Kit();
  fine = close;
  if (kind === 'volt') motor(k, pebble);
  else MODELS[kind](k);
  fine = false;
  if (HEAVY.has(kind)) trim(k);
  return k.build();
}

/** Two cones of light lying on the road, brighter near the bumper, fading ahead and on both sides. */
export function headlight() {
  const p: number[] = [],
    c: number[] = [],
    rows = 6,
    cols = 6,
    at = (u: number, v: number) => {
      const half = 0.05 + u * 0.17;
      return [(v * 2 - 1) * half, 0, u * 0.78];
    },
    lit = (u: number, v: number) => {
      const side = Math.abs(v * 2 - 1),
        q = (1 - u) ** 1.5 * Math.max(0, 1 - side ** 2) * Math.min(1, u * 7 + 0.35);
      return [q, q * 0.86, q * 0.58];
    };
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++) {
      const q = [
        [i, j],
        [i + 1, j],
        [i + 1, j + 1],
        [i, j],
        [i + 1, j + 1],
        [i, j + 1],
      ];
      for (const [a, b] of q) {
        p.push(...at(a / rows, b / cols));
        c.push(...lit(a / rows, b / cols));
      }
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  return g;
}
export const headlightMat = () =>
  new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });

/** Police patrol, on the road among the others. */
export const cop = (k: Kit) => MODELS.police(k);
