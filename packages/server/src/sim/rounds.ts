/**
 * Police on their rounds. A station with a car to spare sends it through the streets where people are most afraid: fear
 * fades where it passes, and whoever is caught in the act, or is known for what they do, may end the day in a cell.
 */
import { cx, cy, TICKS_PER_DAY, TICKS_PER_HOUR } from '@mandat/shared';
import { ready } from './calls.ts';
import { arrest } from './mind.ts';
import { remember } from './people.ts';
import type { Agent, Building, City, Crew, World } from './world.ts';

/** How far from the car an officer sees, in cells, and longest way out. */
const SIGHT = 2,
  FAR = 26;
/** Crimes after which every officer in town knows the face. */
const KNOWN = 3;
const HOURS = [7, 23] as const;

/** Every hour: which stations send a car out. One at a time, and there is always another for the calls. */
export function roundsHourly(w: World) {
  const h = Math.floor((w.tick % TICKS_PER_DAY) / TICKS_PER_HOUR);
  if (h < HOURS[0] || h > HOURS[1]) return;
  for (const c of w.cities) {
    if (!c.founded || c.pop < 40) continue;
    if (w.calls.some((q) => q.city === c.id && !q.done.includes('police') && (q.k === 'assault' || q.k === 'heist')))
      continue;
    for (const b of w.of(c.id, 'police'))
      if (ready(w, b) > 1 && !w.crews.some((k) => k.base === b.id && !k.call) && w.rng.chance(0.3)) patrol(w, c, b);
  }
}
/** One round: out through the worst of a few streets, and back. */
export function patrol(w: World, c: City, b: Building): Crew | null {
  const doors = [...w.of(c.id, 'res'), ...w.of(c.id, 'com'), ...w.greens(c.id)].filter((q) => q.road >= 0);
  if (!doors.length) return null;
  let to = -1,
    worst = -1;
  for (let i = 0; i < 9; i++) {
    const q = w.rng.pick(doors),
      far = Math.hypot(q.x - b.x, q.y - b.y),
      v = w.danger[q.road] + w.rng.range(0, 14);
    if (far > 3 && far < FAR && v > worst) [to, worst] = [q.road, v];
  }
  const path = to < 0 ? null : w.roads.path(b.road, to);
  if (!path || path.length < 4) return null;
  const k: Crew = {
    id: w.id(),
    k: 'patrol',
    city: c.id,
    base: b.id,
    x: cx(b.road),
    y: cy(b.road),
    way: [...path],
    path,
    target: to,
    busy: false,
    back: false,
    call: 0,
    // A walk around the block at the far end, two officers, eyes open.
    left: TICKS_PER_HOUR,
    staff: b.work.slice(0, 2),
  };
  w.crews.push(k);
  return k;
}
/** The car goes by: people breathe. */
export function pass(w: World, i: number) {
  w.danger[i] *= 0.9;
}
/** Somebody doing what they should not, or wanted for it, around this spot. */
export function suspect(w: World, k: Crew): Agent | undefined {
  let best: Agent | undefined,
    worst = 0;
  for (const a of w.people(k.city)) {
    if (a.jail || a.way || !a.at || w.age(a) < 14) continue;
    const red = a.act === 'crime' || a.act === 'deal';
    if (!red && (a.deeds < KNOWN || a.at === a.home)) continue;
    const b = w.buildings.get(a.at);
    if (!b || Math.abs(b.x - k.x) > SIGHT || Math.abs(b.y - k.y) > SIGHT) continue;
    const v = red ? 100 + a.deeds : a.deeds;
    if (v > worst) [best, worst] = [a, v];
  }
  return best;
}
/** Two officers on foot at the end of the round. Returns whoever they take away. */
export function lookAround(w: World, k: Crew): Agent | undefined {
  const c = w.cities[k.city];
  pass(w, k.target);
  const a = suspect(w, k);
  if (!a) return;
  const caught = a.act === 'crime' || a.act === 'deal' ? 0.55 : 0.22;
  if (!w.rng.chance(caught + (c.policies.includes('cctv') ? 0.12 : 0))) return;
  arrest(w, a, c, a.act === 'deal' ? 'trafic de drogue' : a.act === 'crime' ? 'flagrant délit' : 'faits anciens');
  w.wake(a, w.tick + 1);
  for (const id of k.staff) {
    const o = w.agents.get(id);
    if (o && w.rng.chance(0.4)) remember(w, o, `J’ai arrêté ${w.name(a)}`, 7);
  }
  return a;
}
