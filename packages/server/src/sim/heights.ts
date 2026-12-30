/** How high one may build at a place: the limit painted on the ground first, else the rule of the whole town. */
import { carries, climbs, idx, LIFT, levelUnder, matterOf, STEEL, ZONES } from '@mandat/shared';
import { canRise } from './crafts.ts';
import { ceiling } from './listing.ts';
import { levelIn } from './matter.ts';
import { storeys } from './needs.ts';
import type { Building, City, World } from './world.ts';

/** Lowest limit painted under a plot, 0 when the mayor left it to the rules of the town. */
export function painted(w: World, x: number, y: number, n = 1): number {
  let v = 0;
  for (const i of w.footprint(x, y, n)) if (w.tall[i]) v = v ? Math.min(v, w.tall[i]) : w.tall[i];
  return v;
}
/** Highest level allowed there. A choice made for one street wins over the rule made for all of them. */
export function allowed(w: World, c: City, x: number, y: number, n = 1): number {
  const v = painted(w, x, y, n),
    zone = w.zone[idx(x, y)];
  return Math.min(v ? levelUnder(ZONES[zone] || 'res', v) : c.plu.height, levelIn(c, zone));
}
/** Floors a new tower gets there: what is allowed, as far as the land carries it. 0: the builders decide. */
export function floorsAt(w: World, x: number, y: number, n = 1): number {
  const v = painted(w, x, y, n);
  return v
    ? Math.min(v, carries(w.value[idx(x, y)]), matterOf(w.cities[w.owner[idx(x, y)] - 1]?.matter ?? STEEL).floors)
    : 0;
}
/** Why this building cannot climb, or '' when it can. `pay`: the town hall insists, and helps where the street is not worth it. */
export function stuck(w: World, c: City, b: Building, pay = false): string {
  if (b.listed) return 'Bâtiment classé : on le restaure, on ne le change pas';
  if (b.site || b.ready > w.tick) return 'Un chantier est déjà en cours';
  if (b.n > 1 && (b.type !== 'res' || b.lv < 2)) return 'Ce grand terrain s’étale, il ne monte pas';
  const may = allowed(w, c, b.x, b.y, b.n);
  if (b.lv >= 3) {
    if (!climbs(b.type)) return 'Déjà à la taille maximale';
    const v = painted(w, b.x, b.y, b.n);
    if (!v) return 'Peignez une limite d’étages sur ce terrain pour le laisser monter plus haut';
    if (b.f + 2 > v) return `Limite atteinte : ${v} étages`;
    if (b.f + 2 > carries(w.value[w.cellOf(b)])) return 'Le terrain ne vaut pas assez pour porter plus d’étages';
    return '';
  }
  if (b.lv >= may) return 'Vos règles de hauteur ne le permettent pas ici';
  if (b.lv >= ceiling(w, c, b.x, b.y, b.n, b.id)) return 'Un bâtiment classé voisin limite la hauteur';
  if (b.lv >= storeys(c)) return 'La ville est encore trop jeune pour monter plus haut';
  if (b.lv > 1 && (!canRise(w, c) || c.pop <= 380))
    return 'Il faut des bâtisseurs plus savants et une ville plus grande';
  if (!pay && b.type !== 'ind' && w.value[w.cellOf(b)] <= (b.lv === 1 ? 36 : 46))
    return 'Le quartier n’attire pas encore assez';
  return '';
}
/** Floors of a tower after one more lift. */
export const lifted = (w: World, b: Building) => Math.min(b.f + LIFT, floorsAt(w, b.x, b.y, b.n));
