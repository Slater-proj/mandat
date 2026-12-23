/** Utility networks: which cells are joined by a cable, a water main or a gas pipe, with or without a road above. */
import { ALL_NETS, BUILDINGS, CELLS, idx, inMap, MAP, NET_KEYS, NETS, type Net } from '@mandat/shared';
import type { Building, World } from './world.ts';

/** Plants watched from afar: a cable or a pipe is all they need, so they may stand on a hilltop or an islet. */
const REMOTE = new Set<Building['type']>(['wind', 'solar', 'water', 'hydro']);
export const remote = (b: Building) => REMOTE.has(b.type);

export class Grid {
  private version = 1;
  private built = 0;
  private comp = Object.fromEntries(NET_KEYS.map((k) => [k, new Int32Array(CELLS)])) as Record<Net, Int32Array>;
  private queue = new Int32Array(CELLS);
  constructor(private w: World) {}
  bump() {
    this.version++;
  }
  /** Connected component of each cell for a utility, 0 where there is none. */
  of(k: Net): Int32Array {
    if (this.built !== this.version) {
      this.built = this.version;
      for (const n of NET_KEYS) this.flood(this.comp[n], NETS[n].bit);
    }
    return this.comp[k];
  }
  private flood(comp: Int32Array, bit: number) {
    const net = this.w.net,
      q = this.queue;
    comp.fill(0);
    let c = 0;
    for (let s = 0; s < CELLS; s++) {
      if (comp[s] || !(net[s] & bit)) continue;
      comp[s] = ++c;
      let a = 0,
        b = 1;
      q[0] = s;
      while (a < b) {
        const i = q[a++],
          x = i % MAP;
        for (const j of [x < MAP - 1 ? i + 1 : -1, x ? i - 1 : -1, i + MAP, i - MAP])
          if (j >= 0 && j < CELLS && net[j] & bit && !comp[j]) {
            comp[j] = c;
            q[b++] = j;
          }
      }
    }
  }
  /** Network a building is plugged into: under its street first, then anything touching its plot. 0 if none. */
  tap(b: Building, k: Net): number {
    const comp = this.of(k);
    if (b.road >= 0 && comp[b.road]) return comp[b.road];
    const n = BUILDINGS[b.type].size;
    for (let y = -1; y <= n; y++)
      for (let x = -1; x <= n; x++) {
        // Corners do not touch.
        if ((x < 0 || x === n) && (y < 0 || y === n)) continue;
        if (inMap(b.x + x, b.y + y) && comp[idx(b.x + x, b.y + y)]) return comp[idx(b.x + x, b.y + y)];
      }
    return 0;
  }
}
/** Is a road missing one of the utilities it came with? */
export const cut = (w: World, i: number) => w.road[i] > 0 && w.net[i] !== ALL_NETS;
