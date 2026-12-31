/**
 * Cars, vans, buses and cabs. The side view of fleet.ts says what the vehicle is; loft.ts bends one sheet of metal over it.
 * Here are its proportions, its glass, its lamps and its wheels. `close`: with everything one sees from the pavement;
 * otherwise the same lines with fewer stations, by the hundred.
 */
import * as T from 'three';
import type { Cover } from './forge.ts';
import { girth, type Hull, loft, type Outline, type Patch, round, type Station, spin, stand, well } from './loft.ts';
import type { Kit } from './models.ts';

const GLASS = '#1d2831',
  SEAL = '#15181c',
  TYRE = '#1b1d21',
  DARK = '#24272c',
  RIM = '#b4bbc0',
  PAINT = '#ffffff',
  WARM = '#c3ced4',
  RED = '#d8281f';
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
let rolling = false;
/** Whatever is drawn meanwhile has empty arches: its wheels are drawn apart, because they turn. */
export function unwheeled(draw: () => void) {
  rolling = true;
  draw();
  rolling = false;
}
let turning = false;
/** Whatever is drawn meanwhile tells its wheels from the rest: the shader of the map turns them as the car moves. */
export function wheeled<R>(draw: () => R): R {
  turning = true;
  const g = draw();
  turning = false;
  return g;
}
/** Role of a wheel for the shader, after those of the animals (see beasts.ts). */
export const WHEEL = 24;
/** Tyre with its shoulders, a deep rim, the brake behind five double spokes. `w`: middle of the tyre from the axis of the car. */
export function wheel(k: Kit, w: number, z: number, r: number, wide = 0.02) {
  const s = Math.sign(w) as 1 | -1,
    h = wide / 2,
    at = (q: number, o: number, c?: Cover) => ({ at: [r * q, h * o] as [number, number], c });
  spin(
    k,
    ...([w, r, z, s] as const),
    [
      at(0.55, -0.9),
      at(0.92, -1, TYRE),
      at(1, -0.74, TYRE),
      at(1, 0.74, TYRE),
      at(0.95, 0.96, TYRE),
      at(0.84, 1.02, TYRE),
      at(0.72, 0.92, TYRE),
      at(0.7, 0.98, RIM),
      at(0.65, 0.96, RIM),
      at(0.61, 0.3, '#6d757b'),
      at(0.5, 0.05, DARK),
      at(0.48, 0.14, '#8a9196'),
      at(0.2, 0.14, '#8a9196'),
    ],
    26,
  );
  spin(k, w, r, z, s, [at(0.19, 0.1), at(0.17, 0.84, RIM), at(0.09, 0.9, RIM), at(0, 0.9, DARK)], 12);
  for (let i = 0; i < 10; i++) {
    // Two by two, from the hub to the lip.
    const a = (Math.floor(i / 2) * Math.PI * 2) / 5 + (i % 2 ? 0.16 : -0.16),
      g = new T.BoxGeometry(wide * 0.11, r * 0.52, r * 0.085);
    g.translate(0, r * 0.41, 0);
    g.rotateZ(s * -0.03);
    g.rotateX(a);
    k.add(g.translate(w + s * h * 0.8, r, z), RIM);
  }
}
/** Wheel of a lorry: a steel rim held by its nuts, bulging in front, sunk between twin tyres at the back (`twin`). */
export function hub(k: Kit, w: number, z: number, r: number, twin = false, wide = twin ? 0.028 : 0.022) {
  const s = Math.sign(w) as 1 | -1,
    h = wide / 2,
    GREY = '#c3c9cc',
    at = (q: number, o: number, c?: Cover) => ({ at: [r * q, h * o] as [number, number], c }),
    face = twin ? 0.1 : 0.98;
  spin(
    k,
    ...([w, r, z, s] as const),
    [
      at(0.55, -0.9),
      at(0.94, -1, TYRE),
      at(1, -0.8, TYRE),
      at(1, 0.8, TYRE),
      at(0.95, 0.98, TYRE),
      at(0.7, 0.98, TYRE),
      at(0.67, 1.02, GREY),
      at(0.61, 0.94, GREY),
      at(0.58, twin ? 0.2 : 0.62, '#8d959a'),
      at(0.44, face, GREY),
      at(0.27, face, GREY),
      at(0.24, face + (twin ? 0.62 : 0.26), '#aeb5b9'),
      at(0.16, face + (twin ? 0.74 : 0.36), '#aeb5b9'),
      at(0, face + (twin ? 0.74 : 0.36), DARK),
    ],
    24,
  );
  for (let i = 0; i < 8; i++) {
    const g = new T.BoxGeometry(wide * 0.1, r * 0.075, r * 0.075);
    g.translate(0, r * 0.355, 0).rotateX((i * Math.PI) / 4);
    k.add(g.translate(w + s * h * (face + 0.06), r, z), '#7d858a');
  }
}
/** The same wheel seen from above the roofs: tyre, wall, rim. */
export function disc(k: Kit, w: number, z: number, r: number, wide = 0.02, seg = 12) {
  const h = wide / 2;
  spin(
    k,
    ...([w, r, z, Math.sign(w) as 1 | -1] as const),
    [
      { at: [r, -h] },
      { at: [r, h * 0.8], c: TYRE },
      { at: [r * 0.7, h], c: TYRE },
      { at: [r * 0.62, h * 0.5], c: '#8d959a' },
      { at: [0, h * 0.7], c: '#8d959a' },
    ],
    seg,
  );
}
/** Plate at the front or at the back, with the strokes of its number. */
export function plate(k: Kit, y: number, z: number, way: 1 | -1) {
  k.box(0, y, z, 0.036, 0.0084, 0.0016, '#f3f3ee').box(-0.0165, y, z + way * 0.0006, 0.003, 0.0084, 0.0016, '#2b57a8');
  for (let i = 0; i < 6; i++) k.box(-0.01 + i * 0.0044, y + 0.002, z + way * 0.0007, 0.0026, 0.0044, 0.0016, DARK);
}
/** Stations along the flank that follow the edge of the arches: just before each, then round it. */
function rounds(wheels: number[], R: number, close: boolean) {
  const n = close ? 10 : 5;
  return wheels.flatMap((z) => [
    z - R - 0.0004,
    z + R + 0.0004,
    ...Array.from({ length: n + 1 }, (_, i) => z - Math.cos((i / n) * Math.PI) * R),
  ]);
}
/** Lowest edge of a flank: the sill, and the arches above the wheels. */
const edge = (wheels: number[], r: number, R: number, sill: number) => (z: number) => {
  const d = Math.min(...wheels.map((w) => Math.abs(z - w)));
  return d <= R + 1e-6 ? r + Math.sqrt(Math.max(0, R * R - d * d)) : sill;
};
const swell = (wheels: number[], r: number, R: number, most: number) => (z: number, y: number) =>
  most * Math.max(...wheels.map((w) => Math.exp(-(Math.max(0, Math.hypot(z - w, y - r) - R) / 0.0055))));
const mix = (v: number, lo: number, hi: number) => lo + (hi - lo) * v;
/** Vault above each wheel, and the wheel itself with its face just inside the metal. */
function axles(
  k: Kit,
  flank: number,
  wide: (z: number) => number,
  wheels: number[],
  r: number,
  R: number,
  sill: number,
  close: boolean,
  heavy = false,
) {
  for (const z of wheels)
    for (const s of [-1, 1]) {
      well(k, (q) => wide(q) - 0.0006, s as 1 | -1, z, r, R, sill, 0.024, close ? 12 : 6);
      if (turning && close) k.tag(WHEEL, r, z);
      if (close && heavy) hub(k, s * (flank - 0.0125), z, r);
      else if (close) {
        if (!rolling) wheel(k, s * (flank - 0.0125), z, r);
      } else disc(k, s * (flank - 0.0125), z, r);
      if (turning && close) k.tag(0);
    }
}
/** Where one flank ends and the next begins: two stations as close as the edges of two doors. */
const gap = (z: number, w = 0.00055) => [z - w, z + w];
const inside = (z: number, l: number[], w = 0.0008) => l.some((q) => Math.abs(q - z) < w);

/** The flank of a car seen close, from the sill to the shoulder: share of its height, and how far it is drawn in. */
const FLANK: [number, number][] = [
  [0, 0.004],
  [0.09, 0.0022],
  [0.13, 0.0008],
  [0.34, 0],
  [0.52, 0],
  [0.6, 0.0001],
  [0.64, 0.0012],
  [0.76, 0.0014],
  [0.84, 0.0022],
  [0.93, 0.0042],
  [1, 0.0085],
];
/** Both volumes of a car as seen from above, at any height: the body, then the cabin on top of it. */
function volumes(s: Shape) {
  const h = s.half ?? 0.063,
    zs = s.body.map((q) => q[0]),
    [back, front] = [Math.min(...zs), Math.max(...zs)],
    [t0, t1, top] = s.roof,
    [b0, b1] = [s.glass[0][0], s.glass[s.glass.length - 1][0]],
    smooth = (z: number) => (crest(s.body, z - 0.007) + crest(s.body, z) * 2 + crest(s.body, z + 0.007)) / 4,
    belt = Math.min(smooth(b0), smooth(b1), s.glass[0][1]) - 0.002;
  return {
    ...{ h, back, front, belt, smooth },
    body: {
      outline: (): Outline => ({ back, front, half: h }),
      corner: h * 0.36,
      bow: [0.011, 0.006] as [number, number],
      still: [back, front] as [number, number],
    },
    cabin: {
      outline: (y: number): Outline => {
        const v = (y - belt) / (top - belt);
        return { back: mix(v, b0, t0), front: mix(v, b1, t1), half: h * mix(v, 0.905, 0.735) };
      },
      corner: h * 0.3,
      bow: [0.011, 0.007] as [number, number],
      still: [mix(0.42, t0, t1), mix(0.46, t0, t1)] as [number, number],
    },
  };
}
/**
 * The room left inside the metal, for whoever furnishes the car: nothing drawn within these lines goes through a rounded
 * corner. `gap`: distance kept from the sheet.
 */
export function hollow(s: Shape) {
  const { h, belt, body, cabin, smooth } = volumes(s),
    sill = Math.min(...s.body.map((q) => q[1])) * 0.8,
    top = s.roof[2],
    foot = s.glass[0][0],
    spot = (hull: typeof body | typeof cabin, y: number, gap: number, q: Station) => {
      const o = hull.outline(y),
        // A boot is behind the cabin, not in it.
        t = { back: Math.max(o.back, y > belt ? o.back : foot) + gap, front: o.front - gap, half: o.half - gap };
      return stand(hull, t, q, t);
    },
    behind: Station[] = [
      ...[90, 72, 54, 36, 18, 0].map((a): Station => ({ k: 'aft', a })),
      { k: 'back', u: 0.5 },
      { k: 'back', u: 0 },
    ];
  return {
    belt,
    /** Half width at a distance along the car, under the glass and beside it. */
    body: girth(body, 0),
    cabin: (y: number) => cabin.outline(y).half,
    /** From the flank round the corner to the middle of the back. */
    rim: (y: number, gap: number) => behind.map((q) => spot(y > belt ? cabin : body, y, gap, q)),
    /** In the thickness of a pillar, in front or behind. */
    pillar: (y: number, gap: number, k: 'fore' | 'aft') => spot(cabin, y, gap, { k, a: 58 }),
    /** How far a point is out of the sheet or of the glass; negative inside. */
    over: (x: number, y: number, z: number) => {
      const out = (hull: typeof body | typeof cabin, less: number) => {
          const o = hull.outline(y),
            bulge = (n: number) => n * (Math.min(Math.abs(x), o.half - hull.corner) / o.half) ** 2;
          return Math.max(
            Math.abs(x) - girth(hull, y)(z) + less,
            z - (o.front - bulge(hull.bow[0])),
            o.back + bulge(hull.bow[1]) - z,
          );
        },
        v = (y - sill) / (smooth(z) - sill),
        i = Math.max(
          1,
          FLANK.findIndex(([w]) => w >= v),
        ),
        [[v0, d0], [v1, d1]] = [FLANK[i - 1], FLANK[i]];
      return Math.min(
        v > 1 ? Infinity : out(body, mix((v - v0) / (v1 - v0), d0, d1)),
        y < belt ? Infinity : Math.max(out(cabin, 0), y - top - 0.001),
      );
    },
    half: h,
  };
}
/** The whole car. `shine`: its lamps are lit at night. */
export function bend(k: Kit, s: Shape, shine = true, close = true) {
  const { h, back, front, belt, smooth, ...form } = volumes(s),
    r = s.r ?? 0.0245,
    R = r * 1.14,
    sill = Math.min(...s.body.map((q) => q[1])) * 0.8,
    [t0, t1, top] = s.roof,
    [b0, b1] = [s.glass[0][0], s.glass[s.glass.length - 1][0]],
    // Doors: at the foot of the windscreen, between the seats, behind the back ones when there are any.
    doors = [b1 - 0.012, mix(0.44, t0, t1), t0 + (b0 - t0) * 0.15].filter(
      (z, i, l) => (z > s.wheels[0] + R * 1.05 || i < 2) && (!i || l[i - 1] - z > 0.03),
    ),
    glow = (c: string, n: number): Cover => [c, shine ? n : 0],
    share: [number, number][] = close
      ? FLANK
      : [
          [0, 0.0034],
          [0.12, 0.0008],
          [0.6, 0],
          [0.84, 0.002],
          [1, 0.0075],
        ],
    at = (y: number) => share.findIndex(([v]) => v >= y - 1e-6),
    // Levels of the lamps, of the grille, of the dark mouth under the plate.
    [lo, hi] = close ? (s.volt ? [at(0.76), at(0.84)] : [at(0.6), at(0.84)]) : [at(0.6), at(0.84)],
    skirt = close ? at(0.13) : 1;
  const body: Hull = {
    ...form.body,
    levels: share.map(([v, inset]) => ({ y: (t: number) => sill + (t - sill) * v, inset })),
    low: edge(s.wheels, r, R, sill),
    top: smooth,
    crown: 0.0045,
    across: close ? [0.74, 0.62, 0, -0.62, -0.74] : [0.6, -0.6],
    flare: swell(s.wheels, r, R, 0.0026),
    paint: (p: Patch) => {
      const nose = p.k === 'front' || p.k === 'fore',
        tail = p.k === 'back' || p.k === 'aft',
        turn = p.k === 'fore' || p.k === 'aft' ? p.a : 0;
      if (p.level < skirt) return DARK;
      if (nose && p.level >= lo && p.level < hi) {
        // A dark housing under the glass and at its far end: a lamp shows on a white car too.
        if (close && !s.volt && (p.level === lo || (turn >= 58 && turn < 66)) && (p.k === 'fore' || p.u > 0.6))
          return turn < 66 ? SEAL : PAINT;
        if (s.volt ? turn < 60 : p.u > 0.6 && turn < 58) return glow(WARM, 0.9);
        if (!s.volt && p.k === 'front') return SEAL;
      }
      if (tail && p.level >= lo && p.level < hi && (s.volt || p.u > 0.55) && turn < 66) return glow(RED, 0.7);
      if (
        nose &&
        !s.volt &&
        p.k === 'front' &&
        p.level >= skirt &&
        p.y < sill + (smooth(front) - sill) * 0.34 &&
        p.u < 0.8
      )
        return SEAL;
      if (close && p.k === 'side' && inside(p.z, doors) && p.level >= skirt && p.level < share.length - 1) return SEAL;
      return PAINT;
    },
    // Nobody sees the metal under the cabin.
    lid: (z, x) => {
      if (z < b1 - 0.012 && z > b0 + 0.012) return null;
      return close && z > b1 && z < b1 + 0.0085 && Math.abs(x) < 0.7 ? SEAL : PAINT;
    },
  };
  const sides = [
    ...rounds(s.wheels, R, close),
    ...(close
      ? [...doors.flatMap((z) => gap(z)), b1 + 0.008, b1, 0, 0.03, -0.03, front - 0.04, back + 0.04]
      : [b1, b0]),
    b1 - 0.012,
    b0 + 0.012,
  ];
  loft(
    k,
    body,
    round(close ? [0, 0.3, 0.6, 0.8, 1] : [0, 0.6, 1], close ? [16, 36, 56, 74] : [30, 60], sides, body, 0),
  );
  axles(k, h, girth(body, 0), s.wheels, r, R, sill, close);
  k.box(0, sill * 0.9, 0, h * 2 - 0.05, 0.012, front - back - 0.02, DARK);
  // The cabin: glass between dark pillars, leaning in towards a domed roof.
  const up = (v: number) => () => mix(v, belt, top),
    cabin: Hull = {
      ...form.cabin,
      levels: (close
        ? [
            [0, 0],
            [0.1, -0.0006],
            [0.45, -0.0022],
            [0.84, -0.0008],
            [0.89, 0],
            [0.95, 0.0015],
            [1, 0.006],
          ]
        : [
            [0, 0],
            [0.12, -0.001],
            [0.86, 0],
            [1, 0.005],
          ]
      ).map(([v, inset]) => ({ y: up(v), inset })),
      low: () => belt,
      top: () => top,
      crown: 0.0045,
      across: close ? [0.6, 0, -0.6] : [0],
      paint: (p) => {
        const roof = close ? 4 : 2,
          pillar = (p.k === 'fore' || p.k === 'aft') && p.a > 26;
        if (p.level >= roof) return PAINT;
        if (p.level === 0) return close ? SEAL : PAINT;
        if (pillar) return p.k === 'aft' || p.a > 60 || !close ? PAINT : SEAL;
        if (p.k === 'side' && (inside(p.z, [mix(0.44, t0, t1)], 0.004) || (close && p.level === 3))) return SEAL;
        return GLASS;
      },
      lid: (z) => (s.volt && z > t0 + 0.008 && z < t1 - 0.01 ? '#1c2730' : PAINT),
    };
  loft(
    k,
    cabin,
    round(
      close ? [0, 0.5, 1] : [0, 1],
      close ? [15, 38, 66] : [40],
      [mix(0.42, t0, t1), mix(0.46, t0, t1), t0 + 0.01, t1 - 0.012],
      cabin,
      belt,
    ),
  );
  // Mirrors, seen from anywhere.
  const mz = b1 - 0.02;
  for (const q of [-1, 1]) {
    if (!close) {
      k.box(q * (h + 0.003), belt + 0.003, mz, 0.013, 0.0075, 0.006, PAINT);
      continue;
    }
    // Half a shell facing the wind, closed by its glass.
    const g = new T.SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2),
      [x, y] = [q * (h + 0.0072), belt + 0.0088];
    g.scale(0.0078, 0.0056, 0.0072);
    g.userData.round = true;
    k.add(g.translate(x, y, mz - 0.001), PAINT);
    for (const [r, z, c] of [
      [1, -0.001, SEAL],
      [0.88, -0.0013, '#9fb2bd'],
    ] as const)
      k.add(
        new T.CircleGeometry(1, 18)
          .rotateY(Math.PI)
          .scale(0.0078 * r, 0.0056 * r, 1)
          .translate(x, y, mz + z),
        c,
      );
    k.box(q * (h - 0.0005), belt + 0.0035, mz + 0.001, 0.011, 0.003, 0.004, SEAL);
    // Handles sit in the crease of the doors.
    for (const z of doors.slice(0, 2))
      k.box(q * (h - 0.0002), sill + (smooth(z) - sill) * 0.72, z - 0.017, 0.0024, 0.0022, 0.0125, RIM);
  }
  const face = smooth(front),
    rear = smooth(back),
    nose = front + 0.0004,
    tail = back - 0.0004;
  if (!close) return;
  plate(k, sill + (face - sill) * 0.4, nose, 1);
  plate(k, sill + (rear - sill) * 0.36, tail, -1);
  if (!s.volt) {
    // Two optics in each headlamp, in a dark ring: the glass alone would be a white patch on a white car.
    for (const q of [-1, 1])
      for (const at of [
        { k: 'front', u: 0.82 },
        { k: 'fore', a: 34 },
      ] as Station[]) {
        const o = { back, front, half: h },
          [x, z] = stand(form.body, o, at, o),
          turn = at.k === 'fore' ? (at.a * Math.PI) / 180 : 0.16,
          rise = smooth(z) - sill,
          tall = rise * 0.082;
        for (const [r, out, c] of [
          [1, -0.0002, SEAL],
          [0.8, 0.0002, WARM],
        ] as const)
          k.add(
            new T.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2)
              .rotateX(Math.PI / 2)
              .scale(tall * r, tall * r, 0.0012)
              .rotateY(turn * q)
              .translate((x + Math.sin(turn) * out) * q, sill + rise * 0.745, z - 0.0013 + Math.cos(turn) * out),
            c,
            c === WARM && shine ? 0.9 : 0,
          );
      }
    // Slats of the grille, and the badge on it.
    for (const v of [0.66, 0.73, 0.8])
      k.box(0, sill + (face - sill) * v, front - 0.0024, h * 0.72, 0.0008, 0.0024, RIM);
    k.box(0, sill + (face - sill) * 0.7, nose, 0.006, 0.0044, 0.0014, RIM);
    const pipe = new T.CylinderGeometry(0.003, 0.003, 0.014, 14, 1, true).rotateX(Math.PI / 2),
      [x, y] = [h * 0.55, sill + 0.001];
    k.add(pipe.translate(x, y, back + 0.0045), RIM);
    k.add(new T.CircleGeometry(0.0029, 14).rotateY(Math.PI).translate(x, y, back - 0.0012), DARK);
  }
  k.box(0, sill + (rear - sill) * 0.78, tail + 0.0002, 0.007, 0.0034, 0.0012, RIM);
  // Wipers at rest, and the aerial.
  for (const q of [-1, 1]) k.box(q * h * 0.3 - 0.006, belt + 0.0062, b1 + 0.0055, 0.034, 0.0011, 0.0014, SEAL, 0, 0.12);
  k.box(0, top + 0.0042, t0 + 0.012, 0.002, 0.0044, 0.009, SEAL);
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
  /** Side windows behind the first door, along z. */
  panes: Side;
  /** Back edge of the first door. */
  door: number;
  /** Foot of the windscreen. */
  screen: number;
  paint: string;
  roof?: string;
  /** Glass at the back too. */
  rear?: boolean;
  /** Wheels whose arches are cut out of the flank, and their radius. */
  wheels: number[];
  r: number;
  /** Heights between which the lamps are, front and back. Nothing at the back of a cab. */
  lamps: [number, number];
  tail?: [number, number];
  /** Rims of a lorry. */
  heavy?: boolean;
}
export function pod(k: Kit, p: Pod, close = false) {
  const from = p.top[0][0],
    to = p.top[p.top.length - 1][0],
    high = Math.max(...p.top.map((q) => q[1])),
    slope = p.top.slice(p.top.findLastIndex((q) => q[1] > high - 1e-6)),
    // How far forward the front reaches at a height.
    reach = (y: number) => {
      for (let i = 1; i < slope.length; i++)
        if (y >= slope[i][1]) {
          const [a, b] = [slope[i - 1], slope[i]];
          return a[0] + ((b[0] - a[0]) * (Math.min(y, a[1]) - a[1])) / (b[1] - a[1] || 1);
        }
      return to;
    },
    R = p.r * 1.14,
    round_ = high - p.lintel,
    half = (y: number) => p.half * (y < p.belt ? 1 : mix((y - p.belt) / (high - p.belt), 1, 0.95)),
    ys = [
      ...new Set([
        p.sill,
        p.sill + 0.007,
        ...p.lamps,
        ...(p.tail ?? []),
        p.screen,
        p.belt,
        ...(close ? [(p.belt + p.lintel) / 2, p.belt + 0.002, p.lintel - 0.002] : []),
        p.lintel,
        p.lintel + round_ * 0.5,
        ...(close ? [p.lintel + round_ * 0.8] : []),
        high,
      ]),
    ].sort((a, b) => a - b),
    span = (p.lintel - p.belt) / 2,
    hull: Hull = {
      outline: (y) => ({ back: from, front: reach(y), half: half(y) }),
      corner: p.half * 0.3,
      bow: [0.007, 0.002],
      still: [from, p.door],
      levels: ys.map((y) => ({
        y: () => y,
        inset: y === p.sill ? 0.003 : y <= p.lintel ? 0 : Math.min(1, (y - p.lintel) / round_) ** 2.4 * 0.012,
      })),
      low: edge(p.wheels, p.r, R, p.sill),
      top: () => high,
      crown: 0.003,
      across: close ? [0.5, -0.5] : [0],
      flare: swell(p.wheels, p.r, R, 0.002),
      paint: (q) => {
        const nose = q.k === 'front' || q.k === 'fore',
          turn = q.k === 'fore' || q.k === 'aft' ? q.a : 0,
          frame = close && (q.y < p.belt + 0.002 || q.y > p.lintel - 0.002);
        if (q.y < p.sill + 0.007) return DARK;
        if (nose && turn < 50 && q.y > p.screen && q.y < p.lintel) return GLASS;
        if (nose && q.y > p.lamps[0] && q.y < p.lamps[1] && q.u > 0.62 && turn < 50) return [WARM, 0.9];
        if (nose && q.k === 'front' && q.y > p.lamps[0] && q.y < p.lamps[1]) return SEAL;
        if (p.tail && !nose && q.k !== 'side' && turn < 70 && q.y > p.tail[0] && q.y < p.tail[1] && q.u > 0.86)
          return [RED, 0.7];
        if (q.k === 'side' && q.y > p.belt && q.y < p.lintel) {
          const l = [...p.panes, [p.door + 0.002, to] as [number, number]].find(([a, b]) => q.z > a && q.z < b);
          if (l && (q.z < p.door || q.z < front - 0.004)) return frame ? SEAL : GLASS;
        }
        if (p.rear && (q.k === 'back' || (q.k === 'aft' && turn < 40)) && q.y > p.belt && q.y < p.lintel) return GLASS;
        if (close && q.k === 'side' && inside(q.z, seams) && q.y < p.lintel + round_ * 0.4) return SEAL;
        return q.y > p.lintel && p.roof ? p.roof : p.paint;
      },
      lid: () => p.roof ?? p.paint,
    },
    front = reach((p.belt + p.lintel) / 2) - hull.corner,
    seams = [p.door, to - hull.corner - 0.012];
  loft(
    k,
    hull,
    round(
      close ? [0, 0.4, 0.62, 0.88, 1] : [0, 0.62, 1],
      close ? [22, 50, 72] : [45],
      [
        ...rounds(p.wheels, R, close),
        ...p.panes.flat(),
        ...(close ? seams.flatMap((z) => gap(z)) : []),
        p.door + 0.002,
        to - hull.corner - 0.004,
      ],
      hull,
      p.sill,
    ),
  );
  axles(k, p.half, girth(hull, p.sill), p.wheels, p.r, R, p.sill, close, p.heavy);
  if (span <= 0) throw new Error('windows upside down');
}
