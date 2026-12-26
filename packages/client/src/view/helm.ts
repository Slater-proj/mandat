/**
 * How a ship is steered along its line. At sea it follows its course and keeps to its right. In port it leaves its berth
 * sideways, pushed by its thrusters, and only turns once its stern is clear of the quay; when it comes home it swings
 * round in the basin and backs towards its berth, bow ready for the next departure.
 */
import { type LineDTO, pointAt, type quayOf } from '@mandat/shared';

export type Quay = ReturnType<typeof quayOf>;
/** Cells from the berth under which the hull stays along the quay, and from which it follows its course. */
export const CLEAR = 3.2,
  UNDER_WAY = 7.5;
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const near = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Where the hull lies, in cells, and its heading. `keep`: how far to the right of its course it sails. */
export function helm(
  l: Pick<LineDTO, 'p' | 'len'>,
  v: { d: number; back: boolean },
  ends: readonly [Quay | null, Quay | null],
  keep: number,
) {
  const at = (d: number) => pointAt(l.p, Math.min(l.len, Math.max(0, d))),
    far = v.d > l.len / 2,
    out = far ? l.len - v.d : v.d,
    quay = ends[far ? 1 : 0],
    way = v.back ? -1 : 1,
    // It cuts corners as anything heavy does, but comes exactly to its berth.
    r = Math.min(1.9, out),
    p = at(v.d - Math.max(0.2, r)),
    q = at(v.d + Math.max(0.2, r)),
    m = at(v.d),
    run = Math.atan2((q.x - p.x) * way, (q.y - p.y) * way),
    side = keep * smooth(1.5, UNDER_WAY, out),
    [f, g] = [at(v.d - r), at(v.d + r)],
    x = (f.x + g.x + m.x) / 3 + 0.5,
    z = (f.y + g.y + m.y) / 3 + 0.5;
  let a = run;
  if (quay && out < UNDER_WAY) {
    // Along the quay, bow towards the way out.
    const e = at(far ? l.len - 6 : 6),
      o = at(far ? l.len : 0),
      bow = (e.x - o.x) * quay.a + (e.y - o.y) * quay.c < 0 ? quay.head + Math.PI : quay.head;
    let turn = near(bow - run);
    // Half a turn is made through the open water, never with the bow against the quay.
    if (Math.abs(turn) > 1.8) {
      const h = run + turn / 2;
      if (Math.sin(h) * quay.u + Math.cos(h) * quay.v < 0) turn -= Math.sign(turn) * Math.PI * 2;
    }
    a = run + turn * (1 - smooth(CLEAR, UNDER_WAY, out));
  }
  return { x: x - Math.cos(run) * side, z: z + Math.sin(run) * side, a };
}
