/**
 * Brooks live with what people do to the ground. Each keeps the bed it was born with; its course of today is worked out
 * from it. Fill the bed, or build on it, and the water rises behind the obstacle, spills over the lowest edge and runs
 * down to the nearest stream, lake or sea. Clear the way, and it takes its old bed again. A street stops nothing: the
 * water goes under it. No state but the first beds: the same ground always gives the same water.
 */
import { CELLS, cx, cy, idx, MAP, type PlaceDTO, WATER } from '@mandat/shared';
import { course } from './geography.ts';
import type { World } from './world.ts';

/** A bed as nature made it: a point for each cell, and the height of the ground there. */
export interface Rill {
  /** Rank in the places of the world. */
  n: number;
  line: number[];
  bed: number[];
  /** Course on the map of a region where nothing was ever dug, kept while the water runs elsewhere. */
  was?: number[];
}
/** Cells of street in a row that a brook can go under. Any longer, and the street runs along the bed: the water moves. */
const UNDER = 4;
/** A lake of more cells than this would drown half a valley: the rest seeps away. */
const LAKE = 260;
const FLAT = new Float32Array(CELLS);

const cell = (x: number, y: number) =>
  idx(Math.min(MAP - 1, Math.max(0, Math.round(x))), Math.min(MAP - 1, Math.max(0, Math.round(y))));
/** The same line with no two points further apart than a cell. */
function dense(l: number[]): number[] {
  const out = l.slice(0, 2);
  for (let k = 2; k < l.length; k += 2) {
    const n = Math.max(1, Math.ceil(Math.hypot(l[k] - l[k - 2], l[k + 1] - l[k - 1])));
    for (let i = 1; i < n; i++)
      out.push(l[k - 2] + ((l[k] - l[k - 2]) * i) / n, l[k - 1] + ((l[k + 1] - l[k - 1]) * i) / n);
    // The point itself, untouched: that is where another stream ends.
    out.push(l[k], l[k + 1]);
  }
  return out;
}
const cells = (l: number[]) => Array.from({ length: l.length >> 1 }, (_, k) => cell(l[k * 2], l[k * 2 + 1]));
/** First beds of a region. */
export function beds(places: PlaceDTO[], height: ArrayLike<number>): Rill[] {
  return places.flatMap((p, n) => {
    if (!p.line || p.line.length < 4) return [];
    const line = dense(p.line);
    return [{ n, line, bed: cells(line).map((i) => height[i]) }];
  });
}

/** Rank of the first point the water cannot pass, or -1. `bed` is NaN where the water has already found a new way. */
function stopped(w: World, l: number[], bed: number[]): number {
  let low = 99,
    street = 0;
  for (let k = 0; k < l.length; k++) {
    const i = l[k],
      h = w.height[i];
    if (h < WATER) {
      // A pond on the way is crossed, and left at its own level.
      low = 99;
      street = 0;
      continue;
    }
    if (k && l[k] !== l[k - 1]) street = w.road[i] || w.rail[i] ? street + 1 : 0;
    if (k && bed[k] >= 0 && (w.at[i] || street > UNDER || (h > bed[k] && h > low)))
      return Math.max(1, street > UNDER ? k - UNDER : k);
    low = Math.min(low, h);
  }
  return -1;
}
/** Rounds the corners of a way that goes from cell to cell. Both ends stay where they are. */
function rounded(path: number[]): number[] {
  const at = (k: number) => path[Math.min(path.length - 1, Math.max(0, k))];
  return path.flatMap((_, k) => {
    const ends = !k || k === path.length - 1,
      mean = (f: (i: number) => number) => (ends ? f(at(k)) : (f(at(k - 1)) + f(at(k)) * 2 + f(at(k + 1))) / 4);
    return [Math.round(mean(cx) * 10) / 10, Math.round(mean(cy) * 10) / 10];
  });
}
/** Low ground around a cell that water fills when it rises to a step. */
function basin(w: World, from: number, level: number, not: ReadonlySet<number>): number[] {
  const lake = [from],
    seen = new Set(lake);
  for (let q = 0; q < lake.length && lake.length <= LAKE; q++)
    for (const d of [1, -1, MAP, -MAP]) {
      const j = lake[q] + d;
      if (j < 0 || j >= CELLS || Math.abs(cx(j) - cx(lake[q])) > 1 || seen.has(j) || not.has(j)) continue;
      if (w.height[j] >= level || w.height[j] < WATER || w.at[j] || w.wall[j]) continue;
      seen.add(j);
      lake.push(j);
    }
  return lake;
}
/** What stands in still water along a course: for each lake, its level then its cells. */
function lakes(w: World, l: number[], bed: number[]): number[][] {
  const out: number[][] = [],
    seen = new Set<number>();
  let level = 0;
  // From the mouth up: the highest ground still to come is what the water has to rise to.
  for (let k = l.length - 1; k >= 0; k--) {
    const i = l[k],
      h = w.height[i];
    if (h < WATER) {
      level = 0;
      continue;
    }
    // Along its first bed, unless somebody dug there, water has long worn its way through.
    if (h >= level || (h >= bed[k] && w.height[l[k + 1]] <= bed[k + 1])) {
      level = h;
      continue;
    }
    if (seen.has(i)) continue;
    // Too wide a basin never fills to the brim: the ground drinks the rest.
    let lake: number[] = [],
      brim = level + 1;
    do {
      brim--;
      lake = basin(w, i, brim, seen);
    } while (lake.length > LAKE && brim > h + 1);
    for (const j of lake) seen.add(j);
    if (lake.length > 1 && lake.length <= LAKE) out.push([brim, ...lake]);
  }
  return out;
}

const known = new WeakMap<World, string>();
/** Follows the works of the day. Cheap when nothing was built or dug since the last call. */
export function rills(w: World) {
  const key = `${w.landVersion}/${w.bVersion}/${w.roads.version}/${w.railVersion}`;
  if (known.get(w) === key) return;
  known.set(w, key);
  const first = new Map(w.rills.map((r) => [r.n, r])),
    // Water already on its way down, by cell, with the exact point others may join.
    runs = new Map<number, [number, number]>(),
    ground = Float32Array.from(w.height),
    keep = (i: number) => (w.at[i] || w.wall[i] ? 70 : w.road[i] || w.rail[i] ? 3 : 0);
  let moved: PlaceDTO | undefined;
  for (const r of w.rills) {
    const p = w.places[r.n];
    if (!p) continue;
    let line = r.line,
      bed = r.bed;
    const last = () => cell(line[line.length - 2], line[line.length - 1]);
    // The stream it used to join has gone elsewhere: the water goes on down the bed left dry.
    for (let hops = 0; hops < 8 && w.height[last()] >= WATER && !runs.has(last()); hops++) {
      const [x, y] = line.slice(-2);
      let host: Rill | undefined,
        from = -1;
      for (const o of first.values()) {
        if (o.n >= r.n) break;
        for (let k = 0; k + 2 < o.line.length && from < 0; k += 2)
          if (Math.hypot(o.line[k] - x, o.line[k + 1] - y) < 0.05) [host, from] = [o, k + 2];
        if (from >= 0) break;
      }
      if (!host) break;
      line = [...line, ...host.line.slice(from)];
      bed = [...bed, ...host.bed.slice(from / 2)];
    }
    const changed = () => {
      line = line.slice();
      bed = bed.slice();
    };
    // Another stream met on the way takes it from there.
    const cut = (from: number) => {
      const l = cells(line);
      for (let k = Math.max(4, from); k < l.length - 1; k++) {
        const met = runs.get(l[k]);
        if (!met) continue;
        changed();
        line.length = k * 2;
        line.push(...met);
        bed.length = k + 1;
        return;
      }
    };
    if (line !== r.line) cut(r.bed.length);
    for (let t = 0; t < 6; t++) {
      const l = cells(line),
        at = stopped(w, l, bed);
      if (at < 0) break;
      // Its own bed is good again past whatever lies in it.
      const after = new Map<number, number>();
      for (let k = l.length - 1; k > at + 1; k--) {
        if (w.at[l[k]] || (w.height[l[k]] > bed[k] && w.height[l[k]] >= w.height[l[at - 1]])) break;
        if (!w.road[l[k]] && !w.rail[l[k]]) after.set(l[k], k);
      }
      const path = course(
        FLAT,
        ground,
        l[at - 1],
        (i) => i !== l[at - 1] && (w.height[i] < WATER || runs.has(i) || after.has(i)),
        keep,
        900,
      );
      if (path.length < 2) {
        // No way out: it sinks into the ground where it stands.
        line = line.slice(0, at * 2);
        bed = bed.slice(0, at);
        break;
      }
      const end = path[path.length - 1],
        way = rounded(path),
        back = after.get(end),
        met = runs.get(end);
      if (met) way.splice(-2, 2, ...met);
      const rest = met || back === undefined ? [] : line.slice(back * 2 + 2),
        deep = met || back === undefined ? [] : bed.slice(back + 1);
      line = [...line.slice(0, at * 2 - 2), ...way, ...rest];
      bed = [...bed.slice(0, at - 1), ...cells(way).map(() => Number.NaN), ...deep];
    }
    const mine = cells(line);
    mine.forEach((i, k) => {
      if (w.height[i] >= WATER && !runs.has(i)) runs.set(i, [line[k * 2], line[k * 2 + 1]]);
    });
    const pools = lakes(w, mine, bed),
      now = line === r.line ? null : line.map((v) => Math.round(v * 100) / 100),
      was = r.was ? p.line : null;
    if (`${now}` === `${was}` && `${pools}` === `${p.pools ?? []}`) continue;
    if (now) {
      r.was ??= p.line;
      p.line = now;
    } else if (r.was) {
      p.line = r.was;
      delete r.was;
    }
    if (pools.length) p.pools = pools;
    else delete p.pools;
    for (const l of pools)
      for (const i of l.slice(1))
        if (w.tree[i] || w.zone[i]) {
          w.tree[i] = w.zone[i] = 0;
          w.touch(i);
        }
    moved ??= p;
  }
  if (!moved) return;
  w.placesVersion++;
  const c = w.cities.find((o) => o.founded && Math.hypot(o.x - moved.x, o.y - moved.y) < 40);
  if (c && w.tick > 1)
    w.say(c.id, 'weather', 'Un ruisseau a quitté son lit : l’eau s’est trouvé un autre chemin', {
      x: moved.x,
      y: moved.y,
    });
}
