/**
 * People who stop to look: at a fire, at a crash, at a tower about to come down. They stand on the pavements around it,
 * the first come in the front row, all of them turned to it, and behind the barriers when there are charges in the walls.
 * The server says who is there (see onlookers.ts there); this file finds each of them a place where one can really stand.
 */
import { cx, cy, HIGHWAY, idx, inMap, KEEP_OFF, type SightDTO, TICKS_PER_HOUR, WATER } from '@mandat/shared';
import { now, S } from '../state.ts';
import type { Deed } from './crowd.ts';
import type { Fair } from './fair.ts';
import { hash } from './gaits.ts';
import { ACROSS } from './kerb.ts';

export type Stand = [x: number, z: number, a: number];
/** Room for one person along the pavement, and how many rows of streets around are used. */
const ROOM = 0.075,
  DEEP = 3.2;
/** Cells of street closed for a blast: those that touch the walls, or nearly. */
export function shutBy(s: SightDTO): number[] {
  const l: number[] = [],
    R = s.r + KEEP_OFF;
  for (let y = Math.floor(s.y - R); y <= s.y + R; y++)
    for (let x = Math.floor(s.x - R); x <= s.x + R; x++)
      if (inMap(x, y) && S.road[idx(x, y)] && Math.max(Math.abs(x + 0.5 - s.x), Math.abs(y + 0.5 - s.y)) < R)
        l.push(idx(x, y));
  return l;
}
/** Is the street of this blast closed at this moment? */
export const shutNow = (s: SightDTO, t: number) =>
  s.k === 'charges' && t > s.at - TICKS_PER_HOUR && t < s.at + TICKS_PER_HOUR / 3;
/** Nothing built between here and there. */
function clear(x: number, z: number, s: SightDTO): boolean {
  const d = Math.hypot(s.x - x, s.y - z),
    n = Math.ceil(d / 0.3);
  for (let i = 1; i < n; i++) {
    const [u, v] = [x + ((s.x - x) * i) / n, z + ((s.y - z) * i) / n];
    if (Math.max(Math.abs(u - s.x), Math.abs(v - s.y)) <= s.r) return true;
    if (inMap(Math.floor(u), Math.floor(v)) && S.at[idx(Math.floor(u), Math.floor(v))]) return false;
  }
  return true;
}
/** Every place around where one can stand and see, the best first. */
export function stands(s: SightDTO): Stand[] {
  const off = s.r + (s.k === 'charges' ? KEEP_OFF + 0.1 : s.k === 'fire' ? 0.5 : 0.7),
    far = off + DEEP,
    l: [number, number, number, number][] = [],
    put = (x: number, z: number, more: number) => {
      const d = Math.max(Math.abs(x - s.x), Math.abs(z - s.y));
      if (d < off || d > far || !clear(x, z, s)) return;
      l.push([x, z, Math.atan2(s.x - x, s.y - z), d + more + hash(x * 13.1 + z * 7.7) * 0.35]);
    };
  for (let y = Math.floor(s.y - far); y <= s.y + far; y++)
    for (let x = Math.floor(s.x - far); x <= s.x + far; x++) {
      if (!inMap(x, y)) continue;
      const i = idx(x, y),
        road = S.road[i];
      if (S.at[i] || S.rail[i] || S.span[i] || S.wall[i]) continue;
      if (road) {
        if (road >= HIGHWAY) continue;
        const h = [x - 1, x + 1].some((u) => inMap(u, y) && S.road[idx(u, y)]),
          v = [y - 1, y + 1].some((u) => inMap(x, u) && S.road[idx(x, u)]);
        // Nobody stands in the middle of a crossing.
        if (h === v) continue;
        for (let u = ROOM; u < 1; u += ROOM)
          for (const side of [-1, 1])
            for (const row of [0, 0.045]) {
              const w = 0.5 + side * (ACROSS.walk + row);
              h ? put(x + u, y + w, row) : put(x + w, y + u, row);
            }
      } else if (S.h[i] >= WATER && !S.tree[i])
        for (let u = 0.12; u < 1; u += 0.17) for (let w = 0.12; w < 1; w += 0.17) put(x + u, y + w, 0.5);
    }
  return l.sort((p, q) => p[3] - q[3]).map(([x, z, a]) => [x, z, a]);
}
const known = new Map<number, Stand[]>();
/** Barriers across every street that leads to the foot of the building. */
function barriers(f: Fair, s: SightDTO) {
  const shut = new Set(shutBy(s));
  for (const i of shut)
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const [x, y] = [cx(i) + dx, cy(i) + dy];
      if (!inMap(x, y) || !S.road[idx(x, y)] || shut.has(idx(x, y))) continue;
      for (const side of [-0.19, 0, 0.19]) {
        const [X, Z] = [cx(i) + 0.5 + dx * 0.44 + dy * side, cy(i) + 0.5 + dy * 0.44 + dx * side];
        f.put('fence', X, f.v.yRoad(X, Z), Z, Math.atan2(dx, dy));
      }
    }
}
/** Draws the crowd of one of these. `t`: seconds of the picture, that stop with the game. */
export function gape(f: Fair, s: SightDTO, t: number) {
  const v = f.v,
    tick = now();
  if (shutNow(s, tick)) barriers(f, s);
  if (!s.w.length || v.zoom > 60) return;
  let l = known.get(s.i);
  if (!l) {
    if (known.size > 20) known.clear();
    known.set(s.i, (l = stands(s)));
  }
  const fell = s.k === 'charges' && tick >= s.at;
  s.w.forEach((id, i) => {
    const p = l[i];
    if (!p || S.trips.has(id)) return;
    const r = hash(id * 5.3 + Math.floor(t / 6 + hash(id))),
      act: Deed = fell && r < 0.6 ? 'cheer' : r < 0.3 ? 'talk' : r < 0.55 ? 'hear' : 'idle';
    v.walker(id, p[0], v.yRoad(p[0], p[1]) - 0.012, p[1], p[2] + (act === 'talk' ? (r - 0.15) * 3 : 0), act);
  });
}
