/**
 * What a well-kept town hall does besides building: borrowing for a reason, giving districts their own laws, and opening
 * a tramway once the town is large enough. Same commands as a player, nothing more.
 */
import {
  type BType,
  BUILDINGS,
  cx,
  cy,
  instalment,
  isFluid,
  isTunable,
  LEASABLE,
  LOCAL_KEYS,
  LOCAL_LAWS,
  type LocalLaw,
  MAP,
  MAX_ROUTES,
  METRO_GAP,
  METRO_POP,
  POLICIES,
  purseDef,
  RECIPES,
  type Resource,
  rateFor,
  VEINS,
} from '@mandat/shared';
import { apply } from './commands.ts';
import { lockOf, priceHere } from './crafts.ts';
import { priceNow } from './economy.ts';
import type { Rect } from './edit.ts';
import { offer, owed, revenue, scoreOf } from './finance.ts';
import { holding } from './levers.ts';
import { type Deposit, veinsOf, veinUnder, whereToLook } from './minerals.ts';
import { bottleneck } from './parking.ts';
import { purseOf } from './purse.ts';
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
  // Some never owe anything, others build a town on credit.
  const way = purseDef(purseOf(w, c));
  if (!way.credit && !war) return;
  if (
    c.loans.length >= (way.credit > 0.8 ? 2 : 1) ||
    (!need && !war) ||
    c.money > need * 1.1 + 1500 ||
    !w.rng.chance(0.25)
  )
    return;
  if (flow < day * (way.credit > 0.6 ? 0.03 : 0.08) && !war) return;
  const want = Math.min(Math.max(need * 1.2 + 1500 - c.money, war ? day * 5 : 0), day * 9);
  // The cheapest lender who accepts.
  for (const k of ['city', 'bond', 'bank'] as const)
    for (const o of k === 'city' ? w.cities.filter((q) => q.founded && q !== c && !q.player).map((q) => q.id) : [-1]) {
      const q = offer(w, c, k, o),
        sum = Math.min(want, q.max);
      if (sum < Math.max(1000, want * 0.5)) continue;
      if (
        instalment(sum, rateFor(k, scoreOf(w, c), 2), 48) >
        Math.max(flow, war ? day * 0.15 : 0) * Math.max(0.3, way.credit)
      )
        continue;
      apply(w, c, { k: 'loan', from: k, city: o, sum: Math.round(sum), days: 48 });
      return;
    }
}
/** Sites a town in the red can live without for a while, when it has too many or too few people for them. */
const SPARE: BType[] = [
  'fair',
  'mall',
  'arcade',
  'bowling',
  'range',
  'cinema',
  'ski',
  'lookout',
  'riviera',
  'zoo',
  'museum',
  'pool',
  'stadium',
  'airport',
  'intl',
  'univ',
  'port',
  'prison',
  'courthouse',
  'culture',
  'rescue',
  'temple',
];
/** What a town can do about its accounts. Which comes first is a matter of convictions. */
type Cut = 'laws' | 'taxes' | 'funds' | 'doors';
const PAUSES: Record<Cut, number> = { laws: 1, taxes: 2, funds: 1, doors: 6 };
/** The left taxes before it closes, the right closes before it taxes, everybody else begins with the laws. */
const priorities = (p: Persona): Cut[] =>
  p.social > 25
    ? ['taxes', 'laws', 'funds', 'doors']
    : p.social < -20
      ? ['laws', 'funds', 'doors', 'taxes']
      : ['laws', 'taxes', 'funds', 'doors'];
const CUTS: Record<Cut, (w: World, c: City) => boolean> = {
  laws(w, c) {
    const law = c.policies
      .filter((p) => !holding(c, p) && POLICIES[p].perCap > 0.15 && (c.cool[`thrift-${p}`] ?? 0) <= w.day)
      .sort((a, b) => POLICIES[b].perCap - POLICIES[a].perCap)[0];
    if (!law) return false;
    // The council may refuse: no point in asking again every morning.
    c.cool[`thrift-${law}`] = w.day + 10;
    if (!apply(w, c, { k: 'policy', id: law, on: false }).ok) return false;
    // What was too expensive once will be for a while.
    c.cool[`thrift-${law}`] = w.day + 72;
    return true;
  },
  taxes(w, c) {
    const t = c.taxes;
    return (
      t.income < 16 &&
      apply(w, c, {
        k: 'tax',
        income: t.income + 1,
        property: Math.min(15, t.property + 1),
        business: Math.min(13, t.business + 0.5),
      }).ok
    );
  },
  /** Every service makes do with less before any of them closes. */
  funds(w, c) {
    const b = [...w.buildings.values()]
      .filter((q) => q.city === c.id && q.fund > 0 && !q.shut && !q.dead && !q.firm && isTunable(q.type))
      .sort((x, y) => BUILDINGS[y.type].upkeep - BUILDINGS[x.type].upkeep || x.id - y.id)[0];
    return !!b && apply(w, c, { k: 'tune', id: b.id, mode: b.mode, fund: 0 }).ok;
  },
  /** The most expensive door first, never the last of what keeps people alive. */
  doors(w, c) {
    const b = SPARE.flatMap((t) => w.of(c.id, t))
      .filter((q) => !q.shut && !q.dead && !q.firm && BUILDINGS[q.type].upkeep > 40)
      .sort((x, y) => BUILDINGS[y.type].upkeep - BUILDINGS[x.type].upkeep || x.id - y.id)[0];
    if (!b || !apply(w, c, { k: 'tune', id: b.id, shut: true }).ok) return false;
    w.say(
      c.id,
      'economy',
      `${c.name} n’a plus un sou et ferme jusqu’à nouvel ordre : ${BUILDINGS[b.type].name.toLowerCase()}`,
      { x: b.x, y: b.y },
    );
    return true;
  },
};
/**
 * A town in the red tightens its belt, one decision a day. When it wakes up depends on who holds the purse: some see the
 * hole coming two weeks ahead, others deny it until the wages are late. Whatever closed opens again when money is back.
 */
export function austerity(w: World, c: City): void {
  const flow = total(c.income) - total(c.expense),
    day = revenue(c),
    k = purseDef(purseOf(w, c));
  if (c.money > 6000 && flow > 0) {
    const b = SPARE.flatMap((t) => w.of(c.id, t)).find((q) => q.shut && flow > BUILDINGS[q.type].upkeep * 1.5);
    if (b) apply(w, c, { k: 'tune', id: b.id, shut: false });
    return;
  }
  // At war the army comes first, until nobody lends any more.
  const war = atWar(w, c.id),
    coming = !war && k.foresight > 0 && flow < 0 && c.money + flow * k.foresight < 0;
  if (!coming && c.money > (war ? -5000 : -500 - day * k.denial)) return;
  // The smallest one that fills the hole, or else the one that fills most of it.
  const paid = c.projects.filter((q) => q.paid > 0).sort((a, b) => a.paid - b.paid),
    site = paid.find((q) => q.paid >= -c.money) ?? paid[paid.length - 1] ?? c.projects[0];
  // Seen early enough, a hole is filled without giving up what is already half built.
  if (site && c.money < 0) {
    apply(w, c, { k: 'dropProject', id: site.id });
    return;
  }
  if (flow > day * 0.06) return;
  for (const cut of priorities(c.persona)) {
    if ((c.cool[`cut-${cut}`] ?? 0) > w.day || !CUTS[cut](w, c)) continue;
    c.cool[`cut-${cut}`] = w.day + PAUSES[cut];
    return;
  }
}
/** Money a factory would make in a day at today's prices, everything bought on the market. */
export function margin(w: World, t: BType): number {
  const q = RECIPES[t];
  if (!q) return 0;
  const cost = (Object.entries(q.from) as [Resource, number][]).reduce((s, [k, v]) => s + v * priceNow(w, k), 0);
  return BUILDINGS[t].jobs[0] * 0.8 * q.rate * (priceNow(w, q.out) * 0.85 - cost * 1.12) - BUILDINGS[t].upkeep;
}
type Builder = (t: BType, site?: Deposit) => boolean;
/**
 * The economy as an autonomous mayor sees it: look for what the ground hides, dig it, build the factory that needs it,
 * sign what can be delivered, and call a company when the coffers are empty.
 */
export function industrialist(w: World, c: City, p: Persona, reserve: number, build: Builder) {
  const r = w.rng,
    n = (t: BType) => w.of(c.id, t).length + c.projects.filter((q) => q.type === t).length,
    spare = c.money - reserve;
  if (c.pop < 120 || !c.linked) return;
  // Contracts: only what the city already makes, and never for a price below the market.
  for (const o of w.market.orders)
    if (
      o.city < 0 &&
      o.sell &&
      c.made[o.k] - c.used[o.k] + c.stock[o.k] / o.days > o.amount * 1.1 &&
      o.price > priceNow(w, o.k) * 0.9 &&
      (!o.dark || p.honest < 35) &&
      r.chance(0.3)
    )
      if (apply(w, c, { k: 'contract', id: o.id, yes: true }).ok) break;
  if (!r.chance(0.55)) return;
  const veins = veinsOf(w, c),
    dug = new Set([...w.of(c.id, 'mine'), ...w.of(c.id, 'well'), ...w.of(c.id, 'rig')].map((b) => veinUnder(w, b)?.id)),
    free = veins.filter((v) => v.k !== 'stone' && !dug.has(v.id) && v.left > v.size * 0.08),
    // Plants need people who have nothing to do yet.
    idle = c.adults - c.seniors - c.employed,
    // One industrial site at a time, next to whatever the town is paying for already: the larger it is, the more it carries.
    roomy = c.projects.length < 3 + Math.floor(c.pop / 500) && !c.projects.some((q) => LEASABLE.includes(q.type)),
    sites = n('mine') + n('well') + n('rig');
  if (free.length < 2 && c.surveys < 18 && spare > 2600 && r.chance(0.3)) {
    const [x, y] = whereToLook(w, c);
    apply(w, c, { k: 'survey', x, y });
    return;
  }
  // Furnaces before current is how a town ends up under a forest of windmills.
  if (c.power[0] < c.power[1] * 1.15) return;
  if (free.length && sites < c.pop / 150 + 0.4 - Math.max(0, p.eco) / 90 && roomy) {
    // A site for every hundred and fifty people; ecologists look at the hill and hesitate.
    const worth = (v: Deposit) =>
        VEINS[v.k].yield * priceNow(w, v.k) * Math.min(1, v.left / 9000) - Math.hypot(v.x - c.x, v.y - c.y) * 0.25,
      // Where no road can go, the next best one will do.
      v = free
        .filter((q) => (!q.sea || w.of(c.id, 'port').length) && (c.cool[`vein-${q.id}`] ?? 0) <= w.day)
        .sort((a, b) => worth(b) - worth(a))[0],
      t: BType = v?.sea ? 'rig' : v && isFluid(v.k) ? 'well' : 'mine';
    if (v && !lockOf(w, c, t)) {
      // Paid day after day, out of what the city earns.
      if (total(c.income) - total(c.expense) < priceHere(w, c, t) / 40) return;
      if (!build(t, v)) c.cool[`vein-${v.id}`] = w.day + 24;
      return;
    }
  }
  if (idle > 14 && roomy && r.chance(0.4)) {
    const l = (['steelworks', 'refinery', 'chipworks', 'carworks'] as const)
        .filter((t) => !lockOf(w, c, t) && (c.cool[`site-${t}`] ?? 0) <= w.day)
        // Its own ore, coal or oil makes a factory twice as tempting.
        .map((t) => {
          const own = Object.keys(RECIPES[t]!.from).filter((k) => c.made[k as Resource] > 4).length;
          return [
            t,
            margin(w, t) * (1 + own * 0.7) - n(t) * 420 - Math.max(0, p.eco) * BUILDINGS[t].pollution * 0.8,
          ] as const;
        })
        .sort((a, b) => b[1] - a[1]),
      [t, gain] = l[0] ?? [];
    if (t && gain! > 90 && BUILDINGS[t].jobs[0] < idle * 1.3 && c.pop > 240) {
      if (!build(t)) c.cool[`site-${t}`] = w.day + 16;
      return;
    }
  }
  if (
    c.pop > 420 &&
    !n('exchange') &&
    c.trade.exports + (c.income['Ventes de ressources'] ?? 0) > 900 &&
    !lockOf(w, c, 'exchange')
  )
    build('exchange');
  // Weapons for sale: a matter of prices, and of what the mayor can live with.
  for (const b of w.of(c.id, 'arms')) {
    const mode = !atWar(w, c.id) && margin(w, 'arms') > 120 && p.security > 0 && p.honest < 70 ? 1 : 0;
    if (b.mode !== mode) apply(w, c, { k: 'tune', id: b.id, mode });
  }
  // Empty coffers and no taste for public companies: somebody else will run it.
  if (c.money < 300 && p.social < 10 && r.chance(0.3))
    for (const t of LEASABLE)
      for (const b of w.of(c.id, t)) if (!b.firm && apply(w, c, { k: 'lease', id: b.id, on: true }).ok) return;
  // A bankrupt site comes back closed: reopened when there is money again.
  for (const t of LEASABLE)
    for (const b of w.of(c.id, t)) if (b.shut && spare > 5000) apply(w, c, { k: 'tune', id: b.id, shut: false });
  if (r.chance(0.05)) {
    const v = p.social > 30 ? 6 : p.liberty > 35 ? 0 : 3;
    if (v !== c.tariff) apply(w, c, { k: 'tariff', v });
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
  const f = (v: number) => clamp(v, 0, MAP - 1);
  return { x0: f(x0), y0: f(y0), x1: f(x1), y1: f(y1) };
};
/** Streets that cannot take the crowd any more are widened, one stretch at a time, where it is worst. */
export function unclog(w: World, c: City, reserve: number) {
  if (c.pop < 150 || c.traffic < 18 || c.money < 1200 + Math.min(reserve, 600) || !w.rng.chance(0.2)) return;
  const q = bottleneck(w, c);
  if (!q || q.load < 1.4) return;
  if (apply(w, c, { k: 'road', level: 2, swap: true, x0: q.x0, y0: q.y0, x1: q.x1, y1: q.y1 }).ok)
    w.say(c.id, 'city', `${c.name} élargit une rue engorgée`, { x: q.x0, y: q.y0 });
}
/** A line from home to work: the farthest homes, the town hall, then the largest employers. */
export function lineBuilder(w: World, c: City, p: Persona, reserve: number) {
  const r = w.rng;
  // The worse the streets, the sooner somebody draws a line.
  if (c.pop < 300 || !r.chance(0.015 + c.traffic / 2500) || !w.of(c.id, 'bus').some((b) => b.on)) return;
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
    rich = c.money - reserve,
    deep = c.pop > METRO_POP * 1.4 && rich > 60000 && !own.some((q) => q.k === 'metro'),
    type = c.pop > 650 && c.money > 16000 + reserve && p.eco > -20 ? 'tram' : 'bus',
    a = w.roads.path(from.road, H.road),
    b = w.roads.path(H.road, to.road);
  if (!a || !b || a.length < 8) return;
  if (deep) {
    // The first line crosses the town from the last homes to the works, by the town hall.
    const all = [...a, ...b.slice(1)].filter((i) => w.road[i] === 1 || w.road[i] === 2),
      line: number[] = [];
    for (const i of all)
      if (!line.length || Math.min(...line.map((j) => Math.hypot(cx(i) - cx(j), cy(i) - cy(j)))) > METRO_GAP + 3)
        line.push(i);
    if (line.length > 2 && apply(w, c, { k: 'route', type: 'metro', stops: line.slice(0, 10), veh: 3 }).ok) return;
  }
  const way = [...a, ...b.slice(1)],
    stops = way.filter((_, i) => i % 8 === 0 || i === way.length - 1).slice(0, 12);
  if (new Set(stops).size < 3) return;
  if (c.money > 3000 + reserve) apply(w, c, { k: 'route', type, stops: [...new Set(stops)], veh: 2 });
}
