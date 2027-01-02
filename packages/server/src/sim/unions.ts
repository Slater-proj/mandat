/**
 * Three unions, and what they want. Nobody is told to be angry: each demand weighs what the town really lives through,
 * members talk among themselves, and when patience runs out the union gives two days' notice of a strike. The mayor can
 * say yes, which changes something real and may upset another camp, give a word that is judged later, or let it come.
 */
import {
  AXES,
  BUILDINGS,
  DEMAND_KEYS,
  DEMANDS,
  type DemandId,
  demandOf,
  MARCH_AT,
  POLICIES,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  UNIONS,
  type UnionDTO,
} from '@mandat/shared';
import { clashOf } from './council.ts';
import { leasePrice } from './economy.ts';
import { classOf } from './estate.ts';
import { sealed } from './levers.ts';
import { most, notice, of } from './marches.ts';
import { remember } from './people.ts';
import { watchLaw } from './progress.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import { outOf, striking } from './strikes.ts';
import type { Agent, City, World } from './world.ts';

const SOCIAL = AXES.indexOf('social');
const BOSS = 0,
  HANDS = 1,
  PUBLIC = 2;
/** Anger from which a union talks of a strike, days between two of its strikes, and days a mayor's word holds. */
const FED_UP = 45,
  REST = 22,
  WORD = 24;
/** Nobody walks out of these: the whole town depends on them. Hospitals and fire stations keep every other post. */
const VITAL = new Set(['police', 'prison', 'bunker', 'barracks', 'rescue']),
  HALF = new Set(['hospital', 'fire', 'clinic']);
export interface Union {
  anger: number;
  /** Members, counted every night. */
  n: number;
  k: DemandId | '';
  /** Until this day the mayor's word is trusted, and what it was about. */
  word: number;
  over: DemandId | '';
  /** Day of its last strike, and of the last time it got something. */
  last: number;
  won: number;
}
export const newUnions = (day = 0): Union[] =>
  UNIONS.map(() => ({ anger: 12, n: 0, k: '', word: 0, over: '', last: day - 99, won: day }));

const jobOf = (w: World, a: Agent) => (a.job ? w.buildings.get(a.job) : undefined);
/** Runs a building for the town, as opposed to a shop, a factory or a company. */
const townsfolk = (w: World, a: Agent) => {
  const b = jobOf(w, a);
  return !!b && !b.firm && BUILDINGS[b.type].cat !== 'zone';
};
/** Camp of a citizen, whether they carry its card or not. -1: neither owner nor employee. */
export function campOf(w: World, a: Agent): number {
  const b = jobOf(w, a);
  if (!b) return -1;
  if (b.owner === a.id) return BOSS;
  return townsfolk(w, a) ? PUBLIC : classOf(w, a) < 4 ? HANDS : BOSS;
}
/** The union somebody belongs to. A card is a matter of conviction, and does not change from one day to the next. */
export function unionOf(w: World, a: Agent): number {
  const u = campOf(w, a);
  if (u < 0) return -1;
  const taste = u === BOSS ? 62 + a.op[SOCIAL] * -0.2 : (u === PUBLIC ? 40 : 30) + a.op[SOCIAL] * 0.35;
  return (a.id * 7919) % 100 < taste ? u : -1;
}

/** How much each demand weighs in this town now, 0 (nothing to ask) to 100. */
function weigh(w: World, c: City, k: DemandId): number {
  switch (k) {
    case 'charges':
      return (c.taxes.business - 9) * 7;
    case 'wageBill':
      return c.policies.includes('minWage') ? 34 : 0;
    case 'thieves':
      return (c.crime - 20) * 1.7;
    case 'wages':
      return c.policies.includes('minWage') ? 0 : 74 - low(w, c) * 0.55;
    case 'rents':
      return c.policies.includes('housingAid')
        ? 0
        : (100 * c.homeless) / Math.max(20, c.pop * 0.06) + (c.classes[0] / Math.max(1, c.pop)) * 60;
    case 'share': {
      // What the tills hold for each employee.
      let cash = 0,
        n = 0;
      for (const t of ['com', 'ind', 'off'] as const)
        for (const b of w.of(c.id, t)) {
          cash += Math.max(0, b.cash);
          n += b.work.length;
        }
      return n > 12 ? (cash / n - 70) * 0.6 : 0;
    }
    case 'funds': {
      const l = serving(w, c);
      return l.length ? (150 * l.filter((b) => b.fund === 0).length) / l.length : 0;
    }
    case 'pay':
      return (w.day - c.unions[PUBLIC].won) * 0.9 - 22;
    case 'sold':
      return [...w.buildings.values()].filter((b) => b.city === c.id && b.firm).length * 26;
  }
}
/** Buildings the town runs with people in them. */
const serving = (w: World, c: City) =>
  [...w.buildings.values()].filter(
    (b) => b.city === c.id && !b.dead && !b.firm && b.work.length > 0 && BUILDINGS[b.type].cat !== 'zone',
  );
/** Wage under which a quarter of the private employees live. */
function low(w: World, c: City): number {
  const l: number[] = [];
  for (const t of ['com', 'ind', 'off'] as const)
    for (const b of w.of(c.id, t))
      for (const id of b.work) {
        const a = w.agents.get(id);
        if (a) l.push(a.wage);
      }
  l.sort((p, q) => p - q);
  return l.length ? l[l.length >> 2] : 200;
}
/** What the town pays at once for a yes. */
export function priceOf(w: World, c: City, k: DemandId): number {
  switch (k) {
    case 'thieves':
      return 40 * w.of(c.id, 'com').length;
    case 'pay':
      return 45 * serving(w, c).reduce((n, b) => n + b.work.length, 0);
    case 'sold': {
      const b = sold(w, c);
      return b ? leasePrice(b, false) : 0;
    }
    default:
      return 0;
  }
}
const sold = (w: World, c: City) =>
  [...w.buildings.values()].filter((b) => b.city === c.id && b.firm).sort((p, q) => q.id - p.id)[0];

/** Every night: who carries a card, what they want most, and whether they have had enough. */
export function unionsDaily(w: World, c: City) {
  if (c.stoppage && !striking(w, c) && w.day > c.stoppage.day) c.stoppage = null;
  const card: Agent[][] = [[], [], []],
    trust = [0, 0, 0];
  for (const a of w.people(c.id)) {
    if (!a.job) continue;
    const u = unionOf(w, a);
    if (u < 0) continue;
    card[u].push(a);
    trust[u] += a.trust;
  }
  c.unions.forEach((q, u) => {
    q.n = card[u].length;
    const [k, v] = DEMAND_KEYS.filter((d) => DEMANDS[d].u === u)
      .map((d) => [d, clamp(weigh(w, c, d))] as const)
      .reduce((p, d) => (d[1] > p[1] ? d : p));
    q.k = v > 12 && q.n >= 3 ? k : '';
    if (q.word && w.day >= q.word) judge(w, c, q, u);
    const calm = q.word > w.day ? 30 : 0,
      aim = q.k ? v * 0.75 + (52 - trust[u] / Math.max(1, q.n)) * 0.7 - calm : 0;
    q.anger = clamp(q.anger + (aim - q.anger) * 0.12);
  });
  if (c.pop < 110 || c.policies.includes('martial') || of(w, c) || c.stoppage) return;
  const u = c.unions
    .map((q, i) => [q.anger, i] as const)
    .filter(([v, i]) => v > FED_UP && c.unions[i].k && w.day - c.unions[i].last >= REST)
    .sort((p, q) => q[0] - p[0])[0];
  if (u && w.rng.chance(clamp((u[0] - FED_UP) / 110 + 0.05, 0, 0.3))) walkout(w, c, u[1], card[u[1]]);
}
/** A word given is a debt: kept, it earns respect. Forgotten, nobody will believe the next one. */
function judge(w: World, c: City, q: Union, u: number) {
  const kept = !q.over || weigh(w, c, q.over) <= 12;
  q.anger = clamp(q.anger + (kept ? -20 : 26));
  if (!kept) {
    c.cool[`heard:${q.over}`] = w.day + 30;
    w.say(c.id, 'politics', `${UNIONS[u].name} accuse ${c.mayorName} d’avoir oublié sa parole à ${c.name}`, {
      big: c.player > 0,
    });
  }
  q.word = 0;
  q.over = '';
}
/** Gives notice: in two days, on a working day, posts stay empty and the street fills up. */
export function walkout(w: World, c: City, u: number, members?: Agent[]): boolean {
  const q = c.unions[u],
    hall = w.of(c.id, 'hall')[0];
  if (!q.k || !hall || of(w, c)) return false;
  const card = new Set(members ?? [...w.people(c.id)].filter((a) => unionOf(w, a) === u)),
    // The angrier the union and the colder towards the mayor, the more of them give up a day's pay. Colleagues without a
    // card follow when they feel the same.
    out = [...w.people(c.id)].filter((a) => {
      if (campOf(w, a) !== u) return false;
      const b = jobOf(w, a)!;
      if (VITAL.has(b.type) || (HALF.has(b.type) && a.id % 2)) return false;
      return w.rng.chance(
        clamp((card.has(a) ? 0.35 : -0.05) + q.anger / 130 + (50 - a.trust) / (card.has(a) ? 160 : 90), 0.03, 0.96),
      );
    });
  let day = w.day + 2;
  while (day % 7 >= 5) day++;
  const who = new Set(out.map((a) => a.id)),
    m = notice(w, c, q.k, crowd(w, c, u, out), u, day);
  if (!m) return false;
  // A shop with its shutter down has no use for its staff.
  if (u === BOSS)
    for (const a of out) {
      const b = jobOf(w, a);
      if (b?.owner === a.id) for (const id of b.work) who.add(id);
    }
  for (const id of m.who) if (w.agents.get(id)?.job) who.add(id);
  c.stoppage = { u, day, who: [...who] };
  q.last = day;
  w.say(
    c.id,
    'economy',
    `${UNIONS[u].name} appelle à la grève à ${c.name} dans ${day - w.day} jours : « ${DEMANDS[q.k].slogan} »`,
    { x: hall.x, y: hall.y, big: c.player > 0 },
  );
  return true;
}
/** Those who will walk: the strikers first, then retired people, students and jobless ones who feel the same. */
function crowd(w: World, c: City, u: number, out: Agent[]): Agent[] {
  const cap = most(c),
    l = out.filter((a) => (a.id * 31) % 10 < 8);
  if (u !== BOSS)
    for (const a of w.people(c.id)) {
      if (l.length >= cap) break;
      if (!a.job && w.age(a) >= 16 && !a.jail && !a.way && a.trust < 46 && a.op[SOCIAL] > -10) l.push(a);
    }
  return l;
}
/** How many posts are empty today, for the accounts and the news. */
export function toll(w: World, c: City): { n: number; p: number } {
  if (!c.stoppage) return { n: 0, p: 0 };
  let n = 0,
    all = 0;
  const l = outOf(c.stoppage);
  for (const a of w.people(c.id))
    if (a.job) {
      all++;
      if (l.has(a.id)) n++;
    }
  return { n, p: Math.round((100 * n) / Math.max(1, all)) };
}

/** The mayor answers a union, strike or no strike. */
export function treat(w: World, c: City, u: number, v: 'grant' | 'word'): Result {
  const q = c.unions[u],
    k = q.k;
  if (!k) return no(`${UNIONS[u].name} ne demande rien en ce moment`);
  if (v === 'word') {
    if (q.word) return no('Votre parole est déjà donnée : tenez-la');
    q.word = w.day + WORD;
    q.over = k;
    q.anger = clamp(q.anger - ((c.cool[`heard:${k}`] ?? 0) > w.day ? 4 : 18));
    return ok(`Parole donnée : ${UNIONS[u].name} attend un geste avant ${WORD} jours`);
  }
  const cost = priceOf(w, c, k);
  if (cost && c.money < cost) return no(`Il faut ${cost.toLocaleString('fr-FR')} €`);
  const why = grant(w, c, k);
  if (why) return no(why);
  c.money -= cost;
  q.anger = clamp(q.anger - 55);
  q.won = w.day;
  q.word = 0;
  q.over = '';
  for (const a of w.people(c.id)) {
    const camp = campOf(w, a);
    if (camp === u) a.trust = clamp(a.trust + (unionOf(w, a) === u ? 7 : 3));
    // A yes to the workers is a bill for the shopkeepers, and the other way round.
    else if ((camp === BOSS && u === HANDS) || (camp === HANDS && k === 'wageBill')) a.trust = clamp(a.trust - 5);
  }
  if (u === HANDS) c.unions[BOSS].anger = clamp(c.unions[BOSS].anger + 14);
  if (k === 'wageBill') c.unions[HANDS].anger = clamp(c.unions[HANDS].anger + 26);
  // Won before it began: everybody goes to work.
  const m = of(w, c);
  if (m?.union === u && w.tick < m.at) {
    w.marches = w.marches.filter((x) => x !== m);
    c.stoppage = null;
  } else if (m?.union === u) {
    m.heat = clamp(m.heat - 45);
    m.until = Math.min(m.until, w.tick + TICKS_PER_HOUR);
  }
  w.say(c.id, 'politics', `Accord à ${c.name} entre la mairie et ${UNIONS[u].name}. ${DEMANDS[k].deal}`, {
    big: c.player > 0,
  });
  return ok(`Accord signé : ${DEMANDS[k].name.toLowerCase()}`, cost);
}
/** Makes it real. Returns why it cannot be, or ''. */
function grant(w: World, c: City, k: DemandId): string {
  const law = (id: string, on: boolean) => {
    const clash = on ? clashOf(c, id) : '';
    if (clash) return `Incompatible avec : ${POLICIES[clash].name}`;
    const why = sealed(c, id, on);
    if (why) return why;
    if (on && !c.policies.includes(id)) c.policies.push(id);
    if (!on) c.policies = c.policies.filter((q) => q !== id);
    watchLaw(w, c, id, on);
    return '';
  };
  switch (k) {
    case 'charges':
      c.taxes.business = Math.max(5, c.taxes.business - 3);
      return '';
    case 'wageBill':
      return law('minWage', false);
    case 'wages':
      return law('minWage', true);
    case 'rents':
      return law('housingAid', true);
    case 'thieves':
      for (const b of w.of(c.id, 'com')) b.cash += 40;
      for (const b of w.of(c.id, 'police')) b.fund = 2;
      return '';
    case 'share':
      for (const t of ['com', 'ind', 'off'] as const)
        for (const b of w.of(c.id, t)) {
          const n = b.work.length,
            sum = n ? Math.max(0, b.cash) * 0.45 : 0;
          if (sum < n) continue;
          b.cash -= sum;
          for (const id of b.work) {
            const a = w.agents.get(id);
            if (!a) continue;
            a.money += sum / n;
            if (w.rng.chance(0.3)) remember(w, a, 'Une prime, enfin', 14);
          }
        }
      return '';
    case 'funds':
      for (const b of serving(w, c)) if (b.fund === 0) b.fund = 1;
      return '';
    case 'pay':
      for (const b of serving(w, c))
        for (const id of b.work) {
          const a = w.agents.get(id);
          if (a) a.wage = Math.round(a.wage * 1.06);
          if (a && w.rng.chance(0.3)) remember(w, a, 'La mairie nous a augmentés', 12);
        }
      return '';
    case 'sold': {
      const b = sold(w, c);
      if (!b) return 'Aucun service n’est vendu';
      b.firm = null;
      b.shut = false;
      w.dirtyBuildings.add(b.id);
      return '';
    }
  }
}
/** What a computer mayor or a deputy says to the unions before it comes to a strike. Null: nothing, let them come. */
export function parley(w: World, c: City): { u: 0 | 1 | 2; v: 'grant' | 'word' } | null {
  const p = c.persona;
  for (const u of [BOSS, HANDS, PUBLIC] as const) {
    const q = c.unions[u];
    if (!q.k || q.anger < 34) continue;
    // Left-leaning mayors listen to those who work, right-leaning ones to those who employ, the skilled to whoever is right.
    const lean = (u === BOSS ? -p.social : p.social) + (p.skill - 50) * 0.5,
      soon = c.stoppage?.u === u && c.stoppage.day > w.day;
    if (lean + q.anger * 0.4 > (soon ? 28 : 48) && priceOf(w, c, q.k) < c.money * 0.25) return { u, v: 'grant' };
    if (!q.word && p.skill > 35 && lean > -30 && (soon || q.anger > 44)) return { u, v: 'word' };
  }
  return null;
}
export const unionsDTO = (w: World, c: City): UnionDTO[] =>
  c.unions.map((q) => ({ n: q.n, a: Math.round(q.anger), k: q.k, cost: q.k ? priceOf(w, c, q.k) : 0, word: q.word }));
/** Tick at which the strikers of a day gather. */
export const gathering = (day: number) => day * TICKS_PER_DAY + MARCH_AT * TICKS_PER_HOUR;
/** Whether a cause comes from a union rather than from the inhabitants. */
export const called = (k: string) => !!demandOf(k);
