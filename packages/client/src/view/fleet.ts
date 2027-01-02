/**
 * What drives through the streets. Each body is given by its side view and bent by bodywork.ts, with more or fewer
 * stations according to how close one looks. White takes the colour of the instance.
 */
import type { Garb, Wear } from '@mandat/shared';
import * as T from 'three';
import { bend, plate, pod, type Shape } from './bodywork.ts';
import { soft } from './forge.ts';
import { LORRIES, rig } from './lorries.ts';
import { Kit } from './models.ts';

const GLASS = '#22303c',
  DARK = '#2b2f35',
  RIM = '#b4bbc0';
/** Set while a model is made for close views: same car, finer hands (see bodywork.ts). */
let fine = false;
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
/** Town car: short, upright, a wheel at each corner. */
const city: Shape = {
  body: [
    [-0.104, 0.021],
    [-0.108, 0.07],
    [0.054, 0.07],
    [0.094, 0.06],
    [0.107, 0.045],
    [0.105, 0.021],
  ],
  glass: [
    [-0.105, 0.068],
    [-0.09, 0.113],
    [0.01, 0.113],
    [0.06, 0.068],
  ],
  roof: [-0.093, 0.012, 0.113],
  wheels: [-0.074, 0.072],
  r: 0.0225,
  half: 0.059,
};
/** Estate: the nose of a saloon, and the roof carried on to the tailgate for the dog and the luggage. */
const estate: Shape = {
  body: [
    [-0.139, 0.02],
    [-0.143, 0.064],
    [0.058, 0.065],
    [0.124, 0.055],
    [0.139, 0.042],
    [0.137, 0.02],
  ],
  glass: [
    [-0.139, 0.063],
    [-0.118, 0.102],
    [0.014, 0.103],
    [0.066, 0.063],
  ],
  roof: [-0.121, 0.016, 0.103],
  wheels: [-0.086, 0.087],
};
/** People carrier: one line from the bumper to a high roof, seven seats underneath. */
const mpv: Shape = {
  body: [
    [-0.135, 0.022],
    [-0.139, 0.076],
    [0.07, 0.076],
    [0.122, 0.062],
    [0.137, 0.046],
    [0.135, 0.022],
  ],
  glass: [
    [-0.135, 0.074],
    [-0.123, 0.127],
    [0.02, 0.127],
    [0.092, 0.07],
  ],
  roof: [-0.126, 0.024, 0.127],
  wheels: [-0.086, 0.09],
  r: 0.0255,
  half: 0.066,
};
/** Long saloon of those who can afford one: a long bonnet, a low roof, a short boot. */
const grand: Shape = {
  body: [
    [-0.14, 0.019],
    [-0.144, 0.052],
    [-0.134, 0.063],
    [-0.09, 0.066],
    [0.05, 0.065],
    [0.128, 0.057],
    [0.143, 0.045],
    [0.142, 0.019],
  ],
  glass: [
    [-0.114, 0.064],
    [-0.066, 0.099],
    [0.0, 0.1],
    [0.054, 0.063],
  ],
  roof: [-0.07, 0.002, 0.1],
  wheels: [-0.087, 0.094],
  r: 0.0265,
  half: 0.067,
};
/** An old one, all straight lines, kept by those who have had it for thirty years. */
const veteran: Shape = {
  body: [
    [-0.126, 0.023],
    [-0.13, 0.066],
    [-0.07, 0.068],
    [0.05, 0.068],
    [0.122, 0.065],
    [0.128, 0.05],
    [0.127, 0.023],
  ],
  glass: [
    [-0.086, 0.066],
    [-0.07, 0.108],
    [0.024, 0.108],
    [0.046, 0.066],
  ],
  roof: [-0.072, 0.026, 0.108],
  wheels: [-0.079, 0.083],
  r: 0.0225,
  half: 0.059,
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
    for (const y of [0.05, tall - 0.026]) k.box(s * (h - 0.026), y, -f - 0.0006, 0.008, 0.006, 0.003, RIM);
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
    // Bands along the flank, stopped where the arch of the back wheel begins.
    for (const s of [-1, 1])
      k.box(s * 0.0648, 0.062, -0.035, 0.004, 0.009, 0.2, band).box(
        s * 0.0648,
        0.047,
        0.002,
        0.004,
        0.008,
        0.118,
        band,
      );
    k.box(0, 0.026, -0.1455, 0.004, 0.094, 0.002, DARK);
    if (blue) lightbar(k, 0.128, 0.035, 0.048);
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
/** Blue lamps in their bar across a roof. `half`: half its width. */
function lightbar(k: Kit, y: number, z: number, half: number) {
  soft(k, 0, y, z, half * 2, 0.004, 0.017, DARK, 0.0015);
  for (const s of [-1, 1]) soft(k, s * half * 0.66, y + 0.003, z, half * 0.62, 0.0085, 0.014, '#3f93ff', 0.0035, 1);
  k.box(0, y + 0.004, z, half * 0.6, 0.005, 0.012, '#dfe5e8', 0.3);
}
type Model = (k: Kit) => void;
/** Chassis and cab of a lorry. White takes the colour of the company. */
export const truck = (k: Kit, paint = '#ffffff') => rig(k, paint, fine);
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
/** Roof rails: two bars on their feet, as long as the roof of that very car, which they never leave. */
function rails(k: Kit, s: Shape) {
  const [t0, t1, top] = s.roof,
    x = (s.half ?? 0.063) * 0.62,
    z = (t0 + t1) / 2,
    l = t1 - t0 - 0.026;
  for (const q of [-1, 1]) {
    k.box(q * x, top + 0.0052, z, 0.0036, 0.0028, l, '#8b9298');
    for (const e of [-1, 0, 1]) k.box(q * x, top - 0.003, z + e * (l / 2 - 0.004), 0.0034, 0.0084, 0.007, '#8b9298');
  }
}
const MODELS = {
  sedan: (k) => motor(k, sedan),
  hatch: (k) => motor(k, hatch),
  suv: (k) => {
    motor(k, suv);
    rails(k, suv);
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
  // Lorries are drawn in lorries.ts.
  lorry: (k) => LORRIES.lorry(k, fine),
  tipper: (k) => LORRIES.tipper(k, fine),
  tanker: (k) => LORRIES.tanker(k, fine),
  logger: (k) => LORRIES.logger(k, fine),
  carrier: (k) => {
    LORRIES.decks(k, fine);
    const tint = ['#a8322b', '#2f4f80', '#e4e6e6', '#3b4046'];
    // New cars, the same as on the roads.
    [
      [0.062, -0.152],
      [0.062, 0.02],
      [0.1255, -0.152],
      [0.1255, 0.02],
    ].forEach(([y, z], i) => {
      const from = k.c.length;
      set(k, 0, y - 0.003, z, 0, 0.7, () => bend(k, i % 3 ? hatch : sedan, false, false));
      // Their own paint, not the one of the haulier.
      const c = new T.Color(tint[i]);
      for (let j = from; j < k.c.length; j += 3)
        if (k.c[j] > 0.98 && k.c[j + 2] > 0.98) k.c.splice(j, 3, c.r, c.g, c.b);
    });
  },
  mixer: (k) => LORRIES.mixer(k, fine),
  flatbed: (k) => LORRIES.flatbed(k, fine),
  police: (k) => {
    motor(k, hatch);
    for (const s of [-1, 1]) k.box(s * 0.0638, 0.042, 0, 0.0022, 0.012, 0.094, '#1f4fa3');
    lightbar(k, 0.1125, -0.04, 0.036);
  },
  // Newer ones at the end: the first seven are those a parking place is measured with.
  city: (k) => motor(k, city),
  estate: (k) => {
    motor(k, estate);
    rails(k, estate);
  },
  mpv: (k) => motor(k, mpv),
  grand: (k) => motor(k, grand),
  veteran: (k) => {
    motor(k, veteran);
    for (const z of [-0.1295, 0.1275]) k.box(0, 0.034, z, 0.11, 0.006, 0.006, RIM);
  },
  // Plumbers, electricians, fitters: ladders on the roof, the band of the firm along the sides.
  crafts: (k) => {
    box(k, 0.276, 0.122, '#ffffff');
    for (const s of [-1, 1]) k.box(s * 0.0652, 0.056, -0.04, 0.003, 0.02, 0.17, '#f4f2ea');
    for (const z of [-0.1, 0.03]) k.box(0, 0.1215, z, 0.11, 0.006, 0.006, DARK);
    for (const x of [-0.034, -0.006]) k.box(x, 0.1275, -0.03, 0.004, 0.006, 0.23, '#c9ced1');
    for (let i = 0; i < 9; i++) k.box(-0.02, 0.1285, -0.135 + i * 0.026, 0.028, 0.003, 0.004, '#c9ced1');
    k.box(0.03, 0.1275, -0.03, 0.014, 0.013, 0.2, '#e58a2a');
    k.box(0, 0.026, -0.1385, 0.004, 0.092, 0.002, DARK);
  },
  // Parcels and shops: a square body taller than its cab.
  parcel: (k) => {
    box(k, 0.276, 0.112, '#ffffff', 0.056);
    soft(k, 0, 0.05, -0.043, 0.144, 0.112, 0.19, '#f4f5f3', 0.004);
    for (const s of [-1, 1]) k.box(s * 0.0722, 0.09, -0.043, 0.0016, 0.036, 0.13, '#ffffff');
    for (let i = 0; i < 5; i++) k.box(0, 0.058 + i * 0.02, -0.1385, 0.126, 0.0014, 0.0016, '#b6bcbf');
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
const STILL = { sedan, hatch, suv, sport, city, estate, mpv, grand },
  stills = new Map<string, Still>();
/** Which car stands in a drive. `u`: 0 to 1. */
export const stillOf = (u: number): keyof typeof STILL => PARKED.find(([to]) => u < to)?.[1] ?? 'sport';
const PARKED = [
  [0.2, 'hatch'],
  [0.36, 'sedan'],
  [0.52, 'suv'],
  [0.66, 'city'],
  [0.78, 'estate'],
  [0.89, 'mpv'],
  [0.96, 'grand'],
] as const;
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
  sedan: 14,
  hatch: 17,
  suv: 14,
  sport: 3,
  taxi: 5,
  pickup: 5,
  van: 3,
  camper: 2,
  city: 14,
  estate: 9,
  mpv: 8,
  grand: 3,
  veteran: 3,
  // Those belong to a company, or to the town: nobody goes shopping in them.
  lorry: 0,
  mixer: 0,
  flatbed: 0,
  tipper: 0,
  tanker: 0,
  logger: 0,
  carrier: 0,
  police: 0,
  // Those come with a trade.
  crafts: 0,
  parcel: 0,
};
/** What means, age and trade change to that: nobody poor drives a long saloon, and a farmer has a pick-up. */
const TASTE: Record<string, Partial<Record<VehicleKind, number>>> = {
  poor: { grand: 0, sport: 0, suv: 0.3, city: 1.8, hatch: 1.3, veteran: 4 },
  rich: { grand: 9, sport: 4, suv: 1.8, city: 0.5, hatch: 0.4, veteran: 0.4, van: 0 },
  young: { city: 1.8, hatch: 1.5, mpv: 0.1, estate: 0.3, grand: 0.2, camper: 2 },
  elderly: { veteran: 4, sedan: 2, city: 1.6, sport: 0.2, mpv: 0.3, camper: 2 },
  farmer: { pickup: 11, estate: 1.6, van: 3, grand: 0.2, sport: 0 },
  builder: { pickup: 6, van: 5, sport: 0.3 },
  // Two children in the back, and their bicycles behind: seats and a boot first.
  brood: { mpv: 5, estate: 2.6, suv: 2, camper: 2, sport: 0, city: 0.15, hatch: 0.5, grand: 0.5, veteran: 0.2 },
  suit: { grand: 3, sedan: 1.8, pickup: 0.2, van: 0, veteran: 0.4 },
};
/** Trades that lend a vehicle, how many out of a hundred go home with it, and the colours of the firms. */
const FIRMS: Partial<Record<Garb, [share: number, kind: VehicleKind, hues: string[]]>> = {
  worker: [16, 'crafts', ['#2f6fb0', '#f0b429', '#d9dde0', '#c8452f', '#3b8f5a']],
  builder: [24, 'crafts', ['#e8892b', '#f0b429', '#d9dde0', '#2b5c8a']],
  apron: [18, 'parcel', ['#7a4a2b', '#e4572e', '#2a7f62', '#f0c33c', '#2f5d8c', '#b03a5b']],
};
/**
 * The vehicle somebody drives, the same for as long as their life does not change. `u`: 0 to 1, drawn from their number;
 * `who`: what one sees of them, when it is known.
 */
export function vehicleOf(u: number, who?: Wear): VehicleKind {
  const firm = who && FIRMS[who.garb];
  let left = u * 100;
  if (firm) {
    if (left < firm[0]) return firm[1];
    left = ((left - firm[0]) / (100 - firm[0])) * 100;
  }
  const l = tastes(who);
  left *= l.reduce((a, [, n]) => a + n, 0) / 100;
  for (const [k, n] of l) {
    left -= n;
    if (left < 0) return k;
  }
  return 'sedan';
}
const weighed = new Map<string, [VehicleKind, number][]>();
/** How likely each model is for this kind of person. */
function tastes(who?: Wear) {
  const are = who
      ? [
          ['poor', '', 'rich'][who.means],
          ['', 'young', '', 'elderly'][who.age],
          TASTE[who.garb] ? who.garb : '',
          who.brood ? 'brood' : '',
        ]
      : [],
    key = are.join();
  let l = weighed.get(key);
  if (!l) {
    l = FLEET.map((k): [VehicleKind, number] => [k, are.reduce((n, t) => n * (TASTE[t]?.[k] ?? 1), SHARE[k])]);
    l = l.filter(([, n]) => n > 0);
    weighed.set(key, l);
  }
  return l;
}
/** Colour of the firm whose van it is. `v`: 0 to 1, the same for the same firm. */
export function hueOf(k: VehicleKind, v: number, who?: Wear): string {
  const firm = who && FIRMS[who.garb];
  return firm && firm[1] === k ? firm[2][Math.floor(v * firm[2].length)] : (LIVERY[k] ?? '');
}
/** Colour a trade gives to its vehicles, or '' for the taste of the owner. */
export const LIVERY: Partial<Record<VehicleKind, string>> = { taxi: '#f2b92e', police: '#f3f5f6', camper: '#3f8f8a' };
/** Those one can sit in, and see somebody drive from the pavement (see saloon.ts). */
const CABINS = {
  ...{ sedan, hatch, suv, sport, city, estate, mpv, grand, veteran },
  ...{ taxi: sedan, police: hatch, volt: pebble },
};
export type CarKind = keyof typeof CABINS;
export const isCar = (k: VehicleKind | 'volt'): k is CarKind => k in CABINS;
export const shapeOf = (k: CarKind): Shape => CABINS[k];
/** The same car inside a bigger model, or with everything one sees from the pavement (`near`). */
export function sketch(k: Kit, kind: VehicleKind | 'volt', near = fine) {
  const was = fine;
  fine = near;
  if (kind === 'volt') motor(k, pebble);
  else MODELS[kind](k);
  fine = was;
}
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
    forceSinglePass: true,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });

/** Police patrol, on the road among the others. */
export const cop = (k: Kit) => MODELS.police(k);
