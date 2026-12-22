/** Wild animals: herds that roam, graze, hunt, flee, breed and sometimes wander into town. */
import { ANIMAL_KEYS, ANIMALS, type Animal, CELLS, cx, cy, idx, inMap, TICKS_PER_HOUR } from '@mandat/shared';
import { clamp } from './rng.ts';
import type { Herd, World } from './world.ts';

/** Herds move every third tick, which is enough for the eye. */
export const HERD_STEP = 3;
const MAX_HERDS = 130;
const HUNTERS = new Set<Animal>(ANIMAL_KEYS.filter((k) => ANIMALS[k].prey.length));
export const isPredator = (k: Animal) => HUNTERS.has(k);

/** Is this place quiet and wooded enough for a wild animal? Higher is better, negative is refused. */
export function comfort(w: World, x: number, y: number): number {
  if (!inMap(x, y) || w.isWater(idx(x, y))) return -9;
  let s = 0;
  for (let dy = -3; dy <= 3; dy += 1)
    for (let dx = -3; dx <= 3; dx += 1) {
      if (!inMap(x + dx, y + dy)) continue;
      const i = idx(x + dx, y + dy);
      if (w.tree[i]) s += 0.2;
      if (w.road[i]) s -= 0.7;
      if (w.at[i]) s -= w.buildings.get(w.at[i])?.dead ? 0 : 1.2;
      if (w.flames.has(i)) s -= 4;
    }
  return s;
}
function quietSpot(w: World, x: number, y: number, r: number): [number, number] | null {
  let best = 0,
    at: [number, number] | null = null;
  for (let k = 0; k < 7; k++) {
    const a = Math.round(x + w.rng.range(-r, r)),
      b = Math.round(y + w.rng.range(-r, r)),
      s = comfort(w, a, b);
    if (s > best) {
      best = s;
      at = [a, b];
    }
  }
  return at;
}
export function addHerd(w: World, k: Animal, x: number, y: number, n: number = ANIMALS[k].herd): Herd {
  const h: Herd = { id: w.id(), k, x, y, n, tx: x, ty: y, hunger: 20 };
  w.herds.push(h);
  return h;
}
/** Number of animals of a species the forests can feed. */
export function capacity(w: World, k: Animal, trees: number) {
  return (trees / ANIMALS[k].room) * 0.035 * w.opts.wildlife;
}
const countTrees = (w: World) => {
  let n = 0;
  for (let i = 0; i < CELLS; i++) if (w.tree[i]) n++;
  return n;
};
export function seedFauna(w: World) {
  const trees = countTrees(w);
  for (const k of ANIMAL_KEYS) {
    let left = Math.round(capacity(w, k, trees) * 0.7);
    for (let tries = 0; left > 0 && tries < 200 && w.herds.length < MAX_HERDS; tries++) {
      const s = quietSpot(w, w.rng.int(4, 155), w.rng.int(4, 155), 8);
      if (!s) continue;
      const n = Math.min(left, ANIMALS[k].herd);
      addHerd(w, k, s[0], s[1], n);
      left -= n;
    }
  }
}
/** Movement, flight and hunting. */
export function faunaTick(w: World) {
  if (w.tick % HERD_STEP) return;
  const r = w.rng,
    night = w.cal.hour > 20 || w.cal.hour < 7;
  for (const h of w.herds) {
    const d = ANIMALS[h.k],
      gap = Math.hypot(h.tx - h.x, h.ty - h.y),
      hungry = isPredator(h.k) && h.hunger > 55;
    if (hungry && gap < 1.5) hunt(w, h);
    else if (gap < 0.6 && r.chance(night ? 0.3 : 0.12)) {
      const s = quietSpot(w, h.x, h.y, 12) ?? quietSpot(w, h.x, h.y, 30);
      if (s) [h.tx, h.ty] = s;
    }
    if (gap > 0.1) {
      const step = Math.min(gap, (d.speed * HERD_STEP * (hungry ? 1.6 : 1)) / TICKS_PER_HOUR),
        nx = h.x + ((h.tx - h.x) / gap) * step,
        ny = h.y + ((h.ty - h.y) / gap) * step;
      if (inMap(Math.round(nx), Math.round(ny)) && !w.isWater(idx(Math.round(nx), Math.round(ny)))) {
        h.x = nx;
        h.y = ny;
      } else {
        // Water ahead: change one's mind.
        h.tx = h.x;
        h.ty = h.y;
      }
    }
    if (w.flames.size && r.chance(0.5) && comfort(w, Math.round(h.x), Math.round(h.y)) < -3) {
      const s = quietSpot(w, h.x, h.y, 26);
      if (s) [h.tx, h.ty] = s;
    }
  }
}
function hunt(w: World, h: Herd) {
  const prey: readonly string[] = ANIMALS[h.k].prey;
  let best: Herd | null = null,
    bd = 34;
  for (const o of w.herds) {
    const d = Math.hypot(o.x - h.x, o.y - h.y);
    if (d < bd && prey.includes(o.k)) {
      bd = d;
      best = o;
    }
  }
  if (!best) return;
  h.tx = clamp(best.x, 1, 158);
  h.ty = clamp(best.y, 1, 158);
  if (bd > 1.6) return;
  if (w.rng.chance(0.4)) {
    best.n--;
    h.hunger = 0;
  }
  // The prey scatters.
  const s = quietSpot(w, best.x, best.y, 16);
  if (s) [best.tx, best.ty] = s;
}
/** Births in spring, hunger, old age, newcomers from outside the map, and visits to town. */
export function faunaDaily(w: World) {
  const r = w.rng,
    season = w.cal.season,
    trees = countTrees(w),
    total = new Map<Animal, number>();
  for (const h of w.herds) total.set(h.k, (total.get(h.k) ?? 0) + h.n);
  for (const h of [...w.herds]) {
    const d = ANIMALS[h.k],
      room = capacity(w, h.k, trees),
      full = (total.get(h.k) ?? 0) / Math.max(1, room);
    if (isPredator(h.k)) {
      h.hunger = Math.min(100, h.hunger + 14);
      if (h.hunger >= 100 && r.chance(0.12)) h.n--;
    }
    if (full > 1.15 || r.chance(season === 0 ? 0.01 : 0.004)) {
      if (r.chance(0.35)) h.n--;
    } else if (season === 1 && h.n > 1 && r.chance((d.births / 6) * (1.3 - full)))
      h.n += r.int(1, Math.max(1, Math.round(h.n * 0.4)));
    if (h.n > d.herd * 2 && w.herds.length < MAX_HERDS) {
      const half = Math.floor(h.n / 2);
      h.n -= half;
      addHerd(w, h.k, h.x, h.y, half);
    }
    if ((h.k === 'boar' || h.k === 'fox') && r.chance(0.006)) visitTown(w, h);
  }
  w.herds = w.herds.filter((h) => h.n > 0);
  // The outside world is not empty: a vanished species may come back.
  for (const k of ANIMAL_KEYS) {
    const room = capacity(w, k, trees);
    if (room >= 1 && (total.get(k) ?? 0) < room * 0.3 && w.herds.length < MAX_HERDS && r.chance(0.08)) {
      const side = r.int(0, 3),
        p = r.int(6, 153),
        s = quietSpot(w, side < 2 ? p : side === 2 ? 4 : 155, side < 2 ? (side ? 4 : 155) : p, 6);
      if (s) addHerd(w, k, s[0], s[1], Math.max(1, Math.round(ANIMALS[k].herd * 0.6)));
    }
  }
}
function visitTown(w: World, h: Herd) {
  const c = w.cities.find((q) => q.founded && q.pop > 80 && Math.hypot(q.x - h.x, q.y - h.y) < 45);
  if (!c) return;
  h.tx = c.x + w.rng.int(-6, 6);
  h.ty = c.y + w.rng.int(-6, 6);
  if (w.isWater(idx(h.tx, h.ty))) return;
  w.say(
    c.id,
    'life',
    h.k === 'boar'
      ? `Des sangliers fouillent les poubelles de ${c.name}`
      : `Un renard s’installe dans les jardins de ${c.name}`,
    {
      x: h.tx,
      y: h.ty,
    },
  );
}
/** A hunter takes one animal within reach, if there is any. */
export function shoot(w: World, x: number, y: number, r = 24): Animal | null {
  let best: Herd | null = null,
    bd = r;
  for (const h of w.herds) {
    const d = Math.hypot(h.x - x, h.y - y);
    if (d < bd && !isPredator(h.k)) {
      bd = d;
      best = h;
    }
  }
  if (!best) return null;
  best.n--;
  const s = quietSpot(w, best.x, best.y, 18);
  if (s) [best.tx, best.ty] = s;
  if (best.n <= 0) w.herds = w.herds.filter((h) => h !== best);
  return best.k;
}
export const cellOfHerd = (h: Herd) => idx(Math.round(h.x), Math.round(h.y));
export { cx, cy };
