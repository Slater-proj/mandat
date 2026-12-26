/**
 * The highway code: who has to give way where streets meet, and the sign that says so. The same rule is read by the
 * drivers one sees, by the painter who puts up the signs, and by the simulation that decides where accidents happen.
 *
 * Ways are those of whoever drives towards the junction: 0 +x, 1 -x, 2 +z, 3 -z.
 */
import { type Lanes, nextNode } from './carriage.ts';
import { HIGHWAY } from './catalog.ts';
import { cx, cy, isTrack, MAP } from './constants.ts';

/** `free`: priority road. `right`: no sign, priority to whoever comes from the right. */
export const PRIORITIES = ['free', 'right', 'yield', 'stop', 'light'] as const;
export type Rule = (typeof PRIORITIES)[number];
/** What the rules depend on. `ring`: roundabouts, `pop`: inhabitants of the town a cell belongs to. */
export interface Streets {
  road: ArrayLike<number>;
  surf: ArrayLike<number>;
  ring?: (i: number) => boolean;
  pop: (i: number) => number;
  /** Bridges and motorways, where there are any: two roads side by side do not always meet. */
  lanes?: Lanes;
}
/** Inhabitants from which a town puts up signs, gives lights to its avenues, then to its busy streets. */
export const TOWN = { signs: 60, lights: 150, busy: 420 };
/** Importance of the street one comes from: 0 none, 0.5 a dirt track, then its level. */
export function arm(n: Omit<Streets, 'pop'>, i: number, way: number): number {
  const x = cx(i) - [1, -1, 0, 0][way],
    y = cy(i) - [0, 0, 1, -1][way];
  if (x < 0 || y < 0 || x >= MAP || y >= MAP) return 0;
  const j = x + y * MAP;
  if (n.road[j] && n.lanes && nextNode(n.lanes, j, way) !== i) return 0;
  return !n.road[j] ? 0 : isTrack(n.surf[j]) ? 0.5 : n.road[j];
}
/** Rule for each of the four ways into a cell. All `free` where fewer than three streets meet. */
export function rulesAt(n: Streets, i: number): [Rule, Rule, Rule, Rule] {
  const a = [0, 1, 2, 3].map((w) => arm(n, i, w)),
    many = a.filter((v) => v > 0).length,
    all = (r: Rule): [Rule, Rule, Rule, Rule] => [r, r, r, r];
  if (!n.road[i] || many < 3) return all('free');
  if (n.ring?.(i)) return all('yield');
  // Motorways never stop: whoever joins them waits.
  if (n.road[i] === HIGHWAY) return a.map((v) => (v === HIGHWAY || !v ? 'free' : 'yield')) as ReturnType<typeof all>;
  // A street that runs straight through counts more than one that ends here.
  const rank = [0, 2].map((k) => (a[k] && a[k + 1] ? Math.min(a[k], a[k + 1]) + 0.25 : Math.max(a[k], a[k + 1]) - 0.5)),
    top = Math.max(...a),
    low = Math.min(...a.filter((v) => v > 0)),
    pop = n.pop(i);
  if (low >= 1) {
    if (top >= 2 && pop >= TOWN.lights) return all('light');
    if (many === 4 && pop >= TOWN.busy && (cx(i) + cy(i) * 3) % 2 === 0) return all('light');
  }
  if (pop < TOWN.signs && low >= 1 && top < 2) return all('right');
  // Between equals, a street keeps its priority over a whole district.
  const main = rank[0] !== rank[1] ? (rank[0] > rank[1] ? 0 : 1) : ((cx(i) >> 4) + (cy(i) >> 4)) & 1;
  return a.map((v, w) =>
    w >> 1 === main && v ? 'free' : many === 4 || (cx(i) * 7 + cy(i) * 5) % 3 === 0 ? 'stop' : 'yield',
  ) as ReturnType<typeof all>;
}
/**
 * A crossing in the heart of a housing estate, which developers lay out as a small roundabout: quiet paved streets only,
 * homes on every corner. One crossing in two or so: nobody goes round a flower bed at each block.
 */
export function estate(n: Omit<Streets, 'pop'>, i: number, home: (i: number) => boolean): boolean {
  const x = cx(i),
    y = cy(i);
  if (
    n.road[i] !== 1 ||
    isTrack(n.surf[i]) ||
    ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 4) % 2 ||
    x < 1 ||
    y < 1 ||
    x > MAP - 2 ||
    y > MAP - 2
  )
    return false;
  const a = [0, 1, 2, 3].map((w) => arm(n, i, w));
  if (a.filter((v) => v > 0).length < 3 || a.some((v) => v && v !== 1)) return false;
  return [MAP + 1, MAP - 1, 1 - MAP, -MAP - 1].every((d) => !n.road[i + d] && home(i + d));
}
/** How dangerous a cell is for a driver: junctions without a sign come first, then broken tarmac. 1 is a plain street. */
export function peril(n: Streets, i: number): number {
  const many = [0, 1, 2, 3].filter((w) => arm(n, i, w) > 0).length;
  let k = 1;
  if (many > 2) {
    const r = rulesAt(n, i);
    k = n.ring?.(i) ? 1.3 : r[0] === 'light' ? 2 : r.includes('right') ? 5 : r.includes('stop') ? 2.6 : 3.2;
  }
  return k * (isTrack(n.surf[i]) ? 0.4 : n.surf[i] >= 80 ? 2 : n.surf[i] >= 55 ? 1.25 : 1);
}
