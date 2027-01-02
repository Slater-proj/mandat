/** What the charter of a town changes in every other system: read-only, and light enough to be asked anywhere. */
import { type ArticleId, articleOf, type BType, BUILDINGS, LEVERS, type Lever } from '@mandat/shared';
import type { City } from './world.ts';

/** Value of a lever in this town: factors multiply, points add up. */
export function lever(c: City, k: Lever): number {
  let v: number = LEVERS[k];
  for (const q of c.charter.articles) {
    const x = articleOf(q.id).fx[k];
    if (x !== undefined) v = LEVERS[k] ? v * x : v + x;
  }
  return v;
}
export const has = (c: City, id: ArticleId) => c.charter.articles.some((q) => q.id === id);
/** Article that guarantees this ordinance, or that forbids it. */
export const holding = (c: City, law: string) => c.charter.articles.find((q) => articleOf(q.id).holds === law)?.id;
export const barring = (c: City, law: string) =>
  c.charter.articles.find((q) => articleOf(q.id).bars?.includes(law))?.id;
/** Why the charter stands in the way of changing this ordinance, or ''. */
export function sealed(c: City, law: string, on: boolean): string {
  const k = on ? barring(c, law) : holding(c, law);
  return k ? `La charte ${on ? 'l’interdit' : 'la garantit'} : « ${articleOf(k).name} »` : '';
}
/** What a town may pay for with its last coins, golden rule or not: light, water, care, schools and safety. */
export const vital = (t: BType) => ['energy', 'services', 'order'].includes(BUILDINGS[t].cat);
/** Money the golden rule keeps in the till: two days of expenses. */
export function nestEgg(c: City): number {
  if (!has(c, 'golden')) return 0;
  let s = 0;
  for (const k in c.expense) s += c.expense[k];
  return s * 2;
}
