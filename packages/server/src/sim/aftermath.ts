/**
 * What a decision leaves behind: walls that really go up, and people in the street when too many of them are against it.
 * The mayor answers for what was signed, whoever the mayor is.
 */
import { cx, cy, idx, inMap, POLICIES, PROMISES, taken, type Vec } from '@mandat/shared';
import { allowed, floorsAt } from './heights.ts';
import { locks } from './lots.ts';
import { notice, of } from './marches.ts';
import { align } from './people.ts';
import { clamp } from './rng.ts';
import { type Building, type City, siteTicks, type World } from './world.ts';

/** Share of the adults who must be against a text before they put their coats on. */
const AGAINST = 0.4,
  /** How far from someone's convictions a text has to be to count as an insult. */
  HURT = -14;
/** People march tomorrow for this cause, angrier than for an old promise: the culprit has a name. */
export function outcry(w: World, c: City, cause: string, more = 12): boolean {
  if (
    c.pop < 110 ||
    w.divine ||
    c.stoppage ||
    c.policies.includes('martial') ||
    of(w, c) ||
    (c.cool.outcry ?? 0) > w.day
  )
    return false;
  const m = notice(w, c, cause);
  if (!m) return false;
  c.cool.outcry = w.day + 12;
  m.heat = clamp(m.heat + more, 5, 88);
  return true;
}
/** What people will write on their signs against a text: the promise it betrays most. */
const betrayed = (v: Vec, sign: number) => {
  let best = 'budget',
    low = 0;
  for (const [k, p] of Object.entries(PROMISES)) {
    let s = 0;
    for (const a in p.vec) s += (p.vec[a as keyof Vec] ?? 0) * (v[a as keyof Vec] ?? 0) * sign;
    if (s < low) [low, best] = [s, k];
  }
  return best;
};
/** An ordinance passed or repealed: those it insults may well answer the next day. */
export function contested(w: World, c: City, id: string, on: boolean): boolean {
  const v = POLICIES[id].vec,
    sign = on ? 1 : -1;
  let all = 0,
    against = 0;
  for (const a of w.people(c.id)) {
    if (w.age(a) < 16) continue;
    all++;
    if (align(a, v) * sign < HURT) against++;
  }
  return all > 0 && against / all > AGAINST && outcry(w, c, betrayed(v, sign), 40 * (against / all - AGAINST));
}

/** Free land of the town along a street, for walls nobody had planned. Factories keep away from homes. */
export function landFor(w: World, c: City, type: 'ind' | 'res', n: number): number {
  let best = -1,
    top = -1e9;
  const own = type === 'ind' ? 3 : 1;
  for (let i = 0; i < w.owner.length; i++) {
    if (w.owner[i] !== c.id + 1 || w.at[i] || w.road[i]) continue;
    const [x, y] = [cx(i), cy(i)];
    if (!inMap(x + n - 1, y + n - 1)) continue;
    const far = Math.hypot(x - c.x, y - c.y),
      score =
        (w.zone[i] === own ? 40 : w.zone[i] ? -25 : 0) +
        (type === 'ind' ? Math.min(24, far) - w.value[i] * 0.3 : -far * 0.6 - w.nuisance[i] * 0.4);
    if (score <= top) continue;
    const l = w.footprint(x, y, n);
    if (
      l.some(
        (j) =>
          w.owner[j] !== c.id + 1 ||
          w.at[j] ||
          w.road[j] ||
          w.rail[j] ||
          taken(w.span[j]) ||
          w.wall[j] ||
          w.rubble[j] ||
          w.isWater(j),
      ) ||
      w.roadBeside(x, y, n) < 0
    )
      continue;
    const h = l.map((j) => w.height[j]);
    if (Math.max(...h) - Math.min(...h) > n || locks(w, c, x, y, n)) continue;
    top = score;
    best = idx(x, y);
  }
  return best;
}
/** The works begin tonight: what was promised can be visited in a few days. */
export function raise(w: World, c: City, type: 'ind' | 'res', sizes: number[], lv: 1 | 2 | 3): Building | null {
  for (const n of sizes) {
    const at = landFor(w, c, type, n);
    if (at < 0) continue;
    for (const i of w.footprint(cx(at), cy(at), n)) w.zone[i] = type === 'ind' ? 3 : 1;
    const b = w.addBuilding(c.id, type, cx(at), cy(at), n);
    // Whatever was promised, the rules of the town come first.
    b.lv = n > 1 ? (Math.min(lv, Math.max(1, allowed(w, c, b.x, b.y, n))) as 1 | 2 | 3) : 1;
    if (n > 1) Object.assign(b, w.design(c.id, type, b.lv, n, floorsAt(w, b.x, b.y, n)));
    b.ready = w.divine ? 0 : w.tick + siteTicks(b);
    return b;
  }
  return null;
}
