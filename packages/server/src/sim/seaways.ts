/**
 * Where ships sail. A hull of sixty metres keeps to deep water, far from the shore, and passes under a low bridge only
 * when there is no other way. From a quay it leaves from its own berth; a port of an older game has none.
 */
import { berth, CELLS, cx, cy, idx, inMap, isHarbour, offQuay, type Side } from '@mandat/shared';
import type { Building, World } from './world.ts';

const EIGHT = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;
/** Cells between a ship and the shore from which it no longer cares. */
const ROOM = 6;
const BRIDGE = 60;

/** Has it a quay, and on which side? See harbour.ts. */
export const quaySide = (b: Building): Side | -1 =>
  isHarbour(b.type, b.n) && b.look > 0 ? (((b.look - 1) & 3) as Side) : -1;
/** Cells of water from which one goes aboard: the berth of a quay, or whatever water touches an old port. */
export function moorings(w: World, b: Building, ferry: boolean): number[] {
  const side = quaySide(b);
  if (side >= 0) {
    const i = offQuay(b, side as Side, berth(b.n, ferry));
    if (i >= 0 && w.isWater(i)) return [i];
  }
  const l: number[] = [];
  for (let y = -1; y <= b.n; y++)
    for (let x = -1; x <= b.n; x++) {
      if (x >= 0 && y >= 0 && x < b.n && y < b.n) continue;
      if (inMap(b.x + x, b.y + y) && w.isWater(idx(b.x + x, b.y + y))) l.push(idx(b.x + x, b.y + y));
    }
  return l;
}
/** How far each cell of water is from the shore, up to ROOM. 0 on land. */
function offing(w: World): Uint8Array {
  const far = new Uint8Array(CELLS);
  for (let i = 0; i < CELLS; i++) if (w.isWater(i)) far[i] = ROOM;
  for (let d = 0; d < ROOM; d++)
    for (let i = 0; i < CELLS; i++) {
      if (far[i] !== ROOM) continue;
      for (const [a, b] of EIGHT)
        if (inMap(cx(i) + a, cy(i) + b) && far[i + a + b * (idx(0, 1) - idx(0, 0))] === d) {
          far[i] = d + 1;
          break;
        }
    }
  return far;
}
const charts = new WeakMap<World, { key: string; far: Uint8Array; ways: Map<string, number[]> }>();
/** The chart of these waters, drawn again when a shore or a bridge moved. */
function chart(w: World) {
  const key = `${w.landVersion}/${w.roads.version}`,
    old = charts.get(w);
  if (old?.key === key) return old;
  const fresh = { key, far: offing(w), ways: new Map<string, number[]>() };
  charts.set(w, fresh);
  return fresh;
}
/** The way by sea from a port to another, or to the edge of the map: cells one after the other, empty without any. */
export function seaway(w: World, a: Building, b: Building | null, ferry: boolean): number[] {
  const c = chart(w),
    id = `${a.id}-${b?.id ?? ''}-${+ferry}`,
    known = c.ways.get(id);
  if (known) return known;
  const from = moorings(w, a, ferry),
    to = b ? new Set(moorings(w, b, ferry)) : null,
    at = (i: number) =>
      to ? to.has(i) : cx(i) === 0 || cy(i) === 0 || cx(i) === cx(CELLS - 1) || cy(i) === cx(CELLS - 1),
    dist = new Float64Array(CELLS).fill(1e9),
    prev = new Int32Array(CELLS).fill(-1),
    B: number[][] = [[...from]];
  let path: number[] = [];
  for (const i of from) dist[i] = 0;
  search: for (let d = 0; d < B.length; d++)
    for (const i of B[d] ?? []) {
      if (dist[i] < d) continue;
      if (at(i)) {
        for (let k = i; k >= 0; k = prev[k]) path.push(k);
        path = path.reverse();
        break search;
      }
      for (const [x, y] of EIGHT) {
        if (!inMap(cx(i) + x, cy(i) + y)) continue;
        const j = idx(cx(i) + x, cy(i) + y);
        if (!c.far[j]) continue;
        // Tenths of a cell; a hull never squeezes between two corners of land.
        if (x && y && (!c.far[idx(cx(i) + x, cy(i))] || !c.far[idx(cx(i), cy(i) + y)])) continue;
        const k =
          d + (x && y ? 14 : 10) + [0, 60, 24, 12, 6, 2, 0][c.far[j]] + (w.road[j] || w.rail[j] ? BRIDGE * 10 : 0);
        if (k >= dist[j]) continue;
        dist[j] = k;
        prev[j] = i;
        B[k] ??= [];
        B[k].push(j);
      }
    }
  c.ways.set(id, path);
  return path;
}
