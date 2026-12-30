/**
 * Changing one's way on the road. A trip is planned when it leaves; once stuck, a driver looks at the streets around and
 * turns at the next junction if another way is clearly better. The place where the trip ends never changes.
 */

/** What a driver knows of the streets. Directions: 0 east, 1 west, 2 south, 3 north. */
export interface Streets {
  /** The street next to `n` in direction `k`, or -1 when nobody may drive there. */
  next(n: number, k: number): number;
  /** Time to go through `n` when nobody is in the way. */
  cost(n: number): number;
  /** Vehicles at a standstill on `n` that go in direction `k`; infinite when the street is closed. */
  stuck(n: number, k: number): number;
}
/** Time one stopped vehicle adds for those behind it, on the scale of `cost` (a street: 4). */
const QUEUE = 6,
  /** Streets looked at, at most: a driver does not know the whole town. */
  KNOWN = 900,
  /** What another way must save, in time and as a share of the one it replaces. */
  WORTH = 8,
  SHARE = 0.25,
  /** The last cells are kept: the place at the kerb was chosen for whoever comes from there. */
  LAST = 3;

/**
 * Another way for `cells`, from the junction at `turn` on, or null when there is none worth the trouble. Nobody turns
 * round in the middle of a street.
 */
export function another(cells: ArrayLike<number>, turn: number, s: Streets): number[] | null {
  const end = cells.length - LAST;
  if (turn < 1 || end <= turn + 1) return null;
  const from = cells[turn],
    goal = cells[end],
    way = (a: number, b: number) => [0, 1, 2, 3].find((k) => s.next(a, k) === b) ?? -1,
    price = (n: number, k: number) => s.cost(n) + s.stuck(n, k) * QUEUE;
  let now = 0;
  for (let i = turn + 1; i <= end; i++) {
    const k = way(cells[i - 1], cells[i]);
    // A street taken away in the meantime: anything else is better.
    now += k < 0 ? 1e6 : price(cells[i], k);
  }
  const most = Math.min(now - WORTH, now * (1 - SHARE));
  if (most <= 0) return null;
  const best = new Map<number, number>([[from, 0]]),
    before = new Map<number, number>(),
    // Neither back where one comes from, nor through the end of the way against its direction.
    done = new Set<number>([cells[turn - 1]]);
  for (let i = end + 1; i < cells.length; i++) done.add(cells[i]);
  const open: [number, number][] = [[0, from]];
  for (let seen = 0; open.length && seen < KNOWN; ) {
    let at = 0;
    for (let i = 1; i < open.length; i++) if (open[i][0] < open[at][0]) at = i;
    const [d, n] = open[at];
    open[at] = open[open.length - 1];
    open.pop();
    if (done.has(n)) continue;
    done.add(n);
    seen++;
    if (n === goal) break;
    for (let k = 0; k < 4; k++) {
      const j = s.next(n, k);
      if (j < 0 || done.has(j)) continue;
      const c = d + price(j, k);
      if (c > most || c >= (best.get(j) ?? Number.POSITIVE_INFINITY)) continue;
      best.set(j, c);
      before.set(j, n);
      open.push([c, j]);
    }
  }
  if (!done.has(goal) || !before.has(goal)) return null;
  const tail: number[] = [];
  for (let n = goal; n !== from; n = before.get(n)!) tail.push(n);
  tail.reverse();
  const out: number[] = [];
  for (let i = 0; i <= turn; i++) out.push(cells[i]);
  out.push(...tail);
  for (let i = end + 1; i < cells.length; i++) out.push(cells[i]);
  return out;
}
