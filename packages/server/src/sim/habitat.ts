/**
 * What the land offers to wild animals: fodder that grows with the seasons and runs out when too many graze,
 * shelter, water, and everything people do to it. Sensed on blocks of 4 by 4 cells, once a day.
 */
import {
  ANIMALS,
  type Animal,
  ASH,
  CELLS,
  cx,
  cy,
  idx,
  inMap,
  KEPT,
  MAP,
  onResize,
  planOf,
  TREELINE,
  UNMOWN,
  WATER,
} from '@mandat/shared';
import { clamp } from './rng.ts';
import type { World } from './world.ts';

export const BLOCK = 4;
export let SIDE = 0;
export let BLOCKS = 0;
onResize(() => {
  SIDE = MAP / BLOCK;
  BLOCKS = SIDE * SIDE;
});
export const blockAt = (x: number, y: number) =>
  clamp(Math.floor(y / BLOCK), 0, SIDE - 1) * SIDE + clamp(Math.floor(x / BLOCK), 0, SIDE - 1);

/** Averages per block, all from 0 to 1 except `high`, in steps of height. */
export interface Habitat {
  food: Float32Array;
  tree: Float32Array;
  /** Roads, buildings and noise. */
  human: Float32Array;
  /** Bins and dumps: a feast for those who dare. */
  trash: Float32Array;
  foul: Float32Array;
  water: Float32Array;
  high: Float32Array;
}
export const emptyHabitat = (): Habitat => {
  const f = () => new Float32Array(BLOCKS);
  return { food: f(), tree: f(), human: f(), trash: f(), foul: f(), water: f(), high: f() };
};

/** Fodder grows in spring, thins out in summer droughts, almost stops in winter. */
const GROWTH = [0.015, 0.2, 0.12, 0.05];
const PLENTY = [0.45, 1.05, 1, 0.85];
/** Fodder a cell can carry: young woods and clearings feed best, tarmac feeds nobody, ashes regrow lush. */
function yieldOf(w: World, i: number) {
  if (w.road[i] || w.at[i] || w.height[i] < WATER) return 0;
  const t = w.tree[i],
    base = t === 0 ? 105 : t === 3 ? 90 : 130;
  return (
    (w.zone[i] ? 0.5 : 1) *
    // A lawn mown short feeds nobody.
    (w.lawn[i] && w.lawn[i] < UNMOWN ? 0.6 : 1) *
    (w.burn[i] >= ASH ? 1.2 : w.burn[i] ? 0 : 1) *
    base *
    (w.height[i] > TREELINE + 4 ? 0.08 : w.height[i] > 14 ? 0.4 : 1)
  );
}
export function forageDaily(w: World) {
  const s = w.cal.season,
    dry = w.dry > 70 ? 0.65 : 1,
    rate = GROWTH[s] * w.opts.vegetation;
  for (let i = 0; i < CELLS; i++) {
    const top = yieldOf(w, i) * PLENTY[s] * dry * (1 - w.pollution[i] * 0.006),
      f = w.forage[i];
    // Whole numbers only: rounding at random keeps slow growth from stalling.
    const v = f < top ? f + (top - f) * rate + 0.4 : f + (top - f) * 0.08;
    w.forage[i] = clamp(Math.floor(v + w.rng.next()), 0, 200);
  }
}
/** Animals eat around them. Returns the share of the need that was found. */
export function graze(w: World, x: number, y: number, need: number): number {
  if (need <= 0) return 1;
  const R = 4,
    // Snow hides the grass.
    open = 1 - Math.min(0.7, w.snowpack / 110);
  let got = 0;
  const X = Math.round(x),
    Y = Math.round(y);
  // From the feet outwards.
  for (let r = 0; r <= R && got < need; r++)
    for (let dy = -r; dy <= r && got < need; dy++)
      for (let dx = -r; dx <= r && got < need; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !inMap(X + dx, Y + dy)) continue;
        const i = idx(X + dx, Y + dy),
          bite = Math.min(need - got, w.forage[i] * 0.22 * open);
        w.forage[i] = Math.max(0, w.forage[i] - Math.ceil(bite));
        got += bite;
      }
  return got / need;
}
/** Hungry herds nibble saplings: too many deer and the forest stops renewing itself. */
export function browse(w: World, x: number, y: number) {
  const i = idx(
    clamp(Math.round(x + w.rng.range(-4, 4)), 0, MAP - 1),
    clamp(Math.round(y + w.rng.range(-4, 4)), 0, MAP - 1),
  );
  if (w.tree[i] !== 1) return;
  w.tree[i] = 0;
  w.touch(i);
}
/** How much a windmill disturbs its own block and those around it. */
const HUSH = [
  [0, 0, 0.35],
  [1, 0, 0.14],
  [-1, 0, 0.14],
  [0, 1, 0.14],
  [0, -1, 0.14],
] as const;
export function sense(w: World) {
  const H = w.habitat;
  for (const k of Object.keys(H) as (keyof Habitat)[]) H[k].fill(0);
  const n = BLOCK * BLOCK;
  for (let i = 0; i < CELLS; i++) {
    const b = blockAt(cx(i), cy(i)),
      road = w.road[i];
    H.food[b] += w.forage[i] / 100 / n;
    if (w.tree[i]) H.tree[b] += 1 / n;
    H.human[b] += ((road ? (road === 3 ? 3 : 1.3) : 0) + w.noise[i] / 90) / n;
    H.foul[b] += w.pollution[i] / 70 / n;
    // Nobody works in a protected forest, and walkers keep to the paths.
    if (planOf(w.wood[i]) === KEPT) H.human[b] -= 0.4 / n;
    if (w.height[i] < WATER) H.water[b] += 1 / n;
    H.high[b] += w.height[i] / n;
  }
  for (const b of w.buildings.values()) {
    if (b.dead) continue;
    const at = blockAt(b.x, b.y),
      size = b.n;
    H.human[at] += (b.type === 'cabin' ? 0.3 : 1.6) * ((size * size) / n);
    // Blades turn day and night: whoever has ears lives a little further away.
    if (b.type === 'wind' && b.on)
      for (const [u, v, k] of HUSH) {
        const [X, Y] = [(at % SIDE) + u, Math.floor(at / SIDE) + v];
        if (X >= 0 && Y >= 0 && X < SIDE && Y < SIDE) H.human[Y * SIDE + X] += k;
      }
    // Uncollected waste is counted by the city, and lies where people live.
    if (b.type === 'dump') H.trash[at] += 0.5;
    else if (b.type === 'res')
      H.trash[at] += Math.min(0.25, w.cities[b.city].waste / Math.max(400, w.cities[b.city].pop * 8));
  }
  // A nature reserve keeps people on the paths.
  for (const c of w.cities)
    for (const r of w.of(c.id, 'reserve'))
      if (r.on)
        for (let b = 0; b < BLOCKS; b++)
          if (Math.hypot((b % SIDE) * BLOCK - r.x, Math.floor(b / SIDE) * BLOCK - r.y) < 16) {
            H.human[b] *= 0.35;
            H.food[b] *= 1.15;
          }
  for (const k of ['food', 'tree', 'human', 'trash', 'foul', 'water'] as const)
    for (let b = 0; b < BLOCKS; b++) H[k][b] = clamp(H[k][b], 0, 1);
}
/** Is there water next to this block? */
function shore(w: World, b: number) {
  const H = w.habitat.water,
    x = b % SIDE;
  let s = H[b];
  if (x) s = Math.max(s, H[b - 1]);
  if (x < SIDE - 1) s = Math.max(s, H[b + 1]);
  if (b >= SIDE) s = Math.max(s, H[b - SIDE]);
  if (b < BLOCKS - SIDE) s = Math.max(s, H[b + SIDE]);
  return s;
}
/**
 * Altitudes each species likes, in steps of height: comfortable between the two middle values, gone beyond the others.
 * Boars and hares keep to the plains, bears and wolves to the mountain forests nobody ploughs.
 */
const RANGE: Partial<Record<Animal, readonly [number, number, number, number]>> = {
  rabbit: [2, 3, 9, 15],
  boar: [2, 3, 10, 16],
  deer: [2, 5, 14, 20],
  fox: [2, 3, 14, 22],
  wolf: [3, 8, 18, 26],
  bear: [4, 9, 19, 25],
  goose: [0, 0, 6, 9],
  stork: [0, 0, 7, 11],
  horse: [2, 3, 9, 14],
  chamois: [7, 12, 26, 32],
  lynx: [3, 7, 19, 26],
  duck: [0, 0, 7, 12],
  squirrel: [2, 3, 15, 20],
};
/** From 0.25 to 1: a pressed animal still crosses a place it does not like. */
function altitude(k: Animal, h: number) {
  const q = RANGE[k];
  if (!q) return 1;
  const t = h < q[1] ? (h - q[0]) / (q[1] - q[0] || 1) : h > q[2] ? (q[3] - h) / (q[3] - q[2]) : 1;
  return 0.25 + 0.75 * clamp(t, 0, 1);
}
/** How well a block suits a species, 0 to 1, whatever the character of each animal. */
export function suits(w: World, k: Animal, b: number): number {
  const H = w.habitat,
    d = ANIMALS[k],
    calm = 1 - Math.min(1, H.human[b] * 1.6) - H.foul[b] * 0.7;
  if (d.home === 'river') return H.water[b] > 0.3 ? 1 : 0;
  if (H.water[b] > 0.7) return 0;
  // Cliffs and high pastures are for those who climb.
  if (d.home === 'peak' && H.high[b] < 9) return 0;
  const place =
    d.home === 'wood'
      ? H.tree[b] * 1.5
      : d.home === 'shore'
        ? shore(w, b) > 0.2
          ? 1
          : 0
        : 1.1 - H.tree[b] * 0.8 + (k === 'stork' && shore(w, b) > 0.2 ? 0.5 : 0);
  return clamp(altitude(k, H.high[b]) * Math.min(1, place) * (d.eats ? Math.min(1, H.food[b] * 1.6) : 1) * calm, 0, 1);
}
/** Number of animals of a species the region can carry today. */
export function capacity(w: World, k: Animal): number {
  let s = 0;
  for (let b = 0; b < BLOCKS; b++) s += suits(w, k, b);
  let n = s * ANIMALS[k].room;
  // Fish answer to the river more than to the land around it.
  if (ANIMALS[k].home === 'river') {
    const towns = w.cities.filter((c) => c.founded && c.pop > 0);
    if (towns.length) n *= clamp((towns.reduce((t, c) => t + c.river, 0) / towns.length - 25) / 60, 0, 1);
  }
  return n * w.opts.wildlife;
}
/** First day of the world: the land is as green as its season allows. */
export function seedForage(w: World) {
  for (let i = 0; i < CELLS; i++) w.forage[i] = yieldOf(w, i) * 0.8;
}
