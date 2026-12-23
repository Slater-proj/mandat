/** Army on the move: vehicles and squads added in 0.8, facing +z. White parts take the colour of the city. */
import * as T from 'three';
import type { Kit } from './models.ts';

const GREEN = '#6b7552',
  DARK = '#4c5540',
  TRACK = '#33372f',
  GUN = '#2c2f2c';
const tracks = (q: Kit, x: number, w: number, l: number) => {
  for (const s of [-1, 1]) {
    q.box(s * x, 0, 0, w, 0.085, l, TRACK).box(s * x, 0.085, 0, w + 0.012, 0.012, l * 0.98, DARK);
    for (let i = 0; i < 5; i++) {
      const g = new T.CylinderGeometry(0.032, 0.032, w + 0.008, 8);
      g.rotateZ(Math.PI / 2);
      g.translate(s * x, 0.04, (i / 4 - 0.5) * l * 0.76);
      q.add(g, '#59604c');
    }
  }
};
const soldier = (q: Kit, x: number, z: number, ry = 0) => {
  q.box(x - 0.012, 0, z, 0.016, 0.066, 0.024, '#3b4136', 0, ry)
    .box(x + 0.012, 0, z, 0.016, 0.066, 0.024, '#3b4136', 0, ry)
    .box(x, 0.064, z, 0.05, 0.062, 0.034, GREEN, 0, ry)
    .box(x, 0.074, z - 0.026, 0.036, 0.044, 0.022, DARK, 0, ry)
    .cyl(x, 0.128, z, 0.015, 0.015, 0.02, '#e0b48c', 7)
    .cyl(x, 0.142, z, 0.024, 0.015, 0.02, '#ffffff', 8);
};
/** Returns false for a kind drawn elsewhere. */
export function troop(q: Kit, k: string): boolean {
  switch (k) {
    case 'inf':
      for (const [x, z] of [
        [-0.1, -0.08],
        [0.02, -0.03],
        [0.12, -0.1],
        [-0.05, 0.09],
        [0.09, 0.08],
      ]) {
        soldier(q, x, z);
        q.box(x + 0.024, 0.088, z + 0.036, 0.01, 0.012, 0.085, GUN);
      }
      return true;
    case 'rocket':
      for (const [x, z] of [
        [-0.09, -0.04],
        [0.06, 0.05],
        [0.1, -0.1],
      ]) {
        soldier(q, x, z);
        const g = new T.CylinderGeometry(0.014, 0.014, 0.17, 7);
        g.rotateX(Math.PI / 2 - 0.25);
        g.translate(x + 0.03, 0.142, z + 0.02);
        q.add(g, '#3f4538').box(x + 0.03, 0.155, z + 0.105, 0.02, 0.02, 0.03, '#c8543f');
      }
      return true;
    case 'eng':
      soldier(q, -0.11, 0.06, 0.4);
      soldier(q, 0.12, 0.09, -0.5);
      // A small lorry full of tools, with its crane.
      q.box(0, 0.035, -0.03, 0.12, 0.03, 0.26, GUN)
        .box(0, 0.06, 0.06, 0.12, 0.08, 0.08, '#d9a53a')
        .box(0, 0.095, 0.102, 0.1, 0.035, 0.004, '#26323d')
        .box(0, 0.06, -0.08, 0.12, 0.035, 0.18, '#d9a53a')
        .box(0, 0.142, 0.05, 0.08, 0.01, 0.06, '#ffffff')
        .box(0.03, 0.09, -0.13, 0.02, 0.09, 0.02, GUN)
        .box(-0.02, 0.17, -0.12, 0.13, 0.016, 0.016, GUN);
      for (const s of [-1, 1]) for (const z of [0.06, -0.11]) q.box(s * 0.06, 0, z, 0.02, 0.05, 0.05, '#1d2024');
      return true;
    case 'tank': {
      tracks(q, 0.115, 0.058, 0.42);
      q.box(0, 0.035, 0, 0.18, 0.075, 0.4, GREEN)
        .box(0, 0.075, 0.17, 0.2, 0.035, 0.08, DARK)
        .cyl(0, 0.108, -0.03, 0.095, 0.078, 0.06, '#7d8763', 10)
        .box(0, 0.12, 0.17, 0.024, 0.024, 0.3, DARK)
        .box(0, 0.116, 0.31, 0.034, 0.032, 0.036, GUN)
        .cyl(0.035, 0.166, -0.05, 0.028, 0.028, 0.014, DARK, 8)
        .box(-0.03, 0.168, -0.055, 0.07, 0.006, 0.07, '#ffffff')
        .box(0, 0.06, -0.21, 0.13, 0.05, 0.03, '#3f4538')
        .box(-0.075, 0.12, -0.14, 0.004, 0.16, 0.004, GUN);
      return true;
    }
    case 'heavy': {
      tracks(q, 0.15, 0.085, 0.54);
      q.box(0, 0.04, 0, 0.24, 0.095, 0.52, '#5f684a')
        .box(0, 0.09, 0.22, 0.29, 0.045, 0.1, DARK)
        .box(0, 0.135, -0.04, 0.24, 0.085, 0.28, '#737d59')
        .box(0, 0.145, 0.12, 0.2, 0.06, 0.06, '#5f684a');
      for (const s of [-1, 1])
        q.box(s * 0.052, 0.165, 0.28, 0.03, 0.03, 0.34, DARK)
          .box(s * 0.052, 0.16, 0.45, 0.042, 0.04, 0.05, GUN)
          .box(s * 0.15, 0.15, -0.09, 0.05, 0.05, 0.12, '#3f4538')
          .box(s * 0.15, 0.155, -0.028, 0.035, 0.036, 0.006, '#c8543f');
      q.box(0, 0.221, -0.06, 0.15, 0.006, 0.12, '#ffffff')
        .cyl(0.06, 0.22, -0.13, 0.035, 0.035, 0.02, DARK, 8)
        .box(0, 0.08, -0.28, 0.2, 0.06, 0.04, '#3f4538');
      return true;
    }
    case 'aa': {
      tracks(q, 0.105, 0.05, 0.36);
      q.box(0, 0.035, 0, 0.17, 0.07, 0.34, GREEN).cyl(0, 0.105, -0.02, 0.08, 0.07, 0.05, '#7d8763', 10);
      for (const s of [-1, 1])
        for (const e of [0.016, 0.04]) {
          const g = new T.CylinderGeometry(0.008, 0.008, 0.26, 6);
          g.rotateX(Math.PI / 2 - 0.7);
          g.translate(s * (0.055 + e * 0.5), 0.215 + e, 0.09);
          q.add(g, GUN);
        }
      q.box(0, 0.15, -0.03, 0.15, 0.04, 0.08, DARK)
        .box(0, 0.19, -0.09, 0.09, 0.05, 0.012, '#c9d0d2')
        .box(0, 0.156, 0.02, 0.06, 0.006, 0.05, '#ffffff');
      return true;
    }
    case 'heli': {
      const g = new T.SphereGeometry(0.075, 10, 7);
      g.scale(0.85, 0.95, 1.75);
      g.translate(0, 0.075, 0.03);
      q.add(g, GREEN)
        .box(0, 0.085, 0.125, 0.07, 0.05, 0.05, '#26445a')
        .box(0, 0.085, -0.2, 0.028, 0.03, 0.26, GREEN)
        .box(0, 0.09, -0.31, 0.012, 0.11, 0.05, '#ffffff')
        .box(0.012, 0.14, -0.31, 0.004, 0.012, 0.1, GUN)
        .box(0, 0.06, 0.01, 0.3, 0.012, 0.05, DARK)
        .cyl(0, 0.14, 0.02, 0.012, 0.01, 0.045, GUN, 6);
      for (const s of [-1, 1])
        q.box(s * 0.12, 0.03, 0.02, 0.034, 0.034, 0.11, '#3f4538')
          .box(s * 0.055, 0, 0.02, 0.01, 0.01, 0.2, GUN)
          .box(s * 0.05, 0, 0.06, 0.008, 0.03, 0.008, GUN)
          .box(s * 0.05, 0, -0.03, 0.008, 0.03, 0.008, GUN);
      q.box(0, 0.012, 0.13, 0.02, 0.02, 0.07, GUN);
      return true;
    }
    // Works: a demolition digger, whose arm is a model of its own.
    case 'digger':
      tracks(q, 0.075, 0.045, 0.25);
      q.box(0, 0.09, -0.02, 0.15, 0.06, 0.19, '#e8a321')
        .box(-0.035, 0.15, 0.03, 0.07, 0.075, 0.08, '#e8a321')
        .box(-0.035, 0.165, 0.072, 0.056, 0.045, 0.004, '#26323d')
        .box(0, 0.1, -0.13, 0.14, 0.07, 0.05, '#3a3f45');
      return true;
    case 'arm': {
      const boom = new T.BoxGeometry(0.026, 0.034, 0.27),
        fore = new T.BoxGeometry(0.022, 0.026, 0.19);
      boom.rotateX(-0.75);
      boom.translate(0.03, 0.09, 0.1);
      fore.rotateX(0.85);
      fore.translate(0.03, 0.12, 0.27);
      q.add(boom, '#e8a321').add(fore, '#e8a321').box(0.03, 0.015, 0.31, 0.07, 0.05, 0.05, '#3a3f45');
      return true;
    }
    case 'rotor':
      for (let i = 0; i < 4; i++) q.box(0, 0, 0, 0.022, 0.006, 0.62, '#3a3f45', 0, (i * Math.PI) / 4);
      return true;
  }
  return false;
}
