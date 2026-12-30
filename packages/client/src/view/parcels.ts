/**
 * Large plots of zoned land, two to eight cells a side: a house in its grounds, estates of flats, supermarkets and
 * shopping centres, factories. Everything is laid out in proportion to the plot, then a seed swaps sides, styles and
 * colours. The street is always towards +z.
 */
import { Plot, vault } from './estates.ts';
import type { Kit } from './models.ts';

const LAWN = '#8dbb62',
  ASPH = '#5c6268',
  PAVE = '#cfcdc4',
  GRAVEL = '#e4ddcc',
  // One shade away from the zinc of the roofs, which comes with its seams: posts are plain.
  STEEL = '#8b989f',
  SIGNS = ['#d6433a', '#2f7fb5', '#e0a02c', '#2f8a57', '#7a4fa0', '#e2683c'];

// --- Houses in their grounds ------------------------------------------------------------------
/** A hedge along the plot, open where the drive comes in. */
function hedge(p: Plot, gate: number) {
  const a = p.L - 0.09,
    c = p.pick(['#4c8248', '#5a9150', '#527f45']);
  const run = (x: number, z: number, w: number, d: number) =>
    p.k.hedge(x, z, Math.max(0.07, w), 0.13, Math.max(0.07, d), c);
  run(0, -a, a * 2, 0);
  run(-a, 0, 0, a * 2);
  run(a, 0, 0, a * 2);
  const l = gate - 0.2 + a,
    r = a - gate - 0.2;
  run(-a + l / 2, a, l, 0);
  run(a - r / 2, a, r, 0);
  for (const s of [-0.2, 0.2])
    p.k.box(gate + s, 0.02, a, 0.05, 0.2, 0.05, '#e4ddcc').box(gate + s, 0.22, a, 0.065, 0.015, 0.065, '#b0a999');
}
/** Water, its stone rim, deck chairs and a parasol. */
function pool(p: Plot, x: number, z: number, w: number, d: number) {
  p.flat(x, z, w + 0.24, d + 0.24, GRAVEL, 1).flat(x, z, w + 0.05, d + 0.05, '#ffffff', 2);
  p.k.box(x, 0.028, z, w, 0.005, d, '#45b4d8', 0.1);
  for (let i = 0; i < 3; i++)
    p.k
      .box(x - w / 2 + 0.06 + i * 0.13, 0.03, z + d / 2 + 0.075, 0.045, 0.018, 0.11, '#ffffff')
      .box(x - w / 2 + 0.06 + i * 0.13, 0.044, z + d / 2 + 0.12, 0.045, 0.03, 0.012, '#ffffff');
  const px = x + w / 2 + 0.05,
    pz = z + d / 2 + 0.08;
  p.k.cyl(px, 0.02, pz, 0.006, 0.006, 0.17, '#f4f1ea', 5).cyl(px, 0.17, pz, 0.1, 0.004, 0.045, p.pick(SIGNS), 10);
}
function tennis(p: Plot, x: number, z: number) {
  p.flat(x, z, 0.62, 1.05, p.pick(['#b8623c', '#3f7f63', '#3b78a0']), 1);
  for (const [a, b, w, d] of [
    [0, 0.44, 0.44, 0.008],
    [0, -0.44, 0.44, 0.008],
    [0.22, 0, 0.008, 0.88],
    [-0.22, 0, 0.008, 0.88],
    [0, 0.24, 0.44, 0.008],
    [0, -0.24, 0.44, 0.008],
    [0, 0, 0.008, 0.48],
  ])
    p.k.box(x + a, 0.0275, z + b, w, 0.002, d, '#ffffff');
  p.k.box(x, 0.028, z, 0.5, 0.045, 0.006, '#eef1f2');
}
function manorHouse(p: Plot) {
  const { k, L, n, v } = p,
    side = v % 2 ? 1 : -1,
    kind = Math.floor(v / 2) % 3,
    gate = side * L * 0.42,
    hz = -L * 0.12;
  p.ground(LAWN);
  hedge(p, gate);
  // Gravel drive up to the garage, and a turning circle in front of the door.
  p.flat(gate, (L + hz) / 2, 0.3, L - hz, GRAVEL, 1).mouth(gate, 0.3);
  // One in the drive, the others in the garage: nobody shuts in a neighbour.
  k.yard.bays.push([gate, hz + 0.72, 0]);
  k.cyl(side * 0.05, 0.02, hz + 0.68, 0.32, 0.32, 0.006, GRAVEL, 20).cyl(
    side * 0.05,
    0.02,
    hz + 0.68,
    0.13,
    0.13,
    0.022,
    '#5a9150',
    14,
  );
  p.flat((gate + side * 0.05) / 2, hz + 0.68, Math.abs(gate) + 0.1, 0.24, GRAVEL, 1);
  p.lamp(gate + side * 0.21, L * 0.55);
  if (kind === 0) {
    // Country house: stone, slate, chimneys, two wings.
    const wall = p.pick(['#f4ecd8', '#e9dcc3', '#f3ead6']),
      roof = p.pick(['#5d7180', '#56636d', '#c25b40']);
    k.box(0, 0.02, hz, 0.95, 0.44, 0.46, wall)
      .windows(0, 0.02, hz, 0.95, 0.46, 2, 0.22, 7, 3)
      .hip(0, 0.46, hz, 1.02, 0.24, 0.53, roof, 0.45);
    for (const s of [-1, 1]) {
      k.box(s * 0.58, 0.02, hz + 0.05, 0.3, 0.26, 0.52, wall)
        .windows(s * 0.58, 0.02, hz + 0.05, 0.3, 0.52, 1, 0.24, 2, 3)
        .gable(s * 0.58, 0.28, hz + 0.05, 0.35, 0.17, 0.57, roof);
      k.box(s * 0.27, 0.6, hz, 0.06, 0.17, 0.09, '#b06a4c').box(s * 0.27, 0.77, hz, 0.075, 0.015, 0.1, '#59636a');
    }
    k.box(0, 0.02, hz + 0.26, 0.24, 0.02, 0.1, PAVE).box(0, 0.04, hz + 0.236, 0.09, 0.15, 0.012, '#6b4530');
    for (const s of [-0.09, 0.09]) k.cyl(s, 0.03, hz + 0.29, 0.012, 0.011, 0.19, '#ffffff', 8);
    k.gable(0, 0.22, hz + 0.27, 0.26, 0.08, 0.08, '#ffffff');
  } else if (kind === 1) {
    // Architect's house: white boxes, a floor of glass, planted roof.
    const wood = p.pick(['#a9764a', '#8b5e3c', '#6e7a80']);
    k.box(side * -0.12, 0.02, hz, 1.05, 0.22, 0.5, '#f1f6f7')
      .box(side * -0.12, 0.05, hz + 0.253, 0.8, 0.16, 0.012, '#6fa7bd', 0.4)
      .box(side * 0.1, 0.24, hz + 0.06, 0.78, 0.22, 0.52, '#ffffff')
      .box(side * 0.1, 0.27, hz + 0.323, 0.56, 0.16, 0.012, '#6fa7bd', 0.5)
      .box(side * -0.3, 0.24, hz, 0.7, 0.018, 0.54, '#d9dee0')
      .box(side * -0.4, 0.258, hz, 0.42, 0.014, 0.42, '#86bd5c')
      .box(side * 0.52, 0.02, hz + 0.1, 0.3, 0.21, 0.42, wood)
      .box(side * 0.52, 0.03, hz + 0.313, 0.22, 0.16, 0.01, '#4d5257')
      .box(side * 0.1, 0.46, hz + 0.06, 0.84, 0.02, 0.58, '#4d5257');
  } else {
    // Farmhouse made over: long, low, tiled, with a square tower.
    const wall = p.pick(['#f0d7a4', '#e9cdbb', '#f3dcb4']);
    k.box(0, 0.02, hz, 1.15, 0.27, 0.4, wall)
      .windows(0, 0.02, hz, 1.15, 0.4, 1, 0.26, 7, 2)
      .gable(0, 0.29, hz, 0.48, 0.17, 1.22, '#c25b40', true)
      .box(side * -0.42, 0.02, hz, 0.34, 0.56, 0.44, wall)
      .windows(side * -0.42, 0.02, hz, 0.34, 0.44, 2, 0.27, 2, 2)
      .hip(side * -0.42, 0.58, hz, 0.42, 0.14, 0.52, '#c06a3f', 0.2);
    // Arbour in front of the kitchen.
    for (const s of [-0.18, 0, 0.18]) k.box(side * 0.2 + s, 0.02, hz + 0.36, 0.014, 0.19, 0.014, '#8b5e3c');
    k.box(side * 0.2, 0.205, hz + 0.29, 0.44, 0.014, 0.18, '#6b9a4a');
  }
  // Behind the house: terrace, pool, then an orchard or a court.
  p.flat(0, hz - 0.36, 0.8, 0.24, PAVE, 1);
  pool(p, side * -L * 0.45, -L * 0.68, Math.min(0.62, n * 0.26), 0.28);
  p.row(-L * 0.82, L * 0.7, -L * 0.82, -L * 0.3, n + 1, 1.35).row(L * 0.82, L * 0.6, L * 0.82, -L * 0.4, n + 1, 1.35);
  if (n > 2) {
    tennis(p, side * L * 0.55, -L * 0.52);
    // A pond with its willow.
    k.cyl(side * -L * 0.5, 0.018, L * 0.4, 0.34, 0.34, 0.008, '#4f97b0', 18).tree(
      side * -L * 0.5 + 0.38,
      L * 0.4,
      1.8,
      '#86a862',
    );
    p.row(-L * 0.6, L * 0.78, L * 0.1, L * 0.78, 5, 1.3);
  } else p.row(side * L * 0.2, -L * 0.75, side * L * 0.7, -L * 0.75, 3, 1.1);
}

// --- Flats --------------------------------------------------------------------------------------
/** One building of flats: panels of colour, balconies, entrances, tanks and aerials on the roof. */
function slab(p: Plot, x: number, z: number, w: number, d: number, floors: number, hue: string, turn = false) {
  const fh = 0.205;
  p.put(x, z, turn ? Math.PI / 2 : 0, () => {
    const { k } = p,
      h = floors * fh,
      bays = Math.max(3, Math.round(w / 0.17));
    k.box(0, 0.02, 0, w, h, d, p.pick(['#eef1f4', '#e8e4da', '#f1f6f7'])).windows(
      0,
      0.02,
      0,
      w,
      d,
      floors,
      fh,
      bays,
      2,
    );
    // Stairwells stand out in colour, over the whole height.
    const wells = Math.max(1, Math.round(w / 0.75));
    for (let i = 0; i < wells; i++) {
      const X = -w / 2 + ((i + 0.5) * w) / wells;
      k.box(X, 0.02, d / 2 + 0.012, 0.13, h + 0.05, 0.03, hue)
        .box(X, 0.02, d / 2 + 0.03, 0.09, 0.14, 0.012, '#33424d')
        .box(X, 0.17, d / 2 + 0.06, 0.18, 0.014, 0.1, PAVE);
    }
    // Balconies on the sunny side: every other bay, never the same railing twice in a row.
    for (let f = 1; f < floors; f++)
      for (let i = f % 2; i < bays; i += 2) {
        const X = -w / 2 + ((i + 0.5) * w) / bays;
        k.box(X, 0.02 + f * fh, -d / 2 - 0.035, (w / bays) * 0.9, 0.01, 0.07, '#d9d4c6').box(
          X,
          0.03 + f * fh,
          -d / 2 - 0.068,
          (w / bays) * 0.9,
          0.05,
          0.006,
          (i + f) % 3 ? '#cfd8dc' : hue,
        );
      }
    k.rim(0, 0.02 + h, 0, w, d, '#c9cbc4');
    k.vent(w * 0.2, 0.02 + h, 0)
      .box(-w * 0.25, 0.02 + h, 0, 0.2, 0.1, d * 0.5, '#c3bfb2')
      .cyl(-w * 0.25, 0.12 + h, 0, 0.004, 0.003, 0.16, '#59636a', 4);
  });
}
function playground(p: Plot, x: number, z: number) {
  p.flat(x, z, 0.5, 0.4, '#d9b98a', 1);
  p.k
    .box(x - 0.13, 0.02, z, 0.1, 0.12, 0.1, '#e0a02c')
    .box(x - 0.13, 0.14, z, 0.13, 0.03, 0.13, '#d6433a')
    .box(x + 0.12, 0.13, z, 0.2, 0.01, 0.01, '#2f7fb5');
  for (const s of [0.03, 0.21]) p.k.box(x + s, 0.02, z, 0.01, 0.12, 0.01, '#2f7fb5');
  for (const s of [0.08, 0.16]) p.k.box(x + s, 0.05, z, 0.035, 0.006, 0.025, '#33373b');
  p.beam([x - 0.13, 0.12, z + 0.05], [x - 0.13, 0.03, z + 0.18], 0.05, 0.008, '#59b0c9');
}
function flats(p: Plot, lv: number) {
  const { L, n, v, k } = p,
    m = v % 2 ? 1 : -1,
    hue = SIGNS[v % SIGNS.length],
    tall = lv > 2;
  p.ground(LAWN);
  // A street of the estate, its car park, paths to the doors.
  p.park(0, L - 0.42, n - 0.5, 0.62);
  p.mouth(m * -L * 0.55, 0.3, L - 0.2);
  p.flat(0, L * 0.28, n - 0.6, 0.1, PAVE, 1);
  if (tall) {
    // Towers, each with its own height.
    const count = n < 3 ? 1 : n < 4 ? 2 : 4;
    for (let i = 0; i < count; i++) {
      const x = count === 1 ? m * -0.15 : (i % 2 ? 1 : -1) * L * 0.45,
        z = count < 4 ? -L * 0.32 : i < 2 ? -L * 0.62 : -L * 0.02;
      slab(p, x, z, 0.72, 0.5, 10 + ((v * 3 + i * 4) % 6), i % 2 ? SIGNS[(v + 2) % 6] : hue);
    }
    if (n < 3) slab(p, m * 0.62, -L * 0.2, 0.85, 0.34, 4, hue, true);
  } else if (n < 3) {
    slab(p, 0, -L * 0.2, n * 0.8, 0.42, 5 + (v % 3), hue);
  } else {
    // Long bars around a green court.
    slab(p, 0, -L + 0.4, n * 0.78, 0.4, 6 + (v % 3), hue);
    slab(p, m * (L - 0.45), -0.05, n * 0.42, 0.38, 5, SIGNS[(v + 1) % 6], true);
    if (n > 3) slab(p, m * (-L + 0.45), -0.05, n * 0.42, 0.38, 7, SIGNS[(v + 3) % 6], true);
  }
  playground(p, m * -L * 0.1, n > 2 ? -L * 0.02 : -L * 0.78);
  p.row(-L * 0.85, L * 0.42, L * 0.85, L * 0.42, n * 2, 1.15).row(
    -L * 0.88,
    -L * 0.88,
    L * 0.88,
    -L * 0.88,
    n * 2,
    1.3,
  );
  for (let i = 0; i < n; i++) p.lamp(-L + 0.6 + i * ((n - 1.2) / Math.max(1, n - 1)), L * 0.3);
  k.bench(m * -L * 0.35, L * 0.16)
    .box(m * L * 0.86, 0.02, L * 0.5, 0.2, 0.08, 0.07, '#4d7a55')
    .box(m * L * 0.86, 0.1, L * 0.5, 0.2, 0.012, 0.075, '#e0c04c');
}

// --- Shops ----------------------------------------------------------------------------------------
/** A mast with the name of the place, seen from far away. */
function totem(p: Plot, x: number, z: number, h: number, c: string) {
  p.k
    .box(x, 0.02, z, 0.05, h, 0.05, '#59636a')
    .box(x, h - 0.14, z, 0.24, 0.2, 0.06, c, 0.6)
    .box(x, h - 0.09, z + 0.032, 0.17, 0.03, 0.004, '#ffffff', 0.9)
    .box(x, h - 0.02, z + 0.032, 0.12, 0.02, 0.004, '#ffffff', 0.9);
}
/** A big shed made pleasant on the street side: glazed entrance, canopy, sign, stock and cooling units at the back. */
function store(p: Plot, x: number, z: number, w: number, d: number, h: number, c: string, wall = '#eef1f4') {
  const { k } = p;
  k.box(x, 0.02, z, w, h, d, wall)
    .box(x, 0.02 + h - 0.075, z + d / 2 + 0.006, w, 0.075, 0.014, c, 0.15)
    .box(x, 0.03, z + d / 2 + 0.006, w * 0.42, h * 0.55, 0.012, '#6fa7bd', 0.65)
    .box(x, 0.02 + h * 0.62, z + d / 2 + 0.09, w * 0.5, 0.022, 0.2, c)
    .box(x, h - 0.032, z + d / 2 + 0.016, w * 0.3, 0.036, 0.006, '#ffffff', 0.95)
    .rim(x, 0.02 + h, z, w, d, '#c9cbc4');
  for (const s of [-0.23, 0.23]) k.box(x + s * w, 0.02, z + d / 2 + 0.17, 0.018, h * 0.62, 0.018, '#ffffff');
  for (let i = 0; i < Math.round(w * d * 1.4); i++) k.vent(x + p.r(-0.4, 0.4) * w, 0.02 + h, z + p.r(-0.38, 0.38) * d);
  // Rooflights.
  for (let i = 0; i < Math.floor(w / 0.35); i++)
    k.box(x - w / 2 + 0.22 + i * 0.35, 0.02 + h, z - d * 0.1, 0.1, 0.012, d * 0.45, '#9fd0e0', 0.3);
}
/** Trolley shelter. */
const trolleys = (p: Plot, x: number, z: number) => {
  for (const s of [-0.11, 0.11]) p.k.box(x + s, 0.02, z, 0.01, 0.13, 0.01, '#59636a');
  p.k.box(x, 0.15, z, 0.26, 0.01, 0.12, '#9fd0e0').box(x, 0.03, z, 0.2, 0.05, 0.06, STEEL);
};
/** Car park broken up by rows of trees, with aisles between the bays. */
function lots(p: Plot, x0: number, x1: number, z0: number, z1: number) {
  p.flat((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, ASPH);
  const rows = Math.max(1, Math.floor((z1 - z0) / 0.72));
  for (let j = 0; j < rows; j++) {
    const z = z0 + ((j + 0.5) * (z1 - z0)) / rows;
    p.park((x0 + x1) / 2, z, x1 - x0 - 0.36, 0.42);
    for (const x of [x0 + 0.1, x1 - 0.1]) p.k.tree(x, z, p.r(0.9, 1.2));
    // Behind the cars: in front of them is where one drives.
    p.lamp((x0 + x1) / 2, z - 0.24, 0.42);
  }
}
function shops(p: Plot) {
  const { L, n, v, k } = p,
    m = v % 2 ? 1 : -1,
    hue = SIGNS[v % 6],
    hue2 = SIGNS[(v + 2) % 6],
    hue3 = SIGNS[(v + 4) % 6];
  p.ground(PAVE);
  if (n < 4) {
    // Supermarket: the building at the back, its car park on the street.
    const d = n * 0.46;
    // A filling station takes its corner of the car park.
    const [far, near] = [L - 0.12, n > 2 ? L - 1.06 : L - 0.12];
    lots(p, m > 0 ? -far : -near, m > 0 ? near : far, L - n * 0.42, L - 0.1);
    store(p, m * 0.04, -L + 0.2 + d / 2, n - 0.42, d, 0.36, hue);
    trolleys(p, m * -L * 0.5, L - n * 0.4);
    p.mouth(m * -L * 0.62, 0.36, L - 0.6);
    totem(p, m * (L - 0.16), L - 0.14, 0.75, hue);
    p.truck(m * (-L + 0.14), -L * 0.35, 0);
    if (n > 2) {
      // Filling station on the corner.
      const [x, z] = [m * (L - 0.62), L - 0.55];
      p.flat(x, z, 0.8, 0.6, '#d9d4c6', 3);
      for (const s of [-0.25, 0.25])
        k.box(x + s, 0.02, z, 0.03, 0.27, 0.03, '#ffffff').box(x + s, 0.02, z + 0.1, 0.05, 0.1, 0.04, hue2);
      k.box(x, 0.29, z, 0.74, 0.04, 0.44, '#ffffff').box(x, 0.3, z + 0.224, 0.74, 0.025, 0.006, hue, 0.6);
    }
    p.row(-L * 0.9, -L + 0.08, L * 0.9, -L + 0.08, n * 2, 0.9);
    return;
  }
  // Shopping centre: anchors at both ends, a glazed gallery between them, cars all around.
  const deep = n * 0.4,
    z = -L + 0.35 + deep / 2,
    aw = n * 0.26;
  lots(p, -L + 0.15, L - 0.15, z + deep / 2 + 0.5, L - 0.12);
  p.mouth(m * L * 0.5, 0.44, L - 0.7);
  p.flat(0, z + deep / 2 + 0.26, n - 0.4, 0.46, PAVE, 2);
  store(p, -L + 0.25 + aw / 2, z, aw, deep, 0.46, hue);
  store(p, L - 0.25 - aw / 2, z, aw, deep, 0.42, hue2, '#e8e4da');
  const gw = n - 0.5 - aw * 2;
  k.box(0, 0.02, z - deep * 0.06, gw + 0.02, 0.4, deep * 0.78, '#f1f6f7')
    .box(0, 0.04, z + deep * 0.33 + 0.006, gw * 0.94, 0.3, 0.014, '#6fa7bd', 0.6)
    .rim(0, 0.42, z - deep * 0.06, gw, deep * 0.78, '#c9cbc4');
  // The long glass vault of the gallery, and a dome where people meet.
  vault(p, 0, 0.42, z - deep * 0.06, gw * 0.96, 0.5);
  k.cyl(0, 0.02, z + deep * 0.33, 0.42, 0.42, 0.5, '#6fa7bd', 22, 0.55)
    .cyl(0, 0.52, z + deep * 0.33, 0.46, 0.46, 0.03, '#ffffff', 22)
    .cyl(0, 0.55, z + deep * 0.33, 0.4, 0.04, 0.17, '#9fd0e0', 22, 0.35);
  // Shop fronts along the gallery, each with its own awning.
  const fronts = Math.floor(gw / 0.42);
  for (let i = 0; i < fronts; i++) {
    const x = -gw / 2 + ((i + 0.5) * gw) / fronts;
    if (Math.abs(x) < 0.5) continue;
    k.box(x, 0.21, z + deep * 0.33 + 0.07, 0.3, 0.014, 0.13, SIGNS[(v + i) % 6]).box(
      x,
      0.25,
      z + deep * 0.33 + 0.016,
      0.2,
      0.04,
      0.006,
      SIGNS[(v + i + 3) % 6],
      0.8,
    );
  }
  if (n > 5) {
    // Cinema on the roof, cars on decks beside the second anchor.
    store(p, m * gw * 0.22, z - deep * 0.2, gw * 0.4, deep * 0.42, 0.82, hue3, '#3f474f');
    const [x, w] = [m * -(L - 0.9), 1.35];
    for (let f = 0; f < 3; f++) {
      k.box(x, 0.02 + f * 0.2, L - 1.15, w, 0.03, 1.6, '#c9cbc4');
      for (const s of [-1, 1]) k.box(x + (s * w) / 2, 0.05 + f * 0.2, L - 1.15, 0.012, 0.06, 1.6, STEEL);
      for (const a of [-1, 1])
        for (const b of [-1, 0, 1]) k.box(x + a * 0.6, 0.02, L - 1.15 + b * 0.7, 0.05, 0.42, 0.05, '#b0a999');
      // Marked places: a deck fills up with those who come, not with cars that nobody ever drives.
      for (let i = 0; i < 7; i++)
        for (const a of [-0.42, 0.42])
          k.box(x - 0.6 + i * 0.2, 0.051 + f * 0.2, L - 1.15 + a, 0.01, 0.002, 0.34, '#f3f4f2');
    }
  }
  totem(p, m * (L - 0.2), L - 0.18, 1.1, hue);
  p.row(-L + 0.3, L - 0.06, L - 0.3, L - 0.06, n * 2, 1.1);
  for (let i = 0; i < n; i++) p.lamp(-L + 0.7 + (i * (n - 1.4)) / (n - 1), z + deep / 2 + 0.4);
  k.bench(-0.6, z + deep / 2 + 0.3).bench(0.6, z + deep / 2 + 0.3);
  for (let i = 0; i < Math.floor(n / 2); i++) p.truck(-L + 0.5 + i * 0.4, -L + 0.18, Math.PI / 2);
}

// --- Factories ----------------------------------------------------------------------------------
function factory(p: Plot) {
  const { L, n, v, k } = p,
    m = v % 2 ? 1 : -1,
    kind = Math.floor(v / 2) % 3,
    wall = p.pick(['#8d99a0', '#a84c3c', '#eef1f4', '#cfcdc4']),
    band = SIGNS[v % 6];
  p.ground('#c3bfb2')
    .flat(0, L * 0.54, n - 0.2, L * 0.71, ASPH)
    .fence(0.13, '#8b979d', [m * L * 0.45, 0.5]);
  const hw = n * 0.56,
    hd = n * 0.44,
    hx = m * -(L - 0.22 - hw / 2),
    hz = -L + 0.22 + hd / 2;
  if (kind === 0) p.works(hx, hz, hw, 0.36, hd, wall);
  else if (kind === 1) {
    // Warehouses with loading docks.
    k.box(hx, 0.02, hz, hw, 0.44, hd, '#eef1f4')
      .box(hx, 0.34, hz, hw + 0.012, 0.09, hd + 0.012, band)
      .rim(hx, 0.46, hz, hw, hd, STEEL);
    for (let i = 0; i < Math.floor(hw / 0.3); i++) {
      const x = hx - hw / 2 + 0.2 + i * 0.3;
      k.box(x, 0.05, hz + hd / 2 + 0.006, 0.17, 0.19, 0.014, '#4d5257').box(
        x,
        0.02,
        hz + hd / 2 + 0.03,
        0.18,
        0.035,
        0.05,
        '#e0a02c',
      );
      // On a small plot the staff park where the last docks would have theirs.
      if (p.r() < 0.55 && (n > 2 || x * m < -0.14)) p.truck(x, hz + hd / 2 + 0.36, 0);
    }
  } else {
    // Several halls side by side.
    const c = Math.max(2, n);
    for (let i = 0; i < c; i++)
      p.shed(hx - hw / 2 + ((i + 0.5) * hw) / c, hz, hw / c - 0.03, 0.3, hd, wall, i % 2 ? '#56636d' : '#5f6a4c');
  }
  // Offices by the gate.
  p.block(m * (L - 0.5), -L * 0.05, 0.62, 0.42, n > 3 ? 3 : 2, '#f1f6f7', '#7c868c', 0.21);
  k.box(m * (L - 0.5), 0.2, -L * 0.05 + 0.24, 0.3, 0.02, 0.12, band);
  // Tanks, a chimney, pipes between them.
  for (let i = 0; i < Math.min(4, n); i++)
    p.tank(
      m * (L - 0.32 - (i % 2) * 0.36),
      -L + 0.34 + Math.floor(i / 2) * 0.4,
      0.14,
      0.42 + (i % 2) * 0.12,
      '#eef1f2',
      band,
    );
  p.beam([m * (L - 0.5), 0.34, -L + 0.4], [hx + (m * hw) / 2, 0.34, -L + 0.4], 0.03, 0.03, STEEL);
  if (kind !== 1) p.stack(hx + m * hw * 0.32, -L + 0.36, 0.07, 1.15 + n * 0.12);
  // Yard: containers, pallets, lorries, the cars of the staff.
  for (let i = 0; i < n + 1; i++)
    for (let h = 0; h < 1 + ((v + i) % 3); h++)
      k.box(m * -(L - 0.32) + m * i * 0.17, 0.02 + h * 0.105, L * 0.42, 0.13, 0.1, 0.36, SIGNS[(v + i + h) % 6]);
  // Between the cars and the fence there is room to turn: whoever comes through the gate drives along the row.
  if (n < 3) p.truck(m * -0.145, L * 0.42, 0);
  else if (kind !== 1) for (let i = 0; i < Math.ceil(n / 2); i++) p.truck(m * (0.05 + i * 0.24), L - 1.03, 0);
  p.park(m * L * 0.38, L - 0.62, L * 0.8, 0.4);
  if (n > 3) p.works(m * L * 0.35, -L * 0.62, n * 0.16, 0.3, n * 0.26, '#cfcdc4');
  for (let i = 0; i < n; i++) p.lamp(-L + 0.4 + i, L * 0.18, 0.42);
}

/** Draws a zoned plot wider than one cell. `v`: draw of the building, plus six times its standing. */
export function parcel(k: Kit, type: string, lv: number, n: number, v: number): boolean {
  const p = new Plot(k, n, v % 6);
  if (type === 'res') lv === 1 ? manorHouse(p) : flats(p, lv);
  else if (type === 'com' || type === 'off') shops(p);
  else if (type === 'ind') factory(p);
  else return false;
  p.open();
  return true;
}
