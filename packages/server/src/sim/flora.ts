/** The forest lives: trees grow, age, die, spread their seeds and heal burnt ground. */
import {
  ASH,
  BIRCH,
  CELLS,
  CHESTNUT,
  cx,
  cy,
  DAYS_PER_YEAR,
  FRESH_STUMP,
  idx,
  inMap,
  OAK,
  PINE,
  POPLAR,
  planOf,
  ROWAN,
  SPECIES,
  SPRUCE,
  THORN,
  TREELINE,
  woodOf,
} from '@mandat/shared';
import { hemmed } from './concrete.ts';
import { clamp } from './rng.ts';
import { speciesAt } from './terrain.ts';
import { isWildGround } from './works.ts';
import type { World } from './world.ts';

/** Cells examined each day: every cell is visited about once every eight days. */
const ROUND = 8,
  samples = () => CELLS / ROUND;
/** What a storm does to grown trees, against a quiet day: evergreens catch the wind and hold with shallow roots. */
const GALE = 9,
  SAIL = new Set<number>([PINE, SPRUCE, POPLAR]);
const VIGOUR = [0.15, 1.6, 1.1, 0.6];

/** Squirrels bury acorns and chestnuts, and forget where: some of them become trees. */
function forgotten(w: World) {
  if (w.cal.season !== 3) return;
  for (const h of w.herds) {
    if (h.k !== 'squirrel' || !w.rng.chance(Math.min(0.5, h.m.length * 0.05) * w.opts.vegetation)) continue;
    const x = Math.round(h.x + w.rng.range(-3, 3)),
      y = Math.round(h.y + w.rng.range(-3, 3));
    if (!inMap(x, y)) continue;
    const i = idx(x, y);
    if (w.tree[i] || !isWildGround(w, i) || w.zone[i] || w.owner[i] || w.height[i] > 11) continue;
    w.tree[i] = 1;
    w.flora[i] = w.rng.chance(0.7) ? OAK : CHESTNUT;
    w.touch(i);
  }
}
export function floraDaily(w: World) {
  forgotten(w);
  const r = w.rng,
    k = VIGOUR[w.cal.season] * w.opts.vegetation * (w.weather.kind === 'heatwave' ? 0.4 : 1);
  healGround(w);
  const gale = w.weather.kind === 'storm',
    parched = w.weather.kind === 'heatwave';
  for (let n = 0; n < samples(); n++) {
    const i = r.int(0, CELLS - 1);
    if (w.tree[i]) {
      if (w.tree[i] < 3) {
        if (r.chance(0.07 * k)) grow(w, i);
        // A scorching week kills the saplings first: their roots are not deep enough yet.
        else if (w.tree[i] === 1 && parched && r.chance(0.03 * SPECIES[w.flora[i]].dry)) {
          w.tree[i] = 0;
          w.touch(i);
        }
      } else if (
        r.chance(
          (ROUND / DAYS_PER_YEAR / SPECIES[w.flora[i]].life) * (gale ? GALE * (SAIL.has(w.flora[i]) ? 2 : 1) : 1),
        )
      )
        topple(w, i);
    } else if (
      k > 0 &&
      isWildGround(w, i) &&
      w.height[i] <= TREELINE &&
      !w.zone[i] &&
      (!w.owner[i] || hemmed(w, i) < 9)
    )
      seed(w, i, k);
  }
}
/** An old tree comes down and leaves its stump; light reaches the ground and pioneers get their chance. */
function topple(w: World, i: number) {
  w.tree[i] = 0;
  w.wood[i] = woodOf(planOf(w.wood[i]), FRESH_STUMP);
  w.greened.add(i);
  w.touch(i);
  w.fx.push({ k: 'toil', t: 'blown', x: cx(i) + 0.5, y: cy(i) + 0.5, d: ((i * 37) % 628) / 100 });
}
function grow(w: World, i: number) {
  w.tree[i]++;
  // Succession: under birches and pines, the lasting species of the place eventually takes over.
  if (w.tree[i] === 3 && SPECIES[w.flora[i]].pioneer && w.rng.chance(0.35))
    w.flora[i] = speciesAt(w.height, cx(i), cy(i));
  w.touch(i);
}
/** Seeds come from neighbouring trees, or from birds. Mown city land stays clear unless it borders a wood. */
function seed(w: World, i: number, k: number) {
  const r = w.rng,
    x = cx(i),
    y = cy(i);
  let trees = 0,
    parent = 0;
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++)
      if (inMap(x + dx, y + dy) && w.tree[idx(x + dx, y + dy)] > 1) {
        trees++;
        parent = w.flora[idx(x + dx, y + dy)];
      }
  const owned = w.owner[i] ? 0.12 : 1,
    burnt = w.burn[i] >= ASH ? 2.5 : 1,
    // Seeds waiting in the soil: a burnt forest comes back by itself, even far from any living tree.
    bank = burnt > 1 ? 0.03 : 0.0006;
  // Close to the tree line, one year in three is warm enough.
  if (w.height[i] > TREELINE - 3 && !r.chance(0.35)) return;
  if (!r.chance((bank + trees * 0.006) * k * owned * burnt)) return;
  w.tree[i] = 1;
  w.flora[i] =
    burnt > 1
      ? r.pick([BIRCH, PINE, THORN])
      : parent && r.chance(0.6)
        ? parent
        : r.chance(0.2)
          ? r.pick(w.height[i] > 8 ? [BIRCH, ROWAN] : [BIRCH, THORN])
          : speciesAt(w.height, x, y);
  w.touch(i);
}
/** Ash turns back into meadow, one step at a time. */
function healGround(w: World) {
  for (let i = 0; i < CELLS; i++)
    if (w.burn[i] >= ASH) {
      const v = clamp(w.burn[i] - 2, 0, 200);
      w.burn[i] = v < ASH ? 0 : v;
      if (v < ASH || v % 20 < 2) w.touch(i);
    }
}
