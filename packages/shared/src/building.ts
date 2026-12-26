/**
 * Building sites and those who run them. A site goes through five phases, each with its own materials, which come by
 * road from wherever they are; firms employ residents, answer tenders, grow and go under.
 */

import { type BType, BUILDINGS } from './catalog.ts';
import type { LorryBody } from './haulers.ts';
import { isMarvel } from './marvels.ts';
import type { Resource } from './resources.ts';
import { isGreen } from './squares.ts';

// --- Phases ------------------------------------------------------------------------------------------
export const PHASES = [
  { name: 'Terrassement', doing: 'creuse et nivelle', share: 0.14 },
  { name: 'Fondations', doing: 'coule les fondations', share: 0.2 },
  { name: 'Gros œuvre', doing: 'monte les murs', share: 0.34 },
  { name: 'Toiture', doing: 'pose le toit', share: 0.12 },
  { name: 'Finitions', doing: 'finit l’intérieur', share: 0.2 },
] as const;
export type Phase = 0 | 1 | 2 | 3 | 4;
/** What a site can be there for. Only `new`, `fix` and `wing` close the building; the others go on around those inside. */
export const JOBS = {
  new: { name: 'Construction', from: 0 },
  raise: { name: 'Agrandissement', from: 1 },
  fix: { name: 'Réhabilitation', from: 2 },
  wing: { name: 'Extension', from: 1 },
  gear: { name: 'Modernisation', from: 4 },
  mend: { name: 'Rénovation', from: 4 },
} as const;
export type JobKind = keyof typeof JOBS;

// --- Materials ---------------------------------------------------------------------------------------
export const MATERIALS = ['stone', 'wood', 'steel', 'copper', 'goods'] as const satisfies Resource[];
export type Material = (typeof MATERIALS)[number];
/** What a foreman calls them, and what the sign on the fence says when they are late. */
export const MATERIAL_NAMES: Record<Material, { name: string; wait: string; from: string }> = {
  stone: { name: 'Béton et pierre', wait: 'en attente de béton', from: 'une carrière' },
  wood: { name: 'Bois de charpente', wait: 'en attente de bois', from: 'une scierie' },
  steel: { name: 'Acier', wait: 'en attente d’acier', from: 'une aciérie' },
  copper: { name: 'Câbles et cuivre', wait: 'en attente de câbles', from: 'une mine de cuivre' },
  goods: { name: 'Fenêtres et équipements', wait: 'en attente de fenêtres', from: 'des ateliers' },
};
/** Units by phase and material. */
export type Bill = Partial<Record<Material, number>>[];
/** How much there is to build, in houses: the plot, and the floors on it. */
export function bulk(t: BType, lv: number, n: number, manor = false): number {
  if (isGreen(t)) return 0.5 * n * n;
  if (BUILDINGS[t].cat === 'zone') return [1, 2.6, 6][lv - 1] * (manor ? 1.5 : 1 + (n * n - 1) * 0.7);
  const a = n * n;
  return 2.2 * (a <= 16 ? a : 16 + (a - 16) * 0.3) * (isMarvel(t) ? 1.6 : 1);
}
/**
 * Everything a building is made of. Houses stand on a wooden frame, or on stone where the town has always built that way
 * (`style` 0 and 1); anything taller is concrete and steel, and the newest generations use more steel and more cables.
 */
export function billOf(
  b: { type: BType; lv: number; n: number; s: number; gen: number },
  k: JobKind,
  manor = false,
): Bill {
  const t = b.type,
    m = bulk(t, b.lv, b.n, manor) * { new: 1, raise: 0.8, fix: 0.5, wing: 0.35, gear: 0.3, mend: 0.18 }[k],
    small = BUILDINGS[t].cat === 'zone' && b.lv === 1 && t !== 'ind',
    old = isMarvel(t),
    masonry = b.s < 2;
  const l: Bill = isGreen(t)
    ? [{}, { stone: 2 * m }, {}, {}, { wood: 4 * m }]
    : old
      ? [{}, { stone: 5 * m }, { stone: 6 * m, wood: 1.5 * m }, { stone: m, wood: m }, { goods: 0.4 * m }]
      : small
        ? [
            {},
            { stone: 4 * m },
            masonry ? { stone: 4 * m, wood: 2 * m } : { wood: 6 * m },
            { wood: 2 * m },
            { goods: 1.4 * m },
          ]
        : [
            {},
            { stone: 3.4 * m },
            { stone: 2.6 * m, steel: (0.5 + Math.min(4, b.gen) * 0.06) * m },
            { stone: 0.5 * m, wood: 0.8 * m },
            { goods: 0.9 * m, copper: (0.3 + Math.min(4, b.gen) * 0.05) * m },
          ];
  return l.map((q, i) =>
    i < JOBS[k].from
      ? {}
      : Object.fromEntries(
          Object.entries(q)
            .map(([r, v]) => [r, Math.round(v * 2) / 2])
            .filter((e) => (e[1] as number) > 0),
        ),
  );
}
/** Units a lorry carries to a site. */
export const TRUCKLOAD = 24;
/** People a site keeps busy. */
export const crewFor = (m: number, k: JobKind) =>
  k === 'mend' || k === 'gear' ? 2 : Math.max(2, Math.min(10, Math.round(2 + Math.sqrt(m) * 1.1)));

// --- Firms ------------------------------------------------------------------------------------------
export const SKILLS = {
  house: { name: 'Maisons et immeubles', short: 'Bâtiment', first: ['Bâtisseurs', 'Maisons', 'Constructions'] },
  public: {
    name: 'Travaux publics',
    short: 'Travaux publics',
    first: ['Travaux publics', 'Génie civil', 'Entreprise'],
  },
  raze: { name: 'Démolition et tri', short: 'Démolition', first: ['Démolition', 'Déblais', 'Terrassement'] },
  old: {
    name: 'Rénovation et patrimoine',
    short: 'Patrimoine',
    first: ['Tailleurs de pierre', 'Charpentes', 'Compagnons'],
  },
} as const;
export type Skill = keyof typeof SKILLS;
export const SKILL_KEYS = Object.keys(SKILLS) as Skill[];
/** How the town hall chooses among the offers it receives for its own buildings. `price`: what the choice does to the bill. */
export const TENDERS = {
  sure: { name: 'La plus fiable', desc: 'Prix habituel, peu de retards et d’accidents.', price: 1 },
  cheap: { name: 'La moins chère', desc: '7 % d’économie, mais les délais et la qualité en souffrent.', price: 0.93 },
  fast: { name: 'La plus rapide', desc: '10 % plus cher : équipes renforcées, un tiers de temps gagné.', price: 1.1 },
  local: {
    name: 'Celle d’ici',
    desc: 'Une entreprise de la ville si possible : emplois et taxes restent.',
    price: 1.03,
  },
} as const;
export type Tender = keyof typeof TENDERS;
export const TENDER_KEYS = Object.keys(TENDERS) as [Tender, ...Tender[]];
/** Look of a workshop that became the yard of a firm (see LOFT for homes). */
export const YARD = 2;
export const MAX_BUILDERS = 4;
/** Hours of the day when a site works, unless a night team was hired. */
export const SITE_DAY: [number, number] = [6, 19];

// --- Vehicles of a firm: one of each kind for every set of machines -----------------------------------
export const YARD_FLEET = ['van', 'mixer', 'tipper', 'flatbed', 'lorry'] as const satisfies LorryBody[];
/** Numbers of these vehicles, among those of the lorries (see haulers.ts). */
export const SITE_LORRY = 2.4e8;
/** From here on, vehicles of the region: craftsmen and carriers who come for a site and go. */
export const GUEST = 1e5;
export const truckOf = (firm: number, slot: number) => SITE_LORRY + firm * 64 + slot;
export const isTruck = (i: number) => i >= SITE_LORRY && i < 2.6e8;
export const firmOfTruck = (i: number) => Math.floor((i - SITE_LORRY) / 64);
export const slotOf = (i: number) => (i - SITE_LORRY) % 64;
export const bodyOfTruck = (i: number): LorryBody => YARD_FLEET[slotOf(i) % YARD_FLEET.length];
/** Which of them carries what. Concrete travels in a mixer, bricks and blocks in a tipper. */
export const truckFor = (k: Resource, phase: number): number =>
  k === 'stone' ? (phase === 1 ? 1 : 2) : k === 'goods' || k === 'copper' ? 4 : 3;

// --- For the client -----------------------------------------------------------------------------------
/** Why nobody works: nothing, a material on its way, no crew, the sky, an accident, or simply the night. */
export type SiteWait = '' | 'mat' | 'crew' | 'sky' | 'hurt' | 'night';
export interface SiteDTO {
  k: JobKind;
  /** Share done (0 to 1) at tick `at`, and what each tick adds: 0 when nobody works. */
  p: number;
  at: number;
  rate: number;
  phase: Phase;
  wait: SiteWait;
  miss: Material | '';
  firm: number;
  crew: number;
  /** Materials on the ground: how much of what the phase asks for has come, 0 to 1. */
  pile: Partial<Record<Material, number>>;
}
export interface BuilderDTO {
  id: number;
  city: number;
  name: string;
  hue: number;
  skill: Skill;
  /** Building it works from, 0 for craftsmen who come from the region. */
  base: number;
  staff: number;
  /** Sets of machines, and where each vehicle stands: a building, 0 when it is out of the map. */
  n: number;
  at: number[];
  rep: number;
  fund: number;
  /** Buildings delivered, those delivered late, accidents, and works under way. */
  done: number;
  late: number;
  hurt: number;
  jobs: number;
  boss: string;
  note: string;
}
/** What the sheet of a building shows about its site. */
export interface WorksiteDTO extends SiteDTO {
  need: Bill;
  /** Units come, units on the road or ordered, by material, for all phases together. */
  got: Partial<Record<Material, number>>;
  due: { k: Material; n: number; from: string; at: number }[];
  /** Tick at which it should open, and since when it has been standing still. */
  end: number;
  since: number;
  night: boolean;
  /** Belongs to the town: its mayor may give orders. */
  ours: boolean;
  /** Price of a delivery by express, and of a night team. 0: nothing to buy. */
  rush: number;
  shift: number;
  /** Late by so many hours on what was promised. */
  late: number;
  /** No road out, or a blockade: nothing can be bought from the world. */
  sealed: boolean;
  firmName: string;
  /** What it costs to send the builders home, and who else would take over. */
  change: number;
  offers: BidDTO[];
}
/** What a firm asks for a site: price and pace against the usual ones, and how far it can be trusted. */
export interface BidDTO {
  firm: number;
  name: string;
  price: number;
  pace: number;
  rep: number;
}
export const clampRate = (v: number) => Math.min(1, Math.max(0, v));
/** Share of the works each phase takes for this kind of job, all phases adding up to one. */
export function sharesOf(k: JobKind): number[] {
  const from = JOBS[k].from,
    all = PHASES.reduce((s, p, i) => s + (i >= from ? p.share : 0), 0);
  return PHASES.map((p, i) => (i >= from ? p.share / all : 0));
}
/** Phase under way once a share `u` of the works is done, and how far into it. */
export function phaseAt(k: JobKind, u: number): { phase: Phase; f: number } {
  const l = sharesOf(k);
  let from = 0;
  for (let i = JOBS[k].from as number; i < 5; i++) {
    if (u < from + l[i] - 1e-9 || i === 4) return { phase: i as Phase, f: Math.min(1, Math.max(0, (u - from) / l[i])) };
    from += l[i];
  }
  return { phase: 4, f: 1 };
}
/** How far the works can go with what has been delivered, and what will be missing then. */
export function reachOf(
  k: JobKind,
  bill: Bill,
  got: Partial<Record<Material, number>>,
): { u: number; miss: Material | '' } {
  const l = sharesOf(k),
    left: Partial<Record<Material, number>> = { ...got };
  let from = 0;
  for (let i = JOBS[k].from as number; i < 5; i++) {
    let f = 1,
      miss: Material | '' = '';
    for (const m of MATERIALS) {
      const n = bill[i][m] ?? 0;
      if (!n) continue;
      const q = (left[m] ?? 0) / n;
      if (q < f - 1e-6) {
        f = Math.max(0, q);
        miss = m;
      }
      left[m] = (left[m] ?? 0) - n;
    }
    if (miss) return { u: from + f * l[i], miss };
    from += l[i];
  }
  return { u: 1, miss: '' };
}
