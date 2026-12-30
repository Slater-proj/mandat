/**
 * What stands on a flat roof: cooling units and their fans, ducts with their elbows, skylights, extractors, tanks, dishes,
 * and the path of slabs that leads to them. A roof is what a mayor sees most of a town. In cells: 1 is 14 metres.
 */
import type { Raw } from './build.ts';
import type { Kit } from './models.ts';

/** What this drawing needs of the hand that draws: homes and shops are made with `Raw`, public buildings with `Kit`. */
interface Pen {
  p: number[];
  n: number[];
  c: number[];
  g: number[];
  trees: number[];
  floor: number;
  place: { x: number; z: number; turn: number };
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    o?: { top?: string; ry?: number },
  ): Pen;
  cyl(x: number, y: number, z: number, r0: number, r1: number, h: number, c: string, sides?: number): Pen;
  hip(x: number, y: number, z: number, w: number, h: number, d: number, c: string, t?: number): Pen;
  rng(a: number, b: number): number;
  pick<T>(l: readonly T[]): T;
  has(p: number): boolean;
}
const STEEL = '#b9c1c5',
  ZINC = '#98a3a9',
  DARK = '#3d464c',
  WHITE = '#dde1e1';

/** A cooling unit on its rails, with a fan or two. `long`: length along x. */
function chiller(k: Pen, x: number, y: number, z: number, long: number, c: string) {
  const n = long > 0.13 ? 2 : 1;
  k.box(x, y, z, long * 0.94, 0.008, 0.055, DARK);
  k.box(x, y + 0.008, z, long, 0.06, 0.075, c, { top: ZINC });
  // The dark grille all along, then the fans.
  k.box(x, y + 0.018, z + 0.038, long * 0.86, 0.036, 0.002, DARK);
  for (let i = 0; i < n; i++) {
    const X = x + (n > 1 ? (i - 0.5) * long * 0.5 : 0);
    k.cyl(X, y + 0.068, z, 0.03, 0.027, 0.007, DARK, 6);
  }
}
/** A run of ducts, lifted on blocks: it leaves a case, turns, and dives into the roof. */
function duct(k: Pen, x: number, y: number, z: number, w: number, d: number, side: number) {
  const X = x + (side * w) / 2,
    t = 0.03;
  k.box(x, y + 0.02, z - d / 2, w, t, t, STEEL).box(X, y + 0.02, z, t, t, d + t, STEEL);
  k.box(x - (side * w) / 2, y, z - d / 2, 0.06, 0.072, 0.056, ZINC);
  k.box(X, y, z + d / 2, t + 0.012, 0.022, t + 0.012, ZINC);
}
/** A long rooflight: a kerb, two sloping panes. */
function rooflight(k: Pen, x: number, y: number, z: number, w: number, d: number) {
  k.box(x, y, z, w, 0.018, d, WHITE).hip(x, y + 0.018, z, w - 0.008, 0.018, d - 0.008, '#7fa0b0', 0.25);
}
/** Extractors in a row, each under its hat. */
function hats(k: Pen, x: number, y: number, z: number, n: number) {
  for (let i = 0; i < n; i++) {
    const X = x + (i - (n - 1) / 2) * 0.052;
    k.cyl(X, y, z, 0.0095, 0.0095, 0.034, STEEL, 5).cyl(X, y + 0.034, z, 0.017, 0.006, 0.011, ZINC, 5);
  }
}
/** The box where the stairs come out, and its door. */
function hatch(k: Pen, x: number, y: number, z: number, c: string) {
  k.box(x, y, z, 0.13, 0.15, 0.11, c, { top: ZINC }).box(x, y + 0.15, z, 0.145, 0.01, 0.125, WHITE);
  k.box(x + 0.02, y, z + 0.056, 0.05, 0.115, 0.004, '#59656c').box(
    x - 0.04,
    y + 0.08,
    z + 0.056,
    0.022,
    0.03,
    0.003,
    DARK,
  );
}
/** A water tank on its legs, or a dish that looks at the sky. */
function tank(k: Pen, x: number, y: number, z: number) {
  for (const s of [-1, 1]) k.box(x + s * 0.03, y, z, 0.01, 0.024, 0.07, DARK);
  k.cyl(x, y + 0.024, z, 0.044, 0.044, 0.075, '#a9b3b5', 9).cyl(x, y + 0.099, z, 0.044, 0.008, 0.016, ZINC, 9);
}
function dish(k: Pen, x: number, y: number, z: number, turn: number) {
  k.box(x, y, z, 0.05, 0.006, 0.05, ZINC).box(x, y, z, 0.008, 0.042, 0.008, DARK);
  k.box(x, y + 0.03, z + 0.006, 0.052, 0.046, 0.004, WHITE, { ry: turn }).box(
    x,
    y + 0.052,
    z + 0.02,
    0.005,
    0.005,
    0.028,
    DARK,
    {
      ry: turn,
    },
  );
}
/** Side of a square of the grid on which a roof is measured. */
const STEP = 0.02;
/** A flat roof: its middle, its height, its size, and the squares where something already stands. */
interface Deck {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  nx: number;
  nz: number;
  busy: Uint8Array;
}
/**
 * Flat roofs among what was drawn since corner `from`, in the axes of the plot, with what stands on them or hangs over
 * them. Gardens and pools are left alone. A round top counts for the square inside it.
 */
function decks(k: Pen, from: number, side: number, low = 0.12): Deck[] {
  const { p, n, c, g } = k,
    at = k.place,
    [C, S] = [Math.cos(at.turn), Math.sin(at.turn)],
    X = (i: number) => (p[i] - at.x) * C - (p[i + 2] - at.z) * S,
    Z = (i: number) => (p[i] - at.x) * S + (p[i + 2] - at.z) * C,
    /** Pieces of the same flat top: two halves of a rectangle, or the slices of a disc around its middle. */
    tops = new Map<string, { y: number; x0: number; x1: number; z0: number; z1: number; area: number }>();
  for (let i = from; i < p.length; i += 9) {
    const y = p[i + 1];
    if (n[i + 1] < 0.999 || y - k.floor < low || g[i / 3] > 0 || g[i / 3] < -8.5) continue;
    if (Math.abs(p[i + 4] - y) + Math.abs(p[i + 7] - y) > 1e-4) continue;
    // Grass, water: people walk there, machines do not.
    // Bright red: an awning of thin sheet.
    if (c[i] > Math.max(c[i + 1], c[i + 2]) * 5) continue;
    if (c[i + 1] > Math.max(c[i], c[i + 2]) * 1.12 || c[i + 2] > c[i] * 1.6) continue;
    const xs = [X(i), X(i + 3), X(i + 6)],
      zs = [Z(i), Z(i + 3), Z(i + 6)],
      area = Math.abs((xs[1] - xs[0]) * (zs[2] - zs[0]) - (xs[2] - xs[0]) * (zs[1] - zs[0])) / 2;
    if (area < 0.0015) continue;
    // Halves of a rectangle follow each other and share their first corner; slices share their last.
    const half = [i - 9, i + 9].some(
        (j) => j >= from && j < p.length && p[j] === p[i] && p[j + 2] === p[i + 2] && p[j + 1] === y,
      ),
      o = half ? 0 : 6,
      key = `${half}${y.toFixed(3)} ${p[i + o].toFixed(3)} ${p[i + o + 2].toFixed(3)}`,
      t = tops.get(key) ?? { y, x0: 9, x1: -9, z0: 9, z1: -9, area: 0 };
    t.area += area;
    t.x0 = Math.min(t.x0, ...xs);
    t.x1 = Math.max(t.x1, ...xs);
    t.z0 = Math.min(t.z0, ...zs);
    t.z1 = Math.max(t.z1, ...zs);
    tops.set(key, t);
  }
  const out: Deck[] = [];
  for (const t of tops.values()) {
    let [w, d] = [t.x1 - t.x0, t.z1 - t.z0];
    const full = t.area / (w * d);
    if (full < 0.7) continue;
    if (full < 0.98) [w, d] = [w * 0.7, d * 0.7];
    if (Math.min(w, d) < 0.17 || w * d < 0.05) continue;
    // A canopy over the pavement is no roof.
    if (t.z1 > side / 2 - 0.06 && d < 0.34) continue;
    const nx = Math.floor(w / STEP),
      nz = Math.floor(d / STEP);
    out.push({ x: (t.x0 + t.x1) / 2, y: t.y, z: (t.z0 + t.z1) / 2, w, d, nx, nz, busy: new Uint8Array(nx * nz) });
  }
  if (!out.length) return out;
  const least = Math.min(...out.map((t) => t.y));
  for (let i = from; i < p.length; i += 9) {
    const high = Math.max(p[i + 1], p[i + 4], p[i + 7]);
    if (high < least + 0.004) continue;
    const [a, b, e] = [X(i), X(i + 3), X(i + 6)],
      [q, r, s] = [Z(i), Z(i + 3), Z(i + 6)],
      box = [Math.min(a, b, e), Math.max(a, b, e), Math.min(q, r, s), Math.max(q, r, s)];
    for (const t of out) if (high > t.y + 0.004) fill(t, box[0], box[1], box[2], box[3]);
  }
  for (let i = 0; i < k.trees.length; i += TREES) {
    const x = (k.trees[i] - at.x) * C - (k.trees[i + 2] - at.z) * S,
      z = (k.trees[i] - at.x) * S + (k.trees[i + 2] - at.z) * C;
    for (const t of out) if (k.trees[i + 1] > t.y - 0.05) fill(t, x - 0.07, x + 0.07, z - 0.07, z + 0.07);
  }
  // A roof with another floor on it is no roof.
  return out.filter((t) => t.busy.reduce((n, v) => n + v, 0) < t.busy.length * 0.7);
}
/** Marks a rectangle of a roof as taken. */
function fill(t: Deck, x0: number, x1: number, z0: number, z1: number) {
  const cell = (v: number, mid: number, n: number) => (v - mid) / STEP + n / 2,
    [a, b] = [Math.max(0, Math.floor(cell(x0, t.x, t.nx))), Math.min(t.nx - 1, Math.floor(cell(x1, t.x, t.nx)))],
    [e, f] = [Math.max(0, Math.floor(cell(z0, t.z, t.nz))), Math.min(t.nz - 1, Math.floor(cell(z1, t.z, t.nz)))];
  for (let j = e; j <= f; j++) t.busy.fill(1, j * t.nx + a, Math.max(j * t.nx + a, j * t.nx + b + 1));
}
/** Is this rectangle inside the roof, away from its edge, and free? */
function free(t: Deck, x: number, z: number, w: number, d: number) {
  if (Math.abs(x - t.x) + w / 2 > t.w / 2 - EDGE || Math.abs(z - t.z) + d / 2 > t.d / 2 - EDGE) return false;
  const i0 = Math.floor((x - w / 2 - t.x) / STEP + t.nx / 2),
    i1 = Math.floor((x + w / 2 - t.x) / STEP + t.nx / 2),
    j0 = Math.floor((z - d / 2 - t.z) / STEP + t.nz / 2),
    j1 = Math.floor((z + d / 2 - t.z) / STEP + t.nz / 2);
  for (let j = Math.max(0, j0); j <= Math.min(t.nz - 1, j1); j++)
    for (let i = Math.max(0, i0); i <= Math.min(t.nx - 1, i1); i++) if (t.busy[j * t.nx + i]) return false;
  return true;
}
/** Nobody works right on the edge of a roof. */
const EDGE = 0.04,
  /** Numbers kept for each tree of a drawing. */
  TREES = 7;
/**
 * Lays out what a building needs on its flat roofs, in rows as a fitter would, clear of the edge and of what stands there.
 * `home`: flats need less than offices, and keep their terraces: only the highest roof is used.
 */
export function equip(k: Raw, from: number, home: boolean) {
  // The two widest: what a street sees, without counting every ledge.
  const all = decks(k, from, 1)
      .sort((a, b) => b.w * b.d - a.w * a.d)
      .slice(0, 2),
    high = Math.max(...all.map((t) => t.y));
  for (const t of all) {
    if (home && t.y < high - 0.02) continue;
    furnish(k, t, home);
  }
}
function furnish(k: Pen, t: Deck, home: boolean) {
  const y = t.y - k.floor,
    area = t.w * t.d,
    /** Tries places aligned on a grid of slabs; the first that is free is kept. */
    lay = (w: number, d: number, draw: (x: number, z: number) => void) => {
      for (let i = 0; i < 9; i++) {
        const x = t.x + Math.round((k.rng(-0.5, 0.5) * t.w) / 0.06) * 0.06,
          z = t.z + Math.round((k.rng(-0.5, 0.5) * t.d) / 0.06) * 0.06;
        if (!free(t, x, z, w, d)) continue;
        fill(t, x - w / 2 - 0.01, x + w / 2 + 0.01, z - d / 2 - 0.01, z + d / 2 + 0.01);
        draw(x, z);
        return true;
      }
      return false;
    };
  if (area > 0.12) lay(0.145, 0.125, (x, z) => hatch(k, x, y, z, k.pick(['#c9c4b8', '#b9bec0', '#d6d3ca'])));
  if (!home && area > 0.16 && k.has(0.75)) {
    const w = Math.min(0.3, t.w * 0.4),
      d = Math.min(0.2, t.d * 0.34),
      s = k.has(0.5) ? 1 : -1;
    lay(w + 0.07, d + 0.07, (x, z) => duct(k, x, y, z, w, d, s));
  }
  // Cooling units stand in line, all alike.
  const long = !home && area > 0.2 && k.has(0.6) ? 0.17 : 0.1,
    paint = k.pick([WHITE, '#c5ccce', '#b7bdb9']),
    n = Math.min(area > 0.7 ? 7 : 3, 1 + Math.floor(area * (home ? 3 : 4)));
  for (let i = 0; i < n; i++) lay(long, 0.08, (x, z) => chiller(k, x, y, z, long, paint));
  if (!home && k.has(0.3)) lay(0.17, 0.09, (x, z) => rooflight(k, x, y, z, 0.17, 0.09));
  if (k.has(0.6)) lay(0.1, 0.04, (x, z) => hats(k, x, y, z, 2));
  if (area > 0.12 && k.has(home ? 0.35 : 0.18)) lay(0.09, 0.09, (x, z) => tank(k, x, y, z));
  if (k.has(0.22)) lay(0.055, 0.055, (x, z) => dish(k, x, y, z, k.rng(-0.6, 0.6)));
}
/** Large shops and offices, and public buildings with desks, wards or workshops under a flat roof. Monuments keep the roof their builders gave them. */
const SERVED = new Set(
  'com off police clinic nursery school hospital univ prison courthouse depot mall recycler chipworks gasplant coal steelworks refinery fusion fission arms carworks biogas gasworks sewer hydro cinema pool rescue airbase airport intl mine quarry station bus culture navy port'.split(
    ' ',
  ),
);
/** The same for a public building of `n` cells, just drawn whole around the middle of its plot. */
export function outfit(k: Kit, type: string, n: number) {
  if (!SERVED.has(type)) return;
  const pen: Pen = {
    p: k.p,
    n: k.n,
    c: k.c,
    g: k.g,
    trees: k.trees,
    floor: 0,
    place: { x: 0, z: 0, turn: 0 },
    box: (x, y, z, w, h, d, c, o) => {
      k.box(x, y, z, w, h, d, c, 0, o?.ry);
      return pen;
    },
    cyl: (x, y, z, r0, r1, h, c, sides) => {
      k.cyl(x, y, z, r0, r1, h, c, sides);
      return pen;
    },
    hip: (x, y, z, w, h, d, c, t) => {
      k.hip(x, y, z, w, h, d, c, t);
      return pen;
    },
    rng: (a, b) => a + (b - a) * k.rnd(),
    pick: (l) => l[Math.floor(k.rnd() * l.length)],
    has: (p) => k.rnd() < p,
  };
  // Low roofs are those of huts, porches and the way down to a car park.
  for (const t of decks(pen, 0, n, 0.3)) furnish(pen, t, false);
}
