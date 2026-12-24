/**
 * Car parks. The tarmac and the walls are drawn once; the cars are those of residents who really drove there, and each
 * one backs out or slides in when its owner does.
 */
import type { Plot } from './estates.ts';

/** A bay: place in the plot, height, and heading of the car. `out`: way to the aisle, along z. */
export interface Bay {
  x: number;
  y: number;
  z: number;
  out: 1 | -1;
}
const TAR = '#5a6066',
  PAINT = '#f1f2ee',
  LEVELS = 5,
  FLOOR = 0.17;
/** Four rows of eight, two aisles. */
const open: Bay[] = (
  [
    [-0.79, 1],
    [-0.17, -1],
    [0.13, 1],
    [0.75, -1],
  ] as const
)
  .flatMap(([z, out]) => Array.from({ length: 8 }, (_, i) => ({ x: -0.7 + i * 0.2, y: 0.03, z, out })))
  // One comes in through the front row on the left, and goes round to the second aisle on the right.
  .filter(({ x, z }) => !(z > 0.7 && x < -0.6) && !(Math.abs(z) < 0.2 && x > 0.6));
/** What shows of a building with floors: a row behind each parapet, and the roof. */
const stacked: Bay[] = Array.from({ length: LEVELS + 1 }, (_, f) =>
  ([1, -1] as const).flatMap((s) =>
    Array.from({ length: 7 }, (_, i) => ({ x: -0.6 + i * 0.2, y: 0.045 + f * FLOOR, z: s * 0.55, out: -s as 1 | -1 })),
  ),
).flat();
export const BAYS: Record<string, Bay[]> = { carpark: open, garage: stacked };
type P2 = [number, number];
/** Way from the street to a bay, in the plot: through the gate, along the aisles, in front of the bay. */
export function wayIn(type: string, b: Bay): P2[] {
  if (type === 'garage')
    return [
      [-0.86, 1.22],
      [-0.86, 0.5],
      [-0.86, -0.6],
    ];
  const l: P2[] = [
    [-0.7, 1.22],
    [-0.7, 0.44],
  ];
  if (b.z < 0) l.push([0.7, 0.44], [0.7, -0.48]);
  l.push([b.x, b.z < 0 ? -0.48 : 0.44]);
  return l;
}

/** Bays of a bus depot, on its own plot. Buses point to the left, and leave by the lane there. */
export const BUS_BAYS: [number, number][] = [
  [-0.26, 0.02],
  [-0.26, 0.64],
  [0.36, 0.02],
  [0.36, 0.64],
];
/** Open-air car park: marked bays, trees between the rows, a hedge, a pay station and a barrier. */
export function carpark(p: Plot) {
  const { k } = p;
  p.ground('#8aa863');
  p.flat(0, -0.02, 1.76, 1.84, TAR, 1);
  for (const { x, z } of open) {
    k.box(x - 0.1, 0.0275, z, 0.008, 0.002, 0.25, PAINT);
    if (x > 0.65) k.box(x + 0.1, 0.0275, z, 0.008, 0.002, 0.25, PAINT);
  }
  // The strip between the two middle rows, planted; and a hedge that keeps the bonnets out of the neighbours' garden.
  k.box(-0.1, 0.025, -0.02, 1.4, 0.02, 0.05, '#7d9c58');
  for (let i = 0; i < 4; i++) k.tree(-0.6 + i * 0.37, -0.02, p.r(0.95, 1.35), '#5f9f4f');
  k.box(0, 0.02, -0.955, 1.84, 0.07, 0.05, '#557f41').box(-0.94, 0.02, -0.02, 0.05, 0.07, 1.8, '#557f41');
  k.box(0.16, 0.02, 0.955, 1.36, 0.07, 0.05, '#557f41').box(0.94, 0.02, -0.02, 0.05, 0.07, 1.8, '#557f41');
  p.mouth(-0.7, 0.3, 0.55);
  // The barrier, up: it opens by itself.
  k.box(-0.52, 0.02, 0.9, 0.035, 0.1, 0.035, '#e0a02c')
    .box(-0.535, 0.1, 0.885, 0.012, 0.26, 0.012, '#f4f4f2')
    .box(-0.535, 0.2, 0.885, 0.013, 0.05, 0.013, '#d6433a');
  // Arrows on the aisles.
  for (const [z, s] of [
    [-0.48, 1],
    [0.44, -1],
  ] as const)
    for (const x of [-0.4, 0.4])
      k.box(x, 0.0275, z, 0.14, 0.002, 0.012, PAINT).box(x + s * 0.06, 0.0275, z, 0.03, 0.002, 0.036, PAINT, 0, 0.78);
  for (const x of [-0.45, 0.45])
    k.cyl(x, 0.02, 0.44, 0.009, 0.007, 0.46, '#59636a', 6)
      .box(x, 0.475, 0.44, 0.014, 0.01, 0.16, '#59636a')
      .box(x, 0.468, 0.51, 0.024, 0.008, 0.05, '#fff1c4', 1)
      .box(x, 0.468, 0.37, 0.024, 0.008, 0.05, '#fff1c4', 1);
  entrance(p, -0.46, 0.9);
}
/** The blue sign, the machine and the barrier. */
function entrance({ k }: Plot, x: number, z: number) {
  k.cyl(x, 0.02, z + 0.2, 0.008, 0.008, 0.3, '#8b979d', 5).box(x, 0.29, z + 0.2, 0.012, 0.13, 0.13, '#2b62b8', 0.5);
  // A letter on each face, so that it reads the right way round from both ends of the street.
  for (const s of [-1, 1])
    k.box(x + s * 0.007, 0.31, z + 0.2 + s * 0.025, 0.003, 0.09, 0.016, '#ffffff', 0.6)
      .box(x + s * 0.007, 0.38, z + 0.2, 0.003, 0.016, 0.05, '#ffffff', 0.6)
      .box(x + s * 0.007, 0.345, z + 0.2, 0.003, 0.016, 0.05, '#ffffff', 0.6)
      .box(x + s * 0.007, 0.35, z + 0.2 - s * 0.02, 0.003, 0.045, 0.014, '#ffffff', 0.6);
  k.box(x, 0.02, z - 0.02, 0.05, 0.13, 0.05, '#d8dde0').box(
    x - 0.026,
    0.09,
    z - 0.02,
    0.004,
    0.035,
    0.03,
    '#7fd0ff',
    0.8,
  );
}
/** Five open decks, a stair tower of glass, a ramp on the side and planters on the parapets. */
export function garage(p: Plot) {
  const { k } = p,
    skin = p.pick(['#e8e6df', '#d9cbb5', '#c9d2d6', '#d7b9a4']),
    trim = p.pick(['#3aa38a', '#d8703b', '#3b7a9e', '#c9a13b']);
  p.ground('#cfcdc4');
  for (let f = 0; f <= LEVELS; f++) {
    const y = 0.02 + f * FLOOR;
    k.box(0, y, 0, 1.5, 0.022, 1.44, f === LEVELS ? '#6b7278' : '#9aa0a2');
    // Parapets: solid bands with slits between them, wood or metal blades on the street.
    for (const s of [-1, 1]) {
      if (f) k.box(0, y, s * 0.72, 1.52, 0.055, 0.02, skin);
      if (f) k.box(s * 0.75, y, 0, 0.02, 0.055, 1.44, skin);
      if (f === LEVELS) continue;
      for (const x of [-0.7, -0.24, 0.24, 0.7]) k.box(x, y, s * 0.69, 0.045, FLOOR, 0.045, '#b9bdbd');
      // Strip lights under each ceiling.
      k.box(0, y + FLOOR - 0.012, s * 0.4, 1.2, 0.006, 0.014, '#fff3cf', 0.9);
    }
    if (f && f % 2) for (let i = 0; i < 5; i++) k.box(-0.56 + i * 0.28, y + 0.05, 0.725, 0.2, 0.03, 0.03, '#5f9048');
  }
  const top = 0.02 + LEVELS * FLOOR;
  for (const { x, y, z } of stacked) if (y > top) k.box(x - 0.1, top + 0.0225, z, 0.008, 0.002, 0.24, PAINT);
  for (let i = 0; i < 16; i++) k.box(-0.72 + i * 0.03, 0.2, 0.745, 0.008, top - 0.14, 0.012, trim);
  // Stairs and lift.
  k.box(0.72, 0.02, 0.72, 0.24, top + 0.2, 0.24, trim).box(0.72, 0.06, 0.843, 0.14, top + 0.08, 0.006, '#7fb0c4', 0.55);
  k.box(0.72, top + 0.22, 0.72, 0.28, 0.02, 0.28, '#59636a');
  // Ramp along the blind side.
  p.mouth(-0.86, 0.22, 0.6);
  for (let i = 0; i < 12; i++) k.box(-0.87, 0.02, 0.62 - i * 0.11, 0.2, 0.012 + (i * FLOOR) / 12, 0.112, '#8b9092');
  for (const x of [-0.45, 0.4])
    k.cyl(x, top, 0, 0.008, 0.007, 0.26, '#59636a', 5).box(x, top + 0.26, 0, 0.16, 0.008, 0.024, '#fff1c4', 1);
  entrance(p, -0.62, 0.74);
}
