/** Monuments earned by ambitions, their moving parts, and the small things that move above the streets. */
import * as T from 'three';
import type { Kit } from './models.ts';

const PAVE = '#cfcdc4',
  LAWN = '#8dbb62',
  STONE = '#f4ecd8',
  BRONZE = '#5f8f7e',
  WATER = '#61b9d8';
/** Height of the axle of the big wheel, and its radius. */
export const WHEEL = { y: 1.34, r: 1.12, n: 12 };
const base = (k: Kit, w: number, c: string) => k.box(0, -1.2, 0, w, 1.22, w, c);

/** Adds the monument to the kit. Returns false for any other type. */
export function wonder(k: Kit, type: string): boolean {
  switch (type) {
    case 'fountain':
      base(k, 0.98, PAVE);
      k.cyl(0, 0.02, 0, 0.38, 0.38, 0.018, '#d9d4c6', 20)
        .cyl(0, 0.03, 0, 0.33, 0.35, 0.05, STONE, 20)
        .cyl(0, 0.075, 0, 0.31, 0.31, 0.008, WATER, 20, 0.15)
        .cyl(0, 0.06, 0, 0.05, 0.035, 0.16, STONE, 8)
        .cyl(0, 0.2, 0, 0.05, 0.16, 0.04, STONE, 14)
        .cyl(0, 0.236, 0, 0.14, 0.14, 0.008, WATER, 14, 0.15)
        .cyl(0, 0.23, 0, 0.03, 0.022, 0.12, STONE, 8)
        .cyl(0, 0.34, 0, 0.03, 0.08, 0.026, STONE, 12);
      for (const [x, z] of [
        [-0.42, -0.42],
        [0.42, -0.42],
        [-0.42, 0.42],
        [0.42, 0.42],
      ])
        k.box(x, 0.02, z, 0.12, 0.03, 0.12, '#e36a86').tree(x, z, 1);
      k.bench(0, 0.44)
        .bench(0, -0.44)
        .bench(-0.44, 0, Math.PI / 2)
        .bench(0.44, 0, Math.PI / 2);
      return true;
    case 'statue': {
      base(k, 0.98, PAVE);
      k.box(0, 0.02, 0, 0.5, 0.04, 0.5, '#d9d4c6')
        .box(0, 0.06, 0, 0.36, 0.04, 0.36, STONE)
        .box(0, 0.1, 0, 0.24, 0.28, 0.24, STONE)
        .box(0, 0.38, 0, 0.28, 0.03, 0.28, '#e4ddcc')
        .box(0, 0.2, 0.123, 0.15, 0.08, 0.006, '#b8903e', 0.2);
      // The founder: coat, plan under the arm, one hand towards the city.
      for (const s of [-1, 1]) k.box(s * 0.03, 0.41, 0, 0.035, 0.15, 0.045, BRONZE);
      k.cyl(0, 0.52, 0, 0.075, 0.05, 0.17, BRONZE, 8)
        .cyl(0, 0.69, 0, 0.022, 0.022, 0.03, BRONZE, 6)
        .cyl(0, 0.71, 0, 0.034, 0.03, 0.062, BRONZE, 8)
        .cyl(0, 0.765, 0, 0.055, 0.05, 0.012, BRONZE, 8)
        .cyl(0, 0.77, 0, 0.032, 0.03, 0.05, BRONZE, 8);
      const arm = new T.BoxGeometry(0.03, 0.17, 0.03);
      arm.translate(0, 0.085, 0);
      arm.rotateX(1.2);
      arm.translate(0.06, 0.65, 0);
      k.add(arm, BRONZE).box(-0.075, 0.54, 0.02, 0.026, 0.12, 0.036, BRONZE);
      for (const s of [-1, 1])
        k.box(s * 0.36, 0.02, 0, 0.1, 0.04, 0.7, LAWN)
          .tree(s * 0.36, -0.26, 1.1)
          .tree(s * 0.36, 0.26, 0.9);
      return true;
    }
    case 'wheel': {
      base(k, 1.96, PAVE);
      k.cyl(0, 0.02, 0, 0.92, 0.92, 0.012, '#e6dcc4', 24);
      const leg = (x: number, z: number) => {
        const L = Math.hypot(WHEEL.y, x),
          g = new T.CylinderGeometry(0.026, 0.036, L, 7);
        g.rotateZ(Math.atan2(x, WHEEL.y));
        g.translate(x / 2, WHEEL.y / 2, z);
        k.add(g, '#f7f9fa');
      };
      for (const z of [-0.2, 0.2]) {
        leg(-0.62, z);
        leg(0.62, z);
      }
      const axle = new T.CylinderGeometry(0.05, 0.05, 0.5, 10);
      axle.rotateX(Math.PI / 2);
      axle.translate(0, WHEEL.y, 0);
      k.add(axle, '#d8433b');
      k.box(0, 0.02, 0, 0.7, 0.07, 0.36, '#9aa4a8')
        .box(0.72, 0.02, 0.66, 0.24, 0.2, 0.2, '#fbf5e6')
        .box(0.72, 0.09, 0.762, 0.16, 0.08, 0.006, '#ffdf9a', 0.8)
        .hip(0.72, 0.22, 0.66, 0.32, 0.13, 0.28, '#d8433b', 0.05);
      // Stalls and strings of bulbs.
      for (const [x, z, c] of [
        [-0.72, 0.66, '#2f7d57'],
        [-0.74, -0.7, '#e8a321'],
        [0.74, -0.7, '#7a4a9c'],
      ] as const)
        k.box(x, 0.02, z, 0.24, 0.12, 0.18, '#fbf5e6').hip(x, 0.17, z, 0.32, 0.1, 0.26, c, 0.1);
      for (let i = 0; i < 9; i++)
        k.box(-0.6 + i * 0.15, 0.3 - Math.sin((i / 8) * Math.PI) * 0.06, 0.88, 0.022, 0.022, 0.022, '#ffe08a', 1);
      for (const x of [-0.66, 0.66]) k.cyl(x, 0.02, 0.88, 0.012, 0.01, 0.3, '#8b979d', 5);
      return true;
    }
    case 'arch': {
      base(k, 1.96, PAVE);
      k.cyl(0, 0.02, 0, 0.94, 0.94, 0.012, '#d9d4c6', 28);
      for (const s of [-1, 1]) {
        k.box(s * 0.46, 0.03, 0, 0.42, 0.78, 0.5, STONE).box(s * 0.46, 0.03, 0, 0.46, 0.08, 0.54, '#e4ddcc');
        k.box(s * 0.46, 0.34, 0.254, 0.26, 0.3, 0.02, '#e4ddcc').box(
          s * 0.46,
          0.34,
          -0.254,
          0.26,
          0.3,
          0.02,
          '#e4ddcc',
        );
        for (let i = 0; i < 4; i++)
          k.box(s * 0.46 + (i - 1.5) * 0.055, 0.36, 0.268, 0.034, 0.2 + (i % 2) * 0.04, 0.016, STONE);
      }
      // Vault: stones laid along a half circle.
      for (let i = 0; i < 9; i++) {
        const a = ((i + 0.5) / 9) * Math.PI,
          g = new T.BoxGeometry(0.1, 0.12, 0.5);
        g.rotateZ(a - Math.PI / 2);
        g.translate(Math.cos(a) * 0.29, 0.6 + Math.sin(a) * 0.25, 0);
        k.add(g, i % 2 ? STONE : '#e4ddcc');
      }
      k.box(0, 0.88, 0, 1.36, 0.1, 0.54, STONE)
        .box(0, 0.98, 0, 1.44, 0.04, 0.6, '#e4ddcc')
        .box(0, 1.02, 0, 1.3, 0.22, 0.48, STONE)
        .box(0, 1.24, 0, 1.38, 0.03, 0.54, '#e4ddcc')
        .box(0, 1.06, 0.245, 0.9, 0.12, 0.008, '#b8903e', 0.35);
      // Four horses are beyond us; a crown of bronze laurels is not.
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * 6.283;
        k.box(Math.cos(a) * 0.13, 1.3 + Math.sin(a) * 0.13, 0, 0.05, 0.05, 0.06, BRONZE);
      }
      for (const [x, z] of [
        [-0.82, -0.82],
        [0.82, -0.82],
        [-0.82, 0.82],
        [0.82, 0.82],
      ])
        k.box(x, 0.02, z, 0.24, 0.04, 0.24, LAWN).tree(x, z, 1.7);
      return true;
    }
    case 'glasshouse': {
      base(k, 1.96, LAWN);
      const G = ['#cfe6ea', '#bfe0d4', '#d9eef0'],
        // Half cylinder of glass panes with white ribs.
        vault = (x: number, w: number, d: number, y: number, h: number, seg: number) => {
          for (let i = 0; i < seg; i++) {
            const a = (i / seg) * Math.PI,
              g = new T.CylinderGeometry(1, 1, w, 2, 1, true, a, Math.PI / seg);
            g.rotateZ(Math.PI / 2);
            g.scale(1, h, d / 2);
            g.translate(x, y, 0);
            k.add(g, G[i % 3], 0.3);
          }
          for (const s of [-1, 1]) {
            const g = new T.CircleGeometry(1, 14, 0, Math.PI);
            g.rotateY((s * Math.PI) / 2);
            g.scale(1, h, d / 2);
            g.translate(x + (s * w) / 2, y, 0);
            k.add(g, G[0], 0.3);
          }
        };
      k.box(0, 0.02, 0, 1.66, 0.09, 0.62, '#e4ddcc').box(0, 0.11, 0, 1.6, 0.16, 0.56, G[1], 0.3);
      vault(0, 1.6, 0.58, 0.27, 0.26, 8);
      for (let i = 0; i <= 10; i++) k.box(-0.8 + i * 0.16, 0.11, 0, 0.014, 0.17, 0.6, '#ffffff');
      // Rotunda in the middle.
      k.cyl(0, 0.02, 0, 0.44, 0.44, 0.09, '#e4ddcc', 16).cyl(0, 0.11, 0, 0.41, 0.41, 0.34, G[2], 16, 0.3);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * 6.283;
        k.box(Math.sin(a) * 0.415, 0.11, Math.cos(a) * 0.415, 0.016, 0.36, 0.016, '#ffffff');
      }
      const dome = new T.SphereGeometry(0.42, 16, 7, 0, 6.2832, 0, Math.PI / 2);
      dome.translate(0, 0.46, 0);
      k.add(dome, G[0], 0.3)
        .cyl(0, 0.45, 0, 0.435, 0.435, 0.024, '#ffffff', 16)
        .cyl(0, 0.86, 0, 0.09, 0.09, 0.09, '#ffffff', 10)
        .cyl(0, 0.95, 0, 0.11, 0, 0.09, BRONZE, 10);
      k.box(0, 0.02, 0.44, 0.2, 0.22, 0.1, '#ffffff').box(0, 0.02, 0.495, 0.12, 0.18, 0.01, '#5a8f7a');
      k.box(0, 0.021, 0.74, 0.2, 0.006, 0.46, '#e6dcc4');
      const beds = ['#e36a86', '#f2c84b', '#b06fc4', '#ffffff', '#e2683c'];
      for (const s of [-1, 1])
        for (let i = 0; i < 5; i++)
          k.box(s * (0.22 + i * 0.14), 0.02, 0.62, 0.1, 0.035, 0.2, beds[i]).box(
            s * (0.22 + i * 0.14),
            0.02,
            0.86,
            0.1,
            0.035,
            0.1,
            beds[(i + 2) % 5],
          );
      for (const x of [-0.84, -0.5, 0.5, 0.84]) k.tree(x, -0.72, 1.9, x > 0 ? '#5b9a4a' : '#7cb255');
      return true;
    }
    case 'observatory':
      base(k, 0.98, LAWN);
      k.box(0, 0.02, -0.02, 0.78, 0.18, 0.42, '#fbf5e6')
        .windows(0, 0.02, -0.02, 0.78, 0.42, 1, 0.18, 6, 3)
        .rim(0, 0.2, -0.02, 0.8, 0.44, '#e4ddcc', 0.03)
        .cyl(0, 0.02, -0.02, 0.27, 0.27, 0.36, '#fbf5e6', 18)
        .cyl(0, 0.38, -0.02, 0.29, 0.29, 0.03, '#e4ddcc', 18)
        .box(0, 0.02, 0.26, 0.09, 0.14, 0.02, '#3c4a63')
        .box(0, 0.02, 0.38, 0.1, 0.006, 0.22, '#e6dcc4');
      k.tree(-0.4, 0.36, 1.2).tree(0.4, 0.34, 1.4).tree(0.38, -0.4, 1.1).tree(-0.4, -0.38, 1.5);
      return true;
    case 'lighthouse':
      base(k, 0.98, '#b9b4a8');
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7;
        k.box(
          Math.sin(a) * 0.4,
          0,
          Math.cos(a) * 0.4,
          0.13,
          0.07 + (i % 3) * 0.03,
          0.12,
          i % 2 ? '#8f8a80' : '#a39d92',
          0,
          a,
        );
      }
      for (let i = 0; i < 5; i++) {
        const r = 0.17 - i * 0.017;
        k.cyl(0, 0.02 + i * 0.25, 0, r, r - 0.017, 0.25, i % 2 ? '#d8433b' : '#ffffff', 14);
      }
      k.cyl(0, 1.27, 0, 0.13, 0.13, 0.025, '#3a4452', 14)
        .cyl(0, 1.295, 0, 0.066, 0.066, 0.12, '#fff3c4', 10, 1)
        .cyl(0, 1.415, 0, 0.095, 0, 0.09, '#d8433b', 12)
        .box(0.26, 0.02, 0.16, 0.26, 0.14, 0.24, '#fbf5e6')
        .gable(0.26, 0.16, 0.16, 0.3, 0.09, 0.28, '#c25b40')
        .box(0, 0.02, 0.166, 0.07, 0.13, 0.02, '#30455e');
      return true;
    case 'memorial': {
      base(k, 0.98, PAVE);
      k.cyl(0, 0.02, 0, 0.44, 0.44, 0.01, '#8d8f8c', 24);
      // Seven slabs, one per name, around a flame.
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (0.62 + (i / 6) * 0.76);
        k.box(Math.sin(a) * 0.36, 0.02, Math.cos(a) * 0.36, 0.12, 0.3 + (i % 2) * 0.05, 0.035, '#2f343b', 0, a);
      }
      k.cyl(0, 0.02, 0, 0.13, 0.1, 0.06, '#2f343b', 12)
        .cyl(0, 0.08, 0, 0.04, 0.05, 0.02, '#b8903e', 8)
        .cyl(0, 0.1, 0, 0.026, 0, 0.09, '#ffb84a', 6, 1)
        .box(0.03, 0.02, 0.17, 0.1, 0.02, 0.03, '#e36a86')
        .box(-0.06, 0.02, 0.19, 0.08, 0.02, 0.03, '#ffffff');
      for (const x of [-0.43, 0.43]) for (const z of [-0.4, 0.4]) k.cyl(x, 0.02, z, 0.045, 0.008, 0.42, '#3f6b42', 7);
      return true;
    }
  }
  return false;
}

/** Moving parts and street furniture that lives in the wind. */
export function motion(q: Kit, k: string): boolean {
  switch (k) {
    case 'wheel': {
      const { r, n } = WHEEL;
      for (const z of [-0.09, 0.09]) {
        const g = new T.TorusGeometry(r, 0.018, 5, 36);
        g.translate(0, 0, z);
        q.add(g, '#ffffff');
        const h = new T.TorusGeometry(r * 0.72, 0.009, 4, 30);
        h.translate(0, 0, z);
        q.add(h, '#dfe5e8');
      }
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.2832;
        for (const z of [-0.09, 0.09]) {
          const g = new T.BoxGeometry(0.012, r, 0.008);
          g.translate(0, r / 2, z);
          g.rotateZ(-a);
          q.add(g, '#dfe5e8');
        }
        q.box(Math.sin(a) * r, Math.cos(a) * r - 0.012, 0, 0.026, 0.026, 0.2, '#c9d0d4');
        // Bulbs along the rim.
        for (const e of [0.18, 0.5, 0.82]) {
          const b = ((i + e) / n) * 6.2832;
          q.box(Math.sin(b) * r, Math.cos(b) * r - 0.014, 0.105, 0.028, 0.028, 0.012, '#ffe08a', 1);
        }
      }
      return true;
    }
    case 'gondola':
      q.box(0, -0.15, 0, 0.13, 0.06, 0.13, '#ffffff')
        .box(0, -0.09, 0, 0.012, 0.09, 0.012, '#9aa4a8')
        .box(0, -0.05, 0, 0.15, 0.02, 0.15, '#ffffff');
      return true;
    case 'dome': {
      const g = new T.SphereGeometry(0.27, 18, 8, 0, 6.2832, 0, Math.PI / 2);
      q.add(g, '#e6ebee').box(0, 0.02, 0.17, 0.07, 0.2, 0.16, '#23314a');
      const t = new T.CylinderGeometry(0.03, 0.03, 0.24, 8);
      t.rotateX(0.9);
      t.translate(0, 0.21, 0.24);
      q.add(t, '#b8903e');
      return true;
    }
    case 'pole':
      q.cyl(0, 0, 0, 0.009, 0.006, 0.62, '#d5dade', 6).cyl(0, 0.62, 0, 0.012, 0.004, 0.02, '#e9c65a', 6);
      return true;
    case 'cloth':
      // One strip of a flag, hinged on its left edge, drawn on both sides.
      q.box(0, 0, 0.0165, 0.0016, 0.13, 0.034, '#ffffff');
      return true;
    case 'kite': {
      const g = new T.CylinderGeometry(0.1, 0.1, 0.008, 4);
      g.scale(0.75, 1, 1.15);
      g.rotateX(Math.PI / 2 - 0.5);
      q.add(g, '#ffffff');
      for (let i = 1; i < 5; i++)
        q.box(
          (i % 2 ? 1 : -1) * 0.012,
          -0.1 - i * 0.055,
          0.03 + i * 0.03,
          0.03,
          0.014,
          0.004,
          i % 2 ? '#d8433b' : '#f2c84b',
        );
      return true;
    }
    case 'tractor': {
      // Bonnet with a rounded nose, glazed cab on four posts, big ribbed wheels behind, a harrow in tow.
      const wheel = (x: number, z: number, r: number, w: number) => {
        const t = new T.CylinderGeometry(r, r, w, 16);
        t.rotateZ(Math.PI / 2);
        t.translate(x, r, z);
        q.add(t, '#1d2024');
        const hub = new T.CylinderGeometry(r * 0.55, r * 0.55, w + 0.004, 12);
        hub.rotateZ(Math.PI / 2);
        hub.translate(x, r, z);
        q.add(hub, '#f2c84b');
      };
      const nose = new T.CylinderGeometry(0.031, 0.034, 0.13, 10);
      nose.rotateX(Math.PI / 2);
      nose.scale(1, 1.1, 1);
      nose.translate(0, 0.082, 0.055);
      q.add(nose, '#c93a30').box(0, 0.045, 0.045, 0.05, 0.03, 0.15, '#2b2f35');
      q.box(0, 0.066, 0.122, 0.044, 0.034, 0.006, '#2b2f35');
      for (const s of [-1, 1]) {
        q.box(s * 0.016, 0.09, 0.125, 0.012, 0.01, 0.004, '#fff3c4', 0.9);
        // Mudguards follow the wheels.
        const guard = new T.CylinderGeometry(0.064, 0.064, 0.03, 12, 1, false, -Math.PI / 2, Math.PI);
        guard.rotateZ(Math.PI / 2);
        guard.rotateX(-Math.PI / 2);
        guard.translate(s * 0.054, 0.056, -0.045);
        q.add(guard, '#c93a30');
        wheel(s * 0.06, -0.045, 0.056, 0.03);
        wheel(s * 0.044, 0.085, 0.033, 0.02);
        for (const z of [-0.082, 0.0]) q.box(s * 0.033, 0.1, z, 0.006, 0.08, 0.006, '#2b2f35');
      }
      q.box(0, 0.1, -0.041, 0.06, 0.074, 0.076, '#9cc3d6').box(0, 0.178, -0.041, 0.084, 0.01, 0.1, '#c93a30');
      q.cyl(0.026, 0.11, 0.07, 0.005, 0.005, 0.07, '#3a3f45', 6).cyl(
        0,
        0.188,
        -0.07,
        0.008,
        0.008,
        0.012,
        '#f2a23a',
        6,
        0.8,
      );
      q.box(0, 0.045, -0.13, 0.012, 0.01, 0.08, '#4a5156').box(0, 0.04, -0.175, 0.22, 0.012, 0.014, '#8a6a48');
      for (let i = 0; i < 7; i++) q.cyl(-0.1 + i * 0.033, 0, -0.175, 0.002, 0.005, 0.045, '#6f777d', 5);
      return true;
    }
  }
  return false;
}
/** Beam of the lighthouse: two opposite cones of light, brightest near the lamp. */
export function beam() {
  const g = new T.BufferGeometry(),
    p: number[] = [],
    c: number[] = [];
  for (const s of [-1, 1])
    for (const [a, b] of [
      [-0.55, 0.55],
      [-0.28, 0.28],
    ])
      for (const flat of [0, 1]) {
        const e = (v: number) => (flat ? [s * 9, v * 0.35, 0] : [s * 9, 0, v]);
        p.push(0, 0, 0, ...e(a), ...e(b));
        c.push(1, 1, 1, 0, 0, 0, 0, 0, 0);
      }
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  return new T.InstancedMesh(
    g,
    new T.MeshBasicMaterial({
      color: '#fff0b8',
      vertexColors: true,
      transparent: true,
      opacity: 0,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    }),
    12,
  );
}
/** Flags: where the pole stands on each public building, in local coordinates. */
export const POLES: Record<string, [number, number][]> = {
  hall: [
    [-0.8, 0.82],
    [0.8, 0.82],
  ],
  courthouse: [[0.82, 0.84]],
  police: [[0.42, 0.43]],
  fire: [[0.43, 0.43]],
  school: [[-0.43, 0.43]],
  hospital: [[-0.84, 0.86]],
  univ: [[0.84, 0.86]],
  barracks: [[-0.84, 0.86]],
  arch: [
    [-0.56, 0.84],
    [0.56, 0.84],
  ],
  stadium: [
    [-0.55, 0.92],
    [0.55, 0.92],
  ],
};
