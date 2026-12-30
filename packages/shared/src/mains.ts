/**
 * What runs under the streets grows old: cables, water mains and gas pipes. The older they are, the more often they give
 * way, and the plant that feeds them sends its own people to repair them.
 */
import type { CallKind } from './calls.ts';
import type { BType } from './catalog.ts';
import { NET_KEYS, NETS, type Net } from './edit.ts';

export interface FaultDef {
  net: Net;
  /** Houses that answer: whoever feeds the network looks after it. */
  houses: BType[];
  /** Buildings cut off around it, in cells from the street where it broke. */
  reach: number;
  /** What the buildings say meanwhile. Empty when they still work: a cold radiator closes no shop. */
  why: string;
  /** Name of the firm in charge, before the name of the town. */
  firm: string;
  /** Parts and tarmac, paid by the town once it is repaired. */
  price: number;
}
export const FAULTS = {
  burst: {
    net: 'water',
    houses: ['water'],
    reach: 3,
    why: 'Conduite d’eau rompue',
    firm: 'Eaux de',
    price: 140,
  },
  gasleak: { net: 'gas', houses: ['gasworks', 'biogas'], reach: 2, why: '', firm: 'Gaz de', price: 160 },
  outage: {
    net: 'power',
    houses: ['gasplant', 'coal', 'hydro', 'mill', 'solar', 'wind', 'fusion'] as BType[],
    reach: 4,
    why: 'Panne de quartier',
    firm: 'Lumière de',
    price: 110,
  },
} satisfies Partial<Record<CallKind, FaultDef>>;
export type FaultKind = keyof typeof FAULTS;
export const FAULT_KINDS = Object.keys(FAULTS) as FaultKind[];
export const faultOf = (k: CallKind): FaultDef | undefined => (FAULTS as Partial<Record<CallKind, FaultDef>>)[k];
/** "Eaux de Clairac", "Gaz d’Hauteville". */
export const firmFor = (k: FaultKind, town: string) => {
  const f = FAULTS[k].firm;
  return /^[AEIOUYÉÈH]/i.test(town) ? `${f.slice(0, -1)}’${town}` : `${f} ${town}`;
};

/** How a town looks after what nobody sees. `from`: age, out of 100, at which pipes are replaced before they break. */
export const MAINS_CARE = [
  {
    name: 'À la panne',
    from: 0,
    desc: 'On ne touche à rien tant que rien ne casse. Gratuit, jusqu’au jour où les conduites cèdent les unes après les autres.',
  },
  {
    name: 'Courant',
    from: 70,
    desc: 'Les conduites les plus vieilles sont changées avant de céder.',
  },
  {
    name: 'Renouvellement',
    from: 40,
    desc: 'Le réseau reste presque neuf. Plus cher chaque jour, les pannes deviennent rares.',
  },
] as const;
export type MainsCare = 0 | 1 | 2;
/** Replacing what runs under a cell: the three networks together, trench included. */
export const MAIN_PRICE = 22;
const PART: Record<Net, number> = { power: 0.25, water: 0.4, gas: 0.35 };
export const mainsPrice = (net: number) =>
  Math.round(MAIN_PRICE * NET_KEYS.reduce((n, k) => n + (net & NETS[k].bit ? PART[k] : 0), 0));
