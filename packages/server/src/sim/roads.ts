import { CELLS, cx, cy, idx, joined, MAP, onResize, ROAD_CAPACITY } from '@mandat/shared';
import type { World } from './world.ts';

let D: number[] = [];
onResize(() => {
  D = [1, -1, MAP, -MAP];
});
/** Cost of crossing a cell: a street, an avenue, a motorway. Drivers go for the fastest way, not the shortest. */
const STEP = [0, 4, 3, 2],
  LANES = 9;
/**
 * Road network. Each destination has a travel-time field (Dijkstra with buckets), computed on demand and cached:
 * a thousand citizens heading to the same place cost a single traversal.
 *
 * Two levels: cell `i` on the ground, `CELLS + i` on a viaduct. The upper one only exists once somebody builds it.
 */
export class RoadNet {
  version = 1;
  private fields = new Map<number, Uint16Array>();
  private fv = 0;
  private compV = 0;
  private upV = 0;
  private upper = false;
  comp = new Int32Array(CELLS);
  edgeCells: number[] = [];
  private q = new Int32Array(CELLS * 2);
  constructor(private w: World) {}
  bump() {
    this.version++;
  }
  /** Is there a viaduct anywhere? */
  private raised() {
    if (this.upV !== this.version) {
      this.upV = this.version;
      this.upper = this.w.span.some((v) => v > 0);
    }
    return this.upper;
  }
  /** Neighbour in a direction, on the same level or the other end of a slope. -1 when there is none. */
  private next(n: number, k: number): number {
    const up = n >= CELLS,
      i = up ? n - CELLS : n,
      x = i % MAP;
    if ((k === 0 && x === MAP - 1) || (k === 1 && x === 0) || (k === 2 && i >= CELLS - MAP) || (k === 3 && i < MAP))
      return -1;
    const j = i + D[k],
      { road, span } = this.w;
    if (!up) return road[j] ? j : this.upper && span[j] === 1 ? CELLS + j : -1;
    return joined(span[i], span[j]) ? CELLS + j : span[i] === 1 && road[j] ? j : -1;
  }
  private step(n: number) {
    return n >= CELLS ? STEP[3] : STEP[this.w.road[n]] + this.w.crowd[n];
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
    if (moved) this.fields.clear();
  }

  field(dest: number): Uint16Array {
    if (this.fv !== this.version) {
      this.fields.clear();
      this.fv = this.version;
    }
    let f = this.fields.get(dest);
    if (f) return f;
    if (this.fields.size > 700) this.fields.delete(this.fields.keys().next().value!);
    f = new Uint16Array(this.raised() ? CELLS * 2 : CELLS).fill(65535);
    const ring: number[][] = Array.from({ length: LANES }, () => []);
    let left = 0;
    if (this.w.road[dest]) {
      f[dest] = 0;
      ring[0].push(dest);
      left = 1;
    }
    // Steps cost at most 8: nine buckets, used in turn, are enough to keep the queue sorted.
    for (let d = 0; left; d++) {
      const l = ring[d % LANES];
      for (const i of l) {
        left--;
        if (f[i] !== d) continue;
        for (let k = 0; k < 4; k++) {
          const j = this.next(i, k);
          if (j < 0) continue;
          const n = d + this.step(j);
          if (f[j] > n) {
            f[j] = n;
            ring[n % LANES].push(j);
            left++;
          }
        }
      }
      l.length = 0;
    }
    this.fields.set(dest, f);
    return f;
  }
  /**
   * Way by the streets and the viaducts, or null when nothing joins the two. Raised cells are `CELLS + i`.
   * `habit`: on a grid many ways take the same time. Everyone has theirs, and keeps to it.
   */
  drive(from: number, dest: number, habit = 0): number[] | null {
    const f = this.field(dest);
    if (from < 0 || f[from] === 65535) return null;
    const r = [from];
    let i = from,
      last = -1;
    const good = (n: number) => n >= 0 && f[n] + this.step(i) === f[i];
    while (i !== dest) {
      // Some know every side street and turn before the others.
      if (habit & 4 && (i * 31 + habit) % 7 === 0) last = -1;
      let n = last >= 0 ? this.next(i, last) : -1,
        nk = last;
      // Prefers going straight on: more natural trips.
      if (!good(n)) {
        n = -1;
        for (let q = 0; q < 4; q++) {
          const k = (q + habit) & 3,
            j = this.next(i, k);
          if (!good(j)) continue;
          n = j;
          nk = k;
          if (j >= CELLS || this.w.road[j] >= 2) break;
        }
      }
      if (n < 0) return null;
      r.push(n);
      last = nk;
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
