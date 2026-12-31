/**
 * Housing market. Land has a price that follows its surroundings and local demand; every home has an asking rent that
 * drops while it stays empty and rises when it is full. Households look for the best place they can afford, wealthy
 * people build houses or buy buildings to let: districts and inequalities emerge from there.
 */

import { ADULT, idx, RETIRE } from '@mandat/shared';
import { grade } from './needs.ts';
import { mark, remember, setHome } from './people.ts';
import { local } from './quarters.ts';
import { clamp } from './rng.ts';
import { BENEFIT, FLOOR, PENSION, sell, spend } from './till.ts';
import type { Agent, Building, City, World } from './world.ts';
import { manor, spread } from './world.ts';

/** Price of one plot of land. */
export const landPrice = (w: World, i: number, index = w.cities[w.owner[i] - 1]?.realty.index ?? 1) =>
  Math.round((160 + w.value[i] * 16) * index);
/** Share of a rent the owner keeps, and days of it a buyer pays for. */
const LET = 0.62,
  /** What a household keeps aside after buying its flat. */
  SPARE = 500,
  /** Of the price, what a bank wants to see on the table; what it takes for its trouble; and how old one may borrow. */
  DEPOSIT = 0.25,
  INTEREST = 1.12,
  LAST_LOAN = 58,
  YIELD = 144;
/** Market price of a building with its land. */
export function buildingPrice(w: World, b: Building): number {
  const i = w.cellOf(b),
    c = w.cities[b.city];
  if (b.dead) return Math.round(landPrice(w, i, c.realty.index) * b.n * b.n * 0.8);
  const bricks =
    landPrice(w, i, c.realty.index) * b.n * b.n +
    (manor(b) ? 1.5 : spread(b)) *
      (900 + w.value[i] * 14) *
      b.lv ** 1.4 *
      (1 + b.q * 0.45) *
      c.realty.index *
      (1 - b.wear * 0.004);
  // A tower is worth the rents it brings in: nobody sells four years of them for one.
  return Math.round(b.type === 'res' ? Math.max(bricks, fairRent(w, b) * LET * w.cap(b) * YIELD) : bricks);
}
/** Price of the flat of a household: its share of the block. */
export const flatPrice = (w: World, b: Building, adults = 1) =>
  Math.round((buildingPrice(w, b) / Math.max(1, w.cap(b))) * adults);
/** Does somebody live in what they, or the person they live with, own? */
export const settled = (w: World, a: Agent, h = a.home) => {
  const p = a.partner ? w.agents.get(a.partner) : undefined;
  return !!h && (a.flat === h || p?.flat === h || a.owns.includes(h) || !!p?.owns.includes(h));
};
/** Buys the flat one lives in: in cash when one has it, otherwise a quarter down and the rest month by month. */
function buyFlat(w: World, c: City, a: Agent, h: Building): boolean {
  const price = flatPrice(w, h, adultsOf(w, a)),
    cash = a.money > price + SPARE,
    down = cash ? price : Math.round(price * DEPOSIT);
  // Banks lend to those who have a job, and years of work ahead.
  if (!cash && (a.money < down + SPARE || !a.job || w.age(a) > LAST_LOAN || h.ask > budgetOf(w, a) * 1.1)) return false;
  a.money -= down;
  a.flat = h.id;
  a.loan = Math.round((price - down) * INTEREST);
  // The seller is paid at once; the bank is one of the companies of the town.
  const seller = w.agents.get(h.owner);
  if (seller) seller.money += price;
  c.till.firms += seller ? down - price : down;
  c.realty.sales++;
  mark(w, a, 'Propriétaire de son logement');
  remember(w, a, 'Enfin propriétaire', 24);
  return true;
}
/** What an agency takes on the sale of a flat. */
const AGENCY = 0.05;
/** Hands a flat back: a company buys it, and lets it until somebody wants it for good. */
export function sellFlat(w: World, a: Agent) {
  const b = w.buildings.get(a.flat ?? 0);
  const loan = a.loan ?? 0;
  a.flat = 0;
  // The insurance pays the bank back, never the furniture.
  a.loan = 0;
  if (!b || b.dead) return remember(w, a, 'A tout perdu avec son appartement', -26);
  // The bank is served first, and takes the loss when prices have fallen.
  const paid = Math.max(0, Math.round(flatPrice(w, b, adultsOf(w, a)) * (1 - AGENCY)) - loan);
  w.cities[b.city].till.firms -= paid;
  a.money += paid;
}
/** The mayor pulls the block down: those who had bought there get what their flat was worth. Returns the sum. */
export function repayFlats(w: World, b: Building): number {
  let sum = 0;
  if (b.dead) return sum;
  for (const id of b.res) {
    const a = w.agents.get(id);
    if (!a || a.flat !== b.id) continue;
    const due = flatPrice(w, b, adultsOf(w, a));
    const owed = Math.min(due, a.loan ?? 0);
    w.cities[b.city].till.firms += owed;
    a.flat = 0;
    a.loan = 0;
    a.money += due - owed;
    sum += due;
  }
  return sum;
}
const adultsOf = (w: World, a: Agent) => {
  const p = a.partner ? w.agents.get(a.partner) : undefined;
  return p && p.home === a.home ? 2 : 1;
};
/** Rent per adult and per day that the place deserves. */
export const fairRent = (w: World, b: Building) =>
  (7 + w.value[w.cellOf(b)] * 0.16 + b.q * 4 + b.lv) * w.cities[b.city].realty.index;
export const wealth = (w: World, a: Agent) => {
  const flat = a.flat ? w.buildings.get(a.flat) : undefined;
  let v = a.money + (flat ? flatPrice(w, flat, adultsOf(w, a)) - (a.loan ?? 0) : 0);
  for (const id of a.owns) {
    const b = w.buildings.get(id);
    if (b) v += buildingPrice(w, b);
  }
  return v;
};
/** Social class, 0 to 4, from income and savings. Children belong to the class of their household. */
export function classOf(w: World, a: Agent): number {
  if (w.age(a) < ADULT) {
    const p = a.parents.map((id) => w.agents.get(id)).find(Boolean);
    return p ? classOf(w, p) : 1;
  }
  const v = a.money + a.wage * 45 + (w.age(a) >= RETIRE ? 1800 : 0) + a.owns.length * 4500 + (a.flat ? FLAT : 0);
  return v < 2200 ? 0 : v < 7500 ? 1 : v < 17000 ? 2 : v < 42000 ? 3 : 4;
}
/** What a flat of one's own weighs in the standing of somebody. */
const FLAT = 2500;
const income = (w: World, a: Agent) => (a.job ? a.wage : w.age(a) >= RETIRE ? PENSION : BENEFIT);
/** What someone can put into rent every day. */
export function budgetOf(w: World, a: Agent): number {
  const p = w.agents.get(a.partner),
    aid = w.cities[a.city].policies.includes('housingAid') ? 10 : 0;
  return (income(w, a) + (p ? income(w, p) : 0)) * (p ? 0.23 : 0.45) + Math.max(0, a.money) / 90 + aid;
}
/** How much someone wants a home: the rich pay for the address, the others look at the rent. */
export function appeal(w: World, a: Agent, b: Building): number {
  const k = classOf(w, a);
  return (
    w.value[w.cellOf(b)] * (0.35 + k * 0.22) +
    b.q * (k - 1) * 7 -
    b.ask * (2.1 - k * 0.42) -
    // Stained walls and a leaking roof are for those who have no choice.
    Math.max(0, b.wear - 40) * k * 0.07 +
    // People look for neighbours like themselves, the well-off most of all.
    (w.standing[w.cellOf(b)] ? -Math.abs(w.standing[w.cellOf(b)] - k) * (3 + k * 1.6) : 0) -
    (k > 2 ? (b.lv - 1) * 9 : 0)
  );
}
/**
 * What is left of a rent once somebody has to be paid to look after the place: a flat is let by its owner, a block needs
 * a caretaker, and five of them an agency.
 */
export const yielding = (o: Agent, h: Building) => clamp(1.1 - o.owns.length * 0.1 - h.res.length / 100, 0.4, 1);
/** Pays for a roof, one day and one adult. Owners only pay for upkeep and taxes. Returns the share that could be paid. */
export function payHome(w: World, c: City, a: Agent, h: Building): number {
  const tax = c.taxes.property * 0.7;
  if (settled(w, a, h.id)) {
    spend(w, a, 5);
    a.money -= tax;
    // As much as the rent they paid before, until the flat is really theirs: each adult puts in their share.
    const p = a.partner ? w.agents.get(a.partner) : undefined,
      o = a.flat === h.id ? a : p?.flat === h.id ? p : undefined;
    if (o?.loan) {
      const part = Math.min(o.loan, h.ask);
      a.money -= part;
      o.loan -= part;
      c.till.firms += part;
    }
    return 1;
  }
  const aid = c.policies.includes('housingAid') && classOf(w, a) < 2 ? 0.65 : 1,
    pay = h.ask * aid,
    o = w.agents.get(h.owner);
  const due = pay + tax * 0.5,
    k = clamp((a.money - FLOOR) / due, 0, 1);
  a.money -= due * k;
  const kept = o ? LET * yielding(o, h) : 0;
  if (o) o.money += pay * kept * k;
  // The rest looks after the walls; without an owner to be found, a company lets the place.
  sell(c, pay * (1 - kept) * k);
  return k;
}
export function buy(w: World, a: Agent, b: Building, price: number) {
  const seller = w.agents.get(b.owner);
  if (seller) {
    seller.money += price;
    seller.owns = seller.owns.filter((id) => id !== b.id);
  } else w.cities[b.city].till.firms += price;
  a.money -= price;
  b.owner = a.id;
  a.owns.push(b.id);
}
/**
 * Share of a wage on paper that can go into a roof before nobody signs any more. Days off and taxes leave six tenths of
 * that wage, so this is already half of what comes in.
 */
const BEARABLE = 0.32;
/**
 * How hard the rents of the town weigh: 1 when they take all that people can put into a roof. A shortage lets owners ask
 * for more, but never for what nobody earns.
 */
export function strain(w: World, c: City): number {
  let sum = 0,
    n = 0;
  for (const a of w.people(c.id))
    if (w.age(a) >= ADULT && !a.jail) {
      sum += income(w, a);
      n++;
    }
  return n ? c.realty.rent / ((sum / n) * BEARABLE) : 0;
}
export function estateDaily(w: World, c: City) {
  const r = w.rng,
    homes = w.of(c.id, 'res').filter((b) => b.ready <= w.tick),
    cap = homes.reduce((s, b) => s + w.cap(b), 0),
    empty = cap ? homes.reduce((s, b) => s + Math.max(0, w.cap(b) - b.res.length), 0) / cap : 0.1,
    capped = c.policies.includes('rentCap');
  const pull = clamp((0.12 - empty) * 0.04, -0.006, 0.006) - clamp((strain(w, c) - 0.9) * 0.02, 0, 0.012);
  c.realty.index = clamp(c.realty.index * (1 + pull), 0.55, 3.2);
  let sum = 0;
  for (const b of homes) {
    const fair = fairRent(w, b),
      free = 1 - b.res.length / w.cap(b);
    if (!b.ask) b.ask = fair;
    // Sellers try a little more when full, give in slowly when nobody comes.
    b.ask *= free > 0.35 ? 0.985 : free < 0.1 ? 1.008 : 1;
    b.ask = clamp(b.ask, fair * 0.55, fair * (capped || local(w, w.cellOf(b), 'rentCap') ? 0.95 : 1.5));
    if (b.q === 0) b.ask = Math.min(b.ask, 12);
    sum += b.ask;
    if (b.owner && !w.agents.has(b.owner)) b.owner = 0;
  }
  c.realty.rent = homes.length ? sum / homes.length : 0;
  c.realty.empty = empty;
  c.realty.sales = Math.max(0, c.realty.sales * 0.9);
  for (const a of w.people(c.id)) {
    const age = w.age(a);
    if (age < 24 || a.jail || a.way) continue;
    if (a.owns.length) a.owns = a.owns.filter((id) => w.buildings.get(id)?.owner === a.id);
    const h = w.buildings.get(a.home);
    // Whoever has moved out sells.
    if (a.flat && a.flat !== a.home) sellFlat(w, a);
    // Buying one's home, then a building to let.
    if (h?.type === 'res' && h.lv === 1 && !h.owner && a.money > 3000 && r.chance(0.03)) {
      const price = buildingPrice(w, h);
      if (a.money > price * 1.1) {
        buy(w, a, h, price);
        c.realty.sales++;
        mark(w, a, 'Propriétaire de son logement');
        remember(w, a, 'Enfin propriétaire', 24);
      }
    } else if (h?.type === 'res' && h.lv > 1 && h.q > 0 && !settled(w, a) && !a.owns.length && r.chance(0.02)) {
      buyFlat(w, c, a, h);
    } else if (a.money > 14000 && a.tr.amb > 50 && a.owns.length < 6 && homes.length && r.chance(0.02)) {
      const b = r.pick(homes),
        price = buildingPrice(w, b);
      if (!b.owner && b.lv > 1 && a.money > price * 1.4) {
        buy(w, a, b, price);
        c.realty.sales++;
        if (a.owns.length === 2) mark(w, a, 'Vit de ses loyers');
      }
    } else if (a.flat && a.money < -200) {
      sellFlat(w, a);
      remember(w, a, 'A dû vendre un bien', -16);
    } else if (a.owns.length && a.money < 0) {
      // Forced sale.
      const b = w.buildings.get(a.owns[a.owns.length - 1])!;
      a.money += buildingPrice(w, b) * 0.85;
      c.till.firms -= buildingPrice(w, b) * 0.85;
      b.owner = 0;
      a.owns.pop();
      remember(w, a, 'A dû vendre un bien', -16);
    }
    // Rent out of reach for too long: eviction, or a cheaper place if there is one (see housing in city.ts).
    if (h?.type === 'res' && !settled(w, a) && a.money <= -390 && h.ask > budgetOf(w, a) * 1.25 && r.chance(0.05)) {
      setHome(w, a, null);
      mark(w, a, 'Expulsé·e pour loyers impayés');
      remember(w, a, 'Expulsé·e pour loyers impayés', -34);
    }
  }
  inequality(w, c);
}
/** Gini index of wealth and share of each class. */
function inequality(w: World, c: City) {
  const l: number[] = [],
    k = [0, 0, 0, 0, 0];
  for (const a of w.people(c.id)) {
    if (w.age(a) < ADULT) continue;
    l.push(Math.max(0, a.money) + a.wage * 20 + a.owns.length * 3000 + (a.flat ? 3000 : 0) + 200);
    k[classOf(w, a)]++;
  }
  l.sort((a, b) => a - b);
  let sum = 0,
    acc = 0;
  for (let i = 0; i < l.length; i++) {
    sum += l[i];
    acc += l[i] * (i + 1);
  }
  c.gini =
    l.length > 4 && sum ? Math.round(((2 * acc) / (l.length * sum) - (l.length + 1) / l.length) * 1000) / 1000 : 0.3;
  c.classes = k;
}
/** Standing given to a new home by the district and by whoever pays for it. */
export function gradeFor(w: World, c: City, i: number, owner?: Agent): number {
  if (owner) return clamp(classOf(w, owner) - 1, 1, 3);
  if (c.policies.includes('socialHousing') && w.rng.chance(0.4)) return 0;
  const v = w.value[i] * (0.8 + c.realty.index * 0.2);
  if (v < 34 && w.standing[i] < 1.2 && w.rng.chance(0.4)) return 0;
  return Math.min(grade(c), v > 68 ? 3 : v > 50 ? 2 : 1);
}
/** Someone well-off enough to have their own house built, if any. */
export function selfBuilder(w: World, c: City, i: number): Agent | null {
  let best: Agent | null = null,
    top = landPrice(w, i, c.realty.index) + 5200;
  for (const a of w.people(c.id))
    if (a.money > top && !a.owns.length && !a.way && !a.jail && w.age(a) > 26 && a.id !== c.boss) {
      top = a.money;
      best = a;
    }
  return best;
}
/** Compensation owed when the town hall takes private property. */
export const expropriation = (w: World, b: Building) => Math.round(buildingPrice(w, b) * 1.15 + b.res.length * 60);
export const cellAt = (x: number, y: number) => idx(x, y);
