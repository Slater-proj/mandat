/** What a street is, for the server that repairs it and for the sheet that shows it: its price, and where it ends. */
import { COST, MEND } from './catalog.ts';
import { cx, isTrack, MAP, wornOf } from './constants.ts';

/** Price of making a cell of street as good as new. The longer one waits, the dearer it gets. */
export const mendCost = (level: number, surf: number) => {
  const v = wornOf(surf);
  return !level || isTrack(surf) || v < 4 ? 0 : Math.ceil(MEND[level] * (0.25 + (v / 100) ** 1.5));
};
/** Price of a whole job: worn cells are resurfaced, tracks are paved. */
export const jobCost = (l: number[], road: ArrayLike<number>, surf: ArrayLike<number>, pave: boolean) =>
  l.reduce((s, i) => s + (isTrack(surf[i]) ? (pave ? COST.street : 0) : mendCost(road[i], surf[i])), 0);
/** Longest stretch taken as one, in cells. */
const LONG = 120;
/** The street that runs through cell `i`, from one crossing to the next, both included. A crossing alone is itself. */
export function stretchOf(i: number, road: ArrayLike<number>, surf: ArrayLike<number>): number[] {
  const near = (j: number) =>
      [j + 1, j - 1, j + MAP, j - MAP].filter((q) => q >= 0 && q < MAP * MAP && Math.abs(cx(q) - cx(j)) < 2 && road[q]),
    same = (j: number) => road[j] === road[i] && isTrack(surf[j]) === isTrack(surf[i]);
  if (!road[i]) return [];
  if (near(i).length > 2) return [i];
  const seen = new Set([i]),
    q = [i];
  for (let k = 0; k < q.length && q.length < LONG; k++) {
    if (k && near(q[k]).length > 2) continue;
    for (const j of near(q[k]))
      if (!seen.has(j) && same(j)) {
        seen.add(j);
        q.push(j);
      }
  }
  return q;
}
