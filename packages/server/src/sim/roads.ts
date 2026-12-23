import { CELLS, cx, cy, idx, MAP, onResize } from '@mandat/shared';
import type { World } from './world.ts';

let D: number[] = [];
onResize(() => {
  D = [1, -1, MAP, -MAP];
});
/** Cost of crossing a cell: a street, an avenue, a motorway. Drivers go for the fastest way, not the shortest. */
const STEP = [0, 4, 3, 2];
/**
 * Road network. Each destination has a travel-time field (Dijkstra with buckets), computed on demand and cached:
 * a thousand citizens heading to the same place cost a single traversal.
 */
export class RoadNet {
  version = 1;
  private fields = new Map<number, Uint16Array>();
  private fv = 0;
  private compV = 0;
  comp = new Int32Array(CELLS);
  edgeCells: number[] = [];
  private q = new Int32Array(CELLS);
  constructor(private w: World) {}
  bump() {
    this.version++;
  }
  private near(i: number, k: number) {
    const x = i % MAP;
    return !(
      (k === 0 && x === MAP - 1) ||
      (k === 1 && x === 0) ||
      (k === 2 && i >= CELLS - MAP) ||
      (k === 3 && i < MAP)
    );
  }

  field(dest: number): Uint16Array {
    if (this.fv !== this.version) {
      this.fields.clear();
      this.fv = this.version;
    }
    let f = this.fields.get(dest);
    if (f) return f;
    if (this.fields.size > 700) this.fields.delete(this.fields.keys().next().value!);
    f = new Uint16Array(CELLS).fill(65535);
    const road = this.w.road,
      ring: number[][] = [[], [], [], [], []];
    let left = 0;
    if (road[dest]) {
      f[dest] = 0;
      ring[0].push(dest);
      left = 1;
    }
    // Steps cost at most 4: five buckets, used in turn, are enough to keep the queue sorted.
    for (let d = 0; left; d++) {
      const l = ring[d % 5];
      for (const i of l) {
        left--;
        if (f[i] !== d) continue;
        for (let k = 0; k < 4; k++) {
          if (!this.near(i, k)) continue;
          const j = i + D[k],
            n = d + STEP[road[j]];
          if (road[j] && f[j] > n) {
            f[j] = n;
            ring[n % 5].push(j);
            left++;
          }
        }
      }
      l.length = 0;
    }
    this.fields.set(dest, f);
    return f;
  }
  /** Cell-by-cell path, or null if both points are not connected. */
  path(from: number, dest: number): number[] | null {
    const f = this.field(dest);
    if (from < 0 || f[from] === 65535) return null;
    const r = [from];
    let i = from,
      last = -1;
    const next = (n: number) => f[n] + STEP[this.w.road[i]] === f[i];
    while (i !== dest) {
      let n = -1,
        nk = 0;
      // Prefers going straight on: more natural trips.
      if (last >= 0 && this.near(i, last) && next(i + D[last])) {
        n = i + D[last];
        nk = last;
      } else
        for (let k = 0; k < 4; k++)
          if (this.near(i, k) && next(i + D[k])) {
            n = i + D[k];
            nk = k;
            if (this.w.road[n] >= 2) break;
          }
      if (n < 0) return null;
      r.push(n);
      last = nk;
      i = n;
    }
    return r;
  }
  /** Connected components of the network: power and water follow roads. */
  components() {
    if (this.compV === this.version) return this.comp;
    this.compV = this.version;
    this.comp.fill(0);
    this.edgeCells = [];
    let c = 0;
    const road = this.w.road,
      q = this.q;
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
        for (let k = 0; k < 4; k++)
          if (this.near(i, k)) {
            const j = i + D[k];
            if (road[j] && !this.comp[j]) {
              this.comp[j] = c;
              q[b++] = j;
            }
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
