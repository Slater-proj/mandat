/** Borrowing: who lends, at what price, and what happens to those who do not pay back. */
import { clampTo } from './constants.ts';

export type Lender = 'bank' | 'bond' | 'city' | 'mafia';
export interface LenderDef {
  name: string;
  desc: string;
  /** What a default costs, said before signing. */
  risk: string;
  /** Interest over one year, before the premium asked from doubtful cities. */
  rate: number;
  /** Days of revenue this lender accepts to advance to a city with a perfect reputation. */
  reach: number;
}
export const LENDERS: Record<Lender, LenderDef> = {
  bank: {
    name: 'Banque régionale',
    desc: 'Prête à toute ville qui tient ses comptes. Le taux suit votre note.',
    risk: 'En cas de défaut, vos impôts montent d’office et plus aucune banque ne prête pendant quatre ans.',
    rate: 0.07,
    reach: 16,
  },
  bond: {
    name: 'Emprunt citoyen',
    desc: 'Vos habitants prêtent leurs économies et touchent les intérêts. Il faut leur confiance.',
    risk: 'En cas de défaut, des familles perdent leur épargne et ne vous le pardonnent pas.',
    rate: 0.04,
    reach: 9,
  },
  city: {
    name: 'Ville amie',
    desc: 'Une voisine en bons termes avance l’argent, presque sans intérêts.',
    risk: 'En cas de défaut, l’amitié devient rancune.',
    rate: 0.02,
    reach: 8,
  },
  mafia: {
    name: 'Un ami de la famille',
    desc: 'Aucune question, l’argent est là ce soir, quelle que soit votre note.',
    risk: 'En cas de retard, des choses brûlent. Et chaque euro laisse une trace.',
    rate: 0.34,
    reach: 6,
  },
};
export const LENDER_KEYS = Object.keys(LENDERS) as [Lender, ...Lender[]];
/** Lengths offered, in days: one, two or four years. */
export const TERMS = [24, 48, 96] as const;
export const MAX_LOANS = 4,
  /** Instalments missed in a row before the lender loses patience. */
  PATIENCE = 6;

/** Notes given by the agency, best first, with the score each one asks for. */
export const RATINGS = [
  ['AAA', 88],
  ['AA', 78],
  ['A', 68],
  ['BBB', 56],
  ['BB', 44],
  ['B', 32],
  ['C', 16],
  ['D', 0],
] as const;
export type Rating = (typeof RATINGS)[number][0];
export const ratingOf = (score: number): Rating => (RATINGS.find(([, s]) => score >= s) ?? RATINGS[7])[0];
/** Yearly interest asked by a lender: doubtful cities pay up to three times the price. */
export const rateFor = (k: Lender, score: number, years: number) =>
  Math.round(
    LENDERS[k].rate * (k === 'mafia' ? 1 : 1 + clampTo(80 - score, 0, 80) / 40) * (1 + (years - 1) * 0.06) * 1000,
  ) / 1000;
/** What is paid each day. Interest is due on the whole sum: simple to read, a little unfair, like in life. */
export const instalment = (sum: number, rate: number, days: number) =>
  Math.ceil((sum * (1 + (rate * days) / 24)) / days);

export interface LoanDTO {
  id: number;
  k: Lender;
  /** Lending city, -1 for the others. */
  from: number;
  sum: number;
  rate: number;
  daily: number;
  /** Length agreed, and instalments left. */
  days: number;
  left: number;
  missed: number;
}
export interface OfferDTO {
  k: Lender;
  from: number;
  /** Most it would lend today, 0 when it refuses, and why. */
  max: number;
  why: string;
}
export interface FinanceDTO {
  score: number;
  /** Everything still to be paid. */
  debt: number;
  loans: LoanDTO[];
  offers: OfferDTO[];
  /** What the agency looks at, in words, with its weight. */
  why: [string, number][];
}
