/**
 * Other shapes for homes, shops, towers and workshops. The generator of build.ts draws the usual ones; these give each
 * street a few buildings that do not follow the pattern. Same conventions: one cell, front towards +z, ground at 0.02.
 */

import { type BuildingDTO, LOFT } from '@mandat/shared';
import type { Around, Look, Raw } from './build.ts';
import { chalet } from './chalets.ts';
import { blind, chimney, gate, pitched, porch, vaulted, wicket, write } from './millwork.ts';

type C = string;
const FH = 0.205,
  PAVE = '#cfcdc4',
  LAWN = ['#8dbb62', '#9ac46c', '#82b05c'],
  GLASS = ['#6fa7bd', '#7f9fc4', '#8fb8b4', '#5f8fb0', '#a9bccb', '#88b0a0', '#c2a27c'],
  SIGN = ['#d8433b', '#1f6f8b', '#e8a321', '#2f7d57', '#7a4a9c', '#e2683c', '#c23a6b'],
  DOOR = ['#7b4a32', '#2f5d50', '#8c2f2f', '#30455e', '#c98a2c'];
const door = (k: Raw, x: number, z: number, c: C = k.pick(DOOR)) =>
  k.box(x, 0.02, z + 0.006, 0.072, 0.15, 0.014, c).box(x, 0.02, z + 0.03, 0.11, 0.016, 0.06, '#cbc4b5');
/** What people keep in a garden. One or two of these per plot. */
function garden(k: Raw, side: number, green: number) {
  const kinds = ['laundry', 'trampoline', 'greenhouse', 'patch', 'well', 'swing', 'flowers'] as const,
    first = (k.r() * kinds.length) | 0;
  // What does not fit in this garden leaves its place to something smaller.
  for (let i = 0; i < kinds.length; i++)
    if (k.settle(kinds[(first + i) % kinds.length], side, k.pick(['#2f6fa8', '#2f7d57', '#c8433a', '#e8a321']))) break;
  k.plant(1 + green + (k.has(0.5) ? 1 : 0), 0.7, 1.4);
}
/** Low hedge or fence along the street, open in front of the door. */
function edge(k: Raw, dx: number) {
  const c = k.pick(['#4c8248', '#5a9150', '#c9b79a', '#f0ede4', '#a9a294']),
    h = c === '#a9a294' ? 0.035 : 0.055;
  for (const [x, l] of k.stretches(dx))
    if (/^#[45]/.test(c)) k.hedge(x, 0.452, l, h, 0.03, c);
    else k.box(x, 0.02, 0.452, l, h, 0.028, c);
  k.box(dx, 0.02, 0.47, 0.08, 0.004, 0.06, '#d8d2c2');
}

/** An old workshop where people now live: its bricks and its saw-toothed roof, with a garden where the yard was. */
function loft(k: Raw, a: Around) {
  const c = k.pick(['#b46a4c', '#a35d4a']),
    [w, d, h, n] = [0.72, 0.46, 0.3, 3],
    z = -0.16;
  k.plot(k.pick(LAWN));
  k.box(0, 0.02, z, w, h, d, c, { win: { k: 2, u: 5, v: 1 } });
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (w / n) * i,
      e = x + w / n,
      y = 0.02 + h,
      [f, r] = [z + d / 2, z - d / 2];
    k.face(
      [
        [x, y, f],
        [e, y, f],
        [x, y + 0.13, f],
      ],
      c,
    )
      .face(
        [
          [e, y, r],
          [x, y, r],
          [x, y + 0.13, r],
        ],
        c,
      )
      .face(
        [
          [e, y, f],
          [e, y, r],
          [x, y + 0.13, r],
          [x, y + 0.13, f],
        ],
        '#59636a',
      )
      .face(
        [
          [x, y, r],
          [x, y, f],
          [x, y + 0.13, f],
          [x, y + 0.13, r],
        ],
        '#cfe6ea',
      );
  }
  // The great door of the vans is now a window; the chimney stayed, with a stork's nest.
  k.box(0.14, 0.02, z + d / 2 + 0.006, 0.2, 0.2, 0.014, '#cfe3ea', { win: { k: 2, u: 3, v: 2 } });
  k.cyl(-0.4, 0.02, -0.34, 0.036, 0.026, 0.72, c, 8).cyl(-0.4, 0.74, -0.34, 0.03, 0.055, 0.03, '#8a7a66', 8);
  door(k, -0.16, z + d / 2);
  k.box(0.14, 0.02, 0.19, 0.34, 0.012, 0.2, '#c9a878').box(-0.16, 0.02, 0.28, 0.075, 0.005, 0.38, '#d8d2c2');
  k.thing('bistro', 0.14, 0.2, '#6f8f7a', 0.4, 0.032);
  garden(k, 1, a.green);
  return true;
}
const LIME = '#f1ece0';
/**
 * Roof of a thatched cottage, over walls 0.32 deep whose top is at 0.17: eaves as thick as an arm is long, a cap of
 * sedge cut in points along the ridge, and two windows under the reed, which rises over them like an eyebrow.
 */
function thatched(k: Raw, w: number, reed: C) {
  const [low, high, deep, mid, thick] = [0.13, 0.39, 0.24, -0.12, 0.03],
    X = w / 2 + 0.05,
    cap = '#7d6a45',
    end = '#6f5e3e',
    steep = (high - low) / deep;
  k.mat = new Map(k.mat).set(reed, 14).set(cap, 14).set(end, 14);
  for (const q of [1, -1]) {
    // `u` goes from the eaves to the ridge; everything is told as seen from its own side.
    const P = (x: number, u: number, y = 0, z = 0) => [
      x * q,
      low + (high - low) * u + y,
      mid + q * (deep * (1 - u) + z),
    ];
    k.face([P(-X, 0), P(X, 0), P(X, 1), P(-X, 1)], reed);
    k.face([P(-X, 0, -thick, -0.012), P(X, 0, -thick, -0.012), P(X, 0), P(-X, 0)], end);
    // The cut ends of the reed, above the gables.
    k.face([P(X, 0, -thick, -0.012), P(X, 1, -thick), P(X, 1), P(X, 0)], end);
    k.face([P(-X, 1, -thick), P(-X, 0, -thick, -0.012), P(-X, 0), P(-X, 1)], end);
    const n = 9;
    for (let i = 0; i < n; i++) {
      const [a, b] = [-X + (i * 2 * X) / n, -X + ((i + 1) * 2 * X) / n];
      k.face([P(a, 0.84, 0.009), P(b, 0.84, 0.009), P(b, 1, 0.009), P(a, 1, 0.009)], cap);
      k.face([P(a, 0.84, 0.009), P((a + b) / 2, 0.74, 0.007), P(b, 0.84, 0.009)], cap);
    }
    // The gable, up to the reed, and the window of the attic.
    const e = (q * w) / 2,
      G = (z: number, y: number) => [e, y, mid - q * z];
    k.face([G(-0.16, 0.17), G(0.16, 0.17), G(0.16, 0.187), G(-0.16, 0.187)], LIME);
    k.face([G(-0.16, 0.187), G(0.16, 0.187), G(0, high - thick)], LIME);
    k.box(e, 0.2, mid, 0.008, 0.055, 0.06, LIME, { win: { k: 1, u: 1, v: 1, d: 1 } });
  }
  const [half, rise, front, n] = [0.085, 0.075, 0.055, 10],
    foot = low + steep * (mid + deep - front),
    // Where the slope reaches a height.
    back = (y: number) => mid + deep - (y - low) / steep;
  for (const at of [-0.16, 0.16]) {
    const up = (s: number) => rise * Math.cos((s * Math.PI) / 2) ** 2,
      lean = (s: number) => {
        const d = (((-rise * Math.PI) / 2) * Math.sin(s * Math.PI)) / half,
          l = Math.hypot(d, 1);
        return [-d / l, 1 / l, 0];
      };
    for (let i = 0; i < n; i++) {
      const [s, t] = [(i / n) * 2 - 1, ((i + 1) / n) * 2 - 1],
        [a, b] = [at + s * half, at + t * half],
        [ya, yb] = [foot + up(s), foot + up(t)],
        z = front + 0.014;
      k.face(
        [
          [a, ya, z],
          [b, yb, z],
          [b, yb, back(yb)],
          [a, ya, back(ya)],
        ],
        reed,
        0,
        undefined,
        0,
        [lean(s), lean(t), lean(t), lean(s)],
      );
      k.face(
        [
          [a, ya - 0.016, z - 0.004],
          [b, yb - 0.016, z - 0.004],
          [b, yb, z],
          [a, ya, z],
        ],
        end,
      );
      k.face(
        [
          [a, foot - 0.006, front],
          [b, foot - 0.006, front],
          [b, yb, front],
          [a, ya, front],
        ],
        LIME,
      );
    }
    // Two small panes: a window of the big walls would hide the reed behind its frame.
    k.box(at, foot + 0.002, front, 0.07, 0.044, 0.006, '#f7f4ec');
    for (const q of [-0.0165, 0.0165]) k.box(at + q, foot + 0.007, front + 0.0025, 0.028, 0.034, 0.004, '#5d7484');
  }
}
/** Detached homes of another shape. Returns false when the usual house should be drawn. */
export function oddHouse(k: Raw, b: BuildingDTO, L: Look, a: Around): boolean {
  if (b.look === LOFT) return loft(k, a);
  const alpine = !!a.high && !!a.rustic;
  if (!k.has(0.7) && !alpine) return false;
  const wall = k.pick(L.wall),
    col = k.pick(L.roof),
    trim = k.pick(L.trim),
    kind = L.win === 2 ? 1 : L.win,
    s = k.has(0.5) ? 1 : -1,
    modern = L.win === 2,
    // Snow slides off a steep roof: up there a house is a chalet, or it does not last.
    high = !!a.high && (k.has(0.8) || alpine),
    form = high
      ? 'chalet'
      : modern
        ? k.pick(['cubes', 'cubes', 'barn', 'dome', 'twins', 'patio', 'stilts', 'wedge'])
        : k.pick(['chalet', 'twins', 'ell', 'manor', 'long', 'barn', 'veranda', 'thatch', 'gambrel', 'patio']);
  k.plot(k.pick(LAWN));
  let dx = 0;
  if (high) dx = chalet(k, b.f);
  else if (form === 'chalet') {
    // The roof comes down almost to the ground.
    const w = k.rng(0.46, 0.56),
      d = k.rng(0.4, 0.5),
      h = 0.36 + b.f * 0.07;
    k.box(0, 0.02, -0.08, w * 0.94, 0.05, d, '#a9a294');
    k.gable(0, 0.05, -0.08, w, h, d, col, k.pick(['#c89b68', '#b5875a', '#a97c55']), true);
    k.box(0, 0.06, -0.08 + d / 2 + 0.004, w * 0.36, h * 0.5, 0.01, '#cfe3ea', { win: { k: 1, u: 2, v: 2 } });
    k.box(0, 0.05 + h * 0.46, -0.08 + d / 2 + 0.05, w * 0.5, 0.014, 0.1, '#8a6a48');
    k.box(0, 0.06 + h * 0.46, -0.08 + d / 2 + 0.096, w * 0.5, 0.045, 0.008, '#a97c55');
    door(k, s * 0.12, -0.08 + d / 2);
    k.stack(-s * w * 0.2, 0.05 + h * 0.4, -0.16, h * 0.55);
    // Logs for the winter.
    for (let i = 0; i < 4; i++)
      k.box(s * (w / 2 + 0.04), 0.02 + i * 0.022, -0.1, 0.05, 0.02, 0.2, i % 2 ? '#9b7450' : '#86613f');
    dx = s * 0.12;
  } else if (form === 'twins') {
    // Two homes under one roof, each in its own colour.
    const w = 0.37,
      d = k.rng(0.34, 0.42),
      h = Math.max(1, b.f) * 0.2 + 0.04;
    for (const q of [-1, 1]) {
      const c = k.pick(L.wall);
      k.box(q * (w / 2), 0.02, -0.1, w, h, d, c, { win: { k: kind, u: 2, v: Math.max(1, b.f) } });
      if (modern) k.box(q * (w / 2), 0.02 + h, -0.1, w + 0.02, 0.05, d + 0.02, c, { top: q > 0 ? '#7fb060' : col });
      else k.gable(q * (w / 2), 0.02 + h, -0.1, w + 0.02, 0.15, d + 0.05, col, c, true);
      door(k, q * 0.09, -0.1 + d / 2);
      k.box(q * 0.09, 0.02, 0.28, 0.07, 0.005, 0.36, '#d8d2c2');
    }
    k.box(0, 0.02, 0.24, 0.012, 0.05, 0.42, trim);
    dx = 0.09;
  } else if (form === 'ell') {
    // Two wings around a terrace.
    const h = b.f * 0.2 + 0.04;
    k.box(0, 0.02, -0.24, 0.72, h, 0.26, wall, { win: { k: kind, u: 5, v: b.f } });
    k.gable(0, 0.02 + h, -0.24, 0.76, 0.13, 0.32, col, wall);
    k.box(s * 0.24, 0.02, 0.05, 0.24, h * 0.9, 0.36, wall, { win: { k: kind, u: 2, v: b.f } });
    k.gable(s * 0.24, 0.02 + h * 0.9, 0.03, 0.29, 0.12, 0.42, col, wall, true);
    k.box(-s * 0.12, 0.02, 0.03, 0.44, 0.012, 0.26, '#c9a878');
    k.thing('table', -s * 0.14, 0.05, k.pick(SIGN), 0.3, 0.032);
    door(k, -s * 0.02, -0.11);
    k.stack(-s * 0.28, 0.02 + h, -0.28, 0.16);
    dx = -s * 0.02;
  } else if (form === 'manor') {
    // A round tower against a tall house.
    const h = (b.f + 0.4) * 0.2 + 0.05,
      w = 0.46,
      d = 0.38;
    k.box(-s * 0.04, 0.02, -0.12, w, h, d, wall, { win: { k: kind, u: 3, v: Math.max(2, b.f) } });
    k.hip(-s * 0.04, 0.02 + h, -0.12, w + 0.06, 0.2, d + 0.06, col, 0.1);
    k.cyl(s * 0.2, 0.02, 0.05, 0.115, 0.115, h + 0.12, wall, 10, { win: { k: kind, u: 6, v: Math.max(2, b.f) } });
    k.cyl(s * 0.2, h + 0.14, 0.05, 0.14, 0, 0.24, col, 10).cyl(
      s * 0.2,
      h + 0.36,
      0.05,
      0.004,
      0.003,
      0.1,
      '#5a6168',
      4,
    );
    k.stack(-s * 0.18, 0.02 + h + 0.04, -0.16, 0.2);
    door(k, -s * 0.08, 0.07);
    dx = -s * 0.08;
  } else if (form === 'long') {
    // Old low farmhouse.
    k.box(0, 0.02, -0.14, 0.8, 0.17, 0.3, wall, { win: { k: kind, u: 5, v: 1 } });
    k.gable(0, 0.19, -0.14, 0.84, 0.19, 0.36, col, wall);
    k.box(s * 0.26, 0.02, 0.013, 0.15, 0.14, 0.012, '#7a4a32').box(s * 0.26, 0.02, 0.02, 0.008, 0.14, 0.006, '#4e2f20');
    for (const q of [-0.12, 0.08])
      k.box(q, 0.24, 0.0, 0.07, 0.07, 0.1, wall, { win: { k: 1, u: 1, v: 1, d: 1 } }).gable(
        q,
        0.31,
        0,
        0.09,
        0.04,
        0.12,
        col,
        wall,
        true,
      );
    k.stack(-s * 0.34, 0.24, -0.14, 0.18);
    door(k, -s * 0.18, 0.01);
    dx = -s * 0.18;
  } else if (form === 'barn') {
    // Black or red timber, one large window.
    const c = k.pick(['#3b3f42', '#8c3b30', '#5b6a5f', '#c89b68']),
      h = 0.15 + b.f * 0.1;
    k.box(0, 0.02, -0.08, 0.42, h, 0.56, c);
    k.gable(0, 0.02 + h, -0.08, 0.46, 0.24, 0.6, k.pick(['#4a5156', '#6d7986', '#9aa4a8']), c, true);
    k.box(0, 0.04, 0.206, 0.24, h + 0.02, 0.012, '#cfe3ea', { win: { k: 2, u: 2, v: 2 } });
    k.box(0, 0.02, 0.3, 0.44, 0.014, 0.18, '#b08a5e');
    k.box(s * 0.3, 0.02, -0.2, 0.17, 0.13, 0.26, c, { top: '#8b979d' });
    dx = 0;
  } else if (form === 'veranda') {
    // A deep porch runs around the house, with a swing seat.
    const h = b.f * 0.19 + 0.03;
    k.box(0, 0.02, -0.08, 0.76, 0.035, 0.66, '#c9b79a');
    k.box(0, 0.055, -0.1, 0.52, h, 0.42, wall, { win: { k: kind, u: 4, v: b.f } });
    k.hip(0, 0.22, -0.08, 0.8, 0.06, 0.7, col, 0.72);
    k.hip(0, 0.055 + h, -0.1, 0.58, 0.15, 0.48, col, 0.25);
    for (const x of [-0.36, -0.18, 0, 0.18, 0.36]) k.box(x, 0.055, 0.235, 0.014, 0.17, 0.014, trim);
    for (const x of [-0.27, 0.27]) k.box(x, 0.09, 0.238, 0.17, 0.01, 0.008, trim);
    k.box(s * 0.26, 0.085, 0.17, 0.12, 0.012, 0.05, '#a97c55').box(
      s * 0.26,
      0.095,
      0.148,
      0.12,
      0.04,
      0.008,
      '#a97c55',
    );
    door(k, 0, 0.115);
    k.stack(-s * 0.16, 0.07 + h, -0.16, 0.18);
    dx = 0;
  } else if (form === 'thatch') {
    // Thick thatch pulled down over low white walls. Once the village has become a town the reed is gone, for fear of
    // fire: same walls, roofed again in tiles.
    const w = k.rng(0.58, 0.7);
    k.box(0, 0.02, -0.12, w, 0.15, 0.32, LIME, { win: { k: kind, u: 4, v: 1 } });
    const reed = k.pick(['#9a8660', '#897754', '#a68f64']);
    if (a.rustic) thatched(k, w, reed);
    else {
      k.gable(0, 0.17, -0.12, w + 0.08, 0.2, 0.4, col, LIME);
      for (const at of [-0.16, 0.16]) {
        k.box(at, 0.2, 0, 0.09, 0.075, 0.1, LIME).gable(at, 0.275, 0, 0.115, 0.05, 0.12, col, LIME, true);
        k.box(at, 0.207, 0.05, 0.066, 0.062, 0.006, '#f7f4ec');
        for (const q of [-0.0155, 0.0155]) k.box(at + q, 0.213, 0.0525, 0.026, 0.05, 0.004, '#5d7484');
      }
    }
    k.stack(s * w * 0.42, 0.2, -0.12, 0.26, 0.07, 0.07);
    door(k, 0, 0.04);
    k.thing('border', -0.21, 0.075).thing('border', 0.21, 0.075);
    dx = 0;
  } else if (form === 'gambrel') {
    // Roof broken in two slopes, as roomy as a barn.
    const w = 0.5,
      d = 0.46,
      h = 0.17,
      P = (x: number, y: number, z: number) => [x, 0.02 + h + y, -0.08 + z],
      [a, c] = [w / 2 + 0.03, w * 0.3],
      e = d / 2 + 0.02;
    k.box(0, 0.02, -0.08, w, h, d, wall, { win: { k: kind, u: 3, v: 1 } });
    for (const q of [-1, 1]) {
      const low = [P(q * a, 0, e), P(q * a, 0, -e), P(q * c, 0.17, -e), P(q * c, 0.17, e)],
        top = [P(q * c, 0.17, e), P(q * c, 0.17, -e), P(0, 0.25, -e), P(0, 0.25, e)];
      k.face(q > 0 ? low : low.reverse(), col).face(q > 0 ? top : top.reverse(), col);
    }
    for (const q of [-1, 1]) {
      const z = (q * d) / 2,
        f = [P(-w / 2, 0, z), P(w / 2, 0, z), P(c, 0.165, z), P(-c, 0.165, z)],
        t = [P(-c, 0.165, z), P(c, 0.165, z), P(0, 0.24, z)];
      k.face(q > 0 ? f : f.reverse(), wall).face(q > 0 ? t : t.reverse(), wall);
    }
    k.box(0, 0.23, 0.152, 0.16, 0.1, 0.01, '#cfe3ea', { win: { k: 1, u: 2, v: 1 } });
    door(k, s * 0.12, 0.15);
    k.box(-s * 0.35, 0.02, -0.12, 0.17, 0.12, 0.3, wall, { top: col });
    k.stack(-s * 0.1, 0.36, -0.2, 0.12);
    dx = s * 0.12;
  } else if (form === 'patio') {
    // Rooms around a court, blank walls outside, a tree in the middle.
    const h = 0.17;
    k.box(0, 0.02, -0.32, 0.8, h, 0.2, wall, { win: { k: kind, u: 5, v: 1 }, top: col });
    for (const q of [-1, 1])
      k.box(q * 0.31, 0.02, -0.02, 0.18, h, 0.4, wall, { win: { k: kind, u: 1, v: 1, d: 3 }, top: col });
    k.box(0, 0.02, 0.16, 0.44, 0.1, 0.022, wall).box(0, 0.021, -0.03, 0.44, 0.005, 0.36, '#e0d2b8');
    k.rim(0, 0.19, -0.32, 0.8, 0.2, trim, 0.02, 0.014);
    k.box(-s * 0.1, 0.022, 0.02, 0.16, 0.006, 0.11, '#efece4', { top: '#49b6d6' });
    k.tree(s * 0.1, -0.1, 1.1);
    k.box(0, 0.02, 0.172, 0.08, 0.13, 0.014, k.pick(DOOR));
    dx = 0;
  } else if (form === 'stilts') {
    // The living room floats over the garden.
    for (const x of [-0.24, 0.24]) for (const z of [-0.26, 0.1]) k.box(x, 0.02, z, 0.02, 0.17, 0.02, '#5a6168');
    k.box(0, 0.19, -0.08, 0.62, 0.19, 0.5, wall, { win: { k: 2, u: 5, v: 1 }, top: a.green ? '#7fb060' : '#dfe2df' });
    k.box(0, 0.18, -0.02, 0.7, 0.014, 0.66, '#c9a878').rim(0, 0.194, -0.02, 0.7, 0.66, trim, 0.045, 0.008);
    k.box(-s * 0.12, 0.02, -0.14, 0.24, 0.16, 0.24, '#cfd4d6', { win: { k: 2, u: 2, v: 1 } });
    for (let i = 0; i < 6; i++) k.box(s * 0.28, 0.03 + i * 0.027, 0.44 - i * 0.026, 0.1, 0.012, 0.03, '#c9a878');
    k.drive(s * 0.1, -0.22);
    dx = s * 0.28;
  } else if (form === 'wedge') {
    // One great slope covered with solar panels, all glass on the high side.
    const [x, y, z] = [0.29, 0.02, 0.24],
      P = (q: number, h: number, e: number) => [q * x, y + h, -0.1 + e * z];
    k.face(
      [P(-1, 0, 1), P(1, 0, 1), P(1, 0.42, 1), P(-1, 0.42, 1)],
      '#cfe3ea',
      0,
      [
        [0, 0],
        [4, 0],
        [4, 2],
        [0, 2],
      ],
      2,
    )
      .face([P(1, 0, 1), P(1, 0, -1), P(1, 0.15, -1), P(1, 0.42, 1)], wall)
      .face([P(-1, 0, -1), P(-1, 0, 1), P(-1, 0.42, 1), P(-1, 0.15, -1)], wall)
      .face([P(1, 0, -1), P(-1, 0, -1), P(-1, 0.15, -1), P(1, 0.15, -1)], wall)
      .face([P(-1.1, 0.43, 1.1), P(1.1, 0.43, 1.1), P(1.1, 0.145, -1.1), P(-1.1, 0.145, -1.1)], '#24407a');
    k.box(0, 0.02, 0.24, 0.6, 0.012, 0.18, '#c9a878');
    door(k, s * 0.2, 0.145, trim);
    dx = s * 0.2;
  } else if (form === 'dome') {
    // Earth-sheltered round house under a planted roof.
    k.cyl(0, 0.02, -0.06, 0.34, 0.31, 0.16, wall, 16, { win: { k: 2, u: 12, v: 1 } });
    k.cyl(0, 0.18, -0.06, 0.35, 0.2, 0.08, '#7fb060', 16).cyl(0, 0.26, -0.06, 0.2, 0.04, 0.035, '#8dbb62', 16);
    k.cyl(0, 0.29, -0.06, 0.06, 0.05, 0.03, '#dff0f2', 10, { glow: 0.3 });
    door(k, 0, 0.27, trim);
    dx = 0;
  } else {
    // White boxes stacked off-centre, one of them over the garage.
    const c2 = k.pick(['#c89b68', '#3f474f', '#ffffff', '#b46a4c']);
    k.box(-s * 0.06, 0.02, -0.12, 0.56, 0.19, 0.4, wall, { win: { k: 2, u: 3, v: 1 }, top: '#dfe2df' });
    k.box(s * 0.12, 0.21, -0.06, 0.4, 0.18, 0.36, c2, {
      win: { k: 1, u: 3, v: 1 },
      top: k.has(0.5) ? '#7fb060' : '#e8eae8',
    });
    k.rim(s * 0.12, 0.39, -0.06, 0.42, 0.38, trim, 0.02, 0.014);
    if (b.f > 1) k.box(-s * 0.14, 0.21, -0.18, 0.2, 0.3, 0.22, wall, { win: { k: 2, u: 1, v: 2 }, top: '#cfd4d6' });
    for (const q of [0.0, 0.26]) k.box(s * q, 0.02, 0.11, 0.014, 0.19, 0.014, '#5a6168');
    if (k.has(0.5)) k.box(-s * 0.28, 0.022, 0.26, 0.3, 0.008, 0.16, '#efece4', { top: '#49b6d6' });
    door(k, -s * 0.12, 0.08, trim);
    dx = -s * 0.12;
  }
  k.box(dx, 0.02, 0.31, 0.075, 0.005, 0.36, '#d8d2c2');
  // A veranda and a patio come too close to the street: their cars stay at the kerb.
  const drive = k.has(0.3) && form !== 'veranda' && form !== 'patio';
  // Never on the side where a wing comes forward: no car would fit between it and the street.
  if (drive && !k.yard) k.drive(form === 'ell' ? -s * 0.36 : dx > 0 ? -0.36 : 0.36, 0.14);
  garden(k, dx > 0 ? -1 : 1, a.green);
  if (!drive || k.yard) edge(k, dx);
  return true;
}

/** A row of narrow facades, each with its own colour, height and gable. */
export function oddRow(k: Raw, b: BuildingDTO, L: Look, a: Around, shop: boolean): boolean {
  if (L.win === 2 || !k.has(0.42)) return false;
  k.plot(PAVE);
  const x0 = a.left ? -0.5 : -0.45,
    x1 = a.right ? 0.5 : 0.45,
    n = 3,
    w = (x1 - x0) / n,
    d = k.rng(0.56, 0.66),
    z = 0.4 - d / 2;
  for (let i = 0; i < n; i++) {
    const x = x0 + w * (i + 0.5),
      c = k.pick(L.wall),
      col = k.pick(L.roof),
      f = Math.max(2, b.f - 1 + ((k.r() * 3) | 0)),
      h = 0.22 + (f - 1) * FH,
      off = k.pick([0, 0, 0.02]);
    k.box(x, 0.02, z + off, w, 0.22, d, shop ? '#efece4' : c, {
      win: { k: shop ? 3 : L.win, u: shop ? 1 : 2, v: 1, d: 3 },
    });
    k.box(x, 0.24, z + off, w, h - 0.22, d, c, { win: { k: L.win, u: 2, v: f - 1, d: 4 } });
    const y = 0.02 + h,
      top = k.r();
    if (top < 0.45) {
      k.gable(x, y, z + off, w, 0.17, d, col, c, true);
      k.box(x, y + 0.045, z + off + d / 2 + 0.003, 0.05, 0.05, 0.006, '#3d5166', { glow: 0.5 });
    } else if (top < 0.7) {
      // Stepped gable in front of a plain roof.
      k.gable(x, y, z + off, w, 0.15, d, col, c, true);
      for (let q = 0; q < 3; q++) k.box(x, y + q * 0.055, z + off + d / 2 - 0.01, w * (1 - q * 0.3), 0.055, 0.03, c);
    } else k.hip(x, y, z + off, w, 0.16, d, col, 0.7, '#8f9da8', { k: 1, u: 2, v: 1 });
    if (k.has(0.5)) k.stack(x + w * 0.25, y + 0.06, z - 0.1, 0.14);
    k.box(x, 0.232, z + off + d / 2 + 0.008, w * 0.98, 0.018, 0.018, k.pick(L.trim));
    if (shop) blind(k, x, 0.167, z + off + d / 2, w * 0.86, k.pick(SIGN), k.has(0.5) ? '#f4efe2' : undefined);
    else door(k, x - w * 0.2, z + off + d / 2);
    if (k.has(0.4))
      k.box(x, 0.26 + FH, z + off + d / 2 + 0.018, 0.1, 0.018, 0.03, '#8a6a48').thing(
        'border',
        x,
        z + off + d / 2 + 0.018,
        undefined,
        0,
        0.274 + FH,
        0.3,
      );
  }
  k.box(0, 0.021, -0.36, 0.8, 0.004, 0.2, '#8dbb62');
  if (a.green) k.tree(k.rng(-0.3, 0.3), -0.37, 0.9);
  return true;
}

/** Towers with a silhouette of their own. */
export function oddTower(k: Raw, b: BuildingDTO, L: Look, a: Around, office: boolean): boolean {
  if (!k.has(0.62)) return false;
  const glass = k.pick(GLASS),
    wall = k.pick(L.wall),
    trim = k.pick(L.trim),
    skin = office ? glass : wall,
    kind = office || L.win === 2 ? 2 : L.win,
    fh = office ? 0.175 : 0.19,
    f = Math.max(5, b.f),
    form = office
      ? k.pick(['deco', 'sail', 'pair', 'hex', 'crown', 'needle', 'stack'])
      : k.pick(['forest', 'pair', 'hex', 'waves', 'deco', 'stack', 'cross']);
  k.plot(PAVE);
  // Ground floor and its canopy, shared by all.
  k.box(0, 0.02, 0, 0.9, 0.2, 0.86, office ? '#e8e9e6' : wall, {
    win: { k: 3, u: 4, v: 1 },
    top: a.green ? '#8dbb62' : '#d6d9d6',
  });
  porch(k, 0, 0.43, 0.34, trim, 0.18);
  const y0 = 0.22,
    n = f - 1,
    H = n * fh;
  if (form === 'pair') {
    // Two slender towers joined in mid-air.
    const h2 = Math.max(3, Math.round(n * k.rng(0.72, 0.92)));
    k.box(-0.22, y0, -0.05, 0.3, H, 0.44, skin, { win: { k: kind, u: 3, v: n } });
    k.box(0.22, y0, 0.05, 0.3, h2 * fh, 0.44, k.has(0.5) ? skin : k.pick(L.wall), { win: { k: kind, u: 3, v: h2 } });
    for (const q of [0.45, 0.8])
      k.box(0, y0 + h2 * fh * q, 0, 0.2, fh * 0.8, 0.16, '#dfe9ea', { win: { k: 2, u: 2, v: 1 }, glow: 0 });
    k.rim(-0.22, y0 + H, -0.05, 0.31, 0.45, trim).rim(0.22, y0 + h2 * fh, 0.05, 0.31, 0.45, trim);
    k.cyl(-0.22, y0 + H, -0.05, 0.01, 0.004, 0.4, '#d7483c', 5, { glow: 0.8 });
    k.tree(0.22, 0.1, 0.6, y0 + h2 * fh);
  } else if (form === 'hex') {
    const m = Math.max(2, Math.round(n * 0.6));
    k.cyl(0, y0, 0, 0.36, 0.36, m * fh, skin, 6, {
      win: { k: kind, u: 18, v: m },
      top: a.green ? '#7fb060' : '#d6d9d6',
    });
    k.cyl(0, y0 + m * fh, 0, 0.27, 0.27, (n - m) * fh, skin, 6, { win: { k: kind, u: 12, v: n - m }, top: '#c9c6bd' });
    k.cyl(0, y0 + H, 0, 0.29, 0.29, 0.03, trim, 6);
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * 6.283;
      k.box(Math.sin(t) * 0.36, y0, Math.cos(t) * 0.36, 0.026, m * fh + 0.04, 0.026, trim);
    }
    k.vent(0.06, y0 + H + 0.03, 0.02);
  } else if (form === 'sail') {
    // One curved flank, like a sail in the wind.
    let y = y0;
    for (let i = 0; i < n; i++) {
      const t = i / n,
        w = 0.62 * Math.cos(t * 1.15);
      k.box(-0.31 + w / 2, y, 0, w, fh * 0.86, 0.5 - t * 0.12, glass, {
        win: { k: 2, u: Math.max(1, Math.round(w * 7)), v: 1 },
      });
      k.box(-0.31 + w / 2, y + fh * 0.86, 0, w + 0.03, fh * 0.14, 0.53 - t * 0.12, '#f4f8f8');
      y += fh;
    }
    k.box(-0.32, y0, 0, 0.03, H + 0.3, 0.1, '#eef1f2').cyl(-0.32, y0 + H + 0.3, 0, 0.01, 0.003, 0.25, '#d7483c', 5, {
      glow: 0.8,
    });
  } else if (form === 'deco') {
    // Stepped shoulders, vertical fins, a spire.
    const c = office ? k.pick(['#d8c9a8', '#c9b48c', '#b9a58a', '#e6dcc4']) : wall;
    for (const [w, d, t] of [
      [0.78, 0.44, 0.45],
      [0.44, 0.72, 0.6],
      [0.5, 0.5, 0.82],
      [0.36, 0.36, 1],
    ]) {
      const v = Math.max(1, Math.round(n * t));
      k.box(0, y0, 0, w, v * fh, d, c, { win: { k: 1, u: Math.max(2, Math.round(w * 9)), v } });
      k.rim(0, y0 + v * fh, 0, w + 0.014, d + 0.014, '#8d7a52', 0.03, 0.018);
    }
    for (const q of [-0.12, 0, 0.12]) k.box(q, y0 + H * 0.4, 0.258, 0.022, H * 0.46, 0.02, '#f1e8d2');
    k.hip(0, y0 + H, 0, 0.34, 0.16, 0.34, '#6f9f92', 0.4).hip(0, y0 + H + 0.16, 0, 0.16, 0.2, 0.16, '#6f9f92', 0.05);
    k.cyl(0, y0 + H + 0.34, 0, 0.01, 0.002, 0.34, '#e9d9a0', 5, { glow: 0.7 });
  } else if (form === 'crown') {
    // Plain shaft under an open lattice, lit at night.
    k.box(0, y0, 0, 0.56, H, 0.5, glass, { win: { k: 2, u: 4, v: n } });
    for (const q of [-1, 1]) for (const e of [-1, 1]) k.box(q * 0.275, y0, e * 0.245, 0.03, H + 0.34, 0.03, trim);
    for (const y of [0.12, 0.24, 0.34]) k.rim(0, y0 + H + y, 0, 0.58, 0.52, y > 0.3 ? '#ffe2a0' : trim, 0.014, 0.02);
    k.box(0, y0 + H, 0, 0.3, 0.16, 0.26, '#ffdf9a', { glow: 0.55 });
  } else if (form === 'needle') {
    // Narrower with every quarter.
    let y = y0;
    for (let i = 0; i < 4; i++) {
      const v = Math.max(1, Math.round(n / 4)),
        r = 0.36 - i * 0.075;
      k.cyl(0, y, 0, r, r - 0.045, v * fh, i % 2 ? '#e4edf0' : glass, 8, { win: { k: 2, u: 12 - i * 2, v } });
      y += v * fh;
      k.cyl(0, y, 0, r - 0.02, r - 0.02, 0.022, trim, 8);
    }
    k.cyl(0, y, 0, 0.05, 0.004, 0.6, '#dfe5e8', 6, { glow: 0.4 });
  } else if (form === 'stack') {
    // Blocks of the same width kept apart by a recessed glazed floor, gardens on the ledges.
    const other = k.pick(L.wall);
    let y = y0,
      left = n;
    for (let i = 0; left > 0; i++) {
      // Never a last block of a single floor.
      const v = left < 6 ? left : 4;
      k.box(0, y, 0, 0.62, v * fh, 0.56, i % 2 ? other : skin, {
        win: { k: i % 2 ? kind : 2, u: 4, v },
        top: '#d6d1c4',
      });
      y += v * fh;
      left -= v;
      k.rim(0, y, 0, 0.63, 0.57, trim, 0.03, 0.018);
      if (left < 1) break;
      // The floor between two blocks: columns at the edge, glass behind, a hedge along the ledge.
      k.box(0, y, 0, 0.48, fh, 0.42, '#55666f', { win: { k: 2, u: 4, v: 1 } });
      k.hedge(0, 0.245, 0.5, 0.04, 0.035, '#5a9150', y + 0.002).hedge(
        0.275,
        0,
        0.035,
        0.04,
        0.44,
        '#5a9150',
        y + 0.002,
      );
      for (const q of [-1, 1]) for (const e of [-1, 1]) k.box(q * 0.285, y, e * 0.255, 0.022, fh, 0.022, trim);
      y += fh;
      left--;
      k.box(0, y - 0.012, 0, 0.64, 0.014, 0.58, trim);
    }
    k.tree(-0.1, 0.05, 0.7, y).tree(0.14, -0.08, 0.6, y);
  } else if (form === 'forest') {
    // Trees on every balcony.
    k.box(0, y0, 0, 0.5, H, 0.46, wall, { win: { k: 2, u: 4, v: n } });
    for (let i = 0; i < n; i++) {
      const y = y0 + i * fh,
        q = i % 2 ? 1 : -1;
      // One balcony in front, one on the side, each with its edge, its planter and what grows over it.
      k.box(q * 0.08, y, 0.272, 0.42, 0.014, 0.096, '#f4f4f0').box(-q * 0.295, y, -0.02, 0.1, 0.014, 0.34, '#f4f4f0');
      k.box(q * 0.08, y + 0.014, 0.305, 0.42, 0.024, 0.03, '#e6e4dc');
      k.hedge(q * 0.08, 0.303, 0.4, 0.026, 0.036, '#5a9150', y + 0.036);
      k.hedge(-q * 0.328, -0.02, 0.034, 0.044, 0.33, '#5a9150', y + 0.014);
      if (i % 2 || k.has(0.5)) k.tree(q * 0.2, 0.28, 0.42, y + 0.02);
      if (k.has(0.45)) k.tree(-q * 0.31, k.rng(-0.12, 0.1), 0.42, y + 0.02);
    }
    k.box(0, y0 + H, 0, 0.5, 0.02, 0.46, '#7fb060')
      .tree(-0.12, 0.08, 0.8, y0 + H + 0.02)
      .tree(0.13, -0.08, 0.7, y0 + H + 0.02);
  } else if (form === 'waves') {
    // White balconies that roll from floor to floor.
    k.cyl(0, y0, 0, 0.3, 0.3, H, skin, 12, { win: { k: 2, u: 14, v: n } });
    for (let i = 0; i <= n; i++) {
      const t = i * 0.7;
      k.cyl(Math.sin(t) * 0.05, y0 + i * fh - 0.012, Math.cos(t) * 0.05, 0.36, 0.36, 0.026, '#ffffff', 12);
    }
    k.cyl(0, y0 + H, 0, 0.16, 0.16, 0.08, '#dfe4e4', 10).cyl(0, y0 + H + 0.014, 0.2, 0.09, 0.09, 0.012, '#49b6d6', 10, {
      glow: 0.2,
    });
  } else {
    // Cross plan: daylight in every flat.
    k.box(0, y0, 0, 0.78, H * 0.86, 0.26, skin, { win: { k: kind, u: 6, v: Math.max(1, Math.round(n * 0.86)), d: 2 } });
    k.box(0, y0, 0, 0.26, H, 0.76, k.pick(L.wall), { win: { k: kind, u: 2, v: n, d: 6 } });
    for (const q of [-1, 1])
      for (let i = 1; i < n * 0.86 - 1; i++)
        k.box(q * 0.26, y0 + i * fh, 0.155, 0.22, 0.04, 0.05, i % 3 ? '#ffffff' : trim);
    k.rim(0, y0 + H, 0, 0.27, 0.77, trim).vent(0, y0 + H, 0.1);
  }
  return true;
}

export type OddShop = 'fuel' | 'diner' | 'plants' | 'kiosk' | 'arcade';
/** Other faces of a few trades: filling station, diner, garden centre, kiosk, arcade. See shops.ts. */
export function oddShop(k: Raw, L: Look, form: OddShop) {
  const s = k.pick(SIGN);
  if (form === 'fuel') {
    k.box(0, 0.02, -0.3, 0.6, 0.17, 0.26, '#f4f4f0', { win: { k: 3, u: 3, v: 1 }, top: '#c9c6bd' });
    k.box(0, 0.27, 0.12, 0.74, 0.045, 0.4, '#ffffff').box(0, 0.275, 0.325, 0.74, 0.034, 0.01, s, { glow: 0.7 });
    for (const x of [-0.24, 0.24]) {
      k.box(x, 0.02, 0.12, 0.03, 0.25, 0.03, '#b9bfc4')
        .box(x, 0.02, 0.2, 0.06, 0.11, 0.045, s)
        .box(x, 0.02, 0.04, 0.06, 0.11, 0.045, s);
    }
    k.box(-0.43, 0.02, 0.42, 0.02, 0.3, 0.02, '#8b979d').box(-0.43, 0.3, 0.42, 0.11, 0.13, 0.03, s, { glow: 0.8 });
  } else if (form === 'diner') {
    k.box(0, 0.02, 0, 0.8, 0.19, 0.36, '#e6ebee', { win: { k: 2, u: 6, v: 1 } });
    k.box(0, 0.21, 0, 0.84, 0.03, 0.4, s, { glow: 0.4 }).box(0, 0.24, 0, 0.76, 0.03, 0.32, '#f4f8f8');
    for (const x of [-0.32, -0.08]) k.box(x, 0.27, 0.06, 0.008, 0.02, 0.008, '#59636a');
    k.box(-0.2, 0.288, 0.06, 0.34, 0.082, 0.016, s);
    write(k, 'DINER', [-0.2, 0.303, 0.068], 0.052, '#fff3d0', { glow: 1 });
    for (let i = 0; i < 3; i++) k.thing('table', -0.28 + i * 0.28, 0.36, s, i, 0.02, 0.92);
  } else if (form === 'plants') {
    k.box(-0.18, 0.02, -0.14, 0.44, 0.2, 0.5, '#cfe6ea', { win: { k: 5, u: 4, v: 1 }, glow: 0 });
    k.gable(-0.18, 0.22, -0.14, 0.46, 0.12, 0.52, '#dff0f2', '#cfe6ea', true);
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 3; c++)
        k.thing(
          'tray',
          0.15 + c * 0.125,
          -0.3 + r * 0.17,
          ['#d8433b', '#e36a86', '#f2c84b', '#f4f1ea', '#b06fc4'][(r * 3 + c) % 5],
        );
    k.tree(0.42, 0.4, 0.8).tree(0.3, 0.42, 0.6).box(-0.18, 0.02, 0.3, 0.4, 0.14, 0.03, s, { glow: 0.3 });
  } else if (form === 'kiosk') {
    // A paved square, a round kiosk, tables under the trees.
    k.cyl(0, 0.02, -0.05, 0.16, 0.16, 0.2, '#3f6f5a', 8, { win: { k: 3, u: 8, v: 1 } });
    k.cyl(0, 0.22, -0.05, 0.23, 0.04, 0.12, s, 8).cyl(0, 0.33, -0.05, 0.03, 0.01, 0.05, '#e9d9a0', 6);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + 0.4,
        x = Math.sin(a) * 0.36,
        z = -0.02 + Math.cos(a) * 0.36;
      k.thing('table', x, z, i % 2 ? '#e8a321' : s, a, 0.02, 0.9);
    }
    for (const x of [-0.42, 0.42]) k.tree(x, -0.42, 1).tree(x, 0.42, 0.8);
  } else {
    // Covered arcade with an arched glass roof.
    for (const q of [-1, 1])
      k.box(q * 0.29, 0.02, -0.02, 0.26, 0.24, 0.8, k.pick(L.wall), { win: { k: 3, u: 1, v: 1, d: 5 } });
    const N = 6;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI,
        e = ((i + 1) / N) * Math.PI,
        P = (t: number, z: number) => [Math.cos(t) * 0.18, 0.25 + Math.sin(t) * 0.16, z];
      k.face([P(a, 0.38), P(a, -0.42), P(e, -0.42), P(e, 0.38)], i % 2 ? '#cfe6ea' : '#e6f2f3', 0.35);
    }
    k.box(0, 0.24, 0.385, 0.36, 0.05, 0.02, s, { glow: 0.8 }).box(0, 0.021, 0, 0.3, 0.004, 0.9, '#e6dcc4');
  }
}

/** Workshops without a sawtooth roof: tanks, container yard, brewery, sawmill sheds. Returns its chimneys. */
export function oddWorks(k: Raw, b: BuildingDTO): number[][] | null {
  if (!k.has(0.5)) return null;
  const form = k.pick(['tanks', 'boxes', 'brewery', 'halls']),
    tops: number[][] = [];
  k.plot('#b9b4a8');
  if (form === 'tanks') {
    // Three tanks inside the low wall that would hold a leak, the pipes between them, and the pump house.
    for (const [x, z, w, d] of [
      [0, -0.445, 0.92, 0.018],
      [0, 0.06, 0.92, 0.018],
      [-0.451, -0.19, 0.018, 0.5],
      [0.451, -0.19, 0.018, 0.5],
    ])
      k.box(x, 0.02, z, w, 0.03, d, '#a9a89e');
    const h = 0.22 + b.lv * 0.05,
      band = k.pick(SIGN);
    for (const [x, z, r] of [
      [-0.27, -0.24, 0.16],
      [0.08, -0.24, 0.15],
      [0.34, -0.12, 0.09],
    ]) {
      k.cyl(x, 0.02, z, r, r, h, '#eceeea', 20).cyl(x, 0.02 + h, z, r + 0.003, 0.01, r * 0.16, '#d5d9d6', 20);
      k.cyl(x, 0.02 + h * 0.62, z, r + 0.002, r + 0.002, 0.03, band, 20);
      for (const t of [0.02, 0.3, 0.98]) k.cyl(x, 0.02 + h * t, z, r + 0.003, r + 0.003, 0.004, '#c3cacb', 20);
      // Ladder, and the rail round the roof.
      for (const s of [-1, 1]) k.box(x + s * 0.01, 0.02, z + r + 0.006, 0.003, h + 0.03, 0.003, '#59636a');
      for (let i = 0; i < h / 0.035; i++) k.box(x, 0.035 + i * 0.035, z + r + 0.006, 0.02, 0.0025, 0.0025, '#59636a');
      for (let i = 0; i < 10; i++)
        k.box(
          x + Math.sin(i * 0.628) * r * 0.97,
          0.02 + h,
          z + Math.cos(i * 0.628) * r * 0.97,
          0.003,
          0.03,
          0.003,
          '#d9a53a',
        );
      // Each one drains into the main at the foot of the wall.
      k.box(x, 0.052, (z + r + 0.1) / 2, 0.016, 0.016, 0.1 - z - r, '#d9a53a');
      k.cyl(x, 0.068, 0.025, 0.003, 0.003, 0.014, '#59636a', 7).cyl(x, 0.082, 0.025, 0.012, 0.012, 0.003, '#c8433a', 9);
    }
    k.box(0.04, 0.052, 0.1, 0.62, 0.018, 0.018, '#d9a53a');
    for (const x of [-0.2, 0.05, 0.3]) k.box(x, 0.02, 0.1, 0.012, 0.034, 0.024, '#59636a');
    k.box(0.27, 0.02, 0.25, 0.3, 0.17, 0.2, '#a5afb4', { win: { k: 5, u: 3, v: 1 }, top: '#8d979c' });
    k.rim(0.27, 0.19, 0.25, 0.31, 0.21, '#8b979d', 0.018, 0.012);
    gate(k, 0.27, 0.35, 0.095, 0.125, '#3b7a9e');
    if (b.lv > 1) chimney(k, tops, 0.41, -0.38, 0.8 + b.lv * 0.12, '#c98a70');
  } else if (form === 'boxes') {
    const C = ['#c8543f', '#3b7a9e', '#d9a53a', '#5d8a56', '#e6ebee', '#7a4a6a'];
    for (let r = 0; r < 4; r++)
      for (let i = 0; i < 2; i++) {
        const n = 1 + ((k.r() * (1 + b.lv)) | 0);
        for (let q = 0; q < n; q++) box(k, -0.24 + i * 0.31, 0.02 + q * 0.092, -0.38 + r * 0.14, k.pick(C));
      }
    // Gantry over the piles: braced legs on rails, a beam in two girders, the trolley and its spreader.
    const Y = '#e8a321';
    for (const x of [-0.42, 0.24]) {
      k.box(x, 0.02, -0.17, 0.02, 0.006, 0.6, '#59636a').box(x, 0.026, -0.17, 0.03, 0.022, 0.3, Y);
      for (const s of [-1, 1])
        k.box(x, 0.048, -0.17 + s * 0.11, 0.02, 0.46, 0.022, Y).cyl(
          x,
          0.026,
          -0.17 + s * 0.13,
          0.012,
          0.012,
          0.006,
          '#2b2f33',
          9,
        );
      k.box(x, 0.3, -0.17, 0.014, 0.014, 0.2, Y).box(x, 0.49, -0.17, 0.03, 0.03, 0.26, Y);
    }
    for (const s of [-1, 1]) k.box(-0.09, 0.515, -0.17 + s * 0.05, 0.76, 0.03, 0.016, Y);
    k.box(-0.2, 0.547, -0.17, 0.07, 0.03, 0.13, '#59636a').box(-0.2, 0.505, -0.17, 0.05, 0.04, 0.05, '#dfe6ea');
    for (const s of [-1, 1]) k.box(-0.2 + s * 0.05, 0.42, -0.17, 0.002, 0.13, 0.002, '#2b2f33');
    k.box(-0.2, 0.408, -0.17, 0.26, 0.012, 0.09, Y);
    k.box(0.2, 0.02, 0.32, 0.42, 0.18, 0.22, '#93a3ae', { win: { k: 5, u: 4, v: 1 }, top: '#8d979c' });
    k.rim(0.2, 0.2, 0.32, 0.43, 0.23, '#7f8a92', 0.018, 0.012);
    wicket(k, 0.095, 0.43, '#2f5d50');
  } else if (form === 'brewery') {
    const c = k.pick(['#b46a4c', '#a35d4a', '#c49a62']),
      h = 0.36 + b.lv * 0.06;
    k.box(-0.14, 0.02, -0.12, 0.56, h, 0.5, c, { win: { k: 1, u: 4, v: 2 } });
    pitched(k, -0.14, 0.02 + h, -0.12, 0.56, 0.16, 0.5, '#7d8f86', c);
    gate(k, -0.21, 0.13, 0.13, 0.15, '#2f5d50');
    for (let i = 0; i < 3; i++) k.thing('vat', 0.32, -0.3 + i * 0.2);
    for (let i = 0; i < 6; i++) k.thing('keg', -0.36 + (i % 3) * 0.085, 0.28 + ((i / 3) | 0) * 0.09, undefined, i);
    if (b.lv > 1) chimney(k, tops, -0.36, -0.42, 0.95, c);
  } else {
    // Vaulted sheds side by side.
    const c = k.pick(['#8fa3ad', '#7d8f86', '#c9b79a', '#a5afb4']);
    for (let i = 0; i < 3; i++) {
      const x = -0.29 + i * 0.29;
      vaulted(
        k,
        x,
        -0.41,
        0.25,
        0.26,
        0.15 + b.lv * 0.04,
        c,
        i % 2 ? '#a5afb4' : '#8f9aa0',
        ['#d9a53a', '#3b7a9e', '#c8543f'][i],
      );
      if (k.has(0.6)) k.thing(k.pick(['pallet', 'planks', 'reel'] as const), x, 0.41);
    }
    if (b.lv > 1) chimney(k, tops, 0.445, -0.44, 0.8 + b.lv * 0.1, '#eef2f2', '#d4493d');
  }
  return tops;
}
/** A freight container of twenty feet: corner posts, ribs, doors with their bars. */
function box(k: Raw, x: number, y: number, z: number, c: C) {
  const [w, h, d] = [0.28, 0.088, 0.1],
    P = '#4b545a';
  k.box(x, y + 0.003, z, w - 0.008, h - 0.006, d - 0.008, c);
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) k.box(x + s * (w / 2 - 0.004), y, z + e * (d / 2 - 0.004), 0.008, h, 0.008, c);
    for (let i = 0; i < 9; i++)
      k.box(x + (i - 4) * 0.029, y + 0.01, z + s * (d / 2 - 0.003), 0.012, h - 0.02, 0.004, c);
    k.box(x + w / 2 - 0.003, y + 0.008, z + s * 0.016, 0.003, h - 0.016, 0.003, P);
  }
  k.box(x + w / 2 - 0.0035, y + 0.006, z, 0.002, h - 0.012, 0.0015, P);
}
