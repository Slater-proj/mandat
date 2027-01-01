/**
 * Large plots, at a believable scale: a farm and its fields, a quarry and its benches, a hospital and its car park.
 * One cell is about twenty metres. Every plot is laid out by hand, then a seed moves, swaps and recolours its parts, so
 * that two farms of the same region never look like twins. The street is always towards +z.
 */

import { type Airfield, airfieldOf, FIELD, RUNWAY, STANDS } from '@mandat/shared';
import * as T from 'three';
import { aircraft } from './aircraft.ts';
import { boat } from './boats.ts';
import { CROP } from './cladding.ts';
import * as excavator from './excavator.ts';
import { PAINT, type Still, still, stillOf } from './fleet.ts';
import { CRAFTS, type Layout, layoutOf, SLAB, TOWER } from './flights.ts';
import { type P3, rod, skin, slab, turned } from './forge.ts';
import { navy, port, QUARTER } from './harbours.ts';
import { stand } from './launchers.ts';
import { LEISURE } from './leisure.ts';
import { EARTH } from './lorries.ts';
import { BUS_BAYS } from './lots.ts';
import { driveway, type Kit, plot } from './models.ts';
import { deluge } from './pad.ts';
import { ball, smooth } from './sculpt.ts';
import { clad, container, gantry, hall, lookout, panels, portal, slings, transformer } from './sheds.ts';
import { stadium } from './stadium.ts';
import { PAD } from './upgrades.ts';
import { basin, ladder, main, railing } from './waterworks.ts';
import { boulder } from './wonders.ts';

const ASPH = '#5c6268',
  LAWN = '#8dbb62',
  PAVE = '#cfcdc4',
  DIRT = '#b59a78',
  GLASS = '#6fa7bd',
  // One shade away from the zinc of the roofs, which comes with its seams: posts are plain.
  STEEL = '#8b989f',
  WHITE = '#eef1f2',
  RED = '#d6433a',
  CARS = ['#c8543f', '#f2f4f5', '#3b7a9e', '#39424a', '#d9a53a', '#7d8a92', '#2f7d57'];
type P2 = readonly [number, number];

/** A plot being furnished. Thin layer over the kit: everything here is made of its boxes, cylinders and roofs. */
export class Plot {
  /** Half the side. */
  L: number;
  /** Only for those who come on foot. */
  foot = false;
  constructor(
    public k: Kit,
    public n: number,
    public v: number,
  ) {
    this.L = n / 2;
  }
  r(a = 0, b = 1) {
    return a + this.k.rnd() * (b - a);
  }
  pick<X>(l: readonly X[]): X {
    return l[Math.min(l.length - 1, Math.floor(this.k.rnd() * l.length))];
  }
  ground(c: string) {
    plot(this.k, this.n - 0.04, c);
    return this;
  }
  /** Snow is cleared from what is laid next: a glow too faint to be seen, which the material reads (see view.ts). */
  swept = 0;
  /** Flat surface: tarmac, lawn, water. `up`: which layer it lies on. */
  flat(x: number, z: number, w: number, d: number, c: string, up = 0, glow = this.swept) {
    this.k.box(x, 0.02, z, w, 0.004 + up * 0.003, d, c, glow);
    return this;
  }
  /** Draws a group around the origin, then turns, scales and moves it. */
  put(x: number, z: number, ry: number, draw: () => void, s = 1, y = 0) {
    const { p, n } = this.k,
      from = p.length,
      c = Math.cos(ry),
      q = Math.sin(ry);
    draw();
    for (let i = from; i < p.length; i += 3) {
      const [a, b] = [p[i] * s, p[i + 2] * s];
      p[i] = x + a * c + b * q;
      p[i + 1] = p[i + 1] * s + y;
      p[i + 2] = z - a * q + b * c;
      const [e, f] = [n[i], n[i + 2]];
      n[i] = e * c + f * q;
      n[i + 2] = -e * q + f * c;
    }
    return this;
  }
  /** One more triangle list, painted: see `still` in fleet.ts. */
  private stand(l: Still, c: string, load = '') {
    for (const t of l) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(t.v.flat(), 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(t.n.flat(), 3));
      g.userData.round = true;
      this.k.add(g, (load && t.c === EARTH ? load : t.c) || c);
    }
  }
  car(x: number, z: number, ry = 0, c = '') {
    // Digits far down the draw: two neighbours seldom get the same paint.
    const own = PAINT[Math.floor(((this.k.rnd() * 997) % 1) * PAINT.length)];
    return this.put(x, z, ry, () => this.stand(still(stillOf((this.k.rnd() * 991) % 1)), c || own), 0.96, 0.026);
  }
  truck(x: number, z: number, ry = 0, c = this.pick(CARS), load = '') {
    return this.put(x, z, ry, () => this.stand(still(load ? 'tipper' : 'lorry'), c, load), 1.04, 0.022);
  }
  /** A ship out of the water. */
  hull(kind: string) {
    boat(this.k, kind);
    return this;
  }
  /** Car park with marked bays of 2.50 m, as everywhere. A deep one has its rows in pairs, each pair round its lane. */
  park(x: number, z: number, w: number, d: number) {
    this.flat(x, z, w, d, ASPH, 1);
    const m = Math.max(1, Math.floor(w / 0.178)),
      pairs = Math.floor(d / 1.1),
      rows = pairs
        ? Array.from({ length: pairs * 2 }, (_, j) => (Math.ceil(j / 2) * d) / pairs + (j % 2 ? -0.2 : 0.2) - d / 2)
        : [0];
    for (const row of rows)
      for (let i = 0; i <= m; i++) {
        const X = x - w / 2 + (i * w) / m,
          Z = z + row;
        this.k.box(X, 0.0275, Z, 0.008, 0.002, 0.3, '#f3f4f2');
        // Left empty: the cars are those of people who really drove here.
        if (i < m) this.k.yard.bays.push([X + w / m / 2, Z, this.k.rnd() < 0.5 ? Math.PI : 0]);
      }
    return this;
  }
  /**
   * Way in from the street: the tarmac runs through the gate, down the dropped kerb and across the pavement, with a
   * line where one gives way to those who walk and drive there. `to`: how far it goes into the plot.
   */
  mouth(x: number, w = 0.34, to = this.L - 0.12) {
    driveway(this.k, this.L, x, w, to);
    return this;
  }
  /** Whoever marked bays without saying how one gets there has a lane drawn to them. Nobody parks in the way. */
  open() {
    const { yard } = this.k;
    if (!yard.mouth && yard.bays.length) {
      const near = Math.max(...yard.bays.map((b) => b[1])),
        row = yard.bays.filter((b) => b[1] > near - 0.1).map((b) => b[0]);
      this.mouth(this.v % 2 ? Math.max(...row) : Math.min(...row), 0.28, near - 0.2);
    }
    const m = yard.mouth;
    if (m) yard.bays = yard.bays.filter(([x, z]) => z < m[2] - 0.1 || Math.abs(x - m[0]) > m[1] / 2 + 0.085);
  }
  /** Fence or wall around the plot, with a gate on the street. */
  fence(h = 0.12, c = '#8b979d', gate: P2 = [0, 0.5], solid = false, e = 0.08) {
    const a = this.L - e,
      t = solid ? 0.06 : 0.008,
      run = (x: number, z: number, w: number, d: number) => {
        if (solid) return this.k.box(x, 0.02, z, Math.max(w, t), h, Math.max(d, t), c);
        for (const y of [0.45, 0.95]) this.k.box(x, 0.02 + h * y - 0.008, z, Math.max(w, t), 0.008, Math.max(d, t), c);
        const m = Math.ceil(Math.max(w, d) / 0.36);
        for (let i = 0; i <= m; i++) this.k.box(x + (i / m - 0.5) * w, 0.02, z + (i / m - 0.5) * d, 0.014, h, 0.014, c);
      };
    run(0, -a, a * 2, 0);
    run(-a, 0, 0, a * 2);
    run(a, 0, 0, a * 2);
    const l = gate[0] - gate[1] / 2 + a,
      r = a - gate[0] - gate[1] / 2;
    if (l > 0.05) run(-a + l / 2, a, l, 0);
    if (r > 0.05) run(a - r / 2, a, r, 0);
    if (gate[1] >= 0.36 && !solid && !this.foot) this.mouth(gate[0], gate[1] - 0.06);
    return this;
  }
  /** Building with rows of windows, a parapet and something on the roof. */
  block(
    x: number,
    z: number,
    w: number,
    d: number,
    floors: number,
    wall: string,
    roof = '#7c868c',
    fh = 0.24,
    y = 0.02,
    vent = true,
  ) {
    const h = floors * fh;
    this.k
      .box(x, y, z, w, h, d, wall)
      .windows(x, y, z, w, d, floors, fh, Math.max(2, Math.round(w / 0.16)), Math.max(1, Math.round(d / 0.18)))
      .box(x, y + h, z, w + 0.02, 0.018, d + 0.02, '#a3a49e')
      // A low wall runs around the roof, under its coping.
      .rim(x, y + h, z, w + 0.03, d + 0.03, roof, 0.05, 0.03);
    if (vent && w * d > 0.3) this.k.vent(x + w * this.r(-0.3, 0.3), y + h + 0.03, z + d * this.r(-0.25, 0.25));
    return this;
  }
  /** Pitched shed with a sliding door on the +z side. `along`: ridge along x. */
  shed(
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    wall: string,
    roof: string,
    along = false,
    door = '#4d5257',
  ) {
    hall(this.k, x, z, w, h, d, wall, roof, along, door);
    return this;
  }
  /**
   * Factory hall with a saw-tooth roof and its north lights: piers and a plinth, a band of glass between bars under the
   * eaves, a tall door on the street with its canopy, gutters in the valleys of the roof. `hot`: along the street, the
   * openings through which one sees the fire inside.
   */
  works(x: number, z: number, w: number, h: number, d: number, wall: string, roof = STEEL, hot: number[] = []) {
    const { k } = this,
      m = Math.max(2, Math.round(w / 0.42)),
      s = w / m,
      bars = '#3f484e',
      trim = '#c9c6bc';
    k.box(x, 0.02, z, w, h, d, wall).box(x, 0.02, z, w + 0.02, 0.05, d + 0.02, '#a9a69c');
    k.rim(x, h, z, w + 0.024, d + 0.024, trim, 0.035, 0.03);
    // North lights: the upright side of each tooth is glass between bars, the slope is sheet with a ridge cap.
    for (let i = 0; i < m; i++) {
      const g = new T.BufferGeometry(),
        a = x - w / 2 + i * s,
        b = a + s,
        y = 0.02 + h,
        t = y + 0.17,
        f = z + d / 2,
        e = z - d / 2;
      g.setAttribute(
        'position',
        new T.Float32BufferAttribute(
          [a, t, f, b, y, f, b, y, e, a, t, f, b, y, e, a, t, e, a, y, f, b, y, f, a, t, f, b, y, e, a, y, e, a, t, e],
          3,
        ),
      );
      k.add(g, roof).box(a + 0.004, y + 0.02, z, 0.008, 0.135, d - 0.06, '#7fa6b4', 0.35);
      k.box(a, t - 0.012, z, 0.026, 0.018, d + 0.02, trim).box(a - 0.004, y, z, 0.014, 0.022, d, trim);
      const n = Math.max(3, Math.round(d / 0.13));
      for (let j = 1; j < n; j++) k.box(a - 0.002, y + 0.02, e + (j / n) * d, 0.008, 0.14, 0.006, bars);
      k.box(a - 0.002, y + 0.09, z, 0.007, 0.005, d - 0.06, bars);
    }
    // Long walls: a pier every four metres, and glass in between.
    const strip = (len: number, off: number, side: boolean, dir: number, door: boolean) => {
      const n = Math.max(2, Math.round(len / 0.3)),
        u = len / n,
        put = (at: number, y: number, l: number, H: number, out: number, c: string, glow = 0) =>
          side
            ? k.box(x + dir * (off + out / 2), y, z + at, out, H, l, c, glow)
            : k.box(x + at, y, z + dir * (off + out / 2), l, H, out, c, glow);
      for (let i = 0; i <= n; i++) put((i / n - 0.5) * (len - 0.036), 0.02, 0.036, h - 0.02, 0.016, wall);
      for (let i = 0; i < n; i++) {
        const c = ((i + 0.5) / n - 0.5) * len;
        if (door && Math.abs(c) < 0.19) continue;
        if (door && hot.some((q) => Math.abs(c - q) < u / 2)) {
          const H = h * 0.62;
          put(c, 0.02, u - 0.07, H, 0.003, '#ff9a3a', 1);
          put(c, 0.02 + H, u - 0.03, 0.022, 0.024, '#59636a');
          for (const q of [-1, 1]) put(c + (q * (u - 0.05)) / 2, 0.02, 0.02, H, 0.024, '#59636a');
          // The shutter is half rolled up.
          put(c, 0.02 + H * 0.78, u - 0.07, H * 0.22, 0.01, '#7d8a92');
          continue;
        }
        const [l, H, y] = [u - 0.09, h * 0.4, 0.02 + h * 0.42];
        put(c, y, l, H, 0.004, '#46606e', 0.3);
        put(c, y - 0.012, l + 0.024, 0.012, 0.014, trim);
        for (const q of [0, 1 / 3, 2 / 3, 1]) put(c + (q - 0.5) * l, y, 0.006, H, 0.008, bars);
        for (const q of [0, 0.5, 1]) put(c, y + q * H - 0.003, l, 0.006, 0.008, bars);
      }
    };
    strip(w, d / 2, false, 1, true);
    strip(w, d / 2, false, -1, false);
    strip(d, w / 2, true, 1, false);
    strip(d, w / 2, true, -1, false);
    portal(k, x, z + d / 2 + 0.002, 0.3, Math.min(0.42, h * 0.72), '#5b7386');
    k.box(x, 0.02 + Math.min(0.42, h * 0.72) + 0.03, z + d / 2 + 0.045, 0.4, 0.01, 0.09, '#59636a');
    return this;
  }
  tank(x: number, z: number, r: number, h: number, c = WHITE, band = '#3b7a9e') {
    this.k
      .cyl(x, 0.02, z, r, r, h, c, 28)
      .cyl(x, 0.02 + h, z, r, r * 0.2, r * 0.22, c, 28)
      .cyl(x, 0.02 + h * 0.62, z, r + 0.005, r + 0.005, h * 0.12, band, 28)
      .box(x + r + 0.01, 0.02, z, 0.012, h + 0.02, 0.05, '#59636a');
    return this;
  }
  /** Tall chimney: a tapered shaft and its lifts, red bands seen by pilots, platforms, a caged ladder, red lamps. */
  stack(x: number, z: number, r: number, h: number, c = '#dcd8cd') {
    const { k } = this,
      at = (y: number) => r * (1 - 0.28 * (y / h)),
      band = (y: number, l: number, paint: string, out: number) =>
        k.cyl(x, 0.02 + y, z, at(y) + out, at(y + l) + out, l, paint, 28);
    k.cyl(x, 0.02, z, r * 1.3, r * 1.22, 0.06, '#a9a69c', 28).cyl(x, 0.02, z, r, at(h), h, c, 28);
    // Each lift of the shuttering left its line.
    for (let y = 0.18; y < h * 0.76; y += 0.18) band(y, 0.004, '#bdb8ab', 0.0012);
    for (const q of [0.78, 0.86, 0.94]) band(h * q, h * 0.04, RED, 0.0015);
    band(h - 0.022, 0.022, '#8d8a82', 0.006);
    k.cyl(x, h + 0.0205, z, at(h) * 0.8, at(h) * 0.8, 0.004, '#17191b', 24);
    for (const q of h > 1.2 ? [0.5, 0.9] : [0.86]) {
      const y = h * q,
        R = at(y) + 0.045;
      k.cyl(x, 0.02 + y, z, R, R, 0.006, '#6b757b', 28);
      railing(k, x, 0.026 + y, z, R - 0.004, 0.075);
      for (let i = 0; i < 4; i++) {
        const a = (i + 0.5) * (Math.PI / 2);
        k.add(
          new T.SphereGeometry(0.008, 10, 8).translate(x + Math.sin(a) * R, 0.115 + y, z + Math.cos(a) * R),
          '#e0402f',
          1,
        );
      }
    }
    ladder(k, x, z + r + 0.012, 0.03, h * (h > 1.2 ? 0.5 : 0.86));
    return this;
  }
  /** Loose material: a cone whose foot is ragged. */
  heap(x: number, z: number, r: number, h: number, c: string) {
    // Slides at its natural slope, spreads at the foot, blunt on top.
    const ragged = (a: number, f: number) =>
        1 + (Math.sin(a * 3 + x * 9) * 0.09 + Math.sin(a * 5 + z * 7) * 0.06 + Math.sin(a * 11 + x) * 0.02) * f,
      side: [number, number][] = [
        [1, 0],
        [0.94, 0.03],
        [0.82, 0.16],
        [0.6, 0.38],
        [0.36, 0.65],
        [0.17, 0.88],
        [0.06, 0.98],
        [0, 1],
      ],
      rows = Array.from({ length: 29 }, (_, i) => {
        const a = (i / 28) * Math.PI * 2;
        return side.map(([d, y]) => {
          const R = d * r * ragged(a, Math.min(1, d * 1.4));
          return [x + Math.sin(a) * R, 0.02 + y * h, z + Math.cos(a) * R] as [number, number, number];
        });
      });
    skin(this.k, rows, () => c);
    return this;
  }
  /** Straight beam between two points in space: conveyors, pipes, crane arms. */
  beam(a: [number, number, number], b: [number, number, number], w: number, h: number, c: string) {
    const A = new T.Vector3(...a),
      d = new T.Vector3(...b).sub(A),
      g = new T.BoxGeometry(w, h, d.length());
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), d.clone().normalize()));
    g.translate(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2);
    this.k.add(g, c);
    return this;
  }
  /** Conveyor on trestles. */
  belt(a: [number, number, number], b: [number, number, number], c = '#e8a321') {
    // Rubber between two painted girders, then a drum at each end.
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1,
      [u, w] = [((b[2] - a[2]) / l) * 0.045, (-(b[0] - a[0]) / l) * 0.045];
    this.beam([a[0], a[1] + 0.012, a[2]], [b[0], b[1] + 0.012, b[2]], 0.075, 0.012, '#2f3234');
    for (const s of [-1, 1])
      this.beam([a[0] + u * s, a[1], a[2] + w * s], [b[0] + u * s, b[1], b[2] + w * s], 0.012, 0.045, c);
    for (const t of [0.35, 0.72]) {
      const y = a[1] + (b[1] - a[1]) * t;
      if (y > 0.12)
        this.k.box(a[0] + (b[0] - a[0]) * t, 0.02, a[2] + (b[2] - a[2]) * t, 0.03, y - 0.03, 0.03, '#59636a');
    }
    return this;
  }
  /** An excavator at rest, its house turned on its tracks, its bucket on the ground. */
  digger(x: number, z: number, ry: number, c = '#e8a321') {
    const { k } = this,
      arm = excavator.stroke(this.r(0.7, 1)),
      bone = (z: number, y: number, a: number, draw: () => void) => {
        const from = k.p.length,
          [q, s] = [Math.cos(a), Math.sin(a)];
        draw();
        for (const [l, dy, dz] of [
          [k.p, y, z],
          [k.n, 0, 0],
        ] as const)
          for (let i = from; i < l.length; i += 3) {
            const [v, w] = [l[i + 1], l[i + 2]];
            if (l === k.p) l[i] += excavator.FOOT.x;
            l[i + 1] = v * q - w * s + dy;
            l[i + 2] = v * s + w * q + dz;
          }
      };
    this.put(x, z, ry + this.r(-0.9, 0.9), () => excavator.tracks(k, c), 1, 0.02);
    return this.put(
      x,
      z,
      ry,
      () => {
        excavator.house(k, c);
        bone(excavator.FOOT.z, excavator.FOOT.y, arm.boom, () => excavator.boom(k, c));
        bone(arm.pin[0], arm.pin[1], arm.stick, () => excavator.stick(k, c));
      },
      1,
      0.02,
    );
  }
  /** An airliner on the ground. Small ones, under 0.8, are the light aircraft of the flying club. */
  plane(x: number, z: number, ry: number, s = 1, tail = this.pick([RED, '#3f7fa8', '#2f7d57', '#e0a93a'])) {
    return this.put(x, z, ry, () => void aircraft(this.k, 'linerDown', tail), s * 0.92, 0.024 + 0.045 * s * 0.92);
  }
  runway(z: number, w: number, d: number) {
    this.flat(0, z, w, d, '#4d5257');
    for (let i = 0; i < Math.floor(w / 0.24); i++)
      this.k.box(-w / 2 + 0.3 + i * 0.24, 0.026, z, 0.12, 0.002, 0.022, '#ffffff', 0.4);
    for (const x of [-1, 1])
      for (let i = 0; i < 6; i++)
        this.k.box(x * (w / 2 - 0.12), 0.026, z + (i - 2.5) * (d / 7), 0.18, 0.002, d / 14, '#ffffff', 0.4);
    for (let i = 0; i < Math.floor(w / 0.4); i++)
      for (const s of [-1, 1])
        this.k.box(-w / 2 + 0.2 + i * 0.4, 0.02, z + s * (d / 2 + 0.03), 0.018, 0.022, 0.018, '#ffe9a8', 1);
    return this;
  }
  tower(x: number, z: number, h: number, c = WHITE) {
    this.k
      .cyl(x, 0.02, z, 0.11, 0.08, h, c, 28)
      .cyl(x, 0.02 + h, z, 0.12, 0.19, 0.16, GLASS, 28, 0.7)
      .cyl(x, 0.18 + h, z, 0.2, 0.17, 0.04, '#ffffff', 28)
      .cyl(x, 0.22 + h, z, 0.008, 0.006, 0.22, '#d8433b', 10);
    return this;
  }
  /** A row of trees, a bit uneven. */
  row(x0: number, z0: number, x1: number, z1: number, m: number, s = 1.2) {
    for (let i = 0; i < m; i++) {
      const t = m > 1 ? i / (m - 1) : 0.5;
      this.k.tree(
        x0 + (x1 - x0) * t + this.r(-0.03, 0.03),
        z0 + (z1 - z0) * t + this.r(-0.03, 0.03),
        s * this.r(0.82, 1.18),
        this.pick(['#5b9a4a', '#6fa04f', '#4f8f4a', '#7aa84c']),
      );
    }
    return this;
  }
  lamp(x: number, z: number, h = 0.36) {
    // Two flat heads back to back on a tapered post, as on any car park.
    this.k.cyl(x, 0.02, z, 0.011, 0.009, 0.04, '#4d565c', 10).cyl(x, 0.06, z, 0.0075, 0.005, h - 0.05, '#59636a', 8);
    this.k.box(x, h + 0.006, z, 0.05, 0.004, 0.006, '#59636a');
    for (const s of [-1, 1])
      this.k
        .add(
          new T.CylinderGeometry(0.8, 1, 1, 14).scale(0.024, 0.007, 0.0135).translate(x + s * 0.036, h + 0.011, z),
          '#59636a',
        )
        .add(
          new T.CylinderGeometry(1, 1, 1, 14).scale(0.0205, 0.002, 0.0105).translate(x + s * 0.036, h + 0.0066, z),
          '#fff0c0',
          1,
        );
    return this;
  }
  /** Rows of a crop on a rectangle. */
  crop(x: number, z: number, w: number, d: number, kind: number) {
    const q = 0.06;
    if (kind === 4) {
      // Orchard.
      this.flat(x, z, w - q, d - q, '#96b872');
      const c = this.pick(['#5b9a4a', '#7aa84c', '#e79ab0']);
      for (let a = 0.28; a < w - 0.15; a += 0.34)
        for (let b = 0.28; b < d - 0.15; b += 0.34) this.k.tree(x - w / 2 + a, z - d / 2 + b, 0.95, c);
      return this;
    }
    if (kind === 5) {
      // Pasture: fence, cattle, trough.
      this.flat(x, z, w - q, d - q, '#8dbb62');
      for (const s of [-1, 1]) {
        this.k
          .box(x, 0.075, z + s * (d / 2 - 0.05), w - 0.1, 0.01, 0.01, '#d8cdb4')
          .box(x + s * (w / 2 - 0.05), 0.075, z, 0.01, 0.01, d - 0.1, '#d8cdb4');
        for (let i = 0; i <= Math.floor(w / 0.3); i++)
          this.k.box(x - w / 2 + 0.05 + i * 0.3, 0.02, z + s * (d / 2 - 0.05), 0.014, 0.075, 0.014, '#a08a68');
      }
      // The cattle itself walks about: see menagerie.ts. Tufts they left, a trough, a shelter in the corner.
      for (let i = 0; i < w * d * 5; i++)
        this.k.cyl(x + this.r(-0.44, 0.44) * w, 0.022, z + this.r(-0.43, 0.43) * d, 0.022, 0.001, 0.028, '#6fa04a', 5);
      this.k.box(x - w * 0.34, 0.02, z - d * 0.4, 0.26, 0.004, 0.2, '#a98f66');
      for (const s of [-0.11, 0.11])
        for (const e of [-0.08, 0.08])
          this.k.box(x - w * 0.34 + s, 0.02, z - d * 0.4 + e, 0.012, 0.14, 0.012, '#7c5a3a');
      this.beam(
        [x - w * 0.34, 0.15, z - d * 0.4 - 0.11],
        [x - w * 0.34, 0.185, z - d * 0.4 + 0.11],
        0.27,
        0.012,
        '#7d8a92',
      );
      this.k.box(x + w * 0.3, 0.02, z - d * 0.3, 0.2, 0.035, 0.07, '#8b98a0');
      return this;
    }
    this.flat(x, z, w - q, d - q, ['#b59a55', '#80623f', '#7d5d3e', '#7d8f45'][kind]);
    if (kind) furrows(this.k, x, z, w - 0.14, d - 0.14, kind);
    else sward(this.k, x, z, w - 0.14, d - 0.14);
    return this;
  }
}

/** A number of its own for each spot of a field, always the same: 0 to 1. */
const speck = (a: number, b: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** Faces of a field, by colour, each corner with the way it looks: earth and plants have no edges. */
class Growth {
  private by = new Map<string, { p: number[]; n: number[] }>();
  put(c: string, v: readonly P3[], n: readonly P3[]) {
    let o = this.by.get(c);
    if (!o) this.by.set(c, (o = { p: [], n: [] }));
    for (const i of [0, 1, 2, 0, 2, 3]) {
      o.p.push(...v[i]);
      o.n.push(...n[i]);
    }
  }
  lay(k: Kit) {
    for (const [c, { p, n }] of this.by) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
      g.userData.round = true;
      k.add(g, c, -CROP);
    }
  }
}
const UP: P3 = [0, 1, 0];
/** Ripe wheat: a carpet of ears, ragged along its edges, with the two wheel tracks of the sprayer. */
function sward(k: Kit, x: number, z: number, w: number, d: number) {
  const f = new Growth(),
    long = w > d,
    [W, D] = long ? [d, w] : [w, d],
    [H, WHEEL] = [0.046, 0.022],
    // Across the field: its edges, and both sides of each track.
    lines = [-W / 2],
    m = Math.max(4, Math.round(D / 0.11)),
    place = (u: number, y: number, v: number): P3 => (long ? [x + v, y, z - u] : [x + u, y, z + v]),
    look = (u: number, y: number, v: number): P3 => (long ? [v, y, -u] : [u, y, v]);
  for (let u = -W / 2 + 0.42; u < W / 2 - 0.3; u += 0.86)
    for (const s of [-0.075, 0.075]) lines.push(u + s - WHEEL / 2, u + s + WHEEL / 2);
  lines.push(W / 2);
  const wave = (i: number, j: number) => 0.02 + H * (0.9 + 0.1 * speck(i, j)),
    at = (i: number, j: number) => {
      const v = -D / 2 + (j * D) / m,
        bent = Math.sin(v * 2.3 + x) * 0.012 * (i && i < lines.length - 1 ? 1 : 0);
      return place(lines[i] + bent, wave(i, j), v);
    },
    low = ([a, , c]: P3): P3 => [a, 0.02, c];
  for (let i = 0; i + 1 < lines.length; i++) {
    // Between the two sides of a wheel track, nothing stands.
    const track = i % 2 === 1;
    for (let j = 0; j < m; j++) {
      const q = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)];
      if (!track) f.put('#d3b45a', q, [UP, UP, UP, UP]);
      else {
        f.put('#a98f52', q.map(low), [UP, UP, UP, UP]);
        const [l, r] = [look(1, 0.6, 0), look(-1, 0.6, 0)];
        f.put('#b3924a', [low(q[0]), low(q[1]), q[1], q[0]], [l, l, l, l]);
        f.put('#b3924a', [low(q[2]), low(q[3]), q[3], q[2]], [r, r, r, r]);
      }
    }
  }
  // Stalks seen from the side, all round.
  const last = lines.length - 1,
    edge = (l: P3[], n: P3) => {
      for (let i = 1; i < l.length; i++) f.put('#bb9a4c', [low(l[i - 1]), low(l[i]), l[i], l[i - 1]], [n, n, n, n]);
    },
    row = (j: number, turn: boolean) => {
      for (let i = 0; i < last; i += 2) {
        const q = [at(i, j), at(i + 1, j)];
        edge(turn ? q.reverse() : q, look(0, 0.5, turn ? -1 : 1));
      }
    };
  row(m, false);
  row(0, true);
  edge(
    Array.from({ length: m + 1 }, (_, j) => at(last, m - j)),
    look(1, 0.5, 0),
  );
  edge(
    Array.from({ length: m + 1 }, (_, j) => at(0, j)),
    look(-1, 0.5, 0),
  );
  f.lay(k);
}
/** Rows: leafy vegetables (1), ploughed earth (2), sunflowers (3). Rounded, broken, never a plank. */
function furrows(k: Kit, x: number, z: number, w: number, d: number, kind: number) {
  const f = new Growth(),
    long = w > d,
    [W, D] = long ? [d, w] : [w, d],
    [h, gap, wide, step, l] = (
      [
        [0.036, 0.13, 0.044, 0.05, ['#5f9244', '#6b9b48', '#7aa851']],
        [0.02, 0.088, 0.042, 0.16, ['#6d5036', '#76583a', '#7d5d3e']],
        [0.08, 0.14, 0.05, 0.055, ['#587f38', '#628a3d', '#6f9444']],
      ] as const
    )[kind - 1],
    rows = Math.max(1, Math.floor(W / gap)),
    m = Math.round(D / step),
    place = (u: number, y: number, v: number): P3 => (long ? [x + v, 0.021 + y, z - u] : [x + u, 0.021 + y, z + v]),
    // Across a row: how far from its middle, how high, and where that side looks.
    ARCH = [
      [-1, 0, -0.95, 0.3],
      [-0.62, 0.74, -0.6, 0.8],
      [0, 1, 0, 1],
      [0.62, 0.74, 0.6, 0.8],
      [1, 0, 0.95, 0.3],
    ];
  for (let r = 0; r < rows; r++) {
    const mid = -W / 2 + ((r + 0.5) * W) / rows,
      ring = (j: number) => {
        const v = -D / 2 + (j * D) / m,
          // Each plant swells between two gaps.
          own = 0.86 + 0.28 * speck(r, j),
          fat = wide * own * (kind === 2 ? 1 : j % 2 ? 1.08 : 0.7),
          y = !j || j === m ? 0 : h * (0.84 + 0.32 * speck(j, r)) * (kind === 2 ? 1 : j % 2 ? 1 : 0.6);
        return ARCH.map(([u, t]) => place(mid + u * fat, t * y, v));
      },
      n = ARCH.map(([, , a, b]): P3 => (long ? [0, b, -a] : [a, b, 0]));
    let a = ring(0);
    for (let j = 1; j <= m; j++) {
      const b = ring(j),
        c = l[Math.floor(speck(r * 3, j >> 1) * 3)];
      for (let i = 0; i < 4; i++) f.put(c, [a[i], b[i], b[i + 1], a[i + 1]], [n[i], n[i], n[i + 1], n[i + 1]]);
      a = b;
      // Heavy heads, all turned to the morning.
      if (kind === 3 && j % 2 && j < m) {
        const v = -D / 2 + ((j + speck(j, r + 2) * 0.6 - 0.3) * D) / m,
          u = mid + (speck(r, j + 4) - 0.5) * 0.03,
          y = h * (1 + 0.16 * speck(r + 1, j));
        for (const [R, c, up] of [
          [0.017, '#efc52f', 0],
          [0.0075, '#8f6a3c', 0.0015],
        ] as const)
          k.add(
            new T.CircleGeometry(R, 7)
              .rotateX(-1.1)
              .rotateY(long ? 0.6 : 0.2)
              .translate(...place(u, y + up, v)),
            c,
            -CROP,
          );
      }
    }
  }
  f.lay(k);
}
/** A mine shaft seen from outside: two braced legs, two stays towards the winding house, a deck and the great wheels. */
function headframe(k: Kit, X: number, Z: number, H: number) {
  const leg = (s: number, e: number, y: number): P3 => {
      const t = (y - 0.02) / (H - 0.02);
      return [X + s * (0.19 - t * 0.07), y, Z + e * (0.15 - t * 0.05)];
    },
    steps = [0.44, 0.78, 1.12, 1.45, H];
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) rod(k, leg(s, e, 0.02), leg(s, e, H), 0.02, RED, 0.016, 8);
    // The stays take the pull of the ropes.
    const foot: P3 = [X + s * 0.25, 0.02, Z + 0.86],
      head: P3 = [X + s * 0.12, H, Z + 0.1];
    rod(k, foot, head, 0.024, RED, 0.019, 8);
    k.box(foot[0], 0.02, foot[2], 0.11, 0.05, 0.11, '#a9a69c');
    for (const t of [0.35, 0.65]) {
      const at = (i: number) => foot[i] + (head[i] - foot[i]) * t;
      rod(k, [at(0), at(1), at(2)], leg(s, 1, at(1)), 0.009, RED, 0.009, 6);
    }
  }
  for (const t of [0.3, 0.6]) {
    const y = 0.02 + (H - 0.02) * t,
      z = Z + 0.86 - 0.76 * t,
      w = 0.25 - 0.13 * t;
    rod(k, [X - w, y, z], [X + w, y, z], 0.011, RED, 0.011, 6);
  }
  for (let i = 0; i < steps.length; i++) {
    const y = steps[i],
      low = steps[i - 1];
    for (const q of [-1, 1]) {
      rod(k, leg(-1, q, y), leg(1, q, y), 0.01, RED, 0.01, 6);
      rod(k, leg(q, -1, y), leg(q, 1, y), 0.01, RED, 0.01, 6);
      if (!i) continue;
      // Saint Andrew's crosses, on the four sides.
      for (const u of [-1, 1]) {
        rod(k, leg(-u, q, low), leg(u, q, y), 0.006, RED, 0.006, 5);
        rod(k, leg(q, -u, low), leg(q, u, y), 0.006, RED, 0.006, 5);
      }
    }
  }
  k.box(X, H, Z, 0.4, 0.014, 0.34, '#59636a');
  for (const s of [-1, 1]) {
    for (const [x, z, w, d] of [
      [X + s * 0.195, Z, 0.005, 0.34],
      [X, Z + s * 0.167, 0.4, 0.005],
    ])
      for (const y of [0.045, 0.08]) k.box(x, H + y, z, w, 0.005, d, '#e8a321');
    for (const e of [-1, 0, 1]) k.box(X + s * 0.195, H + 0.014, Z + e * 0.165, 0.006, 0.072, 0.006, '#e8a321');
    // A wheel: its rim, eight spokes, the axle on two bearings.
    const x = X + s * 0.07,
      y = H + 0.16;
    k.add(new T.TorusGeometry(0.14, 0.011, 8, 32).rotateY(Math.PI / 2).translate(x, y, Z), '#33373b');
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      rod(k, [x, y, Z], [x, y + Math.cos(a) * 0.135, Z + Math.sin(a) * 0.135], 0.004, '#4b5258', 0.004, 5);
    }
    rod(k, [x - 0.035, y, Z], [x + 0.035, y, Z], 0.014, '#8b979d', 0.014, 10);
    for (const e of [-1, 1]) k.box(x + e * 0.03, H + 0.014, Z, 0.012, y - H - 0.004, 0.05, RED);
    // The rope goes down into the shaft.
    rod(k, [x, 0.44, Z - 0.14], [x, y, Z - 0.14], 0.004, '#33373b', 0.004, 5);
  }
  ladder(k, X + 0.2, Z, 0.44, H, Math.PI / 2);
}
/** The hall around the shaft: brick between piers, a cornice, tall windows, a gate for the tubs. */
function shaftHall(k: Kit, x: number, z: number, wall: string) {
  const [w, h, d] = [0.66, 0.42, 0.62],
    STEEL_BARS = '#3f484e';
  k.box(x, 0.02, z, w, h, d, wall, -3).box(x, 0.02, z, w + 0.024, 0.055, d + 0.024, '#a9a69c');
  k.rim(x, 0.02 + h, z, w + 0.03, d + 0.03, '#c9c6bc', 0.03, 0.03).box(
    x,
    0.02 + h,
    z,
    w - 0.02,
    0.006,
    d - 0.02,
    '#8f959a',
  );
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const u = -0.315 + i * 0.21;
      k.box(x + u, 0.02, z + s * (d / 2), 0.034, h, 0.022, wall, -3);
      k.box(x + s * (w / 2), 0.02, z + u * 0.94, 0.022, h, 0.034, wall, -3);
      if (i > 2) continue;
      const c = u + 0.105;
      // Glass set between the piers, its bars, its stone sill.
      if (s < 0 || i !== 1) {
        k.box(x + c, 0.14, z + s * (d / 2 + 0.002), 0.11, 0.2, 0.004, '#6f8b99', 0.3);
        k.box(x + c, 0.128, z + s * (d / 2 + 0.006), 0.125, 0.012, 0.014, '#c9c6bc');
        for (const b of [-0.028, 0, 0.028])
          k.box(x + c + b, 0.14, z + s * (d / 2 + 0.005), 0.004, 0.2, 0.004, STEEL_BARS);
        k.box(x + c, 0.24, z + s * (d / 2 + 0.005), 0.11, 0.004, 0.004, STEEL_BARS);
      }
      k.box(x + s * (w / 2 + 0.002), 0.14, z + c * 0.94, 0.004, 0.2, 0.105, '#6f8b99', 0.3);
      k.box(x + s * (w / 2 + 0.006), 0.128, z + c * 0.94, 0.014, 0.012, 0.12, '#c9c6bc');
      for (const b of [-0.028, 0, 0.028])
        k.box(x + s * (w / 2 + 0.005), 0.14, z + c * 0.94 + b, 0.004, 0.2, 0.004, STEEL_BARS);
    }
  }
  k.box(x, 0.02, z + d / 2 + 0.002, 0.13, 0.25, 0.006, '#4d5257').box(
    x,
    0.27,
    z + d / 2 + 0.02,
    0.17,
    0.012,
    0.05,
    '#59636a',
  );
  for (const y of [0.07, 0.13, 0.19]) k.box(x, y, z + d / 2 + 0.006, 0.125, 0.004, 0.003, '#3a3f43');
}
/** The flare of a refinery: a pipe held in a lattice of steel, a deck under the burner, and the flame bent by the wind. */
function flare(k: Kit, x: number, z: number, h: number) {
  const top = h * 0.9,
    at = (i: number, y: number): P3 => {
      const a = (i * Math.PI * 2) / 3 + 0.5,
        R = 0.15 - (0.1 * y) / top;
      return [x + Math.sin(a) * R, 0.02 + y, z + Math.cos(a) * R];
    };
  k.cyl(x, 0.02, z, 0.19, 0.18, 0.03, '#a9a69c', 20);
  rod(k, [x, 0.05, z], [x, h, z], 0.024, '#b9c1c4', 0.02, 14);
  for (let i = 0; i < 3; i++) {
    rod(k, at(i, 0.03), at(i, top), 0.009, '#8d979d', 0.007, 6);
    for (let j = 0; j < 7; j++) {
      const [a, b] = [0.03 + ((top - 0.03) * j) / 7, 0.03 + ((top - 0.03) * (j + 1)) / 7];
      rod(k, at(i, b), at(i + 1, b), 0.005, '#8d979d', 0.005, 5);
      rod(k, at(i + (j % 2), a), at(i + 1 - (j % 2), b), 0.004, '#8d979d', 0.004, 5);
    }
  }
  k.cyl(x, 0.02 + top, z, 0.085, 0.085, 0.008, '#59636a', 20);
  railing(k, x, 0.028 + top, z, 0.08, 0.075);
  ladder(k, x, z + 0.05, 0.05, 0.02 + top, 0);
  // The burner: a shield against the wind, pierced at the foot, blackened by years of soot.
  turned(
    k,
    x,
    z,
    [
      [0.02, h - 0.02],
      [0.036, h],
      [0.038, h + 0.075],
      [0.032, h + 0.075],
      [0.028, h + 0.02],
      [0.001, h + 0.018],
    ],
    (y) => (y > h + 0.05 ? '#2b2724' : '#5a5551'),
    16,
  );
  for (const [r, l, c, y] of [
    [0.05, 0.3, '#ff8a2a', h + 0.04],
    [0.03, 0.18, '#ffe08a', h + 0.045],
  ] as const) {
    const g = new T.SphereGeometry(1, 14, 14),
      q = g.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const t = (q.getY(i) + 1) / 2,
        thin = Math.sqrt(1 - t) * (0.75 + 0.5 * t);
      q.setXYZ(i, q.getX(i) * r * thin + t * t * l * 0.42, t * l, q.getZ(i) * r * thin + Math.sin(t * 6) * 0.008);
    }
    g.computeVertexNormals();
    k.add(g.translate(x, y, z), c, 1);
  }
}
/** Glazed vault along x: ribs of white steel over panes that glow at night. */
export function vault(p: Plot, x: number, y: number, z: number, w: number, d: number) {
  const sides = 6;
  for (let i = 0; i < sides; i++) {
    const [a, b] = [i, i + 1].map((q) => (q / sides) * Math.PI),
      [z0, y0, z1, y1] = [
        (-Math.cos(a) * d) / 2,
        Math.sin(a) * d * 0.42,
        (-Math.cos(b) * d) / 2,
        Math.sin(b) * d * 0.42,
      ],
      g = new T.BoxGeometry(w, 0.01, Math.hypot(z1 - z0, y1 - y0));
    g.rotateX(-Math.atan2(y1 - y0, z1 - z0));
    g.translate(x, y + (y0 + y1) / 2, z + (z0 + z1) / 2);
    p.k.add(g, '#9fd0e0', 0.35);
  }
  for (let i = 0; i <= Math.round(w / 0.3); i++)
    for (let s = 0; s < sides; s++) {
      const [a, b] = [s, s + 1].map((q) => (q / sides) * Math.PI),
        X = x - w / 2 + (i * w) / Math.round(w / 0.3);
      p.beam(
        [X, y + Math.sin(a) * d * 0.43, z - (Math.cos(a) * d) / 2],
        [X, y + Math.sin(b) * d * 0.43, z - (Math.cos(b) * d) / 2],
        0.014,
        0.014,
        '#ffffff',
      );
    }
}
/** Fields of a farm: centre, size, and what grows there (5: a pasture). The cattle and the tractor go by it. */
export function paddocks(v: number, n: number): [number, number, number, number, number][] {
  const L = n / 2,
    m = v % 2 ? 1 : -1,
    far = -m,
    l: [number, number, number, number][] =
      v % 3 === 0
        ? [
            [far * 1.3, L - 1.1, 3.1, 2.0],
            [far * 2.05, -1.0, 1.6, 3.6],
            [far * 0.55, -1.0, 1.35, 3.6],
            [m * 1.8, -0.4, 2.2, 1.1],
            [m * 1.8, -2.0, 2.2, 1.8],
          ]
        : [
            [far * 1.3, L - 0.75, 3.1, 1.3],
            [far * 1.3, 0.75, 3.1, 1.7],
            [far * 1.3, -1.6, 3.1, 2.6],
            [m * 1.25, -1.35, 1.1, 3.1],
            [m * 2.35, -1.35, 1.0, 3.1],
          ];
  return l.map((q, i) => [...q, (i * 5 + v * 7 + (i > 2 ? 1 : 0)) % 6]);
}

/** One drawing per type. */
/** Hangar of arched steel whose doors look at the runway, one kept open on its workshop. `s`: 1 for a span of a cell. */
function hangar(p: Plot, x: number, z: number, s: number, open: boolean, door: string) {
  const { k } = p,
    vault = (r: number, d: number, at: number, c: string) => {
      const g = new T.CylinderGeometry(r, r, d, 28, 1, true, -Math.PI / 2, Math.PI);
      k.add(
        g
          .rotateX(-Math.PI / 2)
          .scale(1, 0.72, 1)
          .translate(0, 0.14, at),
        c,
      );
    };
  p.put(
    x,
    z,
    0,
    () => {
      vault(0.54, 0.86, 0, '#c3cace');
      for (let i = 0; i <= 6; i++) vault(0.546, 0.014, (i / 6 - 0.5) * 0.86, '#a4aeb3');
      for (const e of [-1, 1]) k.box(e * 0.535, 0, 0, 0.014, 0.15, 0.86, '#c3cace');
      for (const e of [-1, 1]) {
        const c = open && e < 0 ? '#23282d' : '#e6eaeb',
          wall = new T.CircleGeometry(0.535, 28, 0, Math.PI);
        if (e < 0) wall.rotateY(Math.PI);
        k.add(wall.scale(1, 0.72, 1).translate(0, 0.14, e * 0.425), c).box(0, 0, e * 0.425, 1.07, 0.145, 0.006, c);
      }
      if (open) {
        // Doors pushed aside, lamps on inside, an engine on its trolley and the tool chest.
        for (const e of [-1, 1]) k.box(e * 0.43, 0, -0.435, 0.2, 0.36, 0.012, door);
        k.box(0, 0.38, -0.426, 0.5, 0.012, 0.008, '#fff0c0', 0.8)
          .box(-0.16, 0.03, -0.5, 0.06, 0.06, 0.12, '#d5dadd')
          .box(-0.16, 0, -0.5, 0.08, 0.02, 0.14, '#33373b')
          .box(0.16, 0, -0.49, 0.12, 0.09, 0.05, '#c8543f')
          .box(0.16, 0.09, -0.49, 0.126, 0.006, 0.056, '#8b979d');
      } else {
        for (let i = 0; i < 6; i++)
          k.box(-0.4 + i * 0.16, 0, -0.432, 0.15, 0.37 - Math.abs(i - 2.5) * 0.045, 0.012, door).box(
            -0.32 + i * 0.16,
            0,
            -0.439,
            0.006,
            0.3,
            0.004,
            '#59636a',
          );
        k.box(0, 0.41, -0.435, 0.44, 0.055, 0.01, WHITE);
      }
    },
    s,
    0.02,
  );
}
/** No runway stays under the snow. */
const SWEPT = 0.001;
/** Airport of any size, drawn from the same plan as the planes that roll on it: see airfields.ts. */
function airfield(p: Plot, f: Airfield, big: boolean) {
  const { k, L } = p,
    { scale: q, exit: E, runway: R } = f,
    [home] = f.rows,
    // Everything that touches a plane grows with it; people, doors and cars do not.
    g = Math.max(1, q / (big ? 1.6 : 1.2)),
    TAR = '#6a6e72',
    YELLOW = '#f0c53a',
    // Tarmac laid a hair higher than the grass, lines a hair higher than the tarmac.
    line = (x: number, z: number, w: number, d: number, c = YELLOW) => k.box(x, 0.0262, z, w, 0.0016, d, c),
    top = Math.min(...f.rows.map((r) => r.lane)),
    end = home.z + 0.62 * q,
    wide = Math.max(...home.xs) + 0.62 * q;
  p.ground(LAWN);
  p.swept = SWEPT;
  p.runway(R, L * 2 - 0.24, 0.62 * q);
  // Numbers and touchdown marks at both ends.
  for (const s of [-1, 1])
    for (const e of [-1, 1])
      for (let i = 0; i < 3; i++)
        line(s * (L - 0.75 - i * 0.24), R + e * (0.1 + i * 0.02) * q, 0.13, 0.03 * q, '#ffffff');
  for (const s of [-1, 1]) {
    // From the edge of the runway to the far side of the last lane.
    p.flat(s * E, (R + 0.31 * q + home.lane + 0.13 * q) / 2, 0.26 * q, home.lane - R - 0.18 * q, TAR);
    line(s * E, (R + home.lane) / 2, 0.014, home.lane - R);
    // One holds here until the runway is free.
    line(s * E, R + 0.46 * q, 0.24 * q, 0.012).box(s * E, 0.0262, R + 0.5 * q, 0.24 * q, 0.0016, 0.012, YELLOW);
    for (let i = 0; i < 8; i++)
      for (const e of [-1, 1])
        k.cyl(
          s * E + e * 0.16 * q,
          0.02,
          R + 0.45 * q + (i / 7) * (home.lane - R - 0.6 * q),
          0.008,
          0.007,
          0.02,
          '#4f8fd0',
          10,
        );
  }
  p.flat(0, (top + end) / 2 + 0.06, wide * 2, end - top + 0.14 * q, '#b7bab8', -0.6);
  for (const r of f.rows) {
    p.flat(0, r.lane, E * 2 - 0.26 * q, 0.26 * q, TAR);
    line(0, r.lane, E * 2, 0.014);
    for (const x of r.xs) {
      line(x, (r.lane + r.z) / 2 + 0.17 * q, 0.012, r.z - r.lane + 0.34 * q);
      line(x, r.z + 0.36 * q, 0.1, 0.014);
      for (const e of [-1, 1]) line(x + e * 0.545 * q, r.z, 0.008, 1.05 * q, '#ffffff');
      // Cones, power unit and baggage train wait beside the nose.
      k.box(x - 0.34 * q, 0.024, r.z + 0.42 * q, 0.07, 0.045, 0.045, '#e6b23a').box(
        x - 0.34 * q,
        0.069,
        r.z + 0.42 * q,
        0.05,
        0.012,
        0.035,
        '#59636a',
      );
      for (let i = 0; i < 3; i++)
        k.box(x - 0.44 * q, 0.036, r.z + (0.28 - i * 0.09) * q, 0.045, 0.03, 0.06, i % 2 ? '#a9835a' : '#5d7180').box(
          x - 0.44 * q,
          0.026,
          r.z + (0.28 - i * 0.09) * q,
          0.05,
          0.01,
          0.066,
          '#33373b',
        );
      for (const e of [-1, 1]) k.cyl(x + e * 0.5 * q, 0.024, r.z - 0.4 * q, 0.008, 0.001, 0.028, '#e2683c', 10);
    }
  }
  // Terminal: glass between white ribs under a roof like a wing, a bridge to the door of each plane.
  const D = big ? 1.05 * g : Math.min(0.62 * g, L - end - 0.95),
    z = end + 0.14 + D / 2,
    W = wide * 2 - (big ? 0.6 : 0.5),
    H = (big ? 0.52 : 0.4) * (1 + (g - 1) * 0.8),
    m = Math.round(W / 0.24);
  k.box(0, 0.02, z, W, H, D, '#dfe6e9')
    .box(0, 0.05, z, W + 0.012, H * 0.42, D + 0.012, GLASS, 0.45)
    .box(0, 0.05 + H * 0.5, z, W + 0.012, H * 0.38, D + 0.012, GLASS, 0.45)
    .box(0, 0.02 + H * 0.46, z, W + 0.03, 0.022, D + 0.03, WHITE);
  for (let i = 0; i <= m; i++)
    for (const e of [-1, 1]) k.box((i / m - 0.5) * W, 0.02, z + e * (D / 2 + 0.008), 0.014, H, 0.016, WHITE);
  k.add(arch(W + 0.24, D + 0.22, 0.13 * (big ? 1.6 : 1) * g).translate(0, 0.02 + H, z), '#eef2f3');
  for (let i = 0; i < Math.round(W / 0.7); i++)
    k.box(
      ((i + 0.5) / Math.round(W / 0.7) - 0.5) * W,
      0.02 + H + 0.12 * (big ? 1.6 : 1) * g,
      z,
      0.3,
      0.02,
      D * 0.3,
      '#6f8fa3',
      0.35,
    );
  for (const x of home.xs) {
    // The bridge leaves the first floor, stands on two legs, and ends in a hood against the fuselage.
    const from = end + 0.14,
      X = x + 0.17 * q,
      to = home.z + 0.33 * q;
    k.box(X, 0.115 * g, (from + to) / 2, 0.075 * g, 0.075 * g, from - to, '#e4e9eb')
      .box(X, 0.13 * g, (from + to) / 2, 0.075 * g + 0.004, 0.035 * g, (from - to) * 0.9, '#3a5a6e', 0.4)
      .box(X - 0.05 * q, 0.11 * g, to, 0.12 * q, 0.09 * g, 0.09 * g, '#c9d2d6')
      .box(X - 0.1 * q, 0.108 * g, to, 0.02 * g, 0.094 * g, 0.094 * g, '#33373b');
    for (const u of [0.15, 0.8]) k.box(X, 0.02, to + (from - to) * u, 0.02 * g, 0.1 * g, 0.02 * g, STEEL);
  }
  // Doors on the street side, canopy, sign.
  const front = z + D / 2;
  k.box(0, 0.16, front + 0.11, W * 0.62, 0.014, 0.22, WHITE).box(
    0,
    0.174,
    front + 0.215,
    W * 0.62,
    0.02,
    0.01,
    '#3f7fa8',
  );
  for (let i = 0; i < 6; i++) k.cyl(((i / 5) * 2 - 1) * W * 0.29, 0.02, front + 0.2, 0.008, 0.008, 0.14, STEEL, 12);
  for (let i = 0; i < 4; i++) k.box((i - 1.5) * W * 0.14, 0.03, front + 0.013, 0.11, 0.11, 0.006, '#23323c', 0.2);
  // Tower, hangars, fuel, fire tender, all beyond the wings of whoever rolls by.
  const side = L - 0.62 * g;
  p.tower(side, end + (big ? 1.4 : 0.35) * g, (big ? 1.9 : 1.15) * g);
  if (f.rows.length > 1) {
    hangar(p, -side + (big ? 0 : 0.02), home.z + (big ? -0.05 : 0.1), (big ? 1.12 : 1.02) * g, true, '#3f7fa8');
    if (big) {
      hangar(p, side, home.z - 0.05, 1.12 * g, false, '#3f7fa8');
      hangar(p, -side, home.z + 1.4 * g, 1.12 * g, false, '#3f7fa8');
    } else p.block(side, home.z - 0.05, 0.7, 0.5, 2, '#dfe3e2', '#59636a', 0.2);
    for (let i = 0; i < (big ? 4 : 3); i++) p.tank(-L + 0.3 + i * 0.34, L - 0.32, 0.12, 0.26, WHITE, '#3f7fa8');
  }
  // Windsock near the runway, floodlights over the apron.
  sock(k, -L + 0.3, R + 0.62 * q);
  for (const r2 of f.rows)
    for (let i = 0; i < r2.xs.length - 1; i++) {
      const x = (r2.xs[i] + r2.xs[i + 1]) / 2;
      if (r2 === home)
        k.cyl(x, 0.02, end + 0.05, 0.009, 0.007, 0.5, '#8b979d', 12).box(
          x,
          0.5,
          end + 0.02,
          0.11,
          0.028,
          0.03,
          '#fff3cf',
          1,
        );
    }
  // Car parks either side of the way to the doors.
  const depth = L - 0.14 - front - 0.36,
    P = f.rows.length > 1 ? (L - 1.3) * 0.72 : L * 0.62;
  if (depth > 0.35) for (const s of [-1, 1]) p.park(s * (P / 2 + 0.3), front + 0.36 + depth / 2, P, depth);
  p.flat(0, front + 0.22 + (L - front - 0.22) / 2, 0.42, L - front - 0.22, ASPH, 1).mouth(0, 0.36, front + 0.3);
  p.lamp(-0.26, L - 0.3)
    .lamp(0.26, L - 0.3)
    .lamp(P + 0.42, L - 0.5)
    .lamp(-P - 0.42, L - 0.5);
  if (f.rows.length > 1)
    p.row(L - 0.2, L - 0.9, L - 0.2, L - 0.2, 3).row(P + 0.62, L - 0.16, L - 0.4, L - 0.16, big ? 4 : 2);
}
/** Roof curved from front to back, closed at both ends. Its foot at 0, seen from every side. */
function arch(w: number, d: number, h: number) {
  const s = new T.Shape(),
    N = 20,
    at = (i: number): P2 => [(i / N - 0.5) * d, 0.02 + Math.cos((i / N - 0.5) * Math.PI) ** 0.8 * h];
  s.moveTo(-d / 2, 0);
  for (let i = 0; i <= N; i++) s.lineTo(...at(i));
  s.lineTo(d / 2, 0);
  const g = new T.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, steps: 1 });
  return g.translate(0, 0, -w / 2).rotateY(Math.PI / 2);
}
/** Windsock on its mast. */
function sock(k: Kit, x: number, z: number) {
  k.cyl(x, 0.02, z, 0.01, 0.008, 0.42, '#d5d9da', 12);
  for (let i = 0; i < 4; i++) {
    const g = new T.CylinderGeometry(0.034 - i * 0.004, 0.038 - i * 0.004, 0.05, 14, 1, false).rotateZ(
      Math.PI / 2 + 0.12,
    );
    k.add(g.translate(x + 0.04 + i * 0.05, 0.42 - i * 0.006, z), i % 2 ? WHITE : '#e2683c');
  }
}
/** The base of before 1.9, too small for a runway. */
function station(p: Plot) {
  const { k } = p;
  p.ground('#c3bfb2').flat(0.65, 0.55, 1.4, 1.5, '#8d9296', 1);
  p.shed(-0.75, -0.75, 1.2, 0.5, 1.0, '#a84c3c', '#56636d', false, '#f3efe6').block(
    0.75,
    -0.95,
    1.1,
    0.5,
    2,
    WHITE,
    RED,
  );
  // Its planes stand in front of the shed, see Life.
  k.cyl(-0.85, 0.021, 0.75, 0.36, 0.36, 0.006, '#59636a', 22)
    .cyl(-0.85, 0.024, 0.75, 0.31, 0.31, 0.005, '#6a7278', 22)
    .box(-0.92, 0.03, 0.75, 0.03, 0.002, 0.24, '#ffffff', 0.5)
    .box(-0.78, 0.03, 0.75, 0.03, 0.002, 0.24, '#ffffff', 0.5)
    .box(-0.85, 0.03, 0.75, 0.12, 0.002, 0.03, '#ffffff', 0.5);
  k.box(1.2, 0.02, -0.35, 0.24, 1.0, 0.24, '#a84c3c').windows(1.2, 0.05, -0.35, 0.24, 0.24, 4, 0.24, 1, 1);
  k.van(-0.6, -0.05, RED, '#ffffff').van(-0.95, -0.05, RED, '#ffffff');
  p.fence(0.1, '#8b979d', [0, 0.8]).lamp(0, 1.2);
}
const PLANS: Record<string, (p: Plot) => void> = {
  farm(p) {
    const { k, L, v } = p,
      m = v % 2 ? 1 : -1,
      barn = p.pick(['#a8432f', '#8a5f3c', '#6b7f88', '#b06a3c']);
    p.ground(LAWN);
    // Farmyard on one side of the street, a dirt track to the far fields.
    p.flat(m * 1.75, L - 1.15, 2.2, 2.1, DIRT, 1).flat(m * 0.5, 0, 0.3, p.n - 0.1, DIRT, 1);
    p.mouth(m * 2.15, 0.4, L - 0.62);
    p.shed(m * 2.2, L - 1.6, 1.1, 0.46, 0.75, barn, '#5f6a4c', true, '#f3efe6');
    p.put(m * 1.25, L - 0.65, m * -0.5 * Math.PI, () => {
      k.box(0, 0.02, 0, 0.62, 0.32, 0.46, '#f4ecd8').windows(0, 0.05, 0, 0.62, 0.46, 1, 0.27, 4, 3);
      k.gable(0, 0.34, 0, 0.54, 0.2, 0.7, p.pick(['#c25b40', '#5d7180', '#8a5f3c']), true);
      k.box(0.18, 0.42, 0.05, 0.06, 0.18, 0.06, '#b0a999').box(0, 0.02, 0.235, 0.09, 0.18, 0.012, '#4a3526');
    });
    for (let i = 0; i < 2 + (v % 2); i++)
      p.tank(m * (2.72 - i * 0.02), L - 0.32 - i * 0.32, 0.13, 0.72 - i * 0.1, '#cfd6da', '#8b98a0');
    p.truck(m * 1.7, L - 0.7, p.r(0, 6), '#3f8a45', '#c9a94e');
    for (let i = 0; i < 9; i++) {
      const g = new T.CylinderGeometry(0.075, 0.075, 0.11, 12);
      g.rotateZ(Math.PI / 2);
      g.translate(m * (1.0 + (i % 5) * 0.13), 0.095 + (i > 4 ? 0.13 : 0), L - 1.85);
      k.add(g, '#d9bd6a');
    }
    // Parcels around, each with its own crop.
    const far = m * -1;
    for (const q of paddocks(v, p.n)) p.crop(...q);
    // Scarecrow, hedges, a few big trees.
    k.box(far * 1.4, 0.02, 0.2, 0.02, 0.26, 0.02, '#7c5a3a').box(far * 1.4, 0.18, 0.2, 0.2, 0.05, 0.03, '#3b6a9e');
    p.row(-L + 0.12, -L + 0.12, L - 0.12, -L + 0.12, 13, 1.1).row(m * (L - 0.1), L - 0.2, m * (L - 0.1), 0, 4, 1.5);
  },
  quarry(p) {
    const { k, L, v } = p,
      stone = p.pick(QUARRY);
    p.ground('#c9bda2');
    benches(k, L, p.n, stone, v);
    for (let i = 0; i < 16; i++) boulder(k, p.r(-1.0, L - 0.4), 0.02, p.r(-0.1, 0.4), p.r(0.03, 0.08), i, stone);
    // Crusher and screens under one roof, belts and sorted heaps.
    p.digger(0.5, -0.12, Math.PI + p.r(-0.5, 0.5)).digger(-0.9, 0.2, p.r(1, 2), '#d98a2b');
    // Concrete base, clad tower, gallery and stairs, and the hopper where trucks tip.
    k.box(-0.2, 0.02, 0.95, 0.54, 0.16, 0.46, '#a9a69c').box(-0.2, 0.18, 0.95, 0.46, 0.4, 0.38, '#8d99a0');
    k.gable(-0.2, 0.58, 0.95, 0.52, 0.1, 0.44, '#5d7180');
    for (const s of [-1, 1])
      for (const y of [0.26, 0.42]) k.box(-0.2 + s * 0.11, y, 0.95 + 0.192, 0.09, 0.07, 0.006, '#5b7386', 0.3);
    k.box(0.05, 0.36, 0.95, 0.09, 0.012, 0.46, '#59636a');
    for (const z of [0.73, 0.95, 1.17]) k.box(0.092, 0.372, z, 0.006, 0.07, 0.006, '#e8a321');
    k.box(0.092, 0.44, 0.95, 0.006, 0.006, 0.46, '#e8a321').box(0.092, 0.02, 0.73, 0.012, 0.34, 0.012, '#59636a');
    for (let i = 0; i < 9; i++) k.box(0.092, 0.05 + i * 0.036, 1.4 - i * 0.026, 0.07, 0.006, 0.024, '#59636a');
    p.beam([-0.2, 0.62, 0.72], [-0.2, 0.36, 0.46], 0.26, 0.012, '#59636a');
    const heaps: P2[] = [
      [-1.75, 1.1],
      [-1.5, 1.95],
      [0.7, 1.85],
    ];
    heaps.forEach(([x, z], i) => {
      p.heap(x, z, 0.42 - i * 0.05, 0.42 - i * 0.07, ['#d9d2bf', '#a8a193', '#c4b48c'][(i + v) % 3]);
      p.belt([-0.2, 0.32, 0.95], [x * 0.93, 0.5 - i * 0.05, z * 0.97]);
    });
    p.block(1.6, 1.95, 0.7, 0.36, 1, WHITE, '#3f7fa8', 0.26)
      .truck(1.55, 1.2, 1.4, '#e8a321', stone)
      .truck(0.2, 2.15, Math.PI / 2, '#d98a2b', stone)
      .truck(0.9, 0.7, 2.6, '#e8a321')
      .lamp(-0.7, 1.4, 0.7)
      .lamp(1.1, 0.4, 0.7);
  },
  mine(p) {
    const { k, L, v } = p,
      m = v % 2 ? 1 : -1,
      brick = p.pick(['#9c4534', '#a8664a', '#8d99a0']);
    p.ground(DIRT);
    // Headframe: legs, winding wheels, back stays.
    const X = m * 0.3,
      Z = -0.5,
      H = 1.75;
    headframe(k, X, Z, H);
    shaftHall(k, X, Z - 0.05, brick);
    // The winding house behind: brick piers, tall windows, and the two ropes that leave by the gable for the wheels.
    p.shed(X, Z + 1.3, 0.8, 0.42, 0.55, brick, '#5d7180', true);
    for (const s of [-1, 1])
      rod(k, [X + s * 0.07, 0.5, Z + 1.05], [X + s * 0.07, H + 0.285, Z + 0.04], 0.005, '#33373b', 0.005, 6);
    // Washery, silos over the railway, waste tips.
    p.works(m * -1.45, -0.4, 1.0, 0.7, 0.9, '#8d99a0').stack(m * -2.05, -1.05, 0.09, 1.5);
    p.belt([X - m * 0.2, 0.42, Z], [m * -1.0, 0.75, -0.4], '#c79a3a');
    for (let i = 0; i < 3; i++) p.tank(m * (-1.85 + i * 0.36), 0.62, 0.16, 0.62, '#cfd6da', '#8b98a0');
    p.flat(0, 1.02, p.n - 0.1, 0.24, '#8d8578', 1);
    for (const s of [-0.05, 0.05]) k.box(0, 0.03, 1.02 + s, p.n - 0.1, 0.012, 0.014, '#6a6e72');
    for (let i = 0; i < 6; i++)
      k.box(-1.9 + i * 0.42, 0.055, 1.02, 0.36, 0.1, 0.15, p.pick(['#6d4c3a', '#59636a', '#8a5a3c'])).box(
        -1.9 + i * 0.42,
        0.15,
        1.02,
        0.3,
        0.03,
        0.11,
        '#2e2b2a',
      );
    p.heap(m * 1.75, -1.7, 0.85, 0.95, '#6b5a4c')
      .heap(m * 0.75, -1.95, 0.6, 0.55, '#7a6856')
      .heap(m * 1.95, -0.65, 0.5, 0.4, '#5d4f44')
      .belt([X + m * 0.2, 0.5, Z - 0.2], [m * 1.6, 1.05, -1.65], '#c79a3a');
    p.block(m * 1.65, 1.95, 1.1, 0.5, 2, brick, '#5d7180').park(m * 0.35, 1.95, 1.1, 0.55);
    p.truck(m * -1.3, 1.8, 1.2, '#e8a321', '#3a3532')
      .digger(m * 1.35, 0.2, 2, '#e8a321')
      .fence(0.12, '#8b979d', [m * -0.7, 0.8]);
    p.row(m * -L + m * 0.2, 2.2, m * -0.2 - m * 1.2, 2.3, 4);
  },
  dump(p) {
    const { k, v } = p,
      m = v % 2 ? 1 : -1;
    p.ground('#a99a7c')
      .flat(0, 0.55, 2.7, 1.55, '#8f8b82', 1)
      .flat(m * 0.2, 1.2, 0.5, 0.5, '#77756f', 2);
    // The landfill itself, behind: a hill in terraces, half of it already covered with earth and grass.
    const crest = (x: number, z: number) =>
        0.5 * Math.exp(-(((x + m * 0.35) / 0.75) ** 2) - ((z + 0.85) / 0.34) ** 2) +
        0.34 * Math.exp(-(((x - m * 0.75) / 0.42) ** 2) - ((z + 0.8) / 0.3) ** 2),
      mix = ['#8a8172', '#7a7467', '#9a8f7c', '#6f6a60', '#8f7f66'],
      N = 26,
      g = new T.PlaneGeometry(2.7, 1.1, N, 12);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, -0.83);
    const q = g.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const x = q.getX(i),
        z = q.getZ(i),
        h = crest(x, z);
      q.setY(i, 0.024 + h + (h > 0.06 ? Math.sin(x * 23 + z * 31) * Math.sin(z * 19 - x * 11) * 0.022 : 0));
    }
    smooth(k, g, (i) => {
      const x = q.getX(i) * m;
      return crest(q.getX(i), q.getZ(i)) < 0.03
        ? '#a99a7c'
        : x > 0.45
          ? i % 3
            ? '#7f9a55'
            : '#93895f'
          : mix[(i * 7) % 5];
    });
    // Bin bags, planks, tyres, old mattresses: what a tip is made of, seen from close.
    for (let i = 0; i < 95; i++) {
      const x = m * p.r(-1.25, 0.35),
        z = p.r(-1.3, -0.35),
        y = 0.024 + crest(x, z),
        t = p.r();
      if (y < 0.05 && t > 0.3) continue;
      if (t < 0.5)
        ball(
          k,
          x,
          y + 0.008,
          z,
          p.r(0.014, 0.026),
          p.pick(['#22252a', '#e9e8e2', '#2c4a7a', '#33373b', '#c9d0c4']),
          1,
          0.72,
          p.r(0.8, 1.3),
        );
      else if (t < 0.66) {
        const w = new T.TorusGeometry(0.02, 0.0085, 6, 12);
        w.rotateX(Math.PI / 2 + p.r(-0.7, 0.7));
        w.translate(x, y + 0.008, z);
        smooth(k, w, '#1f2124');
      } else if (t < 0.84)
        p.beam(
          [x, y, z],
          [x + p.r(-0.09, 0.09), y + p.r(0, 0.05), z + p.r(-0.08, 0.08)],
          0.012,
          0.005,
          p.pick(['#a87f52', '#c2a077', '#7c5a3a']),
        );
      else
        p.beam(
          [x, y + 0.004, z],
          [x + 0.05, y + p.r(0.01, 0.05), z + p.r(-0.05, 0.05)],
          p.r(0.03, 0.06),
          0.012,
          p.pick(['#e7e2d6', '#7fa3b8', '#c98f7a']),
        );
    }
    // Sorted skips along the quay: scrap, green waste, wood, cardboard, rubble. People tip from the ramp behind.
    const skip = (x: number, z: number, c: string, fill: string, kind: number) =>
      p.put(x, z, 0, () => {
        const w = 0.17,
          d = 0.4,
          h = 0.1;
        k.box(0, 0.034, 0, w, 0.008, d, c);
        for (const s of [-1, 1]) {
          p.beam([s * w * 0.46, 0.09, -d / 2], [s * w * 0.46, 0.09, d / 2], 0.008, h, c);
          for (let i = -2; i <= 2; i++) k.box(s * (w * 0.46 + 0.006), 0.04, i * 0.082, 0.008, h - 0.004, 0.012, c);
          k.cyl(s * 0.06, 0.02, d * 0.42, 0.012, 0.012, 0.016, '#33373b', 8);
        }
        p.beam([0, 0.04, -d / 2], [0, 0.138, -d / 2 - 0.05], w, 0.008, c).beam(
          [0, 0.04, d / 2],
          [0, 0.138, d / 2 + 0.05],
          w,
          0.008,
          c,
        );
        for (let i = 0; i < 9; i++) {
          const X = p.r(-0.05, 0.05),
            Z = p.r(-0.17, 0.17);
          if (kind === 0)
            p.beam(
              [X, 0.1, Z],
              [X + p.r(-0.05, 0.05), p.r(0.13, 0.19), Z + p.r(-0.07, 0.07)],
              0.012,
              0.006,
              i % 3 ? fill : '#b5563f',
            );
          else if (kind === 1) ball(k, X, 0.12, Z, p.r(0.026, 0.042), i % 2 ? fill : '#7d9a4a', 1, 0.7, 1);
          else if (kind === 2)
            p.beam(
              [X, 0.12, Z - 0.07],
              [X + p.r(-0.03, 0.03), p.r(0.12, 0.16), Z + 0.07],
              0.016,
              0.01,
              i % 2 ? fill : '#8a6a48',
            );
          else ball(k, X, 0.115, Z, p.r(0.022, 0.034), i % 2 ? fill : '#b9b4a6', 1, 0.75, 1.1);
        }
      });
    const hues = ['#2f6f9e', '#3d8a4f', '#b8862e', '#7a4a9c', '#a8473a'];
    for (let i = 0; i < 4; i++)
      skip(m * (0.95 - i * 0.3), 0.18, hues[(i + v) % 5], ['#8b979d', '#5b8a3f', '#b98a5a', '#8f8a7e'][i], i);
    k.box(m * 0.5, 0.02, -0.12, 1.25, 0.09, 0.14, '#b5b1a5');
    for (let i = 0; i < 8; i++) k.box(m * (1.1 - i * 0.17), 0.11, -0.055, 0.006, 0.045, 0.006, '#d8a53a');
    k.box(m * 0.5, 0.15, -0.055, 1.22, 0.006, 0.006, '#d8a53a');
    // Baled cardboard and flattened cars waiting for the lorry.
    for (let i = 0; i < 7; i++) {
      const y = i > 4 ? 0.075 : 0.02;
      p.put(m * (-0.72 - (i % 5) * 0.1 - (i > 4 ? 0.05 : 0)), 0.12, 0, () => {
        k.box(0, y, 0, 0.088, 0.052, 0.11, ['#b9925f', '#a9835a', '#c9a878'][i % 3]);
        for (const e of [-0.03, 0.03]) k.box(0, y - 0.001, e, 0.09, 0.054, 0.003, '#4d5257');
      });
    }
    // Glass and paper banks, with their round lids; weighbridge and office at the gate.
    ['#3d8a4f', '#2f6f9e', '#d8a53a'].forEach((c, i) => {
      const x = m * (-1.12 + i * 0.13),
        o = new T.SphereGeometry(0.052, 12, 8);
      o.scale(1, 1.15, 1);
      o.translate(x, 0.075, 0.66);
      smooth(k, o, c);
      k.cyl(x, 0.085, 0.708, 0.013, 0.013, 0.012, '#1d2024', 8);
    });
    k.box(m * 0.95, 0.02, 1.02, 0.42, 0.19, 0.24, '#eceeea').windows(m * 0.95, 0.03, 1.02, 0.42, 0.24, 1, 0.18, 4, 2);
    k.box(m * 0.95, 0.21, 1.02, 0.48, 0.02, 0.3, '#2f7d57').vent(m * 0.85, 0.23, 1.02);
    p.digger(m * -0.55, -0.32, Math.PI + p.r(-0.5, 0.5))
      .truck(m * -0.35, 0.75, m * 1.5, '#2f7d57')
      .car(m * 0.35, 0.62, 1.4)
      .car(m * 0.62, 0.7, 1.7);
    for (const x of [-1.22, -1.0])
      k.cyl(m * x, 0.02, 1.1, 0.01, 0.01, 0.4, '#8b979d', 6).cyl(m * x, 0.42, 1.1, 0.022, 0.026, 0.02, '#d8c24a', 8);
    p.fence(0.16, '#8b979d', [m * 0.2, 0.5])
      .row(-1.3, -1.36, 1.3, -1.36, 7, 1.05)
      .row(m * -1.36, -0.9, m * -1.36, 0.9, 5, 1);
  },
  recycler(p) {
    const { k, v } = p,
      m = v % 2 ? 1 : -1;
    p.ground('#c9cbc4');
    p.shed(m * -0.45, -0.7, 1.7, 0.6, 1.0, '#8fb58a', '#4f7a56', true, '#33473a');
    // Sorted bales behind concrete walls.
    ['#3b7a9e', '#d9a53a', '#c8543f', '#8b98a0'].forEach((c, i) => {
      const x = -1.05 + i * 0.56;
      k.box(x - 0.28, 0.02, 0.28, 0.04, 0.24, 0.5, '#b0a999').box(x, 0.02, 0.03, 0.56, 0.24, 0.04, '#b0a999');
      for (let j = 0; j < 7; j++)
        // Pressed bales, with the wire that holds them.
        for (const [w, h, d, q] of [
          [0.13, 0.1, 0.13, c],
          [0.0045, 0.103, 0.133, '#3a4147'],
        ] as const)
          for (const e of w > 0.1 ? [0] : [-0.035, 0.035])
            k.box(x + ((j % 3) - 1) * 0.15 + e, 0.02 + (j > 3 ? 0.103 : 0), 0.18 + (j % 2) * 0.15, w, h, d, q);
    });
    p.belt([m * 1.05, 0.08, -0.9], [m * 0.35, 0.62, -0.7]).heap(m * 1.12, -1.0, 0.24, 0.24, '#8a8172');
    p.truck(-0.6, 0.95, Math.PI / 2, '#2f7d57')
      .truck(0.35, 1.1, -Math.PI / 2, '#2f7d57')
      .digger(m * 0.95, -0.3, 2);
    p.block(m * 1.1, 1.05, 0.5, 0.4, 2, WHITE, '#4f7a56').fence(0.12, '#6fa07a', [m * -0.3, 0.7]);
    p.row(-1.35, -1.36, 1.35, -1.36, 7, 0.9);
  },
  hospital(p) {
    const { k, v } = p,
      m = v % 2 ? 1 : -1,
      wall = p.pick(['#eef1f4', '#f1f6f7', '#f3ead6']),
      trim = p.pick(['#3f7fa8', '#2a9d8f', '#5d7180']);
    p.ground(LAWN).flat(0, 1.05, 2.9, 0.85, ASPH);
    // Ward tower, long low wing, technical block linked by a glass bridge.
    p.block(m * -0.45, -0.55, 1.25, 0.62, 5, wall, trim, 0.24, 0.02, false)
      .block(m * 0.8, -0.55, 0.9, 0.5, 3, wall, trim)
      .block(m * -0.2, 0.2, 1.9, 0.56, 2, wall, trim)
      .block(m * -0.45, -1.15, 1.7, 0.34, 2, wall, trim);
    k.box(m * 0.27, 0.5, -0.55, 0.24, 0.16, 0.16, GLASS, 0.4);
    // Heliport on the roof.
    k.cyl(m * -0.45, 1.235, -0.55, 0.27, 0.27, 0.035, '#59636a', 36)
      .box(m * -0.45 - 0.07, 1.271, -0.55, 0.03, 0.003, 0.24, '#ffffff', 0.6)
      .box(m * -0.45 + 0.07, 1.271, -0.55, 0.03, 0.003, 0.24, '#ffffff', 0.6)
      .box(m * -0.45, 1.271, -0.55, 0.12, 0.003, 0.03, '#ffffff', 0.6);
    // Emergency entrance and red crosses.
    k.box(m * 0.42, 0.24, 0.6, 0.62, 0.035, 0.34, RED);
    for (const x of [-0.27, 0.27]) k.box(m * 0.42 + x, 0.02, 0.73, 0.025, 0.22, 0.025, '#ffffff');
    for (const [x, y, z] of [
      [m * -0.6, 0.42, 0.487],
      [m * -0.45, 1.0, -0.235],
    ])
      k.box(x, y, z, 0.06, 0.18, 0.012, RED, 0.7).box(x, y + 0.06, z, 0.18, 0.06, 0.012, RED, 0.7);
    k.van(m * 0.28, 0.66, '#ffffff', RED).van(m * 0.55, 0.92, '#ffffff', RED, 0.24, 0.5);
    p.park(m * -0.75, 1.05, 1.2, 0.8)
      .row(-1.38, -1.35, 1.38, -1.35, 7)
      .row(m * 1.38, -1, m * 1.38, 0.4, 4);
    p.lamp(0.05, 1.3).lamp(m * 1.2, 1.3);
    k.bench(m * 1.1, 0.3).bench(m * 1.1, 0.12);
  },
  univ(p) {
    const { k, v } = p,
      old = v % 3 !== 1,
      wall = old ? p.pick(['#f4ecd8', '#a84c3c', '#e9dcc3']) : '#dfe9ea',
      roof = old ? p.pick(['#5d7180', '#c25b40']) : '#a9aca6';
    p.ground(LAWN);
    p.flat(0, 0.3, 0.22, 2.3, PAVE, 1).flat(0, 0.35, 2.2, 0.18, PAVE, 1);
    const wing = (x: number, z: number, w: number, d: number, f: number) => {
      k.box(x, 0.02, z, w, f * 0.26, d, wall).windows(
        x,
        0.02,
        z,
        w,
        d,
        f,
        0.26,
        Math.round(Math.max(2, w / 0.15)),
        Math.round(Math.max(2, d / 0.15)),
      );
      old
        ? k.hip(x, 0.02 + f * 0.26, z, w + 0.05, 0.17, d + 0.05, roof, 0.5)
        : k
            .box(x, 0.02 + f * 0.26, z, w, 0.012, d, roof)
            .rim(x, 0.02 + f * 0.26, z, w + 0.04, d + 0.04, '#eef1f2', 0.045);
      // Lecture halls make power for the laboratories.
      if (!old) {
        const y = 0.032 + f * 0.26,
          side = w < d;
        if (side) panels(k, x, y, z + 0.16, w - 0.12, d * 0.5);
        else for (const e of [-1, 1]) panels(k, x + e * w * 0.33, y, z, w * 0.24, d - 0.16);
        k.vent(side ? x : x - w * 0.12, y, side ? z - d * 0.32 : z + 0.1);
      }
    };
    // Around a court open to the street.
    wing(0, -0.95, 2.5, 0.5, 3);
    wing(-1.05, 0, 0.45, 1.4, 2);
    wing(1.05, 0, 0.45, 1.4, 2);
    if (old) {
      k.box(0, 0.02, -0.72, 0.62, 0.95, 0.2, '#fbf5e6').gable(0, 0.97, -0.72, 0.68, 0.16, 0.26, '#fbf5e6');
      for (let i = 0; i < 5; i++) k.cyl(-0.24 + i * 0.12, 0.02, -0.57, 0.024, 0.02, 0.78, '#ffffff', 8);
      const d = new T.SphereGeometry(0.26, 18, 8, 0, 6.2832, 0, Math.PI / 2);
      d.translate(0, 1.16, -0.95);
      k.cyl(0, 0.95, -0.95, 0.27, 0.27, 0.22, '#fbf5e6', 18)
        .add(d, '#6fa79a')
        .cyl(0, 1.4, -0.95, 0.03, 0.01, 0.16, '#c9a24c', 8);
    } else {
      // Library in a round glass tower: four reading floors between white slabs, slim uprights, a lantern on the roof.
      const R = 0.36,
        z = -0.72,
        floor = 0.27;
      for (let i = 0; i < 4; i++)
        k.cyl(0, 0.03 + i * floor, z, R, R, floor - 0.03, GLASS, 24, 0.35).cyl(
          0,
          (i + 1) * floor,
          z,
          R + 0.035,
          R + 0.035,
          0.03,
          '#ffffff',
          24,
        );
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        k.box(Math.sin(a) * R, 0.02, z + Math.cos(a) * R, 0.012, floor * 4, 0.012, '#dfe6e8');
      }
      k.cyl(0, 0.03 + floor * 4, z, R - 0.03, R - 0.03, 0.012, '#7fb060', 24)
        .cyl(0, 0.04 + floor * 4, z, 0.15, 0.15, 0.1, GLASS, 16, 0.5)
        .cyl(0, 0.14 + floor * 4, z, 0.17, 0.17, 0.02, '#ffffff', 16)
        .box(0, 0.02, z + R + 0.03, 0.2, 0.17, 0.1, '#ffffff')
        .box(0, 0.02, z + R + 0.082, 0.12, 0.13, 0.004, '#2b3a45');
    }
    // Library, amphitheatre, fountain, sports ground at the back of the lawn.
    k.cyl(0, 0.02, 0.35, 0.17, 0.17, 0.05, '#e4ddcc', 16).cyl(0, 0.05, 0.35, 0.14, 0.14, 0.025, '#5cb7d6', 32);
    // Open-air theatre: half a ring of stone steps, its two side walls, and the round stage they look at.
    const steps: T.Vector2[] = [new T.Vector2(0.34, 0), new T.Vector2(0.34, 0.1)];
    for (let i = 0; i < 4; i++)
      steps.push(new T.Vector2(0.31 - i * 0.05, 0.1 - i * 0.024), new T.Vector2(0.31 - i * 0.05, 0.076 - i * 0.024));
    k.add(new T.LatheGeometry(steps, 28, Math.PI / 2, Math.PI).translate(0.95, 0.02, 1.12), '#e4ddcc');
    for (const e of [-1, 1]) k.box(0.95 + e * 0.245, 0.02, 1.125, 0.2, 0.112, 0.022, '#cfc7b4');
    k.cyl(0.95, 0.02, 1.16, 0.15, 0.15, 0.012, '#cfc7b4', 28).box(0.95, 0.02, 1.31, 0.34, 0.02, 0.06, '#e4ddcc');
    p.flat(-0.95, 1.08, 0.72, 0.5, p.pick(['#b5654a', '#4f8fb0']), 1);
    // Lines of the court, then at each end a post that leans over it, a board, a ring.
    for (const e of [-1, 1])
      k.box(-0.95, 0.028, 1.08 + e * 0.225, 0.64, 0.0015, 0.006, '#ffffff').box(
        -0.95 + e * 0.32,
        0.028,
        1.08,
        0.006,
        0.0015,
        0.456,
        '#ffffff',
      );
    k.box(-0.95, 0.028, 1.08, 0.006, 0.0015, 0.45, '#ffffff');
    for (const s of [-1, 1]) {
      const x = -0.95 + s * 0.345;
      k.cyl(x, 0.02, 1.08, 0.009, 0.007, 0.21, '#59636a', 10)
        .box(x - s * 0.028, 0.222, 1.08, 0.064, 0.007, 0.008, '#59636a')
        .box(x - s * 0.06, 0.205, 1.08, 0.005, 0.075, 0.126, '#f5f6f4')
        .box(x - s * 0.0632, 0.218, 1.08, 0.0015, 0.03, 0.042, '#d6433a')
        .add(
          new T.TorusGeometry(0.016, 0.0022, 6, 16).rotateX(Math.PI / 2).translate(x - s * 0.082, 0.218, 1.08),
          '#e0703a',
        );
    }
    for (const x of [-0.55, 0.55]) for (const z of [-0.35, 0.12]) k.tree(x, z, p.r(0.9, 1.25));
    k.bench(-0.22, 0.6).bench(0.22, 0.6).bench(-0.22, 0.05).bench(0.22, 0.05);
    p.row(0.4, 0.62, 1.38, 0.72, 3, 0.8);
    for (const e of [-1, 1]) k.box(e * 0.8, 0.02, 1.43, 1.2, 0.05, 0.045, '#4f8a4a');
  },
  stadium,
  prison(p) {
    const { k, L } = p;
    p.ground('#aaa79c').fence(0.36, '#c9c4b6', [0, 0.36], true, 0.14);
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        k.box(x * (L - 0.14), 0.02, z * (L - 0.14), 0.18, 0.66, 0.18, '#b8b2a2')
          .box(x * (L - 0.14), 0.68, z * (L - 0.14), 0.23, 0.11, 0.23, '#ffe6a0', 0.9)
          .hip(x * (L - 0.14), 0.79, z * (L - 0.14), 0.28, 0.09, 0.28, '#5b6770', 0.2);
    // Wings around a central hub, exercise yard, gatehouse.
    k.cyl(0, 0.02, -0.35, 0.3, 0.3, 0.72, '#b0a999', 10).cyl(0, 0.74, -0.35, 0.32, 0.1, 0.14, '#6c757b', 10);
    for (const a of p.v % 2 ? [0.6, 2.2, 4.08, 5.68] : [Math.PI / 2, -Math.PI / 2, Math.PI])
      p.put(
        0,
        -0.35,
        a,
        () =>
          k
            .box(0, 0.02, 0.6, 0.36, 0.55, 0.78, '#b0a999')
            .windows(0, 0.05, 0.6, 0.36, 0.78, 2, 0.25, 3, 8, '#39434c', 0.35)
            .box(0, 0.57, 0.6, 0.4, 0.03, 0.82, '#6c757b'),
        0.85,
      );
    p.block(0, 1.1, 0.6, 0.3, 2, '#c9c4b6', '#6c757b');
    p.flat(0.75, 0.75, 0.6, 0.4, '#b5654a', 1).flat(-0.75, 0.75, 0.6, 0.4, '#8f9a6a', 1);
    for (const s of [-1, 1]) k.box(0.75 + s * 0.27, 0.02, 0.75, 0.014, 0.22, 0.014, '#59636a');
    p.lamp(0.4, 0.4, 0.7).lamp(-0.4, 0.4, 0.7);
  },
  coal(p) {
    const { k, L } = p,
      brick = p.pick(['#b9c2c6', '#a8664a', '#9aa39a']),
      duct = '#9aa5aa',
      coal = '#2b292a';
    p.ground('#a9a498');
    // Way in, and the yard where the lorries turn.
    p.flat(-0.15, 1.3, 0.62, 1.26, ASPH, 1).flat(-0.72, 0.92, 1.7, 0.5, ASPH, 1);
    const cool = (x: number, z: number) => {
      const side = [
          [0.5, 0.1],
          [0.455, 0.25],
          [0.41, 0.42],
          [0.37, 0.65],
          [0.345, 0.82],
          [0.332, 0.98],
          [0.328, 1.12],
          [0.331, 1.24],
          [0.341, 1.38],
          [0.366, 1.6],
        ] as const,
        t = new T.LatheGeometry(
          side.map(([a, b]) => new T.Vector2(a, b)),
          56,
        );
      t.translate(x, 0.02, z);
      // A shell of concrete, open at the top: the inside is seen from above.
      const inner = t
          .clone()
          .scale(0.985, 1, 0.985)
          .translate(x * 0.015, 0, z * 0.015),
        flip = inner.index!.array;
      for (let i = 0; i < flip.length; i += 3) [flip[i], flip[i + 1]] = [flip[i + 1], flip[i]];
      const back = inner.attributes.normal.array;
      for (let i = 0; i < back.length; i++) back[i] = -back[i];
      const lip = new T.TorusGeometry(0.366, 0.011, 8, 56).rotateX(Math.PI / 2).translate(x, 1.62, z);
      for (const g of [t, inner, lip]) g.userData.round = true;
      k.add(t, '#cfccc4').add(inner, '#a9a69e').add(lip, '#bdbab2').cyl(x, 0.7, z, 0.352, 0.02, 0.21, '#4d4b47', 28);
      // Lines left by the lifts of the shuttering: hoops, open in the middle.
      for (let i = 1; i < side.length - 1; i++) {
        const [r, y] = side[i],
          hoop = new T.CylinderGeometry(r + 0.002, r + 0.002, 0.005, 56, 1, true).translate(x, 0.022 + y, z);
        hoop.userData.round = true;
        k.add(hoop, '#bcb9b0');
      }
      // It stands on slanted legs, the air goes in between them; water falls into the basin below.
      k.cyl(x, 0.02, z, 0.56, 0.56, 0.025, '#b8b5ac', 48).cyl(x, 0.045, z, 0.53, 0.53, 0.004, '#4f7f94', 48);
      for (let i = 0; i < 40; i++) {
        const [a, b] = [(i * Math.PI) / 20, ((i + (i % 2 ? 1 : -1) * 0.9) * Math.PI) / 20];
        rod(
          k,
          [x + Math.sin(a) * 0.525, 0.03, z + Math.cos(a) * 0.525],
          [x + Math.sin(b) * 0.498, 0.14, z + Math.cos(b) * 0.498],
          0.008,
          '#bdbab2',
          0.008,
          6,
        );
      }
      ladder(k, x, z + 0.505, 0.12, 0.42);
    };
    cool(1.3, -1.3);
    cool(1.3, -0.15);
    // Turbine hall, then the boiler house behind it: the tallest thing after the chimney, all in sheets.
    p.works(-0.75, 0.15, 1.5, 0.6, 1.0, brick);
    const top = clad(k, -0.55, -0.75, 0.9, 1.2, 0.7, '#8e9ba2', brick === '#a8664a' ? '#b8765a' : '#5f7f8c');
    for (const x of [-0.8, -0.55, -0.3]) k.vent(x, top, -0.62);
    k.box(-0.55, top, -0.92, 0.6, 0.14, 0.2, '#76828a').rim(
      -0.55,
      top + 0.14,
      -0.92,
      0.62,
      0.22,
      '#5f6a72',
      0.02,
      0.02,
    );
    // Stairs in their cage on the side of the boiler house, one landing a floor.
    for (const [x, z] of [
      [-0.085, -0.98],
      [-0.085, -0.52],
      [0.055, -0.98],
      [0.055, -0.52],
    ])
      k.box(x, 0.02, z, 0.014, 1.2, 0.014, STEEL);
    for (let i = 0; i < 6; i++) {
      const y = 0.02 + i * 0.2,
        up = i % 2 ? 1 : -1;
      for (const x of [-0.048, 0.012])
        p.beam([x, y + 0.01, -0.75 - up * 0.17], [x, y + 0.2, -0.75 + up * 0.17], 0.006, 0.016, '#59636a');
      for (let j = 1; j < 11; j++)
        k.box(-0.018, y + 0.004 + (j / 11) * 0.19, -0.75 + up * (j / 11 - 0.5) * 0.34, 0.056, 0.004, 0.024, '#8b979d');
      k.box(-0.015, y + 0.195, -0.75 + up * 0.2, 0.15, 0.008, 0.06, '#8b979d');
      k.box(-0.015, y + 0.27, -0.75 + up * 0.228, 0.15, 0.005, 0.005, '#d9b13a');
    }
    // The smoke is washed of its dust before the chimney: a box on legs, its hoppers, the ducts in and out.
    const [fx, fz] = [-0.5, -1.42];
    k.box(fx, 0.34, fz, 0.62, 0.36, 0.3, duct).rim(fx, 0.7, fz, 0.63, 0.31, '#7d888e', 0.02, 0.02);
    for (let i = 0; i < 9; i++)
      for (const s of [-1, 1]) k.box(fx + (i - 4) * 0.075, 0.34, fz + s * 0.152, 0.01, 0.36, 0.01, '#87939a');
    for (const x of [-0.2, 0, 0.2]) {
      k.cyl(fx + x, 0.17, fz, 0.03, 0.135, 0.17, '#87939a', 4).cyl(fx + x, 0.1, fz, 0.018, 0.018, 0.08, '#59636a', 10);
      k.box(fx + x, 0.72, fz, 0.09, 0.05, 0.1, '#76828a');
    }
    for (const x of [-0.29, -0.1, 0.1, 0.29])
      for (const s of [-1, 1]) k.box(fx + x, 0.02, fz + s * 0.135, 0.018, 0.33, 0.018, STEEL);
    p.beam([fx, 0.8, -1.08], [fx, 0.8, -1.44], 0.2, 0.16, duct).beam(
      [-0.2, 0.52, fz],
      [0.3, 0.52, -1.36],
      0.13,
      0.15,
      duct,
    );
    p.stack(0.3, -1.3, 0.13, 2.15);
    // Coal: the stock, the hopper in it, a covered gallery that climbs to the tower, another across to the bunkers.
    p.heap(-1.42, 1.4, 0.44, 0.3, coal)
      .heap(-0.82, 1.5, 0.36, 0.24, '#333032')
      .heap(-1.12, 1.52, 0.36, 0.25, '#2f2c2d');
    const gallery = (a: P3, b: P3) => {
      p.beam(a, b, 0.09, 0.085, '#8f9a9f').beam(
        [a[0], a[1] + 0.05, a[2]],
        [b[0], b[1] + 0.05, b[2]],
        0.106,
        0.012,
        '#6b767c',
      );
      const n = 9;
      for (let i = 0; i < n; i++) {
        const q = (i + 0.5) / n,
          c: P3 = [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q],
          flat = Math.abs(b[0] - a[0]) > Math.abs(b[2] - a[2]);
        for (const s of [-1, 1])
          flat
            ? k.box(c[0], c[1] - 0.004, c[2] + s * 0.0455, 0.04, 0.026, 0.004, '#46606e', 0.3)
            : k.box(c[0] + s * 0.0455, c[1] - 0.004, c[2], 0.004, 0.026, 0.05, '#46606e', 0.3);
      }
    };
    const [tx, tz] = [-1.72, -0.78];
    gallery([tx, 0.13, 1.12], [tx, 1.08, tz]);
    gallery([tx, 1.12, tz], [-0.98, 1.12, tz]);
    // Trestles: two legs spread at the foot, a cross between them.
    for (const q of [0.3, 0.52, 0.74]) {
      const [y, z] = [0.13 + 0.95 * q - 0.045, 1.12 + (tz - 1.12) * q];
      for (const s of [-1, 1])
        rod(k, [tx + s * (0.05 + y * 0.09), 0.02, z], [tx + s * 0.036, y, z], 0.009, '#59636a', 0.009, 6);
      for (const s of [-1, 1])
        rod(
          k,
          [tx + s * (0.05 + y * 0.07), y * 0.2, z],
          [tx - s * (0.036 + y * 0.03), y * 0.72, z],
          0.005,
          '#59636a',
          0.005,
          5,
        );
    }
    k.box(tx, 0.05, 1.2, 0.2, 0.09, 0.16, '#59636a').box(tx, 0.136, 1.2, 0.16, 0.008, 0.12, coal);
    clad(k, tx, tz, 0.26, 1.24, 0.26, '#8e9ba2', '#d9a53a');
    portal(k, tx, tz + 0.134, 0.12, 0.17, '#5b7386');
    // Ash silo, filled by the filter, emptied into lorries.
    for (const [x, z] of [
      [-1.27, -1.35],
      [-1.63, -1.35],
    ]) {
      for (let i = 0; i < 4; i++) {
        const a = (i + 0.5) * (Math.PI / 2);
        k.box(x + Math.sin(a) * 0.12, 0.02, z + Math.cos(a) * 0.12, 0.016, 0.26, 0.016, STEEL);
      }
      k.cyl(x, 0.16, z, 0.03, 0.15, 0.12, '#aab2b4', 28).cyl(x, 0.28, z, 0.15, 0.15, 0.42, '#c9ced0', 28);
      for (const y of [0.36, 0.5, 0.64]) k.cyl(x, y, z, 0.153, 0.153, 0.007, '#a3abae', 28);
      k.cyl(x, 0.7, z, 0.155, 0.03, 0.06, '#aab2b4', 28);
      railing(k, x, 0.7, z, 0.148, 0.07);
      ladder(k, x, z + 0.156, 0.03, 0.7);
    }
    rod(k, [-0.8, 0.12, fz], [-1.63, 0.79, -1.35], 0.012, '#b9c3c7', 0.012, 8);
    // Control room, and the water that goes round between the turbines and the towers.
    p.block(0.36, 0.2, 0.42, 0.5, 2, '#dcd8cc');
    k.box(0.36, 0.02, 0.456, 0.09, 0.15, 0.012, '#4a5a64', 0.3).box(0.36, 0.19, 0.485, 0.16, 0.01, 0.07, '#59636a');
    for (const [z, c] of [
      [-0.2, '#5f8f7a'],
      [-0.3, '#7f9aa8'],
    ] as const) {
      const end: P3 = [0.77, 0.075, z];
      rod(k, [-0.02, 0.075, z], end, 0.03, c, 0.03, 16);
      for (let x = 0.12; x < 0.75; x += 0.2) k.cyl(x, 0.02, z, 0.02, 0.02, 0.03, '#a9a69c', 8);
      for (const x of [0.2, 0.6]) {
        const g = new T.CylinderGeometry(0.038, 0.038, 0.012, 18).rotateZ(Math.PI / 2).translate(x, 0.075, z);
        g.userData.round = true;
        k.add(g, c);
      }
    }
    rod(k, [0.66, 0.075, -0.3], [0.66, 0.075, -1.2], 0.03, '#7f9aa8', 0.03, 16);
    rod(k, [0.66, 0.075, -1.2], [0.8, 0.075, -1.2], 0.03, '#7f9aa8', 0.03, 16);
    for (const z of [-1.2, -0.3]) ball(k, 0.66, 0.075, z, 0.031, '#7f9aa8');
    // Transformer yard on its gravel: one machine a phase, lines up to the portal, then away.
    p.flat(1.1, 1.2, 1.4, 0.94, '#c9c4b6', 1);
    const [gz, gy] = [1.44, 0.66];
    for (const x of [0.5, 1.1, 1.7]) {
      for (const s of [-1, 1]) {
        rod(k, [x + s * 0.035, 0.02, gz - 0.035], [x, gy, gz], 0.006, STEEL, 0.006, 5);
        rod(k, [x + s * 0.035, 0.02, gz + 0.035], [x, gy, gz], 0.006, STEEL, 0.006, 5);
      }
      for (let y = 0.1; y < 0.55; y += 0.11) k.box(x, y, gz, 0.074 * (1 - y / gy) + 0.012, 0.005, 0.005, STEEL);
      k.cyl(x, gy, gz, 0.004, 0.001, 0.16, STEEL, 6);
    }
    for (const y of [gy - 0.03, gy + 0.02]) k.box(1.1, y, gz, 1.2, 0.007, 0.007, STEEL);
    for (let i = 0; i < 24; i++)
      rod(
        k,
        [0.5 + i * 0.05, gy + (i % 2 ? 0.02 : -0.03), gz],
        [0.55 + i * 0.05, gy + (i % 2 ? -0.03 : 0.02), gz],
        0.003,
        STEEL,
        0.003,
        4,
      );
    for (const x of [0.75, 1.1, 1.45]) {
      transformer(k, x, 1.0);
      for (const e of [-0.05, 0, 0.05]) {
        const X = x + e * 1.6;
        for (let i = 0; i < 4; i++) k.cyl(X, gy - 0.048 - i * 0.013, gz, 0.01, 0.008, 0.004, '#8a5640', 12);
        rod(k, [x + e, 0.268, 1.018], [X, gy - 0.095, gz], 0.0016, '#4a5358', 0.0016, 4);
      }
    }
    for (const s of [-1, 1])
      for (let i = 0; i <= 5; i++)
        k.box(1.1 + (i / 5 - 0.5) * 1.34, 0.02, 1.2 + s * 0.44, 0.008, 0.13, 0.008, '#59636a');
    for (const s of [-1, 1]) for (const y of [0.08, 0.14]) k.box(1.1, y, 1.2 + s * 0.44, 1.34, 0.005, 0.005, '#8b979d');
    p.digger(-1.28, 0.88, -0.35).truck(-0.45, 0.98, 1.57, '#e8a321', coal).fence(0.13, '#8b979d', [-0.15, 0.6]);
    p.lamp(0.3, 0.75, 0.42).lamp(-1.0, 0.75, 0.42);
    p.row(-L + 0.25, -L + 0.2, -0.2, -L + 0.2, 6);
  },
  well(p) {
    const { k } = p;
    p.ground('#b3a184').flat(0.1, 0.1, 1.5, 1.5, '#a08c6c', 1);
    // Nodding donkeys, each caught at its own moment.
    for (const [x, z] of [
      [-0.45, -0.4],
      [0.4, 0.05],
    ] as const) {
      const t = p.r(-0.13, 0.13),
        red = '#c8452f',
        dark = '#39424a',
        top = 0.46;
      k.box(x, 0.02, z, 0.22, 0.035, 0.7, '#a9a89e');
      for (const s of [-1, 1]) k.box(x + s * 0.055, 0.055, z - 0.02, 0.016, 0.02, 0.6, dark);
      // Samson post: four legs that meet under the saddle, a ladder up one of them.
      for (const s of [-1, 1])
        for (const e of [-1, 1])
          rod(k, [x + s * 0.075, 0.07, z + e * 0.1], [x + s * 0.016, top - 0.02, z], 0.0095, dark, 0.008, 6);
      for (const q of [0.35, 0.68])
        for (const e of [-1, 1])
          k.box(x, 0.07 + (top - 0.09) * q, z + e * 0.1 * (1 - q), 0.15 - 0.118 * q, 0.008, 0.008, dark);
      k.box(x, top - 0.03, z, 0.06, 0.03, 0.05, '#59636a');
      // The walking beam, an I of steel, and the horse's head that keeps the rods plumb.
      const at = (l: number, y = 0): P3 => [x, top + 0.02 + (l * t) / 0.3 + y, z + l];
      for (const [y, w] of [
        [-0.02, 0.036],
        [0.02, 0.036],
      ])
        p.beam(at(-0.3, y), at(0.27, y), w, 0.007, red);
      p.beam(at(-0.3), at(0.27), 0.012, 0.04, red);
      const [, hy, hz] = at(0.27),
        head = new T.ExtrudeGeometry(
          new T.Shape(
            [
              [0, 0.05],
              [0.035, 0.085],
              [0.058, 0.04],
              [0.064, -0.02],
              [0.056, -0.08],
              [0.03, -0.105],
              [0, -0.035],
            ].map(([a, b]) => new T.Vector2(-a, b)),
          ),
          { depth: 0.036, bevelEnabled: false },
        );
      k.add(head.rotateY(Math.PI / 2).translate(x - 0.018, hy, hz), red);
      for (const s of [-1, 1])
        rod(k, [x + s * 0.01, hy - 0.02, hz + 0.064], [x + s * 0.01, 0.2, hz + 0.064], 0.0022, '#59636a', 0.0022, 6);
      k.box(x, 0.19, hz + 0.064, 0.036, 0.014, 0.014, '#59636a')
        .cyl(x, 0.02, hz + 0.064, 0.0045, 0.0045, 0.17, '#c9d0d2', 8)
        .cyl(x, 0.02, hz + 0.064, 0.032, 0.026, 0.05, '#4d5b52', 14)
        .cyl(x, 0.07, hz + 0.064, 0.016, 0.016, 0.03, red, 12)
        .box(x + 0.04, 0.05, hz + 0.064, 0.06, 0.014, 0.014, '#4d5b52');
      // Cranks with their counterweights, rods up to the tail of the beam, gearbox, engine under its guard.
      const tail = at(-0.28),
        axle = z - 0.24,
        spin = Math.asin(Math.max(-1, Math.min(1, -t / 0.14)));
      k.box(x, 0.055, axle, 0.075, 0.12, 0.09, '#4d5b52').box(x, 0.055, axle - 0.11, 0.1, 0.075, 0.08, '#5b6770');
      k.box(x + 0.055, 0.07, axle - 0.055, 0.014, 0.085, 0.17, '#e0a93a');
      for (const s of [-1, 1]) {
        const X = x + s * 0.052,
          tip: P3 = [X, 0.145 + Math.sin(spin) * 0.07, axle + Math.cos(spin) * 0.07];
        p.beam([X, 0.145 - Math.sin(spin) * 0.03, axle - Math.cos(spin) * 0.03], tip, 0.012, 0.03, red);
        const lump = new T.CylinderGeometry(0.042, 0.042, 0.02, 20, 1, false, 0, Math.PI);
        k.add(
          lump
            .rotateZ(Math.PI / 2)
            .rotateX(-spin)
            .translate(X + s * 0.012, tip[1], tip[2]),
          dark,
        );
        rod(k, tip, [X, tail[1], tail[2]], 0.005, '#8b979d', 0.005, 8);
      }
      k.box(x, tail[1] - 0.007, tail[2], 0.12, 0.014, 0.014, '#8b979d');
    }
    p.tank(-0.62, 0.52, 0.18, 0.3, '#e6e7e3', '#39424a').tank(-0.2, 0.62, 0.15, 0.24, '#e6e7e3', '#39424a');
    p.beam([-0.45, 0.06, -0.06], [-0.6, 0.06, 0.36], 0.03, 0.03, '#d8c24a').beam(
      [0.4, 0.06, 0.4],
      [-0.1, 0.06, 0.58],
      0.03,
      0.03,
      '#d8c24a',
    );
    p.truck(0.55, 0.68, 1.57, '#3b7a9e').fence(0.11, '#8b979d', [0.4, 0.45]);
  },
  /** Stands in the sea: no ground, four legs that go down to the bottom. */
  rig(p) {
    const { k } = p,
      Y = 0.62,
      top = Y + 0.12,
      YELLOW = '#e8a321',
      DARK = '#59636a',
      bar = (a: P3, b: P3, r = 0.006, c = DARK) => rod(k, a, b, r, c, r, r > 0.012 ? 14 : 6);
    // Four columns in the sea, painted red where the waves reach, tied to each other above the water.
    for (const x of [-0.95, 0.95])
      for (const z of [-0.95, 0.95]) {
        k.cyl(x, -1.6, z, 0.13, 0.13, 1.6 + Y, YELLOW, 28).cyl(x, -0.1, z, 0.134, 0.134, 0.24, '#a8433a', 28);
        k.cyl(x, 0.14, z, 0.137, 0.137, 0.014, '#f2f4f5', 28).cyl(x, Y - 0.06, z, 0.13, 0.19, 0.06, YELLOW, 28);
      }
    for (const s of [-0.95, 0.95]) {
      for (const e of [-1, 1]) {
        bar([-0.95 * e, 0.16, s], [0, 0.34, s], 0.028, '#c98a1c');
        bar([s, 0.16, -0.95 * e], [s, 0.34, 0], 0.028, '#c98a1c');
      }
    }
    ladder(k, 0.95, 1.085, 0.02, Y);
    // Lower deck of gratings, and the lattice that carries the upper one.
    k.box(0, 0.34, 0, 2.12, 0.022, 2.12, '#6b757b');
    for (const s of [-1, 1])
      for (let i = 0; i < 14; i++) {
        const [a, b] = [-1.05 + i * 0.15, -0.9 + i * 0.15],
          [q, r] = i % 2 ? [Y, 0.362] : [0.362, Y];
        bar([a, q, s * 1.05], [b, r, s * 1.05], 0.008, YELLOW);
        bar([s * 1.05, q, a], [s * 1.05, r, b], 0.008, YELLOW);
      }
    // What hangs between the decks: pumps, vessels lying down, mains.
    for (const [x, z] of [
      [-0.5, 0.75],
      [0.1, 0.75],
      [0.75, 0.2],
    ])
      k.add(
        new T.CapsuleGeometry(0.075, 0.3, 8, 20).rotateZ(Math.PI / 2).translate(x, 0.45, z),
        p.pick(['#c9d0d2', '#b9c4c8', '#d8dcdc']),
      );
    for (const z of [0.95, 0.98, 1.01]) bar([-0.9, 0.5, z], [0.9, 0.5, z], 0.011, z > 1 ? '#d8c24a' : '#9fb0b8');
    // Main deck: plates, edge beams, a painted way around the machines, rails.
    k.box(0, Y, 0, 2.3, 0.1, 2.3, '#8b98a0').box(0, Y + 0.1, 0, 2.2, 0.02, 2.2, '#6d7a73');
    for (const s of [-1, 1]) {
      for (const y of [Y - 0.004, Y + 0.094])
        k.box(s * 1.15, y, 0, 0.02, 0.012, 2.32, '#aab4b8').box(0, y, s * 1.15, 2.32, 0.012, 0.02, '#aab4b8');
      k.box(s * 0.99, top, 0, 0.012, 0.0015, 1.98, '#e9c84a').box(0, top, s * 0.99, 1.98, 0.0015, 0.012, '#e9c84a');
      for (const y of [0.045, 0.09])
        k.box(s * 1.12, top + y, 0, 0.007, 0.007, 2.24, YELLOW).box(0, top + y, s * 1.12, 2.24, 0.007, 0.007, YELLOW);
      k.box(s * 1.12, top, 0, 0.006, 0.014, 2.24, YELLOW).box(0, top, s * 1.12, 2.24, 0.014, 0.006, YELLOW);
      for (let i = 0; i <= 16; i++) {
        const u = -1.12 + i * 0.14;
        k.box(s * 1.12, top, u, 0.008, 0.094, 0.008, YELLOW).box(u, top, s * 1.12, 0.008, 0.094, 0.008, YELLOW);
      }
    }
    // Derrick on its raised floor: four legs, a lattice, the board where the pipes are stacked, the crown and its lamp.
    const [dx, dz, F] = [-0.35, 0.25, top + 0.17],
      wide = (q: number) => 0.24 - 0.18 * q,
      leg = (i: number, q: number): P3 => {
        const w = wide(q);
        return [dx + (i % 3 ? w : -w), F + q * 1.3, dz + (i > 1 ? w : -w)];
      };
    k.box(dx, F - 0.02, dz, 0.64, 0.02, 0.64, '#7d8a92');
    for (const x of [-0.29, 0.29])
      for (const z of [-0.29, 0, 0.29]) k.box(dx + x, top, dz + z, 0.026, 0.15, 0.026, DARK);
    for (const s of [-1, 1]) {
      k.box(dx + s * 0.315, F + 0.07, dz, 0.006, 0.006, 0.63, YELLOW).box(
        dx,
        F + 0.07,
        dz + s * 0.315,
        0.63,
        0.006,
        0.006,
        YELLOW,
      );
      for (let i = 0; i <= 5; i++)
        k.box(dx + s * 0.315, F, dz - 0.315 + i * 0.126, 0.006, 0.074, 0.006, YELLOW).box(
          dx - 0.315 + i * 0.126,
          F,
          dz + s * 0.315,
          0.006,
          0.074,
          0.006,
          YELLOW,
        );
    }
    for (let i = 0; i < 4; i++) {
      bar(leg(i, 0), leg(i, 1), 0.014, '#c8433a');
      const o = (i + 1) % 4;
      for (let j = 0; j < 7; j++) {
        const [a, b] = [j / 7, (j + 1) / 7];
        bar(leg(i, b), leg(o, b), 0.006, '#e6e9ea');
        bar(leg(i, a), leg(o, b), 0.0045, '#e6e9ea');
        bar(leg(o, a), leg(i, b), 0.0045, '#e6e9ea');
      }
    }
    k.box(dx, F + 0.78, dz - 0.09, 0.3, 0.012, 0.12, DARK).box(dx, F + 1.3, dz, 0.18, 0.05, 0.18, DARK);
    k.box(dx, F + 1.35, dz, 0.05, 0.05, 0.12, '#c8433a').box(dx, F + 1.4, dz, 0.02, 0.03, 0.02, '#ff5a3c', 1);
    bar([dx, 0.36, dz], [dx, F + 0.95, dz], 0.009, '#a9b2b5');
    k.box(dx, F + 0.72, dz, 0.05, 0.11, 0.05, YELLOW).cyl(dx, F, dz, 0.05, 0.05, 0.02, '#39424a', 20);
    for (let i = 0; i < 7; i++)
      bar([dx - 0.07 + i * 0.02, F, dz - 0.15], [dx - 0.05 + i * 0.015, F + 0.82, dz - 0.09], 0.005, '#8d979d');
    k.box(dx + 0.17, F, dz + 0.17, 0.13, 0.12, 0.13, WHITE).box(
      dx + 0.17,
      F + 0.05,
      dz + 0.17,
      0.134,
      0.045,
      0.134,
      '#46606e',
      0.3,
    );
    // Crew quarters, and the pad on its struts above the sea: nets around it, a circle and a letter.
    p.block(0.6, -0.55, 0.85, 0.75, 2, WHITE, '#7c868c', 0.24, top, false);
    for (const s of [-1, 1]) k.box(0.6, top + 0.225, -0.55 + s * 0.375, 0.87, 0.016, 0.02, '#c8433a');
    const [hx, hy, hz] = [0.72, top + 0.62, -0.72];
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + 0.39;
      bar(
        [hx + Math.sin(a) * 0.17, top + 0.48, hz + Math.cos(a) * 0.17],
        [hx + Math.sin(a) * 0.4, hy, hz + Math.cos(a) * 0.4],
        0.01,
        STEEL,
      );
    }
    k.cyl(hx, hy, hz, 0.45, 0.45, 0.022, PAD, 48);
    const net = new T.RingGeometry(0.45, 0.51, 48).rotateX(-Math.PI / 2).translate(hx, hy + 0.012, hz);
    k.add(net, '#8b979d').add(
      new T.TorusGeometry(0.51, 0.005, 5, 48).rotateX(Math.PI / 2).translate(hx, hy + 0.014, hz),
      '#c9d0d2',
    );
    k.add(new T.RingGeometry(0.29, 0.32, 40).rotateX(-Math.PI / 2).translate(hx, hy + 0.0235, hz), '#e9c84a');
    for (const x of [-0.075, 0.075]) k.box(hx + x, hy + 0.022, hz, 0.036, 0.0015, 0.28, '#f6f7f6');
    k.box(hx, hy + 0.022, hz, 0.12, 0.0015, 0.036, '#f6f7f6');
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      k.add(
        new T.SphereGeometry(0.007, 8, 6).translate(hx + Math.sin(a) * 0.44, hy + 0.026, hz + Math.cos(a) * 0.44),
        '#9fe08a',
        1,
      );
    }
    // Crane: a pedestal, a cab, an open jib held by its stays, the hook over the containers.
    const [cx, cz] = [0.86, 0.78],
      foot: P3 = [cx - 0.05, top + 0.42, cz],
      tip: P3 = [0.0, top + 0.86, 0.98];
    k.cyl(cx, top, cz, 0.075, 0.06, 0.34, YELLOW, 28).cyl(cx, top + 0.34, cz, 0.085, 0.085, 0.02, DARK, 28);
    k.box(cx + 0.03, top + 0.36, cz, 0.2, 0.1, 0.15, YELLOW).box(
      cx - 0.05,
      top + 0.36,
      cz + 0.105,
      0.09,
      0.1,
      0.06,
      WHITE,
    );
    k.box(cx - 0.052, top + 0.395, cz + 0.107, 0.09, 0.05, 0.062, '#46606e', 0.3);
    const chord = (j: number, q: number): P3 => {
      const w = 0.028 * (1 - q * 0.6),
        [u, v] = [
          [-w, 0],
          [w, 0],
          [0, w * 1.6],
        ][j];
      return [
        foot[0] + (tip[0] - foot[0]) * q,
        foot[1] + (tip[1] - foot[1]) * q + v,
        foot[2] + (tip[2] - foot[2]) * q + u,
      ];
    };
    for (let j = 0; j < 3; j++) {
      bar(chord(j, 0), chord(j, 1), 0.006, YELLOW);
      for (let i = 0; i < 12; i++) bar(chord(j, i / 12), chord((j + 1) % 3, (i + 1) / 12), 0.0035, YELLOW);
    }
    const mast: P3 = [cx + 0.06, top + 0.68, cz];
    for (const s of [-1, 1]) bar([cx + 0.06, top + 0.46, cz + s * 0.06], mast, 0.007, YELLOW);
    bar(mast, chord(2, 0.96), 0.0025);
    bar(mast, [cx + 0.12, top + 0.46, cz], 0.0025);
    bar([tip[0], tip[1], tip[2]], [tip[0], top + 0.36, tip[2]], 0.0022);
    k.box(tip[0], top + 0.32, tip[2], 0.02, 0.04, 0.02, '#c8433a');
    // Stores: containers, drill pipes in racks, mud tanks, a module of vessels on two floors.
    container(k, 0.36, top, 0.56, '#c8543f');
    container(k, 0.36, top + 0.14, 0.56, '#3b7a9e');
    container(k, 0.36, top, 0.75, '#c98a3a');
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 9 - j; i++) {
        const z = 0.86 + (i + j / 2) * 0.021;
        bar([-0.45, top + 0.018 + j * 0.018, z], [0.1, top + 0.018 + j * 0.018, z], 0.0095, '#8a7362');
      }
    for (const x of [-0.38, 0.03]) k.box(x, top, 0.945, 0.02, 0.07, 0.21, DARK);
    for (const x of [-0.82, -0.5]) {
      k.cyl(x, top, -0.62, 0.13, 0.13, 0.32, '#d3d8d9', 32).cyl(x, top + 0.32, -0.62, 0.13, 0.03, 0.04, '#c3cace', 32);
      for (const y of [0.1, 0.21]) k.cyl(x, top + y, -0.62, 0.132, 0.132, 0.006, '#aab4b8', 32);
      ladder(k, x, -0.484, top, top + 0.32);
      railing(k, x, top + 0.32, -0.62, 0.126, 0.05);
    }
    const [mx, mz] = [-0.87, 0.42];
    for (const x of [-0.13, 0.13])
      for (const z of [-0.36, 0, 0.36]) k.box(mx + x, top, mz + z, 0.018, 0.44, 0.018, DARK);
    for (const y of [0.2, 0.42]) k.box(mx, top + y, mz, 0.3, 0.012, 0.76, '#7d8a92');
    for (const [y, z, r] of [
      [0.1, 0, 0.07],
      [0.31, -0.17, 0.065],
      [0.31, 0.19, 0.065],
    ])
      k.add(
        new T.CapsuleGeometry(r, y < 0.2 ? 0.46 : 0.16, 8, 20).rotateX(Math.PI / 2).translate(mx, top + y, mz + z),
        y < 0.2 ? '#c9d0d2' : '#b7c3c8',
      );
    for (const z of [-0.2, 0.05, 0.26]) {
      k.cyl(mx, top + 0.432, mz + z, 0.045, 0.045, 0.16, '#d8dcdc', 22).cyl(
        mx,
        top + 0.592,
        mz + z,
        0.045,
        0.012,
        0.02,
        '#d8dcdc',
        22,
      );
      bar([mx, top + 0.6, mz + z], [mx, top + 0.66, mz + z], 0.009, '#d8c24a');
    }
    bar([mx, top + 0.66, mz - 0.2], [mx, top + 0.66, mz + 0.26], 0.009, '#d8c24a');
    main(
      k,
      [
        [mx, top + 0.05, mz - 0.38],
        [mx, top + 0.05, -0.85],
        [-0.99, top + 0.05, -0.97],
      ],
      0.018,
      '#d8c24a',
    );
    // The flare burns far from everyone, at the end of an open boom.
    const from: P3 = [-0.98, top + 0.02, -0.98],
      to: P3 = [-1.4, top + 0.85, -1.4],
      side = (j: number, q: number): P3 => {
        const w = 0.05 * (1 - q * 0.7),
          [u, v] = [
            [-w, 0],
            [w, 0],
            [0, w * 1.5],
          ][j];
        return [
          from[0] + (to[0] - from[0]) * q + u,
          from[1] + (to[1] - from[1]) * q + v,
          from[2] + (to[2] - from[2]) * q - u,
        ];
      };
    for (let j = 0; j < 3; j++) {
      bar(side(j, 0), side(j, 1), 0.007);
      for (let i = 0; i < 9; i++) bar(side(j, i / 9), side((j + 1) % 3, (i + 1) / 9), 0.004);
    }
    bar(from, to, 0.012, '#d8c24a');
    k.cyl(-1.4, top + 0.84, -1.4, 0.03, 0.045, 0.1, '#39424a', 20);
    k.cyl(-1.4, top + 0.93, -1.4, 0.032, 0.05, 0.07, '#ffd27a', 14, 1).cyl(
      -1.4,
      top + 1.0,
      -1.4,
      0.05,
      0,
      0.18,
      '#ffb03a',
      14,
      1,
    );
    // Lifeboats under their davits, ready to be lowered.
    for (const z of [0.05, 0.4]) {
      const hull = new T.CapsuleGeometry(0.055, 0.15, 8, 18)
        .rotateX(Math.PI / 2)
        .scale(1, 0.95, 1)
        .translate(1.24, top + 0.02, z);
      hull.userData.round = true;
      k.add(hull, '#ef6a2a')
        .box(1.24, top + 0.055, z, 0.05, 0.022, 0.09, '#ef6a2a')
        .box(1.24, top + 0.06, z, 0.052, 0.01, 0.07, '#39424a');
      for (const s of [-0.08, 0.08]) {
        bar([1.13, top, z + s], [1.14, top + 0.17, z + s], 0.007, WHITE);
        bar([1.14, top + 0.17, z + s], [1.25, top + 0.17, z + s], 0.007, WHITE);
        bar([1.24, top + 0.17, z + s], [1.24, top + 0.06, z + s], 0.0025);
      }
    }
  },
  steelworks(p) {
    const { k, L } = p;
    p.ground('#9c948a');
    // Blast furnace: a waisted shell in its cage of columns and floors, cooled by a ring main, the skip bridge to its top.
    const [X, Z] = [-1.0, -0.95],
      RUST = '#7a4a3a',
      IRON = '#59636a',
      wide = (y: number) => (y < 0.5 ? 0.31 + y * 0.12 : 0.37 - (y - 0.5) * 0.2);
    turned(
      k,
      X,
      Z,
      [
        [0.33, 0.02],
        [0.33, 0.26],
        [0.31, 0.28],
        [0.37, 0.5],
        [0.36, 0.62],
        [0.24, 1.15],
        [0.19, 1.36],
        [0.19, 1.46],
        [0.11, 1.54],
        [0.11, 1.62],
        [0.001, 1.64],
      ],
      (y) => (y < 0.27 ? '#8b7f72' : y > 1.4 ? '#8a5a45' : RUST),
      44,
    );
    for (const y of [0.62, 0.8, 0.98, 1.16])
      k.cyl(X, y, Z, wide(y) + 0.012, wide(y + 0.02) + 0.012, 0.022, '#8a5a45', 44);
    const corner = (i: number): [number, number] => [X + (i % 3 ? 0.42 : -0.42), Z + (i > 1 ? -0.42 : 0.42)];
    for (let i = 0; i < 4; i++) {
      const [a, b] = [corner(i), corner((i + 1) % 4)];
      rod(k, [a[0], 0.02, a[1]], [a[0], 1.38, a[1]], 0.018, IRON, 0.018, 10);
      for (const [y0, y1] of [
        [0.5, 0.94],
        [0.94, 1.38],
      ]) {
        rod(k, [a[0], y1, a[1]], [b[0], y1, b[1]], 0.013, IRON, 0.013, 8);
        rod(k, [a[0], y0, a[1]], [b[0], y1, b[1]], 0.007, IRON, 0.007, 6);
        rod(k, [b[0], y0, b[1]], [a[0], y1, a[1]], 0.007, IRON, 0.007, 6);
      }
      rod(k, [a[0], 0.5, a[1]], [b[0], 0.5, b[1]], 0.013, IRON, 0.013, 8);
    }
    for (const y of [0.5, 0.94, 1.38]) {
      const plan = new T.Shape([
          new T.Vector2(-0.46, -0.46),
          new T.Vector2(0.46, -0.46),
          new T.Vector2(0.46, 0.46),
          new T.Vector2(-0.46, 0.46),
        ]),
        hole = new T.Path();
      hole.absarc(0, 0, wide(y) + 0.03, 0, Math.PI * 2, true);
      plan.holes.push(hole);
      const g = new T.ExtrudeGeometry(plan, { depth: 0.012, bevelEnabled: false, curveSegments: 24 });
      k.add(g.rotateX(-Math.PI / 2).translate(X, y, Z), '#717a7e');
      for (let i = 0; i < 4; i++) {
        const [s, c] = [Math.sin((i * Math.PI) / 2), Math.cos((i * Math.PI) / 2)],
          at = (u: number, h: number): P3 => [X + u * c + 0.455 * s, y + 0.012 + h, Z - u * s + 0.455 * c];
        for (const h of [0.04, 0.075]) rod(k, at(-0.455, h), at(0.455, h), 0.004, '#e0a93a', 0.004, 4);
        for (let q = 0; q < 9; q++)
          rod(k, at(-0.455 + q * 0.11375, 0), at(-0.455 + q * 0.11375, 0.075), 0.004, '#e0a93a', 0.004, 4);
      }
    }
    ladder(k, X + 0.47, Z + 0.2, 0.02, 0.51, Math.PI / 2);
    ladder(k, X + 0.47, Z - 0.1, 0.51, 0.95, Math.PI / 2);
    ladder(k, X + 0.47, Z + 0.2, 0.95, 1.39, Math.PI / 2);
    // Hot blast: the ring main and its tuyeres.
    const main = new T.TorusGeometry(0.4, 0.034, 14, 48).rotateX(Math.PI / 2);
    k.add(main.translate(X, 0.38, Z), '#8a5a45');
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6 + 0.26,
        at = (r: number, y: number): P3 => [X + Math.sin(a) * r, y, Z + Math.cos(a) * r];
      rod(k, at(0.4, 0.36), at(0.34, 0.24), 0.012, '#8a5a45', 0.009, 10);
    }
    // The iron runs out by a gutter into the ladle.
    k.box(X, 0.02, Z + 0.4, 0.15, 0.1, 0.18, '#8b7f72').box(X, 0.115, Z + 0.4, 0.045, 0.008, 0.2, '#ff8a2a', 1);
    turned(
      k,
      X,
      Z + 0.58,
      [
        [0.05, 0.02],
        [0.066, 0.1],
        [0.07, 0.1],
        [0.07, 0.108],
        [0.058, 0.108],
        [0.056, 0.095],
      ],
      '#4d4844',
      24,
    );
    k.cyl(X, 0.094, Z + 0.58, 0.057, 0.057, 0.003, '#ff9a3a', 24, 1);
    // The gas comes down from the top to the stoves, in one fat pipe.
    rod(k, [X, 1.6, Z], [X, 1.76, Z], 0.05, '#8a5a45', 0.05, 20);
    rod(k, [X, 1.74, Z], [-0.2, 1.3, -1.3], 0.055, '#8a5a45', 0.055, 20);
    p.belt([X, 0.1, 0.6], [X, 1.5, -0.62], IRON);
    for (let i = 0; i < 3; i++) {
      const x = -0.2 + i * 0.36;
      turned(
        k,
        x,
        -1.3,
        [
          [0.15, 0.02],
          [0.15, 0.08],
          [0.135, 0.09],
          [0.135, 1.05],
          [0.125, 1.12],
          [0.095, 1.18],
          [0.05, 1.215],
          [0.001, 1.225],
        ],
        (y) => (y < 0.085 ? '#8b7f72' : y > 1.05 ? '#8b98a0' : '#a8a9a4'),
        36,
      );
      for (const y of [0.35, 0.7, 1.02]) k.cyl(x, y, -1.3, 0.139, 0.139, 0.014, '#8d8f8b', 36);
      if (i) rod(k, [x - 0.36, 1.27, -1.3], [x, 1.27, -1.3], 0.03, '#8a5a45', 0.03, 16);
      rod(k, [x, 1.2, -1.3], [x, 1.27, -1.3], 0.03, '#8a5a45', 0.03, 16);
      ladder(k, x, -1.158, 0.02, 1.04);
    }
    p.stack(1.1, -1.3, 0.12, 1.95, '#a8664a');
    // The glow of the casting hall through its doors.
    p.works(0.7, 0.1, 1.9, 0.62, 1.15, '#8a6a5c', '#6f7c84', [-0.79, -0.475, 0.475, 0.79]);
    p.heap(-1.55, 0.65, 0.3, 0.24, '#8e4a30')
      .heap(-1.5, 1.3, 0.36, 0.28, '#2e2b2a')
      .heap(-0.85, 1.4, 0.3, 0.2, '#8e4a30');
    // What the works sells: coils on their cradles, some of them two high.
    const coil = (x: number, y: number, z: number) => {
      turned(
        k,
        0,
        0,
        [
          [0.03, -0.055],
          [0.066, -0.055],
          [0.07, -0.051],
          [0.07, 0.051],
          [0.066, 0.055],
          [0.03, 0.055],
          [0.03, -0.055],
        ],
        '#a9b6bc',
        24,
      );
      return [x, y, z];
    };
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 2; j++) {
        const [x, z] = [0.12 + i * 0.2, 1.02 + j * 0.24];
        k.box(x, 0.02, z, 0.15, 0.014, 0.11, '#7c5a3a');
        for (const up of i < 5 && (i + j) % 3 === 0 ? [0, 1] : [0]) {
          const from = k.p.length,
            [X, Y, Z] = coil(x + up * 0.1, 0.1 + up * 0.121, z);
          // Laid on its side: the axis goes from up to along z.
          for (let v = from; v < k.p.length; v += 3) {
            const [y, w, ny, nz] = [k.p[v + 1], k.p[v + 2], k.n[v + 1], k.n[v + 2]];
            [k.p[v], k.p[v + 1], k.p[v + 2]] = [k.p[v] + X, -w + Y, y + Z];
            [k.n[v + 1], k.n[v + 2]] = [-nz, ny];
          }
        }
      }
    p.truck(0.4, 1.65, 1.57, '#3b7a9e', '#9fb0b8').digger(-0.95, 0.95, 1.2).fence(0.13, '#8b979d', [0, 0.6]);
    p.row(L - 0.2, 0.9, L - 0.2, 1.5, 3);
  },
  refinery(p) {
    const { k, L } = p;
    p.ground('#b4b3a8');
    for (const [x, z, r, h] of [
      [-1.2, -1.2, 0.42, 0.42],
      [-0.2, -1.3, 0.36, 0.38],
      [-1.35, -0.25, 0.36, 0.38],
    ])
      p.tank(x, z, r, h, WHITE, p.pick(['#3b7a9e', '#d6433a', '#2f7d57']));
    // Distillation columns with their galleries, and the pipe rack that ties everything.
    [1.55, 1.95, 1.2, 1.65].forEach((h, i) => {
      const x = 0.5 + (i % 2) * 0.5,
        z = -1.2 + (i > 1 ? 0.55 : 0),
        r = 0.105 + (i % 3) * 0.012;
      // A skirt, a shell with its welded rings, rounded at the top; a gallery every now and then, caged ladders between.
      turned(
        k,
        x,
        z,
        [
          [r + 0.022, 0.02],
          [r + 0.006, 0.14],
          [r, 0.16],
          [r, h - 0.02],
          [r * 0.92, h + 0.025],
          [r * 0.68, h + 0.058],
          [r * 0.36, h + 0.075],
          [0.001, h + 0.08],
        ],
        (y) => (y < 0.14 ? '#a9a294' : '#cfd6d8'),
        36,
      );
      for (let y = 0.3; y < h; y += 0.19) k.cyl(x, y, z, r + 0.0035, r + 0.0035, 0.006, '#b4bdc0', 32);
      for (let j = 1; j < 4; j++) {
        const y = (h * j) / 4 + 0.02;
        k.cyl(x, y - 0.012, z, r + 0.065, r + 0.065, 0.01, '#59636a', 32);
        railing(k, x, y, z, r + 0.06);
        for (let q = 0; q < 6; q++) {
          const a = (q * Math.PI) / 3,
            at = (R: number, Y: number): P3 => [x + Math.sin(a) * R, Y, z + Math.cos(a) * R];
          rod(k, at(r, y - 0.07), at(r + 0.058, y - 0.012), 0.004, '#59636a', 0.004, 6);
        }
        const a = 0.5 + j * 2.1;
        ladder(k, x + Math.sin(a) * (r + 0.012), z + Math.cos(a) * (r + 0.012), (h * (j - 1)) / 4 + 0.02, y, a);
        k.box(
          x + Math.sin(a + 0.6) * (r + 0.06),
          y + 0.075,
          z + Math.cos(a + 0.6) * (r + 0.06),
          0.014,
          0.014,
          0.014,
          '#fff0c0',
          1,
        );
      }
      // The vapour leaves by the top and comes down along the shell.
      const down = (Y: number): P3 => [x - r - 0.035, Y, z];
      rod(k, [x, h + 0.07, z], [x, h + 0.13, z], 0.018, '#c9d0d2', 0.018, 14);
      rod(k, [x, h + 0.13, z], down(h + 0.13), 0.018, '#c9d0d2', 0.018, 14);
      rod(k, down(h + 0.13), down(0.42), 0.018, '#c9d0d2', 0.018, 14);
      rod(k, down(0.42), [x - r - 0.035, 0.42, 0.32], 0.018, '#c9d0d2', 0.018, 14);
    });
    for (const y of [0.3, 0.38, 0.46])
      p.beam([-1.6, y, 0.3], [1.6, y, 0.3 + y * 0.2], 0.045, 0.045, y > 0.4 ? '#d8c24a' : '#c9d0d2');
    for (let x = -1.5; x <= 1.5; x += 0.5) k.box(x, 0.02, 0.34, 0.03, 0.44, 0.2, '#8b979d');
    p.beam([-1.2, 0.3, -0.8], [-1.2, 0.3, 0.3], 0.05, 0.05, '#c9d0d2').beam(
      [0.75, 0.4, -0.5],
      [0.75, 0.4, 0.3],
      0.05,
      0.05,
      '#c9d0d2',
    );
    flare(k, 1.65, -1.6, 2.3);
    p.block(-0.95, 0.9, 1.1, 0.55, 2, '#e4ddcc').park(-0.95, 1.4, 1.1, 0.34);
    for (let i = 0; i < 3; i++) p.truck(0.35 + i * 0.4, 1.2, 0, '#c8543f');
    // Where the tankers load: a light roof on two rows of posts, trusses under it, an arm over each lane.
    k.box(0.75, 0.5, 1.2, 1.38, 0.05, 0.54, '#d6433a').box(0.75, 0.496, 1.2, 1.34, 0.004, 0.5, '#eef1f2');
    k.box(0.75, 0.55, 1.2, 1.32, 0.006, 0.48, '#b9bfc0');
    for (const x of [0.12, 0.55, 0.95, 1.38]) {
      for (const z of [1.0, 1.4]) {
        rod(k, [x, 0.02, z], [x, 0.44, z], 0.013, WHITE, 0.013, 14);
        k.box(x, 0.02, z, 0.05, 0.03, 0.05, '#e0a93a');
        rod(k, [x, 0.4, z], [x, 0.496, z + (z < 1.2 ? 0.1 : -0.1)], 0.006, WHITE, 0.006, 8);
      }
      rod(k, [x, 0.45, 0.97], [x, 0.45, 1.43], 0.008, WHITE, 0.008, 8);
    }
    for (let i = 0; i < 3; i++) {
      const x = 0.35 + i * 0.4 - 0.1;
      rod(k, [x, 0.02, 0.98], [x, 0.36, 0.98], 0.012, '#d8c24a', 0.012, 12);
      rod(k, [x, 0.36, 0.98], [x + 0.07, 0.33, 1.12], 0.01, '#d8c24a', 0.01, 12);
      rod(k, [x + 0.07, 0.33, 1.12], [x + 0.07, 0.24, 1.12], 0.008, '#39424a', 0.008, 10);
      for (let j = 0; j < 3; j++) k.box(0.4 + i * 0.4 + j * 0.02 - 0.02, 0.49, 1.2, 0.01, 0.006, 0.3, '#fff6d8', 0.9);
    }
    p.fence(0.14, '#8b979d', [0.5, 0.7]).row(-L + 0.2, 0.75, -L + 0.2, 1.7, 4);
  },
  chipworks(p) {
    const { k, L } = p;
    p.ground('#c3cdc2').flat(0, 0.98, 2.8, 0.8, LAWN);
    // Clean room: a blind white box, a glass front, and more machines on the roof than people inside.
    const top = clad(k, 0, -0.45, 2.4, 0.62, 1.4, WHITE, '#2a8fa8');
    // Offices behind glass on two floors, uprights in front, a canopy over the way in.
    k.box(-0.55, 0.02, 0.36, 1.1, 0.5, 0.26, GLASS, 0.55)
      .box(-0.55, 0.52, 0.36, 1.16, 0.03, 0.34, '#ffffff')
      .box(-0.55, 0.255, 0.36, 1.12, 0.02, 0.28, '#ffffff')
      .box(-0.55, 0.175, 0.56, 0.34, 0.012, 0.16, '#ffffff')
      .box(-0.55, 0.02, 0.492, 0.15, 0.145, 0.006, '#2b3a45');
    for (let i = 0; i <= 12; i++) k.box(-1.09 + i * 0.09, 0.02, 0.494, 0.008, 0.5, 0.014, '#dfe6e8');
    for (const s of [-1, 1]) k.box(-0.55 + s * 0.155, 0.02, 0.626, 0.01, 0.155, 0.01, '#8b979d');
    // Three doors for the lorries.
    for (let i = 0; i < 3; i++) portal(k, 0.38 + i * 0.32, 0.25, 0.22, 0.26, '#5f6d75');
    for (let i = 0; i < 5; i++) {
      const x = -0.95 + i * 0.47;
      k.box(x, top, -0.78, 0.3, 0.13, 0.28, '#aeb8bc').box(x, top + 0.13, -0.78, 0.31, 0.008, 0.29, '#dfe3e2');
      for (let j = 0; j < 5; j++) k.box(x, top + 0.02 + j * 0.02, -0.638, 0.26, 0.007, 0.006, '#7d888e');
      for (const s of [-1, 1])
        k.cyl(x + s * 0.075, top + 0.138, -0.78, 0.058, 0.055, 0.018, '#8d979d', 20).cyl(
          x + s * 0.075,
          top + 0.156,
          -0.78,
          0.047,
          0.047,
          0.002,
          '#33393d',
          18,
        );
    }
    panels(k, 0, top, -0.22, 2.1, 0.62);
    for (const z of [-0.6, -0.57]) k.box(0, top + 0.012, z, 2.1, 0.012, 0.012, '#c9d0d2');
    p.tank(1.28, 0.55, 0.12, 0.5, WHITE, '#2a8fa8').park(0.65, 0.95, 1.0, 0.44);
    p.flat(-0.55, 0.95, 0.3, 0.85, PAVE, 2)
      .row(-L + 0.2, 0.75, -L + 0.2, 1.3, 3)
      .row(-0.95, 1.3, -1.2, 1.3, 1);
    k.box(-0.2, 0.02, 1.28, 0.36, 0.16, 0.04, '#2a8fa8', 0.7);
  },
  carworks(p) {
    const { k, L } = p,
      hue = p.pick(CARS.slice(0, 4));
    p.ground('#aeb0aa');
    p.works(-0.75, -1.15, 3.1, 0.62, 1.9, '#dfe3e2', '#7f8a90');
    p.works(1.55, -1.3, 1.2, 0.8, 1.5, '#cfd6d8', '#6f7c84');
    k.box(-0.75, 0.42, -0.19, 3.12, 0.12, 0.02, hue);
    p.block(1.6, 0.05, 1.1, 0.7, 3, WHITE, hue);
    // Test loop around the yard of finished cars.
    p.flat(-0.6, 1.25, 3.4, 1.9, ASPH, 1).flat(-0.6, 1.25, 2.9, 1.4, '#a4bd84', 2).flat(-0.6, 1.25, 2.6, 1.1, ASPH, 3);
    for (let z = 0; z < 3; z++) for (let x = 0; x < 14; x++) if (p.r() < 0.88) p.car(-1.75 + x * 0.177, 0.9 + z * 0.34);
    p.car(-2.18, 1.2, 0, RED).car(0.95, 1.5, Math.PI, '#ffffff');
    for (let i = 0; i < 3; i++) p.truck(1.45 + i * 0.32, 1.25, 0, WHITE);
    p.stack(2.2, -2.2, 0.08, 1.35).fence(0.13, '#8b979d', [1.75, 0.7]);
    p.row(-L + 0.2, -L + 0.2, 1.2, -L + 0.2, 8);
  },
  exchange(p) {
    const { k } = p;
    p.ground('#dcd8cc');
    // A temple to trade: steps, columns, and a glass tower that outgrew it.
    for (let i = 0; i < 3; i++)
      k.box(0, 0.02 + i * 0.04, 0.2 - i * 0.03, 1.7 - i * 0.1, 0.04, 1.2 - i * 0.1, '#ece6d8');
    k.box(0, 0.14, 0.02, 1.4, 0.55, 0.7, '#f4ecd8')
      .box(0, 0.69, 0.14, 1.54, 0.07, 0.98, '#e4ddcc')
      .gable(0, 0.76, 0.14, 1.54, 0.24, 0.96, '#f4ecd8');
    for (let i = 0; i < 6; i++) k.cyl(-0.65 + i * 0.26, 0.14, 0.54, 0.045, 0.038, 0.55, '#ffffff', 10);
    k.box(0, 0.14, 0.375, 0.24, 0.4, 0.01, '#4d3b2c').box(0, 0.6, 0.632, 1.3, 0.05, 0.012, '#8dffb0', 1);
    p.block(0.1, -0.62, 1.2, 0.5, 6, '#7fb0c4', '#e9eef0', 0.25);
    k.box(-0.62, 0.02, -0.62, 0.2, 1.85, 0.42, '#e9eef0').cyl(0.1, 1.55, -0.62, 0.012, 0.008, 0.4, '#d8433b', 5);
    p.lamp(-0.85, 0.85).lamp(0.85, 0.85);
  },
  gasplant(p) {
    const { k } = p;
    p.ground('#bdbcb2');
    // Two trains: air house with its filters, turbine hall, boiler in its frame, chimney, gas from the yellow main.
    for (const z of [-0.95, -0.25]) {
      const top = clad(k, -0.35, z, 1.2, 0.36, 0.44, '#dfe5e6', '#3b7a9e');
      portal(k, -0.62, z + 0.22, 0.24, 0.24, '#5f6d75');
      for (let i = 0; i < 3; i++) k.vent(-0.62 + i * 0.26, top, z);
      k.box(-0.86, top, z, 0.16, 0.16, 0.36, '#c6ced2');
      for (let i = 0; i < 5; i++) k.box(-0.86, top + 0.018 + i * 0.028, z, 0.172, 0.01, 0.372, '#8b979d');
      k.box(0.42, 0.02, z, 0.3, 0.58, 0.32, '#aab4b9').rim(0.42, 0.6, z, 0.34, 0.36, '#d6b23c', 0.04, 0.005);
      for (const s of [-1, 1])
        for (const e of [-1, 1]) k.box(0.42 + s * 0.165, 0.02, z + e * 0.175, 0.018, 0.6, 0.018, STEEL);
      for (const y of [0.2, 0.39]) {
        k.box(0.42, y, z, 0.36, 0.008, 0.4, '#77838a').rim(0.42, y + 0.045, z, 0.36, 0.4, '#d6b23c', 0.005, 0.005);
        for (const s of [-1, 1])
          for (const e of [-1, 0, 1]) k.box(0.42 + s * 0.177, y, z + e * 0.19, 0.005, 0.05, 0.005, '#d6b23c');
      }
      p.stack(0.45, z, 0.1, 1.35).beam([-0.95, 0.12, z], [-1.3, 0.12, z], 0.07, 0.07, '#d8c24a');
    }
    p.tank(1.08, -0.9, 0.26, 0.42).tank(1.08, -0.25, 0.26, 0.42);
    p.beam([-1.3, 0.12, -1.1], [-1.3, 0.12, 1.2], 0.06, 0.06, '#d8c24a');
    p.block(-0.75, 0.95, 0.9, 0.42, 2, WHITE, '#3f7fa8').park(0.6, 0.95, 0.9, 0.5);
    for (let i = 0; i < 3; i++) transformer(k, -0.5 + i * 0.36, 0.38);
    p.fence(0.13, '#8b979d', [0, 0.5]).row(-1.35, -1.36, 1.35, -1.36, 6);
  },
  solar(p) {
    const { k, L, v } = p;
    p.ground(LAWN);
    const rows = 7,
      cut = v % 3;
    for (let j = 0; j < rows; j++) {
      const z = -L + 0.4 + j * 0.46;
      for (let i = 0; i < 6; i++) {
        const x = -L + 0.42 + i * 0.6;
        // A corner left to the sheep, or to the workshop.
        if ((cut === 1 && i > 3 && j > 4) || (cut === 2 && i < 2 && j > 4) || (j === rows - 1 && i === 2)) continue;
        const g = new T.BoxGeometry(0.56, 0.014, 0.3);
        g.rotateX(0.5);
        g.translate(x + 0.08, 0.14, z);
        k.add(g, i % 2 ? '#23406f' : '#264a80').box(x + 0.08, 0.02, z - 0.06, 0.02, 0.13, 0.02, STEEL);
      }
    }
    k.box(0.1, 0.02, L - 0.4, 0.3, 0.2, 0.2, WHITE).box(0.1, 0.22, L - 0.4, 0.34, 0.02, 0.24, '#59636a');
    if (cut)
      for (let i = 0; i < 6; i++)
        p.put((cut === 1 ? 1 : -1) * p.r(0.9, 1.7), p.r(0.9, 1.6), p.r(0, 6), () =>
          k.box(0, 0.045, 0, 0.05, 0.045, 0.08, '#f4efe6').box(0, 0.06, 0.05, 0.03, 0.03, 0.03, '#3a3430'),
        );
    p.fence(0.1, '#8b979d', [0.1, 0.4]);
  },
  fusion(p) {
    const { k } = p;
    p.ground('#d5dbdc').flat(0, 0.1, 3.4, 3.2, '#c3cace');
    const ring = (r: number, t: number, y: number, c: string, g = 0) => {
      const o = new T.TorusGeometry(r, t, 20, 72);
      o.rotateX(Math.PI / 2);
      o.translate(-0.3, y, -0.45);
      k.add(o, c, g);
    };
    ring(0.92, 0.26, 0.38, '#e9f3f4');
    // Windows on the plasma, all around.
    ring(0.92, 0.05, 0.615, '#5ce0ff', 1);
    ring(1.3, 0.024, 0.16, '#59636a');
    ring(1.3, 0.024, 0.23, '#8b979d');
    // Coils: each one a flat D that goes right round the ring, on its two feet, fed by a cable from the main.
    const D = new T.Shape(),
      hole = new T.Path();
    D.moveTo(-0.31, 0.0);
    D.lineTo(-0.31, 0.62);
    D.bezierCurveTo(-0.3, 0.84, 0.08, 0.84, 0.25, 0.68);
    D.bezierCurveTo(0.42, 0.52, 0.42, 0.24, 0.27, 0.08);
    D.lineTo(0.25, 0);
    D.closePath();
    hole.absellipse(-0.0, 0.37, 0.24, 0.27, 0, Math.PI * 2, true, 0);
    D.holes.push(hole);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6,
        g = new T.ExtrudeGeometry(D, {
          depth: 0.07,
          bevelEnabled: true,
          bevelSize: 0.008,
          bevelThickness: 0.008,
          bevelOffset: -0.008,
          bevelSegments: 1,
          curveSegments: 10,
        });
      // Outwards is +x in the drawing.
      g.translate(0.92, 0.02, -0.035).rotateY(a).translate(-0.3, 0, -0.45);
      k.add(g, i % 2 ? '#7aa8c4' : '#6b9ab8');
      const out = (r: number, y: number, t = 0): P3 => [
        -0.3 + Math.cos(a) * r + Math.sin(a) * t,
        y,
        -0.45 - Math.sin(a) * r + Math.cos(a) * t,
      ];
      rod(k, out(1.24, 0.36), out(1.31, 0.23), 0.014, '#c8683f', 0.014, 10);
      for (const t of [-0.05, 0.05]) rod(k, out(1.1, 0.02, t), out(1.13, 0.14, t), 0.013, '#59636a', 0.013, 8);
    }
    k.cyl(-0.3, 0.02, -0.45, 0.34, 0.22, 1.35, '#ffffff', 18)
      .cyl(-0.3, 1.37, -0.45, 0.17, 0.17, 0.07, '#5ce0ff', 18, 1)
      .cyl(-0.3, 1.44, -0.45, 0.19, 0.05, 0.12, '#ffffff', 18);
    p.block(1.35, 0.6, 0.8, 1.6, 3, WHITE, '#3f7fa8').block(-0.9, 1.35, 1.7, 0.5, 2, WHITE, '#3f7fa8');
    for (let i = 0; i < 4; i++) p.tank(1.65 - i * 0.36, -1.55, 0.15, 0.5, '#ffffff', '#5ce0ff');
    p.beam([0.5, 0.3, -0.9], [1.35, 0.3, -1.5], 0.08, 0.08, '#5ce0ff')
      .park(0.47, 1.28, 0.8, 0.45)
      .row(-1.85, -1.85, -1.85, 1.6, 7)
      .fence(0.12, '#9aa4a8', [0.5, 0.6], false, 0.06);
  },
  hydro(p) {
    const { k } = p;
    p.ground(LAWN).flat(0, 0.55, 2.7, 0.9, '#c9cbc4');
    // Forebay behind a dam with its buttresses and its road, steel pipes down to the turbines, powerhouse, tailrace.
    const wall = '#c9c4b6';
    p.flat(0, -1.1, 2.8, 0.6, '#4f9fc0', 2);
    k.box(0, 0.02, -0.74, 2.86, 0.62, 0.12, wall).box(0, 0.64, -0.74, 2.9, 0.024, 0.22, '#b7b2a5');
    k.box(0, 0.664, -0.74, 2.86, 0.004, 0.13, ASPH);
    for (const s of [-1, 1]) {
      k.box(0, 0.7, -0.74 + s * 0.1, 2.88, 0.007, 0.007, STEEL);
      for (let i = 0; i <= 24; i++) k.box((i / 24 - 0.5) * 2.86, 0.66, -0.74 + s * 0.1, 0.007, 0.046, 0.007, STEEL);
    }
    for (let i = 0; i < 7; i++) {
      const x = -1.38 + i * 0.46,
        side = new T.ExtrudeGeometry(
          new T.Shape([new T.Vector2(0, 0), new T.Vector2(0.3, 0), new T.Vector2(0.04, 0.6), new T.Vector2(0, 0.6)]),
          { depth: 0.07, bevelEnabled: false },
        );
      k.add(side.rotateY(-Math.PI / 2).translate(x + 0.035, 0.02, -0.69), '#b0a999');
    }
    // Lifting gear of the gates, over each intake.
    for (const x of [-0.69, 0, 0.69]) {
      const pipe = (a: P3, b: P3, r: number, c: string) => rod(k, a, b, r, c, r, 24);
      for (const s of [-1, 1]) k.box(x + s * 0.09, 0.66, -0.86, 0.02, 0.22, 0.02, STEEL);
      k.box(x, 0.87, -0.86, 0.24, 0.03, 0.05, '#e0a93a').box(x, 0.9, -0.86, 0.07, 0.04, 0.05, '#59636a');
      for (const s of [-1, 1]) k.box(x + s * 0.05, 0.3, -0.86, 0.004, 0.57, 0.004, '#3a4147');
      pipe([x, 0.44, -0.7], [x, 0.4, -0.5], 0.072, '#8e9ba1');
      pipe([x, 0.4, -0.5], [x, 0.14, -0.06], 0.072, '#8e9ba1');
      pipe([x, 0.14, -0.06], [x, 0.12, 0.06], 0.072, '#8e9ba1');
      for (const [y, z] of [
        [0.4, -0.5],
        [0.27, -0.28],
        [0.14, -0.06],
      ])
        pipe([x, y + 0.006, z - 0.012], [x, y - 0.006, z + 0.012], 0.082, '#5f6d75');
      for (const [y, z] of [
        [0.33, -0.38],
        [0.2, -0.16],
      ])
        k.box(x, 0.02, z, 0.13, y - 0.06, 0.05, '#b0a999');
      // Where the water comes out: walls, a gate half raised, foam.
      const X = x * 1.05;
      k.box(X, 0.02, 0.95, 0.26, 0.018, 0.86, '#5fb3d0').box(X, 0.038, 0.61, 0.2, 0.004, 0.1, '#eaf6fa');
      for (const s of [-1, 1]) k.box(X + s * 0.148, 0.02, 0.95, 0.036, 0.05, 0.86, wall);
      k.box(X, 0.05, 0.545, 0.26, 0.09, 0.02, '#59636a').box(X, 0.14, 0.545, 0.33, 0.025, 0.05, wall);
    }
    // The powerhouse: tall arched bays, a roof of zinc with its lantern.
    k.box(0, 0.02, 0.28, 2.3, 0.44, 0.5, '#e9dcc3')
      .box(0, 0.02, 0.28, 2.33, 0.06, 0.53, '#b0a999')
      .box(0, 0.45, 0.28, 2.35, 0.025, 0.55, '#f3ead6');
    for (const s of [-1, 1])
      for (let i = 0; i < 11; i++) {
        const x = (i - 5) * 0.2,
          z = 0.28 + s * 0.251;
        k.box(x, 0.12, z, 0.1, 0.25, 0.006, '#5e97ac', 0.5).box(x, 0.115, z, 0.124, 0.265, 0.004, '#f3ead6');
        for (const q of [0.2, 0.28]) k.box(x, q, z + s * 0.003, 0.1, 0.005, 0.004, '#f3ead6');
        k.box(x, 0.12, z + s * 0.003, 0.005, 0.25, 0.004, '#f3ead6');
        if (i < 10) k.box(x + 0.1, 0.06, z, 0.034, 0.39, 0.02, '#e4ddcc');
      }
    k.hip(0, 0.475, 0.28, 2.4, 0.17, 0.6, '#5d7180', 0.2)
      .box(0, 0.62, 0.28, 1.5, 0.05, 0.12, '#cfe2e8', 0.3)
      .box(0, 0.67, 0.28, 1.54, 0.012, 0.16, '#5d7180');
    portal(k, 1.02, 0.531, 0.16, 0.2, '#4f6a78');
    // Lorries come to the door of the hall; the current leaves on the other side.
    p.mouth(1.08, 0.28, 0.56);
    transformer(k, -1.18, 0.86);
    k.box(-1.18, 0.02, 1.16, 0.02, 0.6, 0.02, STEEL).box(-1.18, 0.58, 1.16, 0.34, 0.016, 0.016, STEEL);
    for (const s of [-1, 0, 1]) k.cyl(-1.18 + s * 0.15, 0.54, 1.16, 0.008, 0.008, 0.04, '#7a4a34', 10);
    p.row(-1.36, 0.36, -1.36, -0.4, 3, 0.9);
  },
  airport: (p) => airfield(p, airfieldOf('airport', p.n)!, false),
  intl: (p) => airfield(p, airfieldOf('intl', p.n)!, true),
  airbase(p) {
    const { k, L } = p;
    p.ground(LAWN).runway(-1.9, 4.8, 0.55);
    p.flat(0, -1.25, 4.2, 0.22, '#6a6e72')
      .flat(0, 1.95, 4.6, 0.85, '#8d9296')
      .flat(-1.9, 0.3, 0.24, 3, '#6a6e72')
      .flat(1.9, 0.3, 0.24, 3, '#6a6e72');
    // Hardened shelters covered with earth.
    for (let i = 0; i < 4; i++) {
      const x = -1.35 + i * 0.72,
        g = new T.CylinderGeometry(0.3, 0.3, 0.66, 14, 1, false, 0, Math.PI);
      g.rotateZ(Math.PI / 2);
      g.rotateY(Math.PI / 2);
      g.translate(x, 0.02, -0.6);
      k.add(g, '#7d8763').box(x, 0.02, -0.262, 0.42, 0.22, 0.012, '#39424a');
    }
    p.shed(-1.1, 0.75, 1.0, 0.42, 0.8, '#7d8763', '#5f6a4c').shed(0.15, 0.75, 1.0, 0.42, 0.8, '#7d8763', '#5f6a4c');
    p.tower(1.3, 0.75, 0.95, '#c9c4b6').block(1.95 - 0.7, 0.15, 0.6, 0.36, 2, '#c9c4b6', '#5f6a4c');
    // Radar dome and fuel.
    const d = new T.SphereGeometry(0.24, 32, 20);
    d.translate(-L + 0.4, 0.52, -0.55);
    k.box(-L + 0.4, 0.02, -0.55, 0.3, 0.3, 0.3, '#c9c4b6').add(d, '#ffffff');
    for (let i = 0; i < 3; i++) p.tank(L - 0.3, -0.7 + i * 0.34, 0.14, 0.24, '#7d8763', '#5f6a4c');
    p.fence(0.16, '#8b979d', [0, 0.6]).lamp(-0.5, 1.45, 0.6).lamp(0.75, 1.45, 0.6);
  },
  barracks(p) {
    const { k, v } = p,
      wall = p.pick(['#c9c4b6', '#a8664a', '#b8b48f']),
      roof = p.pick(['#5f6a4c', '#5d7180']);
    p.ground('#b0ab8c').flat(0, 0.95, 2.7, 0.95, '#a39d86', 1);
    for (let i = 0; i < 3; i++) p.shed(-0.95 + i * 0.72, -0.8, 0.56, 0.3, 1.05, wall, roof, false, '#4a4f3c');
    k.box(-0.4, 0.02, 0.12, 1.4, 0.44, 0.4, wall)
      .windows(-0.4, 0.04, 0.12, 1.4, 0.4, 2, 0.21, 9, 3)
      .hip(-0.4, 0.46, 0.12, 1.48, 0.16, 0.48, roof, 0.5);
    // Assault course: a wall to climb, a net, a beam over a ditch of sand, bars to hang from.
    const wood = '#8a5f3c',
      X = 1.15;
    p.flat(X, -0.62, 0.42, 1.2, '#cdb98c', 1);
    k.box(X, 0.02, -1.14, 0.3, 0.14, 0.02, wood);
    for (let i = 0; i < 5; i++) k.box(X, 0.025 + i * 0.028, -1.128, 0.3, 0.003, 0.004, '#5b3d27');
    for (const s of [-1, 1]) {
      k.box(X + s * 0.155, 0.02, -1.14, 0.016, 0.16, 0.03, '#6b482c');
      k.cyl(X + s * 0.15, 0.02, -0.9, 0.008, 0.008, 0.21, '#6b482c', 8);
      k.cyl(X + s * 0.12, 0.02, -0.62, 0.012, 0.012, 0.04, '#6b482c', 8);
      for (const z of [-0.42, -0.16]) k.cyl(X + s * 0.07, 0.02, z, 0.007, 0.007, 0.17, '#59636a', 8);
      k.box(X + s * 0.07, 0.186, -0.29, 0.01, 0.01, 0.28, '#59636a');
    }
    k.box(X, 0.222, -0.9, 0.33, 0.014, 0.014, '#6b482c').box(X, 0.06, -0.62, 0.3, 0.018, 0.022, wood);
    for (let i = 0; i < 9; i++) k.box(X - 0.14 + i * 0.035, 0.03, -0.9, 0.0025, 0.195, 0.0025, '#cdbb91');
    for (let i = 0; i < 6; i++) k.box(X, 0.045 + i * 0.03, -0.9, 0.29, 0.0025, 0.0025, '#cdbb91');
    for (let i = 0; i < 8; i++) k.box(X, 0.187, -0.41 + i * 0.034, 0.14, 0.007, 0.007, '#8b979d');
    lookout(k, 1.2, 0.2, 0.55, wood, roof);
    if (v % 2)
      for (let i = 0; i < 5; i++)
        k.gable(0.62 + (i % 2) * 0.2, 0.02, 0.05 + (i >> 1) * 0.17, 0.15, 0.1, 0.13, '#6b7552').gable(
          0.62 + (i % 2) * 0.2,
          0.02,
          0.116 + (i >> 1) * 0.17,
          0.05,
          0.07,
          0.002,
          '#33382b',
        );
    p.fence(0.2, '#8b8a76', [0.5, 0.5]).lamp(-1.3, 0.4, 0.55);
  },
  arms(p) {
    const { k, v } = p,
      m = v % 2 ? 1 : -1;
    p.ground('#b3b0a4').flat(0, 0.95, 2.8, 0.95, '#8d9296', 1);
    p.works(m * -0.3, -0.45, 1.9, 0.62, 1.4, p.pick(['#8d99a0', '#9c5a48', '#7f8a78']), '#56636d');
    for (let i = 0; i < 3; i++) portal(k, m * -0.3 - 0.6 + i * 0.6, 0.25, 0.4, 0.4, '#4d5257');
    p.stack(m * 0.95, -1.15, 0.1, 1.5)
      .stack(m * 1.25, -1.15, 0.1, 1.3)
      .block(m * 1.08, -0.3, 0.55, 0.7, 2, '#c9c4b6', '#5f6a4c');
    // The travelling crane takes a turret from the hall to its hull.
    const hook = gantry(k, m * -0.3, 0.52, 1.36, 0.74, 0.5, 0.2 * m, '#e0a93a', 0.24),
      [hx, , hz] = hook;
    slings(k, hook, 0.12, 0.13, 0.36);
    k.add(
      new T.CylinderGeometry(0.075, 0.105, 0.062, 8)
        .rotateY(Math.PI / 8)
        .scale(1, 1, 1.25)
        .translate(hx, 0.33, hz),
      '#7d8763',
    )
      .cyl(hx - 0.025, 0.361, hz - 0.03, 0.03, 0.027, 0.016, '#6b7552', 16)
      .box(hx, 0.312, hz + 0.12, 0.05, 0.036, 0.04, '#6b7552')
      .add(
        new T.CylinderGeometry(0.009, 0.011, 0.3, 14).rotateX(Math.PI / 2).translate(hx, 0.332, hz + 0.27),
        '#6b7552',
      )
      .add(
        new T.CylinderGeometry(0.014, 0.014, 0.04, 14).rotateX(Math.PI / 2).translate(hx, 0.332, hz + 0.41),
        '#4b5242',
      )
      .cyl(hx, 0.284, hz, 0.082, 0.082, 0.018, '#59604c', 24);
    p.fence(0.2, '#8b8a76', [m * 0.6, 0.8]).lamp(m * 1.3, 0.45, 0.6);
  },
  lumber(p) {
    const { k, v } = p,
      m = v % 2 ? 1 : -1;
    p.ground('#b89a72');
    p.shed(m * -0.6, -0.75, 1.3, 0.4, 0.75, '#8a5f3c', '#5f6a4c', true, '#2c2520').shed(
      m * -0.85,
      0.15,
      0.8,
      0.3,
      0.5,
      '#a9835a',
      '#c06a3f',
      true,
    );
    const logs = (x: number, z: number, m2: number, ry: number, c: string) =>
      p.put(x, z, ry, () => {
        for (let r = 0, y = 0.02; r < m2; r++, y += 0.075)
          for (let i = 0; i < m2 - r + 2; i++) {
            const x = (i - (m2 - r + 1) / 2) * 0.086,
              R = p.r(0.036, 0.0425),
              l = p.r(0.6, 0.68),
              g = new T.CylinderGeometry(R * 0.92, R, l, 12, 1, true);
            k.add(g.rotateX(Math.PI / 2).translate(x, y + 0.042, 0), i % 3 ? c : '#9b7448');
            // Pale wood where the saw went through, darker at the heart.
            for (const s of [-1, 1])
              for (const [f, q] of [
                [1, '#dcb984'],
                [0.36, '#c1935a'],
              ] as const) {
                const e = new T.CircleGeometry(R * f * (s > 0 ? 1 : 0.92), 12);
                if (s < 0) e.rotateY(Math.PI);
                k.add(e.translate(x, y + 0.042, s * (l / 2 + (f < 1 ? 0.001 : 0))), q);
              }
          }
      });
    logs(m * 0.55, -0.95, 4, 0, '#8a6240');
    logs(m * 1.1, -0.95, 3, 0, '#a57a4e');
    logs(m * 0.95, 0.05, 4, 0.2, '#7c5634');
    // Sawn planks drying in stacks: air between the layers, a board against the rain on top.
    for (let i = 0; i < 6; i++) {
      const x = m * (-0.1 + (i % 3) * 0.24),
        z = 0.35 + (i > 2 ? 0.42 : 0),
        rows = 4 + ((i * 2) % 5);
      for (const e of [-0.13, 0, 0.13]) k.box(x, 0.02, z + e, 0.19, 0.014, 0.016, '#7c5a3a');
      for (let j = 0; j < rows; j++) {
        const y = 0.034 + j * 0.016;
        for (let q = 0; q < 6; q++)
          k.box(
            x + (q - 2.5) * 0.031,
            y,
            z + p.r(-0.005, 0.005),
            0.028,
            0.011,
            0.36,
            p.pick(['#d9b679', '#cfa766', '#e2c48c']),
          );
        for (const e of [-0.13, 0, 0.13]) k.box(x, y + 0.011, z + e, 0.186, 0.005, 0.008, '#9b7448');
      }
      if (i % 2) k.box(x, 0.036 + rows * 0.016, z, 0.21, 0.004, 0.38, '#8b979d');
    }
    p.truck(m * -0.7, 0.95, Math.PI / 2, '#c8543f', '#8a6240')
      .truck(m * 0.75, 1.1, -1.2, '#3b7a9e', '#8a6240')
      .digger(m * 0.25, -0.35, 1.2);
    // The young forest that will be cut in thirty years.
    for (let i = 0; i < 10; i++) k.cyl(-1.32 + i * 0.29, 0.02, -1.35, 0.05, 0.002, 0.16 + (i % 3) * 0.04, '#4f8a4a', 6);
    p.heap(m * -1.25, 0.75, 0.2, 0.2, '#d9b679').row(m * 1.38, 0.5, m * 1.38, 1.38, 3);
  },
  depot(p) {
    const { k, v } = p;
    p.ground('#c9cbc4').flat(0, 0.62, 1.9, 0.66, ASPH, 1);
    const top = clad(
      k,
      0,
      -0.38,
      1.76,
      0.5,
      1.1,
      p.pick(['#c3cdd2', '#d8d3c4', '#93a9b8']),
      p.pick(['#e0a93a', '#3b7a9e', '#c8543f']),
    );
    for (let i = 0; i < 5; i++) {
      // A dock for each lorry: its door, the rubber cushion around it, bumpers at the height of the bed.
      const x = -0.68 + i * 0.34;
      portal(k, x, 0.17, 0.2, 0.24, '#5f6d75');
      for (const e of [-1, 1])
        k.box(x + e * 0.118, 0.06, 0.196, 0.022, 0.23, 0.04, '#2b3034').box(
          x + e * 0.07,
          0.03,
          0.2,
          0.03,
          0.035,
          0.03,
          '#1f2427',
        );
      k.box(x, 0.28, 0.196, 0.258, 0.022, 0.04, '#2b3034');
      if (p.r() < 0.6) p.truck(-0.68 + i * 0.34, 0.5, 0, undefined);
    }
    if (v % 2) panels(k, 0, top, -0.4, 1.5, 0.8);
    else
      for (let i = 0; i < 4; i++)
        k.box(-0.6 + i * 0.4, top, -0.4, 0.22, 0.02, 0.72, '#e4e8e8').box(
          -0.6 + i * 0.4,
          top + 0.02,
          -0.4,
          0.19,
          0.012,
          0.69,
          '#9fd0e0',
          0.3,
        );
    p.lamp(-0.9, 0.9).lamp(0.9, 0.9);
  },
  market(p) {
    const { k } = p,
      c = p.pick(['#4a7f9c', '#5f8f7e', '#a8432f']);
    p.ground('#d9d4c6');
    // Iron and glass hall.
    k.box(0, 0.02, -0.4, 1.7, 0.12, 0.9, '#a5573f');
    for (let i = 0; i < 9; i++)
      for (const z of [-0.84, 0.04]) k.box(-0.84 + i * 0.21, 0.14, z, 0.03, 0.36, 0.03, '#33473a');
    k.box(0, 0.14, -0.4, 1.62, 0.36, 0.82, GLASS, 0.3);
    p.k.gable(0, 0.5, -0.4, 1.02, 0.24, 1.8, c, true).gable(0, 0.66, -0.4, 0.4, 0.16, 1.5, '#dfe9ea', true);
    // Stalls and their crates.
    for (let i = 0; i < 8; i++) {
      const x = -0.72 + (i % 4) * 0.48,
        z = 0.38 + (i >> 2) * 0.36;
      k.box(x, 0.02, z, 0.28, 0.08, 0.13, '#a9835a').box(
        x,
        0.24,
        z,
        0.34,
        0.02,
        0.22,
        p.pick(['#d8433b', '#2f7d57', '#e0a93a', '#3b7a9e', '#f3f4f2']),
      );
      for (const s of [-1, 1]) k.box(x + s * 0.15, 0.02, z + 0.09, 0.012, 0.22, 0.012, '#59636a');
      for (let j = 0; j < 4; j++)
        k.box(x - 0.1 + j * 0.066, 0.1, z, 0.05, 0.03, 0.09, ['#d8433b', '#e8c640', '#6fb04f', '#e2683c'][(i + j) % 4]);
    }
    p.row(-0.92, 0.9, 0.92, 0.92, 2, 1);
  },
  rescue(p) {
    if (p.L < FIELD / 2) return station(p);
    const { k, L } = p;
    // Runway and taxiway at the back, four stands on the apron, hangars, the watchtower, and the basin where tanks are filled.
    p.ground(LAWN);
    p.swept = SWEPT;
    p.runway(RUNWAY, 4.8, 0.62);
    p.flat(0, -1.28, 4.4, 0.18, '#6a6e72').flat(0, -0.42, 4.5, 1.4, '#b7bab8');
    for (const x of [-2.1, 2.1]) p.flat(x, -1.5, 0.2, 0.4, '#6a6e72');
    for (const [x, z] of STANDS) {
      // Yellow line to the wheel mark, box around the stand, hydrant and its hose.
      k.box(x, 0.0262, z - 0.42, 0.014, 0.002, 0.62, '#f0c53a').box(x, 0.0262, z + 0.02, 0.1, 0.002, 0.014, '#f0c53a');
      for (const s of [-1, 1]) k.box(x + s * 0.57, 0.0262, z - 0.02, 0.008, 0.002, 0.86, '#ffffff');
      k.cyl(x + 0.47, 0.024, z + 0.4, 0.014, 0.012, 0.055, RED, 12).cyl(
        x + 0.47,
        0.079,
        z + 0.4,
        0.016,
        0.006,
        0.012,
        RED,
        12,
      );
      const hose = new T.TorusGeometry(0.03, 0.006, 6, 16).rotateX(Math.PI / 2);
      k.add(hose.translate(x + 0.4, 0.032, z + 0.4), '#d9c27a');
      k.box(x - 0.45, 0.024, z + 0.4, 0.05, 0.05, 0.03, '#d9a53a');
    }
    hangar(p, -1.55, 0.92, 1, true, RED);
    hangar(p, -0.35, 0.92, 1, false, RED);
    // Crew building with its watch room, briefing terrace and mast.
    p.block(0.72, 0.98, 0.78, 0.58, 2, WHITE, RED);
    p.tower(0.72, 0.98, 0.95);
    // Filling basin: concrete rim, blue water, pumps and red pipes to the stands; retardant tanks beside it.
    k.box(1.75, 0.02, 0.86, 0.98, 0.05, 0.78, '#c9cbc4').box(1.75, 0.062, 0.86, 0.88, 0.01, 0.68, '#4f9fc0');
    for (const s of [-1, 1])
      k.box(1.75 + s * 0.3, 0.07, 0.46, 0.09, 0.05, 0.07, '#3f7fa9').box(
        1.75 + s * 0.3,
        0.05,
        0.38,
        0.02,
        0.02,
        0.16,
        RED,
      );
    k.box(0.02, 0.03, 0.315, 4.1, 0.016, 0.016, RED);
    for (let i = 0; i < 6; i++) k.box(1.3 + i * 0.18, 0.07, 1.245, 0.012, 0.06, 0.012, '#d5d9da');
    k.box(1.75, 0.124, 1.245, 0.94, 0.007, 0.007, '#d5d9da');
    for (const x of [1.42, 1.72, 2.02]) p.tank(x, 1.55, 0.11, 0.3, WHITE, RED);
    // Windsock, crash tender, cars of the crews, fence and trees.
    sock(k, -L + 0.25, -1.35);
    k.van(0.12, 0.62, RED, '#ffffff', 0.3, Math.PI / 2);
    p.park(-1.2, 2.0, 1.7, 0.7).park(1.1, 2.05, 1.6, 0.6).flat(0, 2, 0.24, 0.95, ASPH, 1);
    p.row(-2.35, 1.6, -2.35, 2.35, 3).row(2.33, 1.85, 2.33, 2.35, 2).row(-2.35, 0.5, -2.35, 1.3, 3, 0.9);
    p.lamp(0.2, 1.62).lamp(-0.96, 0.32);
    p.fence(0.1, '#8b979d', [0, 0.5]);
  },
  reserve(p) {
    const { k } = p;
    p.ground(LAWN);
    k.cyl(0.35, 0.021, -0.3, 0.48, 0.44, 0.008, '#4f9fc0', 40).cyl(0.6, 0.021, -0.05, 0.28, 0.26, 0.009, '#4f9fc0', 36);
    p.shed(-0.55, 0.45, 0.6, 0.26, 0.42, '#a9835a', '#5f6a4c', true).mouth(-0.55, 0.28, 0.68);
    // The hide of the wardens, above the reeds.
    lookout(k, -0.55, -0.5, 0.78, '#7c5a3a', '#5f6a4c');
    // Boardwalk over the pond.
    for (let i = 0; i < 8; i++) k.box(-0.25 + i * 0.13, 0.05, 0.25 - i * 0.06, 0.11, 0.014, 0.16, '#a9835a');
    // A belt of trees at the back and in the front corners: neither in the pond nor across the way in.
    for (let i = 0; i < 11; i++) {
      const back = i < 6,
        x = back ? -0.24 + i * 0.22 : 0.2 + (i - 6) * 0.17;
      k.tree(
        x + p.r(-0.04, 0.04),
        back ? p.r(-0.92, -0.82) : p.r(0.76, 0.92),
        p.r(1, 1.8),
        p.pick(['#5b9a4a', '#4f8a4a', '#6fa04f']),
      );
    }
    for (let i = 0; i < 14; i++)
      k.cyl(0.35 + Math.sin(i) * 0.5, 0.02, -0.3 + Math.cos(i) * 0.46, 0.012, 0.002, p.r(0.1, 0.18), '#7a9a4a', 4);
  },
  gasworks(p) {
    const { k } = p;
    p.ground('#bdbcb2');
    for (const [x, z, r] of [
      [-0.5, -0.45, 0.34],
      [0.35, -0.5, 0.3],
      [-0.1, 0.3, 0.26],
    ]) {
      const g = new T.SphereGeometry(r, 36, 24);
      g.translate(x, r + 0.16, z);
      k.add(g, WHITE).cyl(x, r + 0.13, z, r + 0.008, r + 0.008, 0.05, p.pick(['#e0a93a', '#3b7a9e']), 18);
      const R = r * 0.94,
        leg = (i: number, y: number): P3 => [x + Math.sin(i * 0.7854) * R, y, z + Math.cos(i * 0.7854) * R];
      for (let i = 0; i < 8; i++) {
        rod(k, leg(i, 0.02), leg(i, r + 0.12), 0.014, STEEL, 0.014, 10);
        k.cyl(leg(i, 0)[0], 0.02, leg(i, 0)[2], 0.028, 0.028, 0.02, '#a9a89e', 12);
        // Crossed ties, against wind and earthquakes.
        rod(k, leg(i, 0.06), leg(i + 1, r), 0.004, '#a7b1b6', 0.004, 6);
        rod(k, leg(i + 1, 0.06), leg(i, r), 0.004, '#a7b1b6', 0.004, 6);
      }
      // Valve on the crown inside its railing, and the stair that winds up to it.
      const top = r * 2 + 0.16;
      k.cyl(x, top - 0.006, z, 0.075, 0.075, 0.01, STEEL, 20).cyl(x, top, z, 0.012, 0.012, 0.06, '#e0a93a', 10);
      for (let i = 0; i < 8; i++)
        k.box(x + Math.sin(i * 0.7854) * 0.072, top, z + Math.cos(i * 0.7854) * 0.072, 0.004, 0.05, 0.004, '#e0a93a');
      k.add(new T.TorusGeometry(0.072, 0.0025, 6, 24).rotateX(Math.PI / 2).translate(x, top + 0.05, z), '#e0a93a');
      let was: P3 | null = null;
      for (let i = 0; i <= 26; i++) {
        const u = i / 26,
          h = -0.12 + u * 1.55,
          a = 0.6 + u * 2.9,
          o = Math.cos(Math.min(1.42, h)) * r + 0.02,
          q: P3 = [x + Math.sin(a) * o, r + 0.16 + Math.sin(Math.min(1.42, h)) * r, z + Math.cos(a) * o];
        k.box(q[0], q[1], q[2], 0.05, 0.004, 0.022, '#7f8a90', 0, a);
        if (was) rod(k, [was[0], was[1] + 0.045, was[2]], [q[0], q[1] + 0.045, q[2]], 0.0025, '#e0a93a', 0.0025, 4);
        was = q;
      }
    }
    p.beam([-0.9, 0.09, 0.1], [0.9, 0.09, 0.1], 0.05, 0.05, '#d8c24a').beam(
      [0.7, 0.09, -0.8],
      [0.7, 0.09, 0.8],
      0.05,
      0.05,
      '#d8c24a',
    );
    p.block(0.55, 0.7, 0.5, 0.3, 1, WHITE, '#3f7fa8').fence(0.13, '#8b979d', [-0.4, 0.4]);
  },
  biogas(p) {
    const { k } = p;
    p.ground(LAWN);
    for (const [x, z, r, c] of [
      [-0.48, -0.42, 0.4, '#5f8f4e'],
      [0.45, -0.45, 0.36, '#4f7f46'],
    ] as const) {
      const d = new T.SphereGeometry(r, 18, 7, 0, 6.2832, 0, Math.PI / 2);
      d.scale(1, 0.75, 1);
      d.translate(x, 0.26, z);
      k.cyl(x, 0.02, z, r, r, 0.24, '#c9c4b6', 18).add(d, c);
    }
    p.shed(-0.5, 0.5, 0.7, 0.26, 0.42, '#8a5f3c', '#5f6a4c', true)
      .tank(0.25, 0.3, 0.12, 0.5)
      .heap(0.72, 0.42, 0.2, 0.2, '#7d8f45');
    p.truck(0.2, 0.75, 1.5, '#2f7d57', '#7d8f45')
      .beam([-0.1, 0.08, -0.4], [0.25, 0.08, 0.2], 0.04, 0.04, '#d8c24a')
      .row(-0.92, -0.92, 0.92, -0.92, 5, 1);
  },
  sewer(p) {
    const { k } = p,
      wall = '#c9c4b6',
      pale = '#dfe3e2';
    p.ground(LAWN).flat(0.1, 0.6, 1.0, 0.16, '#c9c2b0', 1);
    // Clarifiers: their bridges never stop at the same place.
    for (const [x, z, r, c] of [
      [-0.5, -0.47, 0.41, '#6d8f6a'],
      [-0.55, 0.42, 0.34, '#5c8f8a'],
    ] as const)
      p.put(x, z, p.r(0, 6), () => basin(k, 0, 0, r, c));
    // Aeration: two long tanks, the air boils up in lines, one walks between them.
    const [X, Z, W, D] = [0.47, -0.42, 0.78, 0.8];
    k.box(X, 0.02, Z, W, 0.05, D, '#7e8f78').rim(X, 0.02, Z, W, D, wall, 0.1, 0.03);
    k.box(X, 0.02, Z, 0.07, 0.1, D - 0.04, wall);
    for (const s of [-1, 1]) {
      const x = X + s * 0.205;
      k.box(x, 0.07, Z, 0.32, 0.022, D - 0.06, '#7b8f6c', -11);
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 9; j++)
          k.cyl(
            x + (i - 2) * 0.058 + p.r(-0.008, 0.008),
            0.091,
            Z + (j - 4) * 0.083 + p.r(-0.01, 0.01),
            p.r(0.012, 0.024),
            0.004,
            0.003,
            '#c9d3c0',
            9,
          );
      for (let j = 0; j < 5; j++)
        rod(k, [x - 0.16, 0.13, Z + (j - 2) * 0.17], [x + 0.16, 0.13, Z + (j - 2) * 0.17], 0.006, '#5aa9c9', 0.006, 8);
    }
    rod(k, [X, 0.145, Z - D / 2 + 0.03], [X, 0.145, Z + D / 2 - 0.03], 0.014, '#5aa9c9', 0.014, 14);
    for (const s of [-1, 1]) {
      for (let i = 0; i <= 6; i++)
        k.box(X + s * 0.032, 0.12, Z + (i / 6 - 0.5) * (D - 0.06), 0.005, 0.075, 0.005, STEEL);
      for (const y of [0.158, 0.193]) k.box(X + s * 0.032, y, Z, 0.004, 0.004, D - 0.06, STEEL);
    }
    main(
      k,
      [
        [-0.1, 0.055, -0.47],
        [0.08, 0.055, -0.47],
      ],
      0.026,
      '#3b7a9e',
    );
    main(
      k,
      [
        [-0.55, 0.055, -0.07],
        [-0.55, 0.055, 0.09],
      ],
      0.026,
      '#3b7a9e',
    );
    // Digester of the sludge: a round tank under its dome, stairs around it.
    turned(
      k,
      0.0,
      0.3,
      [
        [0.15, 0.02],
        [0.15, 0.26],
        [0.156, 0.262],
        [0.156, 0.275],
        [0.13, 0.315],
        [0.085, 0.345],
        [0.03, 0.358],
        [0.001, 0.36],
      ],
      (y) => (y > 0.27 ? '#7fa08c' : pale),
      36,
    );
    k.cyl(0, 0.35, 0.3, 0.022, 0.022, 0.03, '#59636a', 14);
    for (let i = 0; i < 16; i++) {
      const a = 0.6 + i * 0.15;
      k.box(Math.sin(a) * 0.17, 0.035 + i * 0.0145, 0.3 + Math.cos(a) * 0.17, 0.04, 0.004, 0.028, STEEL, 0, a);
    }
    p.block(0.55, 0.5, 0.62, 0.38, 1, WHITE, '#3f7fa8', 0.28).car(0.1, 0.8, 1.57).fence(0.1, '#8b979d', [0.1, 0.4]);
    k.box(0.55, 0.02, 0.695, 0.07, 0.14, 0.01, '#4a5a64', 0.3).box(0.55, 0.17, 0.72, 0.12, 0.008, 0.06, '#59636a');
  },
  bus(p) {
    const { k } = p,
      c = p.pick(['#2a9d8f', '#d8433b', '#e0a93a']);
    p.ground('#cfcdc4').flat(0, 0.05, 1.92, 1.3, ASPH);
    for (const z of [-0.32, 0.36]) {
      k.box(0, 0.024, z, 1.6, 0.03, 0.16, PAVE);
      // A wing on five masts: ribs that curve up on both sides, panes between them, a gutter in the middle.
      const rib = (e: number) => 0.33 + 0.055 * (e / 0.17) ** 2;
      for (let i = 0; i < 5; i++) {
        const x = -0.7 + i * 0.35;
        rod(k, [x, 0.05, z], [x, 0.33, z], 0.011, '#59636a', 0.008, 12);
        for (let q = -4; q < 4; q++)
          rod(
            k,
            [x, rib(q * 0.0425), z + q * 0.0425],
            [x, rib((q + 1) * 0.0425), z + (q + 1) * 0.0425],
            0.0065,
            '#59636a',
            0.0065,
            6,
          );
        for (const s of [-1, 1]) rod(k, [x, 0.25, z], [x, rib(0.1) - 0.005, z + s * 0.1], 0.005, '#59636a', 0.005, 6);
      }
      for (let q = -4; q < 4; q++) {
        const [e, f] = [q * 0.0425, (q + 1) * 0.0425],
          lean = Math.atan2(rib(f) - rib(e), f - e),
          g = new T.BoxGeometry(1.7, 0.005, Math.hypot(f - e, rib(f) - rib(e)) * 0.96);
        k.add(g.rotateX(-lean).translate(0, (rib(e) + rib(f)) / 2 + 0.008, z + (e + f) / 2), '#b9d3d6');
      }
      for (const s of [-1, 1])
        rod(k, [-0.86, rib(0.17) + 0.008, z + s * 0.17], [0.86, rib(0.17) + 0.008, z + s * 0.17], 0.007, c, 0.007, 8);
      // Seats, times on a post, a number at each end.
      for (const x of [-0.45, 0.05, 0.5]) k.bench(x, z);
      for (const x of [-0.62, 0.3]) {
        rod(k, [x, 0.05, z], [x, 0.2, z], 0.005, '#59636a', 0.005, 8);
        k.box(x, 0.14, z, 0.05, 0.07, 0.008, c).box(x, 0.146, z, 0.04, 0.05, 0.0095, '#f4f6f4', 0.25);
      }
    }
    // The buses themselves come and go (see traffic.ts): here, only their bays.
    for (const [x, z] of BUS_BAYS) for (const s of [-1, 1]) k.box(x, 0.024, z + s * 0.1, 0.5, 0.002, 0.008, '#ffffff');
    p.block(0, -0.75, 1.7, 0.34, 2, WHITE, c);
    k.box(0.85, 0.02, 0.86, 0.04, 0.5, 0.04, '#59636a').box(0.85, 0.46, 0.86, 0.18, 0.14, 0.05, c, 0.7);
  },
  radar(p) {
    const { k } = p;
    p.ground(LAWN);
    p.block(-0.45, 0.35, 0.75, 0.55, 2, '#c9c4b6', '#5f6a4c');
    // The turret: a concrete drum with its ladder and rail, a turning ring, and a fork that holds the dish by both ears.
    const [X, Z] = [0.4, -0.35];
    k.cyl(X, 0.02, Z, 0.25, 0.23, 0.05, '#a9a48c', 32).cyl(X, 0.07, Z, 0.19, 0.18, 0.4, '#b8b48f', 32);
    k.cyl(X, 0.47, Z, 0.24, 0.24, 0.018, '#8f8b72', 32).cyl(X, 0.488, Z, 0.13, 0.13, 0.05, '#4d565c', 32);
    k.cyl(X, 0.538, Z, 0.15, 0.14, 0.03, '#8b979d', 32);
    for (let i = 0; i < 16; i++) {
      const [q, w] = [(i * Math.PI) / 8, ((i + 1) * Math.PI) / 8],
        at = (u: number, y: number): P3 => [X + Math.sin(u) * 0.23, y, Z + Math.cos(u) * 0.23];
      rod(k, at(q, 0.488), at(q, 0.56), 0.004, STEEL, 0.004, 6);
      for (const y of [0.525, 0.56]) rod(k, at(q, y), at(w, y), 0.0035, STEEL, 0.0035, 6);
    }
    for (const q of [-1, 1])
      rod(k, [X + 0.25, 0.02, Z + q * 0.03], [X + 0.25, 0.57, Z + q * 0.03], 0.0045, STEEL, 0.0045, 6);
    for (let i = 0; i < 15; i++) k.box(X + 0.25, 0.05 + i * 0.034, Z, 0.005, 0.005, 0.06, STEEL);
    k.box(X - 0.05, 0.07, Z + 0.183, 0.09, 0.17, 0.012, '#5f6a4c');
    for (const q of [-1, 1]) {
      slab(
        k,
        [
          [Z - 0.09, 0.565],
          [Z + 0.09, 0.565],
          [Z + 0.05, 0.86],
          [Z - 0.02, 0.86],
        ],
        0.026,
        '#7d8a90',
        X + q * 0.15,
        0.004,
      );
      rod(k, [X + q * 0.13, 0.83, Z + 0.015], [X + q * 0.18, 0.83, Z + 0.015], 0.026, '#4d565c', 0.026, 20);
    }
    // Counterweight and motor behind the axis.
    k.box(X, 0.66, Z - 0.12, 0.24, 0.12, 0.1, '#59636a').box(X, 0.79, Z - 0.02, 0.27, 0.05, 0.06, '#8b979d');
    // The bowl, its back on a hub between the ears, ribs behind it, and the horn at its focus on three legs.
    const back = (up: number, x = 0, R = 0.516): P3 => {
      const [u, w] = [Math.sin(up), Math.cos(up)],
        side = Math.sqrt(1 - x * x);
      return [X + x * R, 0.9 + (-0.323 * w + 0.946 * u) * side * R, 0.27 + (-0.946 * w - 0.323 * u) * side * R];
    };
    k.dish(X, 0.9, 0.27, 0.5, 0.95, -1.9, WHITE);
    rod(k, [X, 0.8, Z + 0.02], back(0), 0.07, '#8b979d', 0.055, 24);
    for (let i = 0; i < 8; i++) {
      const [c, q] = [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)];
      for (let j = 1; j < 5; j++)
        rod(
          k,
          back(j * 0.17 * q, j * 0.17 * c),
          back((j + 1) * 0.17 * q, (j + 1) * 0.17 * c),
          0.007,
          '#c9d0d2',
          0.007,
          6,
        );
    }
    const horn: P3 = [X, 0.835, 0.08];
    for (const q of [0.5, 2.6, 4.71])
      rod(k, back(0.62 * Math.sin(q), 0.62 * Math.cos(q), 0.494), horn, 0.006, '#8b979d', 0.006, 6);
    rod(k, [X, 0.826, 0.055], [X, 0.85, 0.125], 0.02, '#59636a', 0.026, 14);
    // Lattice masts with their aerials.
    for (const [x, z, h] of [
      [-0.75, -0.6, 1.3],
      [-0.4, -0.75, 0.95],
    ]) {
      const n = Math.round(h / 0.1),
        at = (i: number, c: number): P3 => {
          const r = 0.045 * (1 - (i / n) * 0.7);
          return [x + Math.sin(c * 2.094) * r, 0.02 + (i / n) * h, z + Math.cos(c * 2.094) * r];
        };
      for (let c = 0; c < 3; c++) {
        rod(k, at(0, c), at(n, c), 0.005, '#c9d0d2', 0.004, 6);
        for (let i = 0; i < n; i++) rod(k, at(i, c), at(i + 1, c + 1), 0.0028, '#c9d0d2', 0.0028, 4);
      }
      k.cyl(x, h + 0.02, z, 0.012, 0.012, 0.026, RED, 12, 1);
      for (let i = 1; i < 4; i++)
        for (const c of [0, 1])
          k.box(x, (h * (i + 0.4)) / 4, z, c ? 0.004 : 0.2 - i * 0.03, 0.004, c ? 0.2 - i * 0.03 : 0.004, '#8b979d');
    }
    p.car(0.55, 0.65, 0.3, '#6b7552').fence(0.18, '#8b979d', [0.4, 0.4]);
  },
  silo(p) {
    const { k } = p;
    p.ground('#8f9a78').flat(0, 0, 2.5, 2.4, '#a9aaa0');
    // Two hatches flush with the ground: a collar, a lid in two halves on its rails, jacks to push them apart.
    for (const x of [-0.55, 0.45]) {
      const z = -0.25;
      k.cyl(x, 0.02, z, 0.5, 0.48, 0.03, '#b7b5aa', 40)
        .cyl(x, 0.05, z, 0.4, 0.38, 0.06, '#8d938f', 40)
        .cyl(x, 0.11, z, 0.36, 0.36, 0.006, '#e0b13a', 40)
        .cyl(x, 0.112, z, 0.33, 0.33, 0.006, '#4d5457', 40);
      for (const s of [-1, 1]) {
        const half = new T.CylinderGeometry(0.3, 0.32, 0.05, 28, 1, false, s > 0 ? 0 : Math.PI, Math.PI);
        k.add(half.translate(x + s * 0.004, 0.143, z), '#7b8481').box(
          x + s * 0.005,
          0.12,
          z,
          0.004,
          0.049,
          0.6,
          '#3a4147',
        );
        for (const e of [-1, 0, 1]) k.box(x + s * 0.14, 0.168, z + e * 0.13, 0.2, 0.01, 0.022, '#8f9895');
        for (const e of [-1, 1]) {
          k.box(x + s * 0.32, 0.06, z + e * 0.2, 0.46, 0.012, 0.022, '#59636a');
          p.beam([x + s * 0.5, 0.09, z + e * 0.1], [x + s * 0.3, 0.14, z + e * 0.1], 0.016, 0.016, '#c9d0d2');
        }
      }
      for (let i = 0; i < 12; i++)
        k.box(
          x + Math.sin(i * 0.5236) * 0.45,
          0.05,
          z + Math.cos(i * 0.5236) * 0.45,
          0.05,
          0.003,
          0.05,
          '#e8b93a',
          0,
          i * 0.5236,
        );
    }
    p.block(-0.65, 0.95, 0.9, 0.4, 1, '#b9b7a6', '#5f6a4c');
    // Antenna mast in open work, held by its stays, a red light for the planes.
    for (const [a, b] of [
      [0.022, 0],
      [-0.011, 0.019],
      [-0.011, -0.019],
    ])
      k.box(0.75 + a, 0.02, 0.9 + b, 0.005, 0.9, 0.005, '#d6433a');
    for (let i = 1; i < 18; i++)
      k.cyl(0.75, 0.02 + i * 0.05, 0.9, 0.024, 0.024, 0.003, i % 6 < 3 ? '#d6433a' : '#f2f4f5', 3);
    k.box(0.75, 0.02, 0.9, 0.1, 0.02, 0.1, '#a9a89e').cyl(0.75, 0.92, 0.9, 0.012, 0.012, 0.026, RED, 12, 1);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094 + 0.5;
      p.beam([0.75, 0.74, 0.9], [0.75 + Math.sin(a) * 0.3, 0.02, 0.9 + Math.cos(a) * 0.3], 0.0025, 0.0025, '#8b979d');
    }
    k.dish(0.75, 0.6, 0.95, 0.06, 1, 1.4, '#eef1f2');
    p.car(0.2, 0.95, 1.57, '#6b7552').fence(0.22, '#8b979d', [0.1, 0.45]);
  },
  spaceport(p) {
    const { k, n, v } = p,
      from = k.p.length,
      lay = layoutOf(n),
      small = n / lay.span;
    launchSite(new Plot(k, lay.span, v), lay);
    // Sites founded before the giant are smaller: all of theirs is, but not their gate nor the cars.
    if (small !== 1) for (let i = from; i < k.p.length; i++) k.p[i] *= small;
    p.fence(0.16, '#8b979d', [lay.gate * small, 0.6]);
  },
};
/**
 * Space centre, see `flights.ts` for the places: the giant and its tower in the far corner, small rockets on the left,
 * the round pad where things come home on the right. What moves, tower and rockets included, is in `starship.ts`.
 */
function launchSite(p: Plot, lay: Layout) {
  const { k } = p,
    CONC = '#c3c3bb',
    [gx, gz] = lay.giant,
    [lx, lz] = lay.light,
    [hx, hz] = lay.landing,
    [cx, cz] = lay.desk,
    wide = lay.span > 8;
  p.ground('#a8b98a');
  // Ways between the pads: wide, straight, made for what crawls out of the hall.
  p.swept = SWEPT;
  if (wide) spread(p, lay, CONC);
  else {
    p.flat(0.4, 1.0, 0.44, 5.9, ASPH).flat(-1.4, 3.0, 4.6, 0.42, ASPH).flat(1.7, 3.0, 2.2, 0.42, ASPH);
    p.flat(-1.1, -1.62, 2.6, 0.62, CONC).flat(-2.5, -0.5, 0.42, 1.7, ASPH).flat(1.7, 1.9, 0.4, 1.9, ASPH);
  }
  // The giant: a square of concrete and the foot of the tower. What stands on it comes with the programme, see `pad.ts`.
  p.flat(gx - 0.35, gz, 3.5, 2.5, CONC, 1);
  k.box(gx + TOWER, 0.02, gz, 1.05, 0.05, 1.05, '#a9a89e');
  // Where small rockets leave: a table over its flame trench, four masts against lightning.
  p.flat(lx, lz, 1.9, 1.7, CONC, 1);
  k.box(lx + 0.62, 0.027, lz, 0.66, 0.005, 0.3, '#54524d').box(lx, 0.026, lz, 0.6, 0.04, 0.6, '#8f8d86');
  for (const [a, b] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    k.box(lx + a * 0.13, 0.06, lz + b * 0.13, 0.05, 0.11, 0.05, '#5b666d');
    const [x, z] = [lx + a * 0.84, lz + b * 0.74];
    k.box(x, 0.02, z, 0.09, 0.03, 0.09, '#a9a89e');
    rod(k, [x, 0.05, z], [x, 3.6, z], 0.022, '#c9d0d2', 0.012, 8);
    rod(k, [x, 3.6, z], [x, 5.6, z], 0.008, '#e6e9e8', 0.003, 6);
  }
  // Home: a round slab with its rings and its cross, a road to fetch what landed.
  k.cyl(hx, 0.02, hz, 1.02, 1, SLAB - 0.022, '#7b8387', 44);
  for (const [r, c] of [
    [0.86, '#f1f3f2'],
    [0.8, '#5d666b'],
    [0.32, '#f1f3f2'],
    [0.27, '#5d666b'],
  ] as const)
    k.cyl(hx, SLAB - 0.003, hz, r, r, r > 0.5 ? (r > 0.83 ? 0.002 : 0.003) : r > 0.3 ? 0.004 : 0.005, c, 44);
  stand(k, ...lay.bench);
  assembly(p, ...lay.hall);
  farm(p, ...lay.farm);
  // A lake of water under pressure for the ridge of the big pad, and the pipe to its far wall.
  const [wx, wz] = [lay.water[0] + 0.97, lay.water[1] + 0.28];
  deluge(k, ...lay.water);
  rod(k, [wx, 0.08, wz], [gx + 0.98, 0.08, wz], 0.05, '#5f8fb0', 0.05, 12);
  rod(k, [gx + 0.98, 0.08, wz], [gx + 0.98, 0.08, gz - 1.33], 0.05, '#5f8fb0', 0.05, 12);
  // Tall floodlights on the corners of the big pad.
  for (const [x, z] of [
    [gx + 1.25, gz + 1.5],
    [gx - 1.9, gz + 1.45],
    [gx + 1.1, gz - 1.6],
  ]) {
    rod(k, [x, 0.02, z], [x, 1.7, z], 0.022, '#7f8a90', 0.013, 8);
    const a = Math.atan2(gx - x, gz - z);
    k.box(x, 1.66, z, 0.26, 0.16, 0.03, '#4d565c', 0, a);
    for (let i = 0; i < 6; i++) {
      const u = ((i % 3) - 1) * 0.08,
        [c, s] = [Math.cos(a), Math.sin(a)];
      k.box(
        x + u * c + 0.018 * s,
        1.68 + Math.floor(i / 3) * 0.07,
        z - u * s + 0.018 * c,
        0.06,
        0.05,
        0.006,
        '#fff3d0',
        0.9,
        a,
      );
    }
  }
  // Mission control: offices, a room of glass that looks at the pads, the ears on the roof and beside.
  p.block(cx, cz, 1.9, 0.62, 2, WHITE, '#7c868c');
  k.box(cx + 0.55, 0.56, cz, 0.72, 0.2, 0.56, GLASS, 0.4).box(cx + 0.55, 0.76, cz, 0.8, 0.03, 0.64, WHITE);
  k.box(cx, 0.02, cz + 0.33, 0.3, 0.2, 0.06, GLASS, 0.5).box(cx, 0.23, cz + 0.38, 0.42, 0.018, 0.18, '#d9702a');
  for (const [x, z, r, h] of [
    [cx - 1.05, cz - 0.45, 0.3, 0.5],
    [cx - 1.05, cz + 0.35, 0.2, 0.36],
  ] as const) {
    k.cyl(x, 0.02, z, r * 0.42, r * 0.3, h, '#d6dadb', 16).box(x, h, z, r * 0.4, r * 0.3, r * 0.4, '#8b979d');
    k.dish(x, h + r * 0.55, z + r * 0.25, r, 0.95, -0.9, WHITE);
  }
  if (wide) return;
  p.park(-2.6, 3.5, 2.3, 0.5);
  p.row(-0.2, 3.75, -1.2, 3.75, 4, 0.9).row(1.2, 3.75, 3.7, 3.75, 8, 1).row(-3.8, -1.4, -3.8, -0.4, 4, 1);
}
/** What the wide site has more: ways as long as the pads are far, a second hall, old rockets at the gate for visitors. */
function spread(p: Plot, lay: Layout, slab: string) {
  const { k, L } = p,
    { gate, giant, landing, light, hall, desk, farm: cold } = lay,
    south = 2.72,
    crawl = giant[1] - 0.12;
  // From the gate to the giant, across to mission control and to where rockets come home.
  p.flat(gate, (L + crawl) / 2, 0.44, L - crawl, ASPH)
    .flat((desk[0] - 0.9 + gate) / 2, south, gate - desk[0] + 0.9, 0.42, ASPH)
    .flat((gate + landing[0]) / 2, 3.3, landing[0] - gate, 0.42, ASPH)
    .flat(landing[0], (3.3 + landing[1]) / 2, 0.4, 3.3 - landing[1], ASPH)
    .flat((light[0] + gate) / 2, light[1], gate - light[0], 0.36, ASPH);
  // The crawler goes straight from the hall to the pad on gravel between two strips of concrete.
  const [from, to] = [hall[0] + 1.05, giant[0] - 1.6];
  p.flat((from + to) / 2, crawl, to - from, 0.78, '#b3aa94').flat(
    hall[0] + 1.35,
    (hall[1] + crawl) / 2,
    0.7,
    2.2,
    slab,
  );
  for (const e of [-1, 1]) p.flat((from + to) / 2, crawl + e * 0.3, to - from, 0.2, slab, 0.4);
  p.flat(-4.6, (south + crawl) / 2, 0.42, south - crawl, ASPH);
  // Where stages wait lying down: a long shed, one of them outside on its cradles.
  clad(k, -2.75, -0.75, 2.5, 1.05, 1.0, '#e6e8e6', '#b9c2c6', '#23436b');
  p.flat(-2.7, 0.1, 3.2, 0.62, slab);
  const { medium } = CRAFTS,
    lies = -4.2;
  rod(k, [lies, 0.16, 0.2], [lies + medium.first, 0.16, 0.2], medium.r, WHITE, medium.r, 26);
  for (const u of [0.2, 0.8]) k.box(lies + medium.first * u, 0.02, 0.2, 0.06, 0.12, 0.26, '#d9a93a');
  // Tanks of gas under pressure, balls on their legs.
  p.flat(cold[0], cold[1] + 2.1, 1.1, 1.1, '#b9b8b0', 1);
  for (const [a, b] of [
    [-0.27, -0.27],
    [0.27, -0.27],
    [0, 0.26],
  ]) {
    const [x, z] = [cold[0] + a, cold[1] + 2.1 + b];
    ball(k, x, 0.34, z, 0.22, WHITE, 1);
    for (let i = 0; i < 6; i++) {
      const [s, c] = [Math.sin(i * 1.047) * 0.19, Math.cos(i * 1.047) * 0.19];
      rod(k, [x + s, 0.02, z + c], [x + s, 0.32, z + c], 0.012, '#8b979d', 0.012, 8);
    }
  }
  // Rockets of the past stand in the garden of the visitors; benches turned to the pads.
  p.flat(3.6, 4.75, 3.6, 1.5, '#cfc9b8', 1).block(4.6, 5.25, 1.2, 0.42, 1, '#dfe3e2', '#7c868c');
  for (const [x, h, r, c] of [
    [2.25, 0.9, 0.05, '#e6e9e8'],
    [2.75, 1.35, 0.065, '#d9702a'],
    [3.25, 1.05, 0.055, '#e6e9e8'],
    [3.75, 1.6, 0.075, '#f1f3f2'],
  ] as const) {
    k.cyl(x, 0.02, 4.55, 0.16, 0.15, 0.04, '#a9a89e', 28);
    rod(k, [x, 0.06, 4.55], [x, 0.06 + h * 0.78, 4.55], r, c, r, 22);
    rod(k, [x, 0.06 + h * 0.78, 4.55], [x, 0.06 + h, 4.55], r, '#39444d', 0.004, 22);
    k.box(x, 0.06 + h * 0.4, 4.55, r * 2.04, 0.03, r * 2.04, '#23436b');
    for (let i = 0; i < 4; i++) k.box(x, 0.06, 4.55, r * 3.6, h * 0.14, 0.008, '#8b979d', 0, (i * Math.PI) / 4);
  }
  for (const x of [2.5, 3, 3.5]) k.bench(x, 5.0, Math.PI);
  p.park(-2.3, 4.9, 4.6, 1.1);
  p.lamp(gate - 0.32, 5.6)
    .lamp(gate + 0.32, 5.6)
    .lamp(gate - 0.32, 3.7)
    .lamp(gate - 0.32, 0.2);
  p.row(1.5, L - 0.14, L - 0.3, L - 0.14, 9, 1)
    .row(-L + 0.16, -1.6, -L + 0.16, 2.6, 7, 1.1)
    .row(L - 0.16, 2.2, L - 0.16, 5.4, 6, 1.1)
    .row(-2.6, -L + 0.18, -0.4, -L + 0.18, 5, 1.1);
}
/** Where rockets are stacked standing: eighty metres of blind steel, a door as tall as the hall, a crane inside. */
function assembly(p: Plot, x: number, z: number) {
  const { k } = p,
    [w, h, d] = [2.1, 5.8, 1.7],
    front = z + d / 2,
    side = x + w / 2;
  clad(k, x, z, w, h, d, '#e6e8e6', '', '#9aa3a5');
  // The door faces the pads: seven leaves that slide up one after the other.
  k.box(side + 0.012, 0.02, z + 0.12, 0.03, 5.1, 0.94, '#39444d');
  for (let i = 0; i < 7; i++) {
    k.box(side + 0.032, 0.03 + i * 0.725, z + 0.12, 0.014, 0.7, 0.86, i % 2 ? '#51606b' : '#5a6a76');
    for (const q of [-0.28, 0, 0.28]) k.box(side + 0.041, 0.03 + i * 0.725, z + 0.12 + q, 0.008, 0.7, 0.012, '#46535d');
  }
  // Long slits of glass up the street side, stairs outside, and the colours of the programme.
  for (const u of [-0.72, 0.72]) {
    k.box(x + u, 0.5, front + 0.004, 0.16, 4.9, 0.012, GLASS, 0.35);
    for (let i = 1; i < 12; i++) k.box(x + u, 0.5 + i * 0.408, front + 0.012, 0.17, 0.014, 0.008, '#c6ccce');
  }
  // Two stripes; the mark of the programme hangs above them, see `starship.ts`.
  k.box(x, 2.0, front + 0.008, 1.1, 0.16, 0.012, '#23436b').box(x, 1.86, front + 0.008, 1.1, 0.06, 0.012, '#e07a2f');
  for (const s of [-0.5, 0, 0.5]) k.vent(x + s, h + 0.03, z - 0.3);
  k.box(x + 0.3, h + 0.03, z + 0.35, 0.5, 0.2, 0.4, '#cfd4d3');
  ladder(k, x - 0.35, z - d / 2 - 0.02, 0.04, 1.2, Math.PI);
  // Offices of the people who draw all this lean against its foot.
  p.block(x - 0.25, front + 0.3, 1.5, 0.52, 3, '#dfe3e2', '#7c868c');
}
/** Cold tanks: lying on their cradles behind a wall, with the frost pipes that lead to the pad. */
function farm(p: Plot, x: number, z: number) {
  const { k } = p;
  p.flat(x, z, 1.1, 2.5, '#b9b8b0', 1);
  k.rim(x, 0.02, z, 1.1, 2.5, '#a9a89e', 0.09, 0.03);
  for (let i = 0; i < 3; i++) {
    const X = x - 0.32 + i * 0.32;
    turned(
      k,
      X,
      z - 0.55,
      [
        [0.13, 0.12],
        [0.13, 1.25],
        [0.1, 1.34],
        [0.05, 1.38],
        [0.002, 1.39],
      ],
      WHITE,
      26,
    );
    k.cyl(X, 0.02, z - 0.55, 0.12, 0.12, 0.1, '#5b666d', 18).cyl(
      X,
      0.95,
      z - 0.55,
      0.1325,
      0.1325,
      0.09,
      i ? '#5f8fb0' : '#d9702a',
      26,
    );
    rod(k, [X, 0.09, z - 0.42], [X, 0.09, z + 0.1], 0.014, '#d6dadb', 0.014, 8);
  }
  for (let i = 0; i < 2; i++) {
    const Z = z + 0.42 + i * 0.44;
    rod(k, [x - 0.4, 0.24, Z], [x + 0.4, 0.24, Z], 0.14, WHITE, 0.14, 26);
    for (const s of [-1, 1]) {
      ball(k, x + s * 0.4, 0.24, Z, 0.139, WHITE, 0.5);
      k.box(x + s * 0.24, 0.02, Z, 0.05, 0.13, 0.24, '#8f8d86');
    }
  }
  k.box(x - 0.05, 0.02, z + 0.1, 0.9, 0.05, 0.03, '#8b979d');
  rod(k, [x - 0.45, 0.09, z + 0.1], [x - 0.85, 0.09, z + 0.1], 0.022, '#d6dadb', 0.022, 8);
}
/** Stones a quarry may be cut in. */
const QUARRY = ['#cfc5ae', '#b9b6ad', '#d8c39c'];
/** Working face of a quarry: a horseshoe of four benches cut in the rock, sheer faces, dusty treads, drill marks. */
function benches(k: Kit, L: number, n: number, stone: string, v: number, open = 1) {
  const STEP = 0.4,
    edge = L - 0.05,
    // How far a point lies inside the hill, counted from the pit.
    inside = (x: number, z: number) => {
      const rough = Math.sin(x * 4.1 + v) * 0.06 + Math.sin(z * 5.3 + x * 2) * 0.05 + Math.sin(x * 13 + z * 9) * 0.022,
        back = -L + 1.78 - z,
        arm = -L + 1.22 - x - Math.max(0, z + L - 2.4) * 0.5;
      return Math.max(back, arm) + rough;
    },
    height = (x: number, z: number) => {
      const d = inside(x, z) / STEP;
      if (d <= 0) return 0;
      const f = Math.floor(d);
      return (f + Math.min(1, (d - f) / 0.16)) * 0.25;
    },
    // What the works left of the hill falls back to the fields behind its crest, in broken ledges.
    slope = (x: number, z: number) => {
      const off =
          Math.min(edge + x, edge + z, (edge - x) * 1.6) +
          Math.sin(x * 3.3 + v) * 0.07 +
          Math.sin(z * 4.7 + x * 5) * 0.05,
        t = Math.max(0, Math.min(1, off / 0.75)),
        // The hill dies away towards the street.
        low = Math.max(0, Math.min(1, (L - 0.2 - z) / (n * 0.6)));
      return (Math.floor(t * 5) + Math.min(1, ((t * 5) % 1) / 0.45)) * 0.2 * low;
    },
    // The road of the trucks: earth heaped along one side, up to the second bench.
    ramp = (x: number, z: number) =>
      Math.max(0, Math.min(1, (1.35 - z) / 2.3)) * 0.52 -
      Math.max(0, Math.abs(x - (L - 0.62)) - 0.17) * 2.2 -
      Math.max(0, -1.25 - z) * 2.2,
    // Where the machines have not been yet, the knoll is as the rain left it.
    front = L - 0.5 - open * L * 2,
    into = (x: number, z: number) => Math.min(1, Math.max(0, front - z + Math.sin(x * 4.3 + v) * 0.16) / 0.22),
    wild = (x: number, z: number) => {
      // Tilted banks: a gentle back, a broken face, and no two of them alike.
      const u = x * 0.8 + z * 0.62 + Math.sin(x * 2.3 + z * 1.4 + v) * 0.28,
        bank = u * 1.5 - Math.floor(u * 1.5),
        lump = 0.42 + 0.2 * Math.sin(x * 1.9 + v) * Math.cos(z * 1.6) + (bank < 0.8 ? bank * 0.24 : (1 - bank) * 0.96),
        rough = Math.sin(x * 7.3 + Math.sin(z * 5.1 + v) * 1.9) * Math.sin(z * 8.9 - Math.sin(x * 3.7) * 1.6) * 0.09;
      return into(x, z) * slope(x, z) * Math.max(0.12, lump + rough);
    },
    full = (x: number, z: number) =>
      Math.max(wild(x, z), height(x, z) * slope(x, z) * (1 - into(x, z)), ramp(x, z) - into(x, z), 0) +
      Math.sin(x * 17 + z * 12) * 0.006,
    N = 88,
    dark = new T.Color(stone).multiplyScalar(0.86).getStyle(),
    seam = new T.Color(stone).multiplyScalar(0.72).getStyle(),
    at = (i: number, j: number): P3 => {
      const [x, z] = [-edge + (i / N) * edge * 2, -edge + (j / N) * edge * 2];
      return [x, 0.018 + (i === 0 || j === 0 || i === N ? 0 : full(x, z)), z];
    },
    by = new Map<string, number[]>();
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const q = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)],
        ys = q.map((t) => t[1]),
        rise = Math.max(...ys) - Math.min(...ys);
      if (Math.max(...ys) < 0.03) continue;
      const c = rise < 0.05 ? stone : (i * 7 + j * 3) % 9 === 0 ? seam : dark;
      let l = by.get(c);
      if (!l) by.set(c, (l = []));
      for (const t of [q[0], q[1], q[2], q[0], q[2], q[3]]) l.push(...t);
    }
  for (const [c, l] of by) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(l, 3));
    g.computeVertexNormals();
    k.add(g, c);
  }
}
/** A quarry being opened: nobody builds a hill, the machines eat into the one that was there. `open`: from 0 to 1. */
export function opening(k: Kit, n: number, v: number, open: number) {
  const p = new Plot(k, n, v),
    stone = p.pick(QUARRY);
  p.ground('#c9bda2');
  benches(k, p.L, n, stone, v, open);
  const z = Math.min(p.L - 0.6, p.L - 0.1 - open * p.L * 1.6);
  p.digger(0.4, Math.max(-0.1, z), Math.PI + 0.3).digger(-0.7, Math.max(0.15, z + 0.2), Math.PI - 0.4, '#d98a2b');
  if (open > 0.15) p.truck(1.0, p.L - 0.75, 1.4, '#e8a321', stone).heap(-1.5, p.L - 0.7, 0.36, 0.3, stone);
  p.open();
}
/** Draws the plot when it has a plan of its own. */
export function estate(k: Kit, type: string, n: number, v: number): boolean {
  const wharf = type === 'port' ? port : type === 'navy' ? navy : null;
  if (wharf) {
    const p = new Plot(k, n, v % QUARTER);
    wharf(p, Math.floor(v / QUARTER));
    p.open();
    return true;
  }
  const draw = PLANS[type] ?? LEISURE[type];
  if (!draw) return false;
  const p = new Plot(k, n, v);
  p.foot = type in LEISURE;
  draw(p);
  p.open();
  return true;
}
export const hasPlan = (type: string) => type in PLANS || type in LEISURE || type === 'port' || type === 'navy';
/** Chimneys in local coordinates, for smoke. */
export const FLUES: Record<string, [x: number, y: number, z: number, wide?: number][]> = {
  steelworks: [
    [1.1, 2.0, -1.3],
    [-1.0, 1.7, -0.95],
  ],
  refinery: [[1.75, 2.62, -1.6]],
  carworks: [[2.2, 1.4, -2.2]],
  rig: [[-1.4, 1.9, -1.4]],
  coal: [
    [0.3, 2.2, -1.3],
    [1.3, 1.62, -1.3, 0.31],
    [1.3, 1.62, -0.15, 0.31],
  ],
  gasplant: [
    [0.45, 1.4, -0.95],
    [0.45, 1.4, -0.25],
  ],
};
