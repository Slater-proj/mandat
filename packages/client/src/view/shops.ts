/**
 * Every trade has a front of its own: one must know a baker from a chemist without reading the sign. Each drawing belongs
 * to a trade of trades.ts, so that what a building looks like is what people really do in it. Same conventions as
 * build.ts: one cell, front towards +z, ground at 0.02.
 */
import { type BuildingDTO, tradeOf, YARD } from '@mandat/shared';
import type { Look, Raw } from './build.ts';
import { depot, PAINTS } from './depot.ts';
import {
  blind,
  chimney,
  dressed,
  gate,
  heap,
  pitched,
  porch,
  silo,
  solar,
  teeth,
  vaulted,
  wicket,
  write,
} from './millwork.ts';
import { type OddShop, oddShop } from './roadside.ts';

type C = string;
type Draw = (k: Raw, L: Look, s: C) => void;
const SIGN = ['#d8433b', '#1f6f8b', '#e8a321', '#2f7d57', '#7a4a9c', '#e2683c', '#c23a6b'],
  PAVE = '#cfcdc4',
  WOOD = '#b08a5e',
  STEEL = '#8b979d';

// --- Parts ----------------------------------------------------------------------
/** Striped canopy under the name board, `z`: face of the wall. */
const awning = (k: Raw, x: number, y: number, z: number, w: number, a: C, b: C = '#ffffff') =>
  blind(k, x, y - 0.048, z, w, a, b);
/** Lit panel along the front. */
const panel = (k: Raw, x: number, y: number, z: number, w: number, c: C, h = 0.05) =>
  k.box(x, y, z + 0.01, w, h, 0.02, c, { glow: 0.65 });
/** Table under a parasol. */
const table = (k: Raw, x: number, z: number, c: C) => k.thing('table', x, z, c, x * 9, 0.02, 0.82);
/** Oil drums, paint, whatever comes in cans. */
const drums = (k: Raw, x: number, z: number, c: C, n = 4) => {
  for (let i = 0; i < n; i++) k.thing('drum', x + (i % 2) * 0.06, z + ((i / 2) | 0) * 0.06, c, i);
};
/** Usual small building: ground floor with a shopfront, homes above, pitched or flat roof. Returns the face of its front. */
function shell(k: Raw, L: Look, wall: C, w: number, d: number, floors: number, front: C = wall) {
  const z = -0.1;
  k.box(0, 0.02, z, w, 0.2, d, front, { win: { k: 3, u: Math.max(2, Math.round(w * 4)), v: 1 } });
  if (floors > 1) k.box(0, 0.22, z, w, (floors - 1) * 0.19, d, wall, { win: { k: L.win, u: 4, v: floors - 1 } });
  const y = 0.22 + (floors - 1) * 0.19,
    t = k.pick(L.roofs),
    c = k.pick(L.roof);
  if (t === 'gable') pitched(k, 0, y, z, w, 0.16, d, c, wall, false, false);
  else if (t === 'hip') k.hip(0, y, z, w + 0.05, 0.14, d + 0.05, c, 0.35);
  else if (t === 'mansard') k.hip(0, y, z, w + 0.02, 0.14, d + 0.02, c, 0.76, '#8f9da8', { k: 1, u: 4, v: 1 });
  else {
    k.box(0, y, z, w, 0.012, d, '#c9c6bd', { top: t === 'green' ? '#7fb060' : '#c9c6bd' });
    k.rim(0, y, z, w, d, k.pick(L.trim), 0.035, 0.02).vent(w * 0.2, y + 0.012, z);
  }
  return z + d / 2;
}
/** Large hall for the shops of a city: tall windows below, plain walls above. */
function hall(k: Raw, w: number, d: number, h: number, wall: C, front: C, flat = true, at = -0.06) {
  k.box(0, 0.02, at, w, h, d, wall, { top: '#c9c6bd' });
  k.box(0, 0.02, at + d / 2 + 0.008, w * 0.92, 0.19, 0.016, front, { win: { k: 3, u: 5, v: 1 } });
  if (flat) k.rim(0, 0.02 + h, at, w, d, front, 0.03, 0.02);
  return at + d / 2 + 0.016;
}
// --- Corner shops -----------------------------------------------------------------
const CORNER: Record<string, Draw> = {
  Boulangerie(k, L) {
    const z = shell(k, L, k.pick(L.wall), 0.66, 0.5, 2, '#e9c27c');
    awning(k, 0, 0.215, z, 0.6, '#c8803a', '#fbf0d8');
    // A golden loaf over the door, and the chimney of the oven.
    k.thing('loaf', 0, z + 0.035, undefined, 0, 0.262);
    k.stack(-0.22, 0.42, -0.26, 0.22, 0.08, 0.08);
    k.thing('bread', 0.36, 0.3).thing('board', -0.38, 0.34, undefined, 0.35);
  },
  Café(k, L, s) {
    const z = shell(k, L, k.pick(L.wall), 0.6, 0.42, 2, '#33453b');
    awning(k, 0, 0.215, z, 0.58, '#7a4a32', '#e9dcc4');
    for (const [x, q] of [
      [-0.32, 0.24],
      [-0.1, 0.32],
      [0.12, 0.25],
      [0.34, 0.34],
    ])
      table(k, x, q, k.has(0.5) ? s : '#fbf0d8');
    // Its sign is a cup.
    k.thing('cup', 0.24, z + 0.05, undefined, 0, 0.29);
  },
  Restaurant(k, L) {
    const z = shell(k, L, k.pick(L.wall), 0.74, 0.5, 2, '#5a2f2a');
    k.box(0, 0.2, z + 0.1, 0.74, 0.012, 0.2, '#8a3a34');
    for (const x of [-0.36, 0.36]) k.box(x, 0.02, z + 0.19, 0.014, 0.18, 0.014, '#e9d9a0');
    for (const x of [-0.24, 0, 0.24]) table(k, x, 0.36, '#ffffff');
    for (const x of [-0.43, 0.43]) k.cyl(x, 0.02, 0.42, 0.035, 0.045, 0.05, '#a35d4a', 8).tree(x, 0.42, 0.45, 0.06);
    // The kitchen lets the whole street know what is cooking.
    k.cyl(0.24, 0.42, -0.3, 0.028, 0.028, 0.22, STEEL, 8).cyl(0.24, 0.64, -0.3, 0.045, 0.02, 0.03, STEEL, 8);
  },
  Épicerie(k, L) {
    const z = shell(k, L, k.pick(L.wall), 0.7, 0.48, k.has(0.5) ? 2 : 1, '#3f7d4c');
    awning(k, 0, 0.215, z, 0.68, '#3f8f58');
    // Clear of the walls, with the way to the door between the two.
    k.thing('stall', -0.2, z + 0.1).thing('stall', 0.2, z + 0.1);
    k.thing('pallet', 0.4, 0.36, '#e8a321').thing('board', -0.4, 0.4, undefined, 0.3);
  },
  'Salon de coiffure'(k, L) {
    const z = shell(k, L, k.pick(L.wall), 0.56, 0.46, 2, '#f1e3e6');
    porch(k, 0.1, z, 0.13, '#c98a98', 0.075);
    // The turning pole.
    k.thing('pole', 0.25, z + 0.05, undefined, 0, 0.03);
    k.thing('seat', -0.2, 0.3).tree(0.42, 0.36, 0.7);
  },
  Pharmacie(k, L) {
    const z = shell(k, L, k.pick(L.wall), 0.68, 0.5, 2, '#e4efe8');
    porch(k, 0, z, 0.16, '#2f9d62', 0.1);
    // The green cross on its bracket, read from both ends of the street.
    k.box(0.33, 0.3, z + 0.035, 0.006, 0.006, 0.07, STEEL);
    for (const [w, h] of [
      [0.12, 0.04],
      [0.04, 0.12],
    ])
      k.box(0.33, 0.303 - h / 2, z + 0.095, 0.016, h + 0.012, w + 0.012, '#1d6b43').box(
        0.33,
        0.309 - h / 2,
        z + 0.095,
        0.02,
        h,
        w,
        '#3ddc84',
        { glow: 1 },
      );
    k.thing('seat', -0.24, 0.32).tree(0.42, 0.4, 0.7);
  },
  Librairie(k, L) {
    // Old green woodwork, boxes of second-hand books at the door.
    const z = shell(k, L, k.pick(L.wall), 0.66, 0.5, 2, '#2f4a3c');
    blind(k, -0.12, 0.167, z, 0.38, '#2f5d46');
    porch(k, 0.2, z, 0.13, '#2f5d46', 0.075);
    for (const x of [-0.24, -0.02]) {
      k.box(x, 0.02, z + 0.07, 0.15, 0.045, 0.07, WOOD);
      for (let i = 0; i < 9; i++)
        k.box(x - 0.062 + i * 0.0155, 0.065, z + 0.07, 0.012, k.rng(0.014, 0.026), 0.05, k.pick([...SIGN, '#efece4']));
    }
    k.thing('books', 0.36, 0.33).thing('board', -0.38, 0.38, undefined, 0.3).tree(-0.42, -0.4, 0.7);
  },
  Garage(k, _L, s) {
    // Two bays, one car on the lift. Those that wait outside belong to somebody.
    k.box(-0.08, 0.02, -0.16, 0.72, 0.28, 0.5, '#d9dcd8', { top: '#8d979c' });
    k.box(-0.08, 0.02, 0.095, 0.66, 0.2, 0.012, '#27323c');
    k.box(-0.25, 0.14, 0.105, 0.28, 0.08, 0.01, '#a5afb4').box(-0.08, 0.02, 0.1, 0.03, 0.22, 0.02, '#d9dcd8');
    k.box(-0.08, 0.243, 0.1, 0.72, 0.054, 0.016, s).rim(-0.08, 0.3, -0.16, 0.73, 0.51, '#b9c0c2', 0.02, 0.014);
    write(k, 'GARAGE', [-0.08, 0.2525, 0.108], 0.035, '#ffffff');
    k.box(0.09, 0.02, 0.17, 0.02, 0.1, 0.02, '#e8a321').box(0.09, 0.115, 0.17, 0.1, 0.012, 0.16, '#e8a321');
    k.car(0.09, 0.17, 0, '#c23b34', 0.127);
    k.drive(-0.26, 0.13);
    k.thing('tyres', 0.38, -0.06);
    drums(k, 0.36, -0.3, '#3b7a9e');
  },
  Fleuriste(k, L) {
    const z = shell(k, L, k.pick(L.wall), 0.52, 0.42, 1, '#6f9f86');
    awning(k, 0, 0.215, z, 0.5, '#e38aa6');
    // Glasshouse on the side, buckets up to the kerb.
    k.box(0.35, 0.02, -0.12, 0.2, 0.16, 0.38, '#cfe6ea', { win: { k: 5, u: 2, v: 1 }, glow: 0 });
    k.gable(0.35, 0.18, -0.12, 0.22, 0.08, 0.4, '#dff0f2', '#cfe6ea', true);
    k.thing('buckets', -0.14, 0.3).thing('buckets', 0.24, 0.3, undefined, 0, 0.02, 0.9);
    k.thing('board', -0.4, 0.38, undefined, 0.3);
    k.tree(-0.42, -0.36, 0.9);
  },
  Boucherie(k, L) {
    const z = shell(k, L, k.pick(L.wall), 0.62, 0.48, 2, '#a8322e');
    awning(k, 0, 0.215, z, 0.58, '#b8352f');
    // A bull's head over the shop.
    k.thing('bull', 0, z + 0.024, undefined, 0, 0.27).thing('board', 0.38, 0.36, undefined, -0.3);
  },
  'Cabinet vétérinaire'(k, L) {
    const z = shell(k, L, k.pick(L.wall), 0.62, 0.46, 2, '#e6f0f2');
    porch(k, 0.02, z, 0.14, '#2f8f9d', 0.08);
    // A paw on a blue disc, a fenced run behind.
    k.thing('paw', 0.24, z + 0.022, undefined, 0, 0.255);
    k.box(-0.28, 0.021, 0.32, 0.3, 0.004, 0.22, '#8dbb62');
    for (const [x, q, w, d] of [
      [-0.28, 0.43, 0.3, 0.01],
      [-0.28, 0.21, 0.3, 0.01],
      [-0.43, 0.32, 0.01, 0.22],
      [-0.13, 0.32, 0.01, 0.22],
    ])
      k.box(x, 0.02, q, w, 0.05, d, '#f0ede4');
    k.thing('dogs', -0.28, 0.32, undefined, 0, 0.024);
    k.tree(0.4, 0.38, 0.8);
  },
  'Atelier d’artiste'(k, L) {
    // A tall studio lit from the north, and works drying outside.
    const wall = k.pick(L.wall);
    k.box(-0.04, 0.02, -0.14, 0.62, 0.3, 0.5, wall, { win: { k: 2, u: 4, v: 1 } });
    teeth(k, -0.04, 0.32, -0.14, 0.62, 0.5, 2, wall, '#6d7986');
    for (let i = 0; i < 5; i++)
      k.thing('easel', -0.34 + i * 0.155, 0.27, k.pick([...SIGN, '#f2c84b', '#8fb8b4']), k.rng(-0.25, 0.25));
    // Something in the garden that nobody dares to ask about.
    k.thing('muse', 0.39, 0);
  },
};

// --- Shops of the high street ---------------------------------------------------------
const STREET: Record<string, Draw> = {
  Supermarché(k, _L, s) {
    // Set back by the length of a car: customers park between the street and the windows.
    const z = hall(k, 0.88, 0.5, 0.27, '#e9ebe6', '#3a4650', true, -0.21);
    // The pylon with the name of the chain, and glazed doors at its foot.
    k.box(-0.24, 0.02, z + 0.02, 0.26, 0.36, 0.06, s).box(-0.24, 0.38, z + 0.02, 0.27, 0.01, 0.07, '#e9ebe6');
    k.box(-0.24, 0.275, z + 0.053, 0.22, 0.07, 0.006, '#ffffff', { glow: 0.5 });
    write(k, 'MARGO', [-0.24, 0.29, z + 0.056], 0.042, s, { glow: 0 });
    porch(k, -0.24, z + 0.05, 0.22, '#e9ebe6', 0.14);
    k.box(0.14, 0.22, z + 0.05, 0.56, 0.012, 0.1, s);
    for (const x of [-0.22, 0.12, 0.3]) k.vent(x, 0.29, -0.24);
    k.drive(0.14, 0.165, 0.66, '#8b9094', [-0.09, 0.063, 0.216, 0.37]);
    for (let i = 0; i < 5; i++) k.box(-0.166 + i * 0.153, 0.026, 0.33, 0.006, 0.001, 0.28, '#f3f4f2');
    // Trolleys in their shelter.
    k.thing('trolleys', -0.42, 0.33);
  },
  Cinéma(k, L, s) {
    // An auditorium without windows, a front as tall as the screen, and the canopy one waits under.
    const wall = k.pick(L.wall),
      trim = '#f3ead6',
      gold = '#d9b04a';
    k.box(0, 0.02, -0.16, 0.78, 0.4, 0.56, wall, { top: '#9aa0a0' }).rim(0, 0.42, -0.16, 0.8, 0.58, trim, 0.03);
    k.box(0, 0.02, -0.16, 0.8, 0.05, 0.58, '#8d8579');
    // Blind walls keep their pilasters, a string course, an emergency door and its lamp.
    for (const q of [-1, 1]) {
      for (let i = 0; i < 4; i++) k.box(q * 0.394, 0.07, -0.41 + i * 0.166, 0.018, 0.33, 0.034, trim);
      k.box(q * 0.394, 0.385, -0.16, 0.022, 0.02, 0.58, trim);
      k.box(q * 0.394, 0.07, -0.243, 0.012, 0.12, 0.075, '#4a4038').box(
        q * 0.4,
        0.2,
        -0.243,
        0.014,
        0.014,
        0.03,
        gold,
        {
          glow: 0.7,
        },
      );
    }
    k.vent(-0.2, 0.42, -0.26).vent(0.16, 0.42, -0.08);
    k.box(-0.02, 0.42, -0.3, 0.16, 0.05, 0.1, '#aab2b6');
    // The front: stone ribs that rise towards the middle, posters behind glass on both sides.
    k.box(0, 0.02, 0.13, 0.8, 0.46, 0.03, wall).box(0, 0.48, 0.13, 0.82, 0.016, 0.05, trim);
    for (let i = 0; i < 7; i++) {
      const u = i - 3;
      k.box(-0.06 + u * 0.052, 0.27, 0.152, 0.018, 0.3 - Math.abs(u) * 0.035, 0.02, i % 2 ? gold : trim, {
        glow: i % 2 ? 0.3 : 0,
      });
    }
    // Foyer: glazed doors between two pillars, a step, a box office.
    k.box(0, 0.02, 0.152, 0.5, 0.17, 0.02, '#2b3a45', { win: { k: 3, u: 4, v: 1 } });
    for (const q of [-1, 1]) {
      k.box(q * 0.265, 0.02, 0.165, 0.03, 0.19, 0.03, trim);
      k.box(q * 0.335, 0.075, 0.152, 0.092, 0.115, 0.012, '#23272b').box(
        q * 0.335,
        0.082,
        0.16,
        0.076,
        0.1,
        0.004,
        k.pick(SIGN),
        {
          glow: 0.35,
        },
      );
      k.box(q * 0.335, 0.115, 0.1625, 0.05, 0.03, 0.002, trim, { glow: 0.35 });
      k.box(q * 0.335, 0.088, 0.1625, 0.058, 0.007, 0.002, trim, { glow: 0.35 });
    }
    k.box(0, 0.02, 0.2, 0.56, 0.008, 0.08, '#d9d4c6').box(0, 0.0285, 0.27, 0.12, 0.002, 0.22, '#a32230');
    // The canopy, thin, hung on two rods, with its white board and a row of bulbs under the edge.
    k.box(0, 0.215, 0.255, 0.8, 0.026, 0.19, s).box(0, 0.209, 0.255, 0.81, 0.006, 0.2, gold);
    k.box(0, 0.241, 0.325, 0.62, 0.062, 0.028, '#fff6da', { glow: 0.75 });
    for (const [y, h] of [
      [0.236, 0.006],
      [0.302, 0.006],
    ])
      k.box(0, y, 0.325, 0.64, h, 0.036, '#23272b');
    for (const y of [0.256, 0.276])
      for (let i = 0; i < 11; i++)
        if ((i * 7 + (y > 0.26 ? 3 : 0)) % 5) k.box(-0.27 + i * 0.054, y, 0.3395, 0.034, 0.011, 0.002, '#23272b');
    for (let i = 0; i < 12; i++) k.box(-0.374 + i * 0.068, 0.203, 0.342, 0.01, 0.008, 0.01, '#ffe9b0', { glow: 1 });
    // The sign one reads from both ends of the street: a tall blade edged with light.
    k.box(0.3, 0.27, 0.2, 0.05, 0.4, 0.11, s)
      .box(0.3, 0.262, 0.2, 0.06, 0.008, 0.12, gold)
      .box(0.3, 0.67, 0.2, 0.06, 0.008, 0.12, gold);
    for (const q of [-1, 1]) {
      for (const z of [0.152, 0.248]) k.box(0.3 + q * 0.026, 0.275, z, 0.003, 0.39, 0.007, '#ffd98a', { glow: 0.9 });
      // The letters stand on the faces that look along the pavement.
      write(k, 'CINEMA', [0.3, 0.605, 0.2], 0.05, '#fff3d0', { side: q, out: 0.026, glow: 1, down: true });
    }
    k.thing('hoops', -0.3, 0.42);
  },
  'Salle de sport'(k, _L, s) {
    // Steel and glass, a court on the roof behind its net.
    k.box(0, 0.02, -0.06, 0.8, 0.3, 0.64, '#59636a', { win: { k: 2, u: 6, v: 2 }, top: '#8d979c' });
    for (let i = 0; i <= 3; i++) k.box(-0.4 + i * 0.267, 0.02, 0.26, 0.02, 0.32, 0.03, '#d9dedf');
    k.box(0, 0.262, 0.268, 0.8, 0.064, 0.03, s).rim(0, 0.32, -0.06, 0.81, 0.65, '#d9dedf', 0.02, 0.014);
    write(k, 'GYM', [-0.27, 0.273, 0.283], 0.042, '#ffffff');
    porch(k, 0, 0.262, 0.24, s, 0.14);
    k.box(0, 0.32, -0.1, 0.62, 0.008, 0.4, '#c8663a');
    const line = (x: number, z: number, w: number, d: number) => k.box(x, 0.3275, z, w, 0.0015, d, '#ffffff');
    line(0, -0.1, 0.006, 0.36);
    for (const q of [-1, 1]) {
      line(q * 0.28, -0.1, 0.006, 0.36);
      line(0, -0.1 + q * 0.18, 0.566, 0.006);
      line(q * 0.17, -0.1, 0.006, 0.13);
      for (const e of [-1, 1]) line(q * 0.225, -0.1 + e * 0.065, 0.11, 0.006);
      // Basket: a post, an arm, a board, a ring.
      k.box(q * 0.302, 0.328, -0.1, 0.008, 0.12, 0.008, STEEL).box(q * 0.285, 0.44, -0.1, 0.04, 0.006, 0.006, STEEL);
      k.box(q * 0.264, 0.418, -0.1, 0.004, 0.042, 0.066, '#f4f6f4');
      k.cyl(q * 0.249, 0.424, -0.1, 0.012, 0.012, 0.003, '#d8543b', 9);
    }
    // Nobody wants a ball in the street: posts and wires all round.
    for (const q of [-1, 1]) {
      for (let i = 0; i <= 4; i++) k.box(-0.33 + i * 0.165, 0.32, -0.1 + q * 0.23, 0.005, 0.16, 0.005, '#4b545a');
      for (const y of [0.36, 0.4, 0.44, 0.478]) {
        k.box(0, y, -0.1 + q * 0.23, 0.66, 0.002, 0.002, '#4b545a');
        k.box(q * 0.33, y, -0.1, 0.002, 0.002, 0.46, '#4b545a');
      }
    }
    // Hoops for bicycles at the door.
    k.thing('hoops', -0.26, 0.4);
  },
  Hôtel(k, L, s) {
    const wall = k.pick(L.wall),
      f = 3 + ((k.r() * 3) | 0),
      h = f * 0.19,
      trim = '#efe9da';
    k.box(0, 0.22, -0.1, 0.76, h, 0.54, wall, { win: { k: 1, u: 6, v: f } });
    k.box(0, 0.02, -0.1, 0.8, 0.2, 0.58, '#e8e4d8', { win: { k: 3, u: 6, v: 1 } });
    dressed(k, [0, 0.22, -0.1], [0.76, h, 0.54], 0.19, 3, trim);
    k.box(0, 0.212, -0.1, 0.83, 0.014, 0.61, trim);
    k.hip(0, 0.22 + h, -0.1, 0.8, 0.13, 0.58, k.pick(['#5b6670', '#6f7a80', '#4f6470']), 0.78, '#8f9da8', {
      k: 1,
      u: 6,
      v: 1,
    });
    // Balconies of the best rooms, over the door.
    for (let i = 0; i < f; i++) {
      const y = 0.226 + i * 0.19;
      k.box(0, y, 0.2, 0.25, 0.009, 0.07, trim).box(0, y + 0.05, 0.232, 0.25, 0.004, 0.004, '#2b3036');
      for (const q of [-1, 1]) k.box(q * 0.123, y + 0.05, 0.2, 0.004, 0.004, 0.066, '#2b3036');
      for (let j = 0; j <= 10; j++) k.box(-0.12 + j * 0.024, y + 0.009, 0.232, 0.0025, 0.042, 0.0025, '#2b3036');
    }
    // The name on a blade at the corner of the building.
    k.box(0.36, 0.3, 0.215, 0.022, 0.34, 0.08, s);
    for (const y of [0.33, 0.61]) k.box(0.36, y, 0.175, 0.01, 0.01, 0.03, '#2b3036');
    for (const side of [-1, 1])
      write(k, 'HOTEL', [0.36, 0.581, 0.215], 0.046, '#fff3d0', { side, out: 0.011, glow: 1, down: true });
    porch(k, 0, 0.19, 0.2, s, 0.13);
    // Canopy down to the kerb, on brass posts, over the carpet.
    k.box(0, 0.187, 0.33, 0.24, 0.01, 0.26, s).box(0, 0.181, 0.459, 0.244, 0.02, 0.005, '#e9d9a0');
    k.box(0, 0.021, 0.34, 0.1, 0.003, 0.24, '#a8322e');
    for (const x of [-0.11, 0.11]) k.cyl(x, 0.02, 0.45, 0.005, 0.005, 0.168, '#d9b04a', 7);
    for (const x of [-0.3, 0.3]) k.cyl(x, 0.02, 0.36, 0.04, 0.05, 0.06, '#8f8a80', 12).tree(x, 0.36, 0.5, 0.07);
  },
  'Grand magasin'(k, L) {
    // Rounded corner, tall bays between pilasters, a dome with a flag.
    const wall = k.pick(L.wall),
      trim = '#efe9da',
      h = 0.6,
      T = 0.24 + h;
    k.box(-0.06, 0.02, -0.08, 0.74, 0.22, 0.7, '#4a3f38', { win: { k: 3, u: 4, v: 1 } });
    k.box(-0.06, 0.24, -0.08, 0.74, h, 0.7, wall, { win: { k: 2, u: 4, v: 3 }, top: '#b4b9bb' });
    k.box(-0.06, 0.23, -0.08, 0.78, 0.016, 0.74, trim);
    dressed(k, [-0.06, 0.24, -0.08], [0.74, h, 0.7], 0.2, 4, trim);
    k.rim(-0.06, T, -0.08, 0.74, 0.7, trim, 0.045);
    k.vent(-0.24, T, -0.2).vent(-0.02, T, -0.26);
    // The turret and its ribs.
    k.cyl(0.28, 0.02, 0.24, 0.17, 0.17, T, wall, 16, { win: { k: 2, u: 8, v: 4 } });
    for (const y of [0.225, 0.43, 0.63]) k.cyl(0.28, y, 0.24, 0.178, 0.178, 0.014, trim, 24);
    k.cyl(0.28, T, 0.24, 0.182, 0.196, 0.024, trim, 24).cyl(0.28, T + 0.024, 0.24, 0.172, 0.172, 0.03, trim, 24);
    // The dome: eight courses of copper that round off, a lantern, the flag.
    const y0 = T + 0.054,
      ring = (t: number) => [0.168 * Math.cos(t * 1.36), 0.17 * Math.sin(t * 1.36)];
    for (let i = 0; i < 6; i++) {
      const [r0, a] = ring(i / 6),
        [r1, e] = ring((i + 1) / 6);
      k.cyl(0.28, y0 + a, 0.24, r0, r1, e - a, '#6f9f92', 24);
    }
    const y1 = y0 + 0.166;
    k.cyl(0.28, y1, 0.24, 0.036, 0.036, 0.045, '#dff0f2', 10, { glow: 0.35 });
    k.cyl(0.28, y1 + 0.045, 0.24, 0.046, 0.004, 0.034, '#6f9f92', 12);
    k.cyl(0.28, y1 + 0.075, 0.24, 0.004, 0.003, 0.13, '#e9d9a0', 7).box(
      0.317,
      y1 + 0.16,
      0.24,
      0.07,
      0.04,
      0.003,
      '#c23a6b',
    );
    for (const x of [-0.34, -0.155, 0.03]) blind(k, x, 0.18, 0.27, 0.16, '#8a2f3a');
  },
  Quincaillerie(k, _L, s) {
    const z = hall(k, 0.72, 0.56, 0.26, '#c49a62', '#3b4a52', false);
    pitched(k, 0, 0.28, -0.06, 0.72, 0.13, 0.56, '#7d8f86', '#c49a62');
    k.box(0, 0.216, z + 0.008, 0.6, 0.054, 0.016, s);
    write(k, 'TOLDO', [0, 0.2255, z + 0.016], 0.036, '#ffffff');
    for (const x of [-0.352, 0.352]) k.box(x, 0.02, z, 0.024, 0.25, 0.02, '#8a5f3a');
    // Ladders, planks and pots in the yard.
    k.thing('planks', 0.425, 0.02, undefined, Math.PI / 2);
    k.thing('ladders', -0.41, 0.3, undefined, 0.2);
    drums(k, -0.2, 0.36, '#e6ebee');
    drums(k, 0.1, 0.36, '#c8543f', 2);
  },
  'Marché couvert'(k) {
    // Cast iron: posts with their brackets, arches between them, a lantern along the ridge.
    const iron = '#3f6f5a',
      X = [-0.4, -0.1333, 0.1333, 0.4];
    for (const z of [-0.36, 0.36]) {
      for (const x of X) {
        k.cyl(x, 0.02, z, 0.02, 0.016, 0.03, iron, 8).cyl(x, 0.05, z, 0.011, 0.009, 0.23, iron, 8);
        k.cyl(x, 0.225, z, 0.01, 0.02, 0.014, iron, 8);
      }
      k.box(0, 0.268, z, 0.84, 0.018, 0.018, iron);
      // Between two posts, an arch of pierced iron.
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 8; j++) {
          const at = (n: number) => [X[i] + 0.012 + (n / 8) * 0.2427, 0.215 + Math.sin((n / 8) * Math.PI) * 0.046],
            [a, p] = at(j),
            [e, q] = at(j + 1),
            v = [
              [a, p, z],
              [e, q, z],
              [e, 0.27, z],
              [a, 0.27, z],
            ];
          k.face(v, iron).face([...v].reverse(), iron);
        }
    }
    for (const x of [-0.4, 0.4]) k.box(x, 0.268, 0, 0.018, 0.018, 0.72, iron);
    k.hip(0, 0.286, 0, 0.94, 0.11, 0.86, '#7f919e', 0.5);
    k.box(0, 0.36, 0, 0.46, 0.075, 0.24, '#dff0f2', { win: { k: 2, u: 6, v: 1 } });
    pitched(k, 0, 0.435, 0, 0.48, 0.06, 0.25, '#7f919e', '#dff0f2');
    write(k, 'HALLES', [0, 0.2895, 0.43], 0.036, '#f0e6c8', { glow: 0.6 });
    // The middle of the back row stays open: customers walk through from one street to the other.
    for (const i of [0, 1, 2, 3, 5])
      k.thing('stall', -0.29 + (i % 3) * 0.29, i < 3 ? 0.2 : -0.2, undefined, i < 3 ? 0 : Math.PI, 0.02, 0.92);
  },
  'Club de jazz'(k) {
    // Dark bricks, a cellar door and neon.
    k.box(0, 0.02, -0.1, 0.64, 0.42, 0.56, '#5a3430', { win: { k: 1, u: 4, v: 2 }, top: '#4a4f54' });
    k.rim(0, 0.44, -0.1, 0.64, 0.56, '#3a2a28', 0.04, 0.02);
    k.box(0, 0.02, 0.186, 0.14, 0.17, 0.014, '#1d1a1f').box(0, 0.2, 0.25, 0.24, 0.016, 0.14, '#7a4a9c', { glow: 0.5 });
    // The word itself, bent out of a neon tube, on its board.
    k.box(-0.2, 0.27, 0.184, 0.19, 0.075, 0.008, '#1d1a1f');
    write(k, 'JAZZ', [-0.2, 0.287, 0.188], 0.042, '#ff5fa8', { glow: 1 });
    k.box(0, 0.217, -0.1, 0.65, 0.012, 0.57, '#3a2a28').box(0, 0.02, -0.1, 0.65, 0.04, 0.57, '#3a2a28');
    // A saxophone made of light.
    k.thing('sax', 0.2, 0.2, undefined, 0, 0.24);
    for (const x of [-0.3, 0.32]) table(k, x, 0.36, '#7a4a9c');
  },
};

/** A piece of dyed cloth on a line: it hangs in folds. */
function cloth(k: Raw, x: number, y: number, z: number, w: number, h: number, c: C) {
  const n = 5,
    P = (i: number, e: number) => [x - w / 2 + (w * i) / n, y - h * e, z + Math.sin(i * 1.9 + x * 20) * 0.006 * e];
  for (let i = 0; i < n; i++) {
    const v = [P(i, 1), P(i + 1, 1), P(i + 1, 0), P(i, 0)];
    k.face(v, c).face([...v].reverse(), c);
  }
}
// --- Workshops and factories -----------------------------------------------------------
type Plant = (k: Raw, lv: number) => number[][];
const CRATE = ['#c8543f', '#3b7a9e', '#d9a53a', '#5d8a56', '#e6ebee', '#7a4a6a'];
const PLANT: Record<string, Plant> = {
  Menuiserie(k) {
    k.box(-0.12, 0.02, -0.16, 0.6, 0.2, 0.46, '#a97c55', { win: { k: 5, u: 4, v: 1 } });
    pitched(k, -0.12, 0.22, -0.16, 0.6, 0.15, 0.46, '#7d8f86', '#a97c55');
    gate(k, -0.045, 0.07, 0.14, 0.15, '#6f4b32');
    // Trunks on one side, planks drying on the other.
    k.thing('logs', 0.355, -0.24).thing('planks', -0.27, 0.27).thing('planks', 0.03, 0.27);
    // The cyclone that sucks up the dust, on its legs, and what it drops.
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      k.box(0.34 + a * 0.05, 0.02, 0.16 + b * 0.05, 0.008, 0.16, 0.008, '#4b545a');
    k.cyl(0.34, 0.09, 0.16, 0.018, 0.062, 0.1, STEEL, 14).cyl(0.34, 0.19, 0.16, 0.062, 0.062, 0.07, STEEL, 14);
    k.cyl(0.34, 0.26, 0.16, 0.066, 0.02, 0.03, STEEL, 14).cyl(0.34, 0.285, 0.16, 0.014, 0.014, 0.04, STEEL, 10);
    k.box(0.24, 0.215, 0.12, 0.17, 0.03, 0.03, STEEL);
    heap(k, 0.35, 0.36, 0.085, 0.062, '#e0c08a');
    return [];
  },
  Brasserie(k, lv) {
    const tops: number[][] = [],
      c = k.pick(['#b46a4c', '#a35d4a', '#c49a62']),
      h = 0.36 + lv * 0.06;
    k.box(-0.14, 0.02, -0.12, 0.56, h, 0.5, c, { win: { k: 1, u: 4, v: 2 } });
    pitched(k, -0.14, 0.02 + h, -0.12, 0.56, 0.16, 0.5, '#7d8f86', c);
    gate(k, -0.21, 0.13, 0.13, 0.15, '#2f5d50');
    for (let i = 0; i < 3; i++) k.thing('vat', 0.32, -0.3 + i * 0.2);
    for (let i = 0; i < 6; i++) k.thing('keg', -0.36 + (i % 3) * 0.085, 0.28 + ((i / 3) | 0) * 0.09, undefined, i);
    chimney(k, tops, -0.36, -0.42, 0.75 + lv * 0.1, c);
    return tops;
  },
  Imprimerie(k) {
    k.box(-0.04, 0.02, -0.1, 0.8, 0.22, 0.56, '#8b98a0', { win: { k: 5, u: 6, v: 1 } });
    teeth(k, -0.04, 0.24, -0.1, 0.8, 0.56, 4, '#8b98a0', '#8f9aa0');
    // The day's front page in a glazed case by the door.
    for (const x of [-0.31, -0.17]) k.box(x, 0.02, 0.27, 0.01, 0.17, 0.01, '#1f2a33');
    k.box(-0.24, 0.07, 0.27, 0.15, 0.115, 0.014, '#1f2a33').box(-0.24, 0.078, 0.2775, 0.134, 0.099, 0.002, '#f4f1ea', {
      glow: 0.3,
    });
    k.box(-0.24, 0.158, 0.279, 0.118, 0.012, 0.002, '#23272b').box(
      -0.268,
      0.114,
      0.279,
      0.062,
      0.036,
      0.002,
      '#7f8a90',
    );
    for (let i = 0; i < 6; i++) k.box(-0.202, 0.146 - i * 0.0065, 0.279, 0.044, 0.0024, 0.002, '#8b9094');
    for (let i = 0; i < 4; i++) k.box(-0.24, 0.104 - i * 0.0062, 0.279, 0.118, 0.0024, 0.002, '#8b9094');
    gate(k, 0.227, 0.18, 0.2, 0.16, '#3b7a9e');
    wicket(k, -0.373, 0.18, '#2f4f7d');
    // Rolls of paper, bundles ready for the night vans.
    for (let i = 0; i < 6; i++) k.thing('reel', 0.08 + (i % 3) * 0.09, 0.26 + ((i / 3) | 0) * 0.1);
    k.thing('pallet', 0.4, 0.3, '#f4f1ea');
    return [];
  },
  'Atelier de confection'(k) {
    const c = k.pick(['#b46a4c', '#a35d4a']);
    k.box(-0.06, 0.02, -0.1, 0.72, 0.56, 0.5, c, { win: { k: 5, u: 6, v: 3 }, top: '#8d979c' });
    k.rim(-0.06, 0.58, -0.1, 0.72, 0.5, '#d8c9b4', 0.04, 0.02);
    gate(k, 0, 0.15, 0.2, 0.15, '#7a3f3a');
    // Water tower of the old mills: staves, hoops, a conical hat. Cloth on the lines.
    for (const x of [-0.05, 0.05])
      for (const z of [-0.05, 0.05]) k.box(-0.24 + x, 0.58, -0.16 + z, 0.009, 0.1, 0.009, '#4a5156');
    k.box(-0.24, 0.676, -0.16, 0.14, 0.008, 0.14, '#4a5156').cyl(-0.24, 0.684, -0.16, 0.074, 0.07, 0.12, '#86613f', 16);
    for (const t of [0.705, 0.74, 0.775]) k.cyl(-0.24, t, -0.16, 0.0755, 0.0755, 0.005, '#3b4146', 16);
    k.cyl(-0.24, 0.804, -0.16, 0.083, 0.003, 0.05, '#59656f', 16);
    for (const z of [0.24, 0.38]) {
      for (const x of [-0.38, 0.38]) k.box(x, 0.02, z, 0.01, 0.15, 0.01, WOOD);
      k.box(0, 0.161, z, 0.76, 0.002, 0.002, '#e8e6df');
      for (let i = 0; i < 7; i++) cloth(k, -0.3 + i * 0.1, 0.162, z, 0.078, 0.1, k.pick(SIGN));
    }
    return [];
  },
  Forge(k) {
    const tops: number[][] = [];
    k.box(0.06, 0.02, -0.14, 0.62, 0.26, 0.48, '#7a5a50', { win: { k: 5, u: 4, v: 1 } });
    pitched(k, 0.06, 0.28, -0.14, 0.62, 0.16, 0.48, '#4f565b', '#7a5a50');
    // The fire shows through the open door.
    gate(k, 0.06, 0.1, 0.25, 0.18, '#59636a', '#ff8a3c');
    for (let i = 0; i < 5; i++)
      k.box(-0.36 + i * 0.03, 0.02, 0.32, 0.014, 0.04 + i * 0.012, 0.22, i % 2 ? '#6b4a3a' : '#59636a');
    heap(k, 0.36, 0.34, 0.085, 0.06, '#4a4d52');
    chimney(k, tops, -0.36, -0.2, 0.95, '#8a4a40');
    return tops;
  },
  'Usine agroalimentaire'(k, lv) {
    const tops: number[][] = [];
    k.box(0.12, 0.02, -0.06, 0.6, 0.24 + lv * 0.03, 0.6, '#e6ebe6', { win: { k: 5, u: 5, v: 1 }, top: '#b9c3c0' });
    panel(k, 0.12, 0.205 + lv * 0.02, 0.24, 0.42, '#3f8f58', 0.04);
    k.rim(0.12, 0.26 + lv * 0.03, -0.06, 0.6, 0.6, '#c9d2ce', 0.022, 0.016);
    for (let i = 0; i < 3; i++) silo(k, -0.33, -0.32 + i * 0.22, 0.095, 0.5, '#dfe4e4');
    // Gangway over the silos, and the pipe that fills them.
    k.box(-0.33, 0.6, -0.1, 0.05, 0.008, 0.52, '#8b979d');
    for (const s of [-1, 1]) {
      k.box(-0.33 + s * 0.024, 0.632, -0.1, 0.003, 0.003, 0.52, '#d9a53a');
      for (let i = 0; i < 6; i++) k.box(-0.33 + s * 0.024, 0.606, -0.35 + i * 0.1, 0.003, 0.028, 0.003, '#d9a53a');
    }
    for (const x of [0, 0.24]) gate(k, x, 0.24, 0.115, 0.14, '#cfd6d8');
    for (const x of [-0.06, 0.06, 0.18, 0.3]) k.thing('pallet', x, 0.4, k.pick(CRATE));
    chimney(k, tops, 0.36, -0.3, 0.7, '#eef2f2');
    return tops;
  },
  Fonderie(k, lv) {
    const tops: number[][] = [];
    k.box(-0.08, 0.02, -0.12, 0.74, 0.36 + lv * 0.04, 0.52, '#6b5a52', { win: { k: 5, u: 5, v: 2 }, top: '#4f565b' });
    teeth(k, -0.08, 0.38 + lv * 0.04, -0.12, 0.74, 0.52, 3, '#6b5a52', '#59636a');
    // The furnace: hoops round its belly, a lip of fire, the pipe that blows into it.
    k.cyl(0.37, 0.02, 0.08, 0.092, 0.092, 0.03, '#5d5a55', 16).cyl(0.37, 0.05, 0.08, 0.085, 0.066, 0.36, '#7a4a40', 16);
    for (const t of [0.12, 0.2, 0.28, 0.36])
      k.cyl(0.37, t, 0.08, 0.0855 - t * 0.045, 0.0855 - t * 0.045, 0.01, '#3b4146', 16);
    k.cyl(0.37, 0.41, 0.08, 0.07, 0.088, 0.03, '#3b4146', 16).cyl(
      0.37,
      0.441,
      0.08,
      0.074,
      0.074,
      0.001,
      '#ff9a4a',
      16,
      {
        glow: 0.9,
      },
    );
    k.box(0.33, 0.3, -0.05, 0.026, 0.026, 0.2, '#59636a');
    gate(k, -0.154, 0.14, 0.24, 0.2, '#59636a', '#ff8a3c');
    // Ingots cooling in the yard.
    for (let i = 0; i < 8; i++)
      k.box(-0.34 + (i % 4) * 0.12, 0.02 + ((i / 4) | 0) * 0.035, 0.34, 0.1, 0.03, 0.07, i % 3 ? '#8f9aa0' : '#c8663a');
    chimney(k, tops, -0.3, -0.43, 1.1, '#8a4a40');
    chimney(k, tops, -0.12, -0.43, 0.95, '#8a4a40');
    return tops;
  },
  'Usine de meubles'(k, lv) {
    const c = k.pick(['#8fa3ad', '#7d8f86', '#c9b79a', '#a5afb4']);
    // Vaulted sheds side by side, planks in front.
    for (let i = 0; i < 3; i++) {
      const x = -0.29 + i * 0.29;
      vaulted(
        k,
        x,
        -0.41,
        0.25,
        0.26,
        0.15 + lv * 0.04,
        c,
        i % 2 ? '#a5afb4' : '#8f9aa0',
        ['#d9a53a', '#3b7a9e', '#c8543f'][i],
      );
      k.thing('planks', x, 0.42);
    }
    return [];
  },
  'Usine électronique'(k, lv) {
    // Clean rooms: white boxes, plenty of air handling, no smoke at all.
    k.box(0, 0.02, -0.08, 0.86, 0.28 + lv * 0.03, 0.62, '#eef1f2', { top: '#c9d0d4' });
    k.box(0, 0.12, 0.236, 0.86, 0.07, 0.012, '#5f8fb0', { win: { k: 2, u: 9, v: 1 } });
    k.rim(0, 0.3 + lv * 0.03, -0.08, 0.87, 0.63, '#dfe4e6', 0.02, 0.014);
    for (let i = 1; i < 9; i++) k.box(-0.43 + i * 0.0956, 0.118, 0.243, 0.006, 0.074, 0.005, '#dfe4e6');
    // A glazed hall under its canopy: badges, and overalls to put on.
    k.box(-0.26, 0.02, 0.27, 0.26, 0.18, 0.1, '#7f9fc4', { win: { k: 2, u: 3, v: 1 }, top: '#e8ecec' });
    k.box(-0.26, 0.2, 0.28, 0.29, 0.012, 0.14, '#eef1f2').box(-0.26, 0.02, 0.323, 0.09, 0.13, 0.006, '#4b545a');
    for (const s of [-1, 1])
      k.box(-0.26 + s * 0.021, 0.026, 0.326, 0.036, 0.118, 0.004, '#9fc4d2', { glow: 0.35 }).box(
        -0.26 + s * 0.13,
        0.02,
        0.34,
        0.008,
        0.18,
        0.008,
        '#c9d0d4',
      );
    // Air handling: units in two rows on their duct.
    const Y = 0.3 + lv * 0.03;
    for (const z of [-0.24, 0]) k.box(0, Y + 0.004, z - 0.075, 0.76, 0.034, 0.05, '#c3cace');
    for (let i = 0; i < 6; i++) k.vent(-0.3 + (i % 3) * 0.3, Y, -0.24 + ((i / 3) | 0) * 0.24, 1.2);
    gate(k, 0.14, 0.23, 0.13, 0.1, '#c9d0d4');
    k.thing('cistern', 0.38, 0.36, undefined, 0, 0.02, 1.2)
      .box(0, 0.021, 0.42, 0.2, 0.004, 0.1, '#8dbb62')
      .tree(-0.04, 0.42, 0.6);
    return [];
  },
  'Usine automobile'(k, lv) {
    const h = 0.24 + lv * 0.03;
    k.box(0, 0.02, -0.16, 0.92, h, 0.5, '#93a3ae', { win: { k: 5, u: 8, v: 1 } });
    teeth(k, 0, 0.02 + h, -0.16, 0.92, 0.5, 5, '#93a3ae', '#8f9aa0');
    panel(k, 0, h - 0.04, 0.092, 0.5, '#c8543f');
    for (const x of [-0.23, 0.23]) gate(k, x, 0.09, 0.2, 0.16, '#cfd6d8');
    // The day's production, in rows.
    const c = ['#c23b34', '#e9ecee', '#2f4f7d', '#3a3f45', '#d9a441', '#5d8a56'];
    for (let i = 0; i < 6; i++) k.car(-0.38 + i * 0.152, 0.35, 0, c[i]);
    return [];
  },
  'Laboratoire pharmaceutique'(k, lv) {
    const f = 2 + lv;
    k.box(-0.14, 0.02, -0.08, 0.5, f * 0.17, 0.62, '#f4f7f8', { win: { k: 2, u: 4, v: f }, top: '#dfe5e8' });
    k.box(0.26, 0.02, -0.14, 0.32, 0.26, 0.5, '#d3e6ea', { win: { k: 2, u: 3, v: 1 }, top: '#8dbb62' });
    k.rim(-0.14, 0.02 + f * 0.17, -0.08, 0.51, 0.63, '#ffffff', 0.024, 0.014);
    k.vent(-0.24, 0.022 + f * 0.17, -0.2, 1.1).vent(-0.06, 0.022 + f * 0.17, -0.2, 1.1);
    k.box(-0.14, 0.022 + f * 0.17, 0.06, 0.2, 0.06, 0.14, '#e9ecee');
    // The way in: two leaves of glass under a canopy.
    k.box(-0.14, 0.02, 0.232, 0.1, 0.13, 0.008, '#4b545a').box(-0.14, 0.158, 0.27, 0.18, 0.01, 0.09, '#2f9dc4');
    for (const s of [-1, 1]) k.box(-0.14 + s * 0.024, 0.026, 0.2365, 0.041, 0.118, 0.004, '#9fc4d2', { glow: 0.4 });
    for (const x of [0.18, 0.32])
      k.cyl(x, 0.28, -0.24, 0.05, 0.05, 0.16, '#e9ecee', 10).cyl(x, 0.44, -0.24, 0.05, 0.015, 0.03, STEEL, 10);
    k.box(-0.14, f * 0.17 - 0.06, 0.236, 0.09, 0.03, 0.012, '#2f9dc4', { glow: 0.8 }).box(
      -0.14,
      f * 0.17 - 0.09,
      0.236,
      0.03,
      0.09,
      0.012,
      '#2f9dc4',
      { glow: 0.8 },
    );
    k.box(0.26, 0.021, 0.3, 0.3, 0.004, 0.26, '#8dbb62').tree(0.2, 0.34, 0.8).tree(0.38, 0.24, 0.7);
    k.drive(-0.28, 0.16);
    return [];
  },
  'Usine robotique'(k, lv) {
    const h = 0.3 + lv * 0.04;
    k.box(-0.06, 0.02, -0.12, 0.78, h, 0.54, '#3f474f', { top: '#59636a' });
    k.box(-0.06, 0.06, 0.156, 0.7, h - 0.1, 0.012, '#8fd8e6', { win: { k: 2, u: 7, v: 2 } });
    k.box(-0.06, 0.02 + h, 0.14, 0.78, 0.03, 0.03, '#4fd0c4', { glow: 0.9 });
    gate(k, 0.15, 0.162, 0.18, 0.17, '#e6ebee');
    for (let i = 0; i <= 7; i++) k.box(-0.41 + i * 0.1, 0.06, 0.164, 0.007, h - 0.1, 0.008, '#23292e');
    k.box(-0.06, 0.05 + h / 2, 0.164, 0.7, 0.007, 0.008, '#23292e');
    // An arm taller than the gate greets visitors.
    k.thing('robot', 0.36, 0.32);
    for (let i = 0; i < 4; i++) k.thing('pallet', -0.36 + i * 0.125, 0.34, k.pick(CRATE));
    for (let i = 0; i < 6; i++) solar(k, -0.3 + (i % 3) * 0.24, 0.02 + h, -0.27 + ((i / 3) | 0) * 0.2, 0.21, 0.16);
    return [];
  },
};

const ALSO: Record<string, OddShop> = {
  Café: 'kiosk',
  Restaurant: 'diner',
  Garage: 'fuel',
  Fleuriste: 'plants',
  'Marché couvert': 'arcade',
};
/** What piles up in the free corners of a yard: every workshop is untidy in its own way. */
function yard(k: Raw, from: number) {
  for (const [x, z] of [
    [-0.4, 0.4],
    [0.4, 0.4],
    [0.4, -0.4],
    [-0.4, -0.4],
    [0, 0.42],
  ]) {
    // Paving is low: whatever stands higher takes the place.
    if (!k.has(0.6) || [-0.06, 0, 0.06].some((q) => k.deck(from, x + q, z) > 0.03 || k.deck(from, x, z + q) > 0.03))
      continue;
    const c = k.pick(CRATE);
    switch ((k.r() * 6) | 0) {
      case 0:
        k.tree(x, z, k.rng(0.6, 1));
        break;
      case 1:
        drums(k, x - 0.03, z - 0.03, c, 2 + ((k.r() * 3) | 0));
        break;
      case 2:
        k.thing('pallet', x, z, c, k.has(0.5) ? 0 : Math.PI / 2);
        break;
      case 3:
        k.thing('cistern', x, z, undefined, 0, 0.02, k.rng(0.7, 1.2));
        break;
      case 4:
        k.thing('reel', x, z, undefined, 0, 0.02, 0.9);
        break;
      default:
        k.thing('skip', x, z, c, 0, 0.02, 0.8);
    }
  }
}
/** Trades that have a drawing here, by level. For the tests, and for whoever adds one. */
export const DRAWN = [Object.keys(CORNER), Object.keys(STREET), Object.keys(PLANT)];
/** Draws a shop that stands alone according to its trade. False when the usual generators should do it. */
export function storefront(k: Raw, b: BuildingDTO, L: Look): boolean {
  const name = tradeOf('com', b.lv, b.g)?.name ?? '',
    draw = b.lv === 1 ? CORNER[name] : b.lv === 2 ? STREET[name] : undefined;
  if (!draw) return false;
  const [from, trees] = [k.p.length, k.trees.length];
  k.plot(PAVE);
  // Some trades have two faces: one never sees the same café at every corner.
  const also = ALSO[name];
  if (also && k.has(0.35)) oddShop(k, L, also);
  else draw(k, L, k.pick(SIGN));
  const turned = k.has(0.5);
  if (turned) k.mirror(from, trees);
  for (const w of k.words.splice(0)) w(turned ? -1 : 1);
  return true;
}
/** Draws a workshop according to its trade and returns its chimneys, or null. */
export function plant(k: Raw, b: BuildingDTO): number[][] | null {
  if (b.look === YARD) {
    k.plot('#b9ad97');
    return depot(k, PAINTS.get(b.id) ?? '#e0a12b');
  }
  const draw = PLANT[tradeOf('ind', b.lv, b.g)?.name ?? ''];
  if (!draw) return null;
  const [from, trees] = [k.p.length, k.trees.length];
  k.plot('#b9b4a8');
  const tops = draw(k, b.lv);
  yard(k, from);
  if (k.has(0.5)) return tops;
  k.mirror(from, trees);
  return tops.map(([x, y, z]) => [-x, y, z]);
}
