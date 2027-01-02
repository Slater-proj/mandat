/**
 * The country beyond the edge of the map. It mirrors the region, in a bent mirror that hides its game, except along the ways that leave it: whoever built a
 * motorway or a railway that far levelled the ground for it, so the same road simply goes on until the haze takes it.
 */
import { CELLS, cx, cy, idx, MAP } from '@mandat/shared';
import { S } from '../state.ts';
import { BEYOND } from './look.ts';

/** A way out: where it crosses the edge, which way it leaves, and its height at each cell from there. */
export interface Exit {
  x: number;
  z: number;
  dx: number;
  dz: number;
  rise: Float32Array;
}
/** Ground kept level on each side of a way, then how far its banks reach, in cells. */
const LEVEL = 1.6,
  BANKS = 7,
  /** Steepest climb of a way, in cells of height for a cell of length. */
  CLIMB = 0.035;
/** A point outside, seen in the mirror. */
const fold = (v: number) => Math.min(MAP, Math.max(0, v < 0 ? -v : v > MAP ? 2 * MAP - v : v));
/** Farthest the picture in the mirror slides, and the distance from the edge where it does, in cells. */
const SLIDE = 6,
  SOON = 13;
/** A true mirror shows: every wood has its twin across the edge. This one is bent, more and more, by long slow waves. */
function slide(x: number, z: number): [number, number] {
  const k = Math.min(1, Math.max(0, -x, x - MAP, -z, z - MAP) / SOON);
  if (!k) return [0, 0];
  const s = SLIDE * k * k * (3 - 2 * k);
  return [
    s * (0.65 * Math.sin(z * 0.117 + x * 0.061 + 1.3) + 0.35 * Math.sin(x * 0.19 - z * 0.083 + 4.1)),
    s * (0.65 * Math.sin(x * 0.109 - z * 0.057 + 2.6) + 0.35 * Math.sin(z * 0.17 + x * 0.091 + 0.4)),
  ];
}
/** The point of the map whose ground continues at this point outside. */
export function source(x: number, z: number): [number, number] {
  const [a, b] = slide(x, z);
  return [fold(x + a), fold(z + b)];
}
/** The other way round: where something that stands on the map shows outside, from its place in a plain mirror. */
export function image(x: number, z: number): [number, number] {
  let [X, Z] = [x, z];
  // Half a step at a time: it never overshoots.
  for (let i = 0; i < 9; i++) {
    const [a, b] = slide(X, Z);
    [X, Z] = [(X + x - a) / 2, (Z + z - b) / 2];
  }
  return [X, Z];
}

/** Every street and track that runs over the edge. `deck`: height of the way on the map. `ground`: of the land. */
export function exits(
  deck: (x: number, z: number) => number,
  ground: (x: number, z: number) => number,
  sea: number,
): Exit[] {
  const l: Exit[] = [];
  for (let i = 0; i < CELLS; i++) {
    const [x, y] = [cx(i), cy(i)];
    if ((x && y && x < MAP - 1 && y < MAP - 1) || !(S.road[i] || S.rail[i])) continue;
    for (const [dx, dz, at] of [
      [-1, 0, x === 0],
      [1, 0, x === MAP - 1],
      [0, -1, y === 0],
      [0, 1, y === MAP - 1],
    ] as const) {
      if (!at) continue;
      const back = idx(x - dx, y - dz);
      // A street that runs along the edge stays on the map.
      if (!(S.road[i] && S.road[back]) && !(S.rail[i] && S.rail[back])) continue;
      const X = x + 0.5 + dx * 0.5,
        Z = y + 0.5 + dz * 0.5,
        rise = new Float32Array(BEYOND + 1);
      rise[0] = deck(X, Z);
      for (let t = 1; t <= BEYOND; t++) {
        // It looks a few cells ahead, and climbs no faster than a lorry can.
        let to = 0;
        for (let k = 0; k < 7; k++) to += ground(...source(X + dx * (t + k), Z + dz * (t + k))) / 7;
        to = Math.max(to, sea + 0.14);
        rise[t] = rise[t - 1] + Math.max(-CLIMB, Math.min(CLIMB, to - rise[t - 1]));
      }
      l.push({ x: X, z: Z, dx, dz, rise });
    }
  }
  return l;
}
/** How much the ways out shape the land at a point outside (0 to 1), and the height they give it. */
export function shaped(l: readonly Exit[], x: number, z: number): { k: number; y: number } {
  let k = 0,
    sum = 0,
    y = 0;
  for (const e of l) {
    const t = (x - e.x) * e.dx + (z - e.z) * e.dz;
    if (t < 0) continue;
    const off = Math.abs((x - e.x) * e.dz - (z - e.z) * e.dx);
    if (off >= BANKS) continue;
    const q = Math.min(1, (BANKS - off) / (BANKS - LEVEL)),
      // The two carriageways of a motorway each answer for their own side.
      own = q * q * (3 - 2 * q),
      w = own / (0.02 + off * off),
      n = Math.min(BEYOND - 1, Math.floor(t)),
      f = Math.min(1, t - n);
    k = Math.max(k, own);
    sum += w;
    y += w * (e.rise[n] * (1 - f) + e.rise[n + 1] * f);
  }
  return { k, y: sum ? y / sum : 0 };
}
/** Nothing grows on the verge of a way out. */
export const clear = (l: readonly Exit[], x: number, z: number) =>
  l.every((e) => (x - e.x) * e.dx + (z - e.z) * e.dz < 0 || Math.abs((x - e.x) * e.dz - (z - e.z) * e.dx) > 0.75);

/** Woods go on behind the edge, thinner and thinner. Chance that a tree seen in the mirror stands `far` cells out. */
export const WOODS_OUT = 22;
export const thins = (far: number) => Math.max(0, Math.min(1, (WOODS_OUT - far) / (WOODS_OUT - 6)));
