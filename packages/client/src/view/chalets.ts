/**
 * Houses of the mountains: a stone ground floor for the animals and the snow, timber above, a wide roof whose eaves keep
 * the balcony dry, and the wood of the winter stacked against the wall. Drawn on `Raw`, like the houses of the plain.
 */
import type { Raw } from './build.ts';

type C = string;
/** Slate, stone slabs, larch shingles gone grey. The first two are laid as slates, the others as shingles. */
const ROOFS: [C, 1 | 2][] = [
    ['#59626b', 2],
    ['#74746f', 2],
    ['#7b6f62', 1],
    ['#695a4b', 1],
  ],
  TIMBER: C[] = ['#8a5a36', '#74492c', '#a06c40', '#5f4130'],
  STONE: C[] = ['#a9a195', '#98938b', '#b3a996'],
  /** Lime wash over the stone, in the valleys where people like it neat. */
  LIME: C = '#ece6d8',
  BEAM: C = '#5b3d28',
  PALE: C = '#d8c7a6',
  SHUTTERS: C[] = ['#9c3a32', '#3f6b4f', '#46698a', '#7a4a2c'],
  FLOWERS: C[] = ['#c9303e', '#e0567a', '#f0ece4', '#d8452e'];

/** Eaves this far beyond the walls. */
const OUT = 0.07;
/**
 * A low, thick roof that comes far out on all sides, on beams whose ends show under the gables. `turn`: its gable looks at
 * the street.
 */
function shelter(
  k: Raw,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  roof: C,
  wall: C,
  turn: boolean,
) {
  const [l, s] = turn ? [d, w] : [w, d],
    thick = 0.016,
    drop = (OUT * h) / (s / 2),
    E = l / 2 + OUT,
    P = (u: number, v: number, Y: number) => (turn ? [x + v, y + Y, z - u] : [x + u, y + Y, z + v]);
  for (const e of [-1, 1]) {
    k.face(
      e > 0
        ? [P(l / 2, s / 2, 0), P(l / 2, -s / 2, 0), P(l / 2, 0, h)]
        : [P(-l / 2, -s / 2, 0), P(-l / 2, s / 2, 0), P(-l / 2, 0, h)],
      wall,
    );
    const v = e * (s / 2 + OUT),
      slope = (q: number) => [P(-E, v, q - drop), P(E, v, q - drop), P(E, 0, h + q), P(-E, 0, h + q)],
      top = slope(thick),
      low = slope(0.0005);
    k.face(e > 0 ? top : top.reverse(), roof).face(e > 0 ? low.reverse() : low, BEAM);
    // Boards along the gables, then along the eaves.
    for (const g of [-1, 1]) {
      const a = [P(g * E, v, -drop), P(g * E, 0, h), P(g * E, 0, h + thick), P(g * E, v, thick - drop)];
      k.face(g * e > 0 ? a : a.reverse(), BEAM);
    }
    const edge = [P(-E, v, -drop), P(E, v, -drop), P(E, v, thick - drop), P(-E, v, thick - drop)];
    k.face(e > 0 ? edge : edge.reverse(), BEAM);
  }
  const beam = (v: number, Y: number) => {
    const q = P(0, v, Y);
    k.box(q[0], q[1], q[2], turn ? 0.016 : E * 2 - 0.012, 0.016, turn ? E * 2 - 0.012 : 0.016, BEAM);
  };
  beam(0, h - 0.02);
  for (const e of [-1, 1]) beam(e * s * 0.27, h * 0.46 - 0.018);
  const cap = P(0, 0, h + thick - 0.004);
  k.box(cap[0], cap[1], cap[2], turn ? 0.022 : E * 2, 0.008, turn ? E * 2 : 0.022, roof);
}
/** A balcony along the wall at `z`: its floor on brackets, a railing of boards, flowers all summer. */
function balcony(k: Raw, x: number, y: number, z: number, w: number, c: C, bloom: C) {
  const deep = 0.062;
  k.box(x, y, z + deep / 2, w, 0.009, deep, BEAM);
  for (const s of [-1, 0, 1]) k.box(x + s * (w / 2 - 0.02), y - 0.02, z + 0.02, 0.012, 0.02, 0.04, BEAM);
  k.box(x, y + 0.018, z + deep, w, 0.036, 0.006, c);
  k.box(x, y + 0.06, z + deep, w + 0.008, 0.007, 0.011, BEAM);
  for (const s of [-1, 1]) {
    k.box(x + s * (w / 2), y + 0.009, z + deep, 0.01, 0.054, 0.01, BEAM);
    k.box(x + s * (w / 2), y + 0.018, z + deep / 2, 0.006, 0.036, deep, c);
  }
  // A box of geraniums hung on the rail.
  const n = Math.max(3, Math.round(w / 0.07));
  k.box(x, y + 0.05, z + deep + 0.012, w * 0.86, 0.013, 0.014, '#6d4a32');
  for (let i = 0; i < n; i++)
    k.cyl(
      x + ((i + 0.5) / n - 0.5) * w * 0.84,
      y + 0.06,
      z + deep + 0.013,
      0.016,
      0.007,
      0.017,
      i % 3 ? bloom : '#5f8a45',
      6,
    );
}
/** Logs for the winter, cut to length, under a board. `long` runs along the wall. */
function woodpile(k: Raw, x: number, z: number, long: number, rows: number) {
  const r = 0.013,
    n = Math.max(2, Math.floor(long / (r * 2)));
  for (let v = 0; v < rows; v++) {
    const y = 0.02 + v * r * 1.8;
    // Each row is one block; only the cut ends are round.
    k.box(x, y, z, 0.056, r * 1.8, long, v % 2 ? '#86613f' : '#7a5636');
    if (v < 3)
      for (let i = v % 2; i < n; i += 2)
        k.box(x + 0.029, y + 0.004, z + ((i + 0.5) / n - 0.5) * long, 0.003, 0.015, 0.018, '#d3ad7c');
  }
  k.box(x + 0.006, 0.022 + rows * r * 1.8, z, 0.08, 0.006, long + 0.03, BEAM);
}
const door = (k: Raw, x: number, z: number, c: C) => {
  k.box(x, 0.02, z + 0.004, 0.09, 0.155, 0.01, PALE).box(x, 0.02, z + 0.008, 0.07, 0.143, 0.012, c);
  k.box(x, 0.02, z + 0.035, 0.12, 0.014, 0.06, '#a7a298');
};
/** Chimney of rough stone under a slab laid on four stones. */
function hearth(k: Raw, x: number, y: number, z: number, h: number, c: C) {
  k.box(x, y, z, 0.062, h, 0.072, c);
  for (const s of [-1, 1]) k.box(x + s * 0.022, y + h, z, 0.012, 0.014, 0.05, c);
  k.box(x, y + h + 0.014, z, 0.082, 0.01, 0.092, '#8d8a84');
}
/** One house of the heights, on its plot. Returns where its door is, for the path. */
export function chalet(k: Raw, floors: number): number {
  const [roof, laid] = k.pick(ROOFS),
    timber = k.pick(TIMBER),
    lime = k.has(0.4),
    stone = lime ? LIME : k.pick(STONE),
    paint = k.pick(SHUTTERS),
    bloom = k.pick(FLOWERS),
    s = k.has(0.5) ? 1 : -1,
    kind = k.pick(['balcony', 'balcony', 'farm', 'loft'] as const),
    z = -0.12,
    G = 0.18;
  k.mat = new Map(k.mat)
    .set(roof, laid)
    .set(timber, 4)
    .set(stone, lime ? 8 : 5);
  if (kind === 'farm') {
    // People on one side, hay and cows on the other, under the same long roof.
    const w = k.rng(0.7, 0.78),
      d = k.rng(0.38, 0.44),
      home = w * 0.56,
      barn = w - home,
      X = -s * (w - home) * 0.5,
      Y = s * (w - barn) * 0.5,
      front = z + d / 2;
    k.box(X, 0.02, z, home, G, d, stone, { win: { k: 4, u: 3, v: 1, d: 2 } });
    k.box(X, 0.02 + G, z, home + 0.02, 0.15, d + 0.02, timber, { win: { k: 4, u: 3, v: 1, d: 2 } });
    k.box(Y, 0.02, z, barn, G + 0.15, d, timber);
    k.box(Y, 0.02, front + 0.005, barn * 0.62, 0.2, 0.012, BEAM);
    for (const q of [-1, 1]) k.box(Y + q * barn * 0.15, 0.03, front + 0.013, barn * 0.27, 0.18, 0.006, paint);
    k.box(Y, 0.02 + G + 0.07, front + 0.006, 0.09, 0.06, 0.01, '#c9a95e');
    shelter(k, 0, 0.35, z, w + 0.02, 0.17, d + 0.02, roof, timber, false);
    hearth(k, X, 0.41, z - 0.05, 0.16, k.pick(STONE));
    balcony(k, X, 0.02 + G, front + 0.01, home * 0.9, timber, bloom);
    door(k, X, front, paint);
    k.box(Y, 0.02, front + 0.13, barn * 0.62, 0.005, 0.24, '#b7ab93');
    return X;
  }
  const w = kind === 'loft' ? k.rng(0.44, 0.5) : k.rng(0.54, 0.64),
    d = k.rng(0.42, 0.48),
    front = z + d / 2,
    up = kind === 'loft' || floors > 1 ? 0.33 : 0.17,
    rise = w * 0.32,
    v = up > 0.2 ? 2 : 1;
  k.box(0, 0.02, z, w, G, d, stone, { win: { k: 4, u: 3, v: 1, d: 2 } });
  k.box(0, 0.02 + G, z, w + 0.024, up, d + 0.024, timber, { win: { k: 4, u: 3, v, d: 2 } });
  k.box(0, 0.014 + G, z, w + 0.034, 0.014, d + 0.034, BEAM);
  shelter(k, 0, 0.02 + G + up, z, w + 0.024, rise, d + 0.024, roof, timber, true);
  // A small window under the ridge.
  k.box(0, 0.02 + G + up + rise * 0.18, front + 0.015, 0.075, 0.07, 0.008, PALE);
  k.box(0, 0.026 + G + up + rise * 0.18, front + 0.018, 0.058, 0.057, 0.006, '#5d7484');
  balcony(k, 0, 0.022 + G, front + 0.012, w * 0.94, timber, bloom);
  if (v > 1) balcony(k, 0, 0.022 + G + 0.165, front + 0.012, w * 0.6, timber, bloom);
  hearth(k, -s * w * 0.24, 0.02 + G + up + rise * 0.3, z - 0.08, rise * 0.55 + 0.1, k.pick(STONE));
  const dx = s * w * 0.18;
  door(k, dx, front, paint);
  woodpile(k, (w / 2 + 0.032) * s, z - 0.02, d * 0.62, 3 + ((k.r() * 3) | 0));
  return dx;
}
