/** What lies under the ground: drawn once with the map, unknown to everybody until somebody looks for it, and finite. */
import {
  type BType,
  CELLS,
  cx,
  cy,
  idx,
  inMap,
  isFluid,
  MAP,
  POOR,
  SURVEY,
  VEIN_KEYS,
  VEINS,
  type Vein,
  type VeinDTO,
  WATER,
} from '@mandat/shared';
import { no, ok, type Result } from './result.ts';
import { Rng } from './rng.ts';
import type { Building, City, World } from './world.ts';

export interface Deposit {
  id: number;
  k: Vein;
  x: number;
  y: number;
  r: number;
  size: number;
  left: number;
  sea: boolean;
  /** Cities that know about it, one bit each. */
  known: number;
}
/** Drawn with dice of its own: the same map keeps the same relief, and an older save gets the deposits of its seed. */
/** Height range where each mineral is usually found. */
const BEDS: Record<Vein, readonly [number, number]> = {
  // Old swamps folded at the foot of the mountains.
  coal: [6, 12],
  ore: [7, 15],
  // Hot water rising through young or volcanic rock leaves metals behind.
  copper: [9, 18],
  gold: [10, 19],
  cobalt: [9, 18],
  uranium: [8, 16],
  // Ancient seabeds: the plains, and what lies off the coast.
  oil: [3, 6],
  gas: [3, 7],
};
/** How likely a cell is to hide a mineral, 0 to 1. Nobody digs on a cliff: steep ground hardly counts. */
function likely(k: Vein, height: Uint8Array, i: number): number {
  const h = height[i],
    [lo, hi] = BEDS[k],
    off = h < lo ? lo - h : h > hi ? h - hi : 0,
    steep = Math.max(...[3, -3, 3 * MAP, -3 * MAP].map((d) => Math.abs((height[i + d] ?? h) - h)));
  return (1 / (1 + off * 0.8)) * (steep > 4 ? 0.15 : 1);
}
export function seedVeins(seed: number, height: Uint8Array): Deposit[] {
  const r = new Rng((seed ^ 0x0dd1e5) | 0),
    l: Deposit[] = [],
    wet: number[] = [],
    dry: number[] = [];
  for (let i = 0; i < CELLS; i++) {
    if (cx(i) < 5 || cy(i) < 5 || cx(i) > MAP - 6 || cy(i) > MAP - 6) continue;
    // A platform needs room: only wide water counts.
    if (height[i] >= WATER) dry.push(i);
    else if ([2, -2, 2 * MAP, -2 * MAP].every((d) => height[i + d] < WATER)) wet.push(i);
  }
  for (const k of VEIN_KEYS) {
    const v = VEINS[k];
    for (let n = 0; n < v.n; n++) {
      const sea = isFluid(k) && wet.length > 60 && n % 2 === 1,
        from = sea ? wet : dry;
      for (let t = 0; t < 40; t++) {
        // Several places are weighed, and the likeliest one wins: chance keeps its say, geology has the last word.
        const i = Array.from({ length: sea ? 1 : 9 }, () => r.pick(from))
            .map((j) => [j, likely(k, height, j) * r.range(0.5, 1)] as const)
            .sort((a, b) => b[1] - a[1])[0][0],
          rad = r.int(3, 5);
        if (l.some((q) => Math.hypot(q.x - cx(i), q.y - cy(i)) < q.r + rad + 1)) continue;
        const size = Math.round(r.range(v.size[0], v.size[1]) * (rad / 4));
        l.push({ id: l.length + 1, k, x: cx(i), y: cy(i), r: rad, size, left: size, sea, known: 0 });
        break;
      }
    }
  }
  return l;
}
const bit = (c: City) => 1 << c.id;
export const knowsVein = (c: City, v: Deposit) => (v.known & bit(c)) > 0;
/** Deposits worth digging that a city knows. */
export const veinsOf = (w: World, c: City) => w.veins.filter((v) => knowsVein(c, v) && v.left > 0);

const FLUID: BType[] = ['well', 'rig'];
/** Deposit a plot would draw from: the richest one of the right kind under its middle. */
export function veinAt(w: World, t: BType, x: number, y: number, n: number): Deposit | null {
  if (t !== 'mine' && !FLUID.includes(t)) return null;
  let best: Deposit | null = null;
  for (const v of w.veins)
    if (
      v.left > 0 &&
      isFluid(v.k) === FLUID.includes(t) &&
      (t === 'mine' || v.sea === (t === 'rig')) &&
      Math.hypot(v.x - x - (n - 1) / 2, v.y - y - (n - 1) / 2) <= v.r &&
      (!best || v.left > best.left)
    )
      best = v;
  return best;
}
export const veinUnder = (w: World, b: Building) => veinAt(w, b.type, b.x, b.y, b.n);

/** Every place has its story of a shining stone: a new town knows the closest deposit, when there is one nearby. */
export function hearsay(w: World, c: City) {
  const v = w.veins
    .filter((q) => !q.sea && q.left > 0 && Math.hypot(q.x - c.x, q.y - c.y) < 34)
    .sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0];
  if (v) v.known |= bit(c);
}
/** Geologists walk a circle for a day. Finding nothing is a result too. */
export function survey(w: World, c: City, x: number, y: number): Result {
  const wait = (c.cool.survey ?? 0) - w.day;
  if (wait > 0) return no(`Les géologues rentrent à peine : encore ${wait} jour${wait > 1 ? 's' : ''}`);
  if (c.money < SURVEY.cost) return no(`Il faut ${SURVEY.cost.toLocaleString('fr-FR')} €`);
  c.money -= SURVEY.cost;
  c.cool.survey = w.day + SURVEY.rest;
  const l = w.veins.filter((v) => v.left > 0 && !knowsVein(c, v) && Math.hypot(v.x - x, v.y - y) <= SURVEY.reach + v.r);
  for (const v of l) v.known |= bit(c);
  if (!l.length) return ok('Rien sous ce sol, à part des cailloux', SURVEY.cost);
  const names = l.map((v) => VEINS[v.k].name.toLowerCase());
  w.say(c.id, 'economy', `Gisement trouvé par ${c.name} : ${names.join(', ')}`, { x: l[0].x, y: l[0].y, big: true });
  return ok(`Trouvé : ${names.join(', ')}`, SURVEY.cost);
}
/** A day of digging or pumping. Returns the resource and what came up. */
export function extract(w: World, c: City, b: Building, effort: number): { k: Vein; n: number } {
  const v = veinUnder(w, b);
  // A hill gives a little iron to those who insist.
  if (!v) return { k: 'ore', n: b.type === 'mine' ? effort * VEINS.ore.yield * POOR : 0 };
  if (!knowsVein(c, v)) {
    v.known |= bit(c);
    w.say(
      c.id,
      'economy',
      `Sous la mine de ${c.name}, les ouvriers tombent sur un filon : ${VEINS[v.k].name.toLowerCase()}`,
      {
        x: b.x,
        y: b.y,
        big: true,
      },
    );
  }
  // The last fifth of a deposit is deep, wet and thin.
  const ease = Math.min(1, 0.35 + (v.left / v.size) * 3.25),
    n = Math.min(v.left, effort * VEINS[v.k].yield * ease * (b.type === 'rig' ? 1.3 : 1));
  v.left = Math.max(0, v.left - n);
  if (v.left < 1) {
    v.left = 0;
    w.say(c.id, 'economy', `Le gisement est épuisé près de ${c.name} : ${VEINS[v.k].name.toLowerCase()}`, {
      x: b.x,
      y: b.y,
      big: true,
    });
  }
  return { k: v.k, n };
}
export const veinDTOs = (w: World, c: City): VeinDTO[] =>
  w.veins
    .filter((v) => knowsVein(c, v))
    .map((v) => ({
      id: v.id,
      k: v.k,
      x: v.x,
      y: v.y,
      r: v.r,
      part: Math.ceil((100 * v.left) / v.size),
      left: Math.round(v.left),
      sea: v.sea,
    }));
/** Where geologists of an autonomous mayor go next: unexplored land around town first. */
export function whereToLook(w: World, c: City): [number, number] {
  const n = c.surveys++,
    // A spiral, so that nobody searches the same field twice.
    a = n * 2.4 + c.id,
    d = Math.min(62, 9 + n * 5.5);
  const x = Math.round(c.x + Math.cos(a) * d),
    y = Math.round(c.y + Math.sin(a) * d);
  return inMap(x, y) ? [x, y] : [w.rng.int(8, MAP - 9), w.rng.int(8, MAP - 9)];
}
export const cellsOf = (v: Deposit) => {
  const l: number[] = [];
  for (let y = v.y - v.r; y <= v.y + v.r; y++)
    for (let x = v.x - v.r; x <= v.x + v.r; x++)
      if (inMap(x, y) && Math.hypot(x - v.x, y - v.y) <= v.r) l.push(idx(x, y));
  return l;
};
