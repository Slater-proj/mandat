/**
 * What makes a stone front: framed windows, cornices, quoins, dormers, roofs that go all the way up to their ridge,
 * chimneys, clocks. Everything is given on a wall (see `flat` in carve.ts) or around a centre, in cells: 14 m each.
 */
import { Carver, flat, type P2, type P3, type Paint, rect, ring, type Wall } from './carve.ts';
import type { Kit } from './models.ts';

/** Top of a window: bare lintel, moulding, triangle, or round arch. */
export type Head = 'plain' | 'cap' | 'gable' | 'arch';
const PANE = '#48607a';

/** Side of a console, from its top down: how far down, how far out. */
const SCROLL: readonly P2[] = [
  [0, 1],
  [0.15, 1],
  [0.17, 0.93],
  [0.25, 0.96],
  [0.34, 0.92],
  [0.42, 0.8],
  [0.54, 0.58],
  [0.66, 0.42],
  [0.76, 0.34],
  [0.84, 0.36],
  [0.92, 0.31],
  [1, 0],
];
/** A turned post, from its foot up: how thick, how high. */
const BALUSTER: readonly P2[] = [
  [0.0062, 0],
  [0.0044, 0.08],
  [0.0066, 0.3],
  [0.0034, 0.66],
  [0.003, 0.84],
  [0.0058, 1],
];
export class Mason extends Carver {
  constructor(
    k: Kit,
    public wall: Paint,
    public trim: Paint,
    public roof: Paint,
  ) {
    super(k);
  }
  /** A flat moulding along a wall, from `u0` to `u1`, standing `t` out of it. */
  band(on: Wall, u0: number, u1: number, y: number, h: number, t: number, c = this.trim, out = 0) {
    return this.plate(
      on,
      [
        [u0, y],
        [u1, y],
        [u1, y + h],
        [u0, y + h],
      ],
      t,
      c,
      0,
      out,
    );
  }
  /** Mouldings all around a block, each step wider than the one below. */
  cornice(x: number, z: number, w: number, d: number, y: number, h: number, out: number, c = this.trim) {
    for (const [a, b] of [
      [0, 0.45],
      [0.4, 0.75],
      [0.7, 1],
    ])
      this.rise(rect(w + out * 2 * b, d + out * 2 * b, x, z), y + h * a, y + h * (a + 0.34), c).lid(
        [...rect(w + out * 2 * b, d + out * 2 * b, x, z)].reverse(),
        y + h * a,
        c,
      );
    return this;
  }
  /** Glass that carries its own place, 0 to 1 each way: rooms and lamps show behind it (see real.ts). */
  pane(on: Wall, u: number, y: number, w: number, h: number, out = 0.004) {
    const { k } = this,
      from = k.w.length;
    this.face(
      [on(u - w / 2, y, out), on(u + w / 2, y, out), on(u + w / 2, y + h, out), on(u - w / 2, y + h, out)],
      PANE,
      {
        glow: k.rnd() < 0.62 ? 0.55 + k.rnd() * 0.45 : 0.04,
        kind: 1,
        uv: [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
      },
    );
    for (let i = from + 2; i < k.w.length; i += 3) k.w[i] = -1 - w / h;
    return this;
  }
  /** A window in its frame of stone, with a sill that throws the rain off the wall. */
  window(on: Wall, u: number, y: number, w: number, h: number, head: Head = 'cap', out = 0) {
    const t = Math.min(0.02, w * 0.2),
      e = 0.012;
    if (head === 'arch') {
      const r = w / 2;
      this.pane(on, u, y, w, h - r, out + 0.004);
      this.arch(on, u, y + h - r, w, r, '#54656f', { out: out + 0.004, glow: 0.5 }).hood(
        (a, b, o) => on(a, b, o + out),
        u,
        y,
        w,
        h,
        t,
        this.trim,
        { out: e },
      );
      // Keystone.
      this.band(on, u - t * 0.55, u + t * 0.55, y + h - t * 0.2, t * 1.7, e * 1.8, this.trim, out);
    } else {
      this.pane(on, u, y, w, h, out + 0.004);
      for (const s of [-1, 1])
        this.band(on, u + s * (w / 2 + t / 2) - t / 2, u + s * (w / 2 + t / 2) + t / 2, y, h, e, this.trim, out);
      this.band(on, u - w / 2 - t, u + w / 2 + t, y + h, t, e, this.trim, out);
      if (head !== 'plain')
        this.band(on, u - w / 2 - t * 1.6, u + w / 2 + t * 1.6, y + h + t, t * 0.6, e * 2.2, this.trim, out);
      if (head === 'gable')
        this.plate(
          on,
          [
            [u - w / 2 - t * 1.6, y + h + t * 1.6],
            [u + w / 2 + t * 1.6, y + h + t * 1.6],
            [u, y + h + t * 1.6 + w * 0.36],
          ],
          e * 1.8,
          this.trim,
          0,
          out,
        );
    }
    return this.band(on, u - w / 2 - t * 1.4, u + w / 2 + t * 1.4, y - t * 0.7, t * 0.7, e * 2, this.trim, out);
  }
  /** `n` windows spread over a wall `l` long. `skip` leaves the place of a porch. */
  row(
    on: Wall,
    l: number,
    n: number,
    y: number,
    w: number,
    h: number,
    head: Head = 'cap',
    skip?: (u: number) => boolean,
  ) {
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n - 0.5) * l;
      if (!skip?.(u)) this.window(on, u, y, w, h, head);
    }
    return this;
  }
  /** Long and short stones up both edges of a wall `l` long. */
  quoins(on: Wall, l: number, y0: number, y1: number, c = this.trim) {
    const n = Math.max(2, Math.round((y1 - y0) / 0.056)),
      h = (y1 - y0) / n;
    for (let i = 0; i < n; i++)
      for (const s of [-1, 1]) {
        const w = i % 2 ? 0.034 : 0.052;
        this.band(
          on,
          s > 0 ? l / 2 - w : -l / 2 - 0.007,
          s > 0 ? l / 2 + 0.007 : -l / 2 + w,
          y0 + i * h + 0.002,
          h - 0.004,
          0.007,
          c,
        );
      }
    return this;
  }
  /** A carved console under a balcony: a scroll at the top, a hollow, a small scroll at the foot. `y`: its top. */
  scroll(on: Wall, u: number, y: number, wide: number, h: number, reach: number) {
    const c = this.trim;
    for (const s of [-1, 1]) {
      const U = u + (s * wide) / 2;
      for (let i = 1; i < SCROLL.length; i++) {
        const [[a, A], [b, B]] = [SCROLL[i - 1], SCROLL[i]],
          q = [on(U, y - b * h, 0), on(U, y - b * h, B * reach), on(U, y - a * h, A * reach), on(U, y - a * h, 0)];
        this.face(s < 0 ? q : q.reverse(), c);
      }
    }
    for (let i = 1; i < SCROLL.length; i++) {
      const [[a, A], [b, B]] = [SCROLL[i - 1], SCROLL[i]],
        [l, r] = [u - wide / 2, u + wide / 2];
      this.face(
        [
          on(l, y - b * h, B * reach),
          on(r, y - b * h, B * reach),
          on(r, y - a * h, A * reach),
          on(l, y - a * h, A * reach),
        ],
        c,
      );
    }
    return this;
  }
  /** Turned posts between a plinth and a rail. */
  balusters(on: Wall, l: number, y: number, h = 0.07, out = 0) {
    const n = Math.max(2, Math.round(l / 0.034));
    this.band(on, -l / 2, l / 2, y, h * 0.16, 0.022, this.trim, out).band(
      on,
      -l / 2,
      l / 2,
      y + h * 0.84,
      h * 0.16,
      0.024,
      this.trim,
      out,
    );
    for (let i = 0; i <= n; i++) {
      const u = (i / n - 0.5) * (l - 0.02),
        post = i % 8 === 0 || i === n;
      if (post) this.bar(on(u, y, out + 0.011), on(u, y + h * 1.08, out + 0.011), 0.026, this.trim);
      else {
        const [x, Y, z] = on(u, y + h * 0.15, out + 0.011);
        this.spin(
          x,
          Y,
          z,
          BALUSTER.map(([r, H]): P2 => [r, H * h * 0.7]),
          this.trim,
          8,
        );
      }
    }
    return this;
  }
  /** A block of rows of windows on its plinth, with corner stones and a cornice. Gives the height of its eaves. */
  block(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    rows: [y: number, w: number, h: number, head: Head][],
    pitch: number,
    skip?: (side: number, u: number) => boolean,
  ) {
    this.rise(rect(w + 0.03, d + 0.03, x, z), 0.01, 0.09, ['#b0a999', 5]).rise(rect(w, d, x, z), 0.09, h, this.wall);
    for (const [on, l, s] of sides(x, z, w, d)) {
      const n = Math.max(1, Math.round(l / pitch));
      for (const [y, ww, hh, head] of rows) this.row(on, l - 0.06, n, y, ww, hh, head, skip && ((u) => skip(s, u)));
      this.quoins(on, l, 0.09, h);
      if (rows.length > 1) this.band(on, -l / 2, l / 2, rows[1][0] - 0.055, 0.018, 0.012);
    }
    this.cornice(x, z, w, d, h, 0.05, 0.04);
    return h + 0.05;
  }
  /** A roof with four slopes that meet along a ridge. `w`, `d`: size of the walls; `over`: how far the eaves go beyond. */
  hipped(x: number, y: number, z: number, w: number, d: number, h: number, over = 0.03, c = this.roof) {
    const long = w >= d,
      a = (long ? w : d) / 2 + over,
      b = (long ? d : w) / 2 + over,
      r = Math.max(0.004, a - b * 0.8),
      // A quarter turn when the ridge runs away from the street.
      P = (X: number, Y: number, Z: number): P3 => (long ? [x + X, y + Y, z + Z] : [x + Z, y + Y, z - X]);
    this.face([P(-a, 0, b), P(a, 0, b), P(r, h, 0), P(-r, h, 0)], c)
      .face([P(a, 0, b), P(a, 0, -b), P(r, h, 0)], c)
      .face([P(a, 0, -b), P(-a, 0, -b), P(-r, h, 0), P(r, h, 0)], c)
      .face([P(-a, 0, -b), P(-a, 0, b), P(-r, h, 0)], c);
    // Lead on the ridge and on the four edges, a ball at each end.
    for (const s of [-1, 1]) {
      for (const e of [-1, 1]) this.bar(P(s * a, 0.002, e * b), P(s * r, h, 0), 0.011, LEAD);
      if (r > 0.03) this.rod(P(s * r, h, 0), P(s * r, h + 0.05, 0), 0.006, LEAD, 6, 0.002);
    }
    return this.bar(P(-r, h, 0), P(r, h, 0), 0.016, LEAD);
  }
  /** Two slopes: steep up to the break, then almost flat, up to a ridge all the same. */
  mansard(x: number, y: number, z: number, w: number, d: number, h: number, inset: number, c = this.roof) {
    const n = 4,
      at = (i: number): [P2[], number] => {
        // The slope swells a little: a straight one looks like a lid.
        const t = i / n,
          e = inset * (t * 0.62 + t * t * 0.38);
        return [rect(w - e * 2, d - e * 2, x, z), y + h * t];
      };
    for (let i = 0; i < n; i++) this.skirt(...at(i), ...at(i + 1), c);
    const [W, D] = [w - inset * 2, d - inset * 2];
    this.rise(rect(W + 0.024, D + 0.024, x, z), y + h, y + h + 0.018, LEAD);
    return this.hipped(x, y + h + 0.018, z, W, D, Math.min(W, D) * 0.2, 0);
  }
  /** A pointed roof on a square or an octagon, flaring at the foot, with its finial. */
  spire(l: (r: number) => P2[], x: number, y: number, z: number, r: number, h: number, c = this.roof) {
    for (const [r0, h0, r1, h1] of [
      [1.14, 0, 0.92, 0.08],
      [0.92, 0.08, 0.76, 0.2],
      [0.76, 0.2, 0.02, 1],
    ])
      this.skirt(l(r * r0), y + h * h0, l(r * r1), y + h * h1, c);
    return this.lid([...l(r * 1.14)].reverse(), y, this.trim)
      .rod([x, y + h * 0.97, z], [x, y + h + 0.07, z], 0.008, LEAD, 8, 0.003)
      .ball(x, y + h + 0.012, z, 0.015, GILT, 10);
  }
  /** The same on a round tower. */
  cone(x: number, y: number, z: number, r: number, h: number, c = this.roof) {
    return this.spin(
      x,
      y,
      z,
      [
        [r * 0.9, 0.002],
        [r * 1.16, 0],
        [r * 0.95, h * 0.09],
        [r * 0.8, h * 0.2],
        [0.004, h],
      ],
      c,
      30,
    )
      .rod([x, y + h * 0.97, z], [x, y + h + 0.08, z], 0.008, LEAD, 8, 0.003)
      .ball(x, y + h + 0.01, z, 0.016, GILT, 10);
  }
  /** A window that comes out of a roof. `out`: how far its front stands; `deep`: back to where the slope swallows it. */
  dormer(on: Wall, u: number, y: number, w: number, h: number, out: number, deep: number, round = false) {
    const a = w / 2,
      top = y + h,
      b = out - deep;
    this.face([on(u - a, y, out), on(u + a, y, out), on(u + a, top, out), on(u - a, top, out)], this.trim)
      .face([on(u + a, y, out), on(u + a, y, b), on(u + a, top, b), on(u + a, top, out)], this.roof)
      .face([on(u - a, y, b), on(u - a, y, out), on(u - a, top, out), on(u - a, top, b)], this.roof);
    this.pane(on, u, y + h * 0.16, w * 0.58, h * 0.68, out + 0.003);
    this.band(on, u - a - 0.008, u + a + 0.008, y - 0.006, 0.012, 0.014, this.trim, out);
    // A small roof of its own: a triangle, or a hood.
    const e = 0.014,
      l: P2[] = round
        ? Array.from(
            { length: 9 },
            (_, i): P2 => [Math.cos((i / 8) * Math.PI) * (a + e), Math.sin((i / 8) * Math.PI) * (a + e) * 0.72],
          )
        : [
            [a + e, 0],
            [0, w * 0.46],
            [-a - e, 0],
          ];
    this.face(
      l.map(([U, Y]) => on(u + U, top + Y, out)),
      this.trim,
    );
    for (let i = 0; i + 1 < l.length; i++) {
      const [p, q] = [l[i], l[i + 1]];
      this.face(
        [
          on(u + p[0], top + p[1], out + e),
          on(u + p[0], top + p[1], b),
          on(u + q[0], top + q[1], b),
          on(u + q[0], top + q[1], out + e),
        ],
        this.roof,
      );
    }
    return this;
  }
  /** Brick, a crown of stone, pots. `n`: how many flues. */
  chimney(x: number, y: number, z: number, h: number, n = 3, along = true, c: Paint = ['#a5573f', 3]) {
    const [w, d] = along ? [0.05 + n * 0.03, 0.07] : [0.07, 0.05 + n * 0.03];
    this.rise(rect(w, d, x, z), y, y + h, c).rise(rect(w + 0.02, d + 0.02, x, z), y + h, y + h + 0.018, this.trim);
    for (let i = 0; i < n; i++) {
      const e = (i - (n - 1) / 2) * 0.034;
      this.k.cyl(x + (along ? e : 0), y + h + 0.018, z + (along ? 0 : e), 0.012, 0.009, 0.034, '#b5653f', 12);
    }
    return this;
  }
  /** The time, for the whole square: ring, twelve marks, two hands, a lamp behind the glass. */
  clock(on: Wall, u: number, y: number, r: number, out = 0) {
    const disc = (R: number, c: Paint, t: number, glow = 0) =>
      this.plate(
        on,
        ring(R, 28).map(([a, b]): P2 => [u - a, y + b]),
        t,
        c,
        glow,
        out,
      );
    disc(r * 1.16, this.trim, 0.008);
    disc(r, '#fbf8ea', 0.011, 0.9);
    const hand = (a: number, from: number, to: number, w: number) => {
      const [s, c] = [Math.sin(a), Math.cos(a)],
        p = (l: number, e: number): P2 => [u + s * l * r + c * e * r, y + c * l * r - s * e * r];
      this.face(
        [p(from, w), p(from, -w), p(to, -w * 0.7), p(to, w * 0.7)].reverse().map(([a, b]) => on(a, b, out + 0.0135)),
        '#22262b',
      );
    };
    for (let i = 0; i < 12; i++) hand((i / 12) * 6.2832, i % 3 ? 0.82 : 0.74, 0.94, i % 3 ? 0.022 : 0.04);
    hand(5.27, -0.14, 0.52, 0.045);
    hand(1.05, -0.16, 0.78, 0.034);
    return this;
  }
  /** Steps that go down on three sides, from a landing `w` wide whose edge is at `z`. */
  steps(x: number, z: number, w: number, y: number, n = 5, tread = 0.032) {
    for (let i = 0; i < n; i++)
      this.rise(
        rect(w + (i + 1) * tread * 2, 0.2 + (i + 1) * tread, x, z - 0.1 + ((i + 1) * tread) / 2),
        0.015,
        y * (1 - (i + 1) / (n + 1)),
        this.trim,
      );
    return this;
  }
  /** Double door of oak under its arch or its lintel. */
  door(on: Wall, u: number, y: number, w: number, h: number, out = 0, arch = true) {
    const WOOD: Paint = ['#5a3d28', 4];
    if (arch) {
      const r = w / 2;
      this.arch(on, u, y + h - r, w, r, '#54656f', { out: out + 0.004, glow: 0.6 }).hood(
        (a, b, o) => on(a, b, o + out),
        u,
        y,
        w,
        h,
        0.024,
        this.trim,
        { out: 0.018 },
      );
      h -= r;
    } else this.band(on, u - w / 2 - 0.024, u + w / 2 + 0.024, y + h, 0.03, 0.026, this.trim, out);
    for (const s of [-1, 1]) {
      const a = u + (s < 0 ? -w / 2 : 0.002);
      this.band(on, a, a + w / 2 - 0.002, y, h, 0.007, WOOD, out);
      for (const [f, t] of [
        [0.08, 0.4],
        [0.48, 0.92],
      ])
        this.band(on, a + w * 0.09, a + w * 0.41, y + h * f, h * (t - f), 0.012, ['#6d4c33', 4], out);
      this.k.box(...on(u + s * 0.012, y + h * 0.46, out + 0.014), 0.007, 0.016, 0.007, GILT);
    }
    return this;
  }
}
const LEAD: Paint = '#6f7a80',
  GILT = '#d9a53a';
/** The four walls of a block: the wall, how long it is, and whether it looks at the street, the side or the back. */
export const sides = (x: number, z: number, w: number, d: number): [Wall, number, number][] =>
  [0, 1, 2, 3].map((s) => {
    const o = (s % 2 ? w : d) / 2,
      a = (s * Math.PI) / 2;
    return [flat(x + Math.sin(a) * o, z + Math.cos(a) * o, a), s % 2 ? d : w, s];
  });
