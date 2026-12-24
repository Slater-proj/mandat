/** Relations between cities: treaties with real flows, negotiated one to one, honoured or broken. */

import { DEAL_DAYS, DEALS, type DealKind, RESOURCES, type Resource, type TreatyDTO } from '@mandat/shared';
import { no, ok, type Result } from './commands.ts';
import { rel } from './crises.ts';
import { commerce } from './heritage.ts';
import { clamp } from './rng.ts';
import { atWar } from './war.ts';
import type { City, World } from './world.ts';

/** Minimum relation required to sign. */
const TRUST: Partial<Record<DealKind, number>> = { trade: 50, science: 55, police: 55, twin: 60, truce: 30 };
/** Deals whose cargo comes out of a warehouse. `gas` is the pipe between two networks, not the raw material. */
const isGoods = (k: DealKind): k is DealKind & Resource => k in RESOURCES && k !== 'gas';
const between = (t: TreatyDTO, a: number, b: number) => (t.a === a && t.b === b) || (t.a === b && t.b === a);
export const signed = (w: World, a: number, b: number, kind: DealKind) =>
  w.treaties.some((t) => t.kind === kind && t.wait < 0 && between(t, a, b));
export const embargoed = (w: World, a: number, b: number) => signed(w, a, b, 'embargo');
/** Number of partners of a city for a given treaty. */
export const partners = (w: World, c: number, kind: DealKind) =>
  w.treaties.filter((t) => t.kind === kind && t.wait < 0 && (t.a === c || t.b === c)).length;
/** Daily quantity received (positive) or delivered (negative) under treaties. */
export function flow(w: World, c: number, kind: DealKind): number {
  let v = 0;
  for (const t of w.treaties) if (t.kind === kind && t.wait < 0) v += t.b === c ? t.amount : t.a === c ? -t.amount : 0;
  return v;
}
/** What a city can spare today. */
export function spare(c: City, kind: DealKind): number {
  if (kind === 'energy') return Math.max(0, c.power[0] - c.power[1] * 1.15);
  if (kind === 'gas') return Math.max(0, c.gas[0] - c.gas[1] * 1.2 - 20);
  if (kind === 'water') return Math.max(0, c.water[0] - c.water[1] * 1.15);
  if (kind === 'waste') return Math.max(0, c.handled - c.pop * 1.1);
  if (isGoods(kind)) return Math.max(0, c.made[kind] - c.used[kind]) + c.stock[kind] * 0.1;
  return 0;
}
/** What a city would gladly receive. */
export function lack(c: City, kind: DealKind): number {
  if (kind === 'energy') return Math.max(0, c.power[1] * 1.25 + 20 - c.power[0]);
  // Homes that could switch to gas count as well, even without any pipe today.
  if (kind === 'gas') return Math.max(0, Math.max(c.gas[1] * 1.2, c.pop * 0.12) - c.gas[0]);
  if (kind === 'water') return Math.max(0, c.water[1] * 1.25 + 20 - c.water[0]);
  if (kind === 'waste') return Math.max(0, c.pop * 1.1 - c.handled);
  if (isGoods(kind)) return Math.max(0, c.used[kind] - c.made[kind]);
  return 0;
}
/** Would this city's NPC mayor accept? Returns the reason for a refusal, or ''. */
function verdict(w: World, me: City, other: City, t: TreatyDTO): string {
  const r = me.relations[other.id] ?? 50;
  if (r < (TRUST[t.kind] ?? 25)) return `${me.name} refuse : la relation est trop fraîche (${Math.round(r)} %)`;
  if (!DEALS[t.kind].flow) return '';
  const fair = t.amount * DEALS[t.kind].fair * (isGoods(t.kind) ? w.prices[t.kind] : 1),
    good = 1 + (r - 50) / 200;
  if (t.a === me.id) {
    if (spare(me, t.kind) < t.amount) return `${me.name} n’a pas un tel surplus`;
    return t.price >= fair * (2 - good) * 0.8
      ? ''
      : `${me.name} en veut au moins ${Math.ceil(fair * (2 - good) * 0.8)} € par jour`;
  }
  if (lack(me, t.kind) < t.amount * 0.5) return `${me.name} n’en a pas besoin`;
  if (me.money < t.price * 4) return `${me.name} n’a pas les moyens`;
  return t.price <= fair * good * 1.25
    ? ''
    : `${me.name} trouve cela trop cher : ${Math.floor(fair * good * 1.25)} € au plus`;
}
export function propose(
  w: World,
  c: City,
  m: { city: number; kind: DealKind; sell: boolean; amount: number; price: number },
): Result {
  const o = w.cities[m.city],
    d = DEALS[m.kind];
  if (!o?.founded || o === c) return no('Ville inconnue');
  if (atWar(w, c.id, o.id)) return no('Faites d’abord la paix');
  if (m.kind === 'embargo') return embargo(w, c, o);
  if (c.pariah > w.day)
    return no(`Plus personne ne signe avec ${c.name} : encore ${c.pariah - w.day} jours de disgrâce`);
  if (embargoed(w, c.id, o.id)) return no('Un embargo est en cours entre vos deux villes');
  if (w.treaties.some((t) => t.kind === m.kind && between(t, c.id, o.id)))
    return no('Un accord de ce type existe déjà, ou attend une réponse');
  if (d.flow && !(c.linked && o.linked)) return no('Les deux villes doivent être reliées par la route');
  if (d.flow && (m.amount < 1 || m.amount > d.max)) return no(`Quantité entre 1 et ${d.max}`);
  if (d.flow && m.sell && spare(c, m.kind) < m.amount)
    return no(`Surplus insuffisant : ${Math.floor(spare(c, m.kind))} ${d.unit}`);
  const t: TreatyDTO = {
    id: w.id(),
    kind: m.kind,
    a: m.sell ? c.id : o.id,
    b: m.sell ? o.id : c.id,
    amount: d.flow ? Math.round(m.amount) : 0,
    price: d.flow ? Math.round(m.price) : 0,
    until: w.day + DEAL_DAYS,
    wait: -1,
  };
  if (o.player) {
    t.wait = o.id;
    t.until = w.day + 6;
    w.treaties.push(t);
    return ok(`Proposition envoyée à la mairie de ${o.name}`);
  }
  const why = verdict(w, o, c, t);
  if (why) return no(why);
  sign(w, t);
  return ok(`${o.name} signe : ${d.name.toLowerCase()}`);
}
function sign(w: World, t: TreatyDTO) {
  t.wait = -1;
  t.until = w.day + DEAL_DAYS;
  if (!w.treaties.includes(t)) w.treaties.push(t);
  rel(w, w.cities[t.a], t.b, 4);
  w.say(
    t.a,
    'region',
    `${w.cities[t.a].name} et ${w.cities[t.b].name} signent un accord : ${DEALS[t.kind].name.toLowerCase()}`,
    { big: true },
  );
}
export function answer(w: World, c: City, id: number, yes: boolean): Result {
  const t = w.treaties.find((q) => q.id === id);
  if (!t || (t.a !== c.id && t.b !== c.id)) return no('Accord inconnu');
  if (t.wait === c.id) {
    if (yes) {
      sign(w, t);
      return ok('Accord signé');
    }
    w.treaties = w.treaties.filter((q) => q !== t);
    rel(w, c, t.a === c.id ? t.b : t.a, -1);
    return ok('Proposition déclinée');
  }
  if (yes) return no('Rien à signer');
  w.treaties = w.treaties.filter((q) => q !== t);
  const o = w.cities[t.a === c.id ? t.b : t.a];
  if (t.kind === 'embargo') {
    if (t.a !== c.id) {
      w.treaties.push(t);
      return no('Seule la ville qui l’a décidé peut lever l’embargo');
    }
    rel(w, c, o.id, 6);
    return ok('Embargo levé');
  }
  // An offer nobody has answered yet can be withdrawn without hard feelings.
  if (t.wait >= 0) return ok('Proposition retirée');
  rel(w, c, o.id, -8);
  w.say(c.id, 'region', `${c.name} rompt son accord avec ${o.name} : ${DEALS[t.kind].name.toLowerCase()}`);
  return ok('Accord rompu, la confiance s’effrite');
}
function embargo(w: World, c: City, o: City): Result {
  if (embargoed(w, c.id, o.id)) return no('L’embargo est déjà en place');
  w.treaties = w.treaties.filter((t) => !between(t, c.id, o.id) || t.kind === 'truce');
  w.treaties.push({ id: w.id(), kind: 'embargo', a: c.id, b: o.id, amount: 0, price: 0, until: w.day + 1e6, wait: -1 });
  rel(w, c, o.id, -22);
  w.say(c.id, 'region', `${c.name} décrète un embargo contre ${o.name}`, { big: true });
  return ok('Plus rien ne passe');
}
/** Money and goods change hands, contracts end, NPC mayors look for partners. */
export function treatiesDaily(w: World) {
  for (const t of [...w.treaties]) {
    const a = w.cities[t.a],
      b = w.cities[t.b];
    if (t.until <= w.day || (atWar(w, t.a, t.b) && t.kind !== 'embargo')) {
      w.treaties = w.treaties.filter((q) => q !== t);
      continue;
    }
    if (t.wait >= 0) continue;
    if (t.price) {
      a.money += t.price;
      b.money -= t.price;
      a.deals.in += t.price;
      b.deals.out += t.price;
    }
    if (isGoods(t.kind)) {
      const k: Resource = t.kind,
        v = Math.min(t.amount, a.stock[k]);
      a.stock[k] -= v;
      b.stock[k] += v;
      // Selling weapons to a city is choosing a side: its enemies take note.
      if (k === 'weapons' && v)
        for (const o of w.cities) if (o.founded && atWar(w, o.id, b.id) && o !== a) rel(w, a, o.id, -2);
      if (v < t.amount * 0.5) {
        // Short delivery: the seller gives half of the price back.
        a.money -= t.price / 2;
        b.money += t.price / 2;
        a.deals.in -= t.price / 2;
        b.deals.out -= t.price / 2;
      }
    } else if (t.kind === 'waste') {
      const v = Math.min(t.amount, b.waste);
      b.waste -= v;
      a.waste += v * (spare(a, 'waste') > v ? 0 : 0.6);
    } else if (t.kind === 'twin') {
      a.boost += 0.05;
      b.boost += 0.05;
      if (w.day % 6 === 0) rel(w, a, b.id, 1);
    } else if (t.kind === 'embargo' && w.day % 8 === 0) rel(w, a, b.id, -1);
    if (w.day % 12 === 0 && t.kind !== 'embargo') rel(w, a, b.id, 1);
  }
  for (const c of w.cities) if (c.founded && !c.player && c.pop > 80 && w.rng.chance(0.07 * commerce(c))) seek(w, c);
}
/** An NPC mayor looks at what is missing or in excess and calls the neighbours. */
function seek(w: World, c: City) {
  const others = w.cities.filter(
    (o) => o.founded && o.id !== c.id && o.pop > 60 && !embargoed(w, c.id, o.id) && !atWar(w, c.id, o.id),
  );
  if (!others.length) return;
  const o = w.rng.pick(others),
    r = c.relations[o.id] ?? 50;
  for (const kind of [
    'energy',
    'water',
    'gas',
    'waste',
    'food',
    'ore',
    'coal',
    'copper',
    'oil',
    'steel',
    'fuel',
    'chips',
  ] as const) {
    const sell = Math.min(spare(c, kind) * 0.7, lack(o, kind)),
      need = Math.min(lack(c, kind), spare(o, kind) * 0.7),
      amount = Math.floor(clamp(Math.max(sell, need), 0, DEALS[kind].max));
    if (amount * DEALS[kind].fair < 15 || amount < 3 || r < 35) continue;
    if (
      propose(w, c, { city: o.id, kind, sell: sell >= need, amount, price: Math.round(amount * DEALS[kind].fair) }).ok
    )
      return;
  }
  if (r > 62)
    propose(w, c, {
      city: o.id,
      kind: w.rng.pick(['trade', 'science', 'twin', 'police'] as const),
      sell: true,
      amount: 0,
      price: 0,
    });
  else if (r > 40 && r < 52 && w.rng.chance(0.3))
    propose(w, c, { city: o.id, kind: 'truce', sell: true, amount: 0, price: 0 });
}
