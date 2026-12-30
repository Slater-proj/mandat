/** Loans: the credit note of a city, what each lender accepts, daily instalments, and what a default costs. */

import {
  instalment,
  LENDER_KEYS,
  LENDERS,
  type Lender,
  type LoanDTO,
  MAX_LOANS,
  type OfferDTO,
  PATIENCE,
  RESOURCES,
  rateFor,
  ratingOf,
} from '@mandat/shared';
import { rel } from './crises.ts';
import { grudge } from './heritage.ts';
import { lever } from './levers.ts';
import { remember } from './people.ts';
import { guarded } from './purse.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import { atWar } from './war.ts';
import type { City, World } from './world.ts';

/** Days without a bank after a default. */
const BANNED = 96;
const total = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
/** Ordinary revenue of a day: money from a sale or a loan is not income. */
export const revenue = (c: City) => Math.max(200, total(c.income));
/** Everything still to be paid. */
export const owed = (c: City) => c.loans.reduce((s, l) => s + l.daily * l.left, 0);

/** What the agency looks at. The sum, from 0 to 100, gives the note. */
export function audit(w: World, c: City): [string, number][] {
  const day = revenue(c),
    flow = total(c.income) - total(c.expense);
  return [
    ['Réputation de départ', 58],
    ['Résultat du jour', Math.round(clamp((flow / day) * 60, -22, 16))],
    ['Caisse', Math.round(clamp((c.money / day) * 1.6, -24, 12))],
    ['Dette', -Math.round(clamp((owed(c) / day) * 1.5, 0, 34))],
    ['Taille de la ville', Math.round(clamp(c.pop / 60, 0, 12))],
    ['Réserve d’or', Math.round(clamp((c.stock.gold * RESOURCES.gold.price * w.prices.gold) / day, 0, 12))],
    ['Passé d’emprunteur', Math.round(c.credit)],
    ['Guerre en cours', atWar(w, c.id) ? -14 : 0],
  ];
}
export const scoreOf = (w: World, c: City) => clamp(audit(w, c).reduce((s, q) => s + q[1], 0));

/** Most a lender would advance today, and why nothing when it refuses. */
export function offer(w: World, c: City, k: Lender, from = -1): OfferDTO {
  const score = scoreOf(w, c),
    refuse = (why: string): OfferDTO => ({ k, from, max: 0, why }),
    // One lender looks at what the others are already owed.
    room =
      revenue(c) *
        (k === 'mafia' ? 1 : lever(c, 'debt')) *
        LENDERS[k].reach *
        (k === 'mafia' ? 1 : clamp(score / 70, 0, 1.25)) -
      owed(c) * 0.6;
  let max = room;
  if (guarded(w, c)) return refuse(`Ville sous tutelle encore ${c.cool.tutelage - w.day} jours`);
  if (!c.pop) return refuse('Il faut des habitants pour garantir un emprunt');
  if (c.loans.length >= MAX_LOANS) return refuse('Quatre emprunts au maximum');
  if (c.loans.some((l) => l.k === k && l.from === from)) return refuse('Remboursez d’abord le précédent');
  if (k === 'bank' && (c.cool.banned ?? 0) > w.day)
    return refuse(`Interdit bancaire encore ${c.cool.banned - w.day} jours`);
  if ((k === 'bank' || k === 'bond') && score < 24) return refuse('Votre note est trop basse');
  if (k === 'bond') {
    if (c.trust < 40) return refuse('Moins de 40 % de confiance : personne ne vous confierait ses économies');
    let savings = 0;
    for (const a of w.people(c.id)) if (a.money > 800) savings += (a.money - 800) * 0.4;
    max = Math.min(room, savings);
  }
  if (k === 'city') {
    const o = w.cities[from];
    if (!o?.founded || o === c) return refuse('Choisissez une ville');
    if (atWar(w, c.id, from)) return refuse(`${o.name} est votre ennemie`);
    if ((o.relations[c.id] ?? 50) < 60) return refuse(`${o.name} veut une relation de 60 % au moins`);
    max = Math.min(room, (o.money - 6000) * 0.35);
  }
  if (k === 'mafia' && c.mafia.power < 12) return refuse('Personne ne s’est présenté : la mafia est trop faible ici');
  max = Math.floor(max / 100) * 100;
  return max < 500
    ? refuse(k === 'city' ? 'Sa caisse ne le permet pas' : 'Votre dette est déjà trop lourde')
    : { k, from, max, why: '' };
}
export function offers(w: World, c: City): OfferDTO[] {
  return LENDER_KEYS.flatMap((k) =>
    k === 'city' ? w.cities.filter((o) => o.founded && o !== c).map((o) => offer(w, c, k, o.id)) : [offer(w, c, k)],
  );
}
/** Takes savings from citizens who have some, in proportion, and returns what was really gathered. */
function gather(w: World, c: City, sum: number): number {
  const l = [...w.people(c.id)].filter((a) => a.money > 800),
    all = l.reduce((s, a) => s + a.money - 800, 0);
  if (!all) return 0;
  const share = Math.min(0.4, sum / all);
  for (const a of l) {
    const v = (a.money - 800) * share;
    a.money -= v;
    a.bond += v;
  }
  return Math.round(all * share);
}
export function borrow(w: World, c: City, k: Lender, from: number, sum: number, days: number): Result {
  if (k !== 'city') from = -1;
  const o = offer(w, c, k, from);
  if (!o.max) return no(o.why);
  if (sum > o.max) return no(`Le prêteur s’arrête à ${o.max.toLocaleString('fr-FR')} €`);
  const rate = rateFor(k, scoreOf(w, c), days / 24) * (k === 'mafia' ? 1 : lever(c, 'rates'));
  if (k === 'bond') sum = gather(w, c, sum);
  if (k === 'city') w.cities[from].money -= sum;
  c.money += sum;
  c.loans.push({ id: w.id(), k, from, sum, rate, daily: instalment(sum, rate, days), days, left: days, missed: 0 });
  if (k === 'mafia') c.dirt = clamp(c.dirt + 8);
  else
    w.say(
      c.id,
      'economy',
      k === 'bond'
        ? `Les habitants de ${c.name} prêtent ${sum.toLocaleString('fr-FR')} € à leur ville`
        : `${c.name} emprunte ${sum.toLocaleString('fr-FR')} €${k === 'city' ? ` à ${w.cities[from].name}` : ''}`,
      { big: k !== 'bank' },
    );
  return ok(`${sum.toLocaleString('fr-FR')} € versés dans la caisse`, -sum);
}
/** Money paid back goes to whoever lent it. */
function settle(w: World, c: City, l: LoanDTO, v: number) {
  if (l.k === 'city') w.cities[l.from].money += v;
  else if (l.k === 'bond') {
    let all = 0;
    for (const a of w.people(c.id)) all += a.bond;
    if (all) for (const a of w.people(c.id)) a.money += (v * a.bond) / all;
  } else if (l.k === 'mafia') c.mafia.power = clamp(c.mafia.power + v / 9000);
}
const close = (w: World, c: City, l: LoanDTO) => {
  c.loans = c.loans.filter((q) => q !== l);
  if (l.k === 'bond') for (const a of w.people(c.id)) a.bond = 0;
};
/** Pays everything back at once: what is left of the capital, and a tenth of the interest still to come. */
export const early = (l: LoanDTO) => {
  const capital = (l.sum * l.left) / l.days;
  return Math.round(capital + Math.max(0, l.daily * l.left - capital) * 0.1);
};
export function repay(w: World, c: City, id: number): Result {
  const l = c.loans.find((q) => q.id === id);
  if (!l) return no('Emprunt inconnu');
  const v = early(l);
  if (c.money < v) return no(`Il manque ${Math.round(v - c.money).toLocaleString('fr-FR')} €`);
  c.money -= v;
  settle(w, c, l, v);
  close(w, c, l);
  // Lenders trust those who carried a debt, not those who gave the money back the same evening.
  c.credit = clamp(c.credit + Math.min(3, Math.round(6 * (1 - l.left / l.days))), -50, 20);
  return ok('Emprunt remboursé', v);
}
/** Nobody waits forever. */
function defaulted(w: World, c: City, l: LoanDTO) {
  close(w, c, l);
  c.credit = clamp(c.credit - 34, -50, 20);
  c.boost -= 7;
  switch (l.k) {
    case 'bank':
      c.cool.banned = w.day + BANNED;
      for (const k of ['income', 'property', 'business'] as const) c.taxes[k] = Math.min(20, c.taxes[k] + 1.5);
      break;
    case 'city':
      rel(w, w.cities[l.from], c.id, -38);
      grudge(w, w.cities[l.from], c.id, 18, 'insult');
      break;
    case 'mafia': {
      c.mafia.power = clamp(c.mafia.power + 14);
      const b = w.of(c.id, 'com')[0] ?? w.of(c.id, 'off')[0] ?? w.of(c.id, 'ind')[0];
      if (b) {
        b.fire = Math.max(1, b.fire);
        w.dirtyBuildings.add(b.id);
      }
      w.say(c.id, 'crime', `Un incendie en pleine nuit à ${c.name}. Personne n’a rien vu.`, { big: true });
      return;
    }
  }
  w.say(c.id, 'economy', `${c.name} ne rembourse plus ses dettes`, { big: true });
}
/** Instalments of the day, taken from the till. Returns what was paid, for the budget. */
export function serviceDebt(w: World, c: City): number {
  let paid = 0;
  for (const l of [...c.loans]) {
    if (c.money - paid < l.daily) {
      // Postponed, with a fine: the calendar moves by one day and the bill grows.
      l.missed++;
      l.daily = Math.ceil(l.daily * 1.01);
      c.credit = clamp(c.credit - 1.5, -50, 20);
      if (l.k === 'bond' && l.missed === PATIENCE - 1)
        for (const a of w.people(c.id)) if (a.bond) a.trust = clamp(a.trust - 6);
      if (l.missed >= PATIENCE) {
        if (l.k === 'bond')
          for (const a of w.people(c.id))
            if (a.bond) {
              remember(w, a, 'A perdu ses économies prêtées à la ville', -34);
              a.trust = clamp(a.trust - 18);
            }
        defaulted(w, c, l);
      }
      continue;
    }
    paid += l.daily;
    settle(w, c, l, l.daily);
    l.left--;
    l.missed = 0;
    if (l.left <= 0) {
      close(w, c, l);
      c.credit = clamp(c.credit + 6, -50, 20);
    }
  }
  // Scandals fade, and so do good deeds.
  c.credit *= 0.995;
  return paid;
}
export const financeOf = (w: World, c: City) => ({
  score: Math.round(scoreOf(w, c)),
  debt: owed(c),
  loans: c.loans,
  offers: offers(w, c),
  why: audit(w, c).filter((q) => q[1]),
});
export const creditOf = (w: World, c: City) => ({ note: ratingOf(scoreOf(w, c)) as string, debt: owed(c) });
