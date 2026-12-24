/** Metro tunnels: where they run and how deep. Pure geometry, shared by the trains and the tunnels drawn. */
import { cx, cy } from '@mandat/shared';

/** Length over which a metro bends on each side of a station, in cells. */
const BEND = 5;
/**
 * Where a metro is at distance `d`. Lines are plotted straight from station to station: a train cannot turn on the spot,
 * so the line goes through each station halfway between its two directions and comes back to the straight further on.
 */
export function bore(p: number[], d: number) {
  const at = (k: number) => ({ x: cx(p[k]), y: cy(p[k]) }),
    dir = (k: number) => {
      const [a, b] = [at(k - 1), at(k)],
        n = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      return { x: (b.x - a.x) / n, y: (b.y - a.y) / n, n };
    };
  let k = 1,
    from = 0,
    u = dir(1);
  while (k < p.length - 1 && d > from + u.n) {
    from += u.n;
    u = dir(++k);
  }
  const s = Math.min(u.n, Math.max(0, d - from)),
    a = at(k - 1),
    out = { x: a.x + u.x * s, y: a.y + u.y * s },
    bend = Math.min(BEND, u.n / 2);
  for (const [o, far, way] of [
    [k > 1 ? dir(k - 1) : null, s, 1],
    [k < p.length - 1 ? dir(k + 1) : null, u.n - s, -1],
  ] as const) {
    if (!o || far >= bend) continue;
    let [x, y] = [u.x + o.x, u.y + o.y];
    const n = Math.hypot(x, y);
    // Straight back where it came from: the station lies across.
    [x, y] = n < 0.05 ? [-u.y * way, u.x * way] : [x / n, y / n];
    const f = way * far * (1 - far / bend) ** 2;
    out.x += (x - u.x) * f;
    out.y += (y - u.y) * f;
  }
  return out;
}
/** Height of a metro tunnel at distance `d`: level between two stations, deeper under a valley. */
export function depthOf(p: number[], d: number, y: (x: number, z: number) => number) {
  const DEEP = 1.15,
    at = bore(p, d);
  let from = 0,
    k = 1,
    long = 0;
  for (; k < p.length; k++) {
    long = Math.hypot(cx(p[k]) - cx(p[k - 1]), cy(p[k]) - cy(p[k - 1]));
    if (d <= from + long || k === p.length - 1) break;
    from += long;
  }
  const a = y(cx(p[k - 1]) + 0.5, cy(p[k - 1]) + 0.5),
    b = y(cx(p[k]) + 0.5, cy(p[k]) + 0.5),
    f = Math.min(1, Math.max(0, (d - from) / (long || 1)));
  return Math.min(a + (b - a) * f * f * (3 - 2 * f), y(at.x + 0.5, at.y + 0.5) + 0.25) - DEEP;
}
