/**
 * Every trade has a front of its own: one must know a baker from a chemist without reading the sign. Each drawing belongs
 * to a trade of trades.ts, so that what a building looks like is what people really do in it. Same conventions as
 * build.ts: one cell, front towards +z, ground at 0.02.
 */
import { type BuildingDTO, tradeOf } from '@mandat/shared';
import type { Look, Raw } from './build.ts';
import { type OddShop, oddShop } from './forms.ts';

type C = string;
type Draw = (k: Raw, L: Look, s: C) => void;
const SIGN = ['#d8433b', '#1f6f8b', '#e8a321', '#2f7d57', '#7a4a9c', '#e2683c', '#c23a6b'],
  PAVE = '#cfcdc4',
  WOOD = '#b08a5e',
  STEEL = '#8b979d';

// --- Parts ----------------------------------------------------------------------
/** Striped canopy over a window, `z`: face of the wall. */
function awning(k: Raw, x: number, y: number, z: number, w: number, a: C, b: C = '#ffffff') {
  const n = Math.max(4, Math.round(w * 11)),
    q = w / n;
  for (let i = 0; i < n; i++) {
    const X = x - w / 2 + i * q,
      c = i % 2 ? b : a;
    k.face(
      [
        [X, y - 0.05, z + 0.15],
        [X + q, y - 0.05, z + 0.15],
        [X + q, y, z],
        [X, y, z],
      ],
      c,
    ).box(X + q / 2, y - 0.066, z + 0.149, q, 0.018, 0.004, c);
  }
}
/** Lit panel along the front. */
const panel = (k: Raw, x: number, y: number, z: number, w: number, c: C, h = 0.05) =>
  k.box(x, y, z + 0.01, w, h, 0.02, c, { glow: 0.65 });
/** Table for two under a parasol. */
function table(k: Raw, x: number, z: number, c: C) {
  k.cyl(x, 0.02, z, 0.006, 0.006, 0.15, '#eeeeee', 4)
    .cyl(x, 0.15, z, 0.085, 0, 0.04, c, 8)
    .cyl(x, 0.055, z, 0.036, 0.036, 0.01, '#f4f1ea', 7);
  for (const q of [-0.055, 0.055]) k.box(x + q, 0.02, z, 0.024, 0.03, 0.028, WOOD);
}
/** Crates of fruit on trestles. */
function stall(k: Raw, x: number, z: number, w: number, colours: C[]) {
  k.box(x, 0.02, z, w, 0.05, 0.1, '#a97c55');
  const n = Math.max(2, Math.round(w / 0.075));
  for (let i = 0; i < n; i++)
    for (const r of [-0.024, 0.024])
      k.box(
        x - w / 2 + ((i + 0.5) * w) / n,
        0.07,
        z + r,
        w / n - 0.012,
        0.018,
        0.04,
        colours[(i * 2 + (r > 0 ? 1 : 0)) % colours.length],
      );
}
/** Oil drums, paint, whatever comes in cans. */
const drums = (k: Raw, x: number, z: number, c: C, n = 4) => {
  for (let i = 0; i < n; i++) k.cyl(x + (i % 2) * 0.06, 0.02, z + ((i / 2) | 0) * 0.06, 0.026, 0.026, 0.07, c, 8);
};
function car(k: Raw, x: number, z: number, c: C, y = 0.02) {
  k.box(x, y + 0.014, z, 0.098, 0.03, 0.21, c).box(x, y + 0.044, z, 0.07, 0.034, 0.15, '#27323c', { top: c });
  for (const q of [-1, 1])
    for (const e of [-1, 1]) k.box(x + q * 0.036, y, z + e * 0.075, 0.03, 0.03, 0.034, '#1d2024');
}
/** Usual small building: ground floor with a shopfront, homes above, pitched or flat roof. Returns the face of its front. */
function shell(k: Raw, L: Look, wall: C, w: number, d: number, floors: number, front: C = wall) {
  const z = -0.1;
  k.box(0, 0.02, z, w, 0.2, d, front, { win: { k: 3, u: Math.max(2, Math.round(w * 4)), v: 1 } });
  if (floors > 1) k.box(0, 0.22, z, w, (floors - 1) * 0.19, d, wall, { win: { k: L.win, u: 4, v: floors - 1 } });
  const y = 0.22 + (floors - 1) * 0.19,
    t = k.pick(L.roofs),
    c = k.pick(L.roof);
  if (t === 'gable') k.gable(0, y, z, w + 0.05, 0.16, d + 0.05, c, wall);
  else if (t === 'hip') k.hip(0, y, z, w + 0.05, 0.14, d + 0.05, c, 0.35);
  else if (t === 'mansard') k.hip(0, y, z, w + 0.02, 0.14, d + 0.02, c, 0.76, '#8f9da8', { k: 1, u: 4, v: 1 });
  else {
    k.box(0, y, z, w, 0.012, d, '#c9c6bd', { top: t === 'green' ? '#7fb060' : '#c9c6bd' });
    k.rim(0, y, z, w, d, k.pick(L.trim), 0.035, 0.02).vent(w * 0.2, y + 0.012, z);
  }
  return z + d / 2;
}
/** Large hall for the shops of a city: tall windows below, plain walls above. */
function hall(k: Raw, w: number, d: number, h: number, wall: C, front: C) {
  k.box(0, 0.02, -0.06, w, h, d, wall, { top: '#c9c6bd' });
  k.box(0, 0.02, -0.06 + d / 2 + 0.008, w * 0.92, 0.19, 0.016, front, { win: { k: 3, u: 5, v: 1 } });
  k.rim(0, 0.02 + h, -0.06, w, d, front, 0.03, 0.02);
  return -0.06 + d / 2 + 0.016;
}
const chimney = (k: Raw, tops: number[][], x: number, z: number, h: number, c: C) => {
  // No two chimneys of a town are the same height.
  h *= k.rng(0.85, 1.25);
  k.cyl(x, 0.02, z, 0.05, 0.034, h, c, 8).cyl(x, 0.02 + h * 0.86, z, 0.043, 0.042, 0.05, '#ffffff', 8);
  tops.push([x, h + 0.04, z]);
};
/** Saw-toothed roof, glass to the north. */
function teeth(k: Raw, x: number, y: number, z: number, w: number, d: number, n: number, wall: C, roof: C) {
  const q = w / n;
  for (let i = 0; i < n; i++) {
    const X = x - w / 2 + q * i,
      [a, b] = [z + d / 2, z - d / 2];
    k.face(
      [
        [X, y, a],
        [X + q, y, a],
        [X, y + 0.13, a],
      ],
      wall,
    )
      .face(
        [
          [X + q, y, b],
          [X, y, b],
          [X, y + 0.13, b],
        ],
        wall,
      )
      .face(
        [
          [X + q, y, a],
          [X + q, y, b],
          [X, y + 0.13, b],
          [X, y + 0.13, a],
        ],
        roof,
      )
      .face(
        [
          [X, y, b],
          [X, y, a],
          [X, y + 0.13, a],
          [X, y + 0.13, b],
        ],
        '#cfe6ea',
      );
  }
}

// --- Corner shops -----------------------------------------------------------------
const FRUIT = ['#d8433b', '#e8a321', '#6b9c46', '#f2c84b', '#c96a2b', '#8a3f6a'];
const CORNER: Record<string, Draw> = {
  Boulangerie(k, L) {
    const z = shell(k, L, k.pick(L.wall), 0.66, 0.5, 2, '#e9c27c');
    awning(k, 0, 0.215, z, 0.6, '#c8803a', '#fbf0d8');
    // A golden loaf over the door, and the chimney of the oven.
    for (let i = 0; i < 5; i++)
      k.cyl(-0.09 + i * 0.045, 0.262, z + 0.035, 0.024 + (2 - Math.abs(i - 2)) * 0.007, 0.012, 0.045, '#d9973f', 7);
    k.stack(-0.22, 0.42, -0.26, 0.22, 0.08, 0.08);
    k.box(0.36, 0.02, 0.3, 0.12, 0.09, 0.06, '#7a4a32').box(0.36, 0.11, 0.3, 0.1, 0.012, 0.05, '#d9973f');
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
    k.cyl(0.24, 0.3, z + 0.03, 0.026, 0.04, 0.05, '#ffffff', 10).box(
      0.285,
      0.315,
      z + 0.03,
      0.014,
      0.024,
      0.01,
      '#ffffff',
    );
  },
  Restaurant(k, L, s) {
    const z = shell(k, L, k.pick(L.wall), 0.74, 0.5, 2, '#5a2f2a');
    k.box(0, 0.2, z + 0.1, 0.74, 0.012, 0.2, '#8a3a34');
    for (const x of [-0.36, 0.36]) k.box(x, 0.02, z + 0.19, 0.014, 0.18, 0.014, '#e9d9a0');
    for (const x of [-0.24, 0, 0.24]) table(k, x, 0.36, '#ffffff');
    panel(k, 0, 0.235, z, 0.4, s);
    for (const x of [-0.43, 0.43]) k.cyl(x, 0.02, 0.42, 0.035, 0.045, 0.05, '#a35d4a', 8).tree(x, 0.42, 0.45, 0.06);
    // The kitchen lets the whole street know what is cooking.
    k.cyl(0.24, 0.42, -0.3, 0.028, 0.028, 0.22, STEEL, 8).cyl(0.24, 0.64, -0.3, 0.045, 0.02, 0.03, STEEL, 8);
  },
  Épicerie(k, L) {
    const z = shell(k, L, k.pick(L.wall), 0.7, 0.48, k.has(0.5) ? 2 : 1, '#3f7d4c');
    awning(k, 0, 0.215, z, 0.68, '#3f8f58');
    stall(k, -0.2, z + 0.1, 0.28, FRUIT);
    stall(k, 0.2, z + 0.1, 0.28, FRUIT.slice(2));
    k.box(0.4, 0.02, 0.34, 0.1, 0.07, 0.1, '#a97c55', { top: '#e8a321' });
    k.box(-0.4, 0.02, 0.4, 0.07, 0.12, 0.012, '#2b3a32', { ry: 0.3 });
  },
  'Salon de coiffure'(k, L, s) {
    const z = shell(k, L, k.pick(L.wall), 0.56, 0.46, 2, '#f1e3e6');
    panel(k, 0, 0.215, z, 0.5, s);
    // The turning pole.
    for (let i = 0; i < 6; i++)
      k.cyl(0.25, 0.06 + i * 0.026, z + 0.05, 0.02, 0.02, 0.026, ['#d8433b', '#ffffff', '#2f5fa8'][i % 3], 8);
    k.cyl(0.25, 0.216, z + 0.05, 0.026, 0.012, 0.02, '#e9ecee', 8).cyl(
      0.25,
      0.04,
      z + 0.05,
      0.026,
      0.026,
      0.02,
      '#e9ecee',
      8,
    );
    k.box(-0.2, 0.02, 0.32, 0.2, 0.03, 0.06, WOOD).tree(0.42, 0.36, 0.7);
  },
  Pharmacie(k) {
    k.box(0, 0.02, -0.08, 0.7, 0.24, 0.56, '#f4f7f4', { win: { k: 3, u: 3, v: 1 }, top: '#d6d9d6' });
    k.rim(0, 0.26, -0.08, 0.7, 0.56, '#2f9d62', 0.05, 0.02);
    for (const [w, h] of [
      [0.13, 0.044],
      [0.044, 0.13],
    ])
      k.box(0.3, 0.37 - h / 2, 0.24, w, h, 0.04, '#3ddc84', { glow: 1 });
    k.box(-0.24, 0.02, 0.34, 0.2, 0.03, 0.06, WOOD).tree(0.42, 0.4, 0.7);
  },
  Librairie(k, _L) {
    // The front is a shelf.
    k.box(0, 0.02, -0.1, 0.66, 0.44, 0.52, '#efe6d2', { win: { k: 1, u: 4, v: 2 }, top: '#8a7a64' });
    for (let i = 0; i < 9; i++)
      k.box(-0.29 + i * 0.0725, 0.04, 0.18, 0.062, k.rng(0.26, 0.42), 0.05, k.pick([...SIGN, '#efece4', '#3a4452']));
    k.box(0, 0.02, 0.24, 0.12, 0.16, 0.02, '#2b3a45').tree(-0.42, 0.36, 0.7);
    stall(k, 0.26, 0.36, 0.24, SIGN);
  },
  Garage(k, _L, s) {
    // Two bays, one car on the lift, others waiting outside.
    k.box(-0.08, 0.02, -0.16, 0.72, 0.28, 0.5, '#d9dcd8', { top: '#8d979c' });
    k.box(-0.08, 0.02, 0.095, 0.66, 0.2, 0.012, '#27323c');
    k.box(-0.25, 0.14, 0.105, 0.28, 0.08, 0.01, '#a5afb4').box(-0.08, 0.02, 0.1, 0.03, 0.22, 0.02, '#d9dcd8');
    panel(k, -0.08, 0.245, 0.1, 0.72, s);
    k.box(0.09, 0.02, 0.17, 0.02, 0.1, 0.02, '#e8a321').box(0.09, 0.115, 0.17, 0.1, 0.012, 0.16, '#e8a321');
    car(k, 0.09, 0.17, '#c23b34', 0.127);
    car(k, -0.26, 0.32, k.pick(['#e9ecee', '#2f4f7d', '#d9a441']));
    car(k, 0.39, 0.3, k.pick(['#3a3f45', '#8fa3ad', '#5d8a56']));
    for (let i = 0; i < 4; i++) k.cyl(0.38, 0.02 + i * 0.022, -0.06, 0.04, 0.04, 0.02, '#23272b', 9);
    drums(k, 0.36, -0.3, '#3b7a9e');
  },
  Fleuriste(k, L) {
    const z = shell(k, L, k.pick(L.wall), 0.52, 0.42, 1, '#6f9f86');
    awning(k, 0, 0.215, z, 0.5, '#e38aa6');
    // Glasshouse on the side, buckets up to the kerb.
    k.box(0.35, 0.02, -0.12, 0.2, 0.16, 0.38, '#cfe6ea', { win: { k: 5, u: 2, v: 1 }, glow: 0 });
    k.gable(0.35, 0.18, -0.12, 0.22, 0.08, 0.4, '#dff0f2', '#cfe6ea', true);
    for (let i = 0; i < 14; i++) {
      const x = -0.36 + (i % 7) * 0.115,
        q = 0.26 + ((i / 7) | 0) * 0.12;
      k.cyl(x, 0.02, q, 0.018, 0.024, 0.04, '#9aa6ac', 6).cyl(
        x,
        0.06,
        q,
        0.034,
        0.012,
        0.035,
        k.pick(['#e36a86', '#f2c84b', '#b06fc4', '#ffffff', '#e2683c']),
        6,
      );
    }
    k.tree(-0.42, -0.36, 0.9);
  },
  Boucherie(k, L) {
    const z = shell(k, L, k.pick(L.wall), 0.62, 0.48, 2, '#a8322e');
    awning(k, 0, 0.215, z, 0.58, '#b8352f');
    // A bull's head over the shop.
    k.box(0, 0.29, z + 0.03, 0.06, 0.07, 0.05, '#d9a441').box(0, 0.275, z + 0.055, 0.04, 0.035, 0.03, '#e8c06a');
    for (const q of [-1, 1]) k.box(q * 0.048, 0.345, z + 0.03, 0.05, 0.014, 0.014, '#f4f1ea', { ry: q * 0.3 });
    k.box(0.38, 0.02, 0.36, 0.09, 0.14, 0.012, '#2b3a32', { ry: -0.3 });
  },
  'Cabinet vétérinaire'(k, L) {
    const z = shell(k, L, k.pick(L.wall), 0.62, 0.46, 1, '#e6f0f2');
    panel(k, 0, 0.215, z, 0.44, '#2f8f9d');
    // A paw on a blue disc, a fenced run behind.
    k.cyl(0.24, 0.27, z + 0.012, 0.055, 0.055, 0.012, '#2f8f9d', 12);
    k.box(0.24, 0.284, z + 0.012, 0.04, 0.006, 0.034, '#ffffff');
    for (const q of [-0.024, -0.008, 0.008, 0.024]) k.box(0.24 + q, 0.284, z - 0.018, 0.011, 0.006, 0.014, '#ffffff');
    k.box(-0.28, 0.021, 0.32, 0.3, 0.004, 0.22, '#8dbb62');
    for (const [x, q, w, d] of [
      [-0.28, 0.43, 0.3, 0.01],
      [-0.28, 0.21, 0.3, 0.01],
      [-0.43, 0.32, 0.01, 0.22],
      [-0.13, 0.32, 0.01, 0.22],
    ])
      k.box(x, 0.02, q, w, 0.05, d, '#f0ede4');
    for (const [x, q, c] of [
      [-0.34, 0.3, '#a97c55'],
      [-0.22, 0.36, '#3a3f45'],
    ] as const)
      k.box(x, 0.034, q, 0.05, 0.024, 0.022, c).box(x + 0.03, 0.05, q, 0.02, 0.02, 0.018, c);
    k.tree(0.4, 0.38, 0.8);
  },
  'Atelier d’artiste'(k, L) {
    // A tall studio lit from the north, and works drying outside.
    const wall = k.pick(L.wall);
    k.box(-0.04, 0.02, -0.14, 0.62, 0.3, 0.5, wall, { win: { k: 2, u: 4, v: 1 } });
    teeth(k, -0.04, 0.32, -0.14, 0.62, 0.5, 2, wall, '#6d7986');
    for (let i = 0; i < 5; i++) {
      const x = -0.34 + i * 0.16;
      k.box(x, 0.05, 0.24, 0.11, 0.1, 0.01, k.pick([...SIGN, '#f2c84b', '#8fb8b4'])).box(
        x,
        0.02,
        0.232,
        0.012,
        0.14,
        0.012,
        WOOD,
      );
    }
    // Something in the garden that nobody dares to ask about.
    k.cyl(0.38, 0.02, 0.0, 0.05, 0.05, 0.03, '#a9a294', 8)
      .cyl(0.38, 0.05, 0, 0.012, 0.03, 0.12, '#c9603f', 6)
      .cyl(0.38, 0.17, 0, 0.05, 0.012, 0.09, '#3b7a9e', 5)
      .cyl(0.38, 0.26, 0, 0.014, 0.04, 0.06, '#e8a321', 6);
  },
};

// --- Shops of the high street ---------------------------------------------------------
const STREET: Record<string, Draw> = {
  Supermarché(k, _L, s) {
    const z = hall(k, 0.88, 0.6, 0.27, '#e9ebe6', '#3a4650');
    k.box(-0.24, 0.02, z + 0.02, 0.26, 0.36, 0.06, s).box(-0.24, 0.27, z + 0.052, 0.18, 0.07, 0.008, '#ffffff', {
      glow: 1,
    });
    k.box(0.14, 0.22, z + 0.05, 0.56, 0.012, 0.1, s);
    for (const x of [-0.22, 0.12, 0.3]) k.vent(x, 0.29, -0.16);
    ['#e9ecee', '#2f4f7d', '#c23b34', '#3a3f45'].forEach((c, i) => {
      if (i !== 1 || k.has(0.6)) car(k, -0.1 + i * 0.15, 0.37, c);
    });
    // Trolleys in their shelter.
    for (let i = 0; i < 4; i++) k.box(-0.42, 0.03, 0.3 + i * 0.035, 0.05, 0.05, 0.024, '#b9c3c9');
  },
  Cinéma(k, L, s) {
    k.box(0, 0.02, -0.12, 0.76, 0.42, 0.6, k.pick(L.wall), { top: '#9aa0a0' });
    k.box(0, 0.02, 0.19, 0.7, 0.18, 0.03, '#2b3a45', { win: { k: 3, u: 3, v: 1 } });
    k.box(0, 0.21, 0.28, 0.8, 0.06, 0.2, s).box(0, 0.225, 0.385, 0.72, 0.034, 0.008, '#fff3c4', { glow: 1 });
    k.box(0.3, 0.27, 0.22, 0.09, 0.4, 0.05, s);
    for (let i = 0; i < 5; i++) k.cyl(0.3, 0.31 + i * 0.07, 0.25, 0.016, 0.016, 0.03, '#ffe08a', 6, { glow: 1 });
    for (const x of [-0.22, -0.02]) k.box(x, 0.29, 0.186, 0.13, 0.12, 0.01, k.pick(SIGN), { glow: 0.35 });
  },
  'Salle de sport'(k, _L, s) {
    k.box(0, 0.02, -0.06, 0.8, 0.3, 0.64, '#3a4148', { win: { k: 2, u: 6, v: 1 }, top: '#59636a' });
    k.box(0, 0.3, 0.27, 0.8, 0.06, 0.02, s, { glow: 0.8 });
    k.box(0, 0.32, -0.1, 0.62, 0.008, 0.4, '#c8663a').box(0, 0.33, -0.1, 0.008, 0.002, 0.4, '#ffffff');
    for (const x of [-0.31, 0.31])
      k.box(x, 0.32, -0.1, 0.01, 0.13, 0.01, '#eeeeee').box(x * 0.94, 0.42, -0.1, 0.01, 0.06, 0.1, '#ffffff');
    // Bicycles at the door.
    for (let i = 0; i < 5; i++) k.box(-0.3 + i * 0.05, 0.02, 0.38, 0.008, 0.05, 0.09, i % 2 ? '#c23b34' : '#3b7a9e');
  },
  Hôtel(k, L, s) {
    const wall = k.pick(L.wall),
      f = 3 + ((k.r() * 3) | 0),
      h = f * 0.19;
    k.box(0, 0.22, -0.1, 0.76, h, 0.54, wall, { win: { k: 1, u: 6, v: f } });
    k.box(0, 0.02, -0.1, 0.8, 0.2, 0.58, '#e8e4d8', { win: { k: 3, u: 5, v: 1 } });
    k.hip(0, 0.22 + h, -0.1, 0.8, 0.14, 0.58, k.pick(L.roof), 0.6);
    for (let i = 0; i < 5; i++) k.box(0.41, 0.3 + i * 0.075, 0.1, 0.05, 0.06, 0.02, s, { glow: 0.9 });
    k.box(0, 0.2, 0.3, 0.26, 0.014, 0.2, s).box(0, 0.021, 0.36, 0.1, 0.004, 0.2, '#a8322e');
    for (const x of [-0.11, 0.11]) k.box(x, 0.02, 0.39, 0.012, 0.18, 0.012, '#e9d9a0');
    for (const x of [-0.3, 0.3]) k.cyl(x, 0.02, 0.36, 0.04, 0.05, 0.06, '#8f8a80', 8).tree(x, 0.36, 0.5, 0.07);
  },
  'Grand magasin'(k, L) {
    // Rounded corner, tall bays, a dome with a flag.
    const wall = k.pick(L.wall),
      f = 3,
      h = f * 0.2;
    k.box(-0.06, 0.02, -0.08, 0.74, 0.22, 0.7, '#4a3f38', { win: { k: 3, u: 4, v: 1 } });
    k.box(-0.06, 0.24, -0.08, 0.74, h, 0.7, wall, { win: { k: 2, u: 5, v: f }, top: '#b4b9bb' });
    k.cyl(0.28, 0.02, 0.24, 0.17, 0.17, 0.24 + h, wall, 12, { win: { k: 2, u: 8, v: f + 1 } });
    k.cyl(0.28, 0.24 + h, 0.24, 0.18, 0.12, 0.08, '#6f9f92', 12)
      .cyl(0.28, 0.32 + h, 0.24, 0.12, 0.02, 0.08, '#6f9f92', 12)
      .cyl(0.28, 0.4 + h, 0.24, 0.005, 0.004, 0.16, '#e9d9a0', 4)
      .box(0.32, 0.5 + h, 0.24, 0.07, 0.04, 0.004, '#c23a6b');
    k.box(-0.06, 0.23, -0.08, 0.78, 0.02, 0.74, '#e9d9a0').rim(-0.06, 0.24 + h, -0.08, 0.74, 0.7, '#e8e4d8', 0.045);
    awning(k, -0.16, 0.225, 0.27, 0.48, '#8a2f3a', '#8a2f3a');
  },
  Quincaillerie(k, _L, s) {
    const z = hall(k, 0.72, 0.56, 0.26, '#c49a62', '#3b4a52');
    k.gable(0, 0.28, -0.06, 0.76, 0.12, 0.6, '#7d8f86', '#c49a62');
    panel(k, 0, 0.225, z, 0.6, s, 0.055);
    // Ladders, planks and pots in the yard.
    for (let i = 0; i < 5; i++) k.box(0.42, 0.02 + i * 0.016, 0.06, 0.05, 0.013, 0.4, i % 2 ? '#b08a5e' : '#d8b183');
    for (const x of [-0.42, -0.385]) k.box(x, 0.02, 0.22, 0.008, 0.24, 0.008, '#d9a53a');
    for (let i = 0; i < 5; i++) k.box(-0.402, 0.05 + i * 0.045, 0.22, 0.04, 0.006, 0.006, '#d9a53a');
    drums(k, -0.2, 0.36, '#e6ebee');
    drums(k, 0.1, 0.36, '#c8543f', 2);
  },
  'Marché couvert'(k) {
    // Iron posts and a long lantern roof.
    for (const x of [-0.4, -0.13, 0.13, 0.4])
      for (const z of [-0.36, 0.36]) k.cyl(x, 0.02, z, 0.012, 0.012, 0.26, '#3f6f5a', 6);
    k.hip(0, 0.28, 0, 0.94, 0.12, 0.86, '#7f919e', 0.5).box(0, 0.39, 0, 0.44, 0.06, 0.3, '#dff0f2', {
      win: { k: 2, u: 5, v: 1 },
    });
    k.gable(0, 0.45, 0, 0.48, 0.07, 0.36, '#7f919e', '#dff0f2');
    for (let i = 0; i < 6; i++) stall(k, -0.28 + (i % 3) * 0.28, i < 3 ? 0.2 : -0.2, 0.22, FRUIT.slice(i % 3));
  },
  'Club de jazz'(k) {
    // Dark bricks, a cellar door and neon.
    k.box(0, 0.02, -0.1, 0.64, 0.42, 0.56, '#5a3430', { win: { k: 1, u: 4, v: 2 }, top: '#4a4f54' });
    k.rim(0, 0.44, -0.1, 0.64, 0.56, '#3a2a28', 0.04, 0.02);
    k.box(0, 0.02, 0.186, 0.14, 0.17, 0.014, '#1d1a1f').box(0, 0.2, 0.25, 0.24, 0.016, 0.14, '#7a4a9c', { glow: 0.5 });
    k.box(-0.22, 0.24, 0.2, 0.1, 0.15, 0.02, '#ff5fa8', { glow: 1 });
    // A saxophone made of light.
    k.box(0.22, 0.25, 0.2, 0.016, 0.16, 0.016, '#ffc94a', { glow: 1 })
      .box(0.25, 0.245, 0.2, 0.06, 0.016, 0.016, '#ffc94a', { glow: 1 })
      .cyl(0.28, 0.25, 0.2, 0.012, 0.03, 0.06, '#ffc94a', 8, { glow: 1 });
    for (const x of [-0.3, 0.32]) table(k, x, 0.36, '#7a4a9c');
  },
};

// --- Workshops and factories -----------------------------------------------------------
type Plant = (k: Raw, lv: number) => number[][];
const CRATE = ['#c8543f', '#3b7a9e', '#d9a53a', '#5d8a56', '#e6ebee', '#7a4a6a'];
const PLANT: Record<string, Plant> = {
  Menuiserie(k) {
    k.box(-0.12, 0.02, -0.16, 0.6, 0.2, 0.46, '#a97c55', { win: { k: 5, u: 4, v: 1 } });
    k.gable(-0.12, 0.22, -0.16, 0.66, 0.16, 0.52, '#7d8f86', '#a97c55');
    // Trunks on one side, planks drying on the other.
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < 4 - r; i++)
        k.box(0.36, 0.02 + r * 0.05, -0.32 + r * 0.03 + i * 0.062, 0.2, 0.048, 0.05, i % 2 ? '#7a5a3f' : '#6b4f38');
    for (let q = 0; q < 2; q++)
      for (let i = 0; i < 6; i++)
        k.box(-0.26 + q * 0.3, 0.02 + i * 0.022, 0.26, 0.24, 0.015, 0.12, i % 2 ? '#d8b183' : '#c89b68');
    k.cyl(0.34, 0.02, 0.18, 0.05, 0.09, 0.16, STEEL, 8).cyl(0.34, 0.18, 0.18, 0.09, 0.02, 0.05, STEEL, 8);
    k.cyl(0.34, 0.02, 0.36, 0.09, 0, 0.09, '#e0c08a', 9);
    return [];
  },
  Brasserie(k, lv) {
    const tops: number[][] = [],
      c = k.pick(['#b46a4c', '#a35d4a', '#c49a62']),
      h = 0.36 + lv * 0.06;
    k.box(-0.14, 0.02, -0.12, 0.56, h, 0.5, c, { win: { k: 1, u: 4, v: 2 } });
    k.gable(-0.14, 0.02 + h, -0.12, 0.58, 0.16, 0.54, '#7d8f86', c);
    for (let i = 0; i < 3; i++)
      k.cyl(0.32, 0.02, -0.3 + i * 0.2, 0.08, 0.08, 0.3, '#c9804a', 12).cyl(
        0.32,
        0.32,
        -0.3 + i * 0.2,
        0.08,
        0.02,
        0.07,
        '#d9935a',
        12,
      );
    for (let i = 0; i < 6; i++)
      k.cyl(-0.36 + (i % 3) * 0.085, 0.02, 0.28 + ((i / 3) | 0) * 0.09, 0.036, 0.036, 0.08, '#9b7450', 8);
    chimney(k, tops, -0.32, -0.3, 0.75 + lv * 0.1, c);
    return tops;
  },
  Imprimerie(k) {
    k.box(-0.04, 0.02, -0.1, 0.8, 0.22, 0.56, '#8b98a0', { win: { k: 5, u: 6, v: 1 } });
    teeth(k, -0.04, 0.24, -0.1, 0.8, 0.56, 4, '#8b98a0', '#8f9aa0');
    k.box(-0.24, 0.02, 0.2, 0.26, 0.4, 0.06, '#1f2a33').box(-0.24, 0.16, 0.234, 0.18, 0.2, 0.008, '#f4f1ea', {
      glow: 0.3,
    });
    // Rolls of paper, bundles ready for the night vans.
    for (let i = 0; i < 6; i++)
      k.cyl(0.08 + (i % 3) * 0.09, 0.02, 0.26 + ((i / 3) | 0) * 0.1, 0.04, 0.04, 0.08, '#f4f1ea', 10);
    for (let i = 0; i < 3; i++) k.box(0.4, 0.02 + i * 0.03, 0.3, 0.1, 0.027, 0.1, i % 2 ? '#d8d2c2' : '#ffffff');
    return [];
  },
  'Atelier de confection'(k) {
    const c = k.pick(['#b46a4c', '#a35d4a']);
    k.box(-0.06, 0.02, -0.1, 0.72, 0.56, 0.5, c, { win: { k: 5, u: 6, v: 3 }, top: '#8d979c' });
    k.rim(-0.06, 0.58, -0.1, 0.72, 0.5, '#d8c9b4', 0.04, 0.02);
    // Water tower of the old mills, cloth on the lines.
    for (const x of [-0.05, 0.05])
      for (const z of [-0.05, 0.05]) k.box(-0.24 + x, 0.58, -0.16 + z, 0.01, 0.1, 0.01, '#4a5156');
    k.cyl(-0.24, 0.68, -0.16, 0.08, 0.08, 0.12, '#86613f', 10).cyl(-0.24, 0.8, -0.16, 0.09, 0, 0.06, '#59656f', 10);
    for (const z of [0.24, 0.38]) {
      for (const x of [-0.38, 0.38]) k.box(x, 0.02, z, 0.01, 0.15, 0.01, WOOD);
      for (let i = 0; i < 7; i++) k.box(-0.3 + i * 0.1, 0.06, z, 0.08, 0.1, 0.005, k.pick(SIGN));
    }
    return [];
  },
  Forge(k) {
    const tops: number[][] = [];
    k.box(0.06, 0.02, -0.14, 0.62, 0.26, 0.48, '#7a5a50', { win: { k: 5, u: 4, v: 1 } });
    k.gable(0.06, 0.28, -0.14, 0.66, 0.16, 0.52, '#4f565b', '#7a5a50');
    // The fire shows through the open door.
    k.box(0.06, 0.02, 0.104, 0.2, 0.17, 0.012, '#ff8a3c', { glow: 1 }).box(
      0.06,
      0.02,
      0.2,
      0.05,
      0.04,
      0.08,
      '#3a3f45',
    );
    for (let i = 0; i < 5; i++)
      k.box(-0.36 + i * 0.03, 0.02, 0.32, 0.014, 0.04 + i * 0.012, 0.22, i % 2 ? '#6b4a3a' : '#59636a');
    k.cyl(0.36, 0.02, 0.34, 0.09, 0, 0.09, '#2a2c2f', 8);
    chimney(k, tops, -0.36, -0.2, 0.95, '#8a4a40');
    return tops;
  },
  'Usine agroalimentaire'(k, lv) {
    const tops: number[][] = [];
    k.box(0.12, 0.02, -0.06, 0.6, 0.24 + lv * 0.03, 0.6, '#e6ebe6', { win: { k: 5, u: 5, v: 1 }, top: '#b9c3c0' });
    panel(k, 0.12, 0.2, 0.24, 0.42, '#3f8f58');
    for (let i = 0; i < 3; i++) {
      k.cyl(-0.33, 0.02, -0.32 + i * 0.22, 0.1, 0.1, 0.5, '#dfe4e4', 12);
      k.cyl(-0.33, 0.52, -0.32 + i * 0.22, 0.1, 0.02, 0.08, '#b9c3c9', 12);
    }
    k.box(-0.33, 0.6, -0.1, 0.03, 0.02, 0.56, '#d9a53a');
    for (const x of [-0.04, 0.12, 0.28]) k.box(x, 0.02, 0.36, 0.1, 0.09, 0.2, k.pick(CRATE), { top: '#eceeea' });
    chimney(k, tops, 0.36, -0.3, 0.7, '#eef2f2');
    return tops;
  },
  Fonderie(k, lv) {
    const tops: number[][] = [];
    k.box(-0.08, 0.02, -0.12, 0.74, 0.36 + lv * 0.04, 0.52, '#6b5a52', { win: { k: 5, u: 5, v: 2 }, top: '#4f565b' });
    teeth(k, -0.08, 0.38 + lv * 0.04, -0.12, 0.74, 0.52, 3, '#6b5a52', '#59636a');
    k.cyl(0.35, 0.02, 0.1, 0.1, 0.075, 0.42, '#7a4a40', 10).cyl(0.35, 0.44, 0.1, 0.08, 0.1, 0.05, '#ff9a4a', 10, {
      glow: 0.9,
    });
    k.box(-0.2, 0.02, 0.146, 0.22, 0.2, 0.012, '#ff8a3c', { glow: 0.9 });
    // Ingots cooling in the yard.
    for (let i = 0; i < 8; i++)
      k.box(-0.34 + (i % 4) * 0.12, 0.02 + ((i / 4) | 0) * 0.035, 0.34, 0.1, 0.03, 0.07, i % 3 ? '#8f9aa0' : '#c8663a');
    chimney(k, tops, -0.38, -0.36, 1.1, '#8a4a40');
    chimney(k, tops, -0.22, -0.4, 0.95, '#8a4a40');
    return tops;
  },
  'Usine de meubles'(k, lv) {
    const n = 3,
      w = 0.27,
      c = k.pick(['#8fa3ad', '#7d8f86', '#c9b79a', '#a5afb4']);
    // Vaulted sheds side by side, planks in front.
    for (let i = 0; i < n; i++) {
      const x = -0.29 + i * 0.29,
        h = 0.14 + lv * 0.04,
        N = 6,
        P = (t: number, z: number) => [x + Math.cos(t) * (w / 2), 0.02 + h + Math.sin(t) * 0.11, z];
      k.box(x, 0.02, -0.08, w, h, 0.66, c, { win: { k: 5, u: 2, v: 1, d: 5 } });
      for (let q = 0; q < N; q++) {
        const a = (q / N) * Math.PI,
          e = ((q + 1) / N) * Math.PI;
        k.face([P(a, 0.25), P(a, -0.41), P(e, -0.41), P(e, 0.25)], q % 3 ? '#a5afb4' : '#8f9aa0');
        k.face([P(a, 0.25), P(e, 0.25), [x, 0.02 + h, 0.25]], c);
      }
      k.box(x, 0.02, 0.258, 0.16, 0.13, 0.014, ['#d9a53a', '#3b7a9e', '#c8543f'][i]);
      for (let q = 0; q < 4; q++) k.box(x, 0.02 + q * 0.02, 0.4, 0.18, 0.015, 0.08, q % 2 ? '#d8b183' : '#c89b68');
    }
    return [];
  },
  'Usine électronique'(k, lv) {
    // Clean rooms: white boxes, plenty of air handling, no smoke at all.
    k.box(0, 0.02, -0.08, 0.86, 0.28 + lv * 0.03, 0.62, '#eef1f2', { top: '#c9d0d4' });
    k.box(0, 0.12, 0.236, 0.86, 0.07, 0.012, '#5f8fb0', { win: { k: 2, u: 9, v: 1 } });
    k.box(-0.26, 0.02, 0.27, 0.26, 0.18, 0.1, '#7f9fc4', { win: { k: 2, u: 3, v: 1 }, top: '#e8ecec' });
    for (let i = 0; i < 6; i++) k.vent(-0.3 + (i % 3) * 0.3, 0.3 + lv * 0.03, -0.24 + ((i / 3) | 0) * 0.24, 1.2);
    k.cyl(0.36, 0.02, 0.36, 0.06, 0.06, 0.16, '#dfe9ea', 10)
      .box(0.06, 0.021, 0.38, 0.3, 0.004, 0.14, '#8dbb62')
      .tree(0.02, 0.4, 0.7);
    return [];
  },
  'Usine automobile'(k, lv) {
    const h = 0.24 + lv * 0.03;
    k.box(0, 0.02, -0.16, 0.92, h, 0.5, '#93a3ae', { win: { k: 5, u: 8, v: 1 } });
    teeth(k, 0, 0.02 + h, -0.16, 0.92, 0.5, 5, '#93a3ae', '#8f9aa0');
    panel(k, 0, h - 0.04, 0.092, 0.5, '#c8543f');
    // The day's production, in rows.
    const c = ['#c23b34', '#e9ecee', '#2f4f7d', '#3a3f45', '#d9a441', '#5d8a56'];
    for (let i = 0; i < 6; i++) car(k, -0.38 + i * 0.152, 0.35, c[i]);
    return [];
  },
  'Laboratoire pharmaceutique'(k, lv) {
    const f = 2 + lv;
    k.box(-0.14, 0.02, -0.08, 0.5, f * 0.17, 0.62, '#f4f7f8', { win: { k: 2, u: 4, v: f }, top: '#dfe5e8' });
    k.box(0.26, 0.02, -0.14, 0.32, 0.26, 0.5, '#d3e6ea', { win: { k: 2, u: 3, v: 1 }, top: '#8dbb62' });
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
    car(k, -0.28, 0.36, '#e9ecee');
    return [];
  },
  'Usine robotique'(k, lv) {
    const h = 0.3 + lv * 0.04;
    k.box(-0.06, 0.02, -0.12, 0.78, h, 0.54, '#3f474f', { top: '#59636a' });
    k.box(-0.06, 0.06, 0.156, 0.7, h - 0.1, 0.012, '#8fd8e6', { win: { k: 2, u: 7, v: 2 } });
    k.box(-0.06, 0.02 + h, 0.14, 0.78, 0.03, 0.03, '#4fd0c4', { glow: 0.9 });
    // An arm taller than the gate greets visitors.
    k.cyl(0.36, 0.02, 0.32, 0.06, 0.05, 0.05, '#4a5156', 10)
      .box(0.36, 0.07, 0.32, 0.036, 0.2, 0.036, '#e8a321')
      .cyl(0.36, 0.26, 0.32, 0.03, 0.03, 0.036, '#4a5156', 8)
      .box(0.28, 0.265, 0.32, 0.18, 0.03, 0.03, '#e8a321')
      .box(0.19, 0.2, 0.32, 0.024, 0.08, 0.024, '#4a5156');
    for (let i = 0; i < 4; i++) k.box(-0.34 + i * 0.13, 0.02, 0.32, 0.09, 0.07, 0.09, k.pick(CRATE));
    for (let i = 0; i < 3; i++)
      k.box(-0.3 + i * 0.24, 0.03 + h, -0.18, 0.19, 0.012, 0.28, '#24407a', { top: '#2f5596' });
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
        for (let i = 0; i < 1 + ((k.r() * 3) | 0); i++)
          k.box(x, 0.02 + i * 0.04, z, 0.1, 0.037, 0.08, i % 2 ? WOOD : c);
        break;
      case 3:
        k.cyl(x, 0.02, z, 0.045, 0.045, k.rng(0.1, 0.24), '#dfe4e4', 10);
        break;
      case 4:
        k.box(x, 0.02, z, 0.12, k.rng(0.09, 0.13), 0.12, '#a5afb4', { top: '#7d8f86' }).box(
          x,
          0.02,
          z + 0.062,
          0.05,
          0.08,
          0.004,
          '#3a3f45',
        );
        break;
      default:
        k.box(x, 0.02, z, 0.12, 0.05, 0.09, c, { top: '#59636a' });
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
  if (k.has(0.5)) k.mirror(from, trees);
  return true;
}
/** Draws a workshop according to its trade and returns its chimneys, or null. */
export function plant(k: Raw, b: BuildingDTO): number[][] | null {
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
