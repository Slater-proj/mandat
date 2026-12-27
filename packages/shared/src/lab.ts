/**
 * The laboratory: how discoveries lead to one another, what a mayor asks for next, and the money put on the table.
 * A mayor may aim at something far away: the steps that lead there are added by themselves.
 */
import { TECHS } from './catalog.ts';
import { horizon, techOf } from './evolve.ts';

/** What has to be known first. Every step costs less than the one it opens, so the cheapest first is always allowed. */
export const STEPS: Record<string, readonly string[]> = {
  solarRoofs: ['insulation'],
  grid: ['pipes'],
  storage: ['solarRoofs', 'grid'],
  fusion: ['storage', 'materials'],
  materials: ['prefab', 'sorting'],
  robotics: ['materials'],
  assistant: ['robotics'],
  filters: ['sorting'],
  asphalt: ['signals'],
  mobility: ['asphalt'],
  autonomous: ['mobility'],
  telehealth: ['eschool'],
  medicine: ['telehealth'],
  longevity: ['medicine'],
  vertical: ['soil'],
  sentinel: ['vertical'],
  armour: ['forensics'],
  drones: ['forensics'],
  shield: ['drones'],
  atom: ['shield'],
};
export const needsOf = (id: string): readonly string[] => STEPS[id] ?? [];
/** Column and row of each discovery on the wall of the laboratory. */
export const PLACES: Record<string, readonly [number, number]> = {
  insulation: [0, 0],
  solarRoofs: [1, 0],
  storage: [2, 0],
  pipes: [0, 1],
  grid: [1, 1],
  fusion: [3, 1],
  prefab: [0, 2],
  materials: [2, 2],
  robotics: [3, 2],
  assistant: [4, 2],
  sorting: [0, 3],
  filters: [1, 3],
  signals: [0, 4],
  asphalt: [1, 4],
  mobility: [2, 4],
  autonomous: [3, 4],
  eschool: [0, 5],
  telehealth: [1, 5],
  medicine: [2, 5],
  longevity: [3, 5],
  soil: [0, 6],
  vertical: [1, 6],
  sentinel: [2, 6],
  forensics: [0, 7],
  drones: [1, 7],
  shield: [2, 7],
  atom: [3, 7],
  armour: [1, 8],
};
/** The branches of the tree, from top to bottom: each one holds a few rows of the wall. */
export const BRANCHES: readonly { name: string; rows: readonly number[] }[] = [
  { name: 'Énergie et eau', rows: [0, 1] },
  { name: 'Construction et industrie', rows: [2, 3] },
  { name: 'Déplacements', rows: [4] },
  { name: 'Santé, savoir et nature', rows: [5, 6] },
  { name: 'Sécurité et défense', rows: [7, 8] },
];
export const branchOf = (id: string) => BRANCHES.findIndex((b) => b.rows.includes(PLACES[id]?.[1]));
/** What a town knows, with every step that leads there. Breakthroughs beyond the wall need all of it. */
export function grounded(done: readonly string[]): string[] {
  const out: string[] = [],
    all = done.some((k) => k.startsWith('x:')) ? [...Object.keys(TECHS), ...done] : done;
  for (const k of all)
    for (const n of Object.hasOwn(TECHS, k) ? routeTo(k, out) : out.includes(k) ? [] : [k]) out.push(n);
  return out;
}
/** After its year a discovery is public knowledge, and costs half as much. */
export const techPrice = (id: string, year: number): number => {
  const t = techOf(id);
  return t ? Math.round(t.cost * (year >= t.year ? 0.5 : 1)) : 1e9;
};
export const openTech = (id: string, done: readonly string[]) =>
  !done.includes(id) &&
  (id.startsWith('x:') ? horizon([...done]).includes(id) : !!techOf(id) && needsOf(id).every((k) => done.includes(k)));
/** Everything left to learn before `id`, `id` included, in the order to learn it. Empty: out of reach, or known. */
export function routeTo(id: string, done: readonly string[]): string[] {
  if (id.startsWith('x:')) return openTech(id, done) ? [id] : [];
  if (!Object.hasOwn(TECHS, id)) return [];
  const out: string[] = [],
    dig = (k: string) => {
      if (done.includes(k) || out.includes(k)) return;
      for (const n of needsOf(k)) dig(n);
      out.push(k);
    };
  dig(id);
  return out;
}
/** Those of a list that can no longer be learned once `id` is given up. */
export const without = (list: readonly string[], id: string): string[] => {
  const gone = new Set([id]);
  // A list is always in order: what comes later may depend on what came before.
  for (const k of list) if (needsOf(k).some((n) => gone.has(n))) gone.add(k);
  return list.filter((k) => !gone.has(k));
};
export const MAX_QUEUE = 20;

// --- Money for research ------------------------------------------------------------------------------
export interface Grant {
  name: string;
  /** Share of points added to what schools, universities and curious minds find by themselves. */
  boost: number;
  /** Price of each point added: the more one asks at once, the dearer it gets. */
  price: number;
}
export const LAB_FUNDS: readonly Grant[] = [
  { name: 'Aucun', boost: 0, price: 0 },
  { name: 'Modeste', boost: 0.25, price: 30 },
  { name: 'Soutenu', boost: 0.6, price: 36 },
  { name: 'Grand programme', boost: 1.2, price: 45 },
];
/** Cost per day, for a town that finds `base` points by itself. */
export const labCost = (base: number, fund: number) => {
  const f = LAB_FUNDS[fund] ?? LAB_FUNDS[0];
  return Math.round(base * f.boost * f.price);
};
