/**
 * Streets that lead nowhere. Towns grow by trial and error, and leave behind them stubs without a door and squares of
 * tarmac where two streets were laid side by side. A good mayor has them taken up, a few cells at a time.
 */
import { CELLS, cx, cy, HIGHWAY, MAP } from '@mandat/shared';
import { ofHamlet } from './hamlets.ts';
import { type City, staked, type World } from './world.ts';

const AROUND = [1, MAP, -1, -MAP];
/** Edges of a block of four, seen from each of its corners: the two ways that stay inside. */
const CORNERS: [number, number][] = [
  [0, 1],
  [2, 1],
  [2, 3],
  [0, 3],
];
/** Cells of street this town could do without. Never those that serve a door, a plot, a line of transport or a crossing. */
export function useless(w: World, c: City): number[] {
  const me = c.id + 1,
    out: number[] = [],
    held = new Set<number>(),
    kept = staked(w, c);
  for (const b of w.buildings.values()) if (b.road >= 0) held.add(b.road);
  for (const r of w.routes) for (const i of r.stops) held.add(i % CELLS);
  const plain = (i: number) => w.road[i] > 0 && w.road[i] < HIGHWAY && !w.flow[i];
  for (let i = 0; i < CELLS; i++) {
    if (w.owner[i] !== me || !plain(i) || held.has(i) || w.rail[i] || w.span[i] || ofHamlet(w, i)) continue;
    const x = cx(i),
      y = cy(i);
    // The road that leaves the region is the most useful of all.
    if (!x || !y || x === MAP - 1 || y === MAP - 1) continue;
    const near = AROUND.map((d) => i + d);
    // Somebody may still build here, or the works have not begun yet.
    if (
      near.some(
        (j) => kept.has(j) || (w.zone[j] && !w.road[j]) || w.span[j] || (w.at[j] && !w.road[j] && opens(w, j, i)),
      )
    )
      continue;
    const ways = near.filter((j) => w.road[j]).length;
    if (ways < 2) {
      out.push(i);
      continue;
    }
    // A corner of a solid square: nothing leaves from it but the two sides of the square.
    if (ways === 2 && CORNERS.some(([p, q]) => plain(near[p]) && plain(near[q]) && plain(near[p] + near[q] - i)))
      out.push(i);
  }
  return out;
}
/** Is this the only street the building at `j` could open on? */
function opens(w: World, j: number, street: number) {
  const b = w.buildings.get(w.at[j]);
  return !!b && (b.road === street || b.road < 0);
}
/** The next cells to take up. Two neighbours never go together: removing one may make the other useful. */
export function tidying(w: World, c: City, most: number): number[] {
  const l: number[] = [];
  for (const i of useless(w, c)) {
    if (l.length >= most) break;
    if (l.some((j) => Math.abs(cx(i) - cx(j)) + Math.abs(cy(i) - cy(j)) < 3)) continue;
    l.push(i);
  }
  return l;
}
