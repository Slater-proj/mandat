/** Snow and height: where it lies in each season, and what a ski resort makes of the slope above it. */
import { inMap, MAP } from './constants.ts';
import { along } from './year.ts';

/** Height from which snow holds, in the middle of winter, spring, summer and autumn. */
const SNOWLINE = [11, 20, 31, 23] as const;
export const snowline = (turn: number) => along(SNOWLINE, turn);
/** Slush, then real snow: steps of height between the first patches and a white ground. */
export const SNOW_DEEP = 4;
/** Ice, 0 to 1, above which ships follow an ice-breaker and small boats stay at their berth. */
export const PACK = 0.4;
/** Height from which houses are chalets. */
export const HIGHLAND = 9;
/** What a resort needs: a summit this much higher, within this many cells, but not on its roof. */
export const SKI = { gain: 6, reach: 18, near: 6 } as const;
/** Steps of height snow cannons win on the snow line. */
export const CANNONS = 4;

/** How white the ground is at height `h`, 0 to 1. `line`: snow line of the day. `fallen`: snow lying in the plain. */
export const whiteAt = (h: number, line: number, fallen = 0) =>
  Math.min(1, Math.max(0, (h - line) / SNOW_DEEP, fallen / 22));

export interface Peak {
  x: number;
  y: number;
  /** Steps of height above the station. */
  gain: number;
}
/** The summit a cable car would go to from a plot of `n` cells, or null when nothing high enough stands around. */
export function peakOf(height: ArrayLike<number>, x: number, y: number, n: number): Peak | null {
  const X = x + (n - 1) / 2,
    Y = y + (n - 1) / 2,
    base = height[y * MAP + x];
  let best: Peak | null = null,
    top = -1e9;
  for (let b = Math.floor(Y - SKI.reach); b <= Y + SKI.reach; b++)
    for (let a = Math.floor(X - SKI.reach); a <= X + SKI.reach; a++) {
      if (!inMap(a, b)) continue;
      const gain = height[b * MAP + a] - base,
        d = Math.hypot(a - X, b - Y);
      if (gain < SKI.gain || d < SKI.near || d > SKI.reach) continue;
      // High, but not at the end of the world: every pylon costs.
      const score = gain - d * 0.32;
      if (score > top) {
        top = score;
        best = { x: a, y: b, gain };
      }
    }
  return best;
}
const AROUND = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
] as const;
/**
 * The run down from the summit to the edge of the plot, cell by cell. Skiers never climb, avoid cliffs, streets and
 * roofs, and a run that swings from side to side is worth more than a straight fall. Empty when there is no way down.
 */
export function runOf(
  height: ArrayLike<number>,
  busy: (i: number) => boolean,
  x: number,
  y: number,
  n: number,
  peak: Peak,
  /** Mountain streams: crossed over a bridge of snow, but only where there is no way round. */
  brook: ReadonlySet<number> = new Set(),
): number[] {
  const cost = new Map<number, number>(),
    back = new Map<number, number>(),
    from = peak.y * MAP + peak.x,
    X = x + (n - 1) / 2,
    Y = y + (n - 1) / 2,
    R = SKI.reach + 4,
    long = Math.hypot(peak.x - X, peak.y - Y) || 1,
    ux = (peak.x - X) / long,
    uy = (peak.y - Y) / long,
    beside = (a: number, b: number) => a >= x - 1 && a <= x + n && b >= y - 1 && b <= y + n,
    buckets: number[][] = [[from]];
  cost.set(from, 0);
  let end = -1;
  for (let k = 0; k < buckets.length && end < 0; k++)
    for (const i of buckets[k] ?? []) {
      if (cost.get(i)! < k) continue; // a better way was found since
      const a = i % MAP,
        b = Math.floor(i / MAP);
      if (beside(a, b)) {
        end = i;
        break;
      }
      for (const [u, v] of AROUND) {
        const p = a + u,
          q = b + v;
        if (!inMap(p, q) || Math.hypot(p - X, q - Y) > R) continue;
        const j = q * MAP + p;
        if (busy(j) && !beside(p, q)) continue;
        const fall = height[i] - height[j],
          c =
            cost.get(i)! +
            (u && v ? 1.42 : 1) +
            Math.max(0, -fall) * 12 +
            Math.max(0, fall - 2) * 2.5 +
            // Wide swings, always the same on the same mountain.
            (2 + Math.sin(p * 0.9 + q * 0.35) + Math.cos(q * 0.8 - p * 0.3)) * 1.3 +
            (brook.has(j) ? 14 : 0) +
            // Out from under the cable car.
            Math.max(0, 1.7 - Math.abs((p - X) * uy - (q - Y) * ux)) * 1.6;
        if (c >= (cost.get(j) ?? 1e9)) continue;
        cost.set(j, c);
        back.set(j, i);
        (buckets[Math.floor(c)] ??= []).push(j);
      }
    }
  const run: number[] = [];
  for (let i = end; i >= 0; i = i === from ? -1 : back.get(i)!) run.push(i);
  return run.reverse();
}
/** Ground a run takes once cut through the woods: its cells and those that touch them by a side. */
export function swath(run: readonly number[], busy: (i: number) => boolean = () => false): Set<number> {
  const out = new Set(run);
  for (const i of run)
    for (const [u, v] of AROUND.slice(0, 4)) {
      const x = (i % MAP) + u,
        y = Math.floor(i / MAP) + v;
      if (inMap(x, y) && !busy(y * MAP + x)) out.add(y * MAP + x);
    }
  return out;
}
/** Share of a run under snow, 0 to 1. Below a quarter, the lifts carry walkers. */
export const snowOn = (height: ArrayLike<number>, run: number[], line: number, fallen: number) =>
  run.length ? run.reduce((s, i) => s + whiteAt(height[i], line, fallen), 0) / run.length : 0;
export const SKIABLE = 0.25;
/** Why a resort cannot stand on this plot, '' when it can: the same words for the server and for the map. */
export function skiIssue(
  height: ArrayLike<number>,
  busy: (i: number) => boolean,
  x: number,
  y: number,
  n: number,
): string {
  const p = peakOf(height, x, y, n);
  if (!p) return `Il faut un sommet au moins ${SKI.gain} niveaux plus haut, à moins de ${SKI.reach} cases`;
  return runOf(height, busy, x, y, n, p).length ? '' : 'Aucune descente possible depuis ce sommet';
}
