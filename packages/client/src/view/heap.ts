/** What a riot is made of: barricades, burnt cars, what is thrown, and the lorry that throws water back. */
import * as T from 'three';
import { truck, vehicle } from './fleet.ts';
import { turned } from './forge.ts';
import { hash } from './gaits.ts';
import type { Kit } from './models.ts';

const WOOD = ['#a98254', '#94703f', '#b89163', '#7d5e38'],
  STEEL = '#8d979d',
  RUBBER = '#1d1f22';
/** A box turned any way, by its centre: what is thrown on a heap never lies straight. */
function chunk(k: Kit, x: number, y: number, z: number, w: number, h: number, d: number, r: number[], c: string) {
  const g = new T.BoxGeometry(w, h, d);
  g.rotateZ(r[2]);
  g.rotateX(r[0]);
  g.rotateY(r[1]);
  g.translate(x, y, z);
  k.add(g, c);
}
function tyre(k: Kit, x: number, y: number, z: number, flat: number, turn: number) {
  const g = new T.TorusGeometry(0.017, 0.0075, 7, 14);
  g.rotateX(flat);
  g.rotateY(turn);
  g.translate(x, y, z);
  k.add(g, RUBBER);
}
/** A pallet: boards on three runners, leaning on the heap. */
function pallet(k: Kit, x: number, y: number, z: number, lean: number, turn: number, tone: number) {
  const part = (u: number, v: number, w: number, a: number, b: number, c: number, col: string) => {
    const g = new T.BoxGeometry(a, b, c);
    g.translate(u, v, w);
    g.rotateX(lean);
    g.rotateY(turn);
    g.translate(x, y, z);
    k.add(g, col);
  };
  for (let i = 0; i < 6; i++) part(0, 0.005, (i - 2.5) * 0.0145, 0.082, 0.0022, 0.0105, WOOD[(i + tone) % 4]);
  for (const u of [-0.036, 0, 0.036]) part(u, 0, 0, 0.007, 0.008, 0.084, WOOD[(tone + 1) % 4]);
}
/** Crowd-control fence, bent under the rest. */
function fence(k: Kit, x: number, y: number, z: number, r: number[]) {
  const bar = (u: number, v: number, w: number, h: number) => {
    const g = new T.BoxGeometry(w, h, 0.0022);
    g.translate(u, v, 0);
    g.rotateZ(r[2]);
    g.rotateX(r[0]);
    g.rotateY(r[1]);
    g.translate(x, y, z);
    k.add(g, STEEL);
  };
  bar(0, 0.07, 0.15, 0.003);
  bar(0, 0.012, 0.15, 0.003);
  for (let i = 0; i < 12; i++) bar(-0.075 + (i * 0.15) / 11, 0.04, 0.0022, 0.06);
}
/** A slab of tarmac or a kerb stone, broken: no two alike. */
function rubble(k: Kit, x: number, y: number, z: number, d: number, i: number) {
  const g = new T.DodecahedronGeometry(d, 0);
  g.scale(1.1, 0.62, 0.95);
  g.rotateY(i * 2.4);
  g.rotateZ((hash(i * 3.1) - 0.5) * 0.7);
  g.translate(x, y, z);
  k.add(g, ['#5d5c59', '#4b4c4e', '#77736a', '#8b857a'][i % 4]);
}
/** A rubbish bag: a soft lump, tied at the top. */
function sack(k: Kit, x: number, y: number, z: number, i: number) {
  const g = new T.SphereGeometry(0.027, 9, 7),
    p = g.attributes.position;
  for (let j = 0; j < p.count; j++) {
    const a = Math.atan2(p.getZ(j), p.getX(j)),
      m = 1 + 0.09 * Math.sin(a * 5 + i) + 0.06 * Math.sin(p.getY(j) * 190 + i);
    p.setXYZ(j, p.getX(j) * m, p.getY(j) * (p.getY(j) > 0 ? 0.92 : 0.6), p.getZ(j) * m);
  }
  const knot = new T.ConeGeometry(0.007, 0.016, 7),
    c = ['#20242a', '#2b3037', '#20242a', '#39506a', '#4a4f45'][i % 5];
  for (const q of [g, knot]) {
    if (q === knot) q.translate(0, 0.03, 0);
    q.rotateZ((hash(i * 5.7) - 0.5) * 0.9);
    q.rotateY(i * 1.9);
    q.translate(x, y, z);
    q.computeVertexNormals();
    k.add(q, c);
  }
}
export const FRAY = {
  /** The whole width of a street, lower on the pavements. */
  pile(k: Kit) {
    const r = (i: number) => hash(i * 7.31) - 0.5;
    // What is underneath: torn paving, then rubbish bags piled on it. Nothing shows through the heap.
    for (let i = 0; i < 34; i++) {
      const x = -0.375 + (i * 0.75) / 33;
      rubble(k, x, 0.012, r(i + 40) * 0.09, 0.024 + r(i + 80) * 0.012, i);
    }
    for (let i = 0; i < 30; i++) {
      const x = r(i + 120) * 0.68,
        top = 0.05 * Math.cos(x * 3.2);
      sack(k, x, 0.018 + (i % 3) * 0.5 * top, r(i + 160) * 0.07 * (1 - (i % 3) * 0.3), i);
    }
    // Two bins lying down, a third one still standing.
    for (const [x, z, a, c] of [
      [-0.21, 0.035, 0.5, '#3c5a41'],
      [0.13, -0.03, 2.4, '#3c5a41'],
      [0.29, 0.02, 1.2, '#3a4f7a'],
    ] as const) {
      chunk(k, x, 0.052, z, 0.046, 0.05, 0.07, [0.25, a, 0.3], c);
      chunk(k, x + Math.sin(a) * 0.036, 0.056, z + Math.cos(a) * 0.036, 0.05, 0.054, 0.006, [0.25, a, 0.3], '#2a3d2e');
    }
    pallet(k, -0.31, 0.046, 0.052, 1.05, 0.15, 0);
    pallet(k, -0.09, 0.062, 0.05, 1.2, -0.2, 1);
    pallet(k, 0.05, 0.05, 0.06, 0.9, 0.35, 2);
    pallet(k, 0.2, 0.06, 0.046, 1.15, -0.1, 3);
    pallet(k, -0.02, 0.09, -0.012, 0.25, 0.6, 1);
    pallet(k, 0.33, 0.04, -0.03, -0.9, 0.3, 0);
    fence(k, -0.17, 0.02, 0.058, [-0.35, 0.12, 0.16]);
    fence(k, 0.24, 0.026, 0.062, [-0.45, -0.18, -0.2]);
    for (let i = 0; i < 13; i++)
      tyre(
        k,
        r(i + 200) * 0.68,
        0.014 + (i % 3) * 0.021,
        0.062 + r(i + 300) * 0.05,
        i % 4 ? Math.PI / 2 + r(i) : 0.3,
        r(i) * 3,
      );
    // Planks and a road sign pointing at the sky.
    for (let i = 0; i < 9; i++)
      chunk(
        k,
        r(i + 400) * 0.62,
        0.075 + r(i + 410) * 0.03,
        r(i + 420) * 0.05,
        0.009,
        0.0035,
        0.13 + r(i + 430) * 0.05,
        [r(i + 440) * 1.5, r(i + 450) * 3, 0],
        WOOD[i % 4],
      );
    chunk(k, 0.1, 0.1, 0.01, 0.0035, 0.13, 0.0035, [0.5, 0.3, 0.35], STEEL);
    const sign = new T.CylinderGeometry(0.019, 0.019, 0.002, 18);
    sign.rotateX(Math.PI / 2 + 0.5);
    sign.translate(0.077, 0.158, 0.042);
    k.add(sign, '#c4302b');
    // An armchair somebody carried down four floors.
    chunk(k, -0.02, 0.104, 0.026, 0.05, 0.018, 0.045, [0.2, 0.4, 0.12], '#7a3b45');
    chunk(k, -0.028, 0.124, 0.008, 0.05, 0.04, 0.013, [0.35, 0.4, 0.12], '#8a4550');
    for (const s of [-1, 1])
      chunk(k, -0.02 + s * 0.026, 0.115, 0.018 - s * 0.01, 0.009, 0.024, 0.04, [0.2, 0.4, 0.12], '#6d333d');
  },
  /** Water cannon: armoured cab with its grilles, tank, and the nozzle on the roof. */
  cannon(k: Kit) {
    truck(k, '#24344f');
    k.box(0, 0.044, -0.068, 0.134, 0.012, 0.35, '#1b2230').box(0, 0.056, -0.075, 0.13, 0.082, 0.315, '#24344f');
    k.box(0, 0.138, -0.075, 0.118, 0.012, 0.3, '#2c3e5d').box(0, 0.086, -0.075, 0.1325, 0.014, 0.3155, '#e8ecee');
    for (let i = 0; i < 6; i++)
      for (const s of [-1, 1]) k.box(s * 0.0665, 0.056, -0.205 + i * 0.052, 0.003, 0.082, 0.004, '#1b2230');
    // Bumper that pushes heaps aside, grille over the windscreen.
    k.box(0, 0.012, 0.222, 0.15, 0.05, 0.008, '#3a4452').box(0, 0.026, 0.229, 0.15, 0.006, 0.006, '#e0b02e');
    for (let i = 0; i < 7; i++) k.box(-0.048 + i * 0.016, 0.096, 0.2, 0.0016, 0.046, 0.0016, '#11161e');
    for (let i = 0; i < 3; i++) k.box(0, 0.102 + i * 0.016, 0.199, 0.104, 0.0016, 0.0016, '#11161e');
    const base = new T.CylinderGeometry(0.022, 0.026, 0.02, 16),
      pipe = new T.CylinderGeometry(0.0052, 0.0075, 0.075, 12),
      tip = new T.CylinderGeometry(0.0075, 0.0055, 0.012, 12);
    base.translate(0, 0.16, 0.05);
    pipe.rotateX(Math.PI / 2 - 0.12);
    pipe.translate(0, 0.182, 0.088);
    tip.rotateX(Math.PI / 2 - 0.12);
    tip.translate(0, 0.187, 0.13);
    k.add(base, '#1b2230').add(pipe, STEEL).add(tip, '#c4302b');
    k.box(0, 0.168, 0.05, 0.024, 0.02, 0.03, '#2c3e5d');
    for (const s of [-1, 1]) k.box(s * 0.045, 0.146, 0.135, 0.022, 0.011, 0.014, '#3f8cff', 1);
  },
  stone(k: Kit) {
    const g = new T.DodecahedronGeometry(0.0052, 0);
    g.scale(1.2, 0.85, 1);
    k.add(g, '#8b8b86');
  },
  /** Bottle with a burning rag. */
  bottle(k: Kit) {
    turned(
      k,
      0,
      0,
      [
        [0, -0.006],
        [0.0028, -0.006],
        [0.003, -0.005],
        [0.003, 0.004],
        [0.0013, 0.0085],
        [0.0012, 0.0125],
      ],
      '#4f7a4b',
      12,
    );
    k.cyl(0, 0.0125, 0, 0.0014, 0.0004, 0.006, '#ffb84a', 9, 1);
  },
  can(k: Kit) {
    const g = new T.CylinderGeometry(0.0034, 0.0034, 0.013, 10);
    g.rotateZ(Math.PI / 2);
    k.add(g, '#b9c0c4');
  },
};
/** A parked car, drawn as every other one: fire only changes its colour. */
export const wreck = () => vehicle('hatch');
