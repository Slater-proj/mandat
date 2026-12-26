/** Hulls and what floats on them. Bow towards +z, waterline at y = 0. */
import * as T from 'three';
import type { Kit } from './models.ts';
import { flap, loft, smooth } from './sculpt.ts';

/** A section of hull: z, half-width at the deck, height of the deck, depth and half-width of the bottom. */
type Section = [number, number, number, number, number];
/** Sections of a hull with a flared bow: `fine` is how long the bow takes to close, as a share of the length. */
export function lines(long: number, half: number, deck: number, deep: number, fine: number, stern = 0.82): Section[] {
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
export function hull(k: Kit, s: Section[], side: string, keel: string, deck: string, band = '') {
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
export function house(k: Kit, z: number, y: number, w: number, h: number, d: number, c: string, glass = 1) {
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
export const rope = (k: Kit, a: number[], b: number[], r = 0.0016, c = '#4a4f52') =>
  loft(
    k,
    [
      [a[0], a[1], a[2], r, r],
      [b[0], b[1], b[2], r, r],
    ],
    c,
    3,
  );
/** Block of a warship: sides that lean inwards, corners cut, a roof of its own colour. `l`: how much each end leans. */
function slope(
  k: Kit,
  z0: number,
  z1: number,
  w: number,
  y0: number,
  y1: number,
  c: string,
  roof: string,
  l = [0.3, 0.16],
) {
  const h = y1 - y0,
    ring = (y: number, up: number): [number, number, number][] => {
      const [a, b, x] = [z0 + up * h * l[1], z1 - up * h * l[0], w / 2 - up * h * 0.13],
        q = x * 0.32;
      return [
        [-x, y, a + q * 0.4],
        [-x + q * 0.4, y, a],
        [x - q * 0.4, y, a],
        [x, y, a + q * 0.4],
        [x, y, b - q],
        [x - q, y, b],
        [-x + q, y, b],
        [-x, y, b - q],
      ];
    },
    [low, top] = [ring(y0, 0), ring(y1, 1)];
  for (let i = 0; i < 8; i++) {
    const n = (i + 1) % 8;
    flap(k, [low[i], low[n], top[n], top[i]], c);
  }
  flap(k, [...top].reverse(), roof);
}
/**
 * Frigate: a grey hull with a raked bow, slanted blocks that send no echo back, gun and launch cells ahead, a mast full of
 * radars, two boats under their hatches, a hangar and the deck of its helicopter. The colours of the city are on the band
 * of the funnel and on the ensign at the stern: a warship is grey, whoever it belongs to.
 */
function frigate(k: Kit) {
  const [SIDE, WALL, PALE, ROOF, DECK, DARK, MARK] = [
    '#7f8d97',
    '#93a0a9',
    '#9ca8b0',
    '#7a868e',
    '#626d75',
    '#4b565e',
    '#e9ecea',
  ];
  hull(k, lines(1.1, 0.1, 0.1, 0.05, 0.42, 0.86), SIDE, '#6d2f2b', DECK);
  const deck = 0.087;
  // Water line, anchors, hawse holes.
  for (const s of [-1, 1]) {
    k.box(s * 0.058, 0.082, 0.385, 0.006, 0.018, 0.012, DARK).box(s * 0.0375, deck, 0.41, 0.006, 0.008, 0.03, DARK);
    // Bollards and a thin rail all along the deck.
    for (const z of [0.3, 0.2, -0.29, -0.47])
      k.cyl(s * 0.078 * (z > 0.25 ? 0.75 : 1), deck, z, 0.0042, 0.0042, 0.009, DARK, 8);
    rope(k, [s * 0.09, 0.114, 0.08], [s * 0.078, 0.12, 0.27], 0.0011, '#c3cbcf');
    rope(k, [s * 0.078, 0.12, 0.27], [s * 0.012, 0.155, 0.545], 0.0011, '#c3cbcf');
    for (const [x, z, h] of [
      [0.09, 0.08, 0.114],
      [0.085, 0.17, 0.117],
      [0.078, 0.27, 0.12],
      [0.052, 0.38, 0.134],
      [0.028, 0.48, 0.146],
    ])
      rope(k, [s * x, deck, z], [s * x, h, z], 0.0012, '#c3cbcf');
  }
  // Gun house: a faceted shield, a long barrel; behind it the cells of the missiles, sixteen lids in the deck.
  k.cyl(0, deck, 0.335, 0.036, 0.036, 0.008, DARK, 24);
  slope(k, 0.292, 0.375, 0.058, 0.095, 0.127, WALL, ROOF, [0.75, 0.1]);
  rope(k, [0, 0.112, 0.36], [0, 0.126, 0.475], 0.0042, DARK);
  k.box(0, deck, 0.243, 0.076, 0.009, 0.062, ROOF);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++)
      k.box(-0.0255 + i * 0.017, deck + 0.009, 0.2215 + j * 0.0145, 0.0135, 0.002, 0.0115, PALE);
  // The long house from side to side, the bridge over it with its band of glass, wipers of light between the panes.
  slope(k, -0.13, 0.2, 0.166, deck - 0.006, 0.152, WALL, ROOF);
  slope(k, 0.012, 0.176, 0.136, 0.152, 0.187, PALE, ROOF);
  slope(k, 0.018, 0.166, 0.13, 0.187, 0.205, '#22384a', ROOF);
  slope(k, 0.014, 0.17, 0.135, 0.205, 0.213, PALE, ROOF, [0.1, 0.1]);
  for (let i = 0; i < 6; i++) k.box(-0.036 + i * 0.0144, 0.187, 0.1645, 0.002, 0.018, 0.004, PALE);
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++) k.box(s * 0.0642, 0.187, 0.035 + i * 0.019, 0.003, 0.018, 0.002, PALE);
  // Mast: four flat radars on its faces, a turning bar, a dome, aerials.
  slope(k, 0.03, 0.095, 0.062, 0.213, 0.285, WALL, ROOF, [0.22, 0.22]);
  for (const s of [-1, 1]) {
    k.box(s * 0.0265, 0.238, 0.062, 0.005, 0.026, 0.026, DARK);
    rope(k, [s * 0.012, 0.285, 0.055], [s * 0.012, 0.36, 0.05], 0.001, '#c3cbcf');
    rope(k, [s * 0.05, 0.213, 0.03], [s * 0.056, 0.31, 0.02], 0.0011, '#c3cbcf');
  }
  k.cyl(0, 0.285, 0.062, 0.007, 0.006, 0.024, DARK, 12).box(0, 0.309, 0.062, 0.074, 0.012, 0.007, '#c9cfd2');
  const ball = (x: number, y: number, z: number, r: number, c = MARK) =>
    smooth(k, new T.SphereGeometry(r, 20, 14).translate(x, y, z), c);
  ball(0, 0.222, 0.125, 0.0125);
  // Funnel with the band of the city, its uptakes black with soot.
  slope(k, -0.115, -0.045, 0.074, 0.152, 0.2, WALL, ROOF, [0.2, 0.2]);
  slope(k, -0.1055, -0.0545, 0.0615, 0.2, 0.214, '#ffffff', '#ffffff', [0.2, 0.2]);
  slope(k, -0.102, -0.058, 0.057, 0.214, 0.224, DARK, '#23252b', [0.1, 0.1]);
  for (const s of [-1, 1]) k.cyl(s * 0.013, 0.22, -0.08, 0.009, 0.008, 0.012, '#23252b', 14);
  // A boat on each side in its recess, under a little crane.
  for (const s of [-1, 1]) {
    k.box(s * 0.077, 0.1, -0.075, 0.008, 0.034, 0.088, DARK);
    smooth(
      k,
      new T.CapsuleGeometry(0.0085, 0.052, 4, 12).rotateX(Math.PI / 2).translate(s * 0.084, 0.113, -0.075),
      '#d9793a',
    );
    k.box(s * 0.084, 0.119, -0.09, 0.008, 0.007, 0.014, '#2c3338');
    rope(k, [s * 0.066, 0.152, -0.03], [s * 0.084, 0.158, -0.05], 0.0022, PALE);
  }
  // Missile tubes across the deck between the funnel and the hangar, then the hangar, its shutter, the close-in gun.
  k.box(0, 0.09, -0.152, 0.1, 0.012, 0.03, DARK);
  for (let i = 0; i < 4; i++)
    rope(
      k,
      [i % 2 ? -0.05 : 0.05, 0.108 + (i > 1 ? 0.014 : 0), -0.158 + (i % 2) * 0.014],
      [i % 2 ? 0.05 : -0.05, 0.12 + (i > 1 ? 0.014 : 0), -0.158 + (i % 2) * 0.014],
      0.0062,
      PALE,
    );
  slope(k, -0.285, -0.175, 0.15, deck - 0.004, 0.166, WALL, ROOF, [0.16, 0.05]);
  k.box(0, deck, -0.2845, 0.082, 0.06, 0.006, '#c3cbcf');
  for (let i = 1; i < 6; i++) k.box(0, deck + i * 0.01, -0.2882, 0.08, 0.001, 0.002, ROOF);
  k.cyl(0, 0.166, -0.225, 0.015, 0.012, 0.016, PALE, 18);
  ball(0, 0.191, -0.225, 0.0115);
  rope(k, [0, 0.186, -0.23], [0, 0.189, -0.258], 0.0026, DARK);
  // Helicopter deck: its circle, its line, nets folded out on both sides.
  // The deck climbs a little towards the stern, and the paint with it.
  const paint = (g: T.BufferGeometry) => {
    const at = g.attributes.position;
    for (let i = 0; i < at.count; i++) at.setY(i, 0.0868 + 0.0103 * (0.5 - at.getZ(i) / 1.1) ** 6);
    k.add(g, MARK);
  };
  paint(new T.RingGeometry(0.043, 0.047, 40).rotateX(-Math.PI / 2).translate(0, 0, -0.395));
  paint(new T.PlaneGeometry(0.003, 0.18, 1, 10).rotateX(-Math.PI / 2).translate(0, 0, -0.395));
  paint(new T.PlaneGeometry(0.12, 0.003).rotateX(-Math.PI / 2).translate(0, 0, -0.31));
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++) k.box(s * 0.098, 0.096, -0.33 - i * 0.036, 0.016, 0.0015, 0.031, DARK);
  // The ensign.
  rope(k, [0, 0.09, -0.535], [0, 0.17, -0.552], 0.0013, MARK);
  flap(
    k,
    [
      [0, 0.168, -0.5516],
      [0.004, 0.166, -0.585],
      [0.004, 0.139, -0.58],
      [0, 0.141, -0.546],
    ],
    '#ffffff',
  );
}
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
      // Light goes through the cloth: the side in the shade is never black.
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
            flap(k, [at(i / n, j / n), at((i + 1) / n, j / n), at(i / n, (j + 1) / n)], c, 0.3);
            if (i + j < n - 1)
              flap(k, [at((i + 1) / n, j / n), at((i + 1) / n, (j + 1) / n), at(i / n, (j + 1) / n)], c, 0.3);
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
    case 'ship': {
      frigate(k);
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
