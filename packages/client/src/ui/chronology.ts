/**
 * In which order a town was built, from the day each of its buildings was born: what the film of its growth plays. Pure
 * calculation. Roads keep no date: one was there before the first house it serves.
 */

/** Something that comes out of the ground. */
export interface Lot {
  id: number;
  /** Day it was built. */
  born: number;
  x: number;
  y: number;
}
/** Where in the film, from 0 to 1, each building appears, and the day it is at any moment of it. */
export interface Film {
  at: Map<number, number>;
  dayAt: (p: number) => number;
}
/** Share of the film told by the buildings; the rest is told by the years, so that a quiet century still passes. */
const BY_WORKS = 0.65,
  /** The last house stands a while before the end. */
  END = 0.94;

export function film(lots: readonly Lot[], hall: readonly [number, number], now: number): Film {
  // Those of the first day come out one by one, from the town hall outwards.
  const far = (l: Lot) => Math.hypot(l.x - hall[0], l.y - hall[1]),
    l = [...lots].sort((a, b) => a.born - b.born || far(a) - far(b)),
    from = l[0]?.born ?? now,
    span = Math.max(1, now - from),
    at = new Map<number, number>(),
    days: number[] = [],
    when: number[] = [];
  l.forEach((b, i) => {
    const p = END * (BY_WORKS * (i / Math.max(1, l.length)) + (1 - BY_WORKS) * ((b.born - from) / span));
    at.set(b.id, p);
    days.push(b.born);
    when.push(p);
  });
  days.push(now);
  when.push(1);
  return {
    at,
    dayAt(p) {
      let [a, b] = [0, when.length - 1];
      if (p <= when[0]) return days[0];
      while (b - a > 1) {
        const m = (a + b) >> 1;
        if (when[m] <= p) a = m;
        else b = m;
      }
      const q = Math.min(1, Math.max(0, (p - when[a]) / (when[b] - when[a] || 1)));
      return days[a] + (days[b] - days[a]) * q;
    },
  };
}
/**
 * When each cell of road appears. `roads`: cells, `near`: moment of the first building that a cell serves, or Infinity.
 * The way from the town hall to a house is as old as the house: moments go back along it.
 */
export function pave(
  roads: ReadonlySet<number>,
  start: readonly number[],
  near: (cell: number) => number,
  width: number,
): Map<number, number> {
  const at = new Map<number, number>(),
    from = new Map<number, number>(),
    line: number[] = [];
  const walk = (seed: number) => {
    if (at.has(seed)) return;
    at.set(seed, near(seed));
    const first = line.push(seed) - 1;
    for (let i = first; i < line.length; i++)
      for (const n of [line[i] - 1, line[i] + 1, line[i] - width, line[i] + width])
        if (roads.has(n) && !at.has(n)) {
          at.set(n, near(n));
          from.set(n, line[i]);
          line.push(n);
        }
  };
  for (const s of start) if (roads.has(s)) walk(s);
  // Roads that nothing ties to the town hall.
  for (const s of roads) walk(s);
  for (let i = line.length - 1; i >= 0; i--) {
    const up = from.get(line[i]);
    if (up !== undefined) at.set(up, Math.min(at.get(up)!, at.get(line[i])!));
  }
  // A road that serves nobody came with the one it leaves.
  for (const c of line) if (at.get(c) === Infinity) at.set(c, from.has(c) ? at.get(from.get(c)!)! : 1);
  return at;
}
/** Height reached, from 0 to 1, `p` after a building was born at `at`: it comes out of the ground, then storeys are added. */
export function risen(p: number, at: number, tall: number): number {
  const q = (p - at) / 0.012;
  if (q <= 0) return 0;
  const out = q < 1 ? 1 - (1 - q) ** 3 : 1;
  if (tall <= 2) return out;
  const low = 2 / tall,
    more = Math.min(1, Math.max(0, (p - at - 0.012) / 0.09));
  return out * (low + (1 - low) * more * more * (3 - 2 * more));
}
