import type { BType } from './catalog.ts';
import type { Resource } from './resources.ts';

/**
 * Transport companies. Each owns its vehicles, sleeps in a real building and lives from what it carries: the exports of
 * its town first, then whatever a neighbour lacks. `price`: one vehicle; `run`: its cost per day, crew and fuel; `room`:
 * weight it moves per day; `rate`: paid per unit of weight.
 */
export const HAULERS = {
  road: {
    name: 'Transport routier',
    one: 'camion',
    first: 'un premier camion',
    many: 'camions',
    desc: 'Va partout où passe une route. Peu de charge, mais au pied de chaque usine.',
    base: ['depot', 'market', 'ind', 'farm'],
    where: 'un entrepôt, un marché couvert ou une usine',
    price: 1400,
    run: 26,
    room: 24,
    rate: 2.1,
    most: 8,
  },
  rail: {
    name: 'Fret ferroviaire',
    one: 'locomotive',
    first: 'une première locomotive',
    many: 'locomotives',
    desc: 'Lourd et bon marché au kilo, dès que la gare est reliée.',
    base: ['station'],
    where: 'une gare',
    price: 5200,
    run: 85,
    room: 95,
    rate: 1.55,
    most: 4,
  },
  sea: {
    name: 'Compagnie maritime',
    one: 'cargo',
    first: 'un premier cargo',
    many: 'cargos',
    desc: 'Lent, énorme, imbattable pour le minerai et le charbon.',
    base: ['port'],
    where: 'un port',
    price: 9500,
    run: 140,
    room: 190,
    rate: 1.3,
    most: 4,
  },
  air: {
    name: 'Fret aérien',
    one: 'avion-cargo',
    first: 'un premier avion-cargo',
    many: 'avions-cargos',
    desc: 'Cher, rapide : pour les puces, les voitures et l’or.',
    base: ['intl', 'airport'],
    where: 'un aéroport',
    price: 13000,
    run: 210,
    room: 55,
    rate: 5.6,
    most: 4,
  },
} as const satisfies Record<
  string,
  {
    name: string;
    one: string;
    first: string;
    many: string;
    desc: string;
    base: BType[];
    where: string;
    price: number;
    run: number;
    room: number;
    rate: number;
    most: number;
  }
>;
export type HaulKind = keyof typeof HAULERS;
export const HAUL_KINDS = Object.keys(HAULERS) as HaulKind[];
/** Part of the cost of a vehicle that runs even while it waits empty: garage, insurance. The rest is crew and fuel. */
export const IDLE = 0.35;
/** What a fleet costs in a day, for the share of its room that was used. */
export const runCost = (k: HaulKind, n: number, used: number) =>
  n * HAULERS[k].run * (IDLE + (1 - IDLE) * Math.min(1, Math.max(0, used)));
/** Companies a town can feed at the same time. */
export const MAX_HAULERS = 5;
/** Second-hand value of a vehicle. */
export const RESALE = 0.55;
export const HAUL_HUES = ['#d4553b', '#2f6fc1', '#2f9a75', '#e0a12b', '#8a56c2', '#1f2f45', '#c2568f', '#5f8f3b'];
/** A standing order: this resource, to that town (-1: the rest of the world). Without one, the company chooses. */
export interface HaulOrder {
  k: Resource;
  to: number;
}
export interface HaulerDTO {
  id: number;
  city: number;
  k: HaulKind;
  name: string;
  /** Position of its colour in HAUL_HUES. */
  hue: number;
  /** Building its vehicles sleep in, and how many there are. */
  base: number;
  n: number;
  /** Building where each lorry stands or is going to, 0 out of the map. */
  at: number[];
  /** Run by the town hall, or by somebody who takes the profit and the risk. */
  own: boolean;
  order: HaulOrder | null;
  /** Weight carried yesterday, what it brought, and what is left in the till. */
  moved: number;
  cash: number;
  fund: number;
  /** What it did, or why it did nothing. */
  note: string;
}
/** Numbers of lorries on the map: above every citizen, below what a graphics key can hold. */
export const LORRY = 2e8;
export const lorryOf = (hauler: number, n: number) => LORRY + hauler * 16 + n;
export const isLorry = (i: number) => i >= LORRY && i < LORRY * 1.3;
export const haulerOf = (i: number) => Math.floor((i - LORRY) / 16);
/** What a lorry is built for. Its body never changes with the load of the day: the load is chosen to suit it. */
export type LorryBody = 'lorry' | 'tipper' | 'tanker' | 'logger' | 'carrier' | 'mixer' | 'flatbed' | 'van';
const BODY: Partial<Record<Resource, LorryBody>> = {
  wood: 'logger',
  stone: 'tipper',
  ore: 'tipper',
  coal: 'tipper',
  copper: 'tipper',
  cobalt: 'tipper',
  uranium: 'tipper',
  oil: 'tanker',
  gas: 'tanker',
  fuel: 'tanker',
  cars: 'carrier',
};
export const bodyFor = (k: Resource): LorryBody => BODY[k] ?? 'lorry';
const MIX: LorryBody[] = ['lorry', 'tipper', 'lorry', 'logger', 'tanker', 'lorry', 'tipper', 'lorry'];
/** Body of lorry `i`: that of its standing order, or its own. */
export const bodyOf = (i: number, order: HaulOrder | null): LorryBody =>
  order ? bodyFor(order.k) : MIX[(((i - LORRY) >> 4) * 3 + ((i - LORRY) & 15)) % MIX.length];
