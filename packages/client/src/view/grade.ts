/**
 * Earthworks. Simulated relief is stepped; this computes the ground as a building site would leave it:
 *  - a road follows a gentle slope along its length and stays flat across, cutting or filling as needed;
 *  - a building rests on a platform level with the street of its front; a wall holds whatever is higher around it;
 *  - the platform of a harbour lies just above the water, and its street comes down to it; its quay is a sheer wall;
 *  - natural terrain meets both through an embankment three cells wide;
 *  - above water, the bridge deck is separate from the bed.
 * Pure function, in height steps, independent of rendering.
 */
import { CLING, frontOf, PLANED, rowBeside, type Side } from '@mandat/shared';

/** How much a bridge climbs from a cell to the next: one in twenty. */
const HUMP = 0.15;
export interface Graded {
  ground: Float32Array;
  deck: Float32Array;
  /** Level of the platform under each cell, NaN where nothing is built. */
  pads: Float32Array;
}
export function grade(...a: Parameters<typeof grading>): Graded {
  const g = grading(...a);
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
}
/** The same, in slices: it may be put down at every `yield`. */
export function* grading(
  h: ArrayLike<number>,
  road: ArrayLike<number>,
  at: ArrayLike<number>,
  size: number,
  water: number,
  /** Cells of street and track that share one level, such as those along a station. */
  flat: number[][] = [],
  /** Harbours, by the number they have in `at`. */
  quays: ReadonlySet<number> = new Set(),
  /** Streets alone, when `road` holds tracks too: nobody's front door is on a railway line. */
  street: ArrayLike<number> = road,
): Generator<void, Graded, void> {
  const n = size * size,
    u = new Float32Array(n),
    kind = new Uint8Array(n),
    roads: number[] = [],
    pads = new Map<number, number[]>(),
    D = [-1, 1, -size, size];
  const near = (i: number, k: number) =>
    (k === 0 ? i % size > 0 : k === 1 ? i % size < size - 1 : k === 2 ? i >= size : i < n - size) ? i + D[k] : -1;
  for (let i = 0; i < n; i++) {
    u[i] = h[i];
    if (road[i]) {
      kind[i] = h[i] < water ? 2 : 1;
      if (kind[i] === 2) u[i] = water + 0.8;
      roads.push(i);
    } else if (at[i]) {
      kind[i] = 3;
      const l = pads.get(at[i]);
      if (l) l.push(i);
      else pads.set(at[i], [i]);
    }
  }
  const pinned = new Uint8Array(n);
  for (const id of quays) {
    const l = pads.get(id);
    if (!l) continue;
    const wide = Math.round(Math.sqrt(l.length)),
      [x, y] = [l[0] % size, Math.floor(l[0] / size)],
      side = frontOf(street, x, y, wide, size);
    if (side < 0) continue;
    for (const i of rowBeside(x, y, wide, side as Side, size)) if (i >= 0 && kind[i] === 1) pinned[i] = 1;
  }
  // Long profile: each cell tends to the mean of its road neighbours, held back by the original relief.
  const own = roads.map((i) => u[i]);
  for (let t = 0; t < PLANED; t++) {
    if (t % 8 === 0) yield;
    for (let q = 0; q < roads.length; q++) {
      const r = t & 1 ? roads.length - 1 - q : q,
        i = roads[r];
      let s = 0,
        c = 0;
      for (let k = 0; k < 4; k++) {
        const j = near(i, k);
        if (j >= 0 && road[j]) {
          s += u[j];
          c++;
        }
      }
      if (c) u[i] = own[r] * CLING + (s / c) * (1 - CLING);
      if (kind[i] === 2) u[i] = Math.max(u[i], water + 0.6);
      if (pinned[i]) u[i] = water;
      if (q === roads.length - 1)
        for (const g of flat) {
          const m = g.reduce((a, j) => a + u[j], 0) / g.length;
          for (const j of g) u[j] = m;
        }
    }
  }
  yield;
  // A long bridge climbs a little towards its middle, and boats pass under.
  let shore = roads.filter((i) => kind[i] === 1);
  const far = new Uint8Array(n);
  for (const i of shore) far[i] = 1;
  for (let d = 1; shore.length; d++) {
    const next: number[] = [];
    for (const i of shore)
      for (let k = 0; k < 4; k++) {
        const j = near(i, k);
        if (j < 0 || kind[j] !== 2 || far[j]) continue;
        far[j] = 1;
        if (!pinned[j]) u[j] += Math.min(d - 1, 8) * HUMP;
        next.push(j);
      }
    shore = next;
  }
  const level = new Map<number, number>(),
    fronted = new Set<number>();
  for (const [id, l] of pads) {
    let s = 0,
      c = 0,
      g = 0;
    // Level with the street of its front, not with the one that climbs along its side.
    const wide = Math.round(Math.sqrt(l.length)),
      side = frontOf(street, l[0] % size, Math.floor(l[0] / size), wide, size),
      only = side < 0 ? -1 : [3, 1, 2, 0][side];
    for (const i of l) {
      g += h[i];
      for (let k = 0; k < 4; k++) {
        const j = near(i, k);
        if (j >= 0 && kind[j] === 1 && (only < 0 || (k === only && street[j]))) {
          s += u[j];
          c++;
        }
      }
    }
    g /= l.length;
    level.set(id, quays.has(id) ? water : c ? s / c : g);
    if (c || quays.has(id)) fronted.add(id);
  }
  // Those without a street settle with their neighbours; the others would leave their gate in the air.
  for (let t = 0; t < 4; t++)
    for (const [id, l] of pads) {
      if (fronted.has(id)) continue;
      let s = 0,
        c = 0;
      for (const i of l)
        for (let k = 0; k < 4; k++) {
          const j = near(i, k);
          if (j >= 0 && at[j] && at[j] !== id && kind[j] === 3) {
            s += level.get(at[j])!;
            c++;
          }
        }
      if (c) level.set(id, level.get(id)! * 0.75 + (s / c) * 0.25);
    }
  for (const [id, l] of pads) for (const i of l) u[i] = level.get(id)!;
  // Embankment: three rings of natural terrain, less and less reworked.
  let ring = new Set<number>();
  const seen = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (kind[i] === 1 || kind[i] === 3) seen[i] = 1;
  const grow = (from: Iterable<number>) => {
    const o = new Set<number>();
    for (const i of from)
      for (let k = 0; k < 4; k++) {
        const j = near(i, k);
        if (j >= 0 && !seen[j] && !kind[j] && h[j] >= water) {
          seen[j] = 1;
          o.add(j);
        }
      }
    return o;
  };
  yield;
  const urban: number[] = [];
  for (let i = 0; i < n; i++) if (seen[i]) urban.push(i);
  ring = grow(urban);
  const rings = [ring, grow(ring)];
  rings.push(grow(rings[1]));
  yield;
  for (let t = 0; t < 5; t++)
    rings.forEach((R, d) => {
      const w = [0.62, 0.42, 0.24][d];
      for (const i of R) {
        let s = 0,
          c = 0;
        for (let k = 0; k < 4; k++) {
          const j = near(i, k);
          if (j >= 0 && h[j] >= water && kind[j] !== 2) {
            s += u[j];
            c++;
          }
        }
        if (c) u[i] = h[i] * (1 - w) + (s / c) * w;
      }
    });
  yield;
  // From cells to corners: the road sets its level first, then the platform, then nature.
  const m = size + 1,
    ground = new Float32Array(m * m),
    deck = new Float32Array(m * m);
  for (let y = 0; y < m; y++)
    for (let x = 0; x < m; x++) {
      let rs = 0,
        rc = 0,
        land = 0,
        low = Number.POSITIVE_INFINITY,
        ns = 0,
        nc = 0,
        berth = false,
        bed = 0,
        wet = 0;
      for (let k = 0; k < 4; k++) {
        const X = x - (k & 1),
          Y = y - (k >> 1);
        if (X < 0 || Y < 0 || X >= size || Y >= size) continue;
        const i = Y * size + X,
          q = kind[i];
        if (q === 1 || q === 2) {
          rs += u[i];
          rc++;
          if (q === 1) land++;
        } else if (q === 3) {
          // Never through the floor of the lowest one: a wall holds the rest.
          low = Math.min(low, u[i]);
          berth ||= quays.has(at[i]);
        } else if (h[i] < water) {
          bed += h[i];
          wet++;
        }
        ns += q === 2 ? h[i] : u[i];
        nc++;
      }
      const c = y * m + x;
      deck[c] = rc ? rs / rc : ns / nc;
      // The wall of a quay goes straight down to the bottom: no beach comes out from under it.
      if (berth && wet && !rc) {
        ground[c] = bed / wet;
        continue;
      }
      ground[c] = Math.min(low, land ? deck[c] - (land < rc ? 0.15 : 0) : low < 1e9 ? low : ns / nc);
    }
  return { ground, deck, pads: u.map((v, i) => (kind[i] === 3 ? v : Number.NaN)) };
}
