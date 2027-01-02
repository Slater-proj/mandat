/**
 * Earthworks as they are drawn. The heights come from shared/levelling.ts, where the server reads them too; this turns cells
 * into corners:
 *  - a wall holds whatever is higher around a platform, and no earth comes through its floor;
 *  - the quay of a harbour is a sheer wall;
 *  - above water, the bridge deck is separate from the bed.
 * Pure function, in height steps, independent of rendering.
 */
import { levelling, OVER, PLOT, WAY } from '@mandat/shared';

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
  const { u, kind } = yield* levelling(h, road, at, size, water, { flat, quays, street });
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
        if (q === WAY || q === OVER) {
          rs += u[i];
          rc++;
          if (q === WAY) land++;
        } else if (q === PLOT) {
          // Never through the floor of the lowest one: a wall holds the rest.
          low = Math.min(low, u[i]);
          berth ||= quays.has(at[i]);
        } else if (h[i] < water) {
          bed += h[i];
          wet++;
        }
        ns += q === OVER ? h[i] : u[i];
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
  return { ground, deck, pads: u.map((v, i) => (kind[i] === PLOT ? v : Number.NaN)) };
}
