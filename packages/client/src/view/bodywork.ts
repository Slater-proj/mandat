/**
 * Bodies of cars, vans, buses and cabs. The side view of fleet.ts says what the car is; here the metal is bent over it:
 * rounded flanks, domed roof, arches above the wheels. When the view is low enough to tell, tyres with real rims and what
 * the eye looks for on a car, handles, plates, mirrors, grille.
 */
import * as T from 'three';
import { type P3, skin } from './forge.ts';
import type { Kit } from './models.ts';

const GLASS = '#22303c',
  TYRE = '#1b1d21',
  DARK = '#2b2f35',
  RIM = '#b4bbc0';
export type Side = [z: number, y: number][];
export interface Shape {
  body: Side;
  glass: Side;
  roof: [from: number, to: number, y: number];
  wheels: number[];
  r?: number;
  half?: number;
  /** No engine: a smooth nose, a line of light from flank to flank, and nothing that smokes. */
  volt?: boolean;
}
/** Height of a side view at `z`, along its upper edge. */
export function crest(side: Side, z: number) {
  const l = side.filter((_, i) => i > 0 && i < side.length - 1).sort((p, q) => p[0] - q[0]);
  if (z <= l[0][0]) return l[0][1];
  for (let i = 1; i < l.length; i++)
    if (z <= l[i][0]) {
      const t = (z - l[i - 1][0]) / (l[i][0] - l[i - 1][0] || 1);
      return l[i - 1][1] + (l[i][1] - l[i - 1][1]) * t;
    }
  return l[l.length - 1][1];
}
const place = (g: T.BufferGeometry, x: number, y: number, z: number) => g.translate(x, y, z);
/** Tyre with a shoulder, a dished rim and its five spokes. `w`: middle of the tyre from the axis of the car. */
export function wheel(k: Kit, w: number, z: number, r: number, wide = 0.02) {
  const s = Math.sign(w),
    turn = (g: T.BufferGeometry, x: number) => place(g.rotateZ((-s * Math.PI) / 2), x, r, z);
  k.add(turn(new T.CylinderGeometry(r, r, wide * 0.8, 20, 1, true), w), TYRE);
  k.add(turn(new T.CylinderGeometry(r * 0.88, r, wide * 0.1, 20, 1, true), w + s * wide * 0.45), TYRE);
  k.add(turn(new T.RingGeometry(r * 0.64, r * 0.88, 20).rotateX(-Math.PI / 2), w + s * wide * 0.5), TYRE);
  // The rim: a bright lip, a dark hollow, spokes and a hub.
  k.add(turn(new T.RingGeometry(r * 0.58, r * 0.66, 20).rotateX(-Math.PI / 2), w + s * wide * 0.52), RIM);
  k.add(turn(new T.CircleGeometry(r * 0.6, 20).rotateX(-Math.PI / 2), w + s * wide * 0.3), DARK);
  for (let i = 0; i < 5; i++) {
    const g = new T.BoxGeometry(0.002, r * 0.5, r * 0.15);
    g.translate(0, r * 0.32, 0);
    g.rotateX((i * Math.PI * 2) / 5);
    k.add(place(g, w + s * wide * 0.44, r, z), RIM);
  }
  k.add(turn(new T.CylinderGeometry(r * 0.13, r * 0.16, 0.003, 10), w + s * wide * 0.47), RIM);
}
/** The same wheel seen from above the roofs: tyre, wall, rim. */
export function disc(k: Kit, w: number, z: number, r: number, wide = 0.02, seg = 14) {
  const s = Math.sign(w),
    turn = (g: T.BufferGeometry, x: number) => place(g.rotateZ((-s * Math.PI) / 2), x, r, z);
  k.add(turn(new T.CylinderGeometry(r, r, wide, seg), w), TYRE);
  k.add(turn(new T.CircleGeometry(r * 0.62, seg).rotateX(-Math.PI / 2), w + s * wide * 0.53), RIM);
}
interface Face {
  h: number;
  front: number;
  back: number;
  sill: number;
  belt: number;
  mirror: number;
  shine: boolean;
}
function far(k: Kit, s: Shape, { h, front, back, sill, belt, mirror, shine }: Face) {
  const fy = crest(s.body, front - 0.004),
    by = crest(s.body, back + 0.004),
    wide = s.volt ? h * 1.5 : 0.028;
  for (const q of s.volt ? [0] : [-1, 1])
    k.box(q * h * 0.7, fy - 0.0125, front - 0.001, wide, s.volt ? 0.004 : 0.01, 0.006, '#fff3c4', shine ? 1 : 0).box(
      q * h * 0.71,
      by - 0.019,
      back + 0.001,
      s.volt ? wide : 0.023,
      s.volt ? 0.004 : 0.013,
      0.006,
      '#e0352b',
      shine ? 0.8 : 0,
    );
  for (const q of [-1, 1]) k.box(q * (h + 0.004), belt + 0.003, mirror, 0.02, 0.009, 0.008, '#ffffff');
  k.box(0, sill + 0.001, front - 0.001, h * 1.5, 0.007, 0.01, DARK).box(
    0,
    sill + 0.001,
    back + 0.001,
    h * 1.5,
    0.007,
    0.01,
    DARK,
  );
  if (!s.volt) k.box(0, fy - 0.013, front + 0.001, h * 0.72, 0.0075, 0.005, '#17191d');
}
/** One volume from bumper to bumper: vans, buses, cabs of lorries. */
export interface Pod {
  /** Upper line, from the back to the front, down to the bumper. */
  top: Side;
  half: number;
  sill: number;
  /** Where the side windows begin and end in height. */
  belt: number;
  lintel: number;
  /** Side windows, and the windscreen, along z. */
  panes: Side;
  screen: [number, number];
  paint: string;
  roof?: string;
  /** Glass at the back too. */
  rear?: boolean;
}
export function pod(k: Kit, p: Pod, close = false) {
  const from = p.top[0][0],
    to = p.top[p.top.length - 1][0],
    high = Math.max(...p.top.map((q) => q[1])),
    line = (z: number) => {
      for (let i = 1; i < p.top.length; i++)
        if (z <= p.top[i][0]) {
          const [a, b] = [p.top[i - 1], p.top[i]];
          return a[1] + ((b[1] - a[1]) * (z - a[0])) / (b[0] - a[0] || 1);
        }
      return p.top[p.top.length - 1][1];
    },
    plan = (z: number) =>
      1 - 0.14 * Math.max(0, 1 - (to - z) / 0.05) ** 2.6 - 0.05 * Math.max(0, 1 - (z - from) / 0.014) ** 2,
    cuts = new Set<number>([
      from,
      from + 0.005,
      from + 0.014,
      ...p.top.map((q) => q[0]),
      ...p.screen,
      ...p.panes.flat(),
    ]);
  for (const e of close ? [0.046, 0.034, 0.024, 0.016, 0.009, 0.004, 0.0015] : [0.03, 0.012, 0.003]) cuts.add(to - e);
  const zs = [...cuts].filter((z) => z >= from && z <= to).sort((a, b) => a - b),
    r = high - p.lintel,
    half: [number, number][] = [
      [0, p.sill],
      [0.94, p.sill],
      [1, p.sill + 0.012],
      [1, (p.sill + p.belt) / 2 + 0.006],
      [0.997, p.belt],
      [0.965, p.lintel],
      ...((close
        ? [
            [0.93, p.lintel + r * 0.45],
            [0.84, p.lintel + r * 0.8],
            [0.66, high - r * 0.04],
          ]
        : [[0.86, p.lintel + r * 0.75]]) as [number, number][]),
      [0, high + 0.002],
    ],
    n = half.length - 1,
    ring = [...half.map(([x, y]) => [-x, y]), ...half.slice(0, -1).reverse()],
    rows = zs.map((z) => {
      const w = p.half * plan(z),
        top = line(z);
      return ring.map(([x, y]) => [x * w, Math.min(y, top + (1 - Math.abs(x)) * 0.003), z] as P3);
    });
  skin(k, rows, (i, j) => {
    const z = (zs[i] + zs[i + 1]) / 2,
      at = j < n ? j : 2 * n - 1 - j;
    if (z > p.screen[0] && z < p.screen[1] && at >= 5) return GLASS;
    if (at === 4 && p.panes.some(([a, b]) => z > a && z < b)) return GLASS;
    return at >= 5 && p.roof ? p.roof : p.paint;
  });
  for (const front of [false, true]) {
    const row = rows[front ? rows.length - 1 : 0],
      z = row[0][2],
      y = (p.sill + (front ? line(to) : high)) / 2,
      hub = row.map(() => [0, y, z] as P3);
    skin(k, front ? [row, hub] : [hub, row], () => p.paint);
  }
  if (p.rear) k.box(0, p.belt, from - 0.0005, p.half * 1.6, p.lintel - p.belt, 0.002, GLASS);
}
/** Dark arch above a wheel with its lip in the colour of the car, `x` just outside the flank. */
export function arch(k: Kit, x: number, z: number, r: number, lip = '#ffffff') {
  const s = Math.sign(x),
    R = r * 1.2;
  const side = (g: T.BufferGeometry, off: number) => place(g.rotateY((s * Math.PI) / 2), x + s * off, r, z);
  k.add(side(new T.CircleGeometry(R, 16, 0, Math.PI), 0.0002), '#14161a');
  k.add(side(new T.RingGeometry(R, R * 1.1, 16, 1, 0, Math.PI), 0.0009), lip);
}
/** Plate at the front or at the back, with the strokes of its number. */
export function plate(k: Kit, y: number, z: number, way: 1 | -1) {
  k.box(0, y, z, 0.034, 0.008, 0.002, '#f3f3ee').box(-0.0155, y, z + way * 0.0006, 0.003, 0.008, 0.002, '#2b57a8');
  for (let i = 0; i < 6; i++) k.box(-0.009 + i * 0.0042, y + 0.002, z + way * 0.0007, 0.0026, 0.004, 0.002, DARK);
}
/** The whole car. `shine`: its lamps are lit at night. */
/** `close`: with everything one sees from the pavement. Otherwise the same lines with fewer stations, by the hundred. */
export function bend(k: Kit, s: Shape, shine = true, close = true) {
  const h = s.half ?? 0.063,
    r = s.r ?? 0.024,
    zs = s.body.map((q) => q[0]),
    [back, front] = [Math.min(...zs), Math.max(...zs)],
    sill = Math.min(...s.body.map((q) => q[1])),
    long = front - back,
    N = close ? 26 : 13,
    top = s.roof[2],
    // Seen from above the nose and the tail are rounded.
    plan = (z: number) => {
      const u = Math.abs((z - (front + back) / 2) / (long / 2));
      return 1 - 0.17 * u ** 7 - 0.03 * u * u;
    };
  // Lower body, station after station: up one flank, over the bonnet, down the other.
  const rows: P3[][] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N,
      // Closer together at both ends, where it curves.
      z = back + long * (t - Math.sin(t * Math.PI * 2) * 0.085),
      end = Math.min(1, Math.min(z - back, front - z) / 0.01),
      y = crest(s.body, z) - (1 - Math.sqrt(1 - (1 - end) ** 2)) * 0.006,
      w = h * plan(z),
      row: P3[] = [];
    const half: [number, number][] = [
      [0.95, 0],
      [0.995, 0.18],
      [1.015, 0.45],
      [1.01, 0.66],
      [0.985, 0.86],
      [0.93, 0.975],
      [0.8, 1.015],
      [0.42, 1.045],
      [0, 1.055],
    ];
    if (!close) half.splice(1, half.length - 2, [1.012, 0.4], [0.985, 0.86], [0.8, 1.015]);
    for (const [x, v] of half) row.push([-x * w, sill + (y - sill) * v, z]);
    for (const [x, v] of half.slice(0, -1).reverse()) row.push([x * w, sill + (y - sill) * v, z]);
    rows.push(row);
  }
  skin(k, rows, () => '#ffffff');
  // The nose and the tail close the shell.
  for (const [row, way] of [
    [rows[0], -1],
    [rows[N], 1],
  ] as const) {
    const mid = (p: P3): P3 => [p[0] * 0.5, sill + (p[1] - sill) * 0.6 + 0.004, p[2] + way * 0.004],
      all = way > 0 ? [row, row.map(mid)] : [row.map(mid), row];
    skin(k, all, () => '#ffffff');
    const inner = row.map(mid),
      l = inner.length,
      fold: P3[][] = [inner.slice(0, (l + 1) / 2), inner.slice((l - 1) / 2).reverse()];
    skin(k, way > 0 ? fold : fold.reverse(), () => '#ffffff');
  }
  k.box(0, 0.013, 0, h * 1.9, 0.012, long * 0.94, DARK);
  // Cabin: from the belt to the roof, glass between painted pillars.
  const [b0, b1] = [s.glass[0][0], s.glass[s.glass.length - 1][0]],
    [t0, t1] = [s.roof[0], s.roof[1]],
    belt = Math.min(crest(s.body, b0), crest(s.body, b1), s.glass[0][1]) - 0.003,
    mix = (v: number, lo: number, hi: number) => lo + (hi - lo) * v,
    // Edges of the pillars, from the rear window to the windscreen.
    cuts = [0, 0.09, 0.15, 0.42, 0.45, 0.86, 0.9, 1],
    ups = close ? [0, 0.12, 0.5, 0.88, 1] : [0, 0.12, 0.88, 1];
  for (const q of [-1, 1]) {
    const wall = ups.map((v) =>
      cuts.map((u): P3 => {
        const bulge = Math.sin(v * Math.PI) * 0.003;
        return [
          q * (h * (0.93 - 0.2 * v) + bulge) * (1 - 0.05 * Math.abs(u * 2 - 1) ** 4),
          belt + (top - belt) * v,
          mix(u, mix(v, b0, t0), mix(v, b1, t1)),
        ];
      }),
    );
    if (q < 0) for (const l of wall) l.reverse();
    const n = cuts.length - 2;
    skin(k, wall, (i, j) => {
      const c = q < 0 ? n - j : j;
      return i === 0 || c === 0 || c === 3 || c === n || i === ups.length - 2 ? '#ffffff' : GLASS;
    });
  }
  // Windscreen, rear window and roof in one sheet, domed.
  const across = [1, 0.88, 0.45, 0, -0.45, -0.88, -1],
    line: [z: number, y: number, w: number][] = [
      [b1, belt, 0.93 * 0.95],
      [b1 + (t1 - b1) * 0.14, belt + (top - belt) * 0.14, 0.9 * 0.95],
      [b1 + (t1 - b1) * 0.86, belt + (top - belt) * 0.86, 0.76 * 0.95],
      [t1, top, 0.73 * 0.95],
      [t1 + (t0 - t1) * 0.2, top + 0.0035, 0.735],
      [t1 + (t0 - t1) * 0.6, top + 0.0045, 0.735],
      [t0, top, 0.73 * 0.95],
      [b0 + (t0 - b0) * 0.84, belt + (top - belt) * 0.84, 0.76 * 0.95],
      [b0 + (t0 - b0) * 0.24, belt + (top - belt) * 0.24, 0.88 * 0.95],
      [b0, belt, 0.93 * 0.95],
    ];
  skin(
    k,
    line.map(([z, y, w], i) => {
      const out = i < 3 ? 1 : i > 6 ? -1 : 0;
      return across.map(
        (x): P3 => [x * h * w, y + (i > 2 && i < 7 ? (1 - x * x) * 0.004 : 0), z + out * (1 - x * x) * 0.007],
      );
    }),
    (i, j) => ((i === 1 || i === 7) && j > 0 && j < across.length - 2 ? GLASS : '#ffffff'),
  );
  // Wheels, and the arches they turn in.
  if (!close) for (const z of s.wheels) for (const q of [-1, 1]) disc(k, q * (h * 0.985 - 0.007), z, r);
  else
    for (const z of s.wheels)
      for (const q of [-1, 1]) {
        arch(k, q * h * 1.012 * plan(z), z, r);
        wheel(k, q * (h * 0.985 - 0.007), z, r);
      }
  // From further away, what is left of a face: lamps, plates' bumpers, mirrors.
  if (!close) return far(k, s, { h, front, back, sill, belt, mirror: b1 - 0.018, shine });
  const doors = [t1 + (b1 - t1) * 0.55, t0 + (t1 - t0) * 0.42, t0 + (b0 - t0) * 0.1].filter(
      (z) => z > s.wheels[0] + r * 1.25 || z > s.wheels[1],
    ),
    tall = belt - sill;
  for (const q of [-1, 1]) {
    for (const z of doors) k.box(q * h * 1.004, sill + tall * 0.14, z, 0.0022, tall * 0.8, 0.0012, DARK);
    k.box(q * h * 1.002, sill + tall * 0.1, 0, 0.003, 0.003, (s.wheels[1] - s.wheels[0]) * 0.62, DARK);
    for (const z of doors.slice(0, 2)) k.box(q * h * 1.014, sill + tall * 0.72, z - 0.017, 0.003, 0.003, 0.012, RIM);
    // Mirror on its arm.
    const z = b1 - 0.018;
    k.box(q * (h + 0.003), belt + 0.006, z, 0.009, 0.003, 0.004, DARK)
      .box(q * (h + 0.0105), belt + 0.004, z, 0.011, 0.009, 0.008, '#ffffff')
      .box(q * (h + 0.0105), belt + 0.0052, z - 0.0042, 0.009, 0.0066, 0.001, '#9fb2bd');
  }
  // Face: bumper, grille between the lamps, plate, badge. Then the back.
  const fy = crest(s.body, front - 0.004),
    by = crest(s.body, back + 0.004),
    lamp = (x: number, y: number, z: number, wide: number, high: number, c: string, glow: number) => {
      const g = new T.SphereGeometry(1, 10, 6);
      g.scale(wide / 2, high / 2, 0.006);
      k.add(place(g, x, y, z), c, shine ? glow : 0);
    };
  k.box(0, sill + 0.001, front - 0.002, h * 1.5, 0.007, 0.012, DARK);
  if (s.volt) {
    // The line of light follows the curve of the nose, and of the tail.
    const M = 9;
    for (const [z, y, c, glow] of [
      [front, fy - 0.006, '#f2fbff', 1],
      [back, by - 0.013, '#ff3b30', 0.9],
    ] as const)
      for (let i = 0; i < M; i++) {
        const u = (i + 0.5) / M - 0.5,
          way = Math.sign(z);
        k.box(
          u * h * 1.62,
          y,
          z + way * (0.0035 - 0.011 * (u * 2) ** 4),
          (h * 1.66) / M,
          0.0034,
          0.003,
          c,
          shine ? glow : 0,
          way * -0.55 * (u * 2) ** 3,
        );
      }
    plate(k, sill + 0.0085, front + 0.005, 1);
    k.box(0, sill + 0.001, back + 0.002, h * 1.5, 0.007, 0.012, DARK);
    plate(k, sill + (by - sill) * 0.36, back - 0.005, -1);
    // Glass all the way over the heads.
    k.box(0, top + 0.0088, t0 + (t1 - t0) * 0.5, h * 1.02, 0.0012, (t1 - t0) * 0.78, '#1c2730');
    return;
  }
  k.box(0, fy - 0.013, front + 0.0012, h * 0.72, 0.0075, 0.006, '#17191d');
  for (let i = 0; i < 3; i++) k.box(0, fy - 0.0118 + i * 0.0024, front + 0.004, h * 0.7, 0.0008, 0.001, RIM);
  k.box(0, fy - 0.0055, front + 0.0036, 0.007, 0.004, 0.002, RIM);
  plate(k, sill + 0.0085, front + 0.005, 1);
  k.box(0, sill + 0.001, back + 0.002, h * 1.5, 0.007, 0.012, DARK);
  plate(k, sill + (by - sill) * 0.42, back - 0.005, -1);
  for (const q of [-1, 1]) {
    lamp(q * h * 0.7, fy - 0.0075, front - 0.0035, 0.03, 0.011, '#fff3c4', 1);
    lamp(q * h * 0.72, by - 0.013, back + 0.0035, 0.024, 0.015, '#e0352b', 0.8);
    k.box(q * h * 0.6, sill + 0.0035, front + 0.0045, 0.01, 0.004, 0.002, '#dfe5e8');
  }
  const pipe = new T.CylinderGeometry(0.0032, 0.0032, 0.014, 12);
  k.add(place(pipe.rotateX(Math.PI / 2), h * 0.5, sill + 0.001, back - 0.001), RIM);
}
