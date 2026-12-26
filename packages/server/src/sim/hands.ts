/**
 * What comes back from the hands-on mode. The player drove a digger or a car on their own screen, at sixty frames a
 * second; the world only receives the result, and checks it like any other command: it never trusts the driver.
 */
import { BUILDINGS, type Command, HAND_SITE, idx, inMap, isGreen, MAX_H, TICKS_PER_HOUR, taken } from '@mandat/shared';
import { no, ok, type Result } from './commands.ts';
import { reshape } from './edit.ts';
import { clamp } from './rng.ts';
import type { Act, Building, City, Player, World } from './world.ts';

/** The mayor does the driver's job: only fuel and lorries are left to pay. */
const BY_HAND = 0.4;
/** Relief shaped with the machines, in steps of height per cell. Only free ground of the city can have moved. */
export function earth(w: World, c: City, q: Extract<Command, { k: 'earth' }>): Result {
  const next = new Map<number, number>(),
    /** Cell of the map behind a cell of the site, or -1 when the driver had no business there. */
    free = (n: number) => {
      const x = q.x + (n % HAND_SITE),
        y = q.y + Math.floor(n / HAND_SITE);
      if (!inMap(x, y)) return -1;
      const i = idx(x, y);
      return w.at[i] ||
        w.road[i] ||
        w.rail[i] ||
        taken(w.span[i]) ||
        w.wall[i] ||
        !(w.divine || w.owner[i] === c.id + 1)
        ? -1
        : i;
    };
  let up = 0,
    down = 0;
  q.d.forEach((v, n) => {
    const i = v ? free(n) : -1;
    if (i < 0) return;
    const h = clamp(w.height[i] + v, 0, MAX_H);
    if (h === w.height[i]) return;
    next.set(i, h);
    if (h > w.height[i]) up += h - w.height[i];
    else down += w.height[i] - h;
  });
  const felled = (q.f ?? []).map(free).filter((i) => i >= 0 && w.tree[i]);
  if (!next.size && !felled.length) return no('Le terrain n’a pas assez bougé pour changer la carte');
  const res = next.size ? reshape(w, c, next, BY_HAND) : ok('');
  if (!res.ok) return res;
  // Machines leave bare earth behind them.
  for (const i of [...next.keys(), ...felled]) {
    w.tree[i] = 0;
    w.touch(i);
  }
  if (!next.size) return ok('Chantier relevé : terrain déboisé');
  return ok(`Chantier relevé : ${down} m³ creusés, ${up} m³ remblayés`, res.cost);
}

/** What one does in a place, when dropped at its door. */
const doing = (w: World, b: Building, job: boolean): Act => {
  if (job) return 'work';
  if (b.type === 'com') return 'shop';
  if (b.type === 'temple') return 'worship';
  if (b.type === 'clinic' || b.type === 'hospital') return 'clinic';
  if (b.type === 'res') return 'social';
  return ['leisure', 'marvel'].includes(BUILDINGS[b.type].cat) || isGreen(b.type)
    ? 'leisure'
    : w.rng.chance(0.5)
      ? 'leisure'
      : 'social';
};
/** Farthest door someone walks to once out of the car. */
const DOOR = 7;
/** Gives a resident their life back where the player left them: they push the nearest door and go on with their day. */
export function release(w: World, p: Player, q: Extract<Command, { k: 'leave' }>): Result {
  const a = w.agents.get(q.id);
  if (!a) return no('Cette personne n’est plus là');
  if (p.mode !== 'god' && a.city !== (p.city >= 0 ? p.city : p.home))
    return no('Cette personne vit dans une autre ville');
  if (a.jail) return no('Cette personne est en prison');
  let best: Building | null = null,
    bd = Infinity;
  for (let y = -DOOR; y <= DOOR; y++)
    for (let x = -DOOR; x <= DOOR; x++) {
      if (!inMap(q.x + x, q.y + y)) continue;
      const b = w.buildings.get(w.at[idx(q.x + x, q.y + y)]),
        d = Math.hypot(x, y);
      if (b && b.road >= 0 && !b.dead && b.ready <= w.tick && d < bd) {
        bd = d;
        best = b;
      }
    }
  if (!best) return no('Aucune porte à proximité : rapprochez-vous de la ville');
  const home = best.id === a.home,
    job = best.id === a.job && a.workDay !== w.cal.day;
  w.trips.delete(a.id);
  a.at = best.id;
  a.act = home ? 'home' : doing(w, best, job);
  a.since = w.tick;
  w.wake(a, w.tick + (job ? 7 : 2) * TICKS_PER_HOUR);
  return ok(
    home ? `${w.name(a)} rentre à la maison` : `${w.name(a)} descend : ${BUILDINGS[best.type].name.toLowerCase()}`,
  );
}
