/**
 * The way in, on foot: up the steps from the street, through the door, around the counters. Without it people would cut
 * straight through windows to reach their place. Local coordinates of the plot, street towards +z.
 */
import type { BType } from '@mandat/shared';

type P = [number, number];
/** Where the gate is along the front of the places one walks into. */
export const GATES: Partial<Record<BType, { gate: number }>> = {
  bowling: { gate: 0 },
  arcade: { gate: 0 },
  gym: { gate: 0 },
  cinema: { gate: 0 },
  range: { gate: 0 },
  // Between the bays and the stand.
  pitch: { gate: -0.75 },
  mall: { gate: 0 },
  pool: { gate: 0.8 },
  sports: { gate: 0 },
  stadium: { gate: 0 },
  lookout: { gate: 0 },
};

// --- Steps --------------------------------------------------------------------------------------
/** A step: 17 cm up, 28 cm along. */
const RISE = 0.0125,
  RUN = 0.02,
  WIDE = 0.09;
/** Steps in front of one plot. `along`: they follow the wall because the pavement is too narrow for so many. */
export interface Flight {
  gate: number;
  /** Edge of the plot. */
  edge: number;
  drop: number;
  n: number;
  along: boolean;
}
/** `drop(x, z)`: how far below the plot the street is, at this place of the plot. */
export function flight(type: string, n: number, drop: (x: number, z: number) => number): Flight | null {
  const w = GATES[type as BType];
  if (!w) return null;
  const edge = n / 2 - 0.02;
  let d = drop(w.gate, edge + 0.08);
  if (d < 0.02) return null;
  let k = Math.ceil(d / RISE);
  const along = k * RUN > 0.11;
  if (along) {
    // The street may go up or down along the wall: the last step is where it really is.
    const end = Math.min(n / 2 - 0.1, w.gate + WIDE + k * RUN);
    d = Math.max(0.02, drop(end, edge + 0.05));
    k = Math.ceil(d / RISE);
  }
  return { gate: w.gate, edge, drop: d, n: k, along };
}
/** Depth below the plot of whoever stands here, or null when these steps have nothing to say. */
export function depthOn(f: Flight, x: number, z: number): number | null {
  if (z < f.edge) return 0;
  if (!f.along) {
    if (Math.abs(x - f.gate) > 0.16 || z > f.edge + f.n * RUN) return null;
    return (Math.ceil((z - f.edge) / RUN) / f.n) * f.drop;
  }
  if (z > f.edge + WIDE || x < f.gate - WIDE) return null;
  const u = (x - f.gate - WIDE) / RUN;
  return u <= 0 ? 0 : u > f.n ? null : (Math.ceil(u) / f.n) * f.drop;
}
/** Every stone and rail: middle, size, slope. `y` 0: ground of the plot. */
export function stones(
  f: Flight,
  put: (rail: boolean, x: number, y: number, z: number, w: number, h: number, d: number, roll?: number) => void,
) {
  const foot = -f.drop - 0.03;
  /** From the ground of the street up to this height. */
  const block = (x: number, top: number, z: number, w: number, d: number) =>
    put(false, x, (top + foot) / 2, z, w, top - foot, d);
  if (!f.along) {
    for (let i = 1; i < f.n; i++) block(f.gate, (-i / f.n) * f.drop, f.edge + (i - 0.5) * RUN, 0.32, RUN);
    return;
  }
  const z = f.edge + WIDE / 2,
    from = f.gate + WIDE,
    long = f.n * RUN,
    out = f.edge + WIDE - 0.004,
    HAND = 0.066;
  block(f.gate, 0, z, WIDE * 2, WIDE);
  for (let i = 1; i < f.n; i++) block(from + (i - 0.5) * RUN, (-i / f.n) * f.drop, z, RUN, WIDE);
  // Rail around the landing, then down with the steps.
  put(true, f.gate, HAND, out, WIDE * 2, 0.005, 0.005);
  put(true, f.gate - WIDE + 0.003, HAND, z, 0.005, 0.005, WIDE);
  for (const x of [f.gate - WIDE + 0.003, f.gate, from]) put(true, x, HAND / 2, out, 0.004, HAND, 0.004);
  const posts = Math.max(1, Math.round(long / 0.1));
  for (let i = 1; i <= posts; i++)
    put(true, from + (i / posts) * long, HAND / 2 - (i / posts) * f.drop, out, 0.004, HAND, 0.004);
  put(true, from + long / 2, HAND - f.drop / 2, out, Math.hypot(long, f.drop), 0.005, 0.005, -Math.atan2(f.drop, long));
}

// --- People on their way ------------------------------------------------------------------------
interface Walk {
  b: number;
  /** Turns ahead, the last one being where they were going when they looked for the way. */
  path: P[];
  /** Arrived: from now on they move with the game. */
  there: boolean;
  leaves: boolean;
}
const THERE = 0.03,
  /** Close enough to join in, in cells. */
  JOIN = 0.14;
/** Finds the way between two places of a building, on the map: see `route` in walls.ts. Null: too soon to say. */
export type Guide = (b: number, from: P, to: P) => P[] | null;
export class Access {
  private all = new Map<number, Walk>();
  /** Ways looked for since the last picture: a crowd that comes all at once is served over several of them. */
  private spent = 0;
  constructor(
    private way: Guide,
    private sees: (b: number, from: P, to: P) => boolean,
  ) {}
  begin() {
    this.spent = 0;
  }
  private look(b: number, from: P, to: P): P[] | null {
    if (this.spent > 0) return null;
    this.spent++;
    return this.way(b, from, to);
  }
  /** Drops the turns already behind, and returns the next one. */
  private next(s: Walk, at: P): P | null {
    while (s.path.length && Math.hypot(at[0] - s.path[0][0], at[1] - s.path[0][1]) < THERE) s.path.shift();
    return s.path[0] ?? null;
  }
  /**
   * Next turn of somebody who wants to be at `to`, or null once they are in the game. `at`: where they are now; null when
   * nobody saw them arrive, and they have been there for a while.
   */
  into(b: number, id: number, to: P, at: P | null): P | null {
    let s = this.all.get(id);
    if (!s || s.b !== b || s.leaves) this.all.set(id, (s = { b, path: [], there: !at, leaves: false }));
    if (s.there || !at) return null;
    if (Math.hypot(at[0] - to[0], at[1] - to[1]) < JOIN && this.sees(b, at, to)) {
      s.there = true;
      return null;
    }
    const p = this.next(s, at);
    if (p) return p;
    // The place may have moved in the meantime: a player runs. One looks again from where one stands.
    s.path = this.look(b, at, to) ?? [];
    return this.next(s, at) ?? at;
  }
  /** Next turn towards the gate for somebody who leaves, or null once they are there. */
  out(b: number, id: number, at: P, gate: P): P | null {
    let s = this.all.get(id);
    if (!s || s.b !== b) return null;
    if (!s.leaves) {
      const path = this.look(b, at, gate);
      if (!path) return at;
      this.all.set(id, (s = { b, path, there: false, leaves: true }));
    }
    const p = this.next(s, at);
    if (!p) this.all.delete(id);
    return p;
  }
}
