/** Buildings added in 0.3, construction sites, animals and rescue vehicles. Same kit as models.ts. */

import * as T from 'three';
import { cop, engine, finely, utility } from './fleet.ts';
import { rod } from './forge.ts';
import type { Kit } from './models.ts';

const LAWN = '#8dbb62',
  PAVE = '#cfcdc4',
  EARTH = '#a98a63';
const base = (k: Kit, w: number, c: string) => k.box(0, -1.2, 0, w, 1.22, w, c);
/** Heap of loose material: a low cone, slightly squashed. */
const heap = (k: Kit, x: number, z: number, r: number, h: number, c: string) => k.cyl(x, 0.02, z, r, r * 0.12, h, c, 9);
/** Pitched roof running along x. */
const roofX = (k: Kit, x: number, y: number, z: number, w: number, h: number, d: number, c: string) =>
  k.gable(x, y, z, d, h, w, c, true);

/** Adds the building to the kit. Returns false for an unknown type. */
export function place(k: Kit, type: string): boolean {
  switch (type) {
    case 'farm': {
      base(k, 1.96, '#8dbb62');
      // Ploughed strips of various crops.
      const crops = ['#c9a94e', '#7da04a', '#8a6a45', '#a8b85a', '#d2b75c'];
      for (let i = 0; i < 9; i++)
        k.box(-0.38 + i * 0.145, 0.02, 0.42, 0.115, 0.022 + (i % 3) * 0.014, 0.98, crops[i % 5]);
      k.box(-0.5, 0.02, -0.52, 0.8, 0.36, 0.5, '#a8432f')
        .box(-0.5, 0.02, -0.268, 0.24, 0.27, 0.01, '#f3efe6')
        .box(-0.5, 0.02, -0.262, 0.012, 0.27, 0.01, '#a8432f');
      roofX(k, -0.5, 0.38, -0.52, 0.88, 0.24, 0.58, '#5f6a4c');
      k.box(0.5, 0.02, -0.62, 0.42, 0.3, 0.36, '#f4ecd8').windows(0.5, 0.04, -0.62, 0.42, 0.36, 1, 0.26, 3, 2);
      roofX(k, 0.5, 0.32, -0.62, 0.48, 0.16, 0.42, '#c25b40');
      k.cyl(0.05, 0.02, -0.72, 0.12, 0.12, 0.66, '#cfd6da', 14).cyl(0.05, 0.68, -0.72, 0.125, 0.02, 0.1, '#8b98a0', 14);
      // Tractor.
      k.box(0.72, 0.05, -0.12, 0.09, 0.07, 0.17, '#3f8a45').box(0.72, 0.12, -0.15, 0.075, 0.07, 0.07, '#26323d');
      for (const s of [-1, 1])
        k.box(0.72 + s * 0.055, 0.02, -0.16, 0.022, 0.1, 0.1, '#1d2024').box(
          0.72 + s * 0.05,
          0.02,
          -0.06,
          0.018,
          0.055,
          0.055,
          '#1d2024',
        );
      for (const [x, z] of [
        [-0.8, 0.15],
        [-0.72, 0.35],
        [-0.82, 0.6],
      ])
        k.cyl(x, 0.02, z, 0.06, 0.06, 0.08, '#d9bd6a', 10);
      k.tree(-0.85, -0.86, 1.5).tree(0.88, -0.88, 1.4, '#6fa04f');
      break;
    }
    case 'vfarm':
      // Ten decks of hanging crops behind glass, a service core, solar roof with its water tank.
      base(k, 0.98, PAVE);
      k.box(0, 0.02, -0.04, 0.56, 1.5, 0.56, '#dfe9ea').box(-0.2, 0.02, -0.29, 0.18, 1.62, 0.16, '#b9c4c6');
      for (let f = 0; f < 7; f++) {
        const y = 0.2 + f * 0.186;
        k.box(0, y, -0.04, 0.7, 0.014, 0.7, '#eef2f1').box(0, y + 0.116, -0.04, 0.565, 0.012, 0.565, '#ff9ae0', 0.7);
        for (let s = 0; s < 4; s++) {
          const [c, q] = [Math.cos((s * Math.PI) / 2), Math.sin((s * Math.PI) / 2)],
            put = (u: number, v: number, w: number, h: number, d: number, up: number, col: string, glow = 0) =>
              k.box(u * c + v * q, y + up, -0.04 - u * q + v * c, s % 2 ? d : w, h, s % 2 ? w : d, col, glow);
          // Trough, foliage in clumps, a glass screen in its frame.
          put(0, 0.325, 0.66, 0.026, 0.044, 0.014, '#7c8a8d');
          for (let i = 0; i < 11; i++) {
            const n = (i * 7 + f * 5 + s * 3) % 5,
              g = new T.SphereGeometry(0.5, 7, 4);
            g.scale(0.074, 0.05 + n * 0.008, 0.06);
            g.translate(-0.3 + i * 0.06, y + 0.05 + n * 0.003, 0.325 - (n % 2) * 0.008);
            g.rotateY((s * Math.PI) / 2);
            g.translate(0, 0, -0.04);
            k.add(g, ['#6fb04f', '#86bd5c', '#5b9a4a', '#9cc765', '#79a848'][n]);
          }
          for (let i = 0; i < 4; i++) put(-0.255 + i * 0.17, 0.283, 0.01, 0.17, 0.008, 0.014, '#aab7ba');
        }
      }
      k.box(0, 1.5, -0.04, 0.7, 0.02, 0.7, '#eef2f1').rim(0, 1.52, -0.04, 0.7, 0.7, '#dfe9ea', 0.02, 0.012);
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 4; j++) {
          const g = new T.BoxGeometry(0.13, 0.006, 0.15);
          g.rotateX(0.3);
          g.translate(0.21 - j * 0.14 + 0.03, 1.555, 0.2 - i * 0.18);
          if (!(j > 2 && i > 1)) k.add(g, '#23406f');
        }
      k.cyl(-0.2, 1.64, -0.29, 0.06, 0.06, 0.1, '#cfd6da', 24)
        .cyl(-0.2, 1.74, -0.29, 0.063, 0.01, 0.022, '#8b979d', 24)
        .vent(0.18, 1.52, -0.28);
      // Entrance hall where the crates come down.
      k.box(0, 0.02, 0.27, 0.34, 0.15, 0.08, '#35566a')
        .box(0, 0.17, 0.29, 0.4, 0.014, 0.16, '#eef2f1')
        .box(-0.07, 0.024, 0.311, 0.1, 0.13, 0.004, '#8fc3d4', 0.4)
        .box(0.08, 0.024, 0.311, 0.1, 0.13, 0.004, '#59636a');
      for (const [x, y, c] of [
        [0.2, 0.02, '#a9814f'],
        [0.255, 0.02, '#b98f5a'],
        [0.225, 0.052, '#a9814f'],
      ] as const)
        k.box(x, y, 0.37, 0.046, 0.03, 0.04, c).box(x, y + 0.03, 0.37, 0.04, 0.008, 0.034, '#7ab24f');
      k.tree(0.41, 0.42, 0.9).tree(-0.4, 0.42, 0.8);
      break;
    case 'lumber':
      base(k, 0.98, EARTH);
      k.box(-0.18, 0.02, -0.2, 0.5, 0.26, 0.42, '#8a5f3c').box(-0.18, 0.02, 0.012, 0.36, 0.2, 0.01, '#2c2520');
      roofX(k, -0.18, 0.28, -0.2, 0.58, 0.14, 0.5, '#5f6a4c');
      for (const [x, z, n] of [
        [0.3, -0.2, 4],
        [0.28, 0.25, 3],
      ] as const)
        for (let r = 0; r < n; r++)
          for (let i = 0; i < n - r; i++) {
            const g = new T.CylinderGeometry(0.032, 0.032, 0.36, 7);
            g.rotateX(Math.PI / 2);
            g.translate(x - 0.1 + i * 0.066 + r * 0.033, 0.052 + r * 0.056, z);
            k.add(g, i % 2 ? '#9b6b42' : '#b08050');
          }
      for (let i = 0; i < 4; i++) k.box(-0.24, 0.02 + i * 0.03, 0.3, 0.32, 0.022, 0.14, i % 2 ? '#d8b27a' : '#c99f66');
      break;
    case 'quarry':
      base(k, 1.96, '#b9b3a4');
      // Terraced pit walls.
      for (let i = 0; i < 4; i++)
        k.box(0, 0.02, -0.9 + i * 0.13, 1.8 - i * 0.22, 0.62 - i * 0.15, 0.16, i % 2 ? '#c9c2b1' : '#aaa391');
      heap(k, -0.6, 0.35, 0.26, 0.24, '#c4bdac');
      heap(k, -0.2, 0.62, 0.2, 0.17, '#a9a292');
      k.box(0.55, 0.02, 0.05, 0.3, 0.42, 0.3, '#8d99a0').box(0.55, 0.44, 0.05, 0.36, 0.05, 0.36, '#c43a2e');
      {
        const g = new T.BoxGeometry(0.09, 0.04, 0.8);
        g.rotateX(-0.42);
        g.translate(0.2, 0.25, 0.3);
        g.rotateY(0.35);
        k.add(g, '#5b636a');
      }
      // Excavator.
      k.box(-0.35, 0.02, -0.12, 0.2, 0.06, 0.24, '#23282d')
        .box(-0.35, 0.08, -0.12, 0.17, 0.12, 0.18, '#f2b43c')
        .box(-0.4, 0.14, -0.06, 0.07, 0.09, 0.08, '#26323d');
      k.box(-0.29, 0.2, -0.3, 0.03, 0.03, 0.26, '#f2b43c')
        .box(-0.29, 0.05, -0.42, 0.03, 0.16, 0.03, '#f2b43c')
        .box(-0.29, 0.03, -0.42, 0.09, 0.05, 0.07, '#5b636a');
      k.van(0.6, 0.72, '#f2b43c', '#5b636a', 0.3);
      break;
    case 'depot':
      base(k, 0.98, PAVE);
      k.box(0, 0.02, -0.14, 0.88, 0.36, 0.6, '#8d99a0')
        .box(0, 0.3, -0.14, 0.892, 0.05, 0.612, '#e8a321')
        .rim(0, 0.38, -0.14, 0.89, 0.61, '#cfd6da', 0.03);
      for (let i = 0; i < 3; i++)
        k.box(-0.28 + i * 0.28, 0.02, 0.165, 0.2, 0.2, 0.012, '#dfe3e6').box(
          -0.28 + i * 0.28,
          0.02,
          0.2,
          0.2,
          0.05,
          0.05,
          '#5b636a',
        );
      k.vent(-0.2, 0.38, -0.2)
        .vent(0.2, 0.38, -0.2)
        .van(0.28, 0.36, '#ffffff', '#2453a6', 0.3, Math.PI / 2);
      for (let i = 0; i < 3; i++)
        k.box(-0.36, 0.02 + i * 0.06, 0.36, 0.14, 0.055, 0.12, ['#b0743f', '#c98f5a', '#a86a38'][i]);
      break;
    case 'market': {
      base(k, 0.98, '#d9d4c6');
      for (const x of [-0.38, 0, 0.38]) for (const z of [-0.36, 0.12]) k.box(x, 0.02, z, 0.03, 0.34, 0.03, '#3f5a4a');
      roofX(k, 0, 0.36, -0.12, 0.94, 0.2, 0.62, '#4a7f9c');
      k.box(0, 0.34, -0.12, 0.92, 0.025, 0.6, '#f3efe6');
      const cloth = ['#d8433b', '#f3efe6', '#2f7d57', '#e8a321'];
      for (let i = 0; i < 4; i++) {
        const x = -0.33 + i * 0.22;
        k.box(x, 0.02, -0.12, 0.17, 0.09, 0.2, '#9b6b42');
        for (let j = 0; j < 3; j++)
          k.box(
            x - 0.05 + j * 0.05,
            0.11,
            -0.12,
            0.04,
            0.03,
            0.16,
            ['#d94f3a', '#e8a321', '#7fae4a', '#b05a8a'][(i + j) % 4],
          );
        k.box(x, 0.2, 0.36, 0.2, 0.012, 0.16, cloth[i]).box(x, 0.02, 0.36, 0.15, 0.08, 0.1, '#b08050');
      }
      k.box(0, 0.44, 0.2, 0.3, 0.07, 0.015, '#ffe3a0', 0.9);
      break;
    }
    case 'dump':
      base(k, 0.98, '#b0aa98');
      heap(k, -0.2, -0.2, 0.26, 0.26, '#7d7466');
      for (let i = 0; i < 26; i++) {
        const a = k.rnd() * 6.28,
          r = k.rnd() * 0.24;
        k.box(
          -0.2 + Math.sin(a) * r,
          0.02 + (0.26 - r) * 0.85,
          -0.2 + Math.cos(a) * r,
          0.035 + k.rnd() * 0.03,
          0.03,
          0.03 + k.rnd() * 0.03,
          ['#d8433b', '#e8a321', '#ffffff', '#3b7a9e', '#5d8a56', '#2c2f33'][(k.rnd() * 6) | 0],
          0,
          a,
        );
      }
      for (const [i, c] of (['#2f7d57', '#e8a321', '#3b7a9e'] as const).entries())
        k.box(-0.3 + i * 0.24, 0.02, 0.34, 0.2, 0.12, 0.14, c).box(
          -0.3 + i * 0.24,
          0.13,
          0.34,
          0.17,
          0.012,
          0.11,
          '#4a4540',
        );
      k.box(0.32, 0.02, -0.26, 0.24, 0.24, 0.3, '#e4ddcc')
        .box(0.32, 0.26, -0.26, 0.28, 0.02, 0.34, '#56636d')
        .van(0.3, 0.1, '#3f8a45', '#f3efe6', 0.28);
      break;
    case 'recycler':
      base(k, 1.96, PAVE);
      k.box(-0.25, 0.02, -0.35, 1.25, 0.5, 0.95, '#eef1f4')
        .box(-0.25, 0.4, -0.35, 1.262, 0.07, 0.962, '#3aa557')
        .rim(-0.25, 0.52, -0.35, 1.27, 0.97, '#dfe6e8');
      for (let i = 0; i < 4; i++) k.box(-0.72 + i * 0.31, 0.52, -0.35, 0.22, 0.1, 0.8, '#23406f');
      for (let i = 0; i < 3; i++) k.box(-0.6 + i * 0.35, 0.02, 0.128, 0.26, 0.28, 0.012, '#59636a');
      for (const [i, c] of (['#3b7a9e', '#e8a321', '#5fae4e', '#d8433b'] as const).entries())
        k.box(-0.7 + i * 0.36, 0.02, 0.66, 0.28, 0.16, 0.24, c).box(
          -0.7 + i * 0.36,
          0.17,
          0.66,
          0.24,
          0.03,
          0.2,
          ['#8fb7cc', '#f3d58a', '#a6d49a', '#eaa39c'][i],
        );
      k.cyl(0.66, 0.02, -0.5, 0.2, 0.2, 0.55, '#cfd6da', 16)
        .cyl(0.66, 0.57, -0.5, 0.2, 0.05, 0.12, '#3aa557', 16)
        .van(0.68, 0.15, '#3aa557', '#ffffff', 0.32, Math.PI / 2)
        .tree(0.86, 0.86, 1.4);
      break;
    case 'hospital':
      base(k, 1.96, PAVE);
      k.box(-0.15, 0.02, -0.4, 1.4, 0.95, 0.62, '#f1f6f7')
        .windows(-0.15, 0.05, -0.4, 1.4, 0.62, 4, 0.225, 12, 5, '#5e97ac', 0.62)
        .box(0.5, 0.02, 0.2, 0.56, 0.55, 0.7, '#f1f6f7')
        .windows(0.5, 0.05, 0.2, 0.56, 0.7, 2, 0.24, 5, 6, '#5e97ac', 0.62)
        .rim(-0.15, 0.97, -0.4, 1.42, 0.64, '#d6453a')
        .rim(0.5, 0.57, 0.2, 0.58, 0.72, '#dfe6e8')
        .box(-0.65, 0.97, -0.4, 0.3, 0.26, 0.3, '#dfe6e8')
        .box(-0.65, 1.02, -0.245, 0.05, 0.18, 0.012, '#d6453a', 1)
        .box(-0.65, 1.085, -0.245, 0.18, 0.05, 0.012, '#d6453a', 1);
      // Helipad on the roof.
      k.cyl(0.15, 0.97, -0.4, 0.25, 0.25, 0.025, '#59636a', 20)
        .box(0.1, 0.996, -0.4, 0.03, 0.004, 0.2, '#ffffff')
        .box(0.2, 0.996, -0.4, 0.03, 0.004, 0.2, '#ffffff')
        .box(0.15, 0.996, -0.4, 0.08, 0.004, 0.03, '#ffffff');
      k.box(-0.35, 0.02, -0.05, 0.6, 0.22, 0.2, '#26445a')
        .box(-0.35, 0.25, 0.05, 0.74, 0.03, 0.4, '#d6453a')
        .van(-0.5, 0.3, '#ffffff', '#d6453a', 0.24)
        .van(-0.1, 0.34, '#ffffff', '#d6453a', 0.24);
      for (const x of [-0.8, -0.45, -0.1]) k.tree(x, 0.8, 1.5);
      break;
    case 'courthouse':
      base(k, 1.96, '#d9d4c6');
      for (let i = 0; i < 5; i++) k.box(0, 0.02 + i * 0.035, 0.42 - i * 0.05, 1.2 - i * 0.02, 0.035, 0.12, '#e4ddcc');
      k.box(0, 0.02, -0.3, 1.6, 0.18, 1.0, '#c9c4b6')
        .box(0, 0.2, -0.38, 1.44, 0.62, 0.78, '#f4ecd8')
        .windows(0, 0.24, -0.38, 1.44, 0.78, 2, 0.28, 8, 4, '#48607a', 0.42);
      for (let i = 0; i < 6; i++) k.cyl(-0.45 + i * 0.18, 0.2, 0.12, 0.036, 0.03, 0.6, '#fbf5e6', 10);
      k.box(0, 0.8, 0.02, 1.14, 0.07, 0.34, '#fbf5e6')
        .gable(0, 0.87, 0.02, 1.16, 0.22, 0.34, '#fbf5e6')
        .hip(0, 0.82, -0.42, 1.5, 0.16, 0.74, '#5d7180', 0.85);
      k.disc(0, 0.94, 0.194, 0.05, '#d9a53a');
      for (const x of [-0.78, 0.78])
        k.cyl(x, 0.02, 0.6, 0.06, 0.06, 0.12, '#c9c4b6', 8)
          .cyl(x, 0.14, 0.6, 0.03, 0.02, 0.2, '#5f7f70', 7)
          .tree(x, 0.86, 1.4);
      break;
    case 'rescue':
      base(k, 1.96, LAWN);
      k.box(0.35, 0.022, 0.1, 0.46, 0.008, 1.7, '#53565a');
      for (let i = 0; i < 6; i++) k.box(0.35, 0.031, -0.6 + i * 0.28, 0.02, 0.003, 0.14, '#ffffff');
      {
        const g = new T.CylinderGeometry(0.42, 0.42, 0.7, 18, 1, false, 0, Math.PI);
        g.rotateZ(Math.PI / 2);
        g.rotateX(-Math.PI / 2);
        g.translate(-0.45, 0.02, -0.45);
        k.add(g, '#d63427')
          .box(-0.45, 0.02, -0.09, 0.56, 0.28, 0.01, '#23282d')
          .box(-0.45, 0.31, -0.085, 0.4, 0.05, 0.01, '#ffffff', 0.4);
      }
      // Water bomber waiting on the apron, and its water tank.
      k.box(-0.35, 0.09, 0.42, 0.11, 0.12, 0.5, '#f2c12e')
        .box(-0.35, 0.21, 0.46, 0.86, 0.022, 0.15, '#f2c12e')
        .box(-0.35, 0.2, 0.2, 0.3, 0.018, 0.09, '#d63427')
        .box(-0.35, 0.16, 0.19, 0.02, 0.16, 0.1, '#d63427')
        .box(-0.35, 0.17, 0.62, 0.08, 0.05, 0.08, '#26323d');
      for (const s of [-1, 1]) k.box(-0.35 + s * 0.17, 0.19, 0.54, 0.05, 0.05, 0.12, '#dfe3e6');
      k.cyl(0.78, 0.02, -0.7, 0.14, 0.14, 0.4, '#5aa9c9', 14)
        .cyl(0.78, 0.42, -0.7, 0.15, 0.02, 0.07, '#dfe6e8', 14)
        .box(0.8, 0.02, 0.3, 0.16, 0.5, 0.16, '#f3efe6')
        .box(0.8, 0.52, 0.3, 0.24, 0.12, 0.24, '#26445a', 0.4);
      break;
    case 'reserve':
      base(k, 0.98, '#86a862');
      k.box(-0.2, 0.02, -0.2, 0.34, 0.2, 0.28, '#8a5f3c');
      roofX(k, -0.2, 0.22, -0.2, 0.42, 0.14, 0.36, '#5f6a4c');
      for (const [x, z] of [
        [0.2, 0.1],
        [0.36, 0.1],
        [0.2, 0.26],
        [0.36, 0.26],
      ])
        k.box(x, 0.02, z, 0.02, 0.5, 0.02, '#7a5a40');
      k.box(0.28, 0.5, 0.18, 0.24, 0.02, 0.24, '#9b6b42')
        .box(0.28, 0.6, 0.18, 0.28, 0.025, 0.28, '#5f6a4c')
        .rim(0.28, 0.52, 0.18, 0.24, 0.24, '#8a5f3c', 0.05, 0.012);
      k.box(-0.3, 0.02, 0.4, 0.02, 0.14, 0.02, '#7a5a40')
        .box(-0.3, 0.12, 0.4, 0.2, 0.08, 0.015, '#d8b27a')
        .cyl(0.05, 0.02, -0.36, 0.1, 0.1, 0.008, '#61b9d8', 10);
      k.tree(-0.4, 0.12, 1.6, '#4a8a4d').tree(0.4, -0.36, 1.8).tree(0.1, 0.42, 1.2, '#6fb04f');
      break;
    case 'cabin':
      cabin(k);
      break;
    default:
      return false;
  }
  return true;
}
/** Log cabin: round logs crossed at the corners, shingled roof, porch, stone chimney, firewood under the eaves. */
function cabin(k: Kit) {
  const [W, D, H] = [0.4, 0.29, 0.155],
    logs = ['#8a5f3d', '#7d5536', '#946845'],
    log = (a: [number, number, number], b: [number, number, number], r: number, i: number) => {
      rod(k, a, b, r, logs[i % 3], r, 10);
      for (const [p, q] of [
        [a, b],
        [b, a],
      ]) {
        const l = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]),
          e = p.map((v, j) => v + ((v - q[j]) / l) * 0.0006) as [number, number, number];
        rod(k, p, e, r * 0.92, '#d3a878', r * 0.92, 10);
      }
    };
  k.box(0, -0.6, 0, 0.5, 0.62, 0.42, '#77716a');
  k.box(0, 0.02, 0, W, H, D, '#5d412b');
  for (let i = 0; i < 8; i++) {
    const y = 0.031 + i * 0.0195;
    for (const s of [-1, 1]) {
      log([-W / 2 - 0.022, y, (s * D) / 2], [W / 2 + 0.022, y, (s * D) / 2], 0.0108, i);
      log([(s * W) / 2, y + 0.0098, -D / 2 - 0.022], [(s * W) / 2, y + 0.0098, D / 2 + 0.022], 0.0108, i + 1);
    }
  }
  // Roof: gables of planks, two slopes laid in courses of shingles.
  const y0 = 0.178,
    up = 0.135,
    deep = 0.235;
  k.gable(-W / 2 + 0.004, y0, 0, D + 0.02, up * 0.62, 0.016, '#7d5536', true).gable(
    W / 2 - 0.004,
    y0,
    0,
    D + 0.02,
    up * 0.62,
    0.016,
    '#7d5536',
    true,
  );
  for (const s of [-1, 1])
    for (let r = 0; r < 9; r++) {
      const t = r / 9,
        g = new T.BoxGeometry(0.5, 0.007, (deep / 9) * 1.35);
      g.rotateX(s * (Math.atan2(up, deep) - 0.06));
      g.translate(0, y0 - 0.02 + up * t + 0.01, s * (deep - deep * t - deep / 18));
      k.add(g, r % 2 ? '#5a6648' : '#626e4e');
      // Joints between the shingles, along the slope.
      for (let i = 0; i < 11; i++) {
        const j = new T.BoxGeometry(0.0022, 0.0015, (deep / 9) * 1.05);
        j.rotateX(s * (Math.atan2(up, deep) - 0.06));
        j.translate(
          -0.218 + i * 0.042 + (r % 2) * 0.018,
          y0 - 0.02 + up * t + 0.0142,
          s * (deep - deep * t - deep / 18),
        );
        k.add(j, '#454f37');
      }
    }
  k.box(0, y0 + up - 0.012, 0, 0.5, 0.012, 0.024, '#4d573d');
  // Door, window with its shutters, porch step, lantern.
  const z = D / 2 + 0.0105;
  k.box(-0.07, 0.02, z, 0.078, 0.134, 0.006, '#4a3322').box(-0.07, 0.024, z + 0.002, 0.064, 0.124, 0.006, '#6b4a30');
  for (const x of [-0.086, -0.07, -0.054]) k.box(x, 0.026, z + 0.0055, 0.0015, 0.12, 0.001, '#3b2a1e');
  k.cyl(-0.046, 0.08, z + 0.006, 0.003, 0.003, 0.008, '#c9c2b0');
  k.box(0.095, 0.075, z, 0.074, 0.064, 0.006, '#d9c7a4').box(
    0.095,
    0.081,
    z + 0.002,
    0.06,
    0.052,
    0.005,
    '#ffd083',
    0.9,
  );
  k.box(0.095, 0.081, z + 0.005, 0.004, 0.052, 0.002, '#d9c7a4').box(
    0.095,
    0.105,
    z + 0.005,
    0.06,
    0.004,
    0.002,
    '#d9c7a4',
  );
  for (const s of [-1, 1]) k.box(0.095 + s * 0.054, 0.075, z + 0.001, 0.03, 0.064, 0.005, '#4f6b48');
  k.box(-0.07, 0.02, z + 0.026, 0.12, 0.01, 0.04, '#9a8f80').box(
    -0.013,
    0.12,
    z + 0.006,
    0.01,
    0.016,
    0.01,
    '#ffd083',
    0.8,
  );
  // Chimney of field stones against the side wall.
  for (let i = 0; i < 17; i++)
    for (let j = 0; j < 2; j++) {
      const w = 0.034 + ((i * 5 + j * 3) % 3) * 0.004,
        odd = i % 2;
      k.box(
        0.235 + (odd ? (j - 0.5) * 0.034 : 0),
        0.02 + i * 0.019,
        -0.04 + (odd ? 0 : (j - 0.5) * 0.034),
        odd ? w : 0.066,
        0.0185,
        odd ? 0.066 : w,
        ['#8f887d', '#9d968a', '#7f796f', '#a8a094'][(i * 7 + j * 5) % 4],
      );
    }
  k.box(0.235, 0.343, -0.04, 0.078, 0.01, 0.078, '#6f695f').box(0.235, 0.353, -0.04, 0.034, 0.012, 0.034, '#2c2a28');
  // Firewood between two posts, a chopping block.
  for (const q of [-0.1, 0.1]) k.box(-0.262, 0, q - 0.02, 0.012, 0.11, 0.012, '#6b4a30');
  for (let r = 0; r < 5; r++)
    for (let i = 0; i < 9 - (r % 2); i++) {
      const Y = 0.0125 + r * 0.0185,
        Z = -0.112 + (i + (r % 2) * 0.5) * 0.0205;
      rod(k, [-0.29, Y, Z], [-0.225, Y, Z], 0.0098, '#6f5038', 0.0098, 8);
      rod(k, [-0.29, Y, Z], [-0.2908, Y, Z], 0.0086, '#d3a878', 0.0086, 8);
    }
  k.cyl(0.29, 0, 0.18, 0.026, 0.024, 0.036, '#7d5b3e', 16).cyl(0.29, 0.036, 0.18, 0.0225, 0.0225, 0.001, '#d3a878', 16);
}
/** Construction site of a public building: slab, columns, scaffolding, pallets. */
export function site(k: Kit, size: number) {
  const w = size - 0.06,
    r = w / 2 - 0.16;
  base(k, w, '#b3a184');
  k.box(0, 0.02, 0, w * 0.72, 0.05, w * 0.72, '#c9c5b8');
  for (const x of [-1, 0, 1])
    for (const z of [-1, 0, 1])
      k.box(x * r * 0.72, 0.07, z * r * 0.72, 0.045, 0.36 + (x + z > 0 ? 0 : 0.2), 0.045, '#bdb8aa');
  k.box(-r * 0.3, 0.42, 0, r * 1.1, 0.035, r * 1.5, '#c9c5b8');
  for (let i = 0; i <= 4; i++) k.box(-r + (i * r) / 2, 0.02, r * 0.95, 0.012, 0.6, 0.012, '#e8a321');
  for (const y of [0.2, 0.4, 0.6]) k.box(0, y, r * 0.95, r * 2, 0.012, 0.05, '#d8b27a');
  k.box(r, 0.02, -r * 0.5, 0.16, 0.08, 0.12, '#b5563f').box(r, 0.02, 0, 0.14, 0.05, 0.16, '#d8b27a');
  heap(k, -r * 0.95, -r * 0.9, 0.12, 0.1, '#d9c08a');
  if (size < 3) return;
  // Large works: a tower crane, site huts, more earth.
  const h = 1.1 + size * 0.16;
  for (const [x, z] of [
    [-0.05, -0.05],
    [0.05, -0.05],
    [-0.05, 0.05],
    [0.05, 0.05],
  ])
    k.box(r * 0.55 + x, 0.02, -r * 0.55 + z, 0.018, h, 0.018, '#e8b030');
  for (let i = 1; i < 9; i++) k.box(r * 0.55, (h * i) / 9, -r * 0.55, 0.12, 0.014, 0.12, '#e8b030');
  k.box(r * 0.55 - r * 0.35, h, -r * 0.55, r * 1.5, 0.05, 0.06, '#e8b030')
    .box(r * 0.55 + r * 0.32, h - 0.12, -r * 0.55, 0.18, 0.14, 0.14, '#b0a999')
    .box(r * 0.55, h - 0.1, -r * 0.55 + 0.09, 0.1, 0.12, 0.08, '#26323d')
    .box(-r * 0.3, h * 0.55, -r * 0.55, 0.008, h * 0.45, 0.008, '#33373b')
    .box(-r * 0.3, h * 0.5, -r * 0.55, 0.2, 0.05, 0.05, '#c8543f');
  for (let i = 0; i < size - 1; i++)
    k.box(-r + 0.2 + i * 0.34, 0.02, r * 0.72, 0.3, 0.13, 0.15, i % 2 ? '#3b7a9e' : '#eceeea');
  heap(k, r * 0.8, r * 0.3, 0.26, 0.22, '#a98a63');
  heap(k, r * 0.55, r * 0.45, 0.2, 0.15, '#b89a72');
}
/** Moving things, facing +z. Returns false for an unknown one. */
export function moving(q: Kit, k: string): boolean {
  switch (k) {
    case 'truck':
      finely(() => engine(q));
      break;
    case 'ambulance':
      finely(() => utility(q, 0, 0, 0, 0.27, '#ffffff', '#d6453a', true));
      break;
    case 'van':
      // White with an orange band, a ladder on the roof and an amber lamp.
      finely(() => utility(q, 0, 0, 0, 0.29, '#ffffff', '#ee8b22', false));
      for (const s of [-1, 1]) q.box(s * 0.022, 0.153, -0.035, 0.005, 0.005, 0.2, '#c9cfd3');
      for (let i = 0; i < 9; i++) q.box(0, 0.154, -0.128 + i * 0.0232, 0.044, 0.003, 0.004, '#c9cfd3');
      for (const z of [-0.1, 0.03]) q.box(0, 0.147, z, 0.1, 0.006, 0.006, '#3a3f45');
      q.cyl(0.036, 0.147, 0.062, 0.009, 0.008, 0.013, '#ff9a2e', 16, 0.8);
      break;
    case 'patrol':
      finely(() => cop(q));
      break;
    case 'plow':
      q.box(0, 0.035, -0.05, 0.14, 0.09, 0.24, '#f2b43c')
        .box(0, 0.04, 0.12, 0.13, 0.12, 0.09, '#f2b43c')
        .box(0, 0.1, 0.135, 0.12, 0.05, 0.065, '#26323d')
        .box(0, 0.12, -0.06, 0.12, 0.02, 0.2, '#e4ddcc')
        .box(0, 0.165, 0.11, 0.05, 0.016, 0.03, '#ff9a2e', 1)
        .box(0, 0, 0.22, 0.22, 0.07, 0.025, '#c9532c');
      for (const s of [-1, 1]) for (const z of [-0.12, 0.11]) q.box(s * 0.062, 0, z, 0.024, 0.055, 0.055, '#1d2024');
      break;
    case 'plane':
      q.box(0, 0, 0, 0.13, 0.14, 0.72, '#f2c12e')
        .box(0, 0.13, 0.06, 1.12, 0.026, 0.19, '#f2c12e')
        .box(0, 0.1, -0.31, 0.42, 0.02, 0.12, '#d63427')
        .box(0, 0.12, -0.32, 0.024, 0.2, 0.13, '#d63427')
        .box(0, 0.08, 0.3, 0.1, 0.05, 0.1, '#26323d')
        .box(0, 0, 0.38, 0.1, 0.09, 0.06, '#f2c12e')
        .box(0, 0.05, 0, 0.134, 0.024, 0.7, '#d63427');
      for (const s of [-1, 1])
        q.box(s * 0.24, 0.1, 0.16, 0.07, 0.07, 0.17, '#e4ddcc')
          .box(s * 0.24, 0.13, 0.25, 0.2, 0.012, 0.008, '#59636a')
          .box(s * 0.46, 0.0, 0.05, 0.03, 0.09, 0.09, '#f2c12e');
      break;
    default:
      return false;
  }
  return true;
}
