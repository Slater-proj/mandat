/**
 * Foresters. A sawmill marks its trees in the small hours and its lumberjacks fell them one by one through the day. How
 * they do it belongs to the mayor: the setting of the sawmill, or a plan painted on a piece of forest. Bare slopes slide
 * under heavy rain, bare hills send the water down faster, and a forest nobody guards loses trees at night.
 */
import {
  AS_USUAL,
  BUILDINGS,
  CELLS,
  CLEAR,
  cx,
  cy,
  FOREST_PLANS,
  type ForestPlan,
  FRESH_STUMP,
  idx,
  inMap,
  isTrack,
  KEPT,
  MAP,
  PINE,
  planOf,
  REPLANT,
  stumpOf,
  THIN,
  TREELINE,
  WARDENS,
  woodOf,
} from '@mandat/shared';
import { cells, type Rect } from './edit.ts';
import { collapse } from './hazards.ts';
import { arrest } from './mind.ts';
import { remember } from './people.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import { speciesAt } from './terrain.ts';
import { shift } from './views.ts';
import { grownTrees } from './works.ts';
import type { Building, City, World } from './world.ts';

/** Wood in the trees of one cell, and what the way of felling costs in time: 1 is the ordinary patch. */
export const LOGS = 22;
const PACE = { [AS_USUAL]: 1, [THIN]: 1 / 0.6, [CLEAR]: 1 / 1.6 } as Record<number, number>;
/** Working hours outdoors. */
const [FIRST, LAST] = [7, 17];
const AROUND = [1, -1, MAP, -MAP];

/** How a sawmill treats a cell: the plan painted there first, then its own setting. */
export const treatment = (w: World, b: Building, i: number): ForestPlan =>
  (planOf(w.wood[i]) as ForestPlan) || (b.mode === 1 ? CLEAR : b.mode === 2 ? THIN : AS_USUAL);
/** Nobody fells the trees of the neighbours. */
const ours = (w: World, c: City, i: number) => !w.owner[i] || w.owner[i] === c.id + 1;
const grownAround = (w: World, i: number) => {
  let n = 0;
  for (let b = -1; b <= 1; b++)
    for (let a = -1; a <= 1; a++) {
      const x = cx(i) + a,
        y = cy(i) + b;
      if ((a || b) && inMap(x, y) && w.tree[idx(x, y)] === 3) n++;
    }
  return n;
};
/** Marks the trees a sawmill will take today with `hands` ordinary trees worth of work. Returns how many. */
export function markTrees(w: World, c: City, b: Building, hands: number): number {
  const all = w.rng.shuffle(grownTrees(w, b.x, b.y, BUILDINGS.lumber.radius!)).filter((i) => ours(w, c, i)),
    // A clear cut moves forward from its last stumps, or from the edge closest to the saws.
    front = all.reduce(
      (o, i) => {
        const d = Math.hypot(cx(i) - b.x, cy(i) - b.y) - (stumpNear(w, i) ? 40 : 0);
        return d < o.d ? { d, i } : o;
      },
      { d: 1e9, i: -1 },
    ).i,
    row = (i: number) =>
      treatment(w, b, i) === CLEAR ? Math.hypot(cx(i) - cx(front), cy(i) - cy(front)) : 5 + ((i * 31) % 7),
    taken = new Set(c.woods.queue.map((q) => q >> 2));
  let left = Math.ceil(hands),
    n = 0;
  // Sorting keeps the shuffled order between equals.
  for (const i of all
    .map((i) => [row(i), i])
    .sort((p, q) => p[0] - q[0])
    .map((q) => q[1])) {
    if (left <= 0) break;
    const how = treatment(w, b, i);
    if (how === KEPT || taken.has(i)) continue;
    if (how === THIN && (grownAround(w, i) < 3 || AROUND.some((d) => taken.has(i + d)))) continue;
    // The last tree of the day is only started now and then: that keeps the average right.
    if (left < PACE[how] && !w.rng.chance(left / PACE[how])) break;
    left -= PACE[how];
    taken.add(i);
    c.woods.queue.push(i * 4 + how);
    n++;
  }
  return n;
}
const stumpNear = (w: World, i: number) => AROUND.some((d) => stumpOf(w.wood[i + d] ?? 0) > 40 && !w.tree[i + d]);
/** Trees fall away from the slope and from the forest behind them: towards the open. */
function fallOf(w: World, i: number): number {
  let X = 0,
    Y = 0;
  for (const d of AROUND) {
    const j = i + d;
    if (j < 0 || j >= CELLS || Math.abs(cx(j) - cx(i)) > 1) continue;
    const k = (w.tree[j] ? 0 : 1) + (w.height[i] - w.height[j]) * 0.4 - (w.at[j] || w.road[j] ? 3 : 0);
    X += (cx(j) - cx(i)) * k;
    Y += (cy(j) - cy(i)) * k;
  }
  return Math.round((X || Y ? Math.atan2(X, Y) : ((i % 63) / 63) * Math.PI * 2) * 100) / 100;
}
/** One tree less. Leaves a stump, and a young tree beside it unless everything had to go. */
export function felled(w: World, i: number, how: number, kind: 'fell' | 'theft' = 'fell') {
  w.fx.push({ k: 'toil', t: kind, x: cx(i) + 0.5, y: cy(i) + 0.5, d: fallOf(w, i) });
  w.tree[i] = how === CLEAR || kind === 'theft' ? 0 : 1;
  w.wood[i] = woodOf(planOf(w.wood[i]), FRESH_STUMP);
  w.greened.add(i);
  w.touch(i);
}
/** Fells the marked trees of a town, `share` of what is left. */
function fellSome(w: World, c: City, share: number) {
  const q = c.woods.queue;
  for (let n = Math.ceil(q.length * share); n > 0; n--) {
    const v = q.shift()!,
      i = v >> 2;
    // Burnt, built over or protected since this morning.
    if (w.tree[i] !== 3 || planOf(w.wood[i]) === KEPT) continue;
    felled(w, i, v & 3);
    c.stock.wood += LOGS;
    c.nature.now.cut++;
  }
}
/** What was left standing yesterday is felled before new trees are marked. */
export const finishFelling = (w: World, c: City) => fellSome(w, c, 1);
export function forestryHourly(w: World) {
  const h = w.cal.hour;
  if (h < FIRST || h > LAST) return;
  for (const c of w.cities) if (c.founded && c.woods.queue.length) fellSome(w, c, 1 / (LAST - Math.floor(h) + 1));
}

// --- The forest, once a day -----------------------------------------------------------------
/** Lowest of the four neighbours. */
function below(w: World, i: number) {
  let best = i;
  for (const d of AROUND) {
    const j = i + d;
    if (j >= 0 && j < CELLS && Math.abs(cx(j) - cx(i)) < 2 && w.height[j] < w.height[best]) best = j;
  }
  return best;
}
/** Steps of height lost from here to the next cell down that make a slope dangerous without roots. */
const STEEP = 2;
export function forestryDaily(w: World) {
  const bare: number[] = [],
    steep: number[] = [],
    n = w.cities.map(() => ({ bare: 0, kept: 0, grown: 0 }));
  w.bared = 0;
  for (let i = 0; i < CELLS; i++) {
    const o = w.owner[i] ? n[w.owner[i] - 1] : undefined;
    if (o && w.tree[i] === 3) o.grown++;
    const v = w.wood[i];
    if (!v) continue;
    const plan = planOf(v),
      s = stumpOf(v);
    if (o && plan === KEPT && w.tree[i]) o.kept++;
    if (!s) continue;
    if (w.road[i] || w.at[i]) {
      w.wood[i] = plan;
      w.greened.add(i);
      continue;
    }
    // Rot does the rest; the eye only needs to know now and then.
    w.wood[i] = woodOf(plan, s - 1);
    if (s % 16 === 0) w.greened.add(i);
    if (w.tree[i]) continue;
    w.bared++;
    if (o) o.bare++;
    bare.push(i);
    if (w.height[i] - w.height[below(w, i)] >= STEEP) steep.push(i);
  }
  for (const c of w.cities) {
    if (!c.founded) continue;
    Object.assign(c.woods, n[c.id]);
    replant(w, c, bare);
    thieves(w, c);
    verdict(w, c);
  }
  if (steep.length) slides(w, steep);
}
/** Which town answers for a place: its owner, or the closest one. */
export const keeper = (w: World, i: number): City | undefined =>
  w.owner[i]
    ? w.cities[w.owner[i] - 1]
    : w.cities
        .filter((c) => c.founded)
        .sort((a, b) => Math.hypot(a.x - cx(i), a.y - cy(i)) - Math.hypot(b.x - cx(i), b.y - cy(i)))[0];
/** Planters go out when the ground is neither dry nor frozen. */
function replant(w: World, c: City, bare: number[]) {
  const how = REPLANT[c.woods.plant],
    dead = w.cal.season === 2 || w.snowpack > 30 || w.weather.temp < -2;
  if (!how.price || dead || !bare.length) return;
  let left = 6 + w.of(c.id, 'lumber').length * 5;
  for (const i of bare) {
    if (!left || c.money < 500) return;
    if (w.tree[i] || w.zone[i] || w.height[i] > TREELINE || w.burn[i] || keeper(w, i) !== c) continue;
    w.tree[i] = 1;
    w.flora[i] = c.woods.plant === 2 ? PINE : speciesAt(w.height, cx(i), cy(i));
    w.touch(i);
    c.money -= how.price;
    c.nature.now.planted++;
    if (left % 3 === 0) w.fx.push({ k: 'toil', t: 'plant', x: cx(i) + 0.5, y: cy(i) + 0.5, d: 0 });
    left--;
  }
}
/** Somebody short of money, a chainsaw, and a wood nobody watches. */
function thieves(w: World, c: City) {
  const r = w.rng,
    guard = WARDENS[c.game.wardens];
  if (c.pop < 60 || c.woods.grown < 30 || !r.chance(0.05 * w.opts.crime * (1 - guard.catch))) return;
  const l = w.agents.of(c.id);
  let a = undefined as (typeof l)[number] | undefined;
  for (let t = 0; t < 14 && !a; t++) {
    const q = l[r.int(0, l.length - 1)];
    if (q.tr.hon < 30 && q.money < 900 && !q.jail && w.age(q) >= 18) a = q;
  }
  if (!a) return;
  // The finest trees stand where nobody else may touch them.
  let at = -1;
  for (let t = 0; t < 60 && at < 0; t++) {
    const x = clamp(Math.round(c.x + r.range(-26, 26)), 1, MAP - 2),
      y = clamp(Math.round(c.y + r.range(-26, 26)), 1, MAP - 2),
      i = idx(x, y);
    if (w.tree[i] === 3 && ours(w, c, i) && (planOf(w.wood[i]) === KEPT || t > 40)) at = i;
  }
  if (at < 0) return;
  if (r.chance(guard.catch)) {
    c.nature.now.caught++;
    arrest(w, a, c, 'vol de bois');
    w.say(c.id, 'crime', `Le garde surprend ${w.name(a)}, tronçonneuse en main, dans la forêt de ${c.name}`, {
      x: cx(at),
      y: cy(at),
      who: a.id,
    });
    return;
  }
  const loot = [at, at + 1, at + MAP].slice(0, r.int(1, 3)).filter((i) => w.tree[i] === 3);
  for (const i of loot) felled(w, i, CLEAR, 'theft');
  a.money += loot.length * 45;
  remember(w, a, 'Du bois coupé de nuit, et vendu sans facture', 5);
  c.nature.now.stolen += loot.length;
  if ((c.cool.thieves ?? 0) > w.day) return;
  c.cool.thieves = w.day + 14;
  w.say(c.id, 'crime', `Des souches fraîches au petit matin : on vole des arbres dans la forêt de ${c.name}`, {
    x: cx(at),
    y: cy(at),
  });
}
/** Those who love trees look at the hills, those who live from them look at the sawmill. */
function verdict(w: World, c: City) {
  const q = c.woods,
    all = q.grown + q.bare + 1,
    // From -1, hills shaved, to 1, a forest left in peace.
    look = clamp((q.kept / all) * 0.9 - (q.bare / all) * 5, -1, 1),
    l = w.agents.of(c.id);
  if (Math.abs(look) < 0.05 || l.length < 40) return;
  c.boost += look * 0.05;
  for (let t = 0; t < 8; t++) {
    const a = l[w.rng.int(0, l.length - 1)],
      job = a.job ? w.buildings.get(a.job)?.type : '';
    if (job === 'lumber') a.trust = clamp(a.trust - look * 0.8);
    else if (a.op[0] > 20) {
      a.trust = clamp(a.trust + look * 1.2);
      if (look < -0.4) {
        shift(a, 0, 1);
        if (w.rng.chance(0.1)) remember(w, a, 'La colline où je jouais n’a plus un arbre', -8);
      }
    }
  }
}
/** Without roots, a soaked slope lets go: trees, street and houses below pay for it. */
export function slides(w: World, steep: number[], force = false) {
  const r = w.rng;
  if (!force && (w.wet < 55 || !r.chance(Math.min(0.5, steep.length * 0.012) * ((w.wet - 45) / 55) * w.opts.floods)))
    return false;
  const top = r.pick(steep),
    way = [top];
  for (let i = top, flat = 0; way.length < 11 && flat < 2; ) {
    const j = below(w, i);
    if (j === i || w.isWater(j)) break;
    flat = w.height[i] - w.height[j] < 1 ? flat + 1 : 0;
    way.push(j);
    i = j;
  }
  const c = keeper(w, top);
  if (!c || way.length < 2) return false;
  let street = false,
    home: Building | undefined;
  for (const i of way) {
    const b = w.buildings.get(w.at[i]);
    if (w.road[i]) {
      if (!isTrack(w.surf[i])) w.surf[i] = 100;
      street = true;
      w.roads.bump();
    } else if (b && !b.dead && b.type !== 'hall') {
      home = b;
      b.hp -= r.range(30, 70);
      if (b.hp <= 0) collapse(w, b, 'emporté par un glissement de terrain et ses eaux boueuses');
      break;
    } else {
      w.tree[i] = 0;
      w.wood[i] = woodOf(planOf(w.wood[i]), FRESH_STUMP);
      w.greened.add(i);
    }
    w.touch(i);
  }
  const end = way[way.length - 1];
  w.fx.push({
    k: 'toil',
    t: 'slide',
    x: cx(top) + 0.5,
    y: cy(top) + 0.5,
    d: Math.round(Math.atan2(cx(end) - cx(top), cy(end) - cy(top)) * 100) / 100,
  });
  c.nature.now.slides++;
  c.river = clamp(c.river - 5);
  c.boost -= home ? 1.5 : 0.6;
  w.say(
    c.id,
    'city',
    `Glissement de terrain à ${c.name} : la pente déboisée n’a pas tenu sous la pluie${home ? ', des habitants sont touchés' : street ? ', la route est couverte de boue' : ''}`,
    { x: cx(end), y: cy(end), big: true },
  );
  return true;
}
/** How much faster the rain reaches the river when the hills have lost their trees: up to a third more water. */
export const runoff = (w: World) => 1 + Math.min(0.33, w.bared / 500);

// --- Choices of the mayor --------------------------------------------------------------------
/** Paints a plan over a piece of forest: ground of the town, or wild land closer to it than to any other. */
export function planForest(w: World, c: City, r: Rect & { v: ForestPlan }): Result {
  const l = cells(r, 6400);
  if (!l) return no('Zone trop grande');
  const reach = l.filter(
    (i) => !w.at[i] && !w.road[i] && !w.isWater(i) && ours(w, c, i) && (w.tree[i] || stumpOf(w.wood[i])),
  );
  if (!reach.length) return no('Aucune forêt à vous ici');
  const mine = reach.filter((i) => w.owner[i] || keeper(w, i) === c);
  if (!mine.length) return no('Cette forêt est plus proche d’une autre ville');
  const all = mine.filter((i) => planOf(w.wood[i]) !== r.v);
  for (const i of all) {
    w.wood[i] = woodOf(r.v, stumpOf(w.wood[i]));
    w.greened.add(i);
  }
  return ok(`${FOREST_PLANS[r.v].name} : ${mine.length} parcelle${mine.length > 1 ? 's' : ''} de forêt`);
}
