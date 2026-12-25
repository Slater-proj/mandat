/** Works of defence that stand alone on their cell: machine-gun nest, gun turret, shelter, missile battery, pulse tower. */
import * as T from 'three';
import { bar, type P2, type P3, pin, rod, sheet, skin, slab, soft, turned } from './forge.ts';
import { type Kit, plot } from './models.ts';

const OLIVE = '#66704c',
  DARK = '#4d563a',
  STEEL = '#5d666b',
  GUN = '#2f3331',
  CONCRETE = '#b3afa2',
  WORN = '#a19d90',
  HESSIAN = ['#b8a479', '#c2ae84', '#ae9a6e', '#bba980'];

/** A filled sandbag: flat underneath, plump, tied at one end. */
function sack(k: Kit, x: number, y: number, z: number, a: number, i: number, long = 0.052) {
  const g = new T.SphereGeometry(0.5, 8, 4),
    p = g.attributes.position;
  for (let j = 0; j < p.count; j++) {
    const v = p.getY(j);
    p.setXYZ(
      j,
      Math.sign(p.getX(j)) * Math.abs(p.getX(j) * 2) ** 0.7 * 0.5,
      Math.max(-0.36, v),
      Math.sign(p.getZ(j)) * Math.abs(p.getZ(j) * 2) ** 0.8 * 0.5,
    );
  }
  g.computeVertexNormals();
  g.scale(long * (0.94 + ((i * 7) % 5) * 0.03), 0.024, 0.032);
  g.rotateY(a + (((i * 13) % 7) - 3) * 0.02);
  g.translate(x, y + 0.009, z);
  k.add(g, HESSIAN[(i * 11) % 4]);
}
/** Ring of sandbags, laid like bricks, open over `gap` radians at the back and lower where the gun looks out. */
function ring(k: Kit, r: number, rows: number, gap: number, low: (a: number) => boolean) {
  const n = Math.round((Math.PI * 2 * r) / 0.047);
  for (let q = 0; q < rows; q++)
    for (let i = 0; i < n; i++) {
      const a = ((i + (q % 2) * 0.5) / n) * Math.PI * 2,
        behind = Math.abs(((a + Math.PI * 2) % (Math.PI * 2)) - Math.PI);
      if (behind < gap / 2 + q * 0.03 || (q >= rows - 2 && low(a))) continue;
      const R = r - q * 0.0022;
      sack(k, Math.sin(a) * R, 0.022 + q * 0.0165, Math.cos(a) * R, a, i + q * 5);
    }
}
/** Heavy machine gun behind its sandbags, under a net on four posts. */
function nest(k: Kit) {
  plot(k, 0.96, '#a39d86');
  turned(
    k,
    0,
    0,
    [
      [0.36, 0.021],
      [0.34, 0.026],
      [0.24, 0.027],
      [0, 0.026],
    ],
    '#94896c',
    32,
  );
  ring(k, 0.27, 6, 0.75, (a) => Math.cos(a) > 0.86);
  // A short wall shields the way in.
  for (let q = 0; q < 4; q++)
    for (let i = 0; i < 6 - (q % 2); i++)
      sack(k, -0.12 + (i + (q % 2) * 0.5) * 0.048, 0.022 + q * 0.0165, -0.4, 0, i + q * 3);
  // Camouflage net: sags between its posts, scalloped edge.
  const at = (u: number, v: number): P3 => [
      (u - 0.5) * 0.56,
      0.236 -
        0.034 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI) -
        0.012 * Math.abs(Math.sin(u * 9.4) * Math.sin(v * 9.4)),
      (v - 0.5) * 0.52 - 0.02,
    ],
    N = 14,
    tone = (i: number, j: number) => [OLIVE, '#7a7d54', DARK, '#6f6a48'][(i * 7 + j * 5 + ((i * j) % 3)) % 4];
  for (const side of [1, -1]) {
    const rows: P3[][] = [];
    for (let i = 0; i <= N; i++)
      rows.push(
        Array.from({ length: N + 1 }, (_, j) => {
          const [x, y, z] = at(i / N, (side > 0 ? j : N - j) / N);
          return [x, y - (side > 0 ? 0 : 0.003), z] as P3;
        }),
      );
    skin(k, rows, (i, j) => tone(i, side > 0 ? j : N - 1 - j));
  }
  for (const [x, z] of [
    [-0.27, -0.27],
    [0.27, -0.27],
    [-0.27, 0.23],
    [0.27, 0.23],
  ]) {
    rod(k, [x, 0.02, z], [x, 0.242, z], 0.0065, '#6b4f35');
    rod(k, [x, 0.236, z], [x * 1.45, 0.022, z * 1.45], 0.0014, '#8a8468');
    k.cyl(x * 1.45, 0.02, z * 1.45, 0.004, 0.003, 0.014, '#6b4f35');
  }
  // Tripod, cradle, receiver, barrel in its perforated sleeve, belt and boxes.
  const y = 0.092,
    z = 0.12;
  for (const [x, d] of [
    [-0.045, -0.05],
    [0.045, -0.05],
    [0, 0.06],
  ] as P2[])
    rod(k, [0, y - 0.012, z], [x, 0.026, z + d], 0.0035, STEEL);
  k.cyl(0, y - 0.018, z, 0.008, 0.008, 0.012, STEEL);
  soft(k, 0, y - 0.006, z - 0.012, 0.014, 0.017, 0.07, GUN, 0.003);
  bar(k, 0, [z + 0.02, y + 0.003], [z + 0.1, y + 0.003], 0.0052, GUN);
  for (let i = 0; i < 5; i++)
    bar(k, 0, [z + 0.03 + i * 0.014, y + 0.003], [z + 0.034 + i * 0.014, y + 0.003], 0.0062, '#444945');
  bar(k, 0, [z + 0.1, y + 0.003], [z + 0.15, y + 0.003], 0.0032, GUN);
  bar(k, 0, [z + 0.146, y + 0.003], [z + 0.158, y + 0.003], 0.0048, GUN);
  for (const s of [-1, 1]) rod(k, [s * 0.004, y, z - 0.046], [s * 0.012, y - 0.004, z - 0.062], 0.0022, GUN);
  soft(k, -0.017, y - 0.012, z - 0.004, 0.016, 0.016, 0.024, OLIVE, 0.003);
  for (const [x, b, d] of [
    [0.13, 0.02, -0.06],
    [0.13, 0.037, -0.06],
    [0.15, 0.02, 0.0],
  ]) {
    soft(k, x, b, d, 0.022, 0.017, 0.04, DARK, 0.003);
    k.box(x, b + 0.0165, d, 0.004, 0.003, 0.012, GUN);
  }
  // A radio on its crate.
  soft(k, -0.14, 0.02, -0.04, 0.05, 0.03, 0.04, '#7c5a3a', 0.002);
  soft(k, -0.14, 0.05, -0.04, 0.034, 0.024, 0.018, DARK, 0.003);
  rod(k, [-0.128, 0.07, -0.04], [-0.124, 0.17, -0.044], 0.0009, GUN);
}
/** Coast-gun turret: concrete apron, armoured house, two barrels with their recoil sleeves. */
function turret(k: Kit) {
  plot(k, 0.96, '#b0ab9c');
  turned(
    k,
    0,
    0,
    [
      [0.44, 0.02],
      [0.44, 0.06],
      [0.42, 0.075],
      [0.34, 0.17],
      [0.325, 0.18],
      [0.27, 0.18],
    ],
    (y) => (y < 0.07 ? WORN : CONCRETE),
    40,
  );
  // Joints in the concrete, rungs, the armoured door at the back.
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * (Math.PI / 4),
      [s, c] = [Math.sin(a), Math.cos(a)];
    rod(k, [s * 0.421, 0.076, c * 0.421], [s * 0.341, 0.17, c * 0.341], 0.0016, '#8b877b');
  }
  turned(
    k,
    0,
    0,
    [
      [0.27, 0.18],
      [0.27, 0.2],
      [0.255, 0.206],
      [0.2, 0.206],
    ],
    STEEL,
    40,
  );
  turned(
    k,
    0,
    0,
    [
      [0.235, 0.2],
      [0.235, 0.232],
      [0.22, 0.238],
    ],
    DARK,
    40,
  );
  // The house: plan narrower in front, sloped plates, softened edges.
  const plan: P2[] = [
      [-0.13, 0.215],
      [0.13, 0.215],
      [0.205, 0.08],
      [0.2, -0.17],
      [0.14, -0.235],
      [-0.14, -0.235],
      [-0.2, -0.17],
      [-0.205, 0.08],
    ],
    lift = (f: number, y: number): P3[] => [...plan, plan[0]].map(([x, z]) => [x * f, y, (z + 0.02) * f - 0.02] as P3),
    walls = [lift(0.97, 0.234), lift(1, 0.246), lift(0.9, 0.36), lift(0.86, 0.372)];
  for (let i = 0; i < plan.length; i++)
    skin(
      k,
      walls.map((r) => [r[i + 1], r[i]]),
      () => OLIVE,
    );
  sheet(
    k,
    plan.map(([x, z]) => [x * 0.862, (z + 0.02) * 0.862 - 0.02]),
    0.366,
    0.008,
    '#727c56',
    0.002,
  );
  // Cast mantlet, barrels in steps, evacuators, muzzle brakes.
  soft(k, 0, 0.262, 0.2, 0.2, 0.078, 0.05, DARK, 0.018);
  for (const s of [-1, 1]) {
    const x = s * 0.052;
    bar(k, x, [0.2, 0.3], [0.29, 0.306], 0.024, DARK);
    bar(k, x, [0.28, 0.3055], [0.4, 0.3135], 0.0165, OLIVE);
    bar(k, x, [0.4, 0.3135], [0.44, 0.3162], 0.02, DARK);
    bar(k, x, [0.43, 0.3155], [0.58, 0.3255], 0.013, OLIVE);
    bar(k, x, [0.565, 0.3245], [0.61, 0.3275], 0.0185, GUN);
    bar(k, x, [0.6095, 0.3274], [0.6105, 0.3275], 0.0085, '#101211');
    // Rails to climb on the roof.
    for (const d of [-0.12, 0.0]) rod(k, [s * 0.205, 0.25, d], [s * 0.187, 0.35, d], 0.0025, GUN);
    for (let i = 0; i < 4; i++)
      rod(
        k,
        [s * (0.205 - i * 0.0045), 0.265 + i * 0.026, -0.12],
        [s * (0.205 - i * 0.0045), 0.265 + i * 0.026, 0],
        0.002,
        GUN,
      );
  }
  // Hatch, sight, vents, spare lamps.
  k.cyl(0.08, 0.372, -0.1, 0.042, 0.042, 0.012, DARK, 24).cyl(0.08, 0.384, -0.1, 0.036, 0.034, 0.005, OLIVE, 24);
  rod(k, [0.068, 0.391, -0.12], [0.092, 0.391, -0.12], 0.0022, GUN);
  soft(k, -0.075, 0.372, 0.06, 0.05, 0.034, 0.05, DARK, 0.008);
  k.box(-0.075, 0.381, 0.0855, 0.034, 0.014, 0.002, '#5f97ad', 0.25);
  for (const z of [-0.15, -0.11, -0.07]) soft(k, -0.07, 0.372, z, 0.07, 0.009, 0.018, STEEL, 0.003);
  rod(k, [-0.13, 0.37, -0.17], [-0.135, 0.6, -0.18], 0.0016, GUN);
  // The shelter under it opens at the back, a guard rail runs around the apron.
  slab(
    k,
    [
      [-0.46, 0.02],
      [-0.46, 0.1],
      [-0.36, 0.14],
      [-0.33, 0.02],
    ],
    0.14,
    CONCRETE,
  );
  k.box(0, 0.021, -0.4605, 0.07, 0.066, 0.003, STEEL).box(0.022, 0.05, -0.463, 0.008, 0.004, 0.004, GUN);
  for (const x of [-0.41, 0.41])
    for (const z of [-0.41, 0.41]) {
      // Blocks against tanks.
      const g = new T.CylinderGeometry(0.022, 0.062, 0.085, 4);
      g.rotateY(0.785 + x);
      g.translate(x, 0.0625, z);
      k.add(g, '#c4bfb1');
    }
}
/** Shelter under its hill: only the entrance, the vents and a hatch show. */
function bunker(k: Kit) {
  plot(k, 0.98, '#96b872');
  const rows: P3[][] = [],
    N = 18;
  for (let i = 0; i <= N; i++)
    rows.push(
      Array.from({ length: N + 1 }, (_, j) => {
        const [x, z] = [(0.5 - i / N) * 0.94, (j / N - 0.5) * 0.94],
          d = Math.min(1, Math.hypot(x, z + 0.04) / 0.46),
          s = 1 - d * d * (3 - 2 * d);
        return [x, 0.0205 + s * 0.17 * (1 + Math.sin(x * 19 + z * 11) * 0.06), z] as P3;
      }),
    );
  skin(k, rows, () => '#86a862');
  // Entrance: wing walls that hold the earth, thick lintel, blast door, steps down.
  const y1 = 0.165;
  for (const s of [-1, 1])
    slab(
      k,
      [
        [0.1, 0.02],
        [0.1, y1 + 0.02],
        [0.3, y1 + 0.02],
        [0.45, 0.07],
        [0.45, 0.02],
      ],
      0.026,
      CONCRETE,
      s * 0.125,
    );
  k.box(0, 0.0205, 0.37, 0.225, 0.004, 0.17, '#8f8c82');
  soft(k, 0, y1 - 0.02, 0.215, 0.3, 0.05, 0.17, CONCRETE, 0.008);
  k.box(0, 0.02, 0.27, 0.226, y1 - 0.03, 0.02, WORN);
  soft(k, 0, 0.026, 0.285, 0.13, 0.112, 0.014, '#5b666b', 0.004);
  for (const y of [0.05, 0.115]) k.box(0, y, 0.2925, 0.124, 0.006, 0.003, '#49535a');
  const w = new T.TorusGeometry(0.014, 0.0022, 8, 20);
  w.translate(0, 0.084, 0.298);
  k.add(w, '#b8a24a');
  for (const a of [0, 1.05, 2.1])
    rod(
      k,
      [Math.cos(a) * 0.014, 0.084 + Math.sin(a) * 0.014, 0.298],
      [-Math.cos(a) * 0.014, 0.084 - Math.sin(a) * 0.014, 0.298],
      0.0012,
      '#b8a24a',
    );
  soft(k, 0, y1 - 0.029, 0.304, 0.05, 0.012, 0.012, '#f2b43c', 0.003, 0.9);
  k.box(0, y1 + 0.002, 0.3005, 0.16, 0.014, 0.002, '#e8c23a');
  // Breathing pipes with their hoods, an escape hatch, an aerial.
  for (const [x, z, h] of [
    [-0.12, -0.05, 0.235],
    [0.14, -0.1, 0.225],
  ]) {
    rod(k, [x, 0.12, z], [x, h, z], 0.011, '#8d9184');
    turned(
      k,
      x,
      z,
      [
        [0.024, h - 0.004],
        [0.026, h + 0.004],
        [0.014, h + 0.016],
        [0, h + 0.019],
      ],
      '#7c8175',
      20,
    );
  }
  k.cyl(0.02, 0.178, -0.13, 0.044, 0.044, 0.02, CONCRETE, 24).cyl(
    0.02,
    0.198,
    -0.13,
    0.036,
    0.034,
    0.006,
    '#5b666b',
    24,
  );
  rod(k, [-0.04, 0.15, -0.2], [-0.042, 0.42, -0.205], 0.002, '#59636a');
}
/** Missile battery: launcher on its turntable, radar on a mast, generator, blast bank. */
function battery(k: Kit) {
  plot(k, 0.98, '#9ea68c');
  k.cyl(0, 0.02, 0, 0.36, 0.355, 0.012, '#8f9488', 40);
  turned(
    k,
    0,
    0,
    [
      [0.47, 0.02],
      [0.44, 0.06],
      [0.41, 0.072],
      [0.38, 0.06],
      [0.36, 0.02],
    ],
    (_, a) => (Math.abs(((a + Math.PI) % (Math.PI * 2)) - Math.PI) < 0.42 ? null : '#8a9a66'),
    45,
  );
  const X = -0.06,
    Z = 0.02;
  // Outriggers, turntable, the two arms of the cradle.
  for (const a of [0.6, 2.54, 3.74, 5.68]) {
    const [s, c] = [Math.sin(a), Math.cos(a)];
    rod(k, [X, 0.055, Z], [X + s * 0.2, 0.045, Z + c * 0.2], 0.009, DARK);
    k.cyl(X + s * 0.2, 0.032, Z + c * 0.2, 0.02, 0.018, 0.008, STEEL);
  }
  k.cyl(X, 0.034, Z, 0.105, 0.1, 0.035, OLIVE, 28)
    .cyl(X, 0.069, Z, 0.09, 0.09, 0.014, GUN, 28)
    .cyl(X, 0.083, Z, 0.096, 0.09, 0.024, OLIVE, 28);
  for (const s of [-1, 1])
    slab(
      k,
      [
        [Z - 0.08, 0.1],
        [Z - 0.07, 0.24],
        [Z - 0.03, 0.255],
        [Z + 0.05, 0.1],
      ],
      0.016,
      DARK,
      X + s * 0.105,
    );
  // Four canisters with their ribs and lids, raised together by a ram.
  const tilt = 0.72,
    [q, s] = [Math.cos(tilt), Math.sin(tilt)],
    at = (u: number, v: number): P2 => [Z - 0.05 + u * q - v * s, 0.235 + u * s + v * q];
  for (const x of [-0.047, 0.047])
    for (const v of [0, 0.094]) {
      const side = (a: number, b: number, h: number): P2[] => [at(a, v - h), at(a, v + h), at(b, v + h), at(b, v - h)];
      slab(k, side(-0.13, 0.27, 0.041), 0.082, '#7b8560', X + x, 0.007);
      for (const u of [-0.12, 0.0, 0.12, 0.255])
        slab(k, side(u - 0.006, u + 0.006, 0.0445), 0.089, OLIVE, X + x, 0.003);
      slab(k, side(0.268, 0.276, 0.034), 0.068, '#d9dcd2', X + x, 0.003);
    }
  pin(k, X, ...at(0, 0), 0.014, 0.235, GUN);
  bar(k, X, [Z + 0.07, 0.1], at(0.13, -0.05), 0.009, OLIVE);
  bar(k, X, [Z + 0.085, 0.13], at(0.12, -0.05), 0.0055, '#c3c9ca');
  // Radar: a flat face on a mast, its cabin beside it.
  const R: P2 = [0.29, -0.16];
  soft(k, R[0], 0.032, R[1], 0.13, 0.05, 0.11, OLIVE, 0.008);
  rod(k, [R[0], 0.08, R[1]], [R[0], 0.27, R[1]], 0.012, STEEL);
  rod(k, [R[0], 0.2, R[1]], [R[0], 0.29, R[1]], 0.008, '#c3c9ca');
  slab(
    k,
    [
      [R[1] - 0.012, 0.25],
      [R[1] - 0.052, 0.4],
      [R[1] - 0.032, 0.406],
      [R[1] + 0.012, 0.256],
    ],
    0.15,
    '#7b8560',
    R[0],
    0.004,
  );
  for (let i = 0; i < 4; i++)
    bar(k, R[0] - 0.054 + i * 0.036, [R[1] + 0.0145, 0.266], [R[1] - 0.026, 0.396], 0.0028, '#cfd4c6');
  // Generator and its exhaust, cable to the launcher.
  soft(k, 0.27, 0.032, 0.13, 0.09, 0.055, 0.13, DARK, 0.008);
  for (let i = 0; i < 5; i++) k.box(0.2245, 0.045 + i * 0.007, 0.13, 0.002, 0.003, 0.08, GUN);
  rod(k, [0.29, 0.085, 0.17], [0.29, 0.125, 0.17], 0.005, GUN);
  rod(k, [0.225, 0.036, 0.11], [0.03, 0.036, 0.05], 0.004, GUN);
  rod(k, [0.25, 0.036, 0.07], [0.27, 0.036, -0.1], 0.004, GUN);
}
/** Pulse tower: a pylon that carries coils up to a discharge globe. */
function pulse(k: Kit) {
  plot(k, 0.96, '#aab4b8');
  turned(
    k,
    0,
    0,
    [
      [0.36, 0.02],
      [0.36, 0.05],
      [0.34, 0.062],
      [0.2, 0.11],
      [0.145, 0.17],
      [0.12, 0.26],
    ],
    (y) => (y < 0.06 ? '#8b959a' : '#59636a'),
    40,
  );
  turned(
    k,
    0,
    0,
    [
      [0.1, 0.24],
      [0.084, 0.5],
      [0.07, 0.8],
      [0.062, 1.0],
      [0.085, 1.04],
      [0.06, 1.05],
    ],
    '#c9d0d2',
    28,
  );
  for (let i = 0; i < 5; i++) {
    const [y, r] = [0.34 + i * 0.14, 0.145 - i * 0.014],
      hot = i % 2 === 0;
    const g = new T.TorusGeometry(r, hot ? 0.017 : 0.024, 12, 32);
    g.rotateX(Math.PI / 2);
    g.translate(0, y, 0);
    k.add(g, hot ? '#5ce0ff' : '#b87a42', hot ? 1 : 0);
    if (!hot)
      for (const d of [-0.012, 0, 0.012]) {
        const t = new T.TorusGeometry(r + 0.021, 0.004, 5, 32);
        t.rotateX(Math.PI / 2);
        t.translate(0, y + d, 0);
        k.add(t, '#d99a5a');
      }
    // Porcelain arms between the coil and the pylon.
    for (let j = 0; j < 4; j++) {
      const a = (j * Math.PI) / 2 + i * 0.4;
      rod(
        k,
        [Math.sin(a) * 0.05, y - 0.02, Math.cos(a) * 0.05],
        [Math.sin(a) * r, y, Math.cos(a) * r],
        0.009,
        '#efe9dc',
      );
    }
  }
  k.add(new T.SphereGeometry(0.14, 36, 24).translate(0, 1.16, 0), '#e9fbff', 0.9);
  for (const y of [1.09, 1.23]) {
    const g = new T.TorusGeometry(0.1235, 0.006, 10, 44);
    g.rotateX(Math.PI / 2);
    g.translate(0, y, 0);
    k.add(g, STEEL);
  }
  // Capacitor banks on three sides, their leads to the foot.
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + 0.52,
      [s, c] = [Math.sin(a), Math.cos(a)];
    k.box(s * 0.4, 0.02, c * 0.4, 0.13, 0.016, 0.09, '#8b959a', 0, a);
    for (const u of [-0.04, 0, 0.04]) {
      const [x, z] = [s * 0.4 + c * u, c * 0.4 - s * u];
      k.cyl(x, 0.036, z, 0.017, 0.017, 0.1, '#7f8a90', 20).cyl(x, 0.136, z, 0.01, 0.007, 0.022, '#efe9dc', 14);
      k.add(new T.SphereGeometry(0.008, 12, 8).translate(x, 0.163, z), '#5ce0ff', 0.8);
    }
    rod(k, [s * 0.4, 0.158, c * 0.4], [s * 0.13, 0.22, c * 0.13], 0.004, '#b87a42');
  }
}
const WORKS: Record<string, (k: Kit) => void> = { nest, turret, bunker, sam: battery, pulse };
/** Draws a work of defence; false when `type` is not one. */
export function outpost(k: Kit, type: string): boolean {
  WORKS[type]?.(k);
  return type in WORKS;
}
