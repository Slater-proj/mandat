/** Help for whoever draws a bus or tram line: the streets it will follow, who lives nearby, what it will cost. */
import {
  type BType,
  BUILDINGS,
  CELLS,
  cx,
  cy,
  idx,
  inMap,
  MAP,
  metroIssue,
  pointAt,
  ROUTES,
  type RouteKind,
  tube,
} from '@mandat/shared';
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
/** Centre line of a road still on paper: the same averaging as the drawing of real streets, four points per cell. */
export function smooth(l: number[]): [number, number][] {
  const r: [number, number][] = [],
    n = l.length - 1,
    // Alone, a square corner stays short. In a staircase the window opens.
    turns = (k: number) => k > 0 && k < n && cx(l[k - 1]) !== cx(l[k + 1]) && cy(l[k - 1]) !== cy(l[k + 1]),
    wide = l.map((_, k) => (turns(k) && (turns(k - 1) || turns(k + 1) || turns(k - 2) || turns(k + 2)) ? 4 : 0.7)),
    at = (d: number): [number, number] => {
      // Past its ends the line goes straight on.
      const k = Math.max(0, Math.min(n - 1, Math.floor(d))),
        f = d - k;
      return [cx(l[k]) + 0.5 + (cx(l[k + 1]) - cx(l[k])) * f, cy(l[k]) + 0.5 + (cy(l[k + 1]) - cy(l[k])) * f];
    };
  for (let q = 0; q <= n * 4; q++) {
    const d = q / 4;
    let w = 0,
      s = 0;
    // The window itself opens and closes gently.
    for (let k = Math.max(0, Math.ceil(d - 2.5)); k <= Math.min(n, d + 2.5); k++) {
      w += wide[k] * (3 - Math.abs(k - d));
      s += 3 - Math.abs(k - d);
    }
    w /= s;
    let x = 0,
      y = 0;
    for (let k = -8; k <= 8; k++) {
      const [a, b] = at(d + (k / 8) * w);
      x += a / 17;
      y += b / 17;
    }
    r.push([x, y]);
  }
  return r;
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
/**
 * Where a road really starts or ends for a hand that aims at `i`: on the street right beside it rather than a cell away,
 * and on the street in front of a building rather than on its roof.
 */
export function snap(i: number, on: ArrayLike<number> = S.road): number {
  if (i < 0 || on[i]) return i;
  const inside = S.at[i] > 0,
    R = inside ? 5 : 1;
  let best = i,
    top = 99;
  for (let y = -R; y <= R; y++)
    for (let x = -R; x <= R; x++) {
      const [a, b] = [cx(i) + x, cy(i) + y];
      if (!inMap(a, b)) continue;
      const j = idx(a, b),
        // Beside a street only a direct neighbour attracts; from a roof, whatever is free will do, a street first.
        d = Math.hypot(x, y) + (on[j] ? 0 : inside && !S.at[j] ? 1.5 : 99);
      if (d < top && (inside || Math.abs(x) + Math.abs(y) < 2)) {
        top = d;
        best = j;
      }
    }
  return top < 50 ? best : i;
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
/** A new stop: at the end, or between two others when one points at the line that already joins them. */
export function insert(stops: number[], i: number, s: Sketch): number[] {
  const at = s.path.indexOf(i);
  if (at <= 0 || at >= s.path.length - 1) return [...stops, i];
  let n = s.legs.length;
  while (n > 1 && s.legs[n - 1] > at) n--;
  return [...stops.slice(0, n), i, ...stops.slice(n)];
}
export interface Sketch {
  path: number[];
  /** Cells within walking distance of a stop. */
  /** Where each stretch between two stops starts in `path`. */
  legs: number[];
  near: Set<number>;
  homes: number;
  jobs: number;
  cost: number;
  why: string;
}
/** What the line being drawn is worth, with the stop under the pointer if there is one. */
export function sketch(k: RouteKind, stops: number[], id: number): Sketch {
  const R = ROUTES[k],
    s: Sketch = { path: [], legs: [], near: new Set(), homes: 0, jobs: 0, cost: 0, why: '' },
    old = S.cities.flatMap((c) => c.routes).find((r) => r.id === id),
    rails = new Set(
      S.lines
        .filter((l) => l.k === k && k !== 'bus' && l.a === S.me?.city)
        .flatMap((l) => (k === 'metro' ? tube(l.p) : cellsOf(l.p))),
    );
  if (k === 'metro') {
    s.path = tube(stops);
    s.why = metroIssue(stops);
  }
  for (let n = 1; n < stops.length; n++) {
    s.legs.push(k === 'metro' ? tube(stops.slice(0, n)).length - 1 : Math.max(0, s.path.length - 1));
    if (k === 'metro') continue;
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
