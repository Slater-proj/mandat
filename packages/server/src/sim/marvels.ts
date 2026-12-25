/** Marvels of the world: one of each on the map, whoever's town it is. What they cost and why is in shared/marvels.ts. */
import {
  DAYS_PER_YEAR,
  MARVEL_KEYS,
  type Marvel,
  type MarvelId,
  marvelOf,
  TICKET,
  TICKS_PER_DAY,
} from '@mandat/shared';
import { lockOf, priceHere } from './crafts.ts';
import { revenue } from './finance.ts';
import { tale } from './heritage.ts';
import { remember } from './people.ts';
import { cratesOf, packedBy } from './plunder.ts';
import { clamp } from './rng.ts';
import { outside } from './sky.ts';
import type { Building, City, World } from './world.ts';

/** The town that has it, builds it, or is putting money aside for it. A ruin gives the right back to everybody. */
export function holderOf(w: World, t: MarvelId): City | undefined {
  return (
    w.cities.find((c) => w.of(c.id, t).some((b) => !b.dead) || c.projects.some((q) => q.type === t)) ?? packedBy(w, t)
  );
}
/** Marvels of each town, kept as long as no building changes: every stroller asks at the weekend. */
const known = new WeakMap<World, { v: number; by: Building[][] }>();
/** All those a town can show, sites included. */
export function marvelsOf(w: World, city: number): Building[] {
  let q = known.get(w);
  if (q?.v !== w.bVersion) {
    q = { v: w.bVersion, by: [] };
    known.set(w, q);
  }
  q.by[city] ??= MARVEL_KEYS.flatMap((t) => w.of(city, t));
  return q.by[city].filter((b) => !b.dead);
}
/** Why this town may not start it, or ''. */
export function marvelIssue(w: World, c: City, t: MarvelId): string {
  // What came in crates may be put up again at any time.
  if (cratesOf(w, c, t)) return '';
  const o = holderOf(w, t);
  if (o)
    return o.id === c.id
      ? 'Une merveille ne se bâtit qu’une fois par carte : la vôtre est déjà là'
      : `Une seule par carte, et ${o.name} l’a déjà`;
  if (w.divine) return '';
  const busy = c.projects.some((q) => marvelOf(q.type)) || marvelsOf(w, c.id).some((b) => b.ready > w.tick);
  return busy ? 'Une merveille à la fois : finissez d’abord celle qui est en cours' : '';
}
/** The whole region hears about it: the race is on for the others. */
export function herald(w: World, c: City, t: string, x: number, y: number, saving: boolean) {
  const d = marvelOf(t);
  if (!d) return;
  w.say(
    c.id,
    'region',
    saving
      ? `${c.name} met de l’argent de côté pour une merveille : ${d.name}`
      : `${c.name} ouvre le chantier d’une merveille : ${d.name}`,
    { x, y, big: true },
  );
}

/** A day of visits. They come from the town, then from the whole region if a road leads here, farther with a line. */
export function visits(
  w: World,
  c: City,
  b: Building,
  d: Marvel,
  hands: number,
  k: number,
): { income: number; out: string } {
  const far = c.linked ? w.cities.reduce((s, q) => s + (q.id === c.id ? 0 : q.pop), 0) * 0.25 : 0,
    gates = (['station', 'airport', 'intl', 'port'] as const).filter((t) => w.of(c.id, t).some((q) => q.on)).length,
    // Everybody looks at the first; the fifth is one more monument in a town full of them.
    rank = marvelsOf(w, c.id).findIndex((q) => q.id === b.id),
    // Rain does not empty a tower, and a stormy sky makes a poor picture.
    sky = clamp(outside(w, c, 30), 0.35, 1),
    seen = Math.round(
      (c.pop * 0.08 + far * 0.12 * (1 + gates * 0.2)) *
        d.draw *
        sky *
        k *
        Math.min(1, hands / Math.min(d.jobs, 6)) *
        0.85 ** Math.max(0, rank),
    );
  return {
    income: seen * TICKET,
    out: `${seen} visiteurs venus voir : ${d.name}${sky < 0.5 ? ', sous un ciel peu engageant' : ''}`,
  };
}

/** The day it opens: a feast nobody forgets, neighbours who swallow hard, a line in the history of the town. */
export function marvelsDaily(w: World, c: City) {
  for (const b of marvelsOf(w, c.id)) {
    if (b.ready <= w.tick - TICKS_PER_DAY || b.ready > w.tick) continue;
    const d = marvelOf(b.type)!;
    c.boost += 6;
    tale(w, c, `${d.name} se dresse à ${c.name}. Il n’y en a pas d’autre`);
    w.say(c.id, 'city', `Inauguration à ${c.name} : ${d.name}. On vient de toute la région`, {
      x: b.x,
      y: b.y,
      big: true,
    });
    for (let i = 0; i < 12; i++)
      w.fx.push({
        k: 'firework',
        x: b.x + w.rng.range(-2, b.n + 2),
        y: b.y + w.rng.range(-2, b.n + 2),
        r: w.rng.range(0.8, 1.6),
      });
    for (const id of b.work) {
      const a = w.agents.get(id);
      if (a) remember(w, a, `A vu ouvrir : ${d.name}`, 12);
    }
  }
}

/**
 * Rich mayors of the computer dream of stone too, once in a life: a town that has all it needs and more savings than plans.
 * Returns the marvel to order, if any.
 */
export function legacy(w: World, c: City, spare: number): MarvelId | null {
  if (c.pop < 320 || c.projects.length || c.loans.length || (c.cool.marvel ?? 0) > w.day) return null;
  // Looked at once in a while, not every morning.
  c.cool.marvel = w.day + w.rng.int(6, 14);
  if (marvelsOf(w, c.id).length || spare < revenue(c) * 0.12 || !w.rng.chance(0.3)) return null;
  const l = MARVEL_KEYS.filter((t) => {
    const price = priceHere(w, c, t);
    return !lockOf(w, c, t) && !holderOf(w, t) && price < c.money * 2 + spare * DAYS_PER_YEAR * 3;
  });
  return l.length ? w.rng.pick(l) : null;
}
