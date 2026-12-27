/**
 * Waterfalls. A great fall is born with the region: a river leaves its shelf in a curved edge, drops into the bowl it has
 * dug, and goes on through a gorge. Cascades come by themselves wherever a stream meets a steep step. Both are read from
 * the map, by the server that shapes the rock, the browser that hangs the water over it, and those who come to look.
 * Places are counted as the courses of the streams are: a whole number is the middle of a cell.
 */
import { cx, cy, idx, inMap, WATER } from './constants.ts';
import type { PlaceDTO } from './land.ts';

/** The edge of a great fall: its middle, half its width, and the way the water goes. */
export interface Brink {
  x: number;
  y: number;
  r: number;
  way: number;
}
/** Length of the calm reach above the falls, in cells: there the river spreads out before it leaps. */
export const REACH = 5.5;
/** Radius of the bowl under a fall, wider than the sheet of water that dug it. */
export const bowl = (r: number) => r * 1.45 + 0.7;
/** A place as the falls see it: how far downstream of the edge, and how far to the side. */
export function astride(q: Brink, x: number, y: number): { out: number; side: number } {
  const [c, s] = [Math.cos(q.way), Math.sin(q.way)],
    [u, v] = [x - q.x, y - q.y];
  return { out: u * c + v * s, side: v * c - u * s };
}
/** Distance to the wall: positive on the shelf and on the banks, negative in the bowl and in the gorge. */
export function beyond(q: Brink, x: number, y: number): number {
  const { out, side } = astride(q, x, y),
    R = bowl(q.r);
  return (out < R ? Math.hypot(out - R, side) : Math.abs(side)) - R;
}
/** The great falls of a region. */
export const brinks = (places: readonly PlaceDTO[]): (PlaceDTO & Brink)[] =>
  places.filter((p): p is PlaceDTO & Brink => p.k === 'falls' && p.r !== undefined && p.way !== undefined);

/** « du Gour », « de la Vive », « de l’Orne ». */
export const ofRiver = (name: string) =>
  name.startsWith('Le ') ? `du ${name.slice(3)}` : `de ${name.replace(/^L(?=[a’])/, 'l')}`;
/** Water worth a visit. */
export interface Fall {
  x: number;
  y: number;
  /** Steps of height the water falls. */
  drop: number;
  great: boolean;
  name: string;
}
/** A stream that goes down so many steps within two cells makes a cascade people talk about. */
export const CASCADE = 4;
/** Every fall of the region, the highest first. */
export function fallsOf(places: readonly PlaceDTO[], height: ArrayLike<number>): Fall[] {
  const list: Fall[] = brinks(places).flatMap((p) => {
    const at = (d: number) => {
        const [x, y] = [Math.round(p.x + Math.cos(p.way) * d), Math.round(p.y + Math.sin(p.way) * d)];
        return inMap(x, y) ? Math.max(WATER, height[idx(x, y)]) : WATER;
      },
      drop = at(-1.5) - at(bowl(p.r));
    // Filled in by a mayor, it is only a slope.
    return drop >= CASCADE ? [{ x: p.x, y: p.y, drop, great: true, name: p.name }] : [];
  });
  const small: Fall[] = [];
  for (const p of places) {
    if (!p.line) continue;
    const l: number[] = [];
    for (let k = 0; k < p.line.length; k += 2) {
      const [x, y] = [Math.round(p.line[k]), Math.round(p.line[k + 1])];
      if (inMap(x, y) && l[l.length - 1] !== idx(x, y)) l.push(idx(x, y));
    }
    let best = 0,
      at = -1;
    for (let k = 0; k + 2 < l.length; k++) {
      const drop = height[l[k]] - Math.max(WATER, height[l[k + 2]]);
      if (drop > best) [best, at] = [drop, l[k + 1]];
    }
    if (best < CASCADE || [...list, ...small].some((q) => Math.hypot(q.x - cx(at), q.y - cy(at)) < 9)) continue;
    small.push({ x: cx(at), y: cy(at), drop: best, great: false, name: p.name && `Cascade ${ofRiver(p.name)}` });
  }
  return [...list, ...small].sort((a, b) => b.drop - a.drop);
}
