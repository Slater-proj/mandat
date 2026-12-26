/** Hulls and what floats on them. Bow towards +z, waterline at y = 0. */
import * as T from 'three';
import type { Kit } from './models.ts';
import { flap, loft, smooth } from './sculpt.ts';

/** A section of hull: z, half-width at the deck, height of the deck, depth and half-width of the bottom. */
type Section = [number, number, number, number, number];
/** Sections of a hull with a flared bow: `fine` is how long the bow takes to close, as a share of the length. */
function lines(long: number, half: number, deck: number, deep: number, fine: number, stern = 0.82): Section[] {
  const out: Section[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12,
      bow = Math.max(0, (t - (1 - fine)) / fine),
      w = half * Math.sqrt(Math.max(0, 1 - bow * bow)) * (t < 0.1 ? stern + (1 - stern) * t * 10 : 1);
    // The deck rises towards the bow; the bottom closes before it, hence the raked stem.
    out.push([
      (t - 0.5) * long + bow * bow * long * 0.03,
      Math.max(0.0015, w),
      deck * (1 + bow * bow * 0.5 + (1 - t) ** 6 * 0.12),
      -deep * (1 - bow ** 3 * 0.8),
      Math.max(0.0008, w * (0.72 - bow * 0.55)),
    ]);
  }
  return out;
}
function hull(k: Kit, s: Section[], side: string, keel: string, deck: string, band = '') {
  const p: number[] = [],
    ix: number[] = [],
    c: string[] = [],
    N = 10;
  for (const [z, w, top, low, foot] of s) {
    // From the port rail down to the keel and up to the starboard rail; the red paint starts under the water line.
    const half: [number, number, string][] = [
      [w, top, band || side],
      [w * 0.99, top * 0.82, band || side],
      [w * 0.985, top * 0.8, side],
      [w * 0.93, 0.004, side],
      [foot, low, keel],
    ];
    for (const [x, y, q] of half) {
      p.push(-x, y, z);
      c.push(q);
    }
    for (const [x, y, q] of half.reverse()) {
      p.push(x, y, z);
      c.push(q);
    }
  }
  for (let i = 0; i < s.length - 1; i++)
    for (let j = 0; j < N - 1; j++) {
      const a = i * N + j,
        b = a + N;
      ix.push(a, a + 1, b, a + 1, b + 1, b);
    }
  // Transom.
  for (let j = 1; j < N - 1; j++) ix.push(0, j + 1, j);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  smooth(k, g, (i) => c[i]);
  // Deck, a little below the rail.
  for (let i = 0; i < s.length - 1; i++) {
    const [z, w, top] = s[i],
      [Z, W, Top] = s[i + 1],
      y = top * 0.86,
      Y = Top * 0.86;
    flap(
      k,
      [
        [-w * 0.96, y, z],
        [-W * 0.96, Y, Z],
        [W * 0.96, Y, Z],
        [w * 0.96, y, z],
      ],
      deck,
    );
  }
}
/** Superstructure with rounded corners, and its band of windows. */
function house(k: Kit, z: number, y: number, w: number, h: number, d: number, c: string, glass = 1) {
  const r = Math.min(w, d) * 0.22,
    s = new T.Shape();
  s.moveTo(-w / 2 + r, -d / 2);
  s.lineTo(w / 2 - r, -d / 2);
  s.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r);
  s.lineTo(w / 2, d / 2 - r);
  s.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2);
  s.lineTo(-w / 2 + r, d / 2);
  s.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r);
  s.lineTo(-w / 2, -d / 2 + r);
  s.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2);
  const slab = (y0: number, t: number, grow: number, q: string, glow = 0) => {
    const g = new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 3 });
    g.rotateX(-Math.PI / 2);
    g.scale(grow, 1, grow);
    g.translate(0, y0, z);
    k.add(g, q, glow);
  };
  slab(y, h, 1, c);
  if (glass) slab(y + h * 0.42, h * 0.34, 1.012, '#22384a', 0.5 * glass);
  slab(y + h, h * 0.07, 1.05, '#ffffff');
}
const rope = (k: Kit, a: number[], b: number[], r = 0.0016, c = '#4a4f52') =>
  loft(
    k,
    [
      [a[0], a[1], a[2], r, r],
      [b[0], b[1], b[2], r, r],
    ],
    c,
    3,
  );
export function boat(k: Kit, kind: string): boolean {
  switch (kind) {
    case 'sail': {
      hull(k, lines(0.3, 0.04, 0.03, 0.022, 0.62, 0.7), '#ffffff', '#2f5f86', '#c79a63');
      house(k, 0.012, 0.026, 0.04, 0.016, 0.1, '#ffffff', 0.4);
      k.cyl(0, 0.028, 0.03, 0.0032, 0.002, 0.42, '#e8e2d2', 6);
      rope(k, [0, 0.06, 0.028], [0, 0.058, -0.13], 0.0026, '#e8e2d2');
      rope(k, [0, 0.43, 0.03], [0, 0.045, 0.15]);
      rope(k, [0, 0.44, 0.03], [0, 0.035, -0.148]);
      // Mainsail and jib, filled by the wind.
      const sail = (
        foot: [number, number],
        clew: [number, number],
        head: [number, number],
        belly: number,
        c: string,
      ) => {
        const n = 6;
        for (let i = 0; i < n; i++)
          for (let j = 0; j < n - i; j++) {
            const at = (u: number, v: number) => {
              const w = 1 - u - v;
              return [
                belly * 27 * u * v * w * 0.6 + belly * u * (1 - u) * 1.6,
                foot[1] * w + clew[1] * u + head[1] * v,
                foot[0] * w + clew[0] * u + head[0] * v,
              ];
            };
            flap(k, [at(i / n, j / n), at((i + 1) / n, j / n), at(i / n, (j + 1) / n)], c);
            if (i + j < n - 1)
              flap(k, [at((i + 1) / n, j / n), at((i + 1) / n, (j + 1) / n), at(i / n, (j + 1) / n)], c);
          }
      };
      sail([0.026, 0.066], [-0.125, 0.064], [0.028, 0.43], 0.03, '#fdfbf2');
      sail([0.145, 0.056], [0.034, 0.062], [0.034, 0.37], 0.032, '#f6f2e6');
      return true;
    }
    case 'trawler':
      // Fishing boat: high bow, wheelhouse, derrick, nets and buoys.
      hull(k, lines(0.34, 0.062, 0.052, 0.03, 0.5, 0.92), '#2f6fa3', '#a33a2c', '#b08d63', '#f3f1ea');
      house(k, 0.035, 0.044, 0.066, 0.06, 0.075, '#f7f6f1');
      k.cyl(0, 0.106, 0.02, 0.003, 0.002, 0.13, '#e8e2d2', 6);
      rope(k, [0, 0.12, 0.015], [0, 0.19, -0.12], 0.003, '#d8a53a');
      rope(k, [0, 0.225, 0.02], [0, 0.19, -0.12]);
      rope(k, [0, 0.225, 0.02], [0, 0.085, 0.165]);
      for (const s of [-1, 1])
        loft(
          k,
          [
            [s * 0.03, 0.05, -0.13, 0.012, 0.008],
            [s * 0.028, 0.056, -0.09, 0.018, 0.013],
            [s * 0.03, 0.05, -0.05, 0.01, 0.006],
          ],
          s > 0 ? '#3f7d6a' : '#c9793a',
          7,
        );
      k.cyl(0, 0.105, 0.05, 0.007, 0.006, 0.022, '#d6433a', 8);
      return true;
    case 'plank':
      // A length of jetty: boards across two beams, on piles.
      for (let i = 0; i < 6; i++)
        k.box(0, -0.008, -0.11 + i * 0.044, 0.17, 0.008, 0.038, i % 2 ? '#a5835c' : '#97764f');
      for (const s of [-1, 1])
        k.box(s * 0.066, -0.02, 0, 0.014, 0.012, 0.264, '#6f5438').cyl(
          s * 0.078,
          -0.32,
          0.05,
          0.011,
          0.01,
          0.36,
          '#5f4830',
          7,
        );
      return true;
    case 'ferry': {
      hull(k, lines(1.05, 0.15, 0.11, 0.05, 0.34, 0.94), '#ffffff', '#8c2f28', '#c9d0d2', '#2747a0');
      house(k, -0.06, 0.1, 0.27, 0.075, 0.72, '#ffffff');
      house(k, -0.06, 0.18, 0.24, 0.062, 0.58, '#ffffff');
      house(k, 0.15, 0.245, 0.23, 0.045, 0.1, '#ffffff', 1.4);
      for (const s of [-1, 1])
        for (const z of [-0.3, -0.17, -0.04])
          loft(
            k,
            [
              [s * 0.137, 0.2, z - 0.045, 0.003, 0.003],
              [s * 0.14, 0.2, z - 0.025, 0.014, 0.012],
              [s * 0.14, 0.2, z + 0.025, 0.014, 0.012],
              [s * 0.137, 0.2, z + 0.045, 0.003, 0.003],
            ],
            '#f2843c',
            7,
          );
      const f = new T.CylinderGeometry(0.036, 0.05, 0.12, 14);
      f.scale(0.8, 1, 1.4);
      f.translate(0, 0.3, -0.2);
      smooth(k, f, '#d6433a');
      k.cyl(0, 0.355, -0.2, 0.034, 0.034, 0.014, '#23252b', 12).cyl(0, 0.29, 0.15, 0.004, 0.002, 0.13, '#e8e2d2', 6);
      return true;
    }
    case 'cargo': {
      hull(k, lines(1.35, 0.155, 0.1, 0.06, 0.26, 0.95), '#b5432f', '#5b2a26', '#7d6a5c', '#f1efe8');
      house(k, -0.52, 0.09, 0.24, 0.21, 0.12, '#f4f4f0', 0);
      house(k, -0.515, 0.3, 0.3, 0.045, 0.1, '#f4f4f0', 1.3);
      for (let i = 0; i < 4; i++) k.box(0, 0.115 + i * 0.048, -0.457, 0.2, 0.018, 0.006, '#22384a', 0.5);
      k.cyl(0, 0.3, -0.6, 0.036, 0.03, 0.12, '#2a5c8a', 12).cyl(0, 0.42, -0.6, 0.03, 0.03, 0.01, '#23252b', 12);
      k.cyl(0, 0.35, -0.5, 0.004, 0.002, 0.14, '#e8e2d2', 6).cyl(0, 0.12, 0.6, 0.004, 0.003, 0.13, '#e8e2d2', 6);
      // Containers, corrugated, stacked in uneven bays.
      const hues = ['#3b7a9e', '#d9a53a', '#5d8a56', '#c8543f', '#7a4a9c', '#e6e4dc', '#2a5c8a'];
      for (let i = 0; i < 7; i++)
        for (let j = 0; j < 4; j++) {
          const high = 1 + ((i * 5 + j * 3) % 3) + (i > 0 && i < 6 ? 1 : 0);
          for (let y = 0; y < high; y++) {
            const x = -0.1 + j * 0.067,
              z = -0.39 + i * 0.137,
              c = hues[(i * 3 + j * 5 + y * 2) % 7];
            k.box(x, 0.092 + y * 0.054, z, 0.062, 0.052, 0.128, c);
            for (const e of [-0.04, 0, 0.04]) k.box(x, 0.096 + y * 0.054, z + e, 0.0645, 0.044, 0.006, c);
          }
        }
      return true;
    }
    case 'breaker': {
      // Ice-breaker: short, broad, high in the bow, orange so that it is seen in the white.
      hull(k, lines(0.82, 0.13, 0.115, 0.07, 0.34, 0.9), '#d2572b', '#3a2320', '#5f7a62', '#f1efe8');
      house(k, 0.02, 0.115, 0.2, 0.075, 0.3, '#f4f4f0', 1);
      house(k, 0.04, 0.19, 0.16, 0.06, 0.2, '#f4f4f0', 1);
      house(k, 0.07, 0.25, 0.25, 0.045, 0.1, '#f4f4f0', 1.3);
      k.cyl(0, 0.25, -0.05, 0.034, 0.028, 0.1, '#22384a', 12).cyl(0, 0.35, -0.05, 0.028, 0.028, 0.01, '#23252b', 12);
      k.cyl(0, 0.3, 0.06, 0.005, 0.002, 0.16, '#e8e2d2', 6).box(0, 0.4, 0.06, 0.09, 0.008, 0.012, '#5d6970');
      // Working deck behind: winch, crane folded along the rail, two boats.
      k.box(0, 0.108, -0.26, 0.09, 0.03, 0.05, '#e2b52c').cyl(0.075, 0.108, -0.3, 0.012, 0.01, 0.07, '#e2b52c', 8);
      rope(k, [0.075, 0.175, -0.3], [0.07, 0.15, -0.16], 0.006, '#e2b52c');
      for (const s of [-1, 1]) k.box(s * 0.108, 0.17, -0.1, 0.022, 0.022, 0.09, '#f2843c');
      rope(k, [0, 0.45, 0.06], [0, 0.16, 0.4]);
      return true;
    }
    case 'floe': {
      // A broken plate: snow above, green ice on the edge, never twice the same corner.
      const n = 7,
        ring = Array.from({ length: n }, (_, i) => {
          const a = (i / n) * 6.283,
            r = 0.034 * (0.72 + ((i * 5) % 7) * 0.06);
          return [Math.sin(a) * r, Math.cos(a) * r * 0.8] as const;
        });
      for (let i = 0; i < n; i++) {
        const [a, b] = [ring[i], ring[(i + 1) % n]];
        flap(
          k,
          [
            [a[0], -0.012, a[1]],
            [b[0], -0.012, b[1]],
            [b[0], 0.006, b[1]],
            [a[0], 0.006, a[1]],
          ],
          '#9cc7cf',
        );
        flap(
          k,
          [
            [0, 0.0075, 0],
            [a[0], 0.006, a[1]],
            [b[0], 0.006, b[1]],
            [0, 0.0075, 0],
          ],
          '#eef5f8',
        );
      }
      return true;
    }
    // The funnel in the colour of the company: see 'locoMark'.
    case 'cargoMark':
      k.cyl(0, 0.302, -0.6, 0.0372, 0.0315, 0.112, '#ffffff', 12);
      return true;
    case 'ship': {
      // Frigate: slanted grey sides, gun ahead, radar mast, helicopter deck behind.
      hull(k, lines(1.1, 0.1, 0.1, 0.05, 0.42, 0.86), '#7f8d97', '#6d2f2b', '#69757e');
      house(k, 0.04, 0.09, 0.15, 0.075, 0.34, '#93a0a9', 0);
      house(k, 0.12, 0.165, 0.13, 0.05, 0.13, '#a3aeb6', 1.2);
      house(k, -0.16, 0.09, 0.14, 0.09, 0.14, '#8b98a1', 0);
      k.cyl(0, 0.21, 0.05, 0.028, 0.012, 0.13, '#8b98a1', 6).box(0, 0.33, 0.05, 0.1, 0.012, 0.012, '#5d6970');
      k.cyl(0, 0.17, -0.04, 0.03, 0.024, 0.07, '#5d6970', 10);
      const d = new T.SphereGeometry(0.034, 10, 6, 0, 6.2832, 0, 1.6);
      d.scale(1, 0.8, 1.2);
      d.translate(0, 0.1, 0.33);
      smooth(k, d, '#93a0a9');
      rope(k, [0, 0.118, 0.35], [0, 0.135, 0.46], 0.006, '#4b565e');
      flap(
        k,
        [
          [-0.055, 0.0885, -0.26],
          [0.055, 0.0885, -0.26],
          [0.055, 0.0885, -0.42],
          [-0.055, 0.0885, -0.42],
        ],
        '#ffffff',
      );
      return true;
    }
  }
  return false;
}
/** Foam behind a hull under way. */
export function wake() {
  const g = new T.BufferGeometry(),
    p: number[] = [],
    c: number[] = [];
  const quad = (a: number[], b: number[], d: number[], e: number[], near: number, far: number) => {
    for (const [v, f] of [
      [a, near],
      [b, near],
      [d, far],
      [a, near],
      [d, far],
      [e, far],
    ] as const) {
      p.push(v[0], 0, v[1]);
      c.push(f, f, f, f);
    }
  };
  quad([-0.03, -0.12], [0.03, -0.12], [0.05, -0.62], [-0.05, -0.62], 0.75, 0);
  for (const s of [-1, 1]) {
    quad([s * 0.045, 0.1], [s * 0.06, 0.09], [s * 0.26, -0.66], [s * 0.18, -0.66], 0.7, 0);
  }
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(c, 4));
  return g;
}
