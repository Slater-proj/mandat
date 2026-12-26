/**
 * Lorries: one chassis, one cab, and a body for each trade. fleet.ts says who drives them. `close`: with whatever one
 * sees from the pavement; otherwise the same volumes without their fittings. White takes the colours of the company.
 */
import * as T from 'three';
import { disc, hub, type Pod, plate, pod } from './bodywork.ts';
import { type Cover, type P2, type P3, rod, skin, slab, soft } from './forge.ts';
import type { Kit } from './models.ts';

const DARK = '#24282d',
  FRAME = '#3a4148',
  STEEL = '#8b9298',
  ALLOY = '#c9d0d3',
  WHITE = '#ffffff',
  AMBER = '#ff9a2e',
  /** Off the paint of the company: exactly white would be repainted. */
  PALE = '#eef0ee';
/** What a tipper carries, unless its owner says otherwise. */
export const EARTH = '#7d7468';
/** Every body sits here, clear of the tyres. */
const FLOOR = 0.063,
  BACK = -0.234;

/** Cab forward: one tall pane in front, a window in each door. */
const CAB: Pod = {
  top: [
    [0.108, 0.148],
    [0.172, 0.148],
    [0.186, 0.138],
    [0.2005, 0.088],
    [0.206, 0.05],
  ],
  ...{ half: 0.068, sill: 0.02, belt: 0.09, lintel: 0.134, paint: WHITE, panes: [], door: 0.124, screen: 0.088 },
  ...{ wheels: [0.15], r: 0.03, lamps: [0.036, 0.047], heavy: true },
};
function cab(k: Kit, p: Partial<Pod>, close: boolean) {
  const c = { ...CAB, ...p };
  pod(k, c, close);
  for (const s of [-1, 1]) {
    // Two mirrors in one tall housing, held at arm's length from the door post.
    const x = s * (c.half + 0.0105);
    if (!close) {
      k.box(x, 0.098, 0.187, 0.009, 0.026, 0.006, DARK);
      continue;
    }
    soft(k, x, 0.097, 0.188, 0.0095, 0.029, 0.006, DARK, 0.002);
    k.box(x, 0.107, 0.1845, 0.0072, 0.0165, 0.0008, '#a9bcc6').box(x, 0.099, 0.1845, 0.0072, 0.006, 0.0008, '#a9bcc6');
    for (const y of [0.101, 0.124])
      rod(k, [s * (c.half - 0.003), y, 0.1765], [x - s * 0.002, y - 0.001, 0.187], 0.0012, DARK, 0.0012, 6);
    // Step under the door, its handle, the grab rail behind it.
    k.box(s * (c.half - 0.001), 0.03, 0.1135, 0.004, 0.017, 0.007, DARK);
    k.box(s * (c.half + 0.0003), 0.078, 0.131, 0.0024, 0.0026, 0.011, DARK);
    rod(k, [s * (c.half + 0.0012), 0.062, 0.1195], [s * (c.half + 0.0002), 0.118, 0.1195], 0.001, STEEL, 0.001, 6);
    // Wiper at rest.
    k.box(s * 0.021 - 0.008, 0.0915, 0.2013, 0.036, 0.0013, 0.0016, DARK, 0, 0.05);
  }
  if (!close) return;
  // Grille below the windscreen: a dark mouth, its slats, the badge of the maker.
  slab(
    k,
    [
      [0.196, 0.0515],
      [0.2068, 0.0515],
      [0.2028, 0.0815],
      [0.192, 0.0815],
    ],
    0.078,
    DARK,
    0,
    0.001,
  );
  for (let i = 0; i < 4; i++) k.box(0, 0.0545 + i * 0.0066, 0.2055 - i * 0.00088, 0.072, 0.0022, 0.0034, STEEL);
  k.box(0, 0.066, 0.2062, 0.011, 0.0074, 0.0022, ALLOY);
  plate(k, 0.0255, 0.2066, 1);
  // Tinted visor over the glass, marker lamps on the roof.
  k.box(0, 0.1385, 0.1935, 0.114, 0.0032, 0.013, '#1a2026');
  for (const x of [-0.042, 0, 0.042]) k.box(x, 0.1478, 0.166, 0.009, 0.0032, 0.005, AMBER, 0.6);
}
/** Rails, axles, tank, lamps at the back: what every lorry has under its load. */
function chassis(k: Kit, close: boolean, axles: number[], back = BACK) {
  const long = 0.19 - back;
  for (const s of [-1, 1]) k.box(s * 0.025, 0.042, back + long / 2, 0.009, 0.017, long, FRAME);
  for (const z of axles) {
    for (const s of [-1, 1]) {
      if (close) hub(k, s * 0.058, z, 0.03, true);
      else disc(k, s * 0.06, z, 0.03, 0.022);
    }
    k.box(0, 0.024, z, 0.09, 0.011, 0.011, DARK);
  }
  const last = Math.min(...axles);
  k.box(0, 0.031, back + 0.003, 0.128, 0.013, 0.005, DARK);
  for (const s of [-1, 1]) {
    k.box(s * 0.052, 0.033, back, 0.02, 0.009, 0.004, '#d8281f', 0.7);
    // Rubber flap that keeps the mud off whoever follows.
    k.box(s * 0.059, 0.013, last - 0.0345, 0.021, 0.034, 0.0016, DARK);
  }
  if (!close) return;
  for (const s of [-1, 1]) k.box(s * 0.038, 0.034, back - 0.0005, 0.006, 0.007, 0.004, AMBER, 0.3);
  plate(k, 0.0335, back - 0.0006, -1);
  for (let z = back + 0.03; z < 0.1; z += 0.062) k.box(0, 0.046, z, 0.05, 0.009, 0.007, FRAME);
  // Between the axles: fuel on one side, batteries and air bottles on the other, a guard rail behind them.
  const front = Math.max(...axles) + 0.036;
  if (front < 0.02) {
    rod(k, [-0.052, 0.04, 0.03], [-0.052, 0.04, 0.095], 0.0165, ALLOY, 0.0165, 18);
    for (const z of [0.042, 0.083])
      rod(k, [-0.052, 0.04, z - 0.002], [-0.052, 0.04, z + 0.002], 0.0172, DARK, 0.0172, 18);
    rod(k, [-0.06, 0.052, 0.0625], [-0.063, 0.0585, 0.0625], 0.0042, DARK, 0.0042, 10);
    soft(k, 0.053, 0.025, 0.079, 0.03, 0.03, 0.032, FRAME, 0.003);
    for (const y of [0.032, 0.047]) rod(k, [0.054, y, 0.028], [0.054, y, 0.058], 0.0068, '#b9423a', 0.0068, 12);
    for (const s of [-1, 1])
      for (const y of [0.027, 0.041]) k.box(s * 0.0655, y, (front + 0.022) / 2, 0.0025, 0.0055, 0.022 - front, ALLOY);
  }
}
/** Chassis and cab of a lorry, ready for a body. */
export function rig(k: Kit, paint = WHITE, close = false) {
  chassis(k, close, [-0.17, -0.106]);
  cab(k, { paint }, close);
}
/** Turned around an axis lying along z: `side` runs forward as radius and distance. */
function barrel(
  k: Kit,
  side: P2[],
  put: (p: P3) => P3,
  cover: string | ((row: number, col: number) => Cover),
  seg: number,
) {
  const rows: P3[][] = [];
  for (let i = 0; i <= seg; i++) {
    const a = (-i / seg) * Math.PI * 2;
    rows.push(side.map(([r, z]) => put([Math.sin(a) * r, Math.cos(a) * r, z])));
  }
  skin(k, rows, typeof cover === 'string' ? () => cover : cover);
}
/** A heap in a rectangular bed, a little uneven. */
function load(k: Kit, z: number, y: number, w: number, d: number, h: number, c: string, seg: number) {
  const rows: P3[][] = [];
  for (let i = 0; i <= seg; i++)
    rows.push(
      Array.from({ length: seg + 1 }, (_, j): P3 => {
        const [u, v] = [(i / seg) * 2 - 1, (j / seg) * 2 - 1],
          n = 1 + 0.12 * Math.sin(u * 5 + v * 4) * Math.cos(v * 9 + u);
        return [(u * w) / 2, y + h * n * Math.sqrt((1 - u * u) * (1 - v ** 4)), z + (v * d) / 2];
      }),
    );
  skin(k, rows.reverse(), () => c);
}
/** Slanted red and white bars at the back of whatever stops in the road. */
function chevrons(k: Kit, x: number, y: number, z: number, w: number, h: number, pale = '#f2e34a') {
  const n = 4;
  k.box(x, y, z, w, h, 0.0012, '#cf2f28');
  for (let i = 0; i < n; i++) {
    const at = x - w / 2 + ((i + 0.5) * w) / n,
      lean = (x < 0 ? 1 : -1) * w * 0.09,
      q = w / n / 4,
      g = new T.BufferGeometry(),
      p = [
        [at - q - lean, y],
        [at + q - lean, y],
        [at + q + lean, y + h],
        [at - q + lean, y + h],
      ].map(([X, Y]): P3 => [X, Y, z - 0.0008]);
    g.setAttribute('position', new T.Float32BufferAttribute([p[0], p[2], p[1], p[0], p[3], p[2]].flat(), 3));
    g.computeVertexNormals();
    k.add(g, pale);
  }
}
/** Curtain-sider: aluminium frame, a sheet drawn tight by its straps, two doors with their locking bars. */
function lorry(k: Kit, close: boolean) {
  rig(k, WHITE, close);
  const [a, b, top, w] = [-0.232, 0.098, 0.178, 0.071],
    mid = (a + b) / 2,
    d = b - a;
  k.box(0, FLOOR - 0.004, mid, w * 2, 0.009, d, FRAME);
  k.box(0, FLOOR, mid, w * 2 - 0.004, top - FLOOR, d - 0.004, WHITE);
  // Roof and corner posts.
  soft(k, 0, top - 0.004, mid, w * 2 + 0.001, 0.007, d, ALLOY, 0.002);
  for (const s of [-1, 1])
    for (const z of [a + 0.004, b - 0.004]) k.box(s * (w - 0.003), FLOOR, z, 0.0075, top - FLOOR, 0.0085, ALLOY);
  // A pale wave along the sheet, the mark of the haulier.
  for (const s of [-1, 1]) {
    const n = close ? 14 : 6,
      at = (u: number, v: number): P3 => [
        s * (w - 0.0012),
        FLOOR + 0.026 + Math.sin(u * 4.6 + 0.4) * 0.012 + u * 0.016 + v * (0.03 - 0.016 * u),
        a + 0.022 + u * (d - 0.044),
      ],
      rows = Array.from({ length: n + 1 }, (_, i) => [at(i / n, 0), at(i / n, 1)]);
    skin(k, s > 0 ? rows.reverse() : rows, () => PALE);
    if (!close) continue;
    for (let i = 0; i < 9; i++) {
      const z = a + 0.026 + (i * (d - 0.052)) / 8;
      k.box(s * (w - 0.0008), FLOOR + 0.004, z, 0.0012, top - FLOOR - 0.01, 0.0022, '#b9bfc2').box(
        s * (w - 0.0002),
        FLOOR + 0.004,
        z,
        0.0024,
        0.007,
        0.0044,
        DARK,
      );
    }
  }
  // Doors at the back.
  const z = a + 0.001;
  k.box(0, FLOOR + 0.002, z, w * 2 - 0.012, top - FLOOR - 0.01, 0.003, PALE);
  k.box(0, FLOOR + 0.002, z - 0.001, 0.0016, top - FLOOR - 0.01, 0.003, DARK);
  if (close) {
    for (const x of [-0.044, -0.018, 0.018, 0.044]) {
      rod(k, [x, FLOOR + 0.004, z - 0.003], [x, top - 0.01, z - 0.003], 0.0013, STEEL, 0.0013, 6);
      k.box(x + (x < 0 ? 0.005 : -0.005), FLOOR + 0.036, z - 0.004, 0.013, 0.0026, 0.002, DARK);
    }
    for (const s of [-1, 1])
      for (const y of [0.075, 0.115, 0.155]) k.box(s * 0.063, y, z - 0.002, 0.009, 0.005, 0.002, STEEL);
    // Air deflector on the cab, so that the wind climbs over the box.
    slab(
      k,
      [
        [0.112, 0.147],
        [0.178, 0.147],
        [0.166, 0.155],
        [0.138, 0.168],
        [0.112, 0.174],
      ],
      0.112,
      WHITE,
      0,
      0.003,
    );
  }
  chevrons(k, -0.046, FLOOR - 0.012, a - 0.001, 0.036, 0.009);
  chevrons(k, 0.046, FLOOR - 0.012, a - 0.001, 0.036, 0.009);
}
/** Tipper: ribbed sides, a tailgate on its pins, a shield over the cab and the ram that lifts it all. */
function tipper(k: Kit, close: boolean) {
  rig(k, WHITE, close);
  const [a, b, high, w] = [-0.23, 0.096, 0.142, 0.07],
    mid = (a + b) / 2;
  k.box(0, FLOOR - 0.004, mid, w * 2 - 0.012, 0.01, b - a, FRAME);
  for (const s of [-1, 1]) {
    k.box(s * (w - 0.004), FLOOR, mid, 0.005, high - FLOOR, b - a, WHITE);
    k.box(s * (w - 0.003), high - 0.004, mid, 0.009, 0.007, b - a, WHITE);
    for (let i = 0; i < 6; i++)
      k.box(s * (w - 0.0005), FLOOR, a + 0.03 + i * 0.054, 0.006, high - FLOOR - 0.003, 0.007, WHITE);
  }
  k.box(0, FLOOR, b - 0.002, w * 2 - 0.006, 0.155 - FLOOR, 0.005, WHITE);
  slab(
    k,
    [
      [b - 0.003, 0.15],
      [b + 0.074, 0.157],
      [b + 0.074, 0.161],
      [b - 0.003, 0.157],
    ],
    w * 2 - 0.01,
    WHITE,
    0,
    0.0008,
  );
  k.box(0, FLOOR + 0.002, a + 0.002, w * 2 - 0.012, high - FLOOR - 0.004, 0.005, WHITE);
  for (const y of [FLOOR + 0.012, high - 0.018]) k.box(0, y, a - 0.001, w * 2 - 0.014, 0.007, 0.004, WHITE);
  if (close) {
    for (const s of [-1, 1]) {
      rod(k, [s * (w - 0.012), high - 0.001, a], [s * (w + 0.001), high - 0.001, a], 0.0036, STEEL, 0.0036, 10);
      k.box(s * (w - 0.012), FLOOR - 0.001, a - 0.002, 0.006, 0.012, 0.005, STEEL);
    }
    rod(k, [0, 0.05, 0.09], [0, 0.115, 0.1025], 0.0068, STEEL, 0.0068, 12);
    rod(k, [0, 0.115, 0.1025], [0, 0.146, 0.1025], 0.0042, ALLOY, 0.0042, 10);
    // Rolled sheet drawn over the load on the motorway.
    rod(k, [-w + 0.004, 0.159, b + 0.004], [w - 0.004, 0.159, b + 0.004], 0.0045, '#3f5a46', 0.0045, 10);
  }
  load(k, mid - 0.001, high - 0.03, w * 2 - 0.014, b - a - 0.012, 0.038, EARTH, close ? 14 : 7);
}
/** Tanker: an oval barrel with domed ends, a walkway on top between its lids, hoses along the sides. */
function tanker(k: Kit, close: boolean) {
  rig(k, WHITE, close);
  const [a, b, y, w, h] = [-0.234, 0.098, 0.115, 0.07, 0.052],
    seg = close ? 32 : 14,
    put = ([X, Y, z]: P3): P3 => [X * w, y + Y * h, z],
    dome = close
      ? ([
          [0, 0],
          [0.42, 0.0025],
          [0.74, 0.008],
          [0.92, 0.016],
          [1, 0.027],
        ] as P2[])
      : ([
          [0, 0],
          [0.8, 0.008],
          [1, 0.026],
        ] as P2[]);
  barrel(
    k,
    [...dome.map(([r, z]): P2 => [r, a + z]), ...dome.map(([r, z]): P2 => [r, b - z]).reverse()],
    put,
    '#e6eaec',
    seg,
  );
  // Bands in the colour of the company, cradles under the barrel.
  for (const z of [a + 0.05, -0.066, b - 0.05])
    barrel(
      k,
      [
        [1.001, z - 0.0052],
        [1.016, z - 0.005],
        [1.016, z + 0.005],
        [1.001, z + 0.0052],
      ],
      put,
      WHITE,
      seg,
    );
  for (const z of [a + 0.05, -0.066, b - 0.05]) k.box(0, 0.052, z, 0.09, 0.022, 0.012, FRAME);
  k.box(0, y + h - 0.001, -0.068, 0.04, 0.0035, 0.27, STEEL);
  for (const z of [-0.17, -0.066, 0.036]) k.cyl(0, y + h + 0.001, z, 0.0125, 0.0115, 0.0065, ALLOY, close ? 16 : 8);
  if (!close) return;
  for (const s of [-1, 1]) {
    for (const z of [-0.19, -0.068, 0.054])
      rod(k, [s * 0.021, y + h, z], [s * 0.021, y + h + 0.018, z], 0.001, ALLOY, 0.001, 6);
    rod(k, [s * 0.021, y + h + 0.018, -0.19], [s * 0.021, y + h + 0.018, 0.054], 0.0012, ALLOY, 0.0012, 6);
    // Hose in its trough.
    rod(k, [s * 0.062, 0.071, -0.19], [s * 0.062, 0.071, 0.06], 0.0052, '#2f3d36', 0.0052, 10);
    for (const z of [-0.16, -0.04, 0.04]) k.box(s * 0.062, 0.063, z, 0.014, 0.004, 0.005, STEEL);
  }
  for (const s of [-1, 1])
    rod(k, [s * 0.012, 0.055, a - 0.003], [s * 0.012, y + h, a + 0.014], 0.0013, ALLOY, 0.0013, 6);
  for (let i = 0; i < 9; i++) k.box(0, 0.062 + i * 0.0118, a - 0.0018 + i * 0.0017, 0.024, 0.0016, 0.0022, ALLOY);
  // Orange plate of dangerous goods, valves at the foot.
  k.box(-0.042, 0.066, a + 0.004, 0.026, 0.016, 0.003, '#f08a24').box(
    -0.042,
    0.0736,
    a + 0.0022,
    0.026,
    0.0012,
    0.002,
    DARK,
  );
  for (const x of [0.036, 0.052]) rod(k, [x, 0.066, a + 0.008], [x, 0.066, a - 0.004], 0.005, '#b9423a', 0.005, 12);
}
/** Timber: bunks with their stakes, a screen that protects the cab, a pyramid of trunks strapped down. */
function logger(k: Kit, close: boolean) {
  rig(k, WHITE, close);
  k.box(0, FLOOR - 0.006, -0.068, 0.06, 0.008, 0.33, FRAME);
  for (const z of [-0.205, -0.115, -0.02, 0.066]) {
    k.box(0, FLOOR - 0.001, z, 0.138, 0.008, 0.009, WHITE);
    for (const s of [-1, 1]) k.box(s * 0.066, FLOOR, z, 0.006, 0.088, 0.008, STEEL);
  }
  k.box(0, FLOOR - 0.006, 0.098, 0.134, 0.006, 0.006, STEEL).box(0, 0.158, 0.098, 0.134, 0.005, 0.006, STEEL);
  for (let i = 0; i < 9; i++) k.box(-0.064 + i * 0.016, FLOOR - 0.004, 0.098, 0.004, 0.166 - FLOOR, 0.004, STEEL);
  const bark = ['#6b4e35', '#775a3e', '#5f4730', '#80654a'],
    R = 0.0148;
  let n = 0;
  for (const [y, l] of [
    [0.085, [-0.045, -0.015, 0.015, 0.045]],
    [0.111, [-0.03, 0, 0.03]],
    [0.137, [-0.015, 0.016]],
  ] as [number, number[]][])
    for (const x of l) {
      const long = 0.15 + (n % 3) * 0.006,
        z = -0.068 + ((n * 7) % 5) * 0.002 - 0.004,
        r = R - (n % 4) * 0.0008,
        seg = close ? 14 : 8,
        c = bark[n % 4],
        put = ([X, Y, q]: P3): P3 => {
          // Trunks are neither round nor straight.
          const wave = 1 + 0.05 * Math.sin(q * 60 + n) + 0.05 * Math.sin(Math.atan2(Y, X) * 3 + n);
          return [x + X * wave, y + Y * wave + Math.sin((q + long) * 9) * 0.001, z + q];
        };
      barrel(
        k,
        [
          [r * 0.92, -long],
          [r * 0.96, -0.05],
          [r, 0.05],
          [r * 1.03, long],
        ],
        put,
        c,
        seg,
      );
      for (const s of [-1, 1]) {
        const g = new T.CircleGeometry(r * (s > 0 ? 1.03 : 0.92), seg);
        if (s < 0) g.rotateY(Math.PI);
        k.add(g.translate(x, y, z + s * long), '#d9b98a');
        if (close) {
          const heart = new T.RingGeometry(r * 0.42, r * 0.5, seg);
          if (s < 0) heart.rotateY(Math.PI);
          k.add(heart.translate(x, y, z + s * (long + 0.0004)), '#b8905e');
        }
      }
      n++;
    }
  if (close)
    for (const z of [-0.16, 0.022])
      for (const s of [-1, 1]) {
        rod(k, [s * 0.064, 0.07, z], [s * 0.061, 0.098, z], 0.0011, AMBER, 0.0011, 6);
        rod(k, [s * 0.061, 0.098, z], [s * 0.031, 0.1525, z], 0.0011, AMBER, 0.0011, 6);
        rod(k, [s * 0.031, 0.1525, z], [0, 0.154, z], 0.0011, AMBER, 0.0011, 6);
      }
}
/** Concrete: the drum turns on its rollers, its spiral in the colours of the firm; hopper above its mouth, chute below. */
function mixer(k: Kit, close: boolean) {
  rig(k, WHITE, close);
  k.box(0, FLOOR - 0.006, -0.068, 0.084, 0.008, 0.33, FRAME);
  const tilt = 0.17,
    [C, Q] = [Math.cos(tilt), Math.sin(tilt)],
    put = ([X, Y, z]: P3): P3 => [X, 0.125 + Y * C - z * Q, -0.056 + z * C + Y * Q],
    side: P2[] = [
      [0.026, -0.138],
      [0.034, -0.136],
      [0.046, -0.095],
      [0.057, -0.052],
      [0.0615, -0.02],
      [0.0625, 0.025],
      [0.059, 0.062],
      [0.05, 0.094],
      [0.036, 0.11],
      [0, 0.116],
    ],
    // Radius of the drum at a distance along its axis.
    at = (z: number) => {
      const i = Math.max(
          1,
          side.findIndex((q) => q[1] >= z),
        ),
        [p, q] = [side[i - 1], side[i]];
      return p[0] + ((q[0] - p[0]) * (z - p[1])) / (q[1] - p[1]);
    };
  barrel(k, side, put, '#e8e3d7', close ? 30 : 14);
  // Two flights of the spiral, laid on the drum.
  const turns = 1.9,
    n = Math.round(turns * (close ? 30 : 14));
  for (const start of [0, Math.PI]) {
    const rows = Array.from({ length: n + 1 }, (_, i) => {
      const a = start - (i / n) * turns * Math.PI * 2,
        z = -0.122 + (i / n) * 0.205;
      return [0, 0.013].map((d): P3 => {
        const r = at(z + d) + 0.0009;
        return put([Math.sin(a) * r, Math.cos(a) * r, z + d]);
      });
    });
    skin(k, rows, () => WHITE);
  }
  // Pedestals and rollers, gearbox in front.
  k.box(0, FLOOR, 0.078, 0.07, 0.034, 0.022, FRAME);
  for (const s of [-1, 1]) {
    k.box(s * 0.034, FLOOR, -0.168, 0.012, 0.04, 0.014, FRAME);
    rod(k, [s * 0.034, 0.108, -0.176], [s * 0.034, 0.105, -0.16], 0.0072, STEEL, 0.0072, close ? 14 : 8);
    // Mudguards over the axles, and the frame that holds the hopper.
    k.box(s * 0.058, FLOOR - 0.001, -0.138, 0.024, 0.003, 0.142, WHITE);
    rod(k, [s * 0.032, FLOOR, -0.212], [s * 0.026, 0.178, -0.212], 0.0024, STEEL, 0.0024, 8);
  }
  // Hopper: wide above, narrow where it feeds the drum.
  const rim: P3[] = [
      [-0.034, 0.2, -0.236],
      [0.034, 0.2, -0.236],
      [0.034, 0.2, -0.192],
      [-0.034, 0.2, -0.192],
      [-0.034, 0.2, -0.236],
    ],
    foot: P3[] = rim.map(([x, , z]) => [x * 0.45, 0.171, -0.206 + (z + 0.214) * 0.45]),
    flat = (l: P3[], m: P3[], c: string) => {
      for (let i = 0; i < 4; i++)
        skin(
          k,
          [
            [l[i], l[i + 1]],
            [m[i], m[i + 1]],
          ],
          () => c,
        );
    };
  flat(foot, rim, WHITE);
  flat(rim, foot, STEEL);
  // Chute: a half pipe swung to the back, on its bracket.
  const run = [0, 1].map((u): P3[] =>
    Array.from({ length: 7 }, (_, i) => {
      const a = (i / 6) * Math.PI;
      return [Math.cos(a) * 0.017, 0.132 - u * 0.062 - Math.sin(a) * 0.012, -0.205 - u * 0.032];
    }),
  );
  skin(k, run, () => STEEL);
  skin(k, [...run].reverse(), () => WHITE);
  if (!close) return;
  // Water tank, ladder to the hopper.
  rod(k, [-0.05, 0.079, 0.088], [0.05, 0.079, 0.088], 0.014, ALLOY, 0.014, 16);
  for (const x of [0.044, 0.062]) rod(k, [x, 0.056, -0.226], [x - 0.014, 0.186, -0.222], 0.0012, ALLOY, 0.0012, 6);
  for (let i = 0; i < 8; i++) k.box(0.0525 - i * 0.0015, 0.066 + i * 0.0145, -0.2255, 0.018, 0.0016, 0.002, ALLOY);
}
/** Open bed: beams and planks strapped down, a folded crane behind the cab. */
function flatbed(k: Kit, close: boolean) {
  rig(k, WHITE, close);
  const [a, b] = [-0.232, 0.072],
    mid = (a + b) / 2;
  k.box(0, FLOOR - 0.004, mid, 0.138, 0.008, b - a, '#6b5a45');
  for (const s of [-1, 1]) {
    k.box(s * 0.0695, FLOOR - 0.005, mid, 0.004, 0.012, b - a, WHITE);
    if (close)
      for (let i = 0; i < 6; i++) k.box(s * 0.072, FLOOR - 0.004, a + 0.03 + i * 0.049, 0.002, 0.006, 0.006, DARK);
  }
  k.box(0, FLOOR, b, 0.136, 0.05, 0.006, WHITE);
  for (const x of [-0.044, -0.015, 0.015, 0.044])
    k.box(x, FLOOR + 0.004, mid - 0.006, 0.02, 0.003, 0.28, '#a4532f')
      .box(x, FLOOR + 0.007, mid - 0.006, 0.004, 0.014, 0.28, '#8f4526')
      .box(x, FLOOR + 0.021, mid - 0.006, 0.02, 0.003, 0.28, '#b9623a');
  // Planks in layers, on battens.
  for (let i = 0; i < 3; i++) {
    const w = i < 2 ? 5 : 4;
    for (const z of [-0.18, -0.06]) k.box(0, FLOOR + 0.024 + i * 0.0105, z, w * 0.0185, 0.0025, 0.006, '#8a6b45');
    for (let j = 0; j < w; j++)
      k.box(
        (j - (w - 1) / 2) * 0.0185,
        FLOOR + 0.0265 + i * 0.0105,
        -0.112 + ((i * 3 + j * 2) % 5) * 0.0025,
        0.0172,
        0.0078,
        0.226,
        ['#d8b071', '#cfa564', '#dfbb80'][(i + j) % 3],
      );
  }
  for (const z of [-0.185, -0.045]) {
    const top = FLOOR + 0.0565;
    k.box(0, top, z, 0.08, 0.0012, 0.005, AMBER);
    for (const s of [-1, 1]) rod(k, [s * 0.04, top, z], [s * 0.068, FLOOR, z], 0.0013, AMBER, 0.0013, 6);
  }
  // Loader crane folded across the lorry.
  const y = FLOOR,
    z = 0.09;
  k.box(0, y - 0.006, z, 0.12, 0.012, 0.016, FRAME);
  for (const s of [-1, 1])
    k.box(s * 0.062, 0.024, z, 0.009, 0.045, 0.01, AMBER).box(s * 0.062, 0.018, z, 0.018, 0.005, 0.018, DARK);
  rod(k, [0, y, z], [0, y + 0.05, z], 0.0105, AMBER, 0.0085, close ? 14 : 8);
  rod(k, [0, y + 0.048, z], [0.046, y + 0.106, z], 0.006, AMBER, 0.0055, close ? 8 : 6);
  rod(k, [0.046, y + 0.106, z], [-0.05, y + 0.088, z], 0.0055, AMBER, 0.0045, close ? 8 : 6);
  if (close) {
    rod(k, [0.006, y + 0.034, z + 0.007], [0.032, y + 0.082, z + 0.007], 0.0028, ALLOY, 0.0028, 8);
    rod(k, [-0.05, y + 0.088, z], [-0.05, y + 0.066, z], 0.0008, DARK, 0.0008, 6);
    rod(k, [-0.05, y + 0.066, z], [-0.05, y + 0.058, z], 0.0036, '#c8543f', 0.0022, 10);
  }
}
/** Two decks for new cars, the ramp folded at the back. The cars are laid by whoever owns their drawings. */
function decks(k: Kit, close: boolean) {
  rig(k, WHITE, close);
  for (const y of [FLOOR - 0.004, 0.121]) {
    k.box(0, y, -0.068, 0.03, 0.004, 0.33, FRAME);
    for (const s of [-1, 1]) k.box(s * 0.046, y, -0.068, 0.028, 0.004, 0.336, STEEL);
    for (const s of [-1, 1]) k.box(s * 0.0635, y - 0.002, -0.068, 0.005, 0.009, 0.336, WHITE);
  }
  for (const z of [-0.228, -0.068, 0.09])
    for (const s of [-1, 1]) {
      k.box(s * 0.0665, FLOOR - 0.006, z, 0.005, 0.07, 0.008, WHITE);
      if (close && z < 0)
        rod(k, [s * 0.0665, FLOOR, z + 0.012], [s * 0.0665, 0.118, z + 0.04], 0.0022, ALLOY, 0.0022, 8);
    }
}
export const LORRIES = { lorry, tipper, tanker, logger, mixer, flatbed, decks };

/** Fire engine: cab for the crew, lockers behind their shutters, ladder and hose on the roof, pump at the back. */
export function engine(k: Kit, close: boolean) {
  const RED = '#cf2a22',
    YELLOW = '#e9e04b',
    [a, b, w] = [-0.206, 0.0585, 0.0725],
    axle = -0.125;
  chassis(k, close, [axle], a + 0.001);
  cab(
    k,
    { paint: RED, half: 0.071, panes: [[0.072, 0.112]], door: 0.124, top: [[0.061, 0.148], ...CAB.top.slice(1)] },
    close,
  );
  // Body with the arch of the back wheel cut out of it.
  const arch = Array.from({ length: 9 }, (_, i): P2 => {
    const t = (i / 8) * Math.PI;
    return [axle + Math.cos(t) * 0.036, 0.034 + Math.sin(t) * 0.034];
  });
  slab(k, [[a, 0.034], [a, 0.153], [b, 0.153], [b, 0.034], ...arch], w * 2, RED, 0, 0.0035);
  k.box(0, 0.032, axle, 0.09, 0.04, 0.08, DARK);
  const lockers = [
    [-0.199, -0.166, 0.05],
    [-0.16, -0.09, 0.073],
    [-0.083, -0.02, 0.05],
    [-0.013, 0.051, 0.05],
  ];
  for (const s of [-1, 1]) {
    for (const [from, to, y] of lockers) {
      const z = (from + to) / 2,
        d = to - from;
      k.box(s * (w - 0.0008), y - 0.0015, z, 0.0026, 0.139 - y, d + 0.003, '#8d1c17');
      k.box(s * (w - 0.0002), y, z, 0.003, 0.136 - y, d, '#a9b1b5');
      if (!close) continue;
      for (let q = y + 0.005; q < 0.133; q += 0.0072)
        k.box(s * (w + 0.0008), q, z, 0.0024, 0.0048, d - 0.002, '#c9d0d3');
      k.box(s * (w + 0.0022), y + 0.0012, z, 0.0024, 0.0032, Math.min(0.03, d * 0.7), DARK);
    }
    // Reflecting bands from the bumper to the back.
    for (const [from, to] of [
      [a + 0.004, axle - 0.038],
      [axle + 0.038, 0.112],
    ])
      k.box(s * (w + 0.0002), 0.0385, (from + to) / 2, 0.0016, 0.0072, to - from, YELLOW);
    k.box(s * (w + 0.0002), 0.1415, (a + b) / 2, 0.0016, 0.0044, b - a - 0.012, '#f3f3ee');
    k.box(s * 0.0712, 0.056, 0.153, 0.0016, 0.006, 0.07, YELLOW);
    // Rail round the roof.
    if (close) {
      rod(k, [s * 0.066, 0.162, a + 0.008], [s * 0.066, 0.162, b - 0.006], 0.0013, ALLOY, 0.0013, 6);
      for (let i = 0; i < 5; i++) k.box(s * 0.066, 0.152, a + 0.01 + i * 0.061, 0.0018, 0.01, 0.0022, ALLOY);
    }
  }
  // Ladder on its gantry: two flights, one in the other.
  for (const [half, y, from, to] of [
    [0.021, 0.166, a - 0.006, 0.128],
    [0.0165, 0.1705, a + 0.01, 0.112],
  ]) {
    for (const s of [-1, 1]) k.box(-0.014 + s * half, y, (from + to) / 2, 0.0034, 0.006, to - from, '#d9dedf');
    const n = close ? 15 : 8;
    for (let i = 0; i < n; i++)
      rod(
        k,
        [-0.014 - half, y + 0.003, from + 0.012 + (i * (to - from - 0.024)) / (n - 1)],
        [-0.014 + half, y + 0.003, from + 0.012 + (i * (to - from - 0.024)) / (n - 1)],
        0.0014,
        '#d9dedf',
        0.0014,
        6,
      );
  }
  for (const z of [-0.17, 0.03]) k.box(-0.014, 0.152, z, 0.06, 0.013, 0.005, STEEL);
  // Water gun, and a box of hoses beside the ladder.
  k.box(0.043, 0.152, -0.13, 0.034, 0.016, 0.1, '#5b6167');
  k.cyl(0.043, 0.152, 0.02, 0.0085, 0.0075, 0.012, RED, close ? 14 : 8);
  rod(k, [0.043, 0.167, 0.01], [0.043, 0.18, 0.046], 0.0042, DARK, 0.0026, close ? 12 : 6);
  // Blue lamps in their bar over the windscreen, one more at the back.
  soft(k, 0, 0.1472, 0.146, 0.104, 0.005, 0.017, DARK, 0.002);
  for (const s of [-1, 1]) {
    soft(k, s * 0.036, 0.151, 0.146, 0.03, 0.0095, 0.014, '#3f93ff', 0.004, 1);
    k.cyl(s * 0.058, 0.153, a + 0.012, 0.006, 0.005, 0.01, '#3f93ff', close ? 14 : 8, 1);
  }
  if (!close) return;
  k.box(0, 0.1515, 0.147, 0.03, 0.006, 0.012, '#e8ecee', 0.4);
  // Pump at the back: panel, gauges, valves, and the chevrons on both sides.
  const z = a - 0.0004;
  k.box(0, 0.06, z, 0.07, 0.072, 0.002, '#5b6167').box(0, 0.137, z, 0.09, 0.008, 0.002, '#f3f3ee');
  for (const x of [-0.022, 0, 0.022]) {
    rod(k, [x, 0.118, z], [x, 0.118, z - 0.003], 0.0072, '#f3f3ee', 0.0072, 16);
    rod(k, [x, 0.118, z - 0.003], [x, 0.118, z - 0.0036], 0.0026, DARK, 0.0026, 8);
    rod(k, [x, 0.076, z], [x, 0.076, z - 0.008], 0.0062, ALLOY, 0.0052, 14);
    rod(k, [x, 0.097, z], [x, 0.097, z - 0.006], 0.0028, '#d8281f', 0.0028, 10);
  }
  for (const s of [-1, 1]) chevrons(k, s * 0.054, 0.05, z, 0.031, 0.082, YELLOW);
}
/** Snow plough of the town: a curved blade held askew by its frame, salt in a hopper, a disc that throws it. */
export function plough(k: Kit, close: boolean) {
  const PAINT = '#eda62f',
    back = -0.152;
  chassis(k, close, [-0.098], back);
  cab(k, { paint: PAINT }, close);
  // Hopper narrowing towards its belt, under a grate, with the salt that fills it.
  const [z, d] = [-0.024, 0.236],
    g = new T.BoxGeometry(1, 1, 1),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const up = p.getY(i) > 0,
      e = up ? 1 : 0.5;
    p.setXYZ(i, p.getX(i) * 0.13 * e, up ? 0.142 : 0.066, z + p.getZ(i) * d * (up ? 1 : 0.86));
  }
  g.computeVertexNormals();
  k.add(g, PAINT);
  k.box(0, 0.052, z, 0.05, 0.016, d - 0.02, FRAME);
  for (const s of [-1, 1]) {
    k.box(s * 0.066, 0.139, z, 0.005, 0.007, d + 0.004, PALE).box(0, 0.139, z + (s * d) / 2, 0.134, 0.007, 0.005, PALE);
    for (const q of [-0.075, 0, 0.075])
      rod(k, [s * 0.036, 0.068, z + q], [s * 0.064, 0.139, z + q], 0.0026, PALE, 0.0026, 6);
    k.box(s * 0.058, 0.0605, -0.098, 0.022, 0.0024, 0.072, DARK);
  }
  load(k, z, 0.138, 0.126, d - 0.004, 0.016, '#dfe3e4', close ? 10 : 5);
  if (close) {
    for (let i = 0; i < 9; i++) k.box(0, 0.1445, z - 0.1 + i * 0.025, 0.126, 0.0012, 0.0014, STEEL);
    k.box(0, 0.1445, z, 0.0014, 0.0014, d - 0.006, STEEL);
  }
  // The disc that throws the salt, under its spout.
  rod(k, [0, 0.062, back - 0.004], [0, 0.028, back - 0.014], 0.011, FRAME, 0.0075, close ? 12 : 8);
  k.cyl(0, 0.015, back - 0.016, 0.022, 0.022, 0.0035, STEEL, close ? 20 : 10);
  chevrons(k, -0.04, 0.069, z - d / 2 - 0.0005, 0.036, 0.045);
  chevrons(k, 0.04, 0.069, z - d / 2 - 0.0005, 0.036, 0.045);
  // Amber lamps over the cab.
  soft(k, 0, 0.1475, 0.146, 0.08, 0.004, 0.014, DARK, 0.0015);
  for (const s of [-1, 1]) k.cyl(s * 0.03, 0.151, 0.146, 0.007, 0.0058, 0.011, AMBER, close ? 14 : 8, 1);
  // Blade: a crescent in cross-section, turned to throw the snow to the kerb.
  const n = close ? 9 : 4,
    turn = -0.3,
    [C, Q] = [Math.cos(turn), Math.sin(turn)],
    set = (x: number, y: number, q: number): P3 => [x * C + q * Q, y, 0.238 - x * Q + q * C],
    arc = (v: number, thick: number) => 0.012 - Math.sin(v * Math.PI * 0.86) * 0.019 - thick;
  const face = (thick: number, c: string, way: boolean) => {
    const rows = [-1, 1].map((s) =>
      Array.from({ length: n + 1 }, (_, i) => set(s * 0.104, 0.008 + (i / n) * 0.062, arc(i / n, thick))),
    );
    skin(k, way ? rows : rows.reverse(), () => c);
  };
  face(0, '#e2672c', true);
  face(0.0036, '#b04e20', false);
  for (const s of [-1, 1]) {
    const rows = [0, 0.0036].map((t) =>
      Array.from({ length: n + 1 }, (_, i) => set(s * 0.104, 0.008 + (i / n) * 0.062, arc(i / n, t))),
    );
    skin(k, s > 0 ? rows.reverse() : rows, () => '#b04e20');
    // Ribs behind the blade, arms down to the chassis, a stick at each end that tells the driver how wide it is.
    const [x, , q] = set(s * 0.045, 0, -0.012);
    rod(k, [x, 0.03, q], [s * 0.026, 0.04, 0.186], 0.0044, FRAME, 0.0044, close ? 10 : 6);
    const tip = set(s * 0.1, 0.066, -0.004);
    rod(k, tip, [tip[0], 0.108, tip[2]], 0.0012, DARK, 0.0012, 6);
    k.box(tip[0], 0.1, tip[2], 0.009, 0.009, 0.0014, s > 0 ? '#e9e04b' : '#cf2a22');
  }
  // Rubber along the ground.
  const edge = [0, 1].map((v) => [-1, 1].map((s) => set(s * 0.104, v * 0.012, arc(0, 0) + 0.0012)));
  skin(k, edge, () => DARK);
  rod(k, [0, 0.03, 0.2], [0, 0.056, 0.226], 0.0034, ALLOY, 0.0034, 8);
  // Its middle over the middle of its place, blade included.
  for (let i = 2; i < k.p.length; i += 3) k.p[i] -= 0.052;
}
