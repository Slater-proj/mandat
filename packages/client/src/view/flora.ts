/** Undergrowth: bushes, brambles, tall grass, ferns, reeds, heather, flowers, rocks and fallen trunks, for every season. */
import * as T from 'three';
import { crown, fringe } from './foliage.ts';
import { rock } from './look.ts';
import { Kit } from './models.ts';
import { smooth } from './sculpt.ts';

/** Kinds of small plants, in the order of `HERBS`. */
export const SHRUB = 0,
  HAZEL = 1,
  BRAMBLE = 2,
  ROCK = 3,
  GRASS = 4,
  FERN = 5,
  CATTAIL = 6,
  BLOOM = 7,
  HEATHER = 8,
  LOG = 9,
  /** What people leave: stumps, piles of logs, a lawn gone wild, a flower bed. */
  STUMP = 10,
  STACK = 11,
  HAY = 12,
  BED = 13,
  /** Bare rock where a quarry can be cut (see `knollAt`). */
  CRAG = 14,
  /** What fell from it. */
  RUBBLE = 15;
interface Herb {
  make: () => T.BufferGeometry;
  /** What is left of it in winter, when its leaves are gone. */
  naked?: () => T.BufferGeometry;
  /** Colours for winter, spring, summer, autumn. An empty season: the plant is gone. */
  tint: string[][];
  size: number;
  shadow: boolean;
  /** Beyond this zoom nobody can see it. */
  far: number;
}
/** Marks the last parts as supple: `win.y` is how much the wind bends them (see `lit` in view.ts). */
function supple(k: Kit, from: number, bend: number) {
  for (let i = from; i < k.w.length; i += 3) k.w[i + 1] = bend;
}
/** One curved blade with light falling on it as on the ground, seen from both sides. */
function blade(k: Kit, a: number, x: number, z: number, h: number, lean: number, w: number, c: string) {
  const s = Math.sin(a),
    o = Math.cos(a),
    X = o * w,
    Z = -s * w,
    at = (u: number, side: number) => [
      x + s * lean * u * u + X * side * (1 - u),
      h * u,
      z + o * lean * u * u + Z * side * (1 - u),
    ],
    q = [
      [at(0, -1), at(0, 1), at(0.55, 1)],
      [at(0, -1), at(0.55, 1), at(0.55, -1)],
      [at(0.55, -1), at(0.55, 1), at(1, 0)],
    ];
  const p: number[] = [];
  for (const [i, j, l] of q) p.push(...i, ...j, ...l, ...i, ...l, ...j);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3));
  const n = k.n.length;
  k.add(g, c);
  for (let i = n; i < k.n.length; i += 3) {
    k.n[i] = s * 0.25;
    k.n[i + 1] = 0.95;
    k.n[i + 2] = o * 0.25;
  }
}
/** Lit as one soft mass, darker underneath: round foliage, never the facets of a stone. */
function leafBall(k: Kit, x: number, y: number, z: number, r: number, flat = 0.8, c = '#ffffff', fine = 0) {
  const g = new T.IcosahedronGeometry(r, 1),
    p = g.attributes.position,
    n: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const X = p.getX(i),
      Y = p.getY(i),
      Z = p.getZ(i),
      e = 0.9 + (fine ? 0.16 : 0.2) * Math.abs(Math.sin(X * 47 + Y * 31 + Z * 59 + x * 90)),
      l = Math.hypot(X, Y / flat + r * 0.25, Z) || 1;
    p.setXYZ(i, X * e, Y * e * flat, Z * e);
    n.push(X / l, (Y / flat + r * 0.25) / l, Z / l);
  }
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  const base = new T.Color(c);
  const shade = (i: number) => {
    const q = 0.74 + 0.3 * Math.min(1, Math.max(0, p.getY(i) / (r * flat) / 2 + 0.55));
    return `#${base.clone().multiplyScalar(q).getHexString()}`;
  };
  const tint = Array.from({ length: p.count }, (_, i) => shade(i));
  g.translate(x, y, z);
  smooth(k, g, (i) => tint[i], -10);
}
/**
 * A dense bush: many small clumps run into each other, high in the middle and ragged at the rim. Three big balls side by
 * side look like a toy; ten small ones look like leaves.
 */
function mound(k: Kit, clumps: number, wide: number, tall: number, r: number) {
  leafBall(k, 0, tall * 0.8, 0, r * 1.35, 0.85, '#ffffff', 1);
  for (let i = 0; i < clumps; i++) {
    const a = i * 2.4,
      d = Math.sqrt((i + 1) / clumps),
      l = wide * d * (0.82 + ((i * 5) % 4) * 0.09);
    leafBall(
      k,
      Math.sin(a) * l,
      tall * (1.15 - d * 0.75) + ((i * 3) % 3) * 0.006,
      Math.cos(a) * l,
      r * (1.05 - d * 0.32),
      0.82,
      ['#ffffff', '#e8eeda', '#f4f6ec'][i % 3],
      1,
    );
  }
  // Shoots break the outline: a bush is never smooth.
  for (let i = 0; i < clumps * 3; i++) {
    const a = i * 2.4 + 0.7,
      d = Math.sqrt((i + 1) / (clumps * 3)),
      n = k.p.length;
    blade(k, a, 0, 0, r * 0.42, r * (0.3 + d * 0.4), r * 0.24, i % 2 ? '#dfe8cc' : '#ffffff');
    for (let q = n; q < k.p.length; q += 3) {
      k.p[q] += Math.sin(a) * wide * d * 1.02;
      k.p[q + 1] += tall * (1.36 - d * 0.75);
      k.p[q + 2] += Math.cos(a) * wide * d * 1.02;
    }
  }
}
function stems(k: Kit) {
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9,
      l = 0.03 + (i % 3) * 0.02,
      g = new T.CylinderGeometry(0.005, 0.01, 0.26, 4);
    g.rotateX(0.28);
    g.rotateY(a);
    g.translate(Math.sin(a) * l, 0.12, Math.cos(a) * l);
    k.add(g, '#7a6248');
  }
}
/** Hard banks laid bare by the rain: slabs one on the other, broken at the edges, each set back from the one below. */
export function crag() {
  const k = new Kit(19);
  for (const [x, z, r, tall, s] of [
    [0, 0, 0.36, 0.34, 1],
    [0.3, 0.16, 0.22, 0.16, 2.2],
    [-0.26, 0.2, 0.2, 0.2, 3.7],
    [-0.12, -0.28, 0.17, 0.1, 5.1],
  ]) {
    const banks = Math.max(2, Math.round(tall / 0.075)),
      N = 11,
      // The outline of a bank: a broken ring, the same corners from top to bottom of its face.
      ring = (b: number) =>
        Array.from({ length: N }, (_, i) => {
          const a = (i / N) * Math.PI * 2 + Math.sin(i * 5.3 + s) * 0.16,
            q =
              r *
              (1 - (b / banks) * 0.62) *
              (0.84 + 0.2 * Math.sin(i * 2.7 + s * 3) + 0.09 * Math.sin(i * 7.1 + b * 2.3));
          return [x + Math.sin(a) * q + Math.sin(s + b * 1.7) * r * 0.08, z + Math.cos(a) * q * 0.86] as const;
        }),
      p: number[] = [];
    for (let b = 0; b < banks; b++) {
      const [low, high] = [b ? (b / banks) * tall : -0.12, ((b + 1) / banks) * tall],
        now = ring(b),
        // The bank tilts a little: no two ledges are level.
        dip = (q: readonly [number, number]) => (q[0] - x) * 0.16 + (q[1] - z) * 0.07,
        mid = [x + Math.sin(s + b * 1.7) * r * 0.08, z] as const;
      for (let i = 0; i < N; i++) {
        const [u, v] = [now[i], now[(i + 1) % N]],
          [lu, lv, hu, hv] = [low + dip(u), low + dip(v), high + dip(u), high + dip(v)],
          // Faces lean back towards the top.
          f = (q: readonly [number, number]) => [mid[0] + (q[0] - mid[0]) * 0.93, mid[1] + (q[1] - mid[1]) * 0.93];
        const [U, W] = [f(u), f(v)];
        p.push(u[0], lu, u[1], v[0], lv, v[1], W[0], hv, W[1], u[0], lu, u[1], W[0], hv, W[1], U[0], hu, U[1]);
        p.push(mid[0], high + 0.012, mid[1], U[0], hu, U[1], W[0], hv, W[1]);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.computeVertexNormals();
    k.add(g, '#ffffff');
  }
  return k.build();
}
const make = (bend: number, draw: (k: Kit) => void) => () => {
  const k = new Kit(7);
  draw(k);
  supple(k, 0, bend);
  return k.build();
};
export const HERBS: Herb[] = [
  {
    make: make(0.35, (k) => {
      mound(k, 9, 0.082, 0.085, 0.078);
    }),
    tint: [
      ['#7d7460', '#8a8069', '#5e6b4a'],
      ['#7fa64f', '#93b45e', '#86ab55'],
      ['#5f8a40', '#6d9447', '#7da052'],
      ['#a98a45', '#9c6a3a', '#8d8a48', '#b2552f'],
    ],
    size: 1,
    shadow: true,
    far: 34,
  },
  {
    // Hazel: a fan of stems under one ragged crown.
    make: make(0.5, (k) => {
      stems(k);
      crown(k, 0, 0.23, 0, 0.13, 0.1, 9, 2.2);
      fringe(k, 0, 0.23, 0, 0.135, 0.105, 30, 0.045, 0.1, 4);
    }),
    // Only its rods in winter.
    naked: make(0.5, (k) => {
      stems(k);
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4,
          g = new T.CylinderGeometry(0.002, 0.005, 0.13, 3);
        g.translate(0, 0.065, 0);
        g.rotateX(0.3 + (i % 3) * 0.2);
        g.rotateY(a);
        g.translate(Math.sin(a) * 0.05, 0.13 + (i % 4) * 0.025, Math.cos(a) * 0.05);
        k.add(g, '#8a7258');
      }
    }),
    tint: [
      ['#8d7f69', '#7b6f5d'],
      ['#a4c866', '#8fba58'],
      ['#6f9a48', '#7ea653'],
      ['#cda33c', '#b98a35'],
    ],
    size: 1.05,
    shadow: true,
    far: 34,
  },
  {
    // Bramble and dog rose: low arches dotted with flowers, then berries.
    make: make(0.3, (k) => {
      mound(k, 10, 0.112, 0.05, 0.07);
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4,
          r = 0.02 + (i % 4) * 0.022,
          g = new T.OctahedronGeometry(0.0085, 0);
        g.translate(Math.sin(a) * r, 0.112 - r * 0.3, Math.cos(a) * r);
        k.add(g, i % 3 ? '#fff4f8' : '#ffd9c9');
      }
    }),
    tint: [
      ['#7b6a5c', '#6e6353'],
      ['#86a552', '#7a9c4a'],
      ['#587f3c', '#678c45'],
      ['#9a5a34', '#8a6a3a'],
    ],
    size: 1.1,
    shadow: true,
    far: 30,
  },
  { make: rock, tint: [['#96938c', '#838079', '#a8a59d'], [], [], []], size: 0.95, shadow: true, far: 40 },
  {
    // Tall grass: a tuft of long blades, a few carrying seeds.
    make: make(1, (k) => {
      for (let i = 0; i < 15; i++) {
        const a = i * 2.4,
          r = 0.02 + (i % 5) * 0.034,
          h = 0.15 + ((i * 7) % 5) * 0.028;
        blade(k, a, Math.sin(a) * r, Math.cos(a) * r, h, 0.05 + (i % 4) * 0.022, 0.017, i % 3 ? '#ffffff' : '#dfe3c4');
      }
      for (let i = 0; i < 3; i++) blade(k, i * 2.1, 0, 0, 0.31, 0.06, 0.007, '#e8d9a4');
    }),
    tint: [
      ['#b3a374', '#a39468'],
      ['#8bb552', '#9bc062'],
      ['#86a04a', '#7c9a45', '#97a550', '#a9a656'],
      ['#c3a254', '#b08f4a'],
    ],
    size: 1,
    shadow: false,
    far: 24,
  },
  {
    make: make(0.7, (k) => {
      for (let i = 0; i < 8; i++) {
        const a = i * 0.785;
        blade(k, a, 0, 0, 0.13 + (i % 2) * 0.04, 0.16, 0.034, i % 2 ? '#ffffff' : '#d6e3c2');
        blade(k, a + 0.4, 0, 0, 0.09, 0.1, 0.024, '#eaf0da');
      }
    }),
    tint: [[], ['#7fb04a', '#6fa343'], ['#4f8238', '#5c8f3f'], ['#a8772f', '#8e6a2e']],
    size: 1,
    shadow: false,
    far: 24,
  },
  {
    // Reeds and bulrushes standing at the edge of the water.
    make: make(0.75, (k) => {
      for (let i = 0; i < 10; i++) {
        const a = i * 2.4,
          r = 0.02 + (i % 4) * 0.028;
        blade(k, a, Math.sin(a) * r, Math.cos(a) * r, 0.27 + ((i * 3) % 4) * 0.035, 0.045, 0.011, '#ffffff');
      }
      for (let i = 0; i < 4; i++) {
        const x = Math.sin(i * 1.7) * 0.05,
          z = Math.cos(i * 1.7) * 0.05,
          h = 0.27 + (i % 2) * 0.06;
        k.cyl(x, 0, z, 0.004, 0.003, h, '#c9d3a0', 3).cyl(x, h, z, 0.012, 0.012, 0.055, '#6a4427', 5);
      }
    }),
    tint: [
      ['#b9a877', '#a89868'],
      ['#86ad4f', '#7aa24a'],
      ['#6f9a45', '#7da552'],
      ['#c4a558', '#b08f4a'],
    ],
    size: 1.15,
    shadow: false,
    far: 28,
  },
  {
    // Meadow flowers: the instance colours the petals, stems stay green.
    make: make(0.9, (k) => {
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4,
          r = 0.025 + (i % 5) * 0.028,
          x = Math.sin(a) * r,
          z = Math.cos(a) * r,
          h = 0.09 + ((i * 5) % 4) * 0.022;
        blade(k, a, x, z, h, 0.02, 0.006, '#7da24c');
        const g = new T.ConeGeometry(0.021, 0.016, 5);
        g.rotateX(Math.PI);
        g.translate(x + Math.sin(a) * 0.02, h + 0.006, z + Math.cos(a) * 0.02);
        k.add(g, '#ffffff');
      }
    }),
    tint: [[], ['#f2c84b', '#f4efe2', '#e8a5b8', '#a78ad8'], ['#d9463a', '#f4efe2', '#9a7fd0', '#e6d14f'], []],
    size: 1,
    shadow: false,
    far: 22,
  },
  {
    make: make(0.4, (k) => {
      // Heather: a cushion of upright sprigs, each a small spike of flowers on a woody stem.
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4,
          r = Math.sqrt(i / 26) * 0.13,
          x = Math.sin(a) * r,
          z = Math.cos(a) * r,
          h = 0.1 - r * 0.32 + ((i * 7) % 5) * 0.007;
        blade(k, a, x, z, h, 0.022, 0.012, i % 2 ? '#6d7550' : '#5c6644');
        const g = new T.ConeGeometry(0.0125, 0.062, 5);
        g.rotateX(0.3);
        g.rotateY(a);
        g.translate(x + Math.sin(a) * 0.014, h, z + Math.cos(a) * 0.014);
        k.add(g, i % 3 ? '#ffffff' : '#e3dcd2');
      }
    }),
    tint: [
      ['#6f5f58', '#7c6a5c'],
      ['#8aa458', '#a5a066'],
      ['#a98bab', '#97799c', '#b79db4'],
      ['#8c5a62', '#94704e'],
    ],
    size: 1,
    shadow: true,
    far: 30,
  },
  {
    // A trunk brought down by some old storm, moss on its back.
    make: make(0, (k) => {
      const g = new T.CylinderGeometry(0.035, 0.05, 0.42, 7);
      g.rotateZ(Math.PI / 2);
      g.translate(0, 0.04, 0);
      k.add(g, '#ffffff')
        .box(0.02, 0.074, 0, 0.2, 0.014, 0.05, '#7d9a4e')
        .cyl(-0.06, 0.05, 0.02, 0.012, 0.008, 0.09, '#d8c8b0', 5);
      k.cyl(0.1, 0.03, 0.055, 0.006, 0.006, 0.03, '#efe6d2', 5).cyl(
        0.1,
        0.058,
        0.055,
        0.02,
        0.006,
        0.012,
        '#c8663a',
        6,
      );
    }),
    tint: [['#8a7258', '#776049', '#94836a'], [], [], []],
    size: 1,
    shadow: true,
    far: 26,
  },
  {
    // Sawn flat, bark around it, a hinge of torn wood on one side and chips at its foot. The instance colours the cut.
    make: make(0, (k) => {
      k.cyl(0, -0.02, 0, 0.034, 0.025, 0.056, '#6a533c', 8)
        .cyl(0, 0.0365, 0, 0.0225, 0.0225, 0.0012, '#ffffff', 8)
        .cyl(0, 0.0378, 0, 0.012, 0.012, 0.0006, '#e4cfa8', 8)
        .box(0.017, 0.034, 0, 0.004, 0.012, 0.022, '#e8d6b4');
      for (let i = 0; i < 4; i++) {
        const a = i * 1.57 + 0.4,
          g = new T.ConeGeometry(0.012, 0.05, 4);
        g.rotateX(1.25);
        g.rotateY(a);
        g.translate(Math.sin(a) * 0.036, 0.006, Math.cos(a) * 0.036);
        k.add(g, '#5f4a36');
      }
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4;
        k.box(Math.sin(a) * (0.045 + (i % 3) * 0.014), 0.001, Math.cos(a) * 0.05, 0.012, 0.003, 0.008, '#f3e4c4', 0, a);
      }
    }),
    tint: [['#e2bd86', '#d8b07a', '#eac795'], [], [], []],
    size: 1,
    shadow: true,
    far: 30,
  },
  {
    // Logs waiting for the lorry, held by two stakes, with the brushwood beside them.
    make: make(0, (k) => {
      let n = 0;
      for (let row = 0; row < 3; row++)
        for (let i = 0; i < 5 - row; i++) {
          const x = (i - (4 - row) / 2) * 0.043,
            y = 0.021 + row * 0.037,
            r = 0.0195 + ((n * 7) % 3) * 0.0012,
            d = (((n * 13) % 7) - 3) * 0.006;
          const g = new T.CylinderGeometry(r, r, 0.36, 7);
          g.rotateX(Math.PI / 2);
          g.translate(x, y, d);
          k.add(g, n % 3 ? '#7a6046' : '#6b543e');
          for (const s of [-1, 1]) {
            const e = new T.CylinderGeometry(r * 0.86, r * 0.86, 0.002, 7);
            e.rotateX(Math.PI / 2);
            e.translate(x, y, d + s * 0.181);
            k.add(e, '#ffffff');
          }
          n++;
        }
      for (const s of [-1, 1]) for (const z of [-0.1, 0.1]) k.cyl(s * 0.115, 0, z, 0.006, 0.005, 0.12, '#9b7d58', 4);
      for (let i = 0; i < 12; i++) {
        const a = i * 0.9,
          g = new T.CylinderGeometry(0.002, 0.005, 0.15, 3);
        g.rotateX(1.35 + (i % 3) * 0.1);
        g.rotateY(a);
        g.translate(0.21 + (i % 4) * 0.015, 0.02 + (i % 3) * 0.012, (i % 5) * 0.03 - 0.06);
        k.add(g, i % 2 ? '#6d5a45' : '#7f8a55');
      }
    }),
    tint: [['#e2bd86', '#d8b07a', '#eac795'], [], [], []],
    size: 1.1,
    shadow: true,
    far: 34,
  },
  {
    // High grass gone to seed, a few umbels above it.
    make: make(1, (k) => {
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4,
          r = 0.02 + (i % 6) * 0.028,
          h = 0.055 + ((i * 7) % 5) * 0.012;
        blade(k, a, Math.sin(a) * r, Math.cos(a) * r, h, 0.03 + (i % 4) * 0.012, 0.011, i % 3 ? '#ffffff' : '#d9e0b4');
      }
      for (let i = 0; i < 7; i++) {
        const a = i * 2.1 + 0.3,
          r = 0.03 + (i % 3) * 0.04;
        blade(k, a, Math.sin(a) * r, Math.cos(a) * r, 0.115 + (i % 3) * 0.014, 0.03, 0.0032, '#e9dba6');
      }
    }),
    tint: [
      ['#b0a074', '#a39468'],
      ['#8db84f', '#9ac05c'],
      ['#b3ac5a', '#c2b468', '#9aa64c'],
      ['#c0a45c', '#b39550'],
    ],
    size: 1,
    shadow: false,
    far: 26,
  },
  {
    // A municipal flower bed: a rounded island of earth, box edging, two rows of flowers.
    make: make(0.12, (k) => {
      const soil = new T.CylinderGeometry(0.2, 0.225, 0.02, 18);
      soil.scale(1, 1, 0.62);
      soil.translate(0, 0.008, 0);
      k.add(soil, '#5a4130');
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * 6.283,
          g = new T.DodecahedronGeometry(0.018, 0);
        g.translate(Math.sin(a) * 0.205, 0.024, Math.cos(a) * 0.127);
        k.add(g, i % 2 ? '#3f6b33' : '#4a7a3b');
      }
      for (let i = 0; i < 44; i++) {
        const a = i * 2.4,
          r = Math.sqrt((i + 0.5) / 44) * 0.175,
          x = Math.sin(a) * r,
          z = Math.cos(a) * r * 0.6,
          h = 0.03 + (1 - r / 0.18) * 0.024;
        k.box(x, 0.016, z, 0.004, h, 0.004, '#5d8a40');
        const g = new T.IcosahedronGeometry(0.0125, 0);
        g.translate(x, h + 0.02, z);
        k.add(g, i % 5 === 0 ? '#fff3c9' : i % 3 ? '#ffffff' : '#f0dfe0');
      }
    }),
    tint: [
      ['#8a6fb5', '#e8e2f0', '#b8587a'],
      ['#e04a3f', '#f2c230', '#e67fa6'],
      ['#e8447a', '#f08a2c', '#d63b3b'],
      ['#d98324', '#a8402f', '#e3b22d'],
    ],
    size: 1,
    shadow: false,
    far: 34,
  },
  { make: crag, tint: [['#d9cfb8', '#cbc3b2', '#c2bba9'], [], [], []], size: 1, shadow: true, far: 150 },
  { make: crag, tint: [['#cfc6b1', '#bfb8a8'], [], [], []], size: 0.3, shadow: true, far: 60 },
];
/** Colours of one plant this season, or null when there is nothing to see. */
export const herbTint = (k: number, season: number): string[] | null => {
  const t = HERBS[k].tint;
  if (k === ROCK || k === CRAG || k === RUBBLE || k === LOG || k === STUMP || k === STACK) return t[0];
  return t[season]?.length ? t[season] : null;
};
/** Smooth value noise over the map: grass and brambles grow in patches, never one by one. */
export function patch(x: number, y: number, size: number, seed: number) {
  const h = (a: number, b: number) => {
      const s = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453;
      return s - Math.floor(s);
    },
    X = Math.floor(x / size),
    Y = Math.floor(y / size),
    u = x / size - X,
    v = y / size - Y,
    a = u * u * (3 - 2 * u),
    b = v * v * (3 - 2 * v);
  return (h(X, Y) * (1 - a) + h(X + 1, Y) * a) * (1 - b) + (h(X, Y + 1) * (1 - a) + h(X + 1, Y + 1) * a) * b;
}
const rise = (v: number, a: number, b: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
interface Spot {
  height: number;
  /** Bare knoll: 1 in the middle, 0 outside. */
  knoll?: number;
  trees: number;
  /** Woods next door: their edge is where bushes thrive. */
  edge: boolean;
  shore: boolean;
  meadow: boolean;
  burnt: boolean;
  /** Belongs to a town: kept shorter. */
  town: boolean;
}
/** What grows on one cell: kinds, one entry per plant. `r` draws numbers for this cell. */
export function undergrowth(x: number, y: number, s: Spot, r: () => number): number[] {
  const out: number[] = [],
    add = (k: number, n: number) => {
      for (let i = 0; i < n; i++) out.push(k);
    };
  if (s.burnt) {
    if (r() < 0.12) add(LOG, 1);
    return out;
  }
  if (s.knoll) {
    // One heart of stacked slabs, blocks fallen around it, broom and tufts in between.
    if (r() < rise(s.knoll, 0.12, 0.6) * 0.95) add(CRAG, s.knoll > 0.6 ? 2 : 1);
    if (r() < 0.75) add(RUBBLE, 1 + ((r() * 3) | 0));
    if (r() < 0.35) add(s.knoll > 0.5 ? HEATHER : SHRUB, 1);
    if (r() < 0.5) add(GRASS, 1);
    return out;
  }
  if (s.shore) {
    if (r() < 0.62) add(CATTAIL, 2 + ((r() * 3) | 0));
    if (r() < 0.3) add(GRASS, 2);
    return out;
  }
  if (s.meadow) {
    add(BLOOM, 4);
    add(GRASS, 1);
    return out;
  }
  if (s.height > 8 && !s.trees) {
    // Fallen stones gather in screes, below what they broke from; open pastures have hardly any.
    const scree = rise(patch(x, y, 5, 4), 0.55, 0.72);
    if (r() < 0.03 + scree * 0.62) add(ROCK, 1 + ((r() * (1 + scree * 3)) | 0));
    if (s.height < 12 && patch(x, y, 7, 3) > 0.52 && r() < 0.6) add(HEATHER, 2);
    return out;
  }
  const lush = patch(x, y, 9, 1),
    wild = patch(x, y, 6, 2);
  if (s.trees) {
    // Ferns come in beds, brambles and young hazels where the light gets through, a fallen trunk now and then.
    if (r() < 0.25 + rise(lush, 0.3, 0.7) * 0.6) add(FERN, 2 + ((r() * 3) | 0));
    if (r() < 0.06) add(s.height > 8 && r() < 0.6 ? ROCK : LOG, 1);
    if (r() < 0.08 + rise(wild, 0.45, 0.75) * 0.3) add(r() < 0.45 ? HAZEL : BRAMBLE, 1);
    if (r() < 0.2) add(GRASS, 1);
    return out;
  }
  if (s.edge && r() < 0.62) add(wild > 0.55 ? BRAMBLE : r() < 0.5 ? HAZEL : SHRUB, 1 + (r() < 0.3 ? 1 : 0));
  if (s.edge && r() < 0.4) add(FERN, 1);
  if (s.town) {
    if (lush > 0.6 && r() < 0.3) add(GRASS, 1);
    return out;
  }
  // Tall grass thins out little by little: a meadow has no border.
  add(GRASS, Math.round(rise(lush, 0.3, 0.72) * 5 * (0.4 + r() * 0.9)));
  if (wild > 0.68 && r() < 0.5) add(r() < 0.5 ? BRAMBLE : SHRUB, 1);
  else if (r() < 0.035) add(r() < 0.6 ? SHRUB : ROCK, 1);
  return out;
}
