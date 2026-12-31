/**
 * Housing estates. In real life a street is seldom a parade of one-off houses: a developer buys a field and builds the
 * same house ten times, a town puts up five identical blocks. Buildings of one programme share their seed, hence
 * everything the generator draws from it. Only some parts of a town are built that way: elsewhere every house has its
 * own story, but for a few twins.
 */
import type { BuildingDTO } from './protocol.ts';

export const mix = (a: number, b: number, c: number) => {
  let h = Math.imul(a + 374761, 668265263) ^ Math.imul(b + 982451, 374761393) ^ Math.imul(c + 7919, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Side of a district, in cells: about two hundred metres. */
export const DISTRICT = 16;
/** District of a building. Edges are not drawn with a ruler: near one, some buildings belong to the other side. */
export function quarterOf(b: Pick<BuildingDTO, 'x' | 'y' | 'g'>): [number, number] {
  const blur = (s: number) => (mix(b.g, s, 3) - 0.5) * 5;
  return [Math.floor((b.x + blur(1)) / DISTRICT), Math.floor((b.y + blur(2)) / DISTRICT)];
}
export type Home = Pick<BuildingDTO, 'id' | 'type' | 'x' | 'y' | 'n' | 'lv' | 'v' | 'g' | 's' | 'e' | 'f' | 'city'>;
/** Buildings a programme counts once finished; 1 for whoever builds alone. Mansions mostly do, old streets often. */
export function programme(b: Pick<Home, 'g' | 'lv' | 'n'>): number {
  const [alone, few, many] =
    b.lv === 1 ? (b.n > 1 ? [0.6, 2, 4] : [0.12, 6, 18]) : b.lv === 2 ? [0.35, 3, 9] : [0.2, 3, 8];
  return mix(b.g, 21, b.lv) < alone ? 1 : few + Math.floor(mix(b.g, 22, b.lv) * (many - few + 1));
}
/** The house of a family that builds for itself: nobody will build the same next door. */
export function oneOff(b: Pick<Home, 'g' | 'lv' | 'n'>) {
  while (programme(b) > 1) b.g++;
}
const TREES = [
    'Tilleuls',
    'Acacias',
    'Peupliers',
    'Cèdres',
    'Érables',
    'Charmes',
    'Ormes',
    'Marronniers',
    'Pins',
    'Saules',
  ],
  FIELDS = [
    'Vergers',
    'Coteaux',
    'Hirondelles',
    'Prés-Hauts',
    'Sources',
    'Alouettes',
    'Vignes',
    'Moulins',
    'Bruyères',
    'Genêts',
  ];
/** What people call it. */
export function estateName(b: Pick<Home, 'g' | 'lv'>): string {
  const l = mix(b.g, 31, 1) < 0.5 ? TREES : FIELDS;
  return `${['Lotissement', 'Résidence', 'Cité'][b.lv - 1] ?? 'Résidence'} des ${l[Math.floor(mix(b.g, 32, 1) * l.length)]}`;
}
/** How many homes of this model stand in the town, this one included. */
export function siblings(b: Home, all: Iterable<Home>): number {
  let n = 0;
  for (const o of all) if (o.type === 'res' && o.g === b.g && o.lv === b.lv && o.n === b.n && o.city === b.city) n++;
  return n;
}
/** Side of a part of town that was planned as a whole, or was not, and the share of those that were. */
const PART = 10,
  PLANNED = 0.34;
export const planned = (b: Pick<Home, 'x' | 'y' | 'city'>) =>
  mix(Math.floor((b.x + b.city * 3) / PART), Math.floor((b.y + b.city * 7) / PART), b.city + 41) < PLANNED;
/** Towers go by pairs at most: three times the same one reads as a mistake. */
const TWINS = 2;
/** How many of the same model may stand next to this one, at most. */
const most = (o: Home) =>
  o.lv > 2
    ? Math.min(TWINS, programme(o))
    : planned(o)
      ? programme(o)
      : Math.min(programme(o), mix(o.g, 23, 1) < 0.25 ? 2 : 1);
/** Empty cells between two plots at most, a street included, for them to belong together. */
const GAP = 2;
/** A new or rebuilt home joins the programme under way next to it, if there is one: true when it did. */
export function joinEstate(b: Home, all: Iterable<Home>): boolean {
  if (b.type !== 'res') return false;
  const near: [number, Home][] = [],
    built = new Map<number, number>();
  for (const o of all) {
    if (o.type !== 'res' || o.city !== b.city || o.lv !== b.lv || o.n !== b.n || o.id === b.id) continue;
    built.set(o.g, (built.get(o.g) ?? 0) + 1);
    const far = Math.max(o.x - b.x - b.n, b.x - o.x - o.n, o.y - b.y - b.n, b.y - o.y - o.n);
    // The same developer, in the same years, within the rules of the same time.
    if (far <= GAP && o.s === b.s && Math.abs(o.e - b.e) <= 10) near.push([far, o]);
  }
  near.sort((p, q) => p[0] - q[0] || p[1].id - q[1].id);
  for (const [, o] of near) {
    if ((built.get(o.g) ?? 0) >= most(o) || planned(o) !== planned(b)) continue;
    const [here, there] = [quarterOf({ ...b, g: o.g }), quarterOf(o)];
    if (here[0] !== there[0] || here[1] !== there[1]) continue;
    b.g = o.g;
    b.v = o.v;
    b.s = o.s;
    b.e = o.e;
    b.f = o.f;
    return true;
  }
  return false;
}
