/**
 * Needs of each social class, once a day. People who find what they expect feel well, learn, earn more and climb;
 * the next class hears about it and comes. People who do not go and buy it elsewhere, which keeps them where they are,
 * and in the end they leave. Nothing here is invented: every need reads a service or a stock that already exists.
 */
import {
  ADULT,
  BASKET,
  type BType,
  BUILDINGS,
  CLASSES,
  cx,
  cy,
  ENOUGH,
  filled,
  isMarvel,
  NEED_IDS,
  NEEDS_OF_LIFE,
  type NeedId,
  type NeedsDTO,
  NOTICE,
  OPENS,
  RESOURCES,
  RETIRE,
  RUNGS,
  SHUTS,
} from '@mandat/shared';
import { cutOff } from './economy.ts';
import { classOf } from './estate.ts';
import { lively } from './listing.ts';
import { mark, remember } from './people.ts';
import { clamp } from './rng.ts';
import { hands } from './strikes.ts';
import { efficiency } from './works.ts';
import type { Agent, Building, City, World } from './world.ts';

const share = (v: number) => clamp(v, 0, 1);
/** Service level from which a home counts as well served. */
const SERVED = 35;
/** Side of the squares used to say where a need is missed, in cells. */
const PATCH = 12;
const TOP = RUNGS.length - 1;

// --- What the town offers --------------------------------------------------------------------------
const open = (w: World, c: City, t: BType) => w.of(c.id, t).some((b) => b.on);
const kinds = (w: World, c: City, l: BType[]) => l.reduce((n, t) => n + (open(w, c, t) ? 1 : 0), 0);
const PLAY: BType[] = [
    'sports',
    'pool',
    'stadium',
    'zoo',
    'fair',
    'riviera',
    'ski',
    'lookout',
    'trail',
    'cinema',
    'bowling',
    'arcade',
    'gym',
    'range',
    'pitch',
    'mall',
  ],
  ART: BType[] = ['culture', 'library', 'museum', 'temple'],
  TABLE: BType[] = ['farm', 'vfarm', 'port', 'market'];
/** What does not depend on the address: opened once a day, then read for every home. */
function offer(w: World, c: City): Partial<Record<NeedId, number>> {
  const P = Math.max(1, c.pop),
    beds =
      w.of(c.id, 'clinic').reduce((s, b) => s + (b.on ? 380 * efficiency(w, b) : 0), 0) +
      w.of(c.id, 'hospital').reduce((s, b) => s + (b.on ? 1300 * efficiency(w, b) : 0), 0),
    food = kinds(w, c, TABLE),
    art = kinds(w, c, ART) + (marvel(w, c) ? 1 : 0) + (lively(w, c) ? 1 : 0),
    s = c.needs.shop,
    rich = (c.classes[3] ?? 0) + (c.classes[4] ?? 0),
    made = rich ? (c.used.chips * RESOURCES.chips.price + c.used.cars * RESOURCES.cars.price) / (rich * TASTE) : 0;
  return {
    food: cutOff(w, c) && c.stock.food < P * 0.5 ? share(c.stock.food / (P * 0.5)) : 1,
    care: share(beds / P),
    school: share(c.schooled / 80),
    // Full shelves first; what comes from the next street rather than from a lorry makes the difference.
    goods: s.want ? share((s.room * BUSY) / s.want) * (0.55 + 0.45 * share(s.local / s.want)) : 1,
    safe: 1 - share((c.crime - 25) / 50) * 0.6,
    menu: share([0.35, 0.6, 0.85, 1][Math.min(3, food)]),
    fun: 0.6 + 0.4 * share(kinds(w, c, PLAY) / (P < 500 ? 1 : 2)),
    move: 1 - share((c.traffic - 35) / 50) * 0.5,
    culture: [0, 0.45, 0.8, 1][Math.min(3, art)],
    luxe: Math.max(
      share(made),
      open(w, c, 'airport') || open(w, c, 'intl') ? 0.85 : open(w, c, 'port') ? 0.65 : c.linked ? 0.35 : 0,
    ),
  };
}
const marvel = (w: World, c: City) => {
  for (const b of w.buildings.values()) if (b.city === c.id && b.on && isMarvel(b.type)) return true;
  return false;
};
/** Has this home what the need calls for? 0 to 1. */
function has(w: World, k: NeedId, b: Building, i: number, o: Partial<Record<NeedId, number>>): number {
  const v = o[k] ?? 1;
  switch (k) {
    case 'light':
      // A home on fire or under scaffolding has other worries.
      return b.on || b.fire || b.ready > w.tick ? 1 : 0;
    case 'care':
      return v * share(w.cover.health[i] / SERVED);
    case 'school':
      return v * share(w.cover.edu[i] / SERVED);
    case 'univ':
      return share(w.cover.study[i] / SERVED);
    case 'green':
      return share(w.cover.green[i] / SERVED);
    case 'safe':
      return v * share(w.cover.police[i] / SERVED) * (1 - share((w.danger[i] - 12) / 30));
    case 'fun':
      return v * share(w.cover.leisure[i] / SERVED);
    case 'move':
      return v * share(w.cover.transit[i] / SERVED);
    case 'air':
      return (
        (1 - share((w.pollution[i] - 12) / 22)) *
        (1 - share((w.noise[i] - 18) / 26)) *
        (1 - share((w.nuisance[i] - 15) / 45))
      );
    case 'address':
      return share((w.value[i] - 44) / 18);
    default:
      return v;
  }
}
/** Weight of a need today: nothing before it is voiced, everything after a fortnight. */
const weight = (w: World, c: City, k: NeedId, rung: number) => {
  const d = c.needs.since[k];
  if (d === undefined || NEEDS_OF_LIFE[k].rung > rung) return 0;
  // What makes one class unlike the one below counts more.
  return share((w.day - d) / NOTICE) * (NEEDS_OF_LIFE[k].rung === rung ? 1.6 : 1);
};

// --- Shops ------------------------------------------------------------------------------------------
/** Euros a well-off adult spends on cars and electronics every day. */
const TASTE = 3.2;
/** How far a crowded shop can go beyond an ordinary day. */
const BUSY = 1.5;
/** Goods sold by one shop assistant on an ordinary day. */
export const SELLS = 1.4;
/** Part of the price of local goods that comes back to the town, as on what leaves for the region. */
const VAT = 0.12;
/** Before the shops open: how much households want today, and how busy each counter will be. */
export function market(w: World, c: City): number {
  const s = c.needs.shop;
  s.want = c.classes.reduce((t, n, k) => t + n * BASKET[k], 0);
  s.room = w.of(c.id, 'com').reduce((t, b) => t + (b.on ? hands(w, b) * SELLS : 0), 0);
  s.local = 0;
  s.sold = 0;
  // People passing through buy a little, whatever the number of inhabitants.
  return s.room ? clamp(s.want / s.room, 0.4, BUSY) : 0;
}
/** What one shop takes from the stock of the town. */
export function sale(w: World, c: City, b: Building, pull: number): number {
  const s = c.needs.shop,
    ask = hands(w, b) * SELLS * pull,
    q = Math.min(ask, c.stock.goods);
  s.sold += ask;
  s.local += q;
  c.trade.local += q * RESOURCES.goods.price * w.prices.goods * VAT;
  return q;
}
/** Electronics for those who can afford it, bought at home when somebody makes it here. */
export const gadgets = (c: City) => ((c.classes[3] ?? 0) + (c.classes[4] ?? 0)) * 0.03;

// --- Every day --------------------------------------------------------------------------------------
/** Lost every day by an adult whose needs are not met at all: care, school and shopping found in another town. */
const LEAK = [2, 6, 14, 40, 110];
export function needsDaily(w: World, c: City) {
  const n = c.needs;
  voice(w, c);
  const o = offer(w, c),
    r = w.rng,
    sat = [0, 0, 0, 0, 0],
    // What each class would say of an average home, for classes that have nobody here yet.
    dream = [0, 0, 0, 0, 0],
    count = [0, 0, 0, 0, 0],
    all = new Float64Array(NEED_IDS.length),
    met = new Float64Array(NEED_IDS.length),
    who = new Float64Array(NEED_IDS.length),
    side = Math.ceil(Math.sqrt(w.at.length) / PATCH),
    lack = new Float32Array(NEED_IDS.length * side * side),
    W = RUNGS.map((_, k) => NEED_IDS.map((q) => weight(w, c, q, k))),
    T = W.map((l) => l.reduce((a, b) => a + b, 0));
  let homes = 0;
  for (const b of w.of(c.id, 'res')) {
    if (b.dead || !b.res.length) continue;
    const i = w.cellOf(b),
      p = Math.floor(cy(i) / PATCH) * side + Math.floor(cx(i) / PATCH),
      v = NEED_IDS.map((k) => has(w, k, b, i, o)),
      // Without water or light, nothing else really counts.
      dark = v[0] < 0.5 ? 0.45 : 1,
      ease = W.map((l, k) => (T[k] ? (dark * l.reduce((s, q, j) => s + q * v[j], 0)) / T[k] : 1));
    homes++;
    let sum = 0,
      adults = 0,
      best = 0,
      heir: Agent | undefined;
    for (const id of b.res) {
      const a = w.agents.get(id);
      if (!a || w.age(a) < ADULT) continue;
      const k = classOf(w, a),
        e = ease[k];
      adults++;
      sum += e;
      sat[k] += e;
      count[k]++;
      if (k >= best) {
        best = k;
        heir = a;
      }
      for (let j = 0; j < v.length; j++) {
        if (NEEDS_OF_LIFE[NEED_IDS[j]].rung > k) continue;
        met[j] += v[j];
        who[j]++;
        lack[j * side * side + p] += 1 - v[j];
      }
      a.money -= LEAK[k] * Math.max(0, 0.95 - e);
      if (e > 0.72) climb(w, a, k, e);
    }
    for (let j = 0; j < v.length; j++) all[j] += v[j];
    for (let k = 0; k <= TOP; k++) dream[k] += ease[k];
    if (adults) b.ease = b.ease + (100 * (sum / adults) - b.ease) * 0.05;
    // People who have made it do up the place they live in.
    if (b.q < Math.min(best, grade(c)) && b.ease > 76 && !b.keep && !b.listed && r.chance(0.012)) {
      b.q++;
      b.wear = 0;
      if (heir) remember(w, heir, 'A embelli son logement', 9);
      w.dirtyBuildings.add(b.id);
    }
  }
  if (!homes) return;
  for (let k = 0; k <= TOP; k++) {
    // A handful of people says little: the opinion of an average home fills in.
    const e = (sat[k] + (dream[k] / homes) * 4) / (count[k] + 4);
    n.ease[k] += (100 * e - n.ease[k]) * 0.2;
  }
  NEED_IDS.forEach((k, j) => {
    if (n.since[k] === undefined) return;
    n.met[k] = 100 * ((met[j] + (all[j] / homes) * 4) / (who[j] + 4));
    let top = 0.8,
      at = -1;
    for (let p = 0; p < side * side; p++)
      if (lack[j * side * side + p] > top) {
        top = lack[j * side * side + p];
        at = p;
      }
    if (at < 0) delete n.at[k];
    else n.at[k] = spotIn(w, c, k, at, side, o);
  });
  ladder(w, c);
}
/** The home of a square where the need is missed most. */
function spotIn(w: World, c: City, k: NeedId, p: number, side: number, o: Partial<Record<NeedId, number>>): number {
  let best = -1,
    low = 2;
  for (const b of w.of(c.id, 'res')) {
    const i = w.cellOf(b);
    if (b.dead || !b.res.length || Math.floor(cy(i) / PATCH) * side + Math.floor(cx(i) / PATCH) !== p) continue;
    const v = has(w, k, b, i, o);
    if (v < low) {
      low = v;
      best = i;
    }
  }
  return best;
}
/** One new need at a time, and never while the last one is still news. */
function voice(w: World, c: City) {
  const n = c.needs;
  let last = -99;
  for (const k of NEED_IDS) last = Math.max(last, n.since[k] ?? -99);
  for (const k of NEED_IDS) {
    const d = NEEDS_OF_LIFE[k];
    if (n.since[k] !== undefined || c.pop < d.from) continue;
    // Water and bread come with the first inhabitant.
    if (d.from && w.day - last < 5) return;
    n.since[k] = w.day;
    if (d.from && c.player) w.say(c.id, 'life', `Les habitants de ${c.name} demandent maintenant ${d.ask}`);
    if (d.from) return;
  }
}
/** The next class comes when the one below is well, and stays away when it no longer is. */
function ladder(w: World, c: City) {
  const n = c.needs;
  if (n.open < TOP && n.ease[n.open] >= OPENS && c.pop >= RUNGS[n.open + 1].from) {
    n.open++;
    if (n.open > n.best) {
      n.best = n.open;
      w.say(c.id, 'life', `${c.name} attire les classes ${RUNGS[n.open].name.toLowerCase()}`, { big: !!c.player });
    }
  } else if (n.open > 1 && n.ease[n.open - 1] < SHUTS) {
    n.open--;
    if (c.player)
      w.say(
        c.id,
        'life',
        `Les classes ${RUNGS[n.open + 1].name.toLowerCase()} ne viennent plus à ${c.name} : trop de besoins restent sans réponse`,
      );
  }
}
/** Evening classes, a better post: how people move up without waiting for a lottery ticket. */
function climb(w: World, a: Agent, k: number, e: number) {
  const age = w.age(a);
  if (!a.job || k >= TOP || a.jail || a.way || age >= RETIRE || !w.rng.chance(0.0045 * ((e - 0.6) / 0.4))) return;
  const i = w.cellOf(w.buildings.get(a.home)!),
    // Schools lead to a diploma, the university to the next one.
    learn = a.edu < 2 ? w.cover.edu[i] > SERVED : a.edu < 3 && w.cover.study[i] > SERVED;
  if (learn && w.rng.chance(0.4)) {
    a.edu++;
    mark(w, a, a.edu === 3 ? 'Diplôme obtenu en cours du soir' : 'A repris ses études, avec succès');
  } else mark(w, a, 'Promotion au travail');
  // A post has its ceiling: beyond, only a diploma helps.
  a.wage = Math.max(a.wage, Math.min(a.wage * 1.14, 105 + a.edu * 32));
  remember(w, a, 'Une vie qui s’améliore', 14);
}

// --- What the ladder opens ---------------------------------------------------------------------------
/** Best standing (index in GRADES) that finds a buyer here. */
export const grade = (c: City) => clamp(c.needs.open, 1, 3);
/** Highest building that developers dare in this town: storeys wait for the middle class, towers for the well-off. */
export const storeys = (c: City) => clamp(c.needs.open, 1, 3);
/** The means newcomers arrive with, once the town is known for what it offers. */
export function settle(w: World, c: City, fam: Agent[]) {
  const n = c.needs,
    r = w.rng,
    roll = r.next(),
    a = fam[0];
  if (n.open < 2) for (const q of fam) q.money = Math.min(q.money, 2600);
  else if (n.open > 3 && roll < 0.012) a.money = r.int(42000, 62000);
  else if (n.open > 2 && roll < 0.075) a.money = r.int(12000, 19000);
  else return;
  if (a.money > 9000) {
    a.edu = 3;
    a.car = true;
  }
}
/** How much the state of its needs adds to the call of a town, in points of attraction. */
export const call = (c: City) => {
  const n = c.classes.reduce((a, b) => a + b, 0);
  if (c.pop < 60 || !n) return 0;
  return clamp((c.classes.reduce((s, q, k) => s + q * c.needs.ease[k], 0) / n - 79) * 0.2, -7, 2);
};
/** What living among met or unmet needs does to somebody's mood. */
export const comfort = (b: Building) => clamp((b.ease - 78) * 0.07, -4, 1.5);
/** Someone who has waited long enough for what never came. The well-off have somewhere else to go. */
export const fedUp = (w: World, a: Agent, b: Building) => b.ease < 26 + classOf(w, a) * 7;
/** Missing goods call for shops, and shops that import everything call for workshops. */
export function thirst(c: City): [number, number] {
  const s = c.needs.shop;
  if (!s.want || c.pop < 110) return [0, 0];
  return [24 * share(1 - (s.room * BUSY) / s.want), 12 * share(0.7 - s.local / s.want)];
}

// --- For mayors who are not human -----------------------------------------------------------------------
/** How much more a mayor wants a building because of the needs it answers, in buildings. */
export function crave(w: World, c: City, t: BType): number {
  let v = 0;
  if (!filled(t, c.pop)) return 0;
  for (const k of NEED_IDS) {
    const d = NEEDS_OF_LIFE[k],
      met = c.needs.met[k];
    if (met === undefined || met >= ENOUGH || c.needs.since[k] === undefined || !d.build.includes(t)) continue;
    // One answer at a time: what is being built may well be enough.
    if (d.build.some((q) => c.projects.some((p) => p.type === q) || w.of(c.id, q).some((b) => b.ready > w.tick)))
      continue;
    // Nobody opens a second library to have more culture.
    if (BUILDINGS[t].cat !== 'services' && BUILDINGS[t].cat !== 'order' && t !== 'park' && open(w, c, t)) continue;
    v = Math.max(v, ((ENOUGH - met) / ENOUGH) * (d.rung <= c.needs.open ? 1 : 0.4));
  }
  return v;
}

// --- For the client ----------------------------------------------------------------------------------------
/** State of one home, need by need, for those who live there. */
export function homeNeeds(w: World, b: Building) {
  const c = w.cities[b.city],
    o = offer(w, c),
    i = w.cellOf(b),
    k = Math.max(
      0,
      ...b.res.map((id) => {
        const a = w.agents.get(id);
        return a && w.age(a) >= ADULT ? classOf(w, a) : 0;
      }),
    ),
    l = NEED_IDS.filter((q) => c.needs.since[q] !== undefined && NEEDS_OF_LIFE[q].rung <= k);
  return {
    ease: Math.round(b.ease),
    klass: CLASSES[k],
    list: l.map((q) => [q, Math.round(100 * has(w, q, b, i, o))] as [NeedId, number]),
  };
}
export function needsDTO(c: City): NeedsDTO {
  const { best: _, ...n } = c.needs,
    s = n.shop;
  return {
    ...n,
    met: Object.fromEntries(Object.entries(n.met).map(([k, v]) => [k, Math.round(v)])),
    ease: n.ease.map(Math.round),
    shop: {
      want: Math.round(s.want),
      sold: Math.round(s.sold),
      room: Math.round(s.room * BUSY),
      local: Math.round(s.local),
    },
  };
}
/** Homes on the map, from quiet to fed up. */
export function needsLayer(w: World): Uint8Array {
  const l = new Uint8Array(w.at.length);
  for (const b of w.buildings.values())
    if (b.type === 'res' && !b.dead && b.res.length)
      for (const i of w.footprint(b.x, b.y, b.n)) l[i] = 12 + Math.round(b.ease * 1.45);
  return l;
}
