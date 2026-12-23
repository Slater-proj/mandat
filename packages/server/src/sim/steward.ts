/**
 * What a well-kept town hall does besides building: borrowing for a reason, giving districts their own laws, and opening
 * a tramway once the town is large enough. Same commands as a player, nothing more.
 */
import { instalment, LOCAL_KEYS, LOCAL_LAWS, type LocalLaw, MAX_ROUTES, rateFor } from '@mandat/shared';
import { apply } from './commands.ts';
import type { Rect } from './edit.ts';
import { offer, owed, revenue, scoreOf } from './finance.ts';
import { AXES } from './quarters.ts';
import { clamp } from './rng.ts';
import { atWar } from './war.ts';
import type { City, Persona, World } from './world.ts';

const total = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
/**
 * An autonomous mayor borrows for a reason: works the city needs, or an army when the enemy is at the gates. Never to pay
 * for the end of the month, unless there is no other way.
 */
export function treasurer(w: World, c: City, need: number) {
  const day = revenue(c),
    flow = total(c.income) - total(c.expense);
  if (c.loans.length && c.money > owed(c) + 9000) {
    apply(w, c, { k: 'repay', id: c.loans[0].id });
    return;
  }
  const war = atWar(w, c.id);
  if (c.loans.length || (!need && !war) || c.money > need * 1.1 + 1500 || !w.rng.chance(0.25)) return;
  if (flow < day * 0.08 && !war) return;
  const want = Math.min(Math.max(need * 1.2 + 1500 - c.money, war ? day * 5 : 0), day * 9);
  // The cheapest lender who accepts.
  for (const k of ['city', 'bond', 'bank'] as const)
    for (const o of k === 'city' ? w.cities.filter((q) => q.founded && q !== c && !q.player).map((q) => q.id) : [-1]) {
      const q = offer(w, c, k, o),
        sum = Math.min(want, q.max);
      if (sum < Math.max(1000, want * 0.5)) continue;
      if (instalment(sum, rateFor(k, scoreOf(w, c), 2), 48) > Math.max(flow, war ? day * 0.15 : 0) * 0.5) continue;
      apply(w, c, { k: 'loan', from: k, city: o, sum: Math.round(sum), days: 48 });
      return;
    }
}
/** NPC mayors draw one district around the town hall, then rule it as they see fit. */
export function townPlanner(w: World, c: City, p: Persona) {
  const r = w.rng;
  if (c.pop < 180 || !r.chance(0.02)) return;
  if (!c.quarters.length) {
    apply(w, c, {
      k: 'quarter',
      name: r.pick(['Vieille ville', 'Le Centre', 'Quartier de la Mairie', 'Cœur de ville']),
    });
    apply(w, c, { k: 'quarterPaint', id: c.quarters[0].id, ...clip(c.x - 7, c.y - 7, c.x + 9, c.y + 9) });
    return;
  }
  if (c.quarters.length < 3 && c.pop > 420 && r.chance(0.3)) {
    const far = w.of(c.id, r.chance(0.5) ? 'ind' : 'res').filter((b) => !w.quarter[w.cellOf(b)]);
    if (!far.length) return;
    const b = r.pick(far),
      name = r.pick(
        b.type === 'ind'
          ? ['Les Ateliers', 'La Zone Nord', 'Les Docks']
          : ['Les Tilleuls', 'Belair', 'La Colline', 'Les Vergers', 'Bellevue'],
      );
    if (apply(w, c, { k: 'quarter', name }).ok)
      apply(w, c, {
        k: 'quarterPaint',
        id: c.quarters[c.quarters.length - 1].id,
        ...clip(b.x - 6, b.y - 6, b.x + 6, b.y + 6),
      });
    return;
  }
  const q = r.pick(c.quarters),
    mind = [p.eco, p.security, p.social, p.tradition, p.liberty],
    want = (k: LocalLaw) => {
      let s = (q.polls[k] - 50) * 0.5;
      AXES.forEach((a, i) => {
        s += ((LOCAL_LAWS[k].vec[a] ?? 0) * mind[i]) / 60;
      });
      if (k === 'calm') s += (q.noise - 22) * 0.8;
      if (k === 'cameras') s += (q.danger - 12) * 1.2;
      if (k === 'lowEmission') s += (q.pollution - 14) * 1.2;
      if (k === 'rentCap') s += (c.realty.index - 1.3) * 16;
      return s;
    },
    best = LOCAL_KEYS.filter((k) => !q.laws.includes(k)).sort((a, b) => want(b) - want(a))[0],
    bad = q.laws.find((k) => want(k) < -14);
  if (bad) apply(w, c, { k: 'quarterLaw', id: q.id, law: bad, on: false });
  else if (best && want(best) > 16 && q.laws.length < 3)
    apply(w, c, { k: 'quarterLaw', id: q.id, law: best, on: true });
}
const clip = (x0: number, y0: number, x1: number, y1: number): Rect => {
  const f = (v: number) => clamp(v, 0, 159);
  return { x0: f(x0), y0: f(y0), x1: f(x1), y1: f(y1) };
};
/** A line from home to work: the farthest homes, the town hall, then the largest employers. */
export function lineBuilder(w: World, c: City, p: Persona, reserve: number) {
  const r = w.rng;
  if (c.pop < 300 || !r.chance(0.015) || !w.of(c.id, 'bus').some((b) => b.on)) return;
  const own = w.routes.filter((q) => q.city === c.id);
  // A line nobody takes is closed.
  const idle = own.find((q) => q.cash < q.cost * 0.15 && q.day < w.day - 24);
  if (idle) {
    apply(w, c, { k: 'dropRoute', id: idle.id });
    return;
  }
  if (own.length >= Math.min(MAX_ROUTES, 1 + c.pop / 500)) return;
  const H = w.of(c.id, 'hall')[0],
    far = (l: { x: number; y: number; road: number; id: number }[]) =>
      l.filter((b) => b.road >= 0).sort((a, b) => Math.hypot(b.x - c.x, b.y - c.y) - Math.hypot(a.x - c.x, a.y - c.y)),
    homes = far(w.of(c.id, 'res')),
    work = far([...w.of(c.id, 'ind'), ...w.of(c.id, 'univ'), ...w.of(c.id, 'hospital')]);
  if (!H || H.road < 0 || homes.length < 6 || !work.length) return;
  const from = homes[r.int(0, homes.length >> 2)],
    to = work[r.int(0, work.length >> 1)],
    type = c.pop > 650 && c.money > 16000 + reserve && p.eco > -20 ? 'tram' : 'bus',
    a = w.roads.path(from.road, H.road),
    b = w.roads.path(H.road, to.road);
  if (!a || !b || a.length < 8) return;
  const way = [...a, ...b.slice(1)],
    stops = way.filter((_, i) => i % 8 === 0 || i === way.length - 1).slice(0, 12);
  if (new Set(stops).size < 3) return;
  if (c.money > 3000 + reserve) apply(w, c, { k: 'route', type, stops: [...new Set(stops)], veh: 2 });
}
