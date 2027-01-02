/**
 * Where a building makes sense. A turbine wants a river, a lighthouse the open sea, an observatory a dark sky. Read by the
 * server, which refuses, and by the browser, which says so beforehand: the player and the other mayors obey the same land.
 */
import type { BType } from './catalog.ts';
import { cx, cy, idx, inMap, MAP, WATER } from './constants.ts';
import { cellsOf } from './headrace.ts';
import type { PlaceDTO } from './land.ts';

/** What one reads on the ground. `homes`: dwellings in a cell, for those who need the dark or the silence. */
export interface Terrain {
  places: readonly PlaceDTO[];
  height: ArrayLike<number>;
  home(i: number): boolean;
}
/** Buildings for which not every plot will do. */
export const PICKY: ReadonlySet<BType> = new Set<BType>(['hydro', 'lighthouse', 'riviera', 'farm', 'observatory']);

/** Cells of river a run-of-river plant needs along its walls. */
const BESIDE = 3;
/** Two plants on the same water keep this far apart, in cells: each needs a fall of its own. */
const APART = 12;
export interface Flow {
  /** Springs and brooks that feed the river above. */
  flow: number;
  /** Kilowatts in an ordinary season. */
  kw: number;
}
/** Cells where a river runs. Brooks can be led elsewhere; nobody builds in the bed of a river. */
export function riverbed(places: readonly PlaceDTO[], height: ArrayLike<number>): Set<number> {
  const out = new Set<number>();
  for (const p of places)
    if (p.k === 'river' && p.line) for (const i of cellsOf(p.line)) if (height[i] >= WATER) out.add(i);
  return out;
}
/** Why not. */
export const IN_BED = 'Le lit d’une rivière ne se bâtit pas : restez sur la rive';
/** The river that runs along a plot, or null: the sea and the ponds do not flow. */
export function riverRun(
  places: readonly PlaceDTO[],
  height: ArrayLike<number>,
  x: number,
  y: number,
  n: number,
): Flow | null {
  let best: Flow | null = null;
  for (const p of places) {
    if (p.k !== 'river' || !p.line) continue;
    let near = false;
    for (let k = 0; k + 1 < p.line.length && !near; k += 2)
      near = Math.abs(p.line[k] - x) < 9 + n && Math.abs(p.line[k + 1] - y) < 9 + n;
    if (!near) continue;
    const l = cellsOf(p.line),
      // At its mouth the water stands still; above, it runs.
      beside = l.filter(
        (i) => cx(i) >= x - 1 && cx(i) <= x + n && cy(i) >= y - 1 && cy(i) <= y + n && height[i] >= WATER - 1,
      ),
      within = (i: number) => cx(i) >= x && cx(i) < x + n && cy(i) >= y && cy(i) < y + n;
    // Beside the river, not in it: the water would go round, and leave the turbines dry.
    if (beside.length < BESIDE || beside.some(within)) continue;
    const above = new Set(l.slice(0, l.indexOf(beside[beside.length - 1]) + 1));
    let flow = 1;
    for (const o of places) {
      if (o === p || !o.line || o.line.length < 4) continue;
      const [a, b] = o.line.slice(-2).map((v) => Math.min(MAP - 1, Math.max(0, Math.round(v))));
      if (above.has(idx(a, b))) flow++;
    }
    const kw = Math.min(340, 200 + flow * 30);
    if (!best || kw > best.kw) best = { flow, kw };
  }
  return best;
}
/** Is there a stretch of water of at least `least` cells against this plot? */
function openWater(height: ArrayLike<number>, x: number, y: number, n: number, least: number): boolean {
  const seen = new Set<number>(),
    wet = (a: number, b: number) => inMap(a, b) && height[idx(a, b)] < WATER;
  for (let b = -1; b <= n; b++)
    for (let a = -1; a <= n; a++) {
      if (!wet(x + a, y + b) || seen.has(idx(x + a, y + b))) continue;
      const q = [idx(x + a, y + b)];
      seen.add(q[0]);
      for (let k = 0; k < q.length; k++) {
        if (q.length >= least) return true;
        for (const [u, v] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const [X, Y] = [cx(q[k]) + u, cy(q[k]) + v];
          if (!wet(X, Y) || seen.has(idx(X, Y))) continue;
          seen.add(idx(X, Y));
          q.push(idx(X, Y));
        }
      }
    }
  return false;
}
/** Height from which nothing ripens, in steps. */
const HIGH = 14;
/** How far the lamps of a house spoil the sky, in cells, and how many houses are too many. */
const GLARE = 5,
  LAMPS = 5;
/** Why this plot is wrong for that building, or ''. `same`: the other buildings of its kind. */
export function groundIssue(
  g: Terrain,
  t: BType,
  x: number,
  y: number,
  n: number,
  same: Iterable<{ x: number; y: number }> = [],
): string {
  switch (t) {
    case 'hydro':
      if (!riverRun(g.places, g.height, x, y, n))
        return 'Il faut longer une rivière : la mer et les étangs ne coulent pas';
      for (const o of same)
        if (Math.hypot(o.x - x, o.y - y) < APART) return 'Une autre centrale prend déjà l’eau de ce tronçon';
      return '';
    case 'lighthouse':
      return openWater(g.height, x, y, n, 150) ? '' : 'Un phare se dresse au bord de la mer';
    case 'riviera':
      return openWater(g.height, x, y, n, 80) ? '' : 'Il faut le rivage de la mer, ou d’un grand lac';
    case 'farm': {
      let sum = 0;
      for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) sum += g.height[idx(x + a, y + b)];
      return sum / (n * n) > HIGH ? 'Trop haut pour cultiver : il faut une plaine ou une vallée' : '';
    }
    case 'observatory': {
      const lit = new Set<number>();
      for (let b = -GLARE; b < n + GLARE; b++)
        for (let a = -GLARE; a < n + GLARE; a++)
          if (inMap(x + a, y + b) && g.home(idx(x + a, y + b))) lit.add(idx(x + a, y + b));
      return lit.size > LAMPS ? 'Trop de lumières autour : les étoiles se regardent à l’écart des logements' : '';
    }
    default:
      return '';
  }
}
