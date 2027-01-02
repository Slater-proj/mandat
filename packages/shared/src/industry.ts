/**
 * What lies under the ground, what factories make of it, and the world beyond the map that buys, sells and threatens.
 * Texts and numbers only: the rules live in the server (minerals.ts, economy.ts, powers.ts).
 */
import type { BType } from './catalog.ts';
import type { Resource, Stock } from './resources.ts';

// --- Underground ---
/** `yield`: units per worker and day. `n`: deposits drawn on a map of 160 cells, fewer on a small one. `size`: units in the ground. */
export const VEINS = {
  coal: { name: 'Charbon', yield: 6, n: 10, size: [16000, 52000], hue: '#2b2b30' },
  ore: { name: 'Fer', yield: 4.6, n: 13, size: [14000, 44000], hue: '#b4532a' },
  copper: { name: 'Cuivre', yield: 3.5, n: 9, size: [9000, 28000], hue: '#2f9e8f' },
  gold: { name: 'Or', yield: 0.65, n: 6, size: [1500, 4600], hue: '#f0c02e' },
  cobalt: { name: 'Cobalt', yield: 1.3, n: 6, size: [3200, 9500], hue: '#2f56d6' },
  uranium: { name: 'Uranium', yield: 0.85, n: 4, size: [1800, 5200], hue: '#8bd42a' },
  oil: { name: 'Pétrole', yield: 7, n: 11, size: [11000, 36000], hue: '#6b3fa0' },
  gas: { name: 'Gaz naturel', yield: 10, n: 10, size: [14000, 48000], hue: '#e2689a' },
  // Not hidden: a rocky knoll that everybody sees, one in every part of the map.
  stone: { name: 'Roche à bâtir', yield: 5, n: 16, size: [40000, 100000], hue: '#d8cdb4' },
} as const satisfies Partial<
  Record<Resource, { name: string; yield: number; n: number; size: readonly [number, number]; hue: string }>
>;
export type Vein = keyof typeof VEINS;
export const VEIN_KEYS = Object.keys(VEINS) as Vein[];
export const isFluid = (k: Vein) => k === 'oil' || k === 'gas';
/** What each kind of works can take out of the ground. */
export const digs = (t: BType, k: Vein, sea: boolean) =>
  t === 'quarry'
    ? k === 'stone'
    : t === 'mine'
      ? !isFluid(k) && k !== 'stone' && !sea
      : (t === 'well' || t === 'rig') && isFluid(k) && sea === (t === 'rig');
/** Share of the usual yield of a quarry cut in the side of a mountain, away from any outcrop. */
export const FLANK = 0.6;
/** A hill without any known deposit still gives some iron. */
export const POOR = 0.4;
/** Farthest a platform can be from the port that serves it, in cells. */
export const OFFSHORE = 48;
export const SURVEY = { cost: 1400, reach: 13, rest: 2 };
/** A deposit as its finder knows it. */
export interface VeinDTO {
  id: number;
  k: Vein;
  x: number;
  y: number;
  r: number;
  /** Share left, 0 to 100, and units left. */
  part: number;
  left: number;
  sea: boolean;
}

// --- Factories ---
/** What one unit of output takes, and what a worker makes in a day. */
export interface Recipe {
  out: Resource;
  rate: number;
  from: Partial<Stock>;
}
export const RECIPES: Partial<Record<BType, Recipe>> = {
  steelworks: { out: 'steel', rate: 3, from: { ore: 1.2, coal: 0.8 } },
  refinery: { out: 'fuel', rate: 5.2, from: { oil: 1.2 } },
  chipworks: { out: 'chips', rate: 1.3, from: { copper: 1, cobalt: 0.5, gold: 0.1 } },
  carworks: { out: 'cars', rate: 1.1, from: { steel: 1.5, chips: 0.3, goods: 0.5 } },
  arms: { out: 'weapons', rate: 0.9, from: { steel: 2, chips: 0.4 } },
};
/** Plants a private company may run in place of the town hall. */
export const LEASABLE: BType[] = ['mine', 'quarry', 'well', 'rig', 'steelworks', 'refinery', 'chipworks', 'carworks'];
export const EXTRACTS: BType[] = ['mine', 'quarry', 'well', 'rig'];
export const LEASE = {
  /** Share of its price a plant is sold for, and bought back for. */
  sell: 0.6,
  buy: 0.9,
  /** Part of the value extracted owed to the city, on top of the business tax. */
  royalty: 0.12,
  /** Losses a company bears before it goes bankrupt. */
  ruin: -4000,
};

// --- World market ---
/** Room taken by one unit in a truck, a wagon or a hold. */
export const WEIGHT: Record<Resource, number> = {
  food: 0.35,
  wood: 1,
  stone: 1,
  ore: 1,
  coal: 1,
  copper: 0.8,
  oil: 0.8,
  gas: 0.6,
  gold: 0.05,
  cobalt: 0.5,
  uranium: 0.5,
  goods: 0.5,
  steel: 0.9,
  fuel: 0.8,
  chips: 0.1,
  cars: 1.4,
  weapons: 0.6,
};
/** Units that move the world price by about one per cent when they are sold in a day. */
export const DEPTH: Record<Resource, number> = {
  food: 90,
  wood: 45,
  stone: 45,
  ore: 34,
  coal: 40,
  copper: 26,
  oil: 26,
  gas: 36,
  gold: 5,
  cobalt: 9,
  uranium: 7,
  goods: 60,
  steel: 24,
  fuel: 30,
  chips: 9,
  cars: 9,
  weapons: 5,
};
/** Freight a city can move each day, by what it has built. */
export const FREIGHT = { road: 170, station: 170, port: 280, airport: 60, intl: 200 } as const;
export const FEE = 0.15,
  FEE_EXCHANGE = 0.05;
export const MAX_TARIFF = 25;
export const CYCLES = {
  growth: {
    name: 'Croissance',
    desc: 'Les carnets de commandes se remplissent.',
    price: 1.05,
    sales: 1.04,
    next: 'boom',
  },
  boom: {
    name: 'Surchauffe',
    desc: 'Tout se vend, tout monte. Personne ne croit que cela finira.',
    price: 1.24,
    sales: 1.1,
    next: 'slump',
  },
  slump: {
    name: 'Récession',
    desc: 'Les acheteurs attendent, les prix tombent, les usines fragiles ferment.',
    price: 0.76,
    sales: 0.88,
    next: 'recovery',
  },
  recovery: { name: 'Reprise', desc: 'On rouvre, prudemment.', price: 0.93, sales: 0.98, next: 'growth' },
} as const;
export type CycleId = keyof typeof CYCLES;
export const SHOCKS: { text: string; f: Partial<Stock> }[] = [
  { text: 'Crise pétrolière : les producteurs ferment les vannes', f: { oil: 1.9, fuel: 1.7, gas: 1.3 } },
  { text: 'Pénurie mondiale d’électronique', f: { chips: 1.7, copper: 1.25, cobalt: 1.3 } },
  { text: 'Ruée vers l’or : les épargnants ont peur', f: { gold: 1.65 } },
  { text: 'Boom des batteries', f: { cobalt: 1.8, copper: 1.35 } },
  { text: 'Surproduction d’acier : les prix s’effondrent', f: { steel: 0.6, ore: 0.75, coal: 0.8 } },
  { text: 'Mauvaises récoltes à l’étranger', f: { food: 1.7 } },
  { text: 'Accord mondial sur le climat : le charbon ne se vend plus', f: { coal: 0.5, oil: 0.75, cobalt: 1.3 } },
  { text: 'Course aux armements', f: { weapons: 1.5, steel: 1.3, uranium: 1.5 } },
  { text: 'Le pétrole coule à flots, les cours plongent', f: { oil: 0.55, fuel: 0.65 } },
];
/** What the mayor asks of a stock: sell the surplus (default), keep everything, or sell all that comes in. */
export const RULES = { auto: 'Vendre le surplus', keep: 'Garder', sell: 'Tout vendre' } as const;
export type StockRule = keyof typeof RULES;

// --- Powers beyond the map ---
export const POWERS_FAR = [
  {
    name: 'Fédération de Norden',
    desc: 'Riche, froide, à cheval sur les règles.',
    buys: ['food', 'cars', 'chips', 'goods', 'fuel'],
    sells: ['wood', 'gas', 'steel'],
    /** Taste for threats, 0 to 1. */
    bite: 0.25,
  },
  {
    name: 'Émirat de Qasr',
    desc: 'Du pétrole à perte de vue, et peur d’en manquer un jour.',
    buys: ['weapons', 'gold', 'food', 'cars', 'steel'],
    sells: ['oil', 'fuel', 'gas'],
    bite: 0.45,
  },
  {
    name: 'Union de Kaigan',
    desc: 'Mille usines qui ont toujours faim.',
    buys: ['ore', 'coal', 'copper', 'cobalt', 'oil', 'steel'],
    sells: ['chips', 'cars', 'goods'],
    bite: 0.5,
  },
  {
    name: 'Directoire de Varna',
    desc: 'Des généraux, des défilés, et une carte où votre ville est déjà coloriée.',
    buys: ['weapons', 'uranium', 'steel', 'fuel', 'gold'],
    sells: ['coal', 'ore', 'cobalt', 'uranium'],
    bite: 1,
  },
] as const satisfies { name: string; desc: string; buys: Resource[]; sells: Resource[]; bite: number }[];
/** A contract with a power: open to every city, then honoured day after day. */
export interface OrderDTO {
  id: number;
  power: number;
  k: Resource;
  /** The city delivers when true, receives otherwise. */
  sell: boolean;
  /** Units a day, euros per unit, length. */
  amount: number;
  price: number;
  days: number;
  /** Last day to sign. */
  until: number;
  /** City bound by it, -1 while it is open. */
  city: number;
  left: number;
  missed: number;
  /** The buyer is under embargo: well paid, and it leaves traces. */
  dark: boolean;
}
export const MAX_ORDERS = 4;
/** Missed deliveries before a contract is torn up. */
export const MISSES = 5;
/** An ultimatum, then strikes, from beyond the map. */
export interface ThreatDTO {
  power: number;
  city: number;
  stage: 'ultimatum' | 'strikes';
  /** Day the present stage ends. */
  until: number;
  /** Asked for once, to be left alone. */
  tribute: number;
  force: number;
  /** Buildings hit so far, missiles stopped. */
  hit: number;
  shot: number;
  /** One attempt to talk. */
  talked: boolean;
}
export interface MarketDTO {
  prices: Stock;
  /** A price every two days, in per cent of the usual price. */
  hist: Record<Resource, number[]>;
  cycle: CycleId;
  shock: { text: string; until: number; f: Partial<Stock> } | null;
  orders: OrderDTO[];
  threat: ThreatDTO | null;
}
/** What a mayor sees of their own economy. */
export interface IndustryDTO {
  veins: VeinDTO[];
  rules: Partial<Record<Resource, StockRule>>;
  tariff: number;
  /** Freight used yesterday, and what the city can move. */
  freight: [number, number];
  /** Relation with each power. */
  far: number[];
  /** Days before the next survey. */
  rest: number;
  /** Plants run by companies: value owed to the city yesterday, their treasury. */
  firms: { id: number; due: number; cash: number }[];
}

// --- Sky gone wrong ---
export const WRATHS = {
  hurricane: { name: 'Ouragan', desc: 'Toits arrachés, lignes coupées, rivières qui débordent.', warn: 3 },
  tornado: { name: 'Tornade', desc: 'Un couloir étroit où il ne reste rien.', warn: 1 },
  freeze: {
    name: 'Grand froid',
    desc: 'Moins vingt pendant des jours : chauffage à fond, port gelé, sans-abri en danger.',
    warn: 2,
  },
  scorch: {
    name: 'Canicule',
    desc: 'Les anciens souffrent, l’eau manque, la forêt n’attend qu’une étincelle.',
    warn: 2,
  },
  deluge: { name: 'Déluge', desc: 'Des jours de pluie. Les quartiers bas ont de l’eau jusqu’aux fenêtres.', warn: 2 },
  meteor: {
    name: 'Météorite',
    desc: 'Un rocher venu de l’espace. Dans le cercle rouge, rien ne tiendra, et le relief changera pour toujours.',
    warn: 4,
  },
} as const;
export type WrathId = keyof typeof WRATHS;
/** What a mayor can order when the sky turns. `cut`: share of the harm avoided. */
export const MEASURES = {
  shelter: {
    name: 'Mettre les habitants à l’abri',
    desc: 'Écoles et gymnases ouverts, rues vides.',
    perCap: 5,
    cut: 0.7,
    on: ['hurricane', 'tornado', 'deluge', 'meteor'],
  },
  evacuate: {
    name: 'Évacuer le cercle rouge',
    desc: 'Cars et trains vident tout ce qui est visé.',
    perCap: 12,
    cut: 0.93,
    on: ['meteor'],
  },
  deflect: {
    name: 'Envoyer une fusée la dévier',
    desc: 'Une chance sur deux, davantage avec chaque vol déjà réussi. Il faut avoir lancé un satellite.',
    perCap: 40,
    cut: 1,
    on: ['meteor'],
  },
  secure: {
    name: 'Consolider les bâtiments',
    desc: 'Volets, sangles, grues couchées : un tiers de dégâts en moins.',
    perCap: 9,
    cut: 0.35,
    on: ['hurricane', 'tornado'],
  },
  sandbags: {
    name: 'Poser des sacs de sable',
    desc: 'Les quartiers bas tiennent bien mieux.',
    perCap: 6,
    cut: 0.6,
    on: ['deluge', 'hurricane'],
  },
  warm: { name: 'Ouvrir des salles chauffées', desc: 'Personne ne dort dehors.', perCap: 4, cut: 0.75, on: ['freeze'] },
  cool: {
    name: 'Ouvrir des salles fraîches',
    desc: 'On passe voir chaque personne âgée.',
    perCap: 4,
    cut: 0.7,
    on: ['scorch'],
  },
  ration: {
    name: 'Limiter l’eau et le courant',
    desc: 'Les réseaux tiennent, tout le monde râle.',
    perCap: 0,
    cut: 0.5,
    on: ['scorch', 'freeze'],
  },
} as const satisfies Record<
  string,
  { name: string; desc: string; perCap: number; cut: number; on: readonly WrathId[] }
>;
export type MeasureId = keyof typeof MEASURES;
export const MEASURE_KEYS = Object.keys(MEASURES) as MeasureId[];
export interface WrathDTO {
  k: WrathId;
  x: number;
  y: number;
  /** Heading, in cells per tick. */
  dx: number;
  dy: number;
  r: number;
  /** First and last tick. Before the first, it is only a forecast. */
  from: number;
  until: number;
  /** Buildings damaged and lost so far. */
  hurt: number;
  lost: number;
}
