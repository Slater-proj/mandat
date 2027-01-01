/**
 * Harbours with a quay: the trading port and the naval base. Both are drawn with the sea behind, towards -z, then turned
 * in quarters, for the street does not always arrive opposite the water. One cell is fourteen metres: containers,
 * cranes and ships are at true scale. See shared/src/harbour.ts for where they may stand.
 */
import * as T from 'three';
import type { Plot } from './estates.ts';
import type { Kit } from './models.ts';
import { container, gantry, portal, quay, slings } from './sheds.ts';
import { boulder } from './wonders.ts';

/** In the variant of a drawing: the seed below, quarter turns of the quay above. */
export const QUARTER = 64;
const ASPH = '#5c6268',
  SLAB = '#bdb9ad',
  COPING = '#d8d4c6',
  WHITE = '#eef1f2',
  RED = '#d6433a',
  YELLOW = '#e8b93a',
  BOXES = ['#b8503c', '#3b7a9e', '#d09a3a', '#8b9299', '#6d5a86', '#dcdeda', '#cf6a40', '#2a5c8a'];

/** A container seen from afar in the middle of its stack: posts, rails, and ribs on the sides one can see. */
export function bin(k: Kit, x: number, y: number, z: number, c: string, along: 'x' | 'z', ribs: readonly number[]) {
  const [L, H, W] = [0.4, 0.143, 0.16],
    dark = `#${new T.Color(c).multiplyScalar(0.74).getHexString()}`,
    box = (u: number, h: number, v: number, a: number, t: number, b: number, q: string) =>
      along === 'x' ? k.box(x + u, y + h, z + v, a, t, b, q) : k.box(x + v, y + h, z + u, b, t, a, q);
  const [a, b] = along === 'x' ? [L / 2, W / 2] : [W / 2, L / 2];
  k.loose.push(x - a, z - b, x + a, z + b);
  box(0, 0, 0, L - 0.01, H - 0.004, W - 0.01, c);
  for (const s of ribs) {
    for (const h of [0, H - 0.012]) box(0, h, s * (W / 2 - 0.003), L - 0.004, 0.012, 0.007, dark);
    for (const e of [-1, 1]) box(e * (L / 2 - 0.007), 0, s * (W / 2 - 0.003), 0.013, H, 0.008, dark);
    for (let i = -4; i <= 4; i++) box(i * 0.04, 0.012, s * (W / 2 - 0.004), 0.014, H - 0.026, 0.006, c);
  }
}
/** A block of stacked containers, `rows` side by side and `slots` in a line along x. Lower ones stand at the ends. */
function block(p: Plot, x0: number, z0: number, slots: number, rows: number, most: number) {
  const high = Array.from({ length: rows }, () =>
    Array.from({ length: slots }, (_, i) => Math.round(p.r(0.6, i === 0 || i === slots - 1 ? most * 0.6 : most + 0.4))),
  );
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < slots; i++)
      for (let y = 0; y < high[j][i]; y++) {
        const seen = [-1, 1].filter((s) => (high[j + s]?.[i] ?? 0) <= y);
        bin(p.k, x0 + (i + 0.5) * 0.43, 0.024 + y * 0.145, z0 + (j + 0.5) * 0.166, p.pick(BOXES), 'x', seen);
      }
}
/** What every quay has: its coping, bollards, fenders against the hulls, ladders, and blocks of rock at both ends. */
function edge(p: Plot) {
  const { k, L } = p;
  k.box(0, 0.02, -L + 0.08, L * 2 - 0.08, 0.026, 0.1, COPING).box(
    0,
    0.0215,
    -L + 0.2,
    L * 2 - 0.2,
    0.003,
    0.02,
    YELLOW,
  );
  for (let x = -L + 0.35, i = 0; x < L - 0.2; x += 0.55, i++) {
    k.cyl(x, 0.046, -L + 0.085, 0.02, 0.016, 0.034, '#33373b', 12).cyl(
      x,
      0.08,
      -L + 0.085,
      0.027,
      0.022,
      0.012,
      '#33373b',
      12,
    );
    k.cyl(x + 0.27, -0.27, -L - 0.012, 0.034, 0.034, 0.26, '#25282b', 12);
    if (i % 4 === 1)
      for (const s of [-1, 1]) {
        k.box(x + s * 0.018, -0.3, -L + 0.004, 0.005, 0.33, 0.008, '#8b979d');
        if (s > 0) for (let q = 0; q < 9; q++) k.box(x, -0.28 + q * 0.034, -L + 0.004, 0.036, 0.004, 0.006, '#8b979d');
      }
  }
  // Riprap: buried wherever the shore is higher.
  for (const s of [-1, 1])
    for (let i = 0; i < 16; i++) {
      const r = p.r(0.09, 0.17);
      p.put(
        s * (L + p.r(-0.02, 0.1)),
        -L + 0.12 + i * 0.15,
        p.r(0, 6),
        () => boulder(k, 0, 0, 0, r, i, '#8f8a80'),
        1,
        -0.36 + p.r(0, 0.14),
      );
    }
}
/** A harbour light at the end of a quay: red on one side of the entrance, green on the other. */
function light(k: Kit, x: number, z: number, c: string) {
  k.cyl(x, 0.02, z, 0.065, 0.06, 0.04, COPING, 20).cyl(x, 0.06, z, 0.035, 0.028, 0.3, c, 18);
  k.cyl(x, 0.17, z, 0.0335, 0.032, 0.07, WHITE, 18).cyl(x, 0.36, z, 0.045, 0.045, 0.01, '#4b5358', 18);
  k.cyl(x, 0.37, z, 0.022, 0.022, 0.05, c === RED ? '#ff8a70' : '#8affb0', 14, 1).cyl(
    x,
    0.42,
    z,
    0.032,
    0.004,
    0.03,
    c,
    16,
  );
}
/**
 * Draws a harbour whose sea is behind, then turns it by `q` quarters. A lane runs behind the fence on the three sides
 * of the land, so that whichever side the street is on, its gate opens on it.
 */
function harbour(p: Plot, q: number, gate: number, draw: () => void) {
  const { k, L } = p,
    { bays } = k.yard,
    from = bays.length,
    a = (q * Math.PI) / 2,
    [c, s] = [Math.round(Math.cos(a)), Math.round(Math.sin(a))],
    e = L - 0.08,
    lane = L - 0.4;
  p.ground(SLAB);
  p.put(0, 0, a, () => {
    p.flat(0, lane, L * 2 - 0.3, 0.5, ASPH, 1);
    for (const x of [-1, 1]) {
      p.flat(x * lane, 0.35, 0.5, L * 2 - 1.2, ASPH, 1);
      for (let z = -L + 1.4; z < L - 0.7; z += 0.4) k.box(x * lane, 0.0275, z, 0.012, 0.002, 0.18, WHITE);
    }
    for (let x = -L + 0.9; x < L - 0.7; x += 0.4) k.box(x, 0.0275, lane, 0.18, 0.002, 0.012, WHITE);
    // The fence stops at the quay, and leaves the gate open.
    const run = (x0: number, z0: number, x1: number, z1: number) => {
        const w = Math.abs(x1 - x0),
          d = Math.abs(z1 - z0),
          m = Math.ceil(Math.max(w, d) / 0.36);
        for (const y of [0.09, 0.19])
          k.box((x0 + x1) / 2, y, (z0 + z1) / 2, Math.max(w, 0.008), 0.008, Math.max(d, 0.008), '#8b979d');
        for (let i = 0; i <= m; i++)
          k.box(x0 + ((x1 - x0) * i) / m, 0.02, z0 + ((z1 - z0) * i) / m, 0.014, 0.2, 0.014, '#8b979d');
      },
      // Middle of the gate, seen from the quay.
      gx = gate * c - L * s,
      gz = gate * s + L * c,
      sides: [number, number, number, number, boolean, number][] = [
        [-e, e, e, e, c === 1, gx],
        [-e, -L + 0.5, -e, e, s === 1, gz],
        [e, -L + 0.5, e, e, s === -1, gz],
      ];
    for (const [x0, z0, x1, z1, open, m] of sides)
      if (!open) run(x0, z0, x1, z1);
      else if (z0 === z1) {
        run(x0, z0, m - 0.32, z1);
        run(m + 0.32, z0, x1, z1);
      } else {
        run(x0, z0, x1, m - 0.32);
        run(x0, m + 0.32, x1, z1);
      }
    edge(p);
    draw();
  });
  for (let i = from; i < bays.length; i++) {
    const [x, z, ry] = bays[i];
    bays[i] = [x * c + z * s, z * c - x * s, ry + a];
  }
  if (c > -1) p.mouth(gate, 0.5, L - 0.62);
}
/** Trading port: freighters under two cranes on the left, the ferry and its terminal on the right. */
export function port(p: Plot, q: number) {
  const { k, L, v } = p;
  harbour(p, q, 0, () => {
    // Rails of the cranes, and the cranes.
    for (const z of [-L + 0.3, -L + 1.1]) k.box(-1.35, 0.022, z, 4.9, 0.008, 0.026, '#6a6e72');
    const hue = p.pick(['#3b7a9e', '#e0a93a', RED, '#e4e8e8']);
    for (const x of [-2.55 - p.r(0, 0.25), -0.65 + p.r(-0.2, 0.2)])
      p.put(x, 0, Math.PI / 2, () => quay(k, L - 1.1, L - 0.3, 0, 1.5, L + 1.05, hue));
    // Three blocks of containers, lanes between them for the lorries, a travelling crane over the second.
    p.flat(-1.35, -0.85, 4.1, 3.4, '#8f9290', 0);
    for (const z of [-2.3, -1.15, 0]) block(p, -3.28, z, 9, 4, z === -1.15 ? 3 : 4);
    for (const z of [-1.39, -0.24])
      for (let x = -3.1; x < 0.6; x += 0.42) k.box(x, 0.0275, z, 0.2, 0.002, 0.012, WHITE);
    p.put(-1.9 + p.r(-0.8, 0.8), -0.82, Math.PI / 2, () => {
      const hook = gantry(k, 0, 0, 0.94, 0.92, 0.56, p.r(-0.4, 0.4), YELLOW, 0.2);
      slings(k, hook, 0.15, 0.3, hook[1] - 0.09);
      container(k, hook[0], hook[1] - 0.24, hook[2], p.pick(BOXES), true);
    });
    p.put(-1.6, -1.39, Math.PI / 2, () => p.truck(0, 0, 0, '#3b7a9e'));
    // Warehouses with their loading bays, the offices, and lorries at the docks.
    const wall = p.pick(['#e9e4d8', '#cfd6d8', '#d9cbb0']);
    p.shed(-2.35, 1.35, 1.75, 0.46, 0.85, wall, '#4a7f9c', true);
    p.shed(-0.45, 1.35, 1.55, 0.42, 0.85, wall, '#5d7180', true);
    p.flat(-1.45, 2.35, 3.8, 1.0, ASPH, 1);
    p.truck(-2.9, 2.3, 0, '#c8543f').truck(-1.95, 2.3, 0, '#d9a53a').truck(-0.75, 2.3, 0, '#f2f4f5');
    for (let i = 0; i < 6; i++)
      k.box(0.2 + (i % 3) * 0.17, 0.02, 1.95 + (i >> 1) * 0.17, 0.13, 0.05 + (i % 2) * 0.05, 0.13, '#a9835a');
    // The tower from which arrivals and departures are called.
    p.tower(0.93, -2.25, 1.35, v % 2 ? WHITE : '#d9cbb0');
    // Ferry terminal: a glazed hall, a covered footbridge to the ship, lanes where the cars wait, booths under a roof.
    p.block(2.25, -2.15, 2.1, 0.62, 2, WHITE, '#3f7fa8');
    k.box(2.25, 0.27, -1.78, 2.2, 0.02, 0.2, '#3f7fa8');
    for (let i = 0; i < 6; i++) k.cyl(1.25 + i * 0.4, 0.02, -1.7, 0.01, 0.01, 0.25, '#8b979d', 10);
    for (const z of [-2.9, -3.6]) k.box(2.25, 0.02, z, 0.05, 0.24, 0.05, '#8b979d');
    k.box(2.25, 0.26, -3.28, 0.2, 0.02, 1.62, '#8b979d')
      .box(2.25, 0.28, -3.28, 0.18, 0.13, 1.6, '#6fa7bd', 0.35)
      .box(2.25, 0.41, -3.28, 0.21, 0.016, 1.64, WHITE);
    p.flat(2.25, -0.75, 2.15, 1.75, ASPH, 1);
    for (let i = 0; i <= 7; i++) k.box(1.28 + i * 0.277, 0.0275, -0.95, 0.012, 0.002, 1.2, WHITE);
    for (let i = 0; i < 4; i++) {
      const x = 1.42 + i * 0.555;
      k.box(x, 0.024, -0.12, 0.09, 0.15, 0.14, WHITE)
        .box(x, 0.085, -0.12, 0.093, 0.06, 0.143, '#5b7386', 0.4)
        .box(x + 0.14, 0.1, -0.05, 0.17, 0.006, 0.006, RED);
    }
    k.box(2.25, 0.25, -0.12, 2.1, 0.025, 0.36, '#3f7fa8');
    for (const x of [1.24, 3.26]) k.cyl(x, 0.02, -0.12, 0.014, 0.014, 0.23, '#8b979d', 10);
    p.park(2.25, 1.2, 2.1, 1.3);
    // Fish market: the boats that moor beside the port sell there.
    p.shed(2.35, 2.65, 1.7, 0.34, 0.62, '#f1ede1', '#a84c3c', true, '#3f7fa8');
    light(k, -L + 0.17, -L + 0.3, RED);
    light(k, L - 0.17, -L + 0.3, '#2f8f5b');
    for (const [x, z] of [
      [-3.33, 0.9],
      [0.75, 0.75],
      [0.75, -1.3],
      [1.1, 0.35],
      [-1.4, 0.85],
      [3.35, -2.6],
    ])
      p.lamp(x, z, 0.85);
  });
}
/** Naval base: a quay for the ships at sea, a dry dock that opens on the water, workshops, barracks. */
export function navy(p: Plot, q: number) {
  const { k, L } = p,
    X = 1.35,
    Z = -L + 1.62;
  harbour(p, q, 0, () => {
    // Dry dock: walls in steps, blocks under the keel, a frigate shored up on both sides.
    p.flat(X, Z, 1.2, 3.0, '#8b8d86', 1);
    for (const s of [-1, 1]) {
      k.box(X + s * 0.65, 0.02, Z, 0.1, 0.22, 3, '#c9c4b6').box(X + s * 0.57, 0.02, Z, 0.06, 0.11, 3, '#b7b2a5');
      for (let i = 0; i < 7; i++) {
        k.cyl(X + s * 0.65, 0.24, Z - 1.25 + i * 0.41, 0.016, 0.02, 0.034, '#33373b', 10);
        if (i > 0 && i < 6)
          p.beam(
            [X + s * 0.55, 0.125, Z - 1.25 + i * 0.41],
            [X + s * 0.17, 0.2, Z - 1.25 + i * 0.41],
            0.018,
            0.018,
            '#a9835a',
          );
      }
    }
    for (let i = 0; i < 11; i++) k.box(X, 0.02, Z - 1.1 + i * 0.22, 0.09, 0.07, 0.06, '#7c5a3a');
    p.put(X, Z, Math.PI, () => p.hull('ship'), 2.4, 0.2);
    // The gate that keeps the sea out, with its walkway.
    k.box(X, -0.35, Z - 1.5, 1.24, 0.57, 0.07, '#4f6a78').box(X, 0.22, Z - 1.5, 1.28, 0.008, 0.11, '#8b979d');
    for (let i = 0; i < 7; i++) k.box(X - 0.54 + i * 0.18, -0.35, Z - 1.542, 0.018, 0.56, 0.02, '#3f5562');
    const hook = gantry(k, X, Z + 0.55, 1.5, 1.3, 1.8, -0.3, '#e0a93a', 0.5);
    slings(k, hook, 0.13, 0.13, hook[1] - 0.09);
    k.box(hook[0], hook[1] - 0.15, hook[2], 0.15, 0.06, 0.15, '#7f8d97');
    // Workshops, magazine and mess on the other side; tanks for the fuel.
    p.shed(-1.25, -0.95, 1.9, 0.55, 1.0, '#8d99a0', '#5d7180', true);
    portal(k, -1.25, -1.62, 0.5, 0.4, '#4d5257');
    p.block(-1.45, 0.45, 1.5, 0.6, 3, '#f4ecd8', '#5d7180');
    p.shed(1.3, 1.65, 1.5, 0.42, 0.8, '#c9c4b6', '#5f6a4c', true);
    for (let i = 0; i < 4; i++) p.tank(-2.05 + i * 0.42, -2.15, 0.16, 0.34, '#8b98a0', '#e0a93a');
    p.park(-1.2, 1.7, 1.7, 0.45);
    // Signal mast: a yard held by its stays, flags of the code down one halyard.
    const [mx, mz] = [0.25, -2.45];
    k.cyl(mx, 0.02, mz, 0.06, 0.06, 0.03, '#b0a999', 16).cyl(mx, 0.05, mz, 0.015, 0.008, 1.2, '#eef1f2', 12);
    p.beam([mx - 0.24, 0.9, mz], [mx + 0.24, 0.9, mz], 0.011, 0.011, '#eef1f2');
    for (const s of [-1, 1])
      p.beam([mx, 1.12, mz], [mx + s * 0.24, 0.9, mz], 0.0025, 0.0025, '#59636a').beam(
        [mx + s * 0.24, 0.9, mz],
        [mx + s * 0.06, 0.06, mz],
        0.0025,
        0.0025,
        '#59636a',
      );
    ['#d6433a', '#3b7a9e', '#f2d24a', '#ffffff', '#2b3a45'].forEach((c, i) => {
      k.box(mx + 0.19 - i * 0.03, 0.78 - i * 0.09, mz, 0.07, 0.05, 0.003, c);
    });
    light(k, -L + 0.17, -L + 0.3, RED);
    for (const [x, z] of [
      [-0.05, -0.2],
      [-2.3, 1.2],
      [0.3, 1.2],
    ])
      p.lamp(x, z, 0.8);
  });
}
