/**
 * The rockets and what holds them, at the scale of the town. Drawn on `Kit`, each stage around its own middle, so that
 * it turns as real things do. Two of them carry the colours of nobody: white and orange for the small one, bare steel and
 * black tiles for the giant.
 */
import * as T from 'three';
import { CRAFTS, HOVER, LEG, TOWER } from './flights.ts';
import { type P3, rod, turned } from './forge.ts';
import { Kit } from './models.ts';
import { flap } from './sculpt.ts';

const STEEL = '#c2c9cd',
  SEAM = '#a9b1b6',
  DARK = '#24282c',
  TILE = '#191c1f',
  IRON = '#5b666d',
  BEAM = '#6f7a80',
  PALE = '#9aa4a9',
  WHITE = '#eef0ee',
  ORANGE = '#d9702a',
  BELL = '#54504b',
  LAMP = '#ffdf9a';
const TAU = Math.PI * 2;

/** Rows of bells under a stage: `rings` gives how many and how far from the axis. */
function bells(k: Kit, y: number, r: number, h: number, rings: [number, number][]) {
  for (const [n, far] of rings)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + n * 0.1,
        [x, z] = [Math.sin(a) * far, Math.cos(a) * far];
      k.cyl(x, y - h, z, r, r * 0.42, h, BELL, 10).cyl(x, y - h + 0.0005, z, r * 0.9, r * 0.9, 0.001, '#0f1011', 10);
    }
}
/** A fin like a waffle iron, that steers what falls back. Out along +x, then turned by `a`. */
function waffle(k: Kit, a: number, y: number, r: number, w: number, h: number) {
  const [c, s] = [Math.cos(a), Math.sin(a)],
    at = (u: number, v: number, q: number): P3 => [u * c + v * s, y + q, -u * s + v * c],
    t = w * 0.035;
  k.box(...at(r + w * 0.05, 0, -h * 0.2), w * 0.2, h * 0.4, w * 0.24, IRON, 0, a);
  for (let i = 0; i <= 5; i++) {
    const v = (i / 5 - 0.5) * w;
    k.box(...at(r + w * 0.12 + h / 2, v, -0.005), h, 0.02 + t, t, DARK, 0, a);
    if (i < 5) k.box(...at(r + w * 0.12 + ((i + 0.5) / 5) * h, 0, -0.005), t, 0.02 + t, w, DARK, 0, a);
  }
  k.box(...at(r + w * 0.12 + h, 0, -0.008), t * 1.6, 0.028 + t, w, DARK, 0, a);
}
/** First stage of the giant: thirty-three engines, four fins, and the vented ring the ship lights its engines in. */
function booster() {
  const { r, first: H } = CRAFTS.giant,
    k = new Kit(3),
    b = -H / 2;
  turned(
    k,
    0,
    0,
    [
      [r * 0.97, b],
      [r * 1.02, b + 0.02],
      [r * 1.02, b + 0.42],
      [r, b + 0.44],
      [r, H / 2 - 0.34],
      [r, H / 2 - 0.3],
    ],
    (y) => (y < b + 0.43 ? '#b3bbc0' : STEEL),
    40,
  );
  // Rings of steel welded one on the other, nine metres across and under two metres tall each.
  for (let y = b + 0.6; y < H / 2 - 0.4; y += 0.26) k.cyl(0, y, 0, r * 1.0025, r * 1.0025, 0.006, SEAM, 40);
  k.cyl(0, b - 0.002, 0, r * 0.95, r * 0.95, 0.004, DARK, 36);
  bells(k, b + 0.01, 0.043, 0.085, [
    [20, 0.262],
    [10, 0.158],
    [3, 0.058],
  ]);
  // The ring between both stages: slots all around, black by now.
  k.cyl(0, H / 2 - 0.3, 0, r * 0.93, r * 0.93, 0.3, '#0f1113', 32);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    k.box(Math.sin(a) * r * 0.985, H / 2 - 0.3, Math.cos(a) * r * 0.985, 0.028, 0.28, 0.012, '#7e878c', 0, a);
  }
  for (const y of [H / 2 - 0.31, H / 2 - 0.03]) k.cyl(0, y, 0, r, r, 0.03, SEAM, 40);
  // Four long fairings over the tanks of cold gas, and the pipe that feeds the engines down one side.
  for (let i = 0; i < 4; i++) {
    const a = i * (TAU / 4) + TAU / 8,
      [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
    k.box(x, b + 0.06, z, 0.09, 1.55, 0.055, '#aab2b7', 0, a);
    rod(k, [x * 1.01, b + 1.6, z * 1.01], [x * 0.97, b + 1.78, z * 0.97], 0.046, '#aab2b7', 0.012, 10);
    waffle(k, a, H / 2 - 0.62, r, 0.24, 0.3);
  }
  k.box(0, b + 0.45, r * 1.01, 0.03, H - 1.4, 0.02, PALE);
  // Two studs under the fins: the arms of the tower take it by these.
  for (const s of [-1, 1]) k.cyl(s * 0, H / 2 - 0.86, s * (r + 0.015), 0.03, 0.03, 0.05, IRON, 10);
  return k.build();
}
/** Hull of the ship: a tank, then a nose drawn in one curve. Half of it wears black tiles against the fire. */
function hull() {
  const { r, second: H } = CRAFTS.giant,
    k = new Kit(4),
    b = -H / 2,
    body = H * 0.62,
    side: [number, number][] = [
      [r * 0.96, b],
      [r, b + 0.02],
      [r, b + body * 0.33],
      [r, b + body * 0.66],
      [r, b + body],
    ];
  for (let i = 1; i <= 9; i++) {
    const u = i / 9;
    side.push([r * Math.max(0.002, (1 - u ** 1.9) ** 0.72), b + body + u * (H - body)]);
  }
  // The black side looks towards -x: that is the one that turns to the ground on the way down.
  turned(k, 0, 0, side, (y, a) => (Math.sin(a) < 0.06 || (y > H / 2 - 0.34 && Math.sin(a) < 0.6) ? TILE : STEEL), 40);
  for (let y = b + 0.26; y < b + body; y += 0.26) {
    const g = new T.CylinderGeometry(r * 1.0025, r * 1.0025, 0.006, 20, 1, true, 0.06, Math.PI - 0.12);
    k.add(g.translate(0, y, 0), SEAM);
  }
  // Rows of tiles, a shade apart.
  for (let y = b + 0.14; y < b + body; y += 0.14) {
    const g = new T.CylinderGeometry(r * 1.003, r * 1.003, 0.007, 20, 1, true, Math.PI + 0.03, Math.PI - 0.06);
    k.add(g.translate(0, y, 0), '#2b3034');
  }
  k.cyl(0, b - 0.002, 0, r * 0.94, r * 0.94, 0.004, DARK, 36);
  bells(k, b + 0.02, 0.042, 0.075, [[3, 0.062]]);
  bells(k, b + 0.02, 0.082, 0.1, [[3, 0.198]]);
  // Slit the satellites leave by, and a few feet to stand on.
  k.box(r * 0.985, b + body * 0.86, 0, 0.02, 0.05, 0.42, '#8d979c');
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.4;
    k.box(Math.sin(a) * r * 0.86, b - 0.1, Math.cos(a) * r * 0.86, 0.03, 0.11, 0.03, IRON, 0, a);
  }
  return k.build();
}
/** One flap of the ship, drawn from its hinge outwards along +z. */
function flapper(fore: boolean) {
  const k = new Kit(5),
    [w, l, cut] = fore ? [0.24, 0.5, 0.3] : [0.36, 0.86, 0.36],
    t = 0.022;
  const o: [number, number][] = fore
    ? [
        [0, -l / 2],
        [w, -l / 2 + 0.05],
        [w, l / 2 - cut],
        [0, l / 2],
      ]
    : [
        [0, -l / 2],
        [w, -l / 2],
        [w, l / 2 - cut],
        [0, l / 2],
      ];
  flap(
    k,
    o.map(([z, y]) => [-t, y, z]),
    TILE,
  );
  flap(
    k,
    o.map(([z, y]) => [t, y, z]),
    STEEL,
  );
  for (let i = 0; i < 4; i++) {
    const [a, b] = [o[i], o[(i + 1) % 4]];
    flap(
      k,
      [
        [t, a[1], a[0]],
        [t, b[1], b[0]],
        [-t, b[1], b[0]],
        [-t, a[1], a[0]],
      ],
      '#30363a',
    );
  }
  rod(k, [0, -l / 2, 0], [0, l / 2, 0], 0.032, '#2b3034', 0.032, 10);
  return k.build();
}
/** Stages of both smaller rockets. */
function slim(kind: 'light' | 'medium') {
  const { r, first: H, second: h } = CRAFTS[kind],
    small = kind === 'light',
    a = new Kit(6),
    b = new Kit(7),
    band = small ? ORANGE : '#2f5d8f';
  // First stage: engines, tanks, a black collar.
  turned(
    a,
    0,
    0,
    [
      [r * 0.98, -H / 2],
      [r, -H / 2 + 0.01],
      [r, -H / 2 + 0.18],
      [r, H / 2 - 0.3],
      [r, H / 2],
    ],
    (y) => (y < -H / 2 + 0.17 ? '#3a4046' : y > H / 2 - 0.29 ? DARK : WHITE),
    28,
  );
  a.cyl(0, -H / 2 - 0.001, 0, r * 0.95, r * 0.95, 0.003, DARK, 24);
  bells(
    a,
    -H / 2 + 0.01,
    r * 0.24,
    r * 0.5,
    small
      ? [
          [4, r * 0.62],
          [1, 0],
        ]
      : [
          [8, r * 0.7],
          [1, 0],
        ],
  );
  for (const y of [-H * 0.12, H * 0.2]) a.cyl(0, y, 0, r * 1.004, r * 1.004, small ? 0.09 : 0.05, band, 28);
  a.box(0, -H / 2 + 0.2, r, r * 0.16, H - 0.55, r * 0.1, '#cfd4d3');
  if (!small)
    for (let i = 0; i < 4; i++) {
      const q = i * (TAU / 4) + TAU / 8;
      waffle(a, q, H / 2 - 0.2, r, 0.09, 0.1);
    }
  else
    for (let i = 0; i < 4; i++) {
      const q = i * (TAU / 4) + TAU / 8,
        at = (u: number, y: number) => [Math.sin(q) * u, y, Math.cos(q) * u];
      flap(a, [at(r, -H / 2 + 0.02), at(r * 2, -H / 2), at(r * 1.9, -H / 2 + 0.07), at(r, -H / 2 + 0.24)], '#4a5257');
    }
  // Second stage, and the fairing over what it carries.
  const wide = small ? r * 1.12 : r * 1.42,
    neck = -h / 2 + h * (small ? 0.42 : 0.44),
    side: [number, number][] = [
      [r, -h / 2],
      [r, neck],
      [wide, neck + r * 0.8],
      [wide, h / 2 - wide * 2.6],
    ];
  for (let i = 1; i <= 7; i++) {
    const u = i / 7;
    side.push([wide * Math.max(0.004, (1 - u ** 1.8) ** 0.7), h / 2 - wide * 2.6 * (1 - u)]);
  }
  turned(b, 0, 0, side, (y) => (y < -h / 2 + 0.02 ? DARK : WHITE), 28);
  b.cyl(0, neck - 0.05, 0, r * 1.005, r * 1.005, 0.03, band, 28);
  b.box(0, neck + r, wide, 0.004, h / 2 - wide * 2.6 - neck - r, 0.003, '#b9bfbf');
  b.cyl(0, -h / 2 - r * 0.9, 0, r * 0.62, r * 0.24, r * 0.95, BELL, 16);
  return [a.build(), b.build()];
}
/** A leg of carbon, from its hinge at the origin downwards; closed, it lies against the hull. */
function leg() {
  const k = new Kit(8),
    l = 0.66;
  rod(k, [0, 0, 0], [0, -l, 0], 0.02, DARK, 0.012, 8);
  flap(
    k,
    [
      [-0.045, -0.04, 0],
      [0.045, -0.04, 0],
      [0.016, -l * 0.9, 0],
      [-0.016, -l * 0.9, 0],
    ],
    '#33393d',
  );
  k.cyl(0, -l - 0.012, 0, 0.03, 0.026, 0.02, '#4b5358', 12);
  return k.build();
}
/** A level of the tower: four columns, its floor, crossed bars on each side, the shaft of the lift. */
export const LEVEL = 0.8;
export const LEVELS = 12;
function level() {
  const k = new Kit(9),
    e = 0.4;
  for (const x of [-e, e]) for (const z of [-e, e]) k.box(x, 0, z, 0.075, LEVEL, 0.075, IRON);
  for (const s of [-1, 1]) {
    k.box(0, LEVEL - 0.05, s * e, e * 2, 0.05, 0.05, BEAM).box(s * e, LEVEL - 0.05, 0, 0.05, 0.05, e * 2, BEAM);
    // A cross on each side, bolted in its middle.
    for (const q of [-1, 1]) {
      rod(k, [q * e, 0.02, s * e], [-q * e, LEVEL - 0.04, s * e], 0.017, PALE, 0.017, 6);
      rod(k, [s * e, 0.02, q * e], [s * e, LEVEL - 0.04, -q * e], 0.017, PALE, 0.017, 6);
    }
  }
  k.box(-0.12, 0, 0.06, 0.24, LEVEL, 0.24, '#8f999e').box(-0.12, LEVEL - 0.012, 0, 0.5, 0.012, 0.72, '#7b868c');
  // Stairs, and the rail one holds.
  rod(k, [0.12, 0, -0.28], [0.12, LEVEL, 0.28], 0.013, '#d9b04a', 0.013, 5);
  rod(k, [0.26, 0, -0.28], [0.26, LEVEL, 0.28], 0.013, '#d9b04a', 0.013, 5);
  for (let i = 0; i < 12; i++) k.box(0.19, (i / 12) * LEVEL, -0.28 + ((i + 0.5) / 12) * 0.56, 0.13, 0.006, 0.04, PALE);
  k.box(e + 0.03, LEVEL * 0.5, e, 0.02, 0.03, 0.02, LAMP, 0.9);
  return k.build();
}
/** Head of the tower: the crane that stacked the first pieces, a mast against lightning, two red lamps. */
function head() {
  const k = new Kit(10);
  k.box(0, 0, 0, 0.92, 0.06, 0.92, BEAM).box(-0.1, 0.06, 0, 0.34, 0.26, 0.4, '#cdd3d5');
  for (const s of [-1, 1]) {
    rod(k, [-0.75, 0.42, s * 0.07], [1.75, 0.42, s * 0.07], 0.022, IRON, 0.022, 6);
    for (let i = 0; i < 10; i++) {
      const [a, b] = [-0.75 + i * 0.25, -0.5 + i * 0.25];
      rod(k, [a, 0.42, s * 0.07], [(a + b) / 2, 0.6, 0], 0.011, PALE, 0.011, 5);
      rod(k, [(a + b) / 2, 0.6, 0], [b, 0.42, s * 0.07], 0.011, PALE, 0.011, 5);
    }
  }
  rod(k, [-0.63, 0.6, 0], [1.63, 0.6, 0], 0.016, IRON, 0.016, 6);
  k.box(-0.72, 0.28, 0, 0.2, 0.16, 0.24, '#7d868b');
  rod(k, [1.5, 0.42, 0], [1.5, 0.02, 0], 0.005, DARK, 0.005, 4);
  k.box(1.5, -0.04, 0, 0.06, 0.06, 0.05, '#d9b04a');
  rod(k, [-0.3, 0.06, -0.3], [-0.3, 1.1, -0.3], 0.018, PALE, 0.005, 6);
  for (const s of [-1, 1]) k.box(s * 0.42, 0.06, 0.42, 0.04, 0.04, 0.04, '#e8382c', 1);
  return k.build();
}
/** Table of the giant: a thick ring on six legs, with the clamps that hold it back, over a plate that spits water. */
function mount() {
  const k = new Kit(11),
    { table: h, r } = CRAFTS.giant;
  k.cyl(0, 0, 0, 0.92, 0.9, 0.05, '#8c9196', 36).cyl(0, 0.05, 0, 0.5, 0.5, 0.012, '#6c757a', 32);
  for (let i = 0; i < 18; i++) {
    const a = i * 2.399,
      q = 0.46 * Math.sqrt(i / 18);
    k.cyl(Math.sin(a) * q, 0.062, Math.cos(a) * q, 0.012, 0.012, 0.003, '#2c3236', 8);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU,
      at = (q: number, y: number): P3 => [Math.sin(a) * q, y, Math.cos(a) * q];
    rod(k, at(0.66, 0.04), at(0.52, h - 0.3), 0.07, IRON, 0.07, 12);
    const b = a + TAU / 6;
    rod(k, at(0.62, 0.3), [Math.sin(b) * 0.55, h - 0.34, Math.cos(b) * 0.55], 0.022, PALE, 0.022, 6);
  }
  turned(
    k,
    0,
    0,
    [
      [r + 0.03, h - 0.02],
      [r + 0.03, h - 0.32],
      [0.6, h - 0.32],
      [0.64, h - 0.26],
      [0.64, h - 0.06],
      [0.6, h - 0.02],
      [r + 0.03, h - 0.02],
    ],
    '#4c565c',
    36,
  );
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU;
    k.box(Math.sin(a) * (r + 0.05), h - 0.03, Math.cos(a) * (r + 0.05), 0.05, 0.05, 0.05, '#7f8a90', 0, a);
  }
  // Fuel comes from the farm behind, along one leg.
  for (const s of [-1, 1]) {
    rod(k, [s * 0.09, 0.09, -1.15], [s * 0.09, 0.09, -0.68], 0.03, '#d6dadb', 0.03, 8);
    rod(k, [s * 0.09, 0.09, -0.68], [s * 0.09, h - 0.2, -0.6], 0.03, '#d6dadb', 0.03, 8);
  }
  return k.build();
}
/** Carriage of the arms, then one arm from its hinge outwards along +x: a beam of steel, its trusses, its rail. */
function carriage() {
  const k = new Kit(12);
  for (const s of [-1, 1]) {
    k.box(0.44, -0.4, s * 0.4, 0.12, 0.8, 0.12, '#434d53').box(0, 0.32, s * 0.48, 0.96, 0.07, 0.07, '#434d53');
    k.box(0, -0.38, s * 0.48, 0.96, 0.07, 0.07, '#434d53');
  }
  k.box(0.48, 0.32, 0, 0.08, 0.09, 0.9, '#434d53').box(0.48, -0.4, 0, 0.08, 0.09, 0.9, '#434d53');
  return k.build();
}
function arm() {
  const k = new Kit(13),
    l = 1.45;
  k.box(l / 2, 0.12, 0, l, 0.075, 0.07, '#39434a').box(l / 2, -0.16, 0, l, 0.05, 0.06, '#39434a');
  for (let i = 0; i < 7; i++) {
    const [a, b] = [(i / 7) * l, ((i + 1) / 7) * l];
    rod(k, [a, -0.13, 0], [b, 0.13, 0], 0.014, BEAM, 0.014, 6);
    k.box(b - 0.01, -0.14, 0, 0.02, 0.28, 0.03, BEAM);
  }
  // The rail it lands on, on its dampers.
  k.box(l * 0.62, 0.21, 0, l * 0.62, 0.02, 0.05, '#9aa4a9');
  for (let i = 0; i < 5; i++) k.cyl(l * (0.36 + i * 0.13), 0.19, 0, 0.012, 0.012, 0.03, DARK, 8);
  return k.build();
}
/** The arm that feeds the ship, high on the tower: it swings away at the last second. */
function link() {
  const k = new Kit(14),
    l = -TOWER - CRAFTS.giant.r - 0.42;
  for (const z of [-0.09, 0.09]) for (const y of [0, 0.2]) rod(k, [0, y, z], [l, y, z], 0.018, IRON, 0.018, 6);
  for (let i = 0; i < 4; i++)
    for (const z of [-0.09, 0.09]) {
      const [a, b] = [(i / 4) * l, ((i + 1) / 4) * l];
      rod(k, [a, 0, z], [b, 0.2, z], 0.01, PALE, 0.01, 5);
    }
  k.box(l / 2, 0.2, 0, l, 0.008, 0.2, '#7b868c').box(l - 0.02, -0.05, 0, 0.06, 0.3, 0.24, '#4c565c');
  return k.build();
}
/** The frame that raises a small rocket and leans back when it goes. `h`: height of the rocket. */
function cradle(h: number, r: number) {
  const k = new Kit(15),
    H = h * 0.82,
    x = -r - 0.13,
    w = 0.07,
    n = Math.round(H / 0.2);
  for (const a of [-w, w]) for (const z of [-w, w]) k.box(x + a, 0, z, 0.018, H, 0.018, IRON);
  for (let i = 0; i < n; i++) {
    const [y, Y] = [(i / n) * H, ((i + 1) / n) * H];
    for (const s of [-w, w]) {
      rod(k, [x - w, y, s], [x + w, Y, s], 0.007, PALE, 0.007, 5);
      rod(k, [x + s, y, -w], [x + s, Y, w], 0.007, PALE, 0.007, 5);
    }
    k.box(x, Y - 0.008, 0, w * 2, 0.008, w * 2, BEAM);
  }
  // Two claws around the hull, and the hoses.
  for (const y of [H * 0.52, H * 0.94])
    for (const s of [-1, 1]) k.box(x + 0.07 + r * 0.5, y, s * (r + 0.018), r + 0.13, 0.03, 0.018, '#d9b04a');
  rod(k, [x, 0.02, w + 0.02], [x, H * 0.7, w + 0.02], 0.012, '#d6dadb', 0.012, 6);
  return k.build();
}
/** An engine on its stand, pointing at the deflector: what a space programme starts with. Its flame leaves towards -z. */
export function stand(k: Kit, x: number, z: number) {
  k.box(x, 0.02, z + 0.24, 0.62, 0.4, 0.16, '#b9b6ac').box(x, 0.42, z + 0.24, 0.66, 0.02, 0.2, '#8f8d86');
  for (const s of [-1, 1]) {
    k.box(x + s * 0.27, 0.02, z - 0.02, 0.07, 0.3, 0.4, '#b9b6ac');
    rod(k, [x + s * 0.2, 0.05, z - 0.12], [x + s * 0.05, 0.22, z + 0.1], 0.012, IRON, 0.012, 6);
  }
  k.box(x, 0.09, z + 0.08, 0.3, 0.03, 0.22, IRON).box(x, 0.12, z + 0.1, 0.14, 0.2, 0.14, BEAM);
  rod(k, [x, 0.22, z + 0.06], [x, 0.22, z - 0.06], 0.035, PALE, 0.028, 12);
  rod(k, [x, 0.22, z - 0.05], [x, 0.22, z - 0.2], 0.026, BELL, 0.07, 18);
  rod(k, [x, 0.22, z - 0.199], [x, 0.22, z - 0.201], 0.062, '#101112', 0.062, 18);
  for (const s of [-1, 1])
    rod(k, [x + s * 0.05, 0.24, z + 0.1], [x + s * 0.16, 0.44, z + 0.2], 0.012, '#d6dadb', 0.012, 6);
  // Slab blackened by the fire, and the ramp that throws it to the sky.
  k.box(x, 0.02, z - 0.62, 0.5, 0.012, 0.86, '#77736b');
  for (let i = 0; i < 5; i++) {
    const h = 0.05 + i * i * 0.022;
    k.box(x, 0.02, z - 1.08 - i * 0.06, 0.56, h, 0.062, i < 3 ? '#5d5a54' : '#8f8d86');
  }
}

/** Every piece once, for all the sites of the region. */
let made: ReturnType<typeof make> | null = null;
function make() {
  const [lightA, lightB] = slim('light'),
    [mediumA, mediumB] = slim('medium'),
    { light, medium } = CRAFTS;
  return {
    stages: { light: [lightA, lightB], medium: [mediumA, mediumB], giant: [booster(), hull()] },
    fore: flapper(true),
    aft: flapper(false),
    leg: leg(),
    level: level(),
    head: head(),
    mount: mount(),
    carriage: carriage(),
    arm: arm(),
    link: link(),
    cradles: {
      light: cradle(light.first + light.second, light.r),
      medium: cradle(medium.first + medium.second, medium.r),
    },
  };
}
export const pieces = () => (made ??= make());
/** Where the carriage of the arms waits for a booster to come: the rail right under its studs. */
export const REACH = CRAFTS.giant.table + CRAFTS.giant.first - 0.86 - 0.24;
export { HOVER, LEG };
