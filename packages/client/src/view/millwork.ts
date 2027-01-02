/**
 * What every workshop of one cell is built of: doors wide enough for a lorry, roofs that overhang and drain, saw teeth
 * with their glazing, brick chimneys, heaps of coal. Drawn once with care, used by every trade. Front towards +z.
 */
import type { Raw } from './build.ts';
import { DOOR } from './measures.ts';
import { letters } from './venues.ts';

type C = string;
const IRON = '#4b545a',
  PALE = '#cfd6d8',
  POST = '#e0a12b';

/**
 * A door for goods: its frame, a leaf of narrow slats, a canopy and a lamp. `z`: face of the wall. `hot`: colour of what
 * shines inside when the leaf is rolled up halfway.
 */
export function gate(k: Raw, x: number, z: number, w: number, h: number, c: C, hot?: C) {
  const y = 0.02,
    up = hot ? h * 0.62 : 0,
    n = Math.max(3, Math.round((h - up) / 0.022));
  for (const s of [-1, 1]) k.box(x + s * (w / 2 + 0.006), y, z + 0.008, 0.013, h + 0.013, 0.018, PALE);
  k.box(x, y + h, z + 0.008, w + 0.026, 0.014, 0.018, PALE);
  if (hot) {
    // One sees the hearth, and the bench in front of it.
    k.box(x, y, z + 0.0015, w, up, 0.003, '#2a1c17').box(x, y + 0.012, z + 0.0035, w * 0.62, up * 0.6, 0.002, hot, {
      glow: 1,
    });
    k.box(x, y, z + 0.007, w * 0.3, up * 0.32, 0.01, '#33383d');
  }
  k.box(x, y + up, z + 0.0025, w, h - up, 0.005, c);
  for (let i = 0; i < n; i++)
    k.box(x, y + up + ((i + 0.12) * (h - up)) / n, z + 0.006, w, ((h - up) / n) * 0.62, 0.005, c);
  if (!hot && w > 0.13) k.box(x, y + h * 0.66, z + 0.0095, w * 0.72, h * 0.1, 0.002, '#7f9aa8', { glow: 0.25 });
  // Canopy, lamp, and two posts no reversing lorry gets past.
  k.box(x, y + h + 0.026, z + 0.036, w + 0.05, 0.006, 0.072, IRON);
  k.box(x, y + h + 0.018, z + 0.05, 0.03, 0.007, 0.014, '#fff0c8', { glow: 0.9 });
  for (const s of [-1, 1])
    k.cyl(x + s * (w / 2 + 0.024), y, z + 0.034, 0.0062, 0.0062, 0.036, POST, 7).cyl(
      x + s * (w / 2 + 0.024),
      y + 0.036,
      z + 0.034,
      0.0062,
      0.002,
      0.004,
      POST,
      7,
    );
}
/** A door for people: two steps, a frame, a pane, a small canopy. */
export function wicket(k: Raw, x: number, z: number, c: C) {
  k.box(x, 0.02, z + 0.014, DOOR.w + 0.024, 0.008, 0.028, '#c4beb0').box(
    x,
    0.028,
    z + 0.005,
    DOOR.w + 0.012,
    DOOR.h + 0.006,
    0.01,
    PALE,
  );
  k.box(x, 0.028, z + 0.009, DOOR.w, DOOR.h, 0.006, c).box(x, 0.112, z + 0.0125, 0.034, 0.042, 0.002, '#7f9aa8', {
    glow: 0.3,
  });
  k.box(x + DOOR.w / 2 - 0.009, 0.096, z + 0.0135, 0.003, 0.012, 0.004, PALE).box(
    x,
    0.194,
    z + 0.022,
    0.1,
    0.005,
    0.05,
    IRON,
  );
}
/** A French window on a balcony: its frame and two glazed leaves down to the floor. */
export function sill(k: Raw, x: number, y: number, z: number, c: C) {
  k.box(x, y, z + 0.002, 0.088, DOOR.h, 0.005, c);
  for (const q of [-1, 1]) k.box(x + q * 0.019, y + 0.012, z + 0.003, 0.033, DOOR.h - 0.022, 0.006, '#5d7484');
}
/** A gable roof with some thickness: it overhangs, has a ridge cap, gutters, their pipes, and a ventilator if long. */
export function pitched(
  k: Raw,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  roof: C,
  wall: C,
  turn = false,
  /** A workshop lets its hot air out along the ridge. */
  airy = true,
) {
  // `l` along the ridge, `s` across it.
  const [l, s] = turn ? [d, w] : [w, d],
    o = 0.026,
    t = 0.009,
    drop = (o * h) / (s / 2),
    P = (u: number, v: number, Y: number) => (turn ? [x + v, y + Y, z - u] : [x + u, y + Y, z + v]);
  for (const e of [-1, 1]) {
    k.face(
      e > 0
        ? [P(l / 2, s / 2, 0), P(l / 2, -s / 2, 0), P(l / 2, 0, h)]
        : [P(-l / 2, -s / 2, 0), P(-l / 2, s / 2, 0), P(-l / 2, 0, h)],
      wall,
    );
    const E = l / 2 + o,
      v = e * (s / 2 + o),
      slope = (q: number) => [P(-E, v, q - drop), P(E, v, q - drop), P(E, 0, h + q), P(-E, 0, h + q)],
      top = slope(t),
      low = slope(0.0005);
    k.face(e > 0 ? top : top.reverse(), roof).face(e > 0 ? low.reverse() : low, IRON);
    // Edges along the gables and the eaves, then the gutter and the pipe at one end.
    for (const g of [-1, 1]) {
      const a = [P(g * E, v, -drop), P(g * E, 0, h), P(g * E, 0, h + t), P(g * E, v, t - drop)];
      k.face(g * e > 0 ? a : a.reverse(), PALE);
    }
    const G = P(0, v + e * 0.005, -drop - 0.004),
      D = P(e * (l / 2 - 0.015), e * (s / 2 + 0.006), 0);
    if (turn) k.box(G[0], G[1], G[2], 0.012, 0.011, E * 2, IRON);
    else k.box(G[0], G[1], G[2], E * 2, 0.011, 0.012, IRON);
    k.box(D[0], 0.02, D[2], 0.008, y - 0.02 - drop, 0.008, IRON);
  }
  const put = (u: number, Y: number, a: number, H: number, b: number, c: C) => {
    const q = P(u, 0, Y);
    k.box(q[0], q[1], q[2], turn ? b : a, H, turn ? a : b, c);
  };
  put(0, h + t - 0.003, l + o * 2, 0.007, 0.018, roof);
  if (!airy || l <= 0.5) return;
  put(0, h + t, l * 0.4, 0.026, 0.05, IRON);
  put(0, h + t + 0.026, l * 0.44, 0.006, 0.07, roof);
}
/** Saw teeth: glass to the left in its bars, a metal slope to the right, a gutter in every valley. */
export function teeth(
  k: Raw,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  n: number,
  wall: C,
  roof: C,
  H = 0.13,
) {
  const q = w / n,
    [a, b] = [z + d / 2, z - d / 2],
    m = Math.max(3, Math.round(d / 0.09));
  for (let i = 0; i < n; i++) {
    const X = x - w / 2 + q * i,
      E = X + q;
    k.face(
      [
        [X, y, a],
        [E, y, a],
        [X, y + H, a],
      ],
      wall,
    ).face(
      [
        [E, y, b],
        [X, y, b],
        [X, y + H, b],
      ],
      wall,
    );
    k.face(
      [
        [E, y + 0.004, a + 0.012],
        [E, y + 0.004, b - 0.012],
        [X - 0.012, y + H + 0.012, b - 0.012],
        [X - 0.012, y + H + 0.012, a + 0.012],
      ],
      roof,
    );
    for (const e of [a + 0.012, b - 0.012]) {
      const edge = [
        [E, y - 0.006, e],
        [E, y + 0.004, e],
        [X - 0.012, y + H + 0.012, e],
        [X - 0.012, y + H + 0.002, e],
      ];
      k.face(e > z ? edge : edge.reverse(), PALE);
    }
    k.box(X, y, z, 0.006, H, d - 0.004, '#a9c9d4', { glow: 0.22 });
    for (let j = 0; j <= m; j++) k.box(X - 0.004, y, b + (d * j) / m, 0.005, H, 0.007, PALE);
    k.box(X - 0.004, y, z, 0.007, 0.016, d, PALE).box(X - 0.005, y + H - 0.004, z, 0.013, 0.012, d + 0.024, PALE);
  }
}
/** A chimney of its trade: a square foot, a shaft that tapers, iron hoops, a crown and a black mouth. Pushes its outlet. */
export function chimney(k: Raw, tops: number[][], x: number, z: number, h: number, c: C, band: C = '#eceeea') {
  // No two chimneys of a town are the same height.
  h *= k.rng(0.85, 1.25);
  const r = (t: number) => 0.047 - 0.017 * t,
    ring = (t: number, out: number, tall: number, q: C) =>
      k.cyl(x, 0.02 + h * t, z, r(t) + out, r(t) + out, tall, q, 14);
  k.box(x, 0.02, z, 0.118, 0.07, 0.118, c).box(x, 0.09, z, 0.13, 0.01, 0.13, '#cbbfae');
  k.cyl(x, 0.1, z, r(0), r(1), h - 0.08, c, 14);
  for (const t of [0.3, 0.5, 0.7]) ring(t, 0.0015, 0.006, IRON);
  ring(0.84, 0.0022, 0.05, band);
  ring(0.955, 0.005, 0.014, c);
  ring(0.975, 0.009, 0.02, band);
  k.cyl(x, 0.021 + h * 0.975 + 0.02, z, 0.024, 0.024, 0.0006, '#1f1d1c', 14);
  // Rungs up to the crown.
  for (const s of [-1, 1]) k.box(x + s * 0.009, 0.1, z + r(0) + 0.004, 0.0025, h * 0.5, 0.0025, IRON);
  for (let i = 0; i < 9; i++) k.box(x, 0.12 + (h * 0.48 * i) / 9, z + r(0) + 0.004, 0.018, 0.002, 0.002, IRON);
  tops.push([x, h + 0.04, z]);
}
/** Coal, sand, sawdust: a heap that slid at its natural slope, never a perfect cone. */
export function heap(k: Raw, x: number, z: number, r: number, h: number, c: C) {
  const n = 13,
    ring: [number, number][] = [
      [1, 0],
      [0.72, 0.34],
      [0.36, 0.8],
      [0.12, 0.98],
    ],
    at = (i: number, j: number) => {
      const a = ((i % n) / n) * 6.2832,
        [e, y] = ring[j],
        q = 1 + Math.sin(a * 3 + x * 31) * 0.1 + Math.sin(a * 5 + z * 23 + j) * 0.06;
      return [
        x + Math.sin(a) * r * e * q,
        0.021 + h * y * (1 + Math.sin(a * 2 + j * 1.7) * 0.06),
        z + Math.cos(a) * r * e * q,
      ];
    };
  // Each facet keeps its own light: that is what tells lumps from a tent.
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 3; j++) {
      const [a, b, e, f] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      k.face([a, b, e], c).face([a, e, f], c);
    }
    k.face([at(i, 3), at(i + 1, 3), [x, 0.021 + h, z]], c);
  }
  // What rolled down to the foot.
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + x * 9,
      t = r * (1.02 + (i % 3) * 0.07),
      s = r * (0.07 + (i % 2) * 0.04);
    k.box(x + Math.sin(a) * t, 0.02, z + Math.cos(a) * t, s, s * 0.7, s * 0.9, c, { ry: a });
  }
}
/** A silo on its ring of concrete: ribs, a cone, a ladder in its cage, a hatch. */
export function silo(k: Raw, x: number, z: number, r: number, h: number, c: C, roof: C = '#b9c3c9') {
  k.cyl(x, 0.02, z, r + 0.012, r + 0.012, 0.014, '#a9a89e', 18).cyl(x, 0.034, z, r, r, h - 0.014, c, 18);
  for (let i = 1; i < 5; i++) k.cyl(x, 0.02 + (h * i) / 5, z, r + 0.0025, r + 0.0025, 0.005, roof, 18);
  k.cyl(x, 0.02 + h, z, r + 0.004, r * 0.2, r * 0.6, roof, 18).cyl(
    x,
    0.02 + h + r * 0.6,
    z,
    r * 0.2,
    r * 0.2,
    0.012,
    IRON,
    10,
  );
  for (const s of [-1, 1]) k.box(x + s * 0.01, 0.02, z + r + 0.007, 0.003, h + 0.02, 0.003, IRON);
  for (let i = 0; i < h / 0.035; i++) k.box(x, 0.04 + i * 0.035, z + r + 0.007, 0.02, 0.0025, 0.0025, IRON);
}
/** A vaulted shed: ribs of its sheets, a rounded front, its own gate. `z0`, `z1`: back and front. */
export function vaulted(k: Raw, x: number, z0: number, z1: number, w: number, h: number, wall: C, sheet: C, leaf: C) {
  const N = 10,
    R = 0.11,
    y = 0.02 + h,
    P = (t: number, z: number, o = 0) => [x + Math.cos(t) * (w / 2 + o), y + Math.sin(t) * (R + o), z];
  k.box(x, 0.02, (z0 + z1) / 2, w, h, z1 - z0, wall, { win: { k: 5, u: 2, v: 1, d: 5 } });
  for (let q = 0; q < N; q++) {
    const [a, e] = [(q / N) * Math.PI, ((q + 1) / N) * Math.PI],
      n = (t: number) => [Math.cos(t), Math.sin(t), 0];
    k.face([P(a, z1), P(a, z0), P(e, z0), P(e, z1)], sheet, 0, undefined, 0, [n(a), n(a), n(e), n(e)]);
    k.face([P(a, z1), P(e, z1), [x, y, z1]], wall).face([P(e, z0), P(a, z0), [x, y, z0]], wall);
    // Hoops over the sheets, and one round the front.
    for (const [z, t] of [
      [z1, 0.012],
      [z0 + (z1 - z0) * 0.67, 0.006],
      [z0 + (z1 - z0) * 0.33, 0.006],
      [z0, 0.012],
    ]) {
      const o = 0.005;
      k.face([P(a, z + t / 2, o), P(a, z - t / 2, o), P(e, z - t / 2, o), P(e, z + t / 2, o)], PALE);
      if (z === z1)
        k.face([P(a, z + t / 2, -0.004), P(a, z + t / 2, o), P(e, z + t / 2, o), P(e, z + t / 2, -0.004)], PALE);
    }
  }
  k.box(x, y + R * 0.34, z1 + 0.003, w * 0.34, R * 0.3, 0.006, '#7f9aa8', { glow: 0.3 });
  gate(k, x, z1, 0.15, Math.min(0.13, h - 0.01), leaf);
}
/** A solar panel on its frame, leaning towards the street: cells under glass, a rim of aluminium, two legs. */
export function solar(k: Raw, x: number, y: number, z: number, w: number, d: number) {
  const [a, b, lean] = [w / 2, d / 2, d * 0.3],
    P = (u: number, v: number, o = 0) => [x + u * a, y + 0.008 + lean * (0.5 - v / 2) + o, z + v * b],
    quad = (u0: number, u1: number, v0: number, v1: number, o: number) => [
      P(u0, v1, o),
      P(u1, v1, o),
      P(u1, v0, o),
      P(u0, v0, o),
    ];
  k.face(quad(-1, 1, -1, 1, 0), '#c9d0d2').face(quad(-1, 1, -1, 1, -0.004).reverse(), '#8b979d');
  for (const [u, v] of [
    [-0.5, -0.5],
    [0.5, -0.5],
    [-0.5, 0.5],
    [0.5, 0.5],
  ])
    k.face(quad(u - 0.46, u + 0.46, v - 0.46, v + 0.46, 0.0014), '#24406f');
  for (const s of [-1, 1]) k.box(x + s * a * 0.7, y, z - b * 0.86, 0.005, lean * 0.93, 0.005, '#8b979d');
}
/**
 * The canvas blind of a shop: a slope, a scalloped edge that hangs, two cheeks, the arms that hold it. `y`: where it is
 * fixed, right under the name board; `z`: face of the wall.
 */
export function blind(k: Raw, x: number, y: number, z: number, w: number, c: C, second: C = c) {
  const n = Math.max(3, Math.round(w / 0.085)),
    [out, drop, hem] = [0.1, 0.036, 0.013],
    at = (i: number) => x - w / 2 + (w * i) / n;
  for (let i = 0; i < n; i++) {
    const [a, b, q] = [at(i), at(i + 1), i % 2 ? second : c],
      m = (a + b) / 2,
      Z = z + out,
      Y = y - drop,
      top = [
        [a, Y, Z],
        [b, Y, Z],
        [b, y, z],
        [a, y, z],
      ],
      // Each scallop hangs lower in its middle.
      flap = [
        [a, Y - hem * 0.55, Z],
        [m, Y - hem * 1.25, Z],
        [b, Y - hem * 0.55, Z],
      ];
    k.face(top, q).face([flap[0], flap[2], top[1], top[0]], q).face([flap[0], flap[1], flap[2]], q);
  }
  // Seen from the pavement: one sheet for the underside.
  const [l, r, Y, Z] = [x - w / 2, x + w / 2, y - drop - 0.0012, z + out];
  k.face(
    [
      [l, y - 0.0012, z],
      [r, y - 0.0012, z],
      [r, Y, Z],
      [l, Y, Z],
    ],
    c,
  );
  k.face(
    [
      [r, Y - hem * 0.55, Z - 0.001],
      [l, Y - hem * 0.55, Z - 0.001],
      [l, Y, Z - 0.001],
      [r, Y, Z - 0.001],
    ],
    c,
  );
  for (const s of [-1, 1]) {
    const X = x + (s * w) / 2,
      side = [
        [X, y - drop, z],
        [X, y - drop, z + out],
        [X, y, z],
      ];
    k.face(side, c).face([...side].reverse(), c);
    k.box(X - s * 0.006, y - drop - 0.002, z + out / 2, 0.003, 0.003, out, '#c9d0d2');
  }
  k.box(x, y - 0.002, z + 0.005, w + 0.01, 0.009, 0.01, '#e6e3d8');
}
/** The way into flats or offices: glazed leaves in a frame, a step, a canopy on two rods. `z`: face of the wall. */
export function porch(k: Raw, x: number, z: number, w: number, c: C, wide = 0.1) {
  k.box(x, 0.02, z + 0.02, wide + 0.05, 0.007, 0.04, '#c4beb0');
  k.box(x, 0.027, z + 0.004, wide + 0.016, DOOR.h + 0.012, 0.008, '#3a4148');
  for (const s of [-1, 1]) {
    k.box(x + (s * wide) / 4, 0.032, z + 0.0085, wide / 2 - 0.006, DOOR.h, 0.002, '#8fb0bd', { glow: 0.4 });
    k.box(x + s * 0.007, 0.09, z + 0.012, 0.003, 0.034, 0.004, '#dfe4e6');
    // Rods from the wall to the edge of the canopy.
    const X = x + s * w * 0.42;
    k.face(
      [
        [X - 0.0018, 0.202, z + 0.085],
        [X + 0.0018, 0.202, z + 0.085],
        [X + 0.0018, 0.226, z],
        [X - 0.0018, 0.226, z],
      ],
      '#8b979d',
    );
  }
  k.box(x, 0.194, z + 0.05, w, 0.008, 0.1, c).box(x, 0.192, z + 0.1, w, 0.013, 0.004, c);
  k.box(x, 0.1925, z + 0.05, 0.03, 0.002, 0.016, '#fff0c8', { glow: 0.9 });
}

/**
 * Raised letters. `side`: 0 facing the street, 1 or -1 on the faces of a blade that sticks out at `x`, read from both ends
 * of the pavement; `z` is then the middle of that blade, `out` its half thickness. `down`: one letter under the other.
 */
export function write(
  k: Raw,
  text: string,
  [x, y, z]: [number, number, number],
  h: number,
  c: C,
  { side = 0, out = 0, glow = 0.9, down = false } = {},
) {
  k.words.push((m) => {
    const X = x * m,
      pen = {
        box: (a: number, Y: number, o: number, w: number, H: number, d: number, e: string, g = 0) =>
          side
            ? k.box(X + side * (out + o), Y, z - side * a, d, H, w, e, { glow: g })
            : k.box(X + a, Y, z + o, w, H, d, e, { glow: g }),
      };
    letters(pen, text, 0, y, h * 0.06, h, c, glow, down);
  });
}
/** Three storeys of stone want bands, a cornice and pilasters. `z`: middle; `every`: height of a floor. */
export function dressed(
  k: Raw,
  [x, y, z]: [number, number, number],
  [w, h, d]: [number, number, number],
  every: number,
  bays: number,
  c: C,
) {
  for (let q = every; q < h - 0.02; q += every) k.box(x, y + q - 0.006, z, w + 0.012, 0.01, d + 0.012, c);
  k.box(x, y + h - 0.03, z, w + 0.022, 0.012, d + 0.022, c).box(x, y + h - 0.018, z, w + 0.044, 0.02, d + 0.044, c);
  for (let i = 0; i <= bays; i++) k.box(x - w / 2 + (w * i) / bays, y, z + d / 2, 0.022, h - 0.03, 0.018, c);
}
