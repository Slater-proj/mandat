/**
 * Places where people go out: cinema, bowling alley, laser maze, gymnasium, shooting range, football ground, mall. Their
 * halls stand under glass, so that one sees who is in there and what they do; see play.ts for all that moves.
 * Local coordinates, street towards +z. A cell is 14 m: somebody is 0.126 tall.
 */
import * as T from 'three';
import { rect } from './carve.ts';
import type { Plot } from './estates.ts';
import { rod, slab } from './forge.ts';
import { Mason, sides } from './masonry.ts';
import type { Kit } from './models.ts';

/** Indoors: a hair of light keeps snow and grime off a floor, and lamps are on in the evening. */
export const IN = 0.12;
const STEEL = '#8b989f',
  DARK = '#2b3036',
  WHITE = '#eef1f2';

// --- Signs --------------------------------------------------------------------------------------
/** Letters of the signs, five dots wide and seven high, one number a row. */
const FONT: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14],
  J: [7, 2, 2, 2, 2, 18, 12],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 27, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  0: [14, 17, 19, 21, 25, 17, 14],
  1: [4, 12, 4, 4, 4, 4, 14],
  2: [14, 17, 1, 6, 8, 16, 31],
  '-': [0, 0, 0, 31, 0, 0, 0],
};
/** Whatever draws boxes: the kit of the services, or a shop that turns them round a corner. */
interface Pen {
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: string, glow?: number): unknown;
}
/** Writes `text` facing the street, centred on `x`. `h`: height of a letter. `down`: one letter under the other. */
export function letters(
  k: Pen,
  text: string,
  x: number,
  y: number,
  z: number,
  h: number,
  c: string,
  glow = 0.9,
  down = false,
) {
  const u = h / 7,
    wide = down ? 0 : (text.length * 6 - 1) * u;
  for (const [n, l] of [...text].entries()) {
    const X = down ? x - 2.5 * u : x - wide / 2 + n * 6 * u,
      Y = down ? y - n * 8.4 * u : y;
    (FONT[l] ?? []).forEach((row, j) => {
      // Dots that touch make one bar.
      for (let i = 0; i < 5; i++) {
        if (!(row & (16 >> i))) continue;
        let m = 1;
        while (i + m < 5 && row & (16 >> (i + m))) m++;
        k.box(X + (i + m / 2) * u, Y + (6 - j) * u, z, m * u * 1.02, u * 1.02, u * 0.9, c, glow);
        i += m;
      }
    });
  }
}

// --- Halls under glass --------------------------------------------------------------------------
/** A box one looks into: middle, half sizes, height of the walls. */
export interface Hall {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
}
export const HALLS = {
  bowling: { x: 0, z: -0.26, w: 0.88, d: 0.64, h: 0.34 },
  arcade: { x: 0, z: -0.24, w: 0.88, d: 0.64, h: 0.32 },
  gym: { x: 0, z: -0.24, w: 0.88, d: 0.66, h: 0.44 },
  cinema: { x: 0, z: 0.3, w: 0.62, d: 0.18, h: 0.3 },
  mall: { x: 0, z: -0.88, w: 1.72, d: 0.26, h: 0.46 },
} as const satisfies Record<string, Hall>;
/** Floor, low walls, posts, frame of the roof. The panes are drawn apart: they let light through. */
function shell(k: Kit, H: Hall, floor: string, wall: string, frame: string, door = 0.24, bays = 5) {
  const { x, z, w, d, h } = H,
    low = 0.075;
  k.box(x, 0.02, z, w * 2, 0.012, d * 2, floor, IN);
  // A plinth of masonry, then glass between the posts.
  for (const s of [-1, 1]) {
    k.box(x + s * w, 0.02, z, 0.03, low, d * 2 + 0.03, wall);
    k.box(x + s * w, 0.02 + low, z, 0.036, 0.008, d * 2 + 0.036, frame);
  }
  k.box(x, 0.02, z - d, w * 2, low, 0.03, wall).box(x, 0.02 + low, z - d, w * 2, 0.008, 0.036, frame);
  for (const s of [-1, 1]) {
    const l = w - door / 2;
    k.box(x + s * (door / 2 + l / 2), 0.02, z + d, l, low, 0.03, wall);
    k.box(x + s * (door / 2 + l / 2), 0.02 + low, z + d, l, 0.008, 0.036, frame);
    // Door frame, with its two leaves open.
    k.box(x + s * (door / 2), 0.02, z + d, 0.014, 0.2, 0.034, frame);
    k.box(x + s * (door / 2 - 0.004), 0.03, z + d + 0.045, 0.004, 0.165, 0.075, '#bfd6de');
  }
  k.box(x, 0.215, z + d, door + 0.014, 0.012, 0.034, frame);
  for (let i = 0; i <= bays; i++) {
    const X = x - w + (i / bays) * w * 2;
    for (const s of [-1, 1]) if (s < 0 || Math.abs(X - x) > door / 2) k.box(X, 0.02, z + s * d, 0.014, h, 0.014, frame);
    // Trusses: a rafter, its tie, what holds them apart.
    k.box(X, 0.02 + h, z, 0.012, 0.012, d * 2, frame).box(X, h - 0.022, z, 0.006, 0.006, d * 2 - 0.03, frame);
    for (let j = 1; j < 8; j++) k.box(X, h - 0.018, z - d + (j / 8) * d * 2, 0.004, 0.04, 0.004, frame);
  }
  const rows = Math.round(d / 0.16);
  for (let i = 0; i <= rows; i++) k.box(x, 0.034 + h, z - d + (i / rows) * d * 2, w * 2 + 0.03, 0.006, 0.007, frame);
  for (const s of [-1, 1]) {
    k.box(x, 0.012 + h, z + s * d, w * 2 + 0.03, 0.026, 0.026, frame);
    for (let i = 0; i <= 4; i++) k.box(x + s * w, 0.02, z - d + (i / 4) * d * 2, 0.014, h, 0.014, frame);
    k.box(x + s * w, 0.012 + h, z, 0.026, 0.026, d * 2, frame);
  }
}
/** The panes of a hall: walls and roof, one sheet each. */
export function panes(H: Hall): T.BufferGeometry {
  const { x, z, w, d, h } = H,
    p: number[] = [],
    quad = (a: number[], b: number[], c: number[], e: number[]) => p.push(...a, ...b, ...c, ...a, ...c, ...e),
    [l, r, n, f, y, t] = [x - w, x + w, z - d, z + d, 0.1, 0.02 + h];
  quad([l, t, n], [l, t, f], [r, t, f], [r, t, n]);
  quad([l, y, f], [r, y, f], [r, t, f], [l, t, f]);
  quad([l, y, n], [r, y, n], [r, t, n], [l, t, n]);
  quad([l, y, n], [l, y, f], [l, t, f], [l, t, n]);
  quad([r, y, n], [r, y, f], [r, t, f], [r, t, n]);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}
/** A bench with a back, seat towards +z before it is turned. */
const seat = (p: Plot, x: number, z: number, ry: number, long: number, c: string) =>
  p.put(x, z, ry, () => {
    p.k.box(0, 0.052, 0, long, 0.008, 0.036, c, IN).box(0, 0.06, -0.019, long, 0.032, 0.006, c, IN);
    for (const s of [-1, 1]) p.k.box(s * (long / 2 - 0.012), 0.032, 0, 0.006, 0.02, 0.03, DARK);
  });
/** A counter with its till and what is sold on the shelves behind. */
const counter = (p: Plot, x: number, z: number, ry: number, long: number, c: string) =>
  p.put(x, z, ry, () => {
    const { k } = p;
    k.box(0, 0.03, 0, long, 0.07, 0.045, c, IN).box(0, 0.1, 0, long + 0.012, 0.006, 0.056, '#efe6d2', IN);
    k.box(long * 0.3, 0.106, 0, 0.026, 0.02, 0.02, DARK).box(0, 0.03, -0.115, long, 0.17, 0.02, '#4a4038', IN);
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < Math.round(long / 0.03); i++)
        k.box(
          -long / 2 + 0.018 + i * 0.03,
          0.055 + j * 0.046,
          -0.1,
          0.014,
          0.022 + ((i * 7 + j) % 3) * 0.004,
          0.012,
          ['#d8433b', '#e8a321', '#2f7d57', '#3b7a9e', '#f3ead6', '#c23a6b'][(i * 5 + j * 2) % 6],
          0.3,
        );
  });
/**
 * Way down to the car park under the building: walls that rise towards the hall, a planted roof over the ramp, a barrier
 * and its ticket machine. `z`: where the hall begins behind it.
 */
function underground(p: Plot, x: number, z: number) {
  const { k } = p,
    w = 0.2,
    long = 0.3,
    end = z + long,
    // Edge of the roof: past it, the ramp is in the open between two low walls.
    lip = z + 0.17,
    c = '#c6c2b7';
  for (const s of [-1, 1]) {
    const X = x + s * (w / 2 + 0.011),
      top: [number, number][] = [
        [z, 0.2],
        [lip, 0.2],
        [end, 0.062],
      ];
    slab(k, [[z, 0.02], ...top, [end, 0.02]], 0.022, c, X, 0);
    // Handrail along the slope, on three posts.
    const rail = top.slice(1).map(([Z, y]) => [X, y + 0.045, Z] as const);
    rod(k, rail[0], rail[1], 0.0032, STEEL);
    for (const t of [0.06, 0.5, 0.94]) {
      const Z = lip + (end - lip) * t,
        y = 0.2 - 0.138 * t;
      rod(k, [X, y - 0.004, Z], [X, y + 0.045, Z], 0.0026, STEEL);
    }
  }
  // Roof: a slab, its coping, a bed of plants.
  k.box(x, 0.19, (z + lip) / 2, w + 0.066, 0.02, lip - z + 0.02, c);
  k.box(x, 0.21, (z + lip) / 2, w + 0.03, 0.006, lip - z - 0.016, '#7fb060');
  for (let i = 0; i < 3; i++)
    k.tree(x + (i - 1) * 0.07, (z + lip) / 2 + (i % 2 ? 0.02 : -0.015), 0.2, '#5b8f4a', 0.212);
  // The slope is lost to sight: each stretch of it is darker than the one before.
  for (const [i, q] of ['#565b60', '#474c51', '#383c41', '#2a2d31', '#1f2225'].entries())
    k.box(x, 0.0275, end - (i + 0.5) * (long / 5), w, 0.002, long / 5, q);
  k.box(x, 0.024, z + 0.006, w, 0.166, 0.01, '#15181b');
  // Two lamps on the walls, a height bar in black and yellow hanging from the edge of the roof.
  for (const s of [-1, 1]) k.box(x + s * (w / 2 - 0.003), 0.14, z + 0.09, 0.005, 0.012, 0.05, '#ffe7b0', 0.8);
  for (const s of [-1, 1])
    rod(k, [x + s * 0.07, 0.192, lip + 0.006], [x + s * 0.07, 0.165, lip + 0.006], 0.0014, STEEL);
  for (let i = 0; i < 8; i++)
    k.box(x + (i - 3.5) * 0.024, 0.157, lip + 0.006, 0.024, 0.01, 0.008, i % 2 ? '#24272b' : '#f0b429');
  // Barrier up, and the machine that gives the tickets.
  const [bx, bz] = [x + w / 2 + 0.045, end + 0.045];
  k.box(bx, 0.02, bz, 0.026, 0.006, 0.03, '#8b9096').box(bx, 0.026, bz, 0.02, 0.068, 0.024, '#e8a321');
  k.box(bx, 0.094, bz, 0.024, 0.005, 0.028, '#24272b');
  for (let i = 0; i < 6; i++)
    rod(
      k,
      [bx - 0.013, 0.08 + i * 0.026, bz],
      [bx - 0.013, 0.106 + i * 0.026, bz],
      0.0032,
      i % 2 ? '#d8433b' : '#f4f5f5',
    );
  k.box(bx, 0.02, bz + 0.05, 0.018, 0.06, 0.016, '#2f3b46').box(
    bx - 0.0095,
    0.06,
    bz + 0.05,
    0.001,
    0.012,
    0.01,
    '#9fd8ff',
    0.8,
  );
  // The blue sign with its P, on the edge of the roof.
  k.box(x, 0.216, lip - 0.004, 0.075, 0.075, 0.008, '#2a62b0', 0.25);
  letters(k, 'P', x, 0.23, lip + 0.004, 0.046, '#ffffff', 0.8);
  p.mouth(x, w - 0.02, end);
}
/** Paving in front of a hall: slabs, bicycle racks, tubs, a bin. */
function forecourt(p: Plot, z: number, d: number, c = '#cfcdc4') {
  const { k, L } = p;
  p.flat(0, z, L * 2 - 0.1, d, c, 1);
  for (const s of [-1, 1]) {
    k.cyl(s * 0.42, 0.027, z + d / 2 - 0.09, 0.04, 0.046, 0.045, '#8d8579', 16);
    k.tree(s * 0.42, z + d / 2 - 0.09, 0.62, '#5b8f4a', 0.05);
    p.lamp(s > 0 ? L - 0.12 : -0.56, z + d / 2 - 0.08, 0.32);
  }
  underground(p, -0.76, z - d / 2 + 0.01);
  for (let i = 0; i < 5; i++) {
    const x = 0.2 + i * 0.04;
    k.box(x, 0.027, z - d / 2 + 0.1, 0.004, 0.05, 0.004, STEEL)
      .box(x, 0.027, z - d / 2 + 0.15, 0.004, 0.05, 0.004, STEEL)
      .box(x, 0.075, z - d / 2 + 0.125, 0.004, 0.004, 0.054, STEEL);
  }
}

// --- Bowling ------------------------------------------------------------------------------------
/** Six lanes along x: the foul line, the head pin, and the line of each of them. */
export const ALLEY = { n: 6, foul: 0.34, pins: -0.66, z: (j: number) => -0.78 + j * 0.142, y: 0.036 };
/** Where the ten pins of a lane stand, from the head pin. */
export const RACK: [number, number][] = [0, 1, 2, 3].flatMap((r) =>
  Array.from({ length: r + 1 }, (_, i) => [-r * 0.0135, (i - r / 2) * 0.0155] as [number, number]),
);
/** A pin 38 cm high, neck and stripes. */
export function pin(k: Kit, s = 1) {
  // The giant one of the pylon is seen from much closer.
  const round = s > 4 ? 44 : 14,
    prof: [number, number][] = [
      [0.0001, 0],
      [0.0022, 0],
      [0.0036, 0.006],
      [0.0042, 0.0105],
      [0.0034, 0.0155],
      [0.0019, 0.0195],
      [0.0018, 0.021],
      [0.0024, 0.0243],
      [0.0016, 0.0265],
      [0.0001, 0.0271],
    ],
    g = new T.LatheGeometry(
      prof.map(([r, y]) => new T.Vector2(r * s, y * s)),
      round,
    );
  g.userData.round = true;
  k.add(g, '#fbfaf6', IN);
  for (const y of [0.0183, 0.0212]) k.cyl(0, y * s, 0, 0.0024 * s, 0.0022 * s, 0.0012 * s, '#c4302b', round, IN);
}
function bowling(p: Plot) {
  const { k, v } = p,
    c = p.pick(['#c4302b', '#2a6f97', '#7a3f8c', '#d9822b']);
  p.ground('#c9c4b6');
  shell(k, HALLS.bowling, '#9a8468', '#e9e3d6', '#4d565c');
  const { foul, pins } = ALLEY,
    mid = (foul + pins) / 2 - 0.03,
    long = foul - pins + 0.12;
  // Approach, then lanes between their gutters.
  k.box(foul + 0.11, 0.03, -0.425, 0.22, 0.005, 0.86, '#d8b27c', IN);
  for (let j = 0; j < ALLEY.n; j++) {
    const z = ALLEY.z(j);
    k.box(mid, 0.03, z, long, 0.006, 0.075, j % 2 ? '#e6c48c' : '#dfbb80', 0.2);
    for (const s of [-1, 1]) {
      k.box(mid, 0.0295, z + s * 0.045, long, 0.003, 0.013, '#3a4147', IN);
      k.box(mid, 0.03, z + s * 0.0535, long, 0.008, 0.004, '#b98a5a', IN);
    }
    k.box(foul, 0.0362, z, 0.005, 0.0004, 0.075, DARK, IN);
    // Arrows and dots one aims with.
    for (let i = -2; i <= 2; i++)
      k.box(foul - 0.3 + Math.abs(i) * 0.02, 0.0362, z + i * 0.013, 0.014, 0.0004, 0.004, '#7a4a2a', IN);
    // Curtain above the pins, with its light.
    k.box(pins - 0.055, 0.09, z, 0.02, 0.1, 0.134, j % 2 ? c : WHITE, 0.35).box(
      pins + 0.012,
      0.086,
      z,
      0.004,
      0.004,
      0.07,
      '#fff3cf',
      1,
    );
    // Ball return, one for two lanes, and the balls that wait.
    if (j % 2) continue;
    const m = z + 0.071;
    k.box(foul + 0.16, 0.035, m, 0.12, 0.03, 0.03, DARK, IN).box(
      foul + 0.16,
      0.065,
      m,
      0.13,
      0.004,
      0.038,
      '#aab4b9',
      IN,
    );
    for (let i = 0; i < 6; i++) {
      const g = new T.SphereGeometry(0.0078, 12, 8);
      g.translate(foul + 0.112 + (i % 3) * 0.018 + (i > 2 ? 0.05 : 0), 0.076, m + (i % 2 ? 0.008 : -0.008));
      k.add(g, ['#2a6f97', '#c4302b', '#2f7d57', '#7a3f8c', '#e8a321', '#23272b'][i], IN);
    }
    // Score screens, hung from the roof.
    k.box(foul - 0.02, 0.232, m, 0.008, 0.05, 0.1, DARK).box(
      foul - 0.0155,
      0.236,
      m,
      0.002,
      0.042,
      0.092,
      '#7fd0ea',
      0.95,
    );
  }
  for (let j = 0; j < 3; j++) seat(p, foul + 0.29, -0.71 + j * 0.284, -Math.PI / 2, 0.2, c);
  counter(p, 0.3, 0.16, Math.PI, 0.44, c);
  // Tables where one waits for a lane.
  for (const x of [-0.72, -0.5, -0.28]) {
    k.cyl(x, 0.032, 0.18, 0.0045, 0.0045, 0.056, DARK, 8, IN).cyl(
      x,
      0.088,
      0.18,
      0.036,
      0.036,
      0.004,
      '#efe6d2',
      20,
      IN,
    );
    k.cyl(x + 0.01, 0.092, 0.17, 0.004, 0.0036, 0.013, '#e8a321', 10, 0.3).cyl(
      x - 0.012,
      0.092,
      0.188,
      0.004,
      0.0036,
      0.013,
      '#c4302b',
      10,
      0.3,
    );
  }
  forecourt(p, 0.68, 0.56);
  // A pin taller than a house: one finds the place from the other end of the avenue.
  k.cyl(0.72, 0.027, 0.62, 0.11, 0.1, 0.04, '#8d8579', 20);
  p.put(0.72, 0.62, 0, () => pin(k, 21), 1, 0.06);
  k.box(-0.14, 0.352, HALLS.bowling.z + HALLS.bowling.d + 0.01, 0.92, 0.135, 0.02, DARK);
  letters(k, 'BOWLING', -0.14, 0.372, HALLS.bowling.z + HALLS.bowling.d + 0.024, 0.09, v % 2 ? '#ffd24a' : '#ff7a6a');
}

// --- Laser maze and arcade ----------------------------------------------------------------------
/** Corridors of the maze, across and along: players only turn where two of them meet. */
export const MAZE = { x: [0.12, 0.35, 0.58, 0.79], z: [-0.79, -0.5, -0.21, 0.08] };
/** The machines, and which way one looks at them. */
export const CABINETS: [number, number, number][] = [
  ...Array.from({ length: 7 }, (_, i) => [-0.8 + i * 0.105, -0.8, 0] as [number, number, number]),
  ...Array.from({ length: 6 }, (_, i) => [-0.74 + i * 0.105, -0.4, Math.PI] as [number, number, number]),
  ...Array.from({ length: 6 }, (_, i) => [-0.74 + i * 0.105, -0.34, 0] as [number, number, number]),
];
const NEON = ['#ff4fa0', '#4fd8ff', '#9dff5a', '#ffd24a', '#b07aff'];
function arcade(p: Plot) {
  const { k, v } = p;
  p.ground('#b9b4a8');
  shell(k, HALLS.arcade, '#2d2b3d', '#3a3550', '#23202e');
  // Carpet with its confetti.
  for (let i = 0; i < 60; i++)
    k.box(p.r(-0.84, -0.06), 0.0322, p.r(-0.7, 0.34), 0.02, 0.0004, 0.005, NEON[i % 5], 0.5, p.r(0, 3));
  CABINETS.forEach(([x, z, a], i) => {
    p.put(x, z, a, () => {
      const c = ['#c4302b', '#2a6f97', '#e8a321', '#2f7d57', '#7a3f8c'][(i * 3 + v) % 5];
      k.box(0, 0.032, 0, 0.056, 0.055, 0.046, c, IN).box(0, 0.032, -0.014, 0.056, 0.125, 0.02, c, IN);
      // Panel with its stick and buttons, title above the screen. The screen itself is drawn by play.ts.
      k.box(0, 0.087, 0.016, 0.054, 0.004, 0.022, DARK, IN).box(
        -0.012,
        0.09,
        0.016,
        0.003,
        0.008,
        0.003,
        '#ff5a4a',
        0.8,
      );
      for (let b = 0; b < 3; b++) k.box(0.004 + b * 0.008, 0.091, 0.016, 0.004, 0.002, 0.004, NEON[(b + i) % 5], 0.9);
      k.box(0, 0.143, 0.002, 0.056, 0.018, 0.022, c, IN).box(
        0,
        0.1465,
        0.0135,
        0.048,
        0.011,
        0.001,
        NEON[(i + v) % 5],
        1,
      );
    });
  });
  // Air hockey, two tables.
  for (const x of [-0.62, -0.3]) {
    k.box(x, 0.032, 0.03, 0.17, 0.05, 0.085, '#2a3a5a', IN).box(x, 0.082, 0.03, 0.16, 0.002, 0.074, '#dff4ff', 0.75);
    k.box(x, 0.0842, 0.03, 0.002, 0.0004, 0.074, '#c4302b', 0.5);
    for (const s of [-1, 1]) {
      k.box(x, 0.082, 0.03 + s * 0.04, 0.17, 0.007, 0.005, '#c4302b', IN).box(
        x + s * 0.083,
        0.082,
        0.03,
        0.005,
        0.007,
        0.085,
        '#c4302b',
        IN,
      );
    }
  }
  counter(p, -0.62, 0.3, 0, 0.36, '#7a3f8c');
  // The maze: dark blocks, a line of light at the top and at the foot of each.
  k.box(-0.0, 0.03, -0.355, 0.02, 0.2, 1.0, '#1d1a28', IN);
  const { x: X, z: Z } = MAZE;
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      const x = (X[i] + X[i + 1]) / 2,
        z = (Z[j] + Z[j + 1]) / 2,
        c = NEON[(i * 2 + j + v) % 5],
        w = 0.125,
        d = 0.185;
      // Some have a corner missing: one hides there.
      k.box(x, 0.032, z, w, (i + j) % 2 ? 0.15 : 0.085, d, '#24203a', IN);
      const h = 0.032 + ((i + j) % 2 ? 0.15 : 0.085);
      for (const s of [-1, 1]) {
        k.box(x, h, z + (s * d) / 2, w, 0.004, 0.004, c, 1).box(x + (s * w) / 2, h, z, 0.004, 0.004, d, c, 1);
        k.box(x, 0.034, z + s * (d / 2 + 0.001), w, 0.004, 0.002, c, 0.9);
      }
    }
  forecourt(p, 0.69, 0.54, '#b0a999');
  const f = HALLS.arcade.z + HALLS.arcade.d;
  k.box(0, 0.332, f + 0.01, 1.76, 0.14, 0.02, '#1d1a28');
  letters(k, 'LASER', 0.42, 0.356, f + 0.024, 0.09, NEON[(v + 1) % 5]);
  letters(k, 'ARCADE', -0.4, 0.356, f + 0.024, 0.09, NEON[v % 5]);
  for (const y of [0.336, 0.464]) k.box(0, y, f + 0.021, 1.72, 0.005, 0.004, NEON[(v + 2) % 5], 1);
}

// --- Gymnasium ----------------------------------------------------------------------------------
/** The court, the row of treadmills, the wall one climbs. */
export const COURT = { x: 0.2, z: -0.33, w: 0.58, d: 0.4 };
export const BELTS: [number, number][] = Array.from(
  { length: 5 },
  (_, i) => [-0.62, -0.02 + i * 0.082] as [number, number],
);
export const CLIMB = { x: -0.62, z: -0.83, w: 0.36, h: 0.4 };
function gym(p: Plot) {
  const { k, v } = p,
    c = p.pick(['#c4562b', '#2a6f97', '#3f7d57', '#b88a2b']);
  p.ground('#c9c4b6');
  shell(k, HALLS.gym, '#b9b2a2', '#d9d2c2', '#5d666c', 0.24, 6);
  const { x, z, w, d } = COURT,
    line = (X: number, Z: number, a: number, b: number) => k.box(X, 0.0364, Z, a, 0.0004, b, '#ffffff', 0.2);
  k.box(x, 0.031, z, w * 2 + 0.1, 0.005, d * 2 + 0.1, '#d8a566', IN);
  // Boards of the floor.
  for (let i = 0; i < 9; i++) k.box(x, 0.0361, z - d - 0.04 + i * 0.105, w * 2 + 0.1, 0.0002, 0.05, '#e0b074', IN);
  for (const s of [-1, 1]) {
    line(x, z + s * d, w * 2, 0.006);
    line(x + s * w, z, 0.006, d * 2);
    k.box(x + s * (w - 0.1), 0.0362, z, 0.2, 0.0003, 0.17, c, IN);
    line(x + s * (w - 0.2), z, 0.006, 0.17);
    // Basket: post behind the line, board, ring, net.
    k.box(x + s * (w + 0.045), 0.03, z, 0.014, 0.25, 0.014, DARK).box(
      x + s * (w - 0.005),
      0.255,
      z,
      0.1,
      0.01,
      0.01,
      DARK,
    );
    k.box(x + s * (w - 0.055), 0.222, z, 0.004, 0.075, 0.128, WHITE, IN);
    k.box(x + s * (w - 0.0575), 0.232, z, 0.001, 0.03, 0.042, '#c4302b', IN);
    const ring = new T.TorusGeometry(0.0165, 0.0018, 6, 18);
    ring.rotateX(Math.PI / 2);
    ring.translate(x + s * (w - 0.076), 0.232, z);
    k.add(ring, '#e2683c');
    k.add(
      new T.CylinderGeometry(0.0155, 0.01, 0.026, 12, 1, true).translate(x + s * (w - 0.076), 0.219, z),
      '#f4f5f5',
      IN,
    );
  }
  line(x, z, 0.006, d * 2);
  const ring = new T.RingGeometry(0.075, 0.081, 32);
  ring.rotateX(-Math.PI / 2);
  ring.translate(x, 0.0366, z);
  k.add(ring, '#ffffff', 0.2);
  // Climbing wall: leaning panels, holds of every colour.
  k.box(CLIMB.x, 0.03, CLIMB.z - 0.03, CLIMB.w + 0.06, CLIMB.h, 0.05, '#8d8579', IN);
  for (let i = 0; i < 4; i++)
    k.box(
      CLIMB.x - CLIMB.w / 2 + (i + 0.5) * (CLIMB.w / 4),
      0.03,
      CLIMB.z,
      CLIMB.w / 4 - 0.004,
      CLIMB.h - 0.02,
      0.014,
      i % 2 ? '#cfc6b2' : '#b7a98c',
      IN,
    );
  for (let i = 0; i < 54; i++)
    k.box(
      CLIMB.x + p.r(-0.47, 0.47) * CLIMB.w,
      0.05 + p.r(0, 0.9) * (CLIMB.h - 0.05),
      CLIMB.z + 0.01,
      0.009,
      0.006,
      0.008,
      ['#d8433b', '#3b7a9e', '#e8c040', '#2f9d57', '#c23a6b'][i % 5],
      IN,
      p.r(0, 1),
    );
  k.box(CLIMB.x, 0.032, CLIMB.z + 0.1, CLIMB.w + 0.04, 0.016, 0.17, '#2a6f97', IN);
  // Treadmills by the window: belt, rails, screen.
  for (const [X, Z] of BELTS) {
    k.box(X, 0.032, Z, 0.14, 0.01, 0.05, '#4d565c', IN).box(X, 0.042, Z, 0.12, 0.001, 0.036, '#23272b', IN);
    for (const s of [-1, 1])
      k.box(X - 0.058, 0.04, Z + s * 0.024, 0.006, 0.075, 0.004, STEEL).box(
        X - 0.035,
        0.092,
        Z + s * 0.024,
        0.05,
        0.004,
        0.004,
        STEEL,
      );
    k.box(X - 0.06, 0.112, Z, 0.006, 0.022, 0.046, DARK).box(X - 0.0565, 0.115, Z, 0.001, 0.016, 0.038, '#7fd0ea', 0.9);
  }
  // Terraces for whoever came to watch.
  for (let i = 0; i < 2; i++)
    k.box(x, 0.032, z + d + 0.14 + i * 0.05, 1.0, 0.024 + i * 0.026, 0.05, i ? c : '#d9d2c2', IN);
  forecourt(p, 0.7, 0.52);
  const f = HALLS.gym.z + HALLS.gym.d;
  k.box(0, 0.452, f + 0.01, 0.94, 0.125, 0.02, c);
  letters(k, 'GYMNASE', 0, 0.47, f + 0.024, 0.09, '#ffffff', 0.8);
  void v;
}

// --- Cinema -------------------------------------------------------------------------------------
/** The line in front of the box office, between its ropes: it folds twice. Newest at the far end. */
export function queueAt(i: number): { x: number; z: number; a: number } | null {
  const row = Math.floor(i / 9),
    n = i % 9;
  if (row > 2) return null;
  const right = row % 2 === 1;
  return {
    x: right ? -0.74 + n * 0.075 : -0.14 - n * 0.075,
    z: 0.59 + row * 0.088,
    a: right ? -Math.PI / 2 : Math.PI / 2,
  };
}
/** Showcases of the façade, whose posters change with the film. */
export const POSTERS: [number, number][] = [
  [-0.78, 0.13],
  [0.78, 0.13],
];
function cinema(p: Plot) {
  const { k, v } = p,
    brick = p.pick(['#a5573f', '#8a4a3a', '#d9cbb0', '#6b5a72']),
    trim = '#f3ead6',
    gold = '#d9b04a';
  p.ground('#c3bfb2');
  // Three rooms side by side, the largest in the middle, each with its own height.
  for (const [x, w, h, d] of [
    [-0.6, 0.56, 0.5, 0.88],
    [0, 0.66, 0.66, 0.96],
    [0.6, 0.56, 0.44, 0.88],
  ]) {
    const z = 0.1 - d / 2;
    k.box(x, 0.02, z, w, h, d, brick).box(x, 0.02 + h, z, w + 0.026, 0.022, d + 0.026, trim);
    k.box(x, 0.02, z, w + 0.012, 0.05, d + 0.012, '#8d8579');
    // Blind walls: pilasters and a band of stone, no windows.
    for (let i = 0; i <= 4; i++)
      for (const s of [-1, 1])
        k.box(x + s * (w / 2 + 0.004), 0.07, z - d / 2 + 0.04 + (i / 4) * (d - 0.08), 0.012, h - 0.06, 0.03, trim);
    k.vent(x - w * 0.2, 0.042 + h, z - d * 0.22).vent(x + w * 0.18, 0.042 + h, z + d * 0.1);
    k.box(x, 0.042 + h, z - d * 0.36, 0.2, 0.05, 0.12, '#aab2b6');
  }
  // Front of the large room: a fan of stone ribs, lit from below.
  for (let i = 0; i < 9; i++) {
    const u = i - 4;
    k.box(u * 0.07, 0.36, 0.112, 0.022, 0.42 - Math.abs(u) * 0.045, 0.024, i % 2 ? trim : gold, i % 2 ? 0 : 0.35);
  }
  for (const s of [-1, 1]) {
    k.box(s * 0.78, 0.075, 0.108, 0.17, 0.25, 0.016, DARK).box(s * 0.78, 0.335, 0.116, 0.18, 0.012, 0.03, gold, 0.6);
    // Way out of the small rooms.
    k.box(s * 0.62, 0.02, 0.106, 0.09, 0.16, 0.012, '#4a4038');
  }
  // Foyer under glass: carpet, popcorn, box office.
  shell(k, HALLS.cinema, '#8a2f38', '#e9e0cc', gold, 0.2, 6);
  counter(p, 0.34, 0.24, 0, 0.32, '#c4302b');
  k.box(0.24, 0.106, 0.25, 0.034, 0.05, 0.026, '#ffe9a8', 0.8).box(0.24, 0.156, 0.25, 0.038, 0.008, 0.03, '#c4302b');
  counter(p, -0.36, 0.24, 0, 0.26, '#4a4038');
  for (const s of [-1, 1])
    k.box(s * 0.09, 0.03, 0.125, 0.07, 0.15, 0.01, '#5a2a30', IN).box(
      s * 0.09,
      0.184,
      0.129,
      0.05,
      0.012,
      0.004,
      '#ffe08a',
      1,
    );
  // The canopy over the pavement, its white board, and the sign one reads from both ends of the street.
  k.box(0, 0.322, 0.56, 1.12, 0.05, 0.2, trim).box(0, 0.318, 0.56, 1.13, 0.006, 0.21, gold, 0.5);
  k.box(0, 0.372, 0.6, 0.9, 0.09, 0.05, '#fffbe8', 0.75)
    .box(0, 0.366, 0.6, 0.93, 0.006, 0.06, DARK)
    .box(0, 0.462, 0.6, 0.93, 0.006, 0.06, DARK);
  letters(k, 'EN CE MOMENT', 0, 0.395, 0.627, 0.044, '#23272b', 0);
  k.box(0.44, 0.5, 0.3, 0.17, 0.62, 0.06, '#7a1f2a')
    .box(0.44, 0.49, 0.3, 0.19, 0.014, 0.08, gold, 0.6)
    .box(0.44, 1.12, 0.3, 0.19, 0.014, 0.08, gold, 0.6);
  for (const s of [-1, 1])
    p.put(0.44, 0.3, s > 0 ? 0 : Math.PI, () => letters(k, 'CINEMA', 0, 1.02, 0.034, 0.072, '#ffd24a', 1, true));
  k.box(0.44, 0.36, 0.27, 0.05, 0.16, 0.05, DARK);
  // Red carpet, posts and ropes: where the line folds.
  p.flat(0, 0.72, 1.86, 0.5, '#cfcdc4', 1);
  k.box(0, 0.0265, 0.72, 0.15, 0.002, 0.5, '#a32230');
  for (let r = 0; r <= 3; r++)
    for (let i = 0; i <= 4; i++) {
      const x = -0.1 - i * 0.17,
        z = 0.546 + r * 0.088;
      if ((r === 1 && i === 4) || (r === 2 && i === 0)) continue;
      k.cyl(x, 0.027, z, 0.011, 0.01, 0.003, gold, 14).cyl(x, 0.03, z, 0.0022, 0.0022, 0.06, gold, 8);
      k.add(new T.SphereGeometry(0.0042, 10, 8).translate(x, 0.092, z), gold);
      if (i === 4 || (r === 1 && i === 3)) continue;
      // The rope hangs between two posts.
      for (let q = 0; q < 6; q++) {
        const [a, b] = [q / 6, (q + 1) / 6],
          y = (u: number) => 0.084 - 0.018 * 4 * u * (1 - u);
        p.beam([x - a * 0.17, y(a), z], [x - b * 0.17, y(b), z], 0.0036, 0.0036, '#a32230');
      }
    }
  underground(p, 0.8, 0.49);
  for (const x of [0.26, 0.52])
    k.cyl(x, 0.027, 0.8, 0.04, 0.046, 0.045, '#8d8579', 16).tree(x, 0.8, 0.6, '#5b8f4a', 0.05);
  k.box(0.39, 0.05, 0.8, 0.13, 0.008, 0.04, '#a9825a');
  for (const s of [-1, 1]) k.box(0.39 + s * 0.05, 0.027, 0.8, 0.008, 0.024, 0.034, DARK);
  void v;
}

// --- Shooting range -----------------------------------------------------------------------------
/** Six stalls: where one stands, and where the targets are. */
export const STALLS = { n: 6, x: (j: number) => -0.62 + j * 0.2, z: 0.3, far: -0.62 };
function range(p: Plot) {
  const { k } = p,
    wood = '#8a6a45';
  p.ground('#8dbb62');
  p.flat(-0.12, -0.14, 1.28, 1.02, '#d9c79a', 1);
  // Banks of earth on three sides, taller behind the targets, held by timber.
  const bank = (x: number, z: number, w: number, d: number, h: number) => k.hip(x, 0.02, z, w, h, d, '#7f9a52', 0.42);
  bank(-0.12, -0.83, 1.56, 0.32, 0.36);
  bank(-0.88, -0.2, 0.2, 1.1, 0.24);
  bank(0.64, -0.2, 0.2, 1.1, 0.24);
  for (let i = 0; i < 4; i++) k.box(-0.12, 0.024 + i * 0.04, -0.69, 1.26, 0.034, 0.03, i % 2 ? wood : '#96754d');
  for (let j = 0; j < STALLS.n; j++) {
    const x = STALLS.x(j);
    // Paper on its frame, rings around the middle.
    for (const s of [-1, 1]) k.box(x + s * 0.034, 0.024, STALLS.far, 0.006, 0.135, 0.006, wood);
    k.box(x, 0.062, STALLS.far, 0.06, 0.08, 0.003, '#f6f2e4');
    for (const [r, c] of [
      [0.026, '#23272b'],
      [0.018, '#f6f2e4'],
      [0.0135, '#23272b'],
      [0.006, '#c4302b'],
    ] as const) {
      const g = new T.CircleGeometry(r, 22);
      g.translate(x, 0.102, STALLS.far + 0.0018 + (0.03 - r) * 0.02);
      k.add(g, c);
    }
    k.box(x, 0.0275, -0.15, 0.004, 0.001, 0.8, '#f3f1ea');
    k.box(x - 0.1, 0.026, 0.27, 0.008, 0.16, 0.13, '#efe6d2').box(x, 0.075, 0.235, 0.18, 0.008, 0.05, '#a9825a');
    k.box(x, 0.026, 0.225, 0.18, 0.05, 0.008, wood).box(x + 0.06, 0.083, 0.235, 0.02, 0.01, 0.014, '#5f6a4c');
  }
  k.box(STALLS.x(5) + 0.1, 0.026, 0.27, 0.008, 0.16, 0.13, '#efe6d2');
  // Roof of the firing line, on its posts.
  const c = p.pick(['#5f6a4c', '#7a4a3a', '#4d5f6c']);
  k.box(-0.12, 0.026, 0.37, 1.3, 0.004, 0.36, '#b9b2a2');
  for (let i = 0; i <= 6; i++)
    for (const z of [0.21, 0.53]) k.box(-0.72 + i * 0.2, 0.026, z, 0.014, z > 0.3 ? 0.25 : 0.2, 0.014, wood);
  p.beam([-0.12, 0.236, 0.17], [-0.12, 0.29, 0.57], 1.32, 0.014, c);
  for (let i = 0; i < 7; i++) p.beam([-0.72 + i * 0.2, 0.226, 0.18], [-0.72 + i * 0.2, 0.28, 0.56], 0.01, 0.012, wood);
  for (let i = 0; i < 3; i++) seat(p, -0.52 + i * 0.36, 0.49, Math.PI, 0.22, '#a9825a');
  // Club house: a porch, a flag of safety, the rules on a board.
  k.box(0.76, 0.02, 0.5, 0.38, 0.2, 0.5, '#efe6d2').windows(0.76, 0.03, 0.5, 0.38, 0.5, 1, 0.18, 2, 3);
  k.gable(0.76, 0.22, 0.5, 0.46, 0.12, 0.56, c).box(0.63, 0.02, 0.752, 0.06, 0.14, 0.008, '#5a4030');
  // Its garage, door up.
  k.box(0.8, 0.02, 0.752, 0.21, 0.155, 0.008, '#f3ead6').box(0.8, 0.021, 0.756, 0.18, 0.14, 0.004, '#15181b');
  p.mouth(0.8, 0.17, 0.77);
  k.box(0.34, 0.02, 0.82, 0.01, 0.15, 0.01, wood)
    .box(0.5, 0.02, 0.82, 0.01, 0.15, 0.01, wood)
    .box(0.42, 0.1, 0.822, 0.19, 0.085, 0.008, '#c4302b');
  letters(k, 'STAND', 0.42, 0.124, 0.828, 0.034, '#ffffff', 0.3);
  p.flat(0.2, 0.76, 1.5, 0.3, '#cfcdc4', 1);
  p.row(-0.86, 0.7, -0.5, 0.86, 3, 1.1).lamp(0.2, 0.84);
}

// --- Football ground ----------------------------------------------------------------------------
/** Half sizes of the pitch, and its middle. */
export const PITCH = { x: 0, z: -0.12, w: 1.22, d: 0.76 };
/** Rows of the small stand: seats from left to right, three steps. */
export const terrace = (i: number) => ({
  x: -0.62 + (i % 14) * 0.095,
  z: 0.985 + Math.floor(i / 14) * 0.055,
  y: 0.04 + Math.floor(i / 14) * 0.03,
});
function pitch(p: Plot) {
  const { k } = p,
    { x, z, w, d } = PITCH,
    club = p.pick(['#c4302b', '#2a6f97', '#2f7d57', '#7a3f8c', '#d9822b']);
  p.ground('#8dbb62');
  // Mown in bands, one towards the sun and the next away from it.
  for (let i = 0; i < 12; i++)
    k.box(x - w + (i + 0.5) * (w / 6), 0.021, z, w / 6, 0.004, d * 2 + 0.1, i % 2 ? '#74a84c' : '#83b557', -7);
  const line = (X: number, Z: number, a: number, b: number) => k.box(X, 0.0252, Z, a, 0.0008, b, '#f7f8f4');
  const arc = (X: number, Z: number, r: number, from = 0, len = Math.PI * 2) => {
    const g = new T.RingGeometry(r - 0.004, r + 0.004, 40, 1, from, len);
    g.rotateX(-Math.PI / 2);
    g.translate(X, 0.0262, Z);
    k.add(g, '#f7f8f4');
  };
  line(x, z, 0.008, d * 2);
  arc(x, z, 0.19);
  arc(x, z, 0.004);
  for (const s of [-1, 1]) {
    line(x, z + s * d, w * 2, 0.008);
    line(x + s * w, z, 0.008, d * 2);
    for (const [deep, wide] of [
      [0.32, 0.42],
      [0.12, 0.2],
    ]) {
      line(x + s * (w - deep), z, 0.008, wide * 2);
      for (const e of [-1, 1]) line(x + s * (w - deep / 2), z + e * wide, deep, 0.008);
    }
    arc(x + s * (w - 0.24), z, 0.15, s > 0 ? Math.PI * 0.68 : -Math.PI * 0.32, Math.PI * 0.64);
    // Goal: posts, bar, and a net that hangs behind.
    const X = x + s * (w + 0.004),
      g = 0.13;
    for (const e of [-1, 1]) k.cyl(X, 0.02, z + e * g, 0.0035, 0.0035, 0.122, '#ffffff', 10);
    p.beam([X, 0.1435, z - g - 0.0035], [X, 0.1435, z + g + 0.0035], 0.007, 0.007, '#ffffff');
    for (let i = 0; i <= 14; i++) {
      const e = -g + (i / 14) * g * 2;
      p.beam([X, 0.142, e + z], [X + s * 0.045, 0.135, e + z], 0.0009, 0.0009, '#e8ecee');
      p.beam([X + s * 0.045, 0.135, e + z], [X + s * 0.085, 0.022, e + z], 0.0009, 0.0009, '#e8ecee');
    }
    for (let i = 1; i < 8; i++) {
      const u = i / 8;
      p.beam(
        [X + s * (0.045 + u * 0.04), 0.135 - u * 0.113, z - g],
        [X + s * (0.045 + u * 0.04), 0.135 - u * 0.113, z + g],
        0.0009,
        0.0009,
        '#e8ecee',
      );
    }
    // Corner flags, dugouts.
    for (const e of [-1, 1])
      k.cyl(x + s * w, 0.022, z + e * d, 0.0016, 0.0014, 0.1, '#f4f1e8', 6).box(
        x + s * (w - 0.016),
        0.1,
        z + e * d,
        0.03,
        0.02,
        0.001,
        club,
      );
    k.box(x + s * 0.34, 0.02, 0.77, 0.3, 0.075, 0.006, '#8d979d').box(
      x + s * 0.34,
      0.095,
      0.75,
      0.31,
      0.005,
      0.05,
      club,
    );
    seat(p, x + s * 0.34, 0.75, Math.PI, 0.26, '#e8ecee');
    // Floodlights at the four corners.
    for (const e of [-1, 1]) {
      const [a, b] = [x + s * (w + 0.12), z + e * (d + 0.06)];
      k.cyl(a, 0.02, b, 0.016, 0.009, 0.95, STEEL, 12).cyl(a, 0.02, b, 0.03, 0.028, 0.03, '#8d8579', 14);
      p.put(a, b, Math.atan2(-s, -e), () => {
        k.box(0, 0.95, 0, 0.17, 0.1, 0.014, '#4d565c');
        for (let q = 0; q < 8; q++)
          k.box(-0.063 + (q % 4) * 0.042, 0.962 + Math.floor(q / 4) * 0.044, 0.009, 0.034, 0.034, 0.006, '#fffbe0', 1);
      });
    }
  }
  // Boards around the pitch: whoever pays has a name there.
  for (let i = 0; i < 9; i++)
    k.box(
      x - 1.12 + i * 0.28,
      0.022,
      z - d - 0.075,
      0.27,
      0.05,
      0.008,
      ['#2a6f97', '#f4f1e8', '#c4302b', '#2f7d57', '#e8a321'][i % 5],
    );
  // The stand: three steps, seats in the colours of the club, a roof.
  for (let r = 0; r < 3; r++) {
    k.box(0, 0.02, 0.985 + r * 0.055, 1.4, 0.02 + r * 0.03, 0.055, '#b9b2a2');
    for (let i = 0; i < 14; i++) {
      const s = terrace(r * 14 + i);
      k.box(s.x, s.y, s.z + 0.012, 0.05, 0.022, 0.018, (i + r) % 5 ? club : '#f4f1e8').box(
        s.x,
        s.y + 0.022,
        s.z + 0.022,
        0.05,
        0.022,
        0.004,
        (i + r) % 5 ? club : '#f4f1e8',
      );
    }
  }
  // Back wall in blockwork under boards, steel posts, and a sheet roof that hangs over the seats from its trusses.
  k.box(0, 0.02, 1.146, 1.42, 0.1, 0.014, '#b9b2a2', -4).box(0, 0.12, 1.146, 1.42, 0.17, 0.012, '#e9e4d6', -4);
  k.box(0, 0.116, 1.146, 1.43, 0.008, 0.02, club);
  const [low, high] = [0.3, 0.352];
  p.beam([0, low, 1.17], [0, high, 0.9], 1.46, 0.008, '#c3cacc');
  k.box(0, high - 0.012, 0.898, 1.47, 0.03, 0.008, club).box(0, low - 0.01, 1.174, 1.46, 0.012, 0.014, '#8d979d');
  for (let i = 0; i <= 5; i++) {
    const X = -0.7 + i * 0.28;
    k.box(X, 0.02, 1.13, 0.012, 0.275, 0.018, '#5d666c');
    p.beam([X, low - 0.008, 1.15], [X, high - 0.012, 0.91], 0.008, 0.01, '#5d666c');
    p.beam([X, 0.24, 1.125], [X, high - 0.022, 0.97], 0.006, 0.008, '#5d666c');
    if (i < 5) k.box(X + 0.14, low + 0.022, 1.02, 0.12, 0.008, 0.02, '#fff6d8', 0.8);
  }
  // Club house: changing rooms under a hipped roof, a clock towards the pitch, a terrace for the drinks after the match.
  const house = new Mason(k, ['#f0e8d6', 8], '#fbf8f0', ['#7d5a48', 1]),
    [X, Z, W, D, H] = [1.1, 1.16, 0.54, 0.3, 0.19];
  house
    .rise(rect(W + 0.012, D + 0.012, X, Z), 0.01, 0.055, ['#a9a294', 5])
    .rise(rect(W, D, X, Z), 0.055, H, house.wall);
  for (const [on, l, s] of sides(X, Z, W, D)) {
    if (s % 2) house.row(on, l - 0.04, 2, 0.085, 0.055, 0.065, 'plain');
    else
      house
        .door(on, 0, 0.02, 0.075, 0.135, 0, false)
        .row(on, l - 0.03, 5, 0.085, 0.055, 0.065, 'plain', (u) => Math.abs(u) < 0.06);
    house.band(on, -l / 2, l / 2, 0.158, 0.012, 0.004).quoins(on, l, 0.055, H);
  }
  house.cornice(X, Z, W, D, H, 0.014, 0.016).hipped(X, H + 0.014, Z, W, D, 0.095, 0.035);
  k.box(X, 0.168, Z + D / 2 + 0.008, 0.2, 0.026, 0.01, club);
  p.flat(0.35, 1.33, 2.16, 0.26, '#cfcdc4', 1);
  // A few bays beside the stand, reached by the same gate as the players.
  p.park(-1.11, 1.02, 0.62, 0.36);
  p.flat(-1.11, 1.33, 0.62, 0.26, '#5a6066', 1).mouth(-1.24, 0.26, 1.25);
  p.fence(0.12, '#7c8a78', [-0.99, 0.8], false, 0.05);
}

// --- Mall ---------------------------------------------------------------------------------------
/** Invented names: the same shops come back from town to town, as chains do. */
export const CHAINS = [
  ['VOLTINE', '#2a6f97'],
  ['MIRABEL', '#c23a6b'],
  ['LUMIVA', '#e8a321'],
  ['PIMENT', '#c4302b'],
  ['TRAMAIL', '#23272b'],
  ['GALET', '#5f7d6a'],
  ['OPALE', '#7a4a9c'],
  ['TANDEM', '#d9622b'],
] as const;
/** Half the width of a shop along the aisle, and the line of the shop windows. */
export const AISLE = { z: -0.88, half: 0.2, x: 1.6, shop: 0.4 };
function mall(p: Plot) {
  const { k, v } = p,
    stone = p.pick(['#e6dfce', '#d9d2c2', '#cfd6d8']),
    H = HALLS.mall;
  p.ground('#b0a999');
  shell(k, H, '#e4ddcc', stone, '#eef1f2', 0.4, 9);
  // Marble of the aisle: a border and lozenges.
  for (const s of [-1, 1]) k.box(0, 0.0322, H.z + s * 0.2, 3.36, 0.0006, 0.012, '#8a7a62', IN);
  for (let i = 0; i < 14; i++) k.box(-1.56 + i * 0.24, 0.0322, H.z, 0.07, 0.0006, 0.07, '#a89878', IN, Math.PI / 4);
  // Two wings of shops. Behind: two floors, blind. In front: the entrance runs through the middle.
  const block = (x: number, z: number, w: number, d: number, h: number) =>
    k
      .box(x, 0.02, z, w, h, d, stone)
      .box(x, 0.02 + h, z, w + 0.02, 0.03, d + 0.02, '#8d979d')
      .box(x, 0.02, z, w + 0.012, 0.045, d + 0.012, '#8d8579');
  block(0, H.z - H.d - 0.36, 3.64, 0.68, 0.5);
  for (const s of [-1, 1]) {
    // Low enough for the sun to reach the aisle.
    block(s * 1.02, H.z + H.d + 0.28, 1.6, 0.52, 0.24);
    k.box(s * 1.84, 0.02, H.z, 0.2, 0.56, 0.62, stone);
  }
  // Large panels between ribs: the back of a mall is not a flat wall.
  for (let i = 0; i <= 14; i++) k.box(-1.78 + i * 0.254, 0.06, H.z - H.d - 0.705, 0.02, 0.44, 0.014, '#b9b2a2');
  for (let i = 0; i < 5; i++) {
    const x = -1.4 + i * 0.7;
    k.box(x, 0.552, H.z - H.d - 0.42, 0.26, 0.06, 0.18, '#aab2b6')
      .vent(x + 0.24, 0.55, H.z - H.d - 0.3)
      .vent(x - 0.24, 0.55, H.z - H.d - 0.46);
  }
  // Shop windows on both sides of the aisle: light, goods, a name.
  for (let i = 0; i < 8; i++)
    for (const s of [-1, 1]) {
      const x = -1.4 + i * 0.4,
        [name, c] = CHAINS[(i * 3 + (s > 0 ? 5 : 0) + v) % 8],
        z = H.z + s * (H.d - 0.012);
      if (s > 0 && Math.abs(x) < 0.3) continue;
      p.put(x, z, s > 0 ? Math.PI : 0, () => {
        k.box(0, 0.034, 0, 0.36, 0.15, 0.006, '#fff0cc', 0.8).box(0, 0.186, 0.006, 0.38, 0.05, 0.016, c, IN);
        letters(k, name, 0, 0.198, 0.016, 0.026, '#ffffff', 0.9);
        for (let q = 0; q < 6; q++) {
          const X = -0.15 + q * 0.06;
          if (q === 2 || q === 3) continue;
          // Dummies here, boxes there.
          if (i % 2)
            k.cyl(X, 0.036, 0.008, 0.008, 0.012, 0.06, [c, '#f4f1e8', '#3a4147'][q % 3], 10, IN).cyl(
              X,
              0.1,
              0.008,
              0.006,
              0.006,
              0.014,
              '#e8dcc8',
              10,
              IN,
            );
          else
            for (let r = 0; r < 3; r++)
              k.box(
                X,
                0.05 + r * 0.042,
                0.008,
                0.026,
                0.024,
                0.01,
                [c, '#f4f1e8', '#7fb3cf', '#e8a321'][(q + r) % 4],
                0.3,
              );
        }
        k.box(0, 0.034, 0.004, 0.09, 0.13, 0.004, '#8fb4c4', 0.5);
      });
    }
  // Fountain in the middle of the aisle, benches, plants.
  k.cyl(0, 0.03, H.z, 0.11, 0.105, 0.026, '#eeece4', 28)
    .cyl(0, 0.05, H.z, 0.094, 0.094, 0.004, '#4fb3d0', 28, 0.25)
    .cyl(0, 0.05, H.z, 0.016, 0.01, 0.05, '#eeece4', 14)
    .cyl(0, 0.1, H.z, 0.036, 0.044, 0.01, '#eeece4', 20);
  for (const x of [-1.2, -0.6, 0.6, 1.2]) {
    seat(p, x, H.z, 0, 0.13, '#a9825a');
    for (const s of [-1, 1])
      k.cyl(x + s * 0.1, 0.032, H.z, 0.022, 0.026, 0.03, '#8d8579', 14, IN).tree(
        x + s * 0.1,
        H.z,
        0.42,
        '#4f8f4a',
        0.05,
      );
  }
  // Entrance: a porch as high as the roof, doors, and names in large letters.
  const f = H.z + H.d + 0.54;
  k.box(0, 0.0305, H.z + H.d + 0.28, 0.42, 0.003, 0.56, '#e4ddcc', IN);
  for (const s of [-1, 1]) k.box(s * 0.225, 0.02, f + 0.02, 0.05, 0.6, 0.1, '#8d979d');
  k.box(0, 0.56, f + 0.02, 0.62, 0.05, 0.18, '#eef1f2').box(0, 0.44, f - 0.02, 0.4, 0.1, 0.02, '#8fd0e6', 0.5);
  k.box(0, 0.62, f + 0.06, 1.0, 0.13, 0.02, DARK);
  letters(k, 'GRAND PLACE', 0, 0.646, f + 0.074, 0.076, '#ffd98a');
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const [name, c] = CHAINS[(i + (s > 0 ? 3 : 0) + v) % 8],
        x = s * (0.5 + i * 0.5);
      k.box(x, 0.2, f + 0.002, 0.4, 0.12, 0.02, c);
      letters(k, name, x, 0.232, f + 0.016, 0.056, '#ffffff');
      // Glazed fronts on the car park, under an awning.
      k.box(x, 0.066, f + 0.001, 0.4, 0.12, 0.012, '#ffe9bf', 0.6);
      for (let q = 0; q <= 5; q++) k.box(x - 0.2 + q * 0.08, 0.066, f + 0.009, 0.006, 0.12, 0.006, '#5d666c');
      p.beam([x, 0.206, f + 0.01], [x, 0.18, f + 0.12], 0.42, 0.006, c);
    }
  // Totem by the road, with the chains of the place.
  k.box(-1.72, 0.02, 1.72, 0.2, 0.98, 0.05, '#4d565c').box(-1.72, 1.0, 1.72, 0.24, 0.02, 0.08, '#ffd98a', 0.5);
  for (let i = 0; i < 5; i++) {
    const [name, c] = CHAINS[(i * 3 + v) % 8];
    for (const s of [-1, 1])
      p.put(-1.72, 1.72, s > 0 ? 0 : Math.PI, () => {
        k.box(0, 0.2 + i * 0.155, 0.027, 0.185, 0.13, 0.008, c);
        letters(k, name, 0, 0.252 + i * 0.155, 0.033, 0.026, '#ffffff');
      });
  }
  // Pavement along the front, zebra to the car park, trees between the rows.
  p.flat(0, f + 0.14, 3.7, 0.24, '#d9d4c6', 1);
  for (let i = 0; i < 6; i++) k.box(-0.13 + i * 0.052, 0.0285, f + 0.35, 0.026, 0.001, 0.16, '#f3f4f2');
  p.park(0.12, 0.98, 3.3, 1.5);
  for (const z of [0.98]) for (let i = 0; i < 5; i++) p.lamp(-1.3 + i * 0.7, z, 0.42);
  p.row(1.88, 0.3, 1.88, 1.8, 5, 1.1);
}
export const VENUE_PLANS: Record<string, (p: Plot) => void> = { bowling, arcade, gym, cinema, range, pitch, mall };
