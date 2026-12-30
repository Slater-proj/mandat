/**
 * Airfields: where the runway, the taxiways and the stands lie, and which way a plane rolls between them. Seen from the
 * middle of the plot, street towards +z, in cells. The server hands out the stands, the client draws and drives.
 */
import { LINE_KINDS, type LineDTO, roundTrip, vehicleAt } from './transport.ts';

export interface Airfield {
  /** Runway, half the way between its two exits, and size of the planes based here. */
  runway: number;
  exit: number;
  scale: number;
  /** Rows of stands: taxi lane that serves them, place of the wheels, and each stand along the row. The first is home. */
  rows: { lane: number; z: number; xs: readonly number[] }[];
}
/** The same plan on a wider plot, for planes `scale` times a cell across. */
const wider = (f: Airfield, k: number, scale: number): Airfield => ({
  runway: f.runway * k,
  exit: f.exit * k,
  scale,
  rows: f.rows.map((r) => ({ lane: r.lane * k, z: r.z * k, xs: r.xs.map((x) => x * k) })),
});
const REGIONAL: Airfield = {
    runway: -3.4,
    exit: 3.38,
    scale: 1.2,
    rows: [
      { lane: 0.25, z: 1.55, xs: [-1.95, -0.65, 0.65, 1.95] },
      { lane: -2.35, z: -1.05, xs: [-1.95, -0.65, 0.65, 1.95] },
    ],
  },
  INTERNATIONAL: Airfield = {
    runway: -5.1,
    exit: 5.25,
    scale: 1.6,
    rows: [
      { lane: -0.35, z: 1.35, xs: [-3.5, -1.75, 0, 1.75, 3.5] },
      { lane: -3.75, z: -2.05, xs: [-3.5, -1.75, 0, 1.75, 3.5] },
    ],
  };
/** From the largest to the smallest: a field keeps for ever the plan of the size it was built with. */
const FIELDS: Record<'airport' | 'intl', { n: number; plan: Airfield }[]> = {
  airport: [
    // Planes as wide as real ones: a turboprop is 27 m across, a medium-haul jet 36.
    { n: 12, plan: wider(REGIONAL, 1.5, 1.8) },
    { n: 8, plan: REGIONAL },
    // Before 1.9: a single row, shared with the visitors.
    {
      n: 0,
      plan: {
        runway: -1.9,
        exit: 2.05,
        scale: 0.86,
        rows: [{ lane: -1.1, z: -0.1, xs: [-1.95, -0.98, 0, 0.98, 1.95] }],
      },
    },
  ],
  intl: [
    { n: 18, plan: wider(INTERNATIONAL, 1.5, 2.4) },
    { n: 12, plan: INTERNATIONAL },
    {
      n: 0,
      plan: {
        runway: -2.85,
        exit: 2.95,
        scale: 1,
        rows: [{ lane: -1.95, z: -0.75, xs: [-2.75, -1.65, -0.55, 0.55, 1.65, 2.75] }],
      },
    },
  ],
};
export const airfieldOf = (type: string, n: number): Airfield | null =>
  FIELDS[type as 'airport']?.find((f) => n >= f.n)?.plan ?? null;
export const AIRFIELD_SIZE = { airport: FIELDS.airport[0].n, intl: FIELDS.intl[0].n };
/** Stands of an airfield one after the other: those of its own planes, then those of visitors. */
export const standsOf = (f: Airfield) => f.rows.flatMap((r) => r.xs.map((x) => ({ x, z: r.z, lane: r.lane })));
/** Planes an airfield may own. A single row keeps room for whoever comes from elsewhere. */
export const homeStands = (f: Airfield) => (f.rows.length > 1 ? f.rows[0].xs.length : f.rows[0].xs.length - 2);

/** Ticks to roll from the runway to the stand, or back. */
export const TAXI = 4;
type Pt = [number, number];
/** Rounds the corners of a way: wheels need room to turn. */
function curved(l: Pt[], r: number): Pt[] {
  const out: Pt[] = [l[0]];
  for (let i = 1; i < l.length - 1; i++) {
    const [a, b, c] = [l[i - 1], l[i], l[i + 1]],
      p = Math.hypot(a[0] - b[0], a[1] - b[1]),
      q = Math.hypot(c[0] - b[0], c[1] - b[1]);
    if (p < 0.01 || q < 0.01) continue;
    const m = Math.min(r, p / 2, q / 2),
      from: Pt = [b[0] + ((a[0] - b[0]) * m) / p, b[1] + ((a[1] - b[1]) * m) / p],
      to: Pt = [b[0] + ((c[0] - b[0]) * m) / q, b[1] + ((c[1] - b[1]) * m) / q];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8,
        [u, v, w] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
      out.push([from[0] * u + b[0] * v + to[0] * w, from[1] * u + b[1] * v + to[1] * w]);
    }
  }
  out.push(l[l.length - 1]);
  return out;
}
function along(l: Pt[], f: number) {
  let left = f * l.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0);
  for (let i = 1; i < l.length; i++) {
    const [dx, dz] = [l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]],
      d = Math.hypot(dx, dz);
    if ((left > d && i < l.length - 1) || d < 1e-6) {
      left -= d;
      continue;
    }
    const t = Math.min(1, left / d);
    return { x: l[i - 1][0] + dx * t, z: l[i - 1][1] + dz * t, a: Math.atan2(dx, dz) };
  }
  return { x: l[0][0], z: l[0][1], a: 0 };
}
const soft = (t: number) => t * t * (3 - 2 * t);
/** Where a plane on the ground is, and where its nose points. `side`: 1 when it takes off towards +x, -1 the other way. */
export interface Rolling {
  x: number;
  z: number;
  a: number;
  parked: boolean;
}
/**
 * A plane `t` ticks after it touched down, `left` ticks before it takes off again. It lands and leaves the same way round:
 * it runs out to the far exit, follows the lane to its stand, is pushed back later, and lines up at the same exit.
 */
export function rolling(f: Airfield, stand: number, side: number, t: number, left: number): Rolling {
  const s = standsOf(f)[stand] ?? standsOf(f)[0],
    E = -side * f.exit,
    turn = 0.55 * f.scale,
    rest: Rolling = { x: s.x, z: s.z, a: 0, parked: true };
  if (t < TAXI) {
    const way = curved(
      [
        [0, f.runway],
        [E, f.runway],
        [E, s.lane],
        [s.x, s.lane],
        [s.x, s.z],
      ],
      turn,
    );
    return { ...along(way, 1 - (1 - t / TAXI) ** 1.5), parked: false };
  }
  if (left >= TAXI) return rest;
  // Tail first out of the stand until the nose points along the lane; then forward to the runway.
  const u = 1 - left / TAXI,
    out = s.x - Math.sign(E - s.x) * turn,
    back = curved(
      [
        [s.x, s.z],
        [s.x, s.lane],
        [out, s.lane],
      ],
      turn,
    );
  if (u < 0.3) {
    const p = along(back, soft(u / 0.3));
    return { x: p.x, z: p.z, a: p.a + Math.PI, parked: false };
  }
  const way = curved(
    [
      [out, s.lane],
      [E, s.lane],
      [E, f.runway],
      [0, f.runway],
    ],
    turn,
  );
  return { ...along(way, soft((u - 0.3) / 0.7)), parked: false };
}
/** Ticks since a plane touched down at the end where it is now, and before it leaves. Null while it flies. */
export function onGround(l: LineDTO, tick: number): { end: 0 | 1; t: number; left: number } | null {
  if (vehicleAt(l, 0, tick).moving) return null;
  const total = roundTrip(l),
    run = l.len / LINE_KINDS[l.k].speed,
    t = (((tick + (l.ph ?? 0)) % total) + total) % total,
    half = total / 2;
  return t < half ? { end: 1, t: t - run, left: half - t } : { end: 0, t: t - half - run, left: total - t };
}
