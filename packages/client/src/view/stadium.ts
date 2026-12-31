/**
 * The stadium: rows of seats around the grass, a street of gates outside, a roof that hangs over the crowd. The bowl is one
 * curve pushed outwards row after row, so that whoever comes to a match finds a real seat: see `berth`.
 * Local coordinates, street towards +z.
 */
import * as T from 'three';
import type { Plot } from './estates.ts';
import { type Cover, type P2, type P3, rod, sheet, skin, slab } from './forge.ts';
import { letters } from './venues.ts';
import { ladder } from './waterworks.ts';

/** What changes from the ground of older games, four cells a side, to a real one: a pitch of ninety metres by sixty-three. */
interface Size {
  /** Middle and half sizes of the grass one plays on. */
  field: { x: number; z: number; w: number; d: number };
  /** Half sizes of the curve at the foot of the stands, and how square it is: 2 an ellipse, more is boxier. */
  curve: readonly [number, number, number];
  rows: number;
  cols: number;
  /** The outer wall, counted from the foot. */
  wall: number;
  /** Penalty area and goal area, how deep and how wide by half; the spot; the circle; half a goal, its height, its net. */
  box: readonly [number, number];
  six: readonly [number, number];
  spot: number;
  round: number;
  goal: readonly [number, number, number];
  /** Seconds between two passes, and players on the grass. */
  pace: number;
  team: number;
  /** Lamp posts: where, and how high. */
  mast: readonly [number, number, number];
}
const CLOSE: Size = {
    field: { x: 0, z: -0.1, w: 0.88, d: 0.51 },
    curve: [1.04, 0.66, 3.6],
    rows: 10,
    cols: 160,
    wall: 0.64,
    box: [0.27, 0.31],
    six: [0.1, 0.15],
    spot: 0.18,
    round: 0.15,
    goal: [0.105, 0.09, 0.05],
    pace: 2.4,
    team: 14,
    mast: [1.74, 1.34, 1.42],
  },
  REAL: Size = {
    field: { x: 0, z: -0.95, w: 3.215, d: 2.25 },
    curve: [3.36, 2.46, 12],
    rows: 9,
    cols: 320,
    wall: 0.53,
    box: [1.18, 1.44],
    six: [0.393, 0.654],
    spot: 0.786,
    round: 0.654,
    goal: [0.261, 0.174, 0.12],
    pace: 6,
    team: 22,
    mast: [3.86, 2.95, 2.3],
  };
/** A row of seats: how deep, how much higher than the one in front. */
const TREAD = 0.058,
  RISE = 0.046,
  FOOT = 0.075,
  /** Height of the outer wall, and half the width of the passage under the front stand. */
  TOP = 0.6,
  GAP = 0.1;
/** Height of a row. */
const level = (t: number) => FOOT + t * RISE;
/** Stairs between two blocks of seats. */
const aisle = (j: number) => j % 16 === 8;
interface Seat {
  x: number;
  y: number;
  z: number;
  a: number;
}

/** One ground, with its curve measured once and for all. */
class Ground {
  private curve: { x: number; z: number; nx: number; nz: number; s: number }[] = [];
  private round: number;
  private half: number;
  private order: Seat[] | undefined;
  constructor(readonly size: Size) {
    const [RX, RZ, SQUARE] = size.curve;
    let s = 0;
    for (let i = 0; i <= FINE; i++) {
      const a = (i / FINE) * Math.PI * 2,
        [c, q] = [Math.cos(a), Math.sin(a)],
        r = (Math.abs(c / RX) ** SQUARE + Math.abs(q / RZ) ** SQUARE) ** (-1 / SQUARE),
        [x, z] = [c * r, q * r],
        gx = (Math.sign(x) * Math.abs(x / RX) ** (SQUARE - 1)) / RX,
        gz = (Math.sign(z) * Math.abs(z / RZ) ** (SQUARE - 1)) / RZ,
        l = Math.hypot(gx, gz),
        p = { x, z, nx: gx / l, nz: gz / l, s: 0 },
        o = this.curve[i - 1];
      // Lengths are measured halfway up the stands: seats are then about as wide in every row.
      if (o) s += Math.hypot(p.x + p.nx * 0.3 - o.x - o.nx * 0.3, p.z + p.nz * 0.3 - o.z - o.nz * 0.3);
      p.s = s;
      this.curve.push(p);
    }
    this.round = s;
    this.half = GAP / s;
  }
  /** A point `out` cells behind the foot of the stands. `u`: 0 to 1 all the way round, from +x towards the street. */
  bowl(u: number, out: number): { x: number; z: number; nx: number; nz: number } {
    const s = (((u % 1) + 1) % 1) * this.round;
    let [a, b] = [0, FINE];
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (this.curve[m].s <= s) a = m;
      else b = m;
    }
    const [p, q] = [this.curve[a], this.curve[b]],
      f = (s - p.s) / (q.s - p.s || 1),
      mix = (k: 'x' | 'z' | 'nx' | 'nz') => p[k] + (q[k] - p[k]) * f,
      [nx, nz] = [mix('nx'), mix('nz')];
    return { x: mix('x') + nx * out, z: this.size.field.z + mix('z') + nz * out, nx, nz };
  }
  /** The stands are cut in the middle of the front, for the passage: from one side of it to the other, all the way round. */
  at(j: number) {
    return 0.25 + this.half + ((1 - this.half * 2) * j) / this.size.cols;
  }
  /** Seats in the order they fill: the middle of both long sides first, a little up from the grass. */
  seats() {
    if (this.order) return this.order;
    const l: (Seat & { rank: number })[] = [];
    for (let j = 0; j < this.size.cols; j++) {
      if (aisle(j)) continue;
      const u = this.at(j + 0.5),
        side = Math.abs((((u % 1) + 1) % 0.5) - 0.25);
      for (let t = 0; t < this.size.rows; t++) {
        const p = this.bowl(u, t * TREAD + 0.02);
        l.push({ x: p.x, z: p.z, y: level(t), a: Math.atan2(-p.nx, -p.nz), rank: side * 4 + Math.abs(t - 3) * 0.09 });
      }
    }
    return (this.order = l.sort((a, b) => a.rank - b.rank || a.x - b.x));
  }
}
const FINE = 2880,
  grounds: (Ground | undefined)[] = [];
/** The ground of a stadium of `n` cells a side. */
export function groundOf(n: number): Ground {
  const i = n >= 8 ? 1 : 0;
  return (grounds[i] ??= new Ground(i ? REAL : CLOSE));
}
/** Seat number `i` of the people who come to watch, or null when it is full. `from`: nobody further left than this. */
export function berth(n: number, i: number, from = -9) {
  const order = groundOf(n).seats();
  if (from < -8) return order[i] ?? null;
  for (const s of order) if (s.x > from && i-- === 0) return s;
  return null;
}
/** Those who work on match days: the bench of the coaches, then the people along the way in. */
export function stewards(n: number): readonly (readonly [number, number, number])[] {
  const { field: F, curve, wall } = groundOf(n).size,
    bench = F.z + F.d + 0.04,
    gate = F.z + curve[1] + wall;
  return [
    [-0.32, bench, Math.PI],
    [0.32, bench, Math.PI],
    [0.2, bench - 0.01, Math.PI],
    [-0.2, bench - 0.01, Math.PI],
    [0.42, gate + 0.37, Math.PI],
    [-0.42, gate + 0.37, Math.PI],
    [0.16, gate + 0.12, -0.6],
    [-0.16, gate + 0.12, 0.6],
  ];
}

/** Colours of the clubs: seats, flags and shirts. The visitors come in white, the keepers in yellow and in black. */
const CLUBS = ['#c4302b', '#2a6f97', '#2f7d57', '#7a4a9c', '#d9952b'];
type Tint = [number, number, number];
const tint = (c: string): Tint => {
  const o = new T.Color(c).getHSL({ h: 0, s: 0, l: 0 }, T.SRGBColorSpace);
  return [o.h, o.s, o.l];
};
const KITS = CLUBS.map((c) => [tint(c), tint('#1d2630')] as const),
  AWAY = [tint('#f1f3f4'), tint('#6b7780')] as const,
  KEEPERS = [[tint('#e8c02e'), tint('#24272b')] as const, [tint('#3b4046'), tint('#3b4046')] as const];
/** Shirt and trousers of player `i`: one team out of two, keepers first. `v`: variant of the stadium. */
export const kitOf = (i: number, v: number) => (i < 2 ? KEEPERS[i] : i % 2 ? AWAY : KITS[v % KITS.length]);

const CONCRETE = '#d9d6cc',
  PALE = '#e6e9e8',
  DARK = '#39434b',
  STEEL = '#8b989f',
  LINE = '#f7f8f4',
  BOARDS = ['#2a62b0', '#f4f1e8', '#d8433b', '#e8a321', '#2f7d57', '#f4f1e8'];

export function stadium(p: Plot) {
  const { k, v } = p,
    real = p.L >= 4,
    G = groundOf(p.L * 2),
    { field: FIELD, rows: ROWS, cols: COLS, wall: WALL, curve: C, box: BOX, six: SIX } = G.size,
    [RX, RZ] = C,
    at = (j: number) => G.at(j),
    bowl = (u: number, out: number) => G.bowl(u, out),
    club = CLUBS[v % CLUBS.length],
    [mx, mz] = [FIELD.x, FIELD.z],
    P = (j: number, out: number, y: number): P3 => {
      const q = bowl(at(j), out);
      return [q.x, y, q.z];
    },
    /** `shut`: 1 to run over the passage as well. A band between two lines that run around the grass. From outside to inside, or upwards: its face is the one seen. */
    band = (o0: number, y0: number, o1: number, y1: number, cover: (j: number) => Cover, shut = 0) =>
      skin(
        k,
        [
          Array.from({ length: COLS + 1 + shut }, (_, j) => P(j > COLS ? 0 : j, o0, y0)),
          Array.from({ length: COLS + 1 + shut }, (_, j) => P(j > COLS ? 0 : j, o1, y1)),
        ],
        (_, j) => cover(j),
      ),
    all =
      (c: string, glow = 0) =>
      (): Cover =>
        glow ? [c, glow] : c;
  p.ground('#cfcdc4');

  // --- Grass ---
  sheet(
    k,
    Array.from({ length: COLS }, (_, i) => bowl(i / COLS, -0.004)).map((q): P2 => [q.x, q.z]),
    0.02,
    0.0025,
    '#7ba454',
  );
  // Mown in bands, as wide as two runs of the machine.
  const bands = real ? 18 : 12,
    lawn = FIELD.w * 2 + 0.08;
  for (let i = 0; i < bands; i++)
    k.box(
      mx - lawn / 2 + (i + 0.5) * (lawn / bands),
      0.0215,
      mz,
      lawn / bands,
      0.004,
      FIELD.d * 2 + 0.08,
      i % 2 ? '#74a84c' : '#83b557',
      -7,
    );
  const line = (x: number, z: number, w: number, d: number) => k.box(mx + x, 0.0257, mz + z, w, 0.0008, d, LINE),
    arc = (x: number, z: number, r: number, from = 0, len = Math.PI * 2) =>
      k.add(
        new T.RingGeometry(r - 0.004, r + 0.004, 40, 1, from, len)
          .rotateX(-Math.PI / 2)
          .translate(mx + x, 0.0268, mz + z),
        LINE,
      );
  const [W, D] = [FIELD.w, FIELD.d];
  line(0, 0, 0.007, D * 2);
  arc(0, 0, G.size.round);
  k.cyl(mx, 0.0258, mz, 0.008, 0.008, 0.001, LINE, 12);
  for (const s of [-1, 1]) {
    line(0, s * D, W * 2 + 0.007, 0.007);
    line(s * W, 0, 0.007, D * 2);
    // Penalty area, goal area, spot and arc.
    line(s * (W - BOX[0]), 0, 0.007, BOX[1] * 2);
    line(s * (W - SIX[0]), 0, 0.007, SIX[1] * 2);
    for (const e of [-1, 1]) {
      line(s * (W - BOX[0] / 2), e * BOX[1], BOX[0], 0.007);
      line(s * (W - SIX[0] / 2), e * SIX[1], SIX[0], 0.007);
      rod(k, [mx + s * W, 0.025, mz + e * D], [mx + s * W, 0.09, mz + e * D], 0.0018, '#f4f1e8', 0.0018, 5);
      k.box(mx + s * W - s * 0.012, 0.074, mz + e * D, 0.022, 0.015, 0.0015, club);
    }
    k.cyl(mx + s * (W - G.size.spot), 0.0258, mz, 0.006, 0.006, 0.001, LINE, 10);
    // The part of the circle around the spot that leaves the penalty area.
    const open = Math.acos((BOX[0] - G.size.spot) / G.size.round);
    arc(s * (W - G.size.spot), 0, G.size.round, s > 0 ? Math.PI - open : -open, open * 2);
    // Goal: posts, crossbar, and a net that hangs behind.
    const X = mx + s * W,
      [g, h, deep] = G.size.goal;
    for (const e of [-1, 1]) {
      rod(k, [X, 0.024, mz + e * g], [X, 0.024 + h, mz + e * g], 0.0036, '#ffffff', 0.0036, 8);
      rod(k, [X, 0.024 + h, mz + e * g], [X + s * deep, 0.026, mz + e * g], 0.0014, '#e6e9e8', 0.0014, 5);
    }
    rod(k, [X, 0.024 + h, mz - g], [X, 0.024 + h, mz + g], 0.0036, '#ffffff', 0.0036, 8);
    for (let i = 1; i < 10; i++) {
      const z = mz - g + (i * g) / 5;
      rod(k, [X, 0.024 + h, z], [X + s * deep, 0.026, z], 0.0008, '#f4f5f5', 0.0008, 3);
    }
    for (let i = 1; i < 5; i++) {
      const [x, y] = [X + (s * deep * i) / 5, 0.024 + h - ((h - 0.002) * i) / 5];
      rod(k, [x, y, mz - g], [x, y, mz + g], 0.0008, '#f4f5f5', 0.0008, 3);
    }
    // Boards of those who pay for the shirts, along the far side and behind the goals.
    const ends = Math.floor((D * 1.5) / 0.19);
    for (let i = 0; i < ends; i++)
      k.box(
        mx + s * (W + 0.07),
        0.022,
        mz + (i - (ends - 1) / 2) * 0.19,
        0.006,
        0.036,
        0.18,
        BOARDS[(i + (s > 0 ? 3 : 0)) % 6],
        0.12,
      );
    // A bench under its shelter on each side of the way in.
    const B = s * 0.32,
      Q = mz + D + 0.102;
    k.box(B, 0.022, Q, 0.22, 0.008, 0.05, CONCRETE).box(B, 0.045, Q + 0.005, 0.2, 0.006, 0.022, club);
    for (const e of [-1, 1]) k.box(B + e * 0.108, 0.03, Q, 0.004, 0.075, 0.046, '#a9c3cc');
    k.box(B, 0.03, Q + 0.023, 0.22, 0.078, 0.004, '#a9c3cc').box(B, 0.105, Q - 0.004, 0.226, 0.006, 0.058, PALE);
  }
  const along = Math.floor((W * 1.95) / 0.19);
  for (let i = 0; i < along; i++)
    k.box(mx + (i - (along - 1) / 2) * 0.19, 0.022, mz - D - 0.055, 0.18, 0.036, 0.006, BOARDS[i % 6], 0.12);

  // --- Stands ---
  band(0, FOOT + 0.028, -0.012, FOOT + 0.028, all(CONCRETE));
  band(-0.012, FOOT + 0.028, -0.012, 0.02, all(club));
  band(0.0005, FOOT, 0.0005, FOOT + 0.028, all(CONCRETE));
  band(WALL, level(ROWS - 1), (ROWS - 1) * TREAD, level(ROWS - 1), all(CONCRETE));
  for (let t = 0; t < ROWS; t++) {
    const [o, y] = [t * TREAD, level(t)];
    if (t < ROWS - 1) {
      band(o + TREAD, y, o, y, all(CONCRETE));
      band(o + TREAD, y + RISE, o + TREAD, y, all('#c9c5b9'));
      // One more step in the stairs, and its white nose.
      band(o + TREAD, y + RISE / 2, o + TREAD * 0.55, y + RISE / 2, (j) => (aisle(j) ? '#f1eee4' : null));
      band(o + TREAD * 0.55, y + RISE / 2, o + TREAD * 0.55, y, (j) => (aisle(j) ? '#bdb8aa' : null));
    }
    // Seats: what one sits on and what one leans against. Two shades, because no two of them have seen the same sun.
    const seat = (j: number): Cover => (aisle(j) ? null : (j * 7 + t * 3) % 5 === 0 ? shade(club) : club);
    band(o + 0.046, y + 0.022, o + 0.026, y + 0.022, seat);
    band(o + 0.026, y + 0.022, o + 0.026, y + 0.012, seat);
    band(o + 0.049, y + 0.047, o + 0.046, y + 0.022, seat);
    band(o + 0.05, y + 0.012, o + 0.049, y + 0.047, seat);
  }
  // Ends of the rows and sides of the steps: every solid is closed, or the plan cut by `walls.ts` leaks out of it.
  for (let j = 0; j <= COLS; j++) {
    const [was, is] = [j > 0 && !aisle(j - 1), j < COLS && !aisle(j)];
    if (was === is) continue;
    /** Bottom and top of a side, as distances from the foot of the row and heights. `ahead`: what it closes comes after. */
    const side = (o: number, y: number, low: P2, high: P2, h: P2, c: string, ahead: boolean) => {
      const l = [low.map((d) => P(j, o + d, y + h[0])), high.map((d) => P(j, o + d, y + h[1]))];
      skin(k, ahead ? l : l.reverse(), () => c);
    };
    for (let t = 0; t < ROWS; t++) {
      const [o, y] = [t * TREAD, level(t)];
      side(o, y, [0.026, 0.05], [0.026, 0.0497], [0.012, 0.022], club, is);
      side(o, y, [0.046, 0.0497], [0.0489, 0.049], [0.022, 0.047], club, is);
      if (t < ROWS - 1 && j > 0 && j < COLS)
        side(o, y, [TREAD * 0.55, TREAD], [TREAD * 0.55, TREAD], [0, RISE / 2], '#bdb8aa', was);
    }
  }
  for (let j = 0; j < COLS; j++) {
    if (!aisle(j)) continue;
    // Out to the bars and the toilets, halfway up.
    const q = bowl(at(j + 0.5), 5 * TREAD);
    p.put(q.x, q.z, Math.atan2(-q.nx, -q.nz), () => {
      k.box(0, level(4), -0.03, 0.084, 0.125, 0.09, CONCRETE).box(
        0,
        level(4) + 0.001,
        0.0155,
        0.058,
        0.105,
        0.002,
        '#1d2327',
      );
      k.box(0, level(4) + 0.11, 0.0165, 0.03, 0.01, 0.002, '#7fe0a0', 0.8);
    });
  }
  // The passage through the front stand: its two walls follow the steps.
  for (const s of [-1, 1]) {
    const l: P2[] = [[mz + RZ, 0.02]];
    for (let t = 0; t < ROWS; t++) {
      const o = mz + RZ + t * TREAD;
      l.push([o, level(t) + 0.04], [o + TREAD, level(t) + 0.04]);
    }
    l.push([mz + RZ + WALL, level(ROWS - 1) + 0.04], [mz + RZ + WALL, 0.02]);
    slab(k, l, 0.016, CONCRETE, s * (GAP + 0.002), 0);
    // The stand ends there, inside that wall: without this face the passage would count as solid. See `walls.ts`.
    const cut: P2[] = [
      [-0.012, FOOT + 0.028],
      [0, FOOT + 0.028],
    ];
    for (let t = 0; t < ROWS; t++) cut.push([t * TREAD, level(t)], [t < ROWS - 1 ? (t + 1) * TREAD : WALL, level(t)]);
    const end = [
      cut.map(([o]): P3 => [s * GAP, 0.02, mz + RZ + o]),
      cut.map(([o, y]): P3 => [s * GAP, y, mz + RZ + o]),
    ];
    skin(k, s < 0 ? end : end.reverse(), () => CONCRETE);
  }

  // --- Outside ---
  // Gates and windows at street level, a ledge, panels above with the colours of the club, a coping.
  band(WALL, 0.02, WALL, 0.2, (j) => (j % 4 === 0 ? PALE : j % 8 < 4 ? ['#4d6b7a', 0.35] : ['#2b343b', 0.05]));
  band(WALL, 0.2, WALL + 0.024, 0.2, all('#b9b6ac'));
  band(WALL + 0.024, 0.2, WALL + 0.024, 0.222, all(CONCRETE));
  band(WALL + 0.024, 0.222, WALL, 0.222, all(CONCRETE));
  band(WALL, 0.222, WALL, 0.5, (j) => (j % 4 === 0 ? '#c3c9ca' : PALE));
  band(WALL, 0.5, WALL, TOP - 0.014, all(club));
  band(WALL, TOP - 0.014, WALL + 0.012, TOP - 0.014, all('#b9b6ac'));
  band(WALL + 0.012, TOP - 0.014, WALL + 0.012, TOP, all(CONCRETE));
  band(WALL + 0.012, TOP, WALL - 0.02, TOP, all(CONCRETE));
  band(WALL - 0.02, TOP, WALL - 0.02, level(ROWS - 1), all('#c9c5b9'));
  for (let j = 2; j < COLS; j += 4) {
    const q = bowl(at(j), WALL + 0.012);
    k.box(q.x, 0.02, q.z, 0.05, TOP - 0.03, 0.016, '#f1f2ef', 0, Math.atan2(-q.nz, q.nx));
  }
  // The way in: a tall frame with the name on it.
  const Z = mz + RZ + WALL;
  for (const s of [-1, 1]) k.box(s * 0.15, 0.02, Z - 0.01, 0.09, 0.66, 0.13, '#f1f2ef');
  k.box(0, 0.3, Z - 0.02, 0.24, 0.38, 0.1, club).box(0, 0.292, Z - 0.02, 0.21, 0.008, 0.1, '#fff1cf', 0.7);
  k.box(0, 0.68, Z - 0.01, 0.42, 0.016, 0.15, '#f1f2ef').box(0, 0.44, Z + 0.04, 0.34, 0.09, 0.04, DARK);
  letters(k, 'ARENA', 0, 0.459, Z + 0.061, 0.052, '#fff3d0', 1);

  // --- Roof ---
  const whole = v % 2 === 1,
    /** Covered from end to end, or on the two long sides only. */
    under = (j: number) => whole || Math.abs(bowl(at(j + 0.5), 0).nz) > 0.93,
    [low, high, lip] = [0.77, 0.88, 0.11],
    slope = (o: number) => high - ((high - low) * (o - lip)) / (WALL + 0.05 - lip),
    top = (o0: number, o1: number, c: string, glow = 0) =>
      band(
        o0,
        slope(o0),
        o1,
        slope(o1),
        (j) => (under(j) ? (glow ? [c, glow] : j % 4 === 0 ? '#c6cdcf' : c) : null),
        1,
      ),
    thick = 0.02;
  top(WALL + 0.05, 0.27, '#e3e8e9');
  // Clear sheets near the edge: the grass needs its share of the sun.
  top(0.27, lip, '#bcd8de', 0.06);
  band(lip, high - thick, WALL + 0.05, low - thick, (j) => (under(j) ? '#aeb7ba' : null), 1);
  band(WALL + 0.05, low - thick, WALL + 0.05, low, (j) => (under(j) ? club : null), 1);
  band(lip, high, lip, high - thick, (j) => (under(j) ? (j % 4 === 2 ? ['#fff6dc', 1] : '#8b989f') : null), 1);
  for (let j = 0; j <= COLS; j++) {
    const [a, b] = [under(j - 1), under(j)];
    // The end of the sheet, closed on both sides.
    if (a !== b) {
      const e: P3[][] = [
        [P(j, WALL + 0.05, low), P(j, lip, high)],
        [P(j, WALL + 0.05, low - thick), P(j, lip, high - thick)],
      ];
      skin(k, e, () => '#c6cdcf');
      skin(k, [e[1], e[0]], () => '#c6cdcf');
    }
    if (j % 8 || !(a || b)) continue;
    // A mast behind the wall, an arm that carries the sheet, a stay that keeps the arm up.
    const foot = P(j, WALL - 0.004, TOP),
      head = P(j, WALL + 0.03, 0.98),
      hold = P(j, WALL + 0.02, low - thick);
    rod(k, foot, hold, 0.009, STEEL, 0.009, 8);
    rod(k, hold, head, 0.008, STEEL, 0.005, 8);
    rod(k, head, P(j, 0.26, slope(0.26) + 0.004), 0.0035, '#eef0ee', 0.0035, 6);
    rod(k, head, P(j, WALL + 0.05, low), 0.0035, '#eef0ee', 0.0035, 6);
    rod(k, P(j, WALL - 0.004, 0.66), P(j, 0.2, slope(0.2) - thick - 0.004), 0.006, STEEL, 0.005, 6);
  }
  // The score, where both sides can read it.
  const far = whole ? RX + 0.13 : RX + WALL - 0.03,
    y = whole ? 0.66 : TOP + 0.03;
  p.put(-far, mz, Math.PI / 2, () => {
    k.box(0, y, 0, 0.5, 0.17, 0.03, DARK).box(0, y + 0.012, 0.016, 0.47, 0.146, 0.002, '#10181d');
    letters(k, '2 - 1', 0, y + 0.05, 0.018, 0.07, '#ffd76a', 1);
    for (const s of [-1, 1])
      if (whole) rod(k, [s * 0.18, y + 0.17, 0], [s * 0.18, high - thick, 0], 0.005, STEEL, 0.005, 6);
      else k.box(s * 0.18, TOP - 0.1, 0, 0.018, 0.14, 0.02, STEEL);
  });
  if (!whole)
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const [mX, mZ, tall] = G.size.mast,
          [x, z] = [sx * mX, mz + sz * mZ];
        k.cyl(x, 0.02, z, 0.05, 0.05, 0.03, CONCRETE, 14);
        rod(k, [x, 0.05, z], [x, tall, z], 0.022, '#c9d0d2', 0.012, 12);
        ladder(k, x + sx * 0.02, z, 0.1, tall - 0.06, sx > 0 ? Math.PI / 2 : -Math.PI / 2);
        p.put(x, z, Math.atan2(-x, mz - z), () => {
          const lift = tall - 1.42;
          k.box(0, 1.36 + lift, 0.02, 0.32, 0.2, 0.012, STEEL).box(0, 1.352 + lift, 0.04, 0.34, 0.006, 0.05, DARK);
          for (let r = 0; r < 3; r++)
            for (let i = 0; i < 5; i++)
              k.box(-0.124 + i * 0.062, 1.374 + lift + r * 0.06, 0.036, 0.05, 0.048, 0.022, DARK).box(
                -0.124 + i * 0.062,
                1.378 + lift + r * 0.06,
                0.0475,
                0.042,
                0.04,
                0.002,
                '#fffbe0',
                1,
              );
        });
      }

  // --- The square in front ---
  p.flat(0, (Z + p.L) / 2, 0.34, p.L - Z, '#e4ddcc', 1);
  k.box(0, 0.021, (mz + D + Z) / 2 + 0.03, GAP * 2 - 0.02, 0.003, Z - mz - D - 0.06, '#bdb8aa');
  for (const s of [-1, 1]) {
    // Tickets on both sides, trees between the bays and the wall.
    const x = s * 0.42,
      T0 = Z + 0.25;
    k.box(x, 0.02, T0, 0.15, 0.13, 0.09, club).box(x, 0.07, T0 + 0.0455, 0.1, 0.05, 0.003, '#cfe6ea', 0.6);
    k.box(x, 0.062, T0 + 0.053, 0.12, 0.006, 0.02, PALE).box(x, 0.15, T0 + 0.01, 0.18, 0.012, 0.13, PALE);
    const parks = s === (v % 2 ? 1 : -1);
    if (real) {
      // Room for two hundred cars would take a district: supporters come by bus, and a few find a place here.
      const deep = p.L - Z;
      if (parks) p.park(s * 2.2, p.L - 0.65, 3.1, 1.1);
      else {
        p.flat(s * 2.2, p.L - 0.75, 3.1, deep - 0.75, '#8dbb62', 1);
        for (let i = 0; i < 6; i++) {
          k.tree(s * (0.95 + i * 0.5), p.L - (i % 2 ? 0.45 : 1.05), 0.95, '#6fae55');
          if (i < 5) k.bench(s * (1.2 + i * 0.5), p.L - 0.75, s > 0 ? -Math.PI / 2 : Math.PI / 2);
        }
        k.hedge(s * 2.2, p.L - 0.12, 3, 0.05, 0.05, '#5f9f4f');
      }
      for (let i = 0; i < 6; i++) k.tree(s * (0.8 + i * 0.52), Z + 0.3, 0.85, '#5f9f4f');
      for (const q of [0.24, 1.2, 2.2, 3.2]) p.lamp(s * q, q < 1 ? p.L - 0.5 : Z + 0.42, 0.5);
      continue;
    }
    // Cars on the side of the lane, see `Plot.open`; a lawn with benches where one waits for friends on the other.
    if (parks) p.park(s * 1.22, 1.79, 1.24, 0.34);
    else {
      for (const q of [0.94, 1.52]) {
        p.flat(s * q, 1.76, 0.5, 0.3, '#8dbb62', 1);
        k.hedge(s * q, 1.87, 0.44, 0.05, 0.05, '#5f9f4f').tree(s * q, 1.74, 0.9, '#6fae55');
      }
      for (const q of [0.6, 1.23]) k.bench(s * q, 1.76, s > 0 ? -Math.PI / 2 : Math.PI / 2);
    }
    // Close to the wall on the side of the cars: their lane runs in front.
    for (const q of [0.72, 1.12, 1.52]) k.tree(s * q, parks ? 1.33 : 1.42, 0.8, '#5f9f4f');
    p.lamp(s * 0.24, 1.6, 0.5).lamp(s * 1.2, parks ? 1.35 : 1.5, 0.5);
  }
}
/** The same colour, left longer in the sun. */
function shade(c: string) {
  return `#${new T.Color(c).lerp(new T.Color('#ffffff'), 0.16).getHexString()}`;
}
