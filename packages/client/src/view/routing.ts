/** Help for whoever draws a bus or tram line: the streets it will follow, who lives nearby, what it will cost. */
import { type BType, BUILDINGS, CELLS, cx, cy, idx, inMap, MAP, pointAt, ROUTES, type RouteKind } from '@mandat/shared';
import { S } from '../state.ts';

const STEP = [0, 4, 3, 2],
  D = [1, -1, MAP, -MAP];
/** Quickest way between two cells of road. Same costs as the server, which has the last word. */
export function way(from: number, to: number): number[] | null {
  if (!S.road[from] || !S.road[to]) return null;
  const cost = new Uint16Array(CELLS).fill(65535),
    prev = new Int32Array(CELLS).fill(-1),
    ring: number[][] = [[from], [], [], [], []];
  cost[from] = 0;
  let left = 1;
  for (let d = 0; left; d++) {
    const l = ring[d % 5];
    for (const i of l) {
      left--;
      if (cost[i] !== d) continue;
      if (i === to) {
        const r = [to];
        for (let k = to; k !== from; ) r.push((k = prev[k]));
        return r.reverse();
      }
      for (let k = 0; k < 4; k++) {
        const j = i + D[k];
        if (j < 0 || j >= CELLS || (k < 2 && cy(j) !== cy(i)) || !S.road[j]) continue;
        const n = d + STEP[S.road[j]];
        if (n >= cost[j]) continue;
        cost[j] = n;
        prev[j] = i;
        ring[n % 5].push(j);
        left++;
      }
    }
    l.length = 0;
  }
  return null;
}
/** Every cell of a line sent as a list of corners. */
export function cellsOf(p: number[]): number[] {
  const l: number[] = [];
  let len = 0;
  for (let k = 1; k < p.length; k++) len += Math.abs(cx(p[k]) - cx(p[k - 1])) + Math.abs(cy(p[k]) - cy(p[k - 1]));
  for (let d = 0; d <= len; d++) {
    const q = pointAt(p, d),
      i = idx(Math.round(q.x), Math.round(q.y));
    if (l[l.length - 1] !== i) l.push(i);
  }
  return l;
}
/** Closest cell of street under a finger, one cell around at most. */
export function kerb(i: number): number {
  if (S.road[i] === 1 || S.road[i] === 2) return i;
  for (const d of [1, -1, MAP, -MAP, MAP + 1, MAP - 1, -MAP + 1, -MAP - 1]) {
    const j = i + d;
    if (j >= 0 && j < CELLS && Math.abs(cx(j) - cx(i)) < 2 && (S.road[j] === 1 || S.road[j] === 2)) return j;
  }
  return -1;
}
export interface Sketch {
  path: number[];
  /** Cells within walking distance of a stop. */
  near: Set<number>;
  homes: number;
  jobs: number;
  cost: number;
  why: string;
}
/** What the line being drawn is worth, with the stop under the pointer if there is one. */
export function sketch(k: RouteKind, stops: number[], id: number): Sketch {
  const R = ROUTES[k],
    s: Sketch = { path: [], near: new Set(), homes: 0, jobs: 0, cost: 0, why: '' },
    old = S.cities.flatMap((c) => c.routes).find((r) => r.id === id),
    rails = new Set(S.lines.filter((l) => l.k === 'tram' && l.a === S.me?.city).flatMap((l) => cellsOf(l.p)));
  for (let n = 1; n < stops.length; n++) {
    const p = way(stops[n - 1], stops[n]);
    if (!p) s.why = 'Aucune rue ne relie ces arrêts';
    else s.path.push(...(s.path.length ? p.slice(1) : p));
  }
  if (k === 'tram' && s.path.some((i) => S.road[i] === 3)) s.why = 'Un tramway ne roule pas sur l’autoroute';
  const seen = new Set<number>();
  for (const i of stops)
    for (let y = -R.walk; y <= R.walk; y++)
      for (let x = -R.walk; x <= R.walk; x++) {
        if (Math.abs(x) + Math.abs(y) > R.walk || !inMap(cx(i) + x, cy(i) + y)) continue;
        const j = i + y * MAP + x,
          b = S.at[j] && !seen.has(S.at[j]) ? S.buildings.get(S.at[j]) : null;
        s.near.add(j);
        if (!b) continue;
        seen.add(b.id);
        if (b.type === 'res') s.homes += BUILDINGS.res.cap[b.lv - 1];
        else if (b.st !== 2) {
          const l = BUILDINGS[b.type as BType].jobs;
          s.jobs += l[Math.min(b.lv, l.length) - 1] ?? 0;
        }
      }
  s.cost =
    stops.filter((i) => !old?.stops.includes(i)).length * R.stop +
    new Set(s.path.filter((i) => !rails.has(i))).size * R.cell;
  return s;
}
