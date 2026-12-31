/**
 * Bodies of vehicles as one sheet of metal: it starts in the middle of the front bumper, goes round both corners, along the
 * flanks and ends in the middle of the back. Wheel arches are cut out of it, doors, lamps and glass are part of it.
 */
import { type Cover, type P3, skin } from './forge.ts';
import type { Kit } from './models.ts';

/** Seen from above, at some height. */
export interface Outline {
  back: number;
  front: number;
  half: number;
}
/** One place along half of the outline: the front, its corner, the flank, the corner behind, the back. */
export type Station =
  | { k: 'front'; u: number }
  | { k: 'back'; u: number }
  | { k: 'fore'; a: number }
  | { k: 'aft'; a: number }
  | { k: 'side'; z: number };
/** What a patch is, for whoever paints it. `u`: 0 in the middle to 1 at the corner; `a`: degrees round the corner. */
export interface Patch {
  k: Station['k'];
  u: number;
  a: number;
  z: number;
  /** Between which levels, from 0 at the bottom. */
  level: number;
  y: number;
  side: 1 | -1;
}
export interface Hull {
  outline: (y: number) => Outline;
  /** Radius of the corners, and how far the front and the back bulge. */
  corner: number;
  bow: [front: number, back: number];
  /** Between those two the stations of the flank stand upright; beyond them they lean with the front and the back. */
  still: [back: number, front: number];
  /** Heights of the levels where the top edge is at `top`, and how far each is drawn in. */
  levels: { y: (top: number) => number; inset: number }[];
  low: (z: number) => number;
  top: (z: number) => number;
  /** How much the top is domed, and where its points are, from 1 to -1 without the ends. */
  crown: number;
  across: number[];
  /** Metal pushed out around the wheels. */
  flare?: (z: number, y: number) => number;
  paint: (p: Patch) => Cover;
  lid: (z: number, across: number) => Cover;
}
/** Where a station is on an outline: across, then along. */
export function stand(
  h: Pick<Hull, 'corner' | 'bow' | 'still'>,
  o: Outline,
  s: Station,
  base: Outline,
): [number, number] {
  const r = h.corner,
    flat = o.half - r,
    end = (way: 1 | -1, q: Outline) =>
      way > 0
        ? q.front - h.bow[0] * ((q.half - r) / q.half) ** 2 - r
        : q.back + h.bow[1] * ((q.half - r) / q.half) ** 2 + r;
  if (s.k === 'front') return [s.u * flat, o.front - h.bow[0] * ((s.u * flat) / o.half) ** 2];
  if (s.k === 'back') return [s.u * flat, o.back + h.bow[1] * ((s.u * flat) / o.half) ** 2];
  if (s.k === 'fore' || s.k === 'aft') {
    const a = (s.a * Math.PI) / 180,
      way = s.k === 'fore' ? 1 : -1;
    return [flat + r * Math.sin(a), end(way, o) + way * r * Math.cos(a)];
  }
  const [b, f] = h.still;
  if (s.z > f) return [o.half, f + ((s.z - f) * (end(1, o) - f)) / (end(1, base) - f || 1)];
  if (s.z < b) return [o.half, b + ((s.z - b) * (end(-1, o) - b)) / (end(-1, base) - b || 1)];
  return [o.half, s.z];
}
/** The stations in order: those of the flank are given by their distance along the vehicle, at the foot of the hull. */
export function round(
  front: number[],
  corner: number[],
  sides: number[],
  h: Pick<Hull, 'outline' | 'corner' | 'bow'>,
  y: number,
) {
  const o = h.outline(y),
    r = h.corner,
    q = ((o.half - r) / o.half) ** 2,
    [b, f] = [o.back + h.bow[1] * q + r, o.front - h.bow[0] * q - r],
    l: Station[] = front.map((u) => ({ k: 'front', u }));
  for (const a of corner) l.push({ k: 'fore', a });
  for (const z of [...new Set([f, ...sides.filter((z) => z < f && z > b), b])].sort((m, n) => n - m))
    l.push({ k: 'side', z });
  for (const a of [...corner].reverse()) l.push({ k: 'aft', a });
  for (const u of [...front].reverse()) l.push({ k: 'back', u });
  return l;
}
/** Draws the hull. */
export function loft(k: Kit, h: Hull, stations: Station[]) {
  const L = h.levels.length,
    A = h.across.length,
    foot = h.outline(h.low(0)),
    rows = stations.map((s) => {
      // The top follows the vehicle where the station stands at its foot.
      const z0 = stand(h, foot, s, foot)[1],
        top = h.top(z0),
        low = h.low(s.k === 'side' ? s.z : z0),
        up = h.levels.map(({ y, inset }): P3 => {
          const at = Math.max(low, y(top)),
            o = h.outline(at),
            [x, z] = stand(h, { back: o.back + inset, front: o.front - inset, half: o.half - inset }, s, foot);
          return [x + (s.k === 'side' && h.flare ? h.flare(z, at) : 0), at, z];
        }),
        [x, y, z] = up[L - 1];
      return [
        ...up,
        ...h.across.map((a): P3 => [x * a, y + h.crown * (1 - a * a) * (x / foot.half) ** 2, z]),
        ...[...up].reverse().map(([X, Y, Z]): P3 => [-X, Y, Z]),
      ];
    }),
    cols = L * 2 + A;
  skin(k, rows, (i, j) => {
    const [s, t] = [stations[i], stations[i + 1]],
      z = (rows[i][j][2] + rows[i + 1][j][2]) / 2;
    if (j >= L - 1 && j < L + A) {
      const a = [1, ...h.across, -1];
      return h.lid(z, (a[j - L + 1] + a[j - L + 2]) / 2);
    }
    const right = j >= L + A,
      level = right ? cols - 2 - j : j,
      // Between the front and its corner one belongs to the corner, as between the corner and the flank.
      q =
        s.k === 'front' && t.k === 'fore'
          ? t
          : s.k === 'aft' && t.k === 'back'
            ? s
            : s.k === 'fore'
              ? s
              : t.k === 'aft'
                ? t
                : s;
    return h.paint({
      k: q.k,
      u: 'u' in s && 'u' in t ? (s.u + t.u) / 2 : 1,
      a: (('a' in s ? s.a : s.k === 'side' ? 90 : 0) + ('a' in t ? t.a : t.k === 'side' ? 90 : 0)) / 2,
      z,
      level,
      y: (rows[i][level][1] + rows[i][level + 1][1]) / 2,
      side: right ? -1 : 1,
    });
  });
}
/** Turned about the axle: rings of a wheel from the hidden side to the visible one. `at`: radius and distance outwards. */
export function spin(
  k: Kit,
  x: number,
  y: number,
  z: number,
  way: 1 | -1,
  rings: { at: [r: number, out: number]; c?: Cover }[],
  seg: number,
) {
  const rows: P3[][] = [];
  for (let i = 0; i <= seg; i++) {
    const a = (way * i * Math.PI * 2) / seg;
    rows.push(rings.map(({ at: [r, out] }): P3 => [x + way * out, y + Math.cos(a) * r, z + Math.sin(a) * r]));
  }
  skin(k, rows, (_, j) => rings[j + 1].c ?? null);
}
/** The hollow a wheel turns in, behind the flank `x`, which turns in towards both ends: its vault, and the wall at the back. */
export function well(
  k: Kit,
  x: (z: number) => number,
  s: 1 | -1,
  z: number,
  axle: number,
  r: number,
  foot: number,
  deep: number,
  seg: number,
) {
  const c = '#101215',
    back = s * (x(z) - deep),
    path: [number, number][] = [[-r, foot]];
  for (let i = 0; i <= seg; i++) {
    const a = Math.PI - (i / seg) * Math.PI;
    path.push([Math.cos(a) * r, axle + Math.sin(a) * r]);
  }
  path.push([r, foot]);
  const rows = path.map(([d, y]): P3[] => [
    [s * x(z + d), y, z + d],
    [back, y, z + d],
  ]);
  skin(k, s > 0 ? rows : rows.reverse(), () => c);
  const wall = path.map(([d, y]): P3[] => [
    [back, foot, z + d],
    [back, y, z + d],
  ]);
  skin(k, s > 0 ? wall.reverse() : wall, () => c);
}
/** Half width of an outline at a distance along it: full on the flanks, less round the corners. */
export function girth(h: Pick<Hull, 'outline' | 'corner' | 'bow'>, y: number) {
  const o = h.outline(y),
    r = h.corner,
    q = ((o.half - r) / o.half) ** 2,
    [b, f] = [o.back + h.bow[1] * q + r, o.front - h.bow[0] * q - r];
  return (z: number) => {
    const d = Math.min(r, Math.max(0, z - f, b - z));
    return o.half - r + Math.sqrt(r * r - d * d);
  };
}
