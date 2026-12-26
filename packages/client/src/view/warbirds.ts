/** Helicopter, fighter and submarine of the army, facing +z. White parts take the colour of the city. */
import * as T from 'three';
import { type P2, pin, rod, sheet, shell, slab } from './forge.ts';
import type { Kit } from './models.ts';

const GREEN = '#66704e',
  DARK = '#474f3b',
  GUN = '#2c2f2c',
  GLASS = '#1f3442',
  GREY = '#8a959d',
  PALE = '#a3adb3';
/** Upright fin: a side view (z, y), thin. */
const fin = (k: Kit, side: P2[], c: string, x = 0, w = 0.007) => slab(k, side, w, c, x, 0.0015);
export function warbird(k: Kit, kind: string): boolean {
  switch (kind) {
    case 'heli': {
      // Fuselage and tail boom in one skin; the bubble of the cockpit is a part of it.
      shell(
        k,
        [
          { z: 0.196, w: 0.002, y0: 0.062, y1: 0.066 },
          { z: 0.188, w: 0.024, y0: 0.045, y1: 0.084, e: 2.2 },
          { z: 0.166, w: 0.042, y0: 0.031, y1: 0.107, e: 2.4 },
          { z: 0.13, w: 0.053, y0: 0.024, y1: 0.131, e: 2.8 },
          { z: 0.095, w: 0.058, y0: 0.022, y1: 0.141, e: 3.2 },
          { z: 0.04, w: 0.06, y0: 0.022, y1: 0.145, e: 3.4 },
          { z: -0.03, w: 0.058, y0: 0.026, y1: 0.146, e: 3.2 },
          { z: -0.08, w: 0.045, y0: 0.045, y1: 0.142, e: 2.6 },
          { z: -0.13, w: 0.026, y0: 0.074, y1: 0.128 },
          { z: -0.2, w: 0.016, y0: 0.088, y1: 0.122 },
          { z: -0.3, w: 0.011, y0: 0.096, y1: 0.12 },
          { z: -0.345, w: 0.003, y0: 0.104, y1: 0.114 },
        ],
        (z, up) =>
          (z > 0.105 && up > 0.36 && z < 0.187) || (z > 0.02 && z < 0.105 && up > 0.52 && up < 0.88)
            ? GLASS
            : up < 0.16
              ? DARK
              : GREEN,
        28,
      );
      // Posts of the canopy.
      for (const s of [-1, 1]) {
        rod(k, [s * 0.05, 0.075, 0.133], [s * 0.026, 0.132, 0.128], 0.0022, GREEN);
        k.box(s * 0.0595, 0.05, 0.034, 0.003, 0.074, 0.003, DARK);
        // Skids on their bows.
        rod(k, [s * 0.062, 0.004, -0.075], [s * 0.062, 0.004, 0.13], 0.0045, GUN);
        rod(k, [s * 0.062, 0.004, 0.13], [s * 0.062, 0.018, 0.152], 0.0045, GUN);
        for (const z of [-0.035, 0.085]) rod(k, [s * 0.03, 0.03, z], [s * 0.062, 0.005, z], 0.0035, GUN);
        // Stub wing, launcher, turbine.
        k.box(s * 0.09, 0.063, -0.005, 0.075, 0.007, 0.036, GREEN);
        drum(k, s * 0.115, 0.047, -0.005, 0.015, 0.085, '#59624a');
        drum(k, s * 0.115, 0.047, 0.0385, 0.0125, 0.003, GUN);
        drum(k, s * 0.03, 0.146, -0.052, 0.013, 0.07, DARK);
        drum(k, s * 0.03, 0.146, -0.089, 0.0095, 0.005, GUN);
        // Tailplane.
        k.box(s * 0.04, 0.108, -0.27, 0.06, 0.004, 0.024, GREEN);
      }
      rod(k, [0, 0.03, 0.125], [0, 0.018, 0.165], 0.0055, GUN);
      rod(k, [0, 0.018, 0.165], [0, 0.017, 0.21], 0.0032, GUN);
      k.cyl(0, 0.143, 0.02, 0.011, 0.007, 0.046, GUN, 14);
      fin(
        k,
        [
          [-0.325, 0.1],
          [-0.29, 0.112],
          [-0.33, 0.19],
          [-0.356, 0.19],
          [-0.35, 0.1],
        ],
        '#ffffff',
      );
      pin(k, 0.012, -0.336, 0.16, 0.045, 0.002, '#59605a', 24);
      pin(k, 0.013, -0.336, 0.16, 0.007, 0.012, GUN);
      return true;
    }
    case 'rotor':
      // Four tapered blades that droop a little, and the hub.
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2,
          g = new T.BoxGeometry(0.021, 0.0035, 0.285, 1, 1, 4),
          p = g.attributes.position;
        for (let j = 0; j < p.count; j++) {
          const z = p.getZ(j) + 0.165;
          p.setXYZ(j, p.getX(j) * (1.1 - z), p.getY(j) - z * z * 0.09, z);
        }
        g.rotateY(a);
        k.add(g, '#33383b');
        rod(k, [0, 0, 0], [Math.sin(a) * 0.035, 0, Math.cos(a) * 0.035], 0.004, '#8b9298');
      }
      k.cyl(0, -0.006, 0, 0.011, 0.008, 0.014, '#59605a', 14);
      return true;
    case 'air': {
      shell(
        k,
        [
          { z: 0.3, w: 0.001, y0: 0.019, y1: 0.021 },
          { z: 0.27, w: 0.011, y0: 0.009, y1: 0.031 },
          { z: 0.22, w: 0.022, y0: 0.0, y1: 0.042 },
          { z: 0.16, w: 0.029, y0: -0.006, y1: 0.052, e: 2.4 },
          { z: 0.09, w: 0.036, y0: -0.01, y1: 0.056, e: 3 },
          { z: 0, w: 0.043, y0: -0.011, y1: 0.056, e: 3.6 },
          { z: -0.12, w: 0.043, y0: -0.01, y1: 0.053, e: 3.6 },
          { z: -0.21, w: 0.036, y0: -0.004, y1: 0.05, e: 3 },
          { z: -0.25, w: 0.028, y0: 0, y1: 0.045 },
        ],
        (z, up) => (z > 0.262 ? '#59636a' : up < 0.35 ? PALE : GREY),
        28,
      );
      // Canopy, intakes, nozzle.
      shell(
        k,
        [
          { z: 0.2, w: 0.002, y0: 0.038, y1: 0.042 },
          { z: 0.175, w: 0.013, y0: 0.036, y1: 0.06 },
          { z: 0.13, w: 0.018, y0: 0.036, y1: 0.076 },
          { z: 0.08, w: 0.016, y0: 0.04, y1: 0.073 },
          { z: 0.03, w: 0.004, y0: 0.048, y1: 0.057 },
        ],
        () => GLASS,
        18,
      );
      drum(k, 0, 0.0225, -0.262, 0.026, 0.03, '#4a5056', 0.021);
      drum(k, 0, 0.0225, -0.2785, 0.018, 0.002, '#ffb14a');
      for (const s of [-1, 1]) {
        slab(
          k,
          [
            [0.115, -0.004],
            [0.1, 0.034],
            [-0.05, 0.034],
            [-0.05, -0.006],
          ],
          0.022,
          GREY,
          s * 0.043,
        );
        k.box(s * 0.043, 0.0, 0.108, 0.016, 0.028, 0.004, GUN);
        const w = (l: P2[]) => l.map(([x, z]) => [s * x, z] as P2);
        sheet(
          k,
          w([
            [0.035, 0.09],
            [0.24, -0.095],
            [0.24, -0.14],
            [0.035, -0.14],
          ]),
          0.018,
          0.007,
          GREY,
          0.0015,
        );
        sheet(
          k,
          w([
            [0.03, -0.17],
            [0.115, -0.245],
            [0.115, -0.275],
            [0.03, -0.25],
          ]),
          0.02,
          0.005,
          GREY,
          0.001,
        );
        // Marks of the city on the wings, a missile at each tip.
        sheet(
          k,
          w([
            [0.115, -0.02],
            [0.165, -0.065],
            [0.165, -0.115],
            [0.115, -0.115],
          ]),
          0.0252,
          0.0008,
          '#ffffff',
        );
        drum(k, s * 0.243, 0.0215, -0.1, 0.0055, 0.12, '#e6e9ea');
        for (const x of [0.1, 0.17]) drum(k, s * x, 0.004, -0.06, 0.007, 0.1, '#d5d9da');
      }
      fin(
        k,
        [
          [-0.1, 0.048],
          [-0.2, 0.14],
          [-0.245, 0.14],
          [-0.235, 0.046],
        ],
        '#ffffff',
        0,
        0.006,
      );
      return true;
    }
    case 'sub': {
      const rib = (z: number, r: number, lift = 0) => ({ z, w: r, y0: -r + lift, y1: r + lift });
      shell(
        k,
        [
          rib(0.38, 0.004),
          rib(0.372, 0.034),
          rib(0.35, 0.062),
          rib(0.31, 0.084),
          rib(0.25, 0.097),
          rib(0.15, 0.1),
          rib(-0.1, 0.1),
          rib(-0.2, 0.09),
          rib(-0.29, 0.06),
          rib(-0.36, 0.028),
          rib(-0.385, 0.012),
        ],
        (_, up) => (up > 0.62 ? '#33404b' : up > 0.5 ? '#2a343d' : '#6a3a34'),
        32,
      );
      // Sail with its own lines, planes, masts.
      shell(
        k,
        [
          { z: 0.135, w: 0.002, y0: 0.08, y1: 0.17 },
          { z: 0.12, w: 0.016, y0: 0.08, y1: 0.178, e: 3 },
          { z: 0.08, w: 0.026, y0: 0.08, y1: 0.185, e: 4 },
          { z: 0.02, w: 0.024, y0: 0.08, y1: 0.185, e: 4 },
          { z: -0.03, w: 0.011, y0: 0.08, y1: 0.18, e: 3 },
          { z: -0.05, w: 0.002, y0: 0.08, y1: 0.17 },
        ],
        () => '#33404b',
      );
      for (const s of [-1, 1]) {
        k.box(s * 0.048, 0.142, 0.06, 0.05, 0.005, 0.03, '#2a343d').box(
          s * 0.055,
          -0.003,
          -0.34,
          0.09,
          0.006,
          0.036,
          '#2a343d',
        );
        for (let i = 0; i < 6; i++) k.box(s * 0.022, 0.0985, -0.02 - i * 0.032, 0.022, 0.003, 0.026, '#26303a');
      }
      for (const [z, h, r] of [
        [0.07, 0.1, 0.0035],
        [0.05, 0.075, 0.003],
        [0.03, 0.05, 0.005],
      ])
        k.cyl(0, 0.183, z, r, r, h, '#8b979d', 12);
      fin(
        k,
        [
          [-0.3, 0.03],
          [-0.335, 0.1],
          [-0.37, 0.1],
          [-0.37, -0.1],
          [-0.335, -0.1],
          [-0.3, -0.03],
        ],
        '#2a343d',
      );
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2,
          g = new T.BoxGeometry(0.018, 0.046, 0.003);
        g.rotateY(0.6);
        g.translate(0, 0.03, 0);
        g.rotateZ(a);
        g.translate(0, 0, -0.392);
        k.add(g, '#b8903e');
      }
      // The colours of the city, small, on both sides of the sail.
      for (const s of [-1, 1]) k.box(s * 0.0225, 0.15, 0.03, 0.006, 0.016, 0.026, '#ffffff');
      return true;
    }
  }
  return false;
}
/** Drum lying along z: a pod, a nozzle, a missile. */
function drum(k: Kit, x: number, y: number, z: number, r: number, l: number, c: string, back = r) {
  const g = new T.CylinderGeometry(r, back, l, 16);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  k.add(g, c);
}
