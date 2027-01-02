/**
 * Small hydro. Water is taken from a stream higher up, runs down a steel pipe laid along the bank and turns a wheel at the
 * bottom, then goes back to its bed. What it gives is what physics says: so much water falling from so high. Read from
 * the map by the server, which counts the megawatts, and by the browser, which announces them and draws the pipe.
 */
import { cx, cy, idx, inMap, MAP, WATER } from './constants.ts';
import type { PlaceDTO } from './land.ts';
import { aboveSea } from './relief.ts';

/** Longest pipe, in cells along the stream. */
export const PIPE = 12;
/** Lowest fall worth a turbine, in metres. */
export const HEAD = 8;
/** Megawatts of the game for one brook falling one metre. */
const YIELD = 1.15,
  /** No pipe carries more. */
  MOST = 150;
export interface Headrace {
  /** Cells of the pipe, from the intake down to the wheel. */
  pipe: number[];
  /** Height of the fall, in metres. */
  drop: number;
  /** How many brooks feed it: 1 for a lone spring, more after each confluence. */
  flow: number;
  /** A lake above the intake: water is kept for dry days. */
  lake: boolean;
  /** In an ordinary season. */
  mw: number;
}
/** Cells a course goes through, from its spring down. */
export const cellsOf = (l: readonly number[]) => {
  const out: number[] = [];
  for (let k = 0; k + 1 < l.length; k += 2) {
    const [x, y] = [Math.round(l[k]), Math.round(l[k + 1])];
    if (!inMap(x, y)) continue;
    const i = idx(x, y),
      o = out[out.length - 1];
    if (o === i) continue;
    // Points may be several cells apart: the ground in between counts too.
    if (o !== undefined) {
      const n = Math.max(Math.abs(cx(i) - cx(o)), Math.abs(cy(i) - cy(o)));
      for (let q = 1; q < n; q++)
        out.push(idx(Math.round(cx(o) + ((cx(i) - cx(o)) * q) / n), Math.round(cy(o) + ((cy(i) - cy(o)) * q) / n)));
    }
    out.push(i);
  }
  return out;
};
/** The best fall a wheel standing there could use, or null when no stream runs beside it. */
export function headrace(
  places: readonly PlaceDTO[],
  height: ArrayLike<number>,
  x: number,
  y: number,
  n = 1,
): Headrace | null {
  const beside = (i: number) => cx(i) >= x - 1 && cx(i) <= x + n && cy(i) >= y - 1 && cy(i) <= y + n;
  let best: Headrace | null = null;
  for (const p of places) {
    if (!p.line) continue;
    // Cheap test first: most streams are far away.
    let near = false;
    for (let k = 0; k + 1 < p.line.length && !near; k += 2)
      near = Math.abs(p.line[k] - x) < 9 + n && Math.abs(p.line[k + 1] - y) < 9 + n;
    if (!near) continue;
    const l = cellsOf(p.line);
    let foot = -1;
    // The lowest point of the stream next to the wheel: that is where the water is given back.
    for (let k = l.length - 1; k > 0 && foot < 0; k--) if (beside(l[k]) && height[l[k]] >= WATER - 1) foot = k;
    if (foot < 1) continue;
    let top = foot;
    while (top > 0 && foot - top < PIPE && height[l[top - 1]] >= WATER) top--;
    // No use going further up than where the ground stops rising.
    while (top < foot && height[l[top + 1]] >= height[l[top]]) top++;
    const above = new Set(l.slice(0, top + 1)),
      drop = aboveSea(height[l[top]]) - aboveSea(Math.max(WATER, height[l[foot]]));
    if (drop < HEAD) continue;
    let flow = 1;
    for (const o of places) {
      if (o === p || !o.line || o.line.length < 4) continue;
      const [a, b] = o.line.slice(-2),
        i = idx(Math.min(MAP - 1, Math.max(0, Math.round(a))), Math.min(MAP - 1, Math.max(0, Math.round(b))));
      if (above.has(i)) flow += 0.8;
    }
    const lake = !!p.pools?.some((q) => q.slice(1).some((i) => above.has(i))),
      mw = Math.min(MOST, Math.round(drop * flow * YIELD));
    if (!best || mw > best.mw) best = { pipe: l.slice(top, foot + 1), drop, flow, lake, mw };
  }
  return best;
}
/** Two pipes cannot carry the same water down the same slope. */
export function headIssue(
  places: readonly PlaceDTO[],
  height: ArrayLike<number>,
  x: number,
  y: number,
  others: Iterable<{ x: number; y: number }>,
): string {
  const own = headrace(places, height, x, y);
  if (!own) return `Il faut un ruisseau qui descend d’au moins ${HEAD} m juste à côté`;
  const l = new Set(own.pipe);
  for (const o of others)
    if (
      Math.hypot(o.x - x, o.y - y) < PIPE * 2 + 2 &&
      (headrace(places, height, o.x, o.y)?.pipe.filter((i) => l.has(i)).length ?? 0) > 1
    )
      return 'Cette chute fait déjà tourner une centrale';
  return '';
}
/** Part of its ordinary flow a brook carries, winter first: melting snow in spring, next to nothing in August. */
const FLOW = [0.95, 1.3, 0.55, 1.05];
/**
 * What the season and the rain of the last days make of it. `wet` from 0 to 100, `season` 0 in winter. A lake above the
 * intake evens it out.
 */
export const spate = (season: number, wet: number, lake: boolean) =>
  lake ? 0.6 + FLOW[season] * 0.4 + wet / 250 : FLOW[season] + wet / 110;
