/**
 * Evenings and days off: where people go out, and with whom. A film at its hour, a game with friends, shopping on a
 * Saturday. Places keep their hours, everybody pays at the door, and the town reads the till the next morning.
 */
import { type BType, CHILD, nextShow, opened, VENUE_TYPES, type Venue, venueOf } from '@mandat/shared';
import type { Agent, Building, World } from './world.ts';

/** Part of what is spent in a mall that comes back to the town, as rent. The rest is for the shops. */
const RENT = 0.14;
/** From this hour on, a working day belongs to those who have finished. */
const EVENING = 16.5;
const bracket = (age: number) => (age < 13 ? 0 : age < 26 ? 1 : age < 46 ? 2 : age < 66 ? 3 : 4);
/** How much somebody likes a place, before looking at the sky, at the purse and at the clock. */
function liking(a: Agent, v: Venue, age: number): number {
  if (age < (v.from ?? 6)) return 0;
  // Character counts: company for some, sweat for others.
  return (
    v.ages[bracket(age)] *
    (v.hobbies.includes(a.hobby) ? 3.5 : 1) *
    (v.sport ? 0.6 + a.need.health / 130 : 1) *
    (v.party > 3 ? 0.7 + a.tr.soc / 160 : 1)
  );
}
/** Is this a moment to go out? */
export const outingHour = (h: number, off: boolean) => (off ? h >= 10 : h >= EVENING) && h < 22;
/** Closest open place of a kind. */
function closest(w: World, a: Agent, t: BType, h: number, off: boolean): Building | null {
  const from = w.buildings.get(a.at) ?? w.buildings.get(a.home);
  let best: Building | null = null,
    top = 1e9;
  for (const b of w.of(a.city, t)) {
    if (!b.on || b.road < 0) continue;
    const d = from ? Math.abs(b.x - from.x) + Math.abs(b.y - from.y) : 0;
    // Eighteen cells an hour on foot: nobody sets out for a door that will be shut when they get there.
    if (d < top && opened(t, h + 0.6 + d / 14, off)) [top, best] = [d, b];
  }
  return best;
}
/** Where somebody would like to go now, among what the town really has. `sky`: how pleasant it is outside, 0 to 1. */
export function goingOut(w: World, a: Agent, age: number, h: number, off: boolean, sky: number): Building | null {
  let sum = 0,
    pick: Building | null = null;
  for (const t of VENUE_TYPES) {
    if (!w.of(a.city, t).length) continue;
    const v = venueOf(t)!;
    // Nobody goes to a cinema between two films.
    if (t === 'cinema' && nextShow(h) < 0.2) continue;
    if (age >= CHILD && a.money < v.price * 4) continue;
    let q = liking(a, v, age);
    if (v.outdoor) q *= sky < 0.5 ? 0 : sky;
    // Rain fills the halls.
    else if (sky < 0.7) q *= 1.4;
    if (q <= 0) continue;
    const b = closest(w, a, t, h, off);
    if (!b) continue;
    sum += q;
    // One draw per place: keeps the choice fair without a list.
    if (w.rng.next() * sum < q) pick = b;
  }
  return pick;
}
/** How long they stay, in hours: until the end of the film, and never after the lights go out. */
export function stay(w: World, b: Building, h: number, off: boolean): number {
  const v = venueOf(b.type)!,
    long = w.rng.range(v.stay[0], v.stay[1]) + (b.type === 'cinema' ? Math.max(0, nextShow(h)) : 0);
  return Math.max(0.5, Math.min(long, (off ? v.off : v.open)[1] - h));
}
/** Those who would come along: the partner first, the older children, then friends. `free` says who can leave now. */
export function party(w: World, a: Agent, b: Building, free: (f: Agent) => boolean): Agent[] {
  const v = venueOf(b.type)!,
    l: Agent[] = [],
    age = w.age(a);
  if (age < CHILD) return l;
  const ask = (id: number) => {
    const f = w.agents.get(id);
    if (!f || l.length >= v.party - 1 || f === a || l.includes(f) || f.city !== a.city || !free(f)) return;
    const old = w.age(f);
    // Children come with their family, not with a colleague of their mother's.
    if (old < CHILD ? !a.kids.includes(id) : Math.abs(old - age) > 25 && f.id !== a.partner && !a.kids.includes(id))
      return;
    if (liking(f, v, old) < 1.2) return;
    l.push(f);
  };
  if (a.partner) ask(a.partner);
  for (const id of a.kids) ask(id);
  for (const [id] of a.friends) ask(id);
  return l;
}
/** The till of the place. A child pays half, and the family pays for the child. */
export function pay(w: World, a: Agent, b: Building, sum = venueOf(b.type)!.price) {
  const due = w.age(a) < CHILD ? sum / 2 : Math.min(sum, Math.max(0, a.money));
  if (w.age(a) >= CHILD) a.money -= due;
  b.cash += b.type === 'mall' ? due * RENT : due;
}
/** Yesterday's till goes to the town. Returns it, with what the panel says about it. */
export function takings(b: Building): number {
  const v = venueOf(b.type);
  if (!v) return 0;
  const sum = b.cash,
    seen = Math.round(sum / (v.price * (b.type === 'mall' ? RENT * 1.4 : 0.9)));
  b.cash = 0;
  b.out = seen ? `${seen} entrée${seen > 1 ? 's' : ''} hier` : 'Personne hier';
  return sum;
}
