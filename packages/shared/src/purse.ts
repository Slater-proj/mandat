/**
 * How a mayor handles public money. Seven ways, each read from character and schooling, never drawn at random: whoever
 * knows the person can guess what will become of the coffers. Every fault works through a real mechanism, and every one
 * of these ways can be the right one for a while.
 */
import type { Trait } from './trades.ts';

export interface Purse {
  name: string;
  desc: string;
  /** What it takes, in standard deviations from the average; `edu` is schooling, 0 to 3. */
  from: Partial<Record<Trait | 'edu', number>>;
  /** Share of the usual savings kept aside. */
  save: number;
  /** Days of revenue nobody touches. */
  cushion: number;
  /** Days of revenue the town may owe before they admit there is a problem. */
  denial: number;
  /** Days of deficit seen coming while there is still money. */
  foresight: number;
  /** How much of the running cost of a new building they think of: 1 is all of it. */
  heed: number;
  /** Share of the daily surplus they are ready to promise to lenders. */
  credit: number;
  /** Share of the daily revenue that never reaches the coffers. */
  leak: number;
  /** Share of a day's revenue handed out before an election, per head of anger. */
  gifts: number;
}
export const PURSES = {
  steady: {
    name: 'Ordinaire',
    desc: 'Tient ses comptes comme on tient un ménage : sans génie, sans folie.',
    from: {},
    save: 1,
    cushion: 0,
    denial: 0.05,
    foresight: 0,
    heed: 1,
    credit: 0.5,
    leak: 0,
    gifts: 0.3,
  },
  steward: {
    name: 'Prévoyante',
    desc: 'Lit les chiffres avant les discours. Voit le trou venir, et serre la ceinture quand il est encore temps.',
    from: { con: 1, hon: 0.4, edu: 0.7 },
    save: 1.5,
    cushion: 1,
    denial: 0,
    foresight: 14,
    heed: 1.4,
    credit: 0.45,
    leak: 0,
    gifts: 0,
  },
  miser: {
    name: 'Avare',
    desc: 'Une caisse pleine, des écoles qui prennent l’eau. Répond « plus tard » à tout ce qui coûte.',
    from: { con: 0.7, soc: -0.9, cha: -0.4 },
    save: 4.5,
    cushion: 3.5,
    denial: 0,
    foresight: 8,
    heed: 2.4,
    credit: 0,
    leak: 0,
    gifts: 0,
  },
  gambler: {
    name: 'Audacieuse',
    desc: 'Emprunte pour bâtir, et compte sur la croissance pour rembourser. Souvent, ça marche.',
    from: { amb: 1, con: 0.4, cha: 0.3 },
    save: 0.5,
    cushion: 0,
    denial: 0.5,
    foresight: 0,
    heed: 0.7,
    credit: 0.85,
    leak: 0,
    gifts: 0.2,
  },
  lavish: {
    name: 'Dépensière',
    desc: 'Ne sait pas dire non. Tout le monde l’aime, sauf le comptable.',
    from: { soc: 0.7, cha: 0.8, con: -0.7 },
    save: 0.25,
    cushion: 0,
    denial: 1.6,
    foresight: 0,
    heed: 0.35,
    credit: 0.7,
    leak: 0,
    gifts: 1.4,
  },
  lost: {
    name: 'Dépassée',
    desc: 'De la bonne volonté, et des factures dans un tiroir. Oublie que ce qu’on ouvre, il faut le faire tourner.',
    from: { con: -0.9, edu: -0.8 },
    save: 0.7,
    cushion: 0,
    denial: 1.1,
    foresight: 0,
    heed: 0.15,
    credit: 0.3,
    leak: 0,
    gifts: 0.4,
  },
  crooked: {
    name: 'Douteuse',
    desc: 'Les chantiers coûtent toujours un peu plus cher ici, et personne ne sait dire pourquoi.',
    from: { hon: -1.3, amb: 0.5 },
    save: 0.6,
    cushion: 0,
    denial: 0.8,
    foresight: 0,
    heed: 0.8,
    credit: 0.6,
    leak: 0.035,
    gifts: 0.8,
  },
} as const satisfies Record<string, Purse>;
export type PurseId = keyof typeof PURSES;
export const PURSE_IDS = Object.keys(PURSES) as PurseId[];
export const purseDef = (k: PurseId): Purse => PURSES[k];

/** Averages and spreads among the people who run for office, schooling included. */
const NORM: Record<Trait | 'edu', [number, number]> = {
  amb: [58, 20],
  soc: [52, 20],
  hon: [60, 20],
  agr: [36, 18],
  con: [54, 18],
  cha: [56, 20],
  edu: [1.5, 1],
};
const SIGNS = PURSE_IDS.map((k) => {
  const by = Object.entries(purseDef(k).from) as [Trait | 'edu', number][];
  return { k, by, norm: Math.sqrt(by.reduce((n, q) => n + q[1] * q[1], 0)) };
});
/** The way that suits somebody best; nothing marked, and they are like everybody else. */
export function purseFrom(tr: Record<Trait, number>, edu: number): PurseId {
  let best: PurseId = 'steady',
    top = 0.6;
  for (const { k, by, norm } of SIGNS) {
    if (!norm) continue;
    let s = 0;
    for (const [t, v] of by) s += (((t === 'edu' ? edu : tr[t]) - NORM[t][0]) / NORM[t][1]) * v;
    s /= norm;
    if (s > top) {
      top = s;
      best = k;
    }
  }
  return best;
}
/** What the coffers look like to anybody who reads the accounts, from their content and a day's balance. */
export function ledger(money: number, revenue: number, flow: number): string {
  const days = money / Math.max(200, revenue);
  if (days < -3) return 'En faillite';
  if (days < -1) return 'Surendettée';
  if (days < 0) return 'Dans le rouge';
  if (flow < -revenue * 0.04) return days > 4 ? 'Vit sur ses réserves' : 'En déficit';
  return days > 8 ? 'Prospère' : days > 2 ? 'Saine' : 'Au jour le jour';
}
