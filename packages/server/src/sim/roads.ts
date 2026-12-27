import {
  CELLS,
  cx,
  cy,
  fair,
  idx,
  levelOver,
  MAP,
  nextNode,
  onResize,
  ROAD_CAPACITY,
  TICKS_PER_HOUR,
} from '@mandat/shared';
import type { World } from './world.ts';

/** Wear from which drivers avoid a street. Tracks are above it too. */
const POOR = 80,
  /** Added to a neighbour one can only reach against the traffic. */
  MARK = 1 << 24;
let D: number[] = [];
onResize(() => {
  D = [1, -1, MAP, -MAP];
});
/** Cost of crossing a cell: a street, an avenue, a motorway. Drivers go for the fastest way, not the shortest. */
const STEP = [0, 4, 3, 2],
  /** A dirt track, then a street full of potholes, are only taken by those who must. */
  ROUGH = 3,
  LANES = 12,
  /** Nobody drives up a motorway the wrong way, unless there is no other way at all. */
  WRONG = 11;
/**
 * Road network. Each destination has a travel-time field (Dijkstra with buckets), computed on demand and cached:
 * a thousand citizens heading to the same place cost a single traversal.
 *
 * Two levels: cell `i` on the ground, `CELLS + i` on a bridge or in a tunnel. The second one only exists once somebody
 * builds it. The rules for going from one cell to the next are those of shared/carriage.ts.
 */
export class RoadNet {
  version = 1;
  private fields = new Map<number, Uint16Array>();
  /**
   * The streets alone, numbered from 0: there are twenty times fewer of them than cells, and so are the fields.
   * `at`: number of a node, or -1. `node`: the way back. `link`: neighbours, four each. `cost`: time to leave, four each.
   */
  private at = new Int32Array(0);
  private node = new Int32Array(0);
  private link = new Int32Array(0);
  private cost = new Uint8Array(0);
  private gv = 0;
  /** Streets waiting to be left, by time. Written over from one field to the next: growing twelve lists each time costs more than the search. */
  private ring: number[][] = Array.from({ length: LANES }, () => []);
  private held = new Int32Array(LANES);
  private compV = 0;
  private upV = 0;
  private upper = false;
  /** Neighbours of every node, once some of them are bridges or motorways: -1 none, +MARK when driven backwards. */
  private to = new Int32Array(0);
  comp = new Int32Array(CELLS);
  edgeCells: number[] = [];
  private q = new Int32Array(CELLS * 2);
  /** Streets taken by a march or by a street party, and which ones those were. */
  private taken = new Set<number>();
  private crowds = 0;
  constructor(private w: World) {}
  /**
   * Nobody drives through a march or a street party: these streets are closed an hour before. Worked out from the marches alone,
   * so that a world reloaded in the middle of one sends its drivers the same way.
   */
  private closures() {
    const l = [...this.w.marches, ...this.w.gatherings.filter((g) => g.way.length)];
    let s = 0;
    for (const m of l) if (this.w.tick >= m.at - TICKS_PER_HOUR) s += m.id;
    if (s === this.crowds) return;
    this.crowds = s;
    this.taken.clear();
    for (const m of l) if (this.w.tick >= m.at - TICKS_PER_HOUR) for (const i of m.way) this.taken.add(i);
    this.gv = 0;
  }
  bump() {
    this.version++;
  }
  /** Is there anything but plain streets? */
  private raised() {
    if (this.upV !== this.version) {
      this.upV = this.version;
      const { road, span, flow } = this.w;
      this.upper = span.some((v) => v > 0) || flow.some((v) => v > 0);
      if (this.upper) {
        if (!this.to.length) this.to = new Int32Array(CELLS * 8);
        this.to.fill(-1);
        for (let n = 0; n < CELLS * 2; n++) {
          if (!(n < CELLS ? road[n] : span[n - CELLS])) continue;
          for (let k = 0; k < 4; k++) {
            const j = nextNode(this.w, n, k);
            if (j >= 0) this.to[n * 4 + k] = fair(this.w, n, j, k) ? j : j + MARK;
          }
        }
      }
    }
    return this.upper;
  }
  /** Neighbour in a direction, on the same level or at the foot of a slope. -1 when there is none. */
  private next(n: number, k: number): number {
    if (this.upper) {
      const j = this.to[n * 4 + k];
      return j >= MARK ? j - MARK : j;
    }
    const x = n % MAP;
    if ((k === 0 && x === MAP - 1) || (k === 1 && x === 0) || (k === 2 && n >= CELLS - MAP) || (k === 3 && n < MAP))
      return -1;
    return this.w.road[n + D[k]] ? n + D[k] : -1;
  }
  /** Time to leave `n` in direction `k`. */
  private step(n: number, k: number) {
    if ((this.upper && this.to[n * 4 + k] >= MARK) || this.taken.has(n)) return WRONG;
    return n >= CELLS
      ? STEP[levelOver(this.w.over[n - CELLS])]
      : STEP[this.w.road[n]] + this.w.crowd[n] + (this.w.surf[n] >= POOR ? ROUGH : 0);
  }
  /** Looks at the streets again. Nothing is computed twice when they have not really changed. */
  watch() {
    const { road, traffic, crowd } = this.w;
    let moved = false;
    for (let i = 0; i < CELLS; i++) {
      const r = road[i] ? traffic[i] / ROAD_CAPACITY[road[i]] : 0,
        // People change their ways when a street has clearly changed, not for a car more or less.
        k = crowd[i],
        v =
          r > 2 + (k === 4 ? -0.4 : 0.2)
            ? 4
            : r > 1.1 + (k >= 2 ? -0.2 : 0.2)
              ? 2
              : r > 0.65 + (k ? -0.15 : 0.1)
                ? 1
                : 0;
      if (v === k) continue;
      crowd[i] = v;
      moved = true;
    }
    if (moved) this.gv = 0;
  }
  /** Numbers the streets again after a change, and forgets every field. */
  private graph() {
    if (this.w.marches.length || this.w.gatherings.length || this.crowds) this.closures();
    if (this.gv === this.version) return;
    this.gv = this.version;
    this.fields.clear();
    const top = this.raised() ? CELLS * 2 : CELLS,
      { road, span } = this.w,
      list: number[] = [];
    if (this.at.length !== CELLS * 2) this.at = new Int32Array(CELLS * 2);
    this.at.fill(-1);
    for (let n = 0; n < top; n++)
      if (n < CELLS ? road[n] : span[n - CELLS]) {
        this.at[n] = list.length;
        list.push(n);
      }
    this.node = Int32Array.from(list);
    this.link = new Int32Array(list.length * 4);
    this.cost = new Uint8Array(list.length * 4);
    list.forEach((n, i) => {
      for (let k = 0; k < 4; k++) {
        const j = this.next(n, k);
        this.link[i * 4 + k] = j < 0 ? -1 : this.at[j];
        this.cost[i * 4 + k] = this.step(n, k);
      }
    });
  }

  /** Travel time from every street to this one, by number of street. */
  private field(dest: number): Uint16Array {
    let f = this.fields.get(dest);
    if (f) return f;
    if (this.fields.size > 1500) this.fields.delete(this.fields.keys().next().value!);
    const { link, cost, ring, held } = this;
    f = new Uint16Array(this.node.length).fill(65535);
    f[dest] = 0;
    ring[0][0] = dest;
    held[0] = 1;
    let left = 1;
    // Steps cost at most 11: twelve buckets, used in turn, are enough to keep the queue sorted.
    for (let d = 0; left; d++) {
      const at = d % LANES,
        l = ring[at];
      for (let e = 0; e < held[at]; e++) {
        const i = l[e];
        left--;
        if (f[i] !== d) continue;
        for (let k = 0; k < 4; k++) {
          const j = link[i * 4 + k];
          if (j < 0) continue;
          // Towards the destination: one leaves `j` the other way round.
          const n = d + cost[j * 4 + (k ^ 1)];
          if (f[j] > n) {
            f[j] = n;
            const to = n % LANES;
            ring[to][held[to]++] = j;
            left++;
          }
        }
      }
      held[at] = 0;
    }
    this.fields.set(dest, f);
    return f;
  }
  /**
   * Way by the streets and the viaducts, or null when nothing joins the two. Raised cells are `CELLS + i`.
   * `habit`: on a grid many ways take the same time. Everyone has theirs, and keeps to it.
   */
  drive(from: number, dest: number, habit = 0): number[] | null {
    this.graph();
    const { at, node, link, cost } = this,
      goal = dest < 0 ? -1 : at[dest];
    let i = from < 0 ? -1 : at[from],
      last = -1;
    if (goal < 0 || i < 0) return null;
    const f = this.field(goal);
    if (f[i] === 65535) return null;
    const r = [from];
    while (i !== goal) {
      const e = i * 4,
        here = f[i];
      // Some know every side street and turn before the others.
      if (habit & 4 && (node[i] * 31 + habit) % 7 === 0) last = -1;
      let n = last >= 0 ? link[e + last] : -1;
      // Prefers going straight on: more natural trips.
      if (n < 0 || f[n] + cost[e + last] !== here) {
        n = -1;
        for (let q = 0; q < 4; q++) {
          const k = (q + habit) & 3,
            j = link[e + k];
          if (j < 0 || f[j] + cost[e + k] !== here) continue;
          n = j;
          last = k;
          if (node[j] >= CELLS || this.w.road[node[j]] >= 2) break;
        }
      }
      if (n < 0) return null;
      r.push(node[n]);
      i = n;
    }
    return r;
  }
  /** The same way as plain cells, for whoever does not care about levels. */
  path(from: number, dest: number): number[] | null {
    const p = this.drive(from, dest);
    return p && this.upper ? p.map((i) => i % CELLS) : p;
  }
  /** Connected components of the network: power and water follow roads. */
  components() {
    if (this.compV === this.version) return this.comp;
    this.compV = this.version;
    this.comp.fill(0);
    this.edgeCells = [];
    const high = this.raised() ? new Uint8Array(CELLS) : null,
      road = this.w.road,
      q = this.q;
    let c = 0;
    for (let s = 0; s < CELLS; s++) {
      if (!road[s]) continue;
      const x = cx(s),
        y = cy(s);
      if (x === 0 || y === 0 || x === MAP - 1 || y === MAP - 1) this.edgeCells.push(s);
      if (this.comp[s]) continue;
      c++;
      let a = 0,
        b = 0;
      q[b++] = s;
      this.comp[s] = c;
      while (a < b) {
        const i = q[a++];
        for (let k = 0; k < 4; k++) {
          const j = this.next(i, k);
          if (j < 0) continue;
          if (j >= CELLS) {
            if (high![j - CELLS]) continue;
            high![j - CELLS] = 1;
          } else {
            if (this.comp[j]) continue;
            this.comp[j] = c;
          }
          q[b++] = j;
        }
      }
    }
    return this.comp;
  }
  /** Can one drive from one of these cells to the other? */
  joined(a: number, b: number): boolean {
    this.components();
    return this.comp[a] === this.comp[b];
  }
  /** Closest map exit connected to this cell, or -1. */
  exitFor(cell: number): number {
    this.components();
    const c = this.comp[cell];
    let best = -1,
      bd = 1e9;
    for (const e of this.edgeCells)
      if (this.comp[e] === c) {
        const d = Math.abs(cx(e) - cx(cell)) + Math.abs(cy(e) - cy(cell));
        if (d < bd) {
          bd = d;
          best = e;
        }
      }
    return best;
  }
  static corners(p: number[]): number[] {
    if (p.length < 3) return p;
    const r = [p[0]];
    for (let i = 1; i < p.length - 1; i++) if (p[i] - p[i - 1] !== p[i + 1] - p[i]) r.push(p[i]);
    r.push(p[p.length - 1]);
    return r;
  }
}
export { idx };
