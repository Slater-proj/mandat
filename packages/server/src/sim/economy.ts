/**
 * The market economy: a world price that everybody moves a little and nobody controls, with its booms and its slumps;
 * factories that only run when it pays; companies that take the profit and the risk; contracts that must be honoured.
 */
import {
  type BType,
  BUILDINGS,
  CYCLES,
  type CycleId,
  DEPTH,
  depth,
  FEE,
  FEE_EXCHANGE,
  FREIGHT,
  FUNDS,
  HAULERS,
  type IndustryDTO,
  LEASABLE,
  LEASE,
  MAX_ORDERS,
  type MarketDTO,
  MISSES,
  type OrderDTO,
  POWERS_FAR,
  RECIPES,
  RESOURCE_KEYS,
  RESOURCES,
  type Resource,
  SHOCKS,
  type Stock,
  WEIGHT,
} from '@mandat/shared';
import { extract, veinDTOs } from './minerals.ts';
import { gadgets } from './needs.ts';
import { remember, setJob } from './people.ts';
import { knows } from './progress.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import { hands } from './strikes.ts';
import { modeOf, produce, runningCost, storage } from './works.ts';
import type { Building, City, World } from './world.ts';

export interface Market {
  cycle: CycleId;
  /** Days left in it, and in the shock. */
  left: number;
  shock: { text: string; until: number; f: Partial<Stock> } | null;
  hist: Record<Resource, number[]>;
  orders: OrderDTO[];
}
export const newMarket = (): Market => ({
  cycle: 'growth',
  left: 40,
  shock: null,
  hist: Object.fromEntries(RESOURCE_KEYS.map((k) => [k, [100]])) as Market['hist'],
  orders: [],
});
/** Points kept on a price curve: two days each. */
const CURVE = 60;
/** What merchants carry by themselves; everything else needs the city's own trucks, wagons and ships. */
const CARRIED: Resource[] = ['food', 'goods'];

// --- Prices ------------------------------------------------------------------------------------
export const priceNow = (w: World, k: Resource) => RESOURCES[k].price * w.prices[k];
export function marketDaily(w: World) {
  const m = w.market,
    r = w.rng;
  if (--m.left <= 0) {
    m.cycle = CYCLES[m.cycle].next;
    m.left = m.cycle === 'boom' ? r.int(18, 36) : m.cycle === 'slump' ? r.int(14, 34) : r.int(30, 70);
    w.say(0, 'economy', `Économie mondiale : ${CYCLES[m.cycle].name.toLowerCase()}. ${CYCLES[m.cycle].desc}`, {
      big: m.cycle === 'boom' || m.cycle === 'slump',
    });
  }
  if (m.shock && m.shock.until <= w.day) m.shock = null;
  if (!m.shock && w.day > 24 && r.chance(0.018)) {
    const s = r.pick(SHOCKS);
    m.shock = { ...s, until: w.day + r.int(10, 26) };
    w.say(0, 'economy', s.text, { big: true });
  }
  for (const c of w.cities) c.hauled = 0;
  for (const k of RESOURCE_KEYS) {
    const season = k === 'food' && w.cal.season === 0 ? 1.15 : k === 'gas' && w.cal.season === 0 ? 1.25 : 1,
      // Food and shop goods feel a slump less than steel does.
      mood = CARRIED.includes(k) ? 1 + (CYCLES[m.cycle].price - 1) * 0.35 : CYCLES[m.cycle].price,
      aim = season * mood * (m.shock?.f[k] ?? 1);
    w.prices[k] =
      Math.round(clamp(w.prices[k] + (aim - w.prices[k]) * 0.08 + r.range(-0.05, 0.05), 0.35, 2.6) * 1000) / 1000;
    if (w.day % 2 === 0) {
      m.hist[k].push(Math.round(w.prices[k] * 100));
      if (m.hist[k].length > CURVE) m.hist[k].shift();
    }
  }
  ordersDaily(w);
}
/** Selling a lot lowers the price, buying a lot raises it: a mountain of steel is worth less than a pile. */
function press(w: World, k: Resource, n: number) {
  w.prices[k] = clamp(w.prices[k] * (1 - clamp((n / DEPTH[k]) * 0.008, -0.07, 0.07)), 0.35, 2.6);
}
const feeOf = (w: World, c: City) => (w.of(c.id, 'exchange').some((b) => b.on) ? FEE_EXCHANGE : FEE);
/** Nothing crosses the edge of the map under a blockade, nor without a road that leads there. */
export const cutOff = (w: World, c: City) => !c.linked || (w.threat?.city === c.id && w.threat.stage === 'strikes');

// --- Freight -----------------------------------------------------------------------------------
/** Weight a city can move each day. */
export function freight(w: World, c: City): number {
  if (!c.linked) return 0;
  // A frozen harbour does not load anything.
  const ice = w.wrath?.k === 'freeze' && w.tick >= w.wrath.from;
  let v: number = FREIGHT.road;
  for (const t of ['station', 'port', 'airport', 'intl'] as const)
    if (t !== 'port' || !ice) v += FREIGHT[t] * w.of(c.id, t).filter((b) => b.on).length;
  // And what the companies of the town can take on top of it.
  for (const h of w.haulers) if (h.city === c.id && w.buildings.get(h.base)?.on) v += h.n * HAULERS[h.k].room;
  return v;
}
/** Takes room in the day's convoys. Returns how much fits. */
function load(w: World, c: City, k: Resource, n: number): number {
  if (CARRIED.includes(k)) return n;
  const can = Math.max(0, freight(w, c) - c.hauled) / WEIGHT[k],
    v = Math.min(n, can);
  c.hauled += v * WEIGHT[k];
  return v;
}
/** Sells abroad at today's price. Returns what really left. Classic goods keep their old share of the price. */
export function sellAbroad(w: World, c: City, k: Resource, n: number, share?: number): number {
  if (n <= 0 || cutOff(w, c)) return 0;
  const v = load(w, c, k, n);
  c.stock[k] -= v;
  // Those we tax at the border tax us back.
  c.trade.exports += v * priceNow(w, k) * (share ?? 1 - feeOf(w, c)) * (1 - c.tariff * 0.006);
  press(w, k, v);
  return v;
}
/** Buys what is missing. When the convoys are full, it comes anyway, in a hurry and at a price. */
function importCost(w: World, c: City, k: Resource, n: number, dry = false): number {
  if (n <= 0) return 0;
  const fits = dry ? Math.min(n, Math.max(0, freight(w, c) - c.hauled) / WEIGHT[k]) : load(w, c, k, n),
    unit = priceNow(w, k) * (1 + feeOf(w, c));
  return unit * fits + unit * 1.4 * (n - fits);
}
export function spot(w: World, c: City, k: Resource, n: number, buy: boolean): Result {
  if (cutOff(w, c)) return no(c.linked ? 'Blocus : plus rien n’entre ni ne sort' : 'Aucune route vers l’extérieur');
  const name = RESOURCES[k].name.toLowerCase();
  if (buy) {
    const room = Math.floor(storage(w, c) - c.stock[k]);
    if (room < 1) return no('Entrepôts pleins');
    n = Math.min(n, room);
    const cost = Math.round(importCost(w, c, k, n, true));
    if (c.money < cost) return no(`Il faut ${cost.toLocaleString('fr-FR')} €`);
    c.hauled += CARRIED.includes(k) ? 0 : Math.min(n * WEIGHT[k], Math.max(0, freight(w, c) - c.hauled));
    c.money -= cost;
    c.stock[k] += n;
    press(w, k, -n);
    return ok(`${n} ${name} en route`, cost);
  }
  if (c.stock[k] < 1) return no(`Aucun stock : ${name}`);
  const before = c.trade.exports,
    sold = sellAbroad(w, c, k, Math.min(n, Math.floor(c.stock[k])), k === 'goods' ? 0.6 : undefined);
  if (sold < 1) return no('Plus de place dans les convois aujourd’hui');
  return ok(
    `${Math.round(sold)} ${name} vendus ${Math.round(c.trade.exports - before).toLocaleString('fr-FR')} €, payés ce soir`,
  );
}

// --- Production ---------------------------------------------------------------------------------
/** Order matters: what a mine digs in the morning feeds the steelworks at noon and the car plant at night. */
const CHAIN: BType[] = ['steelworks', 'refinery', 'chipworks', 'carworks', 'arms'];
const label = (n: number, k: Resource) => `${Math.round(n)} ${RESOURCES[k].name.toLowerCase()}`;
/** Mines, wells and quarries. A company sells what it digs and keeps the money, except the city's share. */
export function dig(w: World, c: City, b: Building, effort: number) {
  const { k, n } = b.type === 'quarry' ? { k: 'stone' as const, n: effort * 5 } : extract(w, c, b, effort);
  if (n <= 0) {
    b.out = 'Gisement épuisé ou absent';
    return;
  }
  b.out = label(n, k);
  if (!b.firm) return produce(c, k, n);
  const value = cutOff(w, c) ? 0 : load(w, c, k, n) * priceNow(w, k) * (1 - FEE);
  press(w, k, n);
  settle(w, c, b, value, LEASE.royalty);
}
/** What a day at the factory would bring, inputs bought at today's price when the city has none. */
export function transform(w: World, c: City, b: Building, effort: number) {
  const q = RECIPES[b.type];
  // Tanks for our own troops: no weapons for sale unless asked.
  if (!q || (b.type === 'arms' && b.mode !== 1)) return;
  const from = Object.entries(q.from) as [Resource, number][],
    room = b.firm ? Infinity : Math.max(0, storage(w, c) - c.stock[q.out]),
    blocked = cutOff(w, c);
  let n = Math.min(room, effort * q.rate * (knows(c, 'robotics') ? 1.2 : 1) * (1 + 0.08 * depth(c.tech.done, 'work')));
  // Behind a blockade, only what is already in the warehouse can be used.
  if (blocked) for (const [k, v] of from) n = Math.min(n, c.stock[k] / v);
  if (n < 0.5) {
    b.out = blocked ? 'À l’arrêt : plus de matières premières' : 'À l’arrêt : entrepôts pleins';
    if (b.firm) settle(w, c, b, 0, 0);
    return;
  }
  const own = b.firm ? 0 : 1,
    lack = from.map(([k, v]) => [k, Math.max(0, v * n - c.stock[k] * own)] as const),
    bill = lack.reduce((s, [k, v]) => s + importCost(w, c, k, v, true), 0),
    worth = n * priceNow(w, q.out) * (1 - feeOf(w, c));
  if (bill > worth * 0.97) {
    b.out = 'À l’arrêt : les matières coûtent plus que le produit';
    if (b.firm) settle(w, c, b, 0, 0);
    return;
  }
  for (const [k, v] of from) {
    const need = v * n,
      mine = Math.min(need, c.stock[k]);
    c.stock[k] -= mine;
    c.used[k] += need;
    // A company pays the town hall for what it takes from its warehouse, like any other customer.
    if (b.firm) {
      c.trade.exports += mine * priceNow(w, k);
      b.firm.cash -= mine * priceNow(w, k);
    }
    const cost = importCost(w, c, k, need - mine);
    press(w, k, mine - need);
    if (b.firm) b.firm.cash -= cost;
    else c.trade.imports += cost;
  }
  b.out = label(n, q.out);
  if (b.firm) {
    press(w, q.out, n);
    load(w, c, q.out, n);
    settle(w, c, b, blocked ? 0 : worth, 0);
  } else produce(c, q.out, n);
}
/** Evening at a private company: turnover, costs, taxes, and sometimes the end. */
function settle(w: World, c: City, b: Building, value: number, royalty: number) {
  const f = b.firm!,
    due = value * royalty + (value * c.taxes.business) / 100;
  f.due = Math.round(due);
  c.leases += due;
  f.cash += value - due - runningCost({ ...b, firm: null });
  // Profits leave with the shareholders, who live elsewhere.
  if (f.cash > 6000) f.cash = 6000;
  if (f.cash > LEASE.ruin) return;
  b.firm = null;
  b.shut = true;
  b.on = false;
  b.why = 'Fermé par la mairie';
  const l = [...b.work];
  for (const id of l) {
    const a = w.agents.get(id);
    if (!a) continue;
    setJob(w, a, null);
    remember(w, a, 'La société a fait faillite, tout le monde dehors', -24);
  }
  w.dirtyBuildings.add(b.id);
  w.say(
    c.id,
    'economy',
    `Faillite à ${c.name} : ${BUILDINGS[b.type].name.toLowerCase()} en cessation, ${l.length} emplois perdus. Le site revient à la mairie, fermé.`,
    {
      x: b.x,
      y: b.y,
      big: true,
    },
  );
}
export function industryDaily(w: World, c: City) {
  for (const t of CHAIN)
    for (const b of w.of(c.id, t))
      if (b.on) transform(w, c, b, hands(w, b) * (modeOf(b).effect ?? 1) * FUNDS[b.fund].effect);
  localSales(w, c);
}
/** What inhabitants buy at home, at full price: petrol for their cars, gas for the stove, a new car now and then. */
function localSales(w: World, c: City) {
  const sell = (k: Resource, want: number, price = 1) => {
    const v = Math.min(want, c.stock[k]);
    c.stock[k] -= v;
    c.used[k] += v;
    c.trade.local += v * priceNow(w, k) * price;
  };
  sell('fuel', c.cars * 0.22);
  sell('cars', c.pop * 0.0018);
  sell('chips', gadgets(c));
  // One unit of natural gas replaces twenty cubic metres bought from the terminal.
  const burn = Math.min(c.gas[0], c.gas[1]) / 20;
  sell('gas', w.of(c.id, 'gasworks').length ? burn : 0);
  c.gasSaved = c.gas[1] ? Math.min(1, (c.used.gas * 20) / Math.max(1, Math.min(c.gas[0], c.gas[1]))) : 0;
}
/** Evening sales: what each rule leaves in the warehouse, dearest per ton first since the convoys are never long enough. */
export function surplus(w: World, c: City, shares: Partial<Record<Resource, number>>) {
  const max = storage(w, c),
    value = (k: Resource) => priceNow(w, k) / WEIGHT[k];
  for (const k of [...RESOURCE_KEYS].sort((a, b) => value(b) - value(a))) {
    const rule = c.rules[k] ?? 'auto',
      classic = k in shares,
      // What was promised abroad for tomorrow morning does not leave tonight.
      due = w.market.orders.reduce((s, o) => s + (o.city === c.id && o.sell && o.k === k ? o.amount * 1.1 : 0), 0),
      floor = Math.max(due, rule === 'sell' ? 0 : rule === 'keep' ? max : max * (classic ? 0.75 : 0.25)),
      extra = c.stock[k] - floor;
    if (extra > 0) sellAbroad(w, c, k, rule === 'auto' ? Math.max(extra * 0.5, c.stock[k] - max) : extra, shares[k]);
    // No room, no convoy: the rest rots in the yard.
    c.stock[k] = clamp(c.stock[k], 0, max);
  }
}

// --- Companies --------------------------------------------------------------------------------------
export const leasePrice = (b: Building, on: boolean) =>
  Math.round(BUILDINGS[b.type].cost * (on ? LEASE.sell * (0.4 + b.hp / 166) : LEASE.buy));
export function lease(w: World, c: City, id: number, on: boolean): Result {
  const b = w.buildings.get(id);
  if (!b || b.city !== c.id || b.dead) return no('Ce bâtiment n’est pas à vous');
  if (!LEASABLE.includes(b.type)) return no('Aucune société n’en voudrait');
  if (on === !!b.firm) return no(on ? 'Déjà confié à une société' : 'Déjà géré par la mairie');
  if (b.ready > w.tick) return no('Attendez la fin du chantier');
  const v = leasePrice(b, on);
  if (!on && c.money < v) return no(`Il faut ${v.toLocaleString('fr-FR')} €`);
  c.money += on ? v : -v;
  b.firm = on ? { cash: 1500, due: 0 } : null;
  b.shut = false;
  w.dirtyBuildings.add(b.id);
  w.say(c.id, 'economy', `${c.name} ${on ? 'cède' : 'rachète'} : ${BUILDINGS[b.type].name.toLowerCase()}`, {
    x: b.x,
    y: b.y,
  });
  // Unions on one side, shareholders on the other.
  for (const x of b.work) {
    const a = w.agents.get(x);
    if (a)
      remember(w, a, on ? 'Vendus à une société, sans nous demander' : 'De nouveau employés par la ville', on ? -8 : 8);
  }
  return ok(
    on ? `Vendu ${v.toLocaleString('fr-FR')} €, plus une part chaque jour` : 'Le site vous appartient de nouveau',
    on ? 0 : v,
  );
}
export function setTariff(w: World, c: City, v: number): Result {
  if (v === c.tariff) return no('Rien à changer');
  if (v > c.tariff + 4) c.far = c.far.map((q) => clamp(q - (v - c.tariff) * 0.5));
  c.tariff = v;
  w.say(
    c.id,
    'economy',
    v ? `${c.name} fixe ses droits de douane à ${v} %` : `${c.name} supprime ses droits de douane`,
  );
  return ok(v ? `Droits de douane : ${v} %` : 'Frontières ouvertes');
}
/** Customs: brings money, protects workshops, makes everything a little dearer at home. */
export function customs(w: World, c: City): number {
  if (!c.tariff || cutOff(w, c)) return 0;
  c.boost -= c.tariff * 0.012;
  return (c.pop * 1.6 + Math.max(0, c.used.goods - c.made.goods) * priceNow(w, 'goods') * 0.4) * (c.tariff / 100);
}

// --- Contracts with the powers -------------------------------------------------------------------------
function draw(w: World): OrderDTO {
  const r = w.rng,
    p = r.int(0, POWERS_FAR.length - 1),
    sell = r.chance(0.72),
    k: Resource = r.pick([...(sell ? POWERS_FAR[p].buys : POWERS_FAR[p].sells)]),
    dark = sell && (k === 'weapons' || k === 'uranium') && r.chance(0.4),
    // A day of work for one or two plants.
    amount = Math.max(1, Math.round((r.range(260, 900) / RESOURCES[k].price) * (dark ? 0.7 : 1))),
    price =
      RESOURCES[k].price *
      (0.5 + w.prices[k] / 2) *
      (sell ? r.range(1.08, 1.32) : r.range(0.78, 0.92)) *
      (dark ? 1.5 : 1);
  return {
    id: w.id(),
    power: p,
    k,
    sell,
    amount,
    price: Math.round(price * 10) / 10,
    days: r.pick([16, 24, 36]),
    until: w.day + r.int(8, 16),
    city: -1,
    left: 0,
    missed: 0,
    dark,
  };
}
export function signContract(w: World, c: City, id: number, yes: boolean): Result {
  const o = w.market.orders.find((q) => q.id === id);
  if (!o || (o.city >= 0 && o.city !== c.id)) return no('Ce contrat n’est plus proposé');
  const P = POWERS_FAR[o.power];
  if (!yes) {
    if (o.city < 0) return no('Rien n’est signé');
    tear(w, c, o, `${c.name} rompt son contrat avec ${P.name}`);
    return ok('Contrat rompu');
  }
  if (o.city >= 0) return no('Déjà signé');
  if (cutOff(w, c)) return no('Aucune route vers l’extérieur');
  if (c.far[o.power] < 22) return no(`${P.name} ne veut plus traiter avec vous`);
  if (w.market.orders.filter((q) => q.city === c.id).length >= 3) return no('Trois contrats au maximum');
  Object.assign(o, { city: c.id, left: o.days, missed: 0 });
  if (o.dark) {
    c.dirt = clamp(c.dirt + 7);
    c.far = c.far.map((v, i) => (i === o.power ? v : clamp(v - 6)));
  }
  // The city's exchange negotiates better than its mayor.
  if (w.of(c.id, 'exchange').some((b) => b.on)) o.price = Math.round(o.price * (o.sell ? 1.06 : 0.94) * 10) / 10;
  w.say(c.id, 'economy', `${c.name} signe avec ${P.name} : ${o.amount} ${RESOURCES[o.k].name.toLowerCase()} par jour`, {
    big: true,
  });
  return ok('Signé. Première livraison demain.');
}
function tear(w: World, c: City, o: OrderDTO, text: string) {
  w.market.orders = w.market.orders.filter((q) => q !== o);
  c.far[o.power] = clamp(c.far[o.power] - 14);
  c.money -= Math.round(o.amount * o.price * 2);
  w.say(c.id, 'economy', text, { big: true });
}
function ordersDaily(w: World) {
  const m = w.market;
  m.orders = m.orders.filter((o) => o.city >= 0 || o.until > w.day);
  for (const o of m.orders.filter((q) => q.city >= 0)) {
    const c = w.cities[o.city],
      P = POWERS_FAR[o.power];
    if (!c.founded) {
      m.orders = m.orders.filter((q) => q !== o);
      continue;
    }
    o.left--;
    if (cutOff(w, c)) o.missed++;
    else if (o.sell) {
      const v = Math.min(o.amount, load(w, c, o.k, Math.min(o.amount, c.stock[o.k])));
      c.stock[o.k] -= v;
      c.trade.exports += v * o.price;
      if (v < o.amount * 0.95) {
        o.missed++;
        c.trade.imports += (o.amount - v) * o.price * 0.3;
      } else c.far[o.power] = clamp(c.far[o.power] + 0.35);
    } else {
      c.stock[o.k] = Math.min(storage(w, c), c.stock[o.k] + o.amount);
      c.trade.imports += o.amount * o.price;
      c.far[o.power] = clamp(c.far[o.power] + 0.25);
    }
    if (o.missed >= MISSES) tear(w, c, o, `${P.name} déchire le contrat de ${c.name} : trop de livraisons manquées`);
    else if (o.left <= 0) {
      m.orders = m.orders.filter((q) => q !== o);
      c.far[o.power] = clamp(c.far[o.power] + 8);
      c.kept++;
      w.say(c.id, 'economy', `Contrat honoré jusqu’au bout : ${P.name} s’en souviendra`, { big: true });
    }
  }
  if (m.orders.filter((o) => o.city < 0).length < MAX_ORDERS && w.rng.chance(0.4)) m.orders.push(draw(w));
}

// --- For the client ----------------------------------------------------------------------------------------
export const marketDTO = (w: World): MarketDTO => ({
  prices: w.prices,
  hist: w.market.hist,
  cycle: w.market.cycle,
  shock: w.market.shock,
  orders: w.market.orders,
  threat: w.threat,
});
export function industryDTO(w: World, c: City): IndustryDTO {
  return {
    veins: veinDTOs(w, c),
    rules: c.rules,
    tariff: c.tariff,
    freight: [Math.round(c.hauled), Math.round(freight(w, c))],
    far: c.far.map(Math.round),
    rest: Math.max(0, (c.cool.survey ?? 0) - w.day),
    firms: LEASABLE.flatMap((t) =>
      w.of(c.id, t).flatMap((b) => (b.firm ? [{ id: b.id, due: b.firm.due, cash: Math.round(b.firm.cash) }] : [])),
    ),
  };
}
