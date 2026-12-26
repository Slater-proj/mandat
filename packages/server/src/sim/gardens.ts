/**
 * Municipal gardeners. Grass grows with the season on the lawns of the town (parks and verges), street trees need
 * pruning, leaves fall in autumn. How much of it is looked after is a choice: neat lawns cost money and feed no insect,
 * abandoned ones turn into meadow within a season.
 */
import {
  AXES,
  CELLS,
  cx,
  cy,
  GARDENS,
  type GreenLevel,
  idx,
  inMap,
  isGreen,
  isTrack,
  MAP,
  STRIPES,
  TALL,
  type Toil,
  UNMOWN,
} from '@mandat/shared';
import { straight } from './faults.ts';
import { harm } from './hazards.ts';
import { ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import type { City, World } from './world.ts';

/** Points of height a day, by season; a dry summer stops everything. */
const GROWTH = [0, 8, 4, 5];
const [FIRST, LAST] = [8, 17];
const ECO = AXES.indexOf('eco'),
  TRADITION = AXES.indexOf('tradition');

/** Ground the town mows: its parks, and the free strips along its streets. */
export function isLawn(w: World, i: number): boolean {
  if (!w.owner[i] || w.road[i] || w.tree[i] || w.rail[i] || w.burn[i] || w.isWater(i)) return false;
  if (w.at[i]) return isGreen(w.buildings.get(w.at[i])?.type ?? '');
  if (w.zone[i]) return false;
  const x = cx(i);
  return (
    (x > 0 && w.road[i - 1] > 0) ||
    (x < MAP - 1 && w.road[i + 1] > 0) ||
    (w.road[i - MAP] ?? 0) > 0 ||
    (w.road[i + MAP] ?? 0) > 0
  );
}
/** What the client needs to tell apart: stripes, grass, high grass, meadow. */
const look = (v: number) => (!v ? 0 : v < STRIPES ? 1 : v < 20 ? 2 : v < UNMOWN ? 3 : v < 80 ? 4 : 5);
const set = (w: World, i: number, v: number) => {
  const was = w.lawn[i];
  if (was === v) return;
  w.lawn[i] = v;
  if (look(was) !== look(v)) w.greened.add(i);
};

export function gardensDaily(w: World) {
  const season = w.cal.season,
    rate = GROWTH[season] * Math.min(2, w.opts.vegetation) * (w.dry > 70 ? 0.3 : 1),
    n = w.cities.map(() => ({ all: 0, neat: 0, wild: 0 }));
  for (let i = 0; i < CELLS; i++) {
    if (!w.owner[i]) {
      if (w.lawn[i]) set(w, i, 0);
      continue;
    }
    if (!isLawn(w, i)) {
      if (w.lawn[i]) set(w, i, 0);
      continue;
    }
    // New ground starts as ordinary grass. No two lawns grow alike: the number of the cell gives the difference.
    const v = w.lawn[i] || 14 + (i % 9),
      grown = season === 0 ? (v > 32 ? v - 2 : v) : v + rate * (0.75 + ((i * 7) % 11) / 20);
    set(w, i, clamp(Math.floor(grown + 0.5), 1, TALL));
    const q = n[w.owner[i] - 1];
    q.all++;
    q.neat += clamp(108 - w.lawn[i] * 1.7, 0, 100);
    if (w.lawn[i] >= UNMOWN) q.wild++;
  }
  for (const c of w.cities) if (c.founded) keep(w, c, n[c.id]);
}
/** A town short of money sends its gardeners home. */
const idle = (c: City) => !c.greens.level || c.money < 200;
function keep(w: World, c: City, n: { all: number; neat: number; wild: number }) {
  const g = c.greens,
    plan = GARDENS[g.level],
    care = idle(c) ? 0 : plan.care,
    season = w.cal.season;
  g.lawns = n.all;
  g.cost = idle(c) ? 0 : Math.round(n.all * plan.price);
  g.wild = n.all ? Math.round((100 * n.wild) / n.all) : 0;
  // Trees are pruned while they sleep.
  g.pruned = clamp(g.pruned - 1.2 + (season === 0 || season === 3 ? 5 * care : 0));
  g.leaves = clamp(g.leaves + (season === 3 ? 15 : -6) - 16 * care);
  const neat = n.all ? n.neat / n.all : 70;
  g.trim = Math.round(clamp(neat - g.leaves * 0.3 + (plan.beds && care ? 8 : 0)));
  if (c.pop > 100) {
    c.boost += clamp((g.trim - 50) / 50, -1, 1) * 0.06;
    taste(w, c);
  }
  snap(w, c);
}
/** One loves butterflies, the other a clean edge. */
function taste(w: World, c: City) {
  const g = c.greens,
    l = w.agents.of(c.id);
  for (let t = 0; t < 6; t++) {
    const a = l[w.rng.int(0, l.length - 1)];
    if (a.op[ECO] > 25) a.trust = clamp(a.trust + g.wild * 0.008 - (g.level === 3 ? 0.2 : 0));
    if (a.op[TRADITION] > 15 && g.trim < 40) a.trust = clamp(a.trust - (40 - g.trim) * 0.02);
  }
}
/** A gale finds the dead branches nobody took down. */
function snap(w: World, c: City) {
  const windy = w.weather.kind === 'storm' || w.weather.kind === 'wind',
    risk = (50 - c.greens.pruned) / 50;
  if (!windy || risk <= 0 || c.pop < 80 || !w.rng.chance(risk * 0.4 * w.opts.accidents)) return;
  const i = street(w, c, 'snap');
  if (i < 0) return;
  w.fx.push({ k: 'toil', t: 'snap', x: cx(i) + 0.5, y: cy(i) + 0.5, d: 0 });
  c.money -= 150;
  c.boost -= 0.5;
  const l = w.agents.of(c.id),
    a = l[w.rng.int(0, l.length - 1)],
    hurt = !a.jail && w.rng.chance(0.4);
  const name = w.name(a);
  if (hurt) harm(w, a, w.rng.range(15, 45), 'Une branche morte m’est tombée dessus', 'chute d’une branche');
  w.say(
    c.id,
    'city',
    `Le vent arrache une grosse branche à ${c.name}${hurt ? `, ${name} est à terre` : ''} : personne n’avait élagué`,
    { x: cx(i), y: cy(i), who: hurt ? a.id : undefined },
  );
}
/** An ordinary street of the town, picked at random, or -1: if possible one with something to do for that job. */
function street(w: World, c: City, job: Toil): number {
  let any = -1;
  for (let t = 0; t < 24; t++) {
    const x = c.x + w.rng.int(-14, 14),
      y = c.y + w.rng.int(-14, 14);
    if (!inMap(x, y)) continue;
    const i = idx(x, y);
    if (w.owner[i] === c.id + 1 && !isTrack(w.surf[i]) && straight(w, i)) {
      if (suits(w, x, y, job)) return i;
      any = i;
    }
  }
  return any;
}

/** Trees to prune, a square to plant with flowers, on either side of a straight stretch. */
function suits(w: World, x: number, y: number, job: Toil): boolean {
  if (job !== 'prune' && job !== 'trim' && job !== 'bed') return true;
  const [dx, dy] = w.road[idx(x + 1, y)] ? [0, 1] : [1, 0];
  return [
    [dx, dy],
    [-dx, -dy],
  ].some(([dx, dy]) => {
    if (!inMap(x + dx, y + dy)) return false;
    const j = idx(x + dx, y + dy),
      b = w.buildings.get(w.at[j]);
    return job === 'bed' ? !!b && isGreen(b.type) : !b && !w.road[j] && w.tree[j] > 0;
  });
}

const WET = new Set(['rain', 'storm', 'hail', 'snow', 'coldsnap']);
/** Mowers go out by dry weather, tallest grass first, a whole stretch at a time. */
export function gardensHourly(w: World) {
  const h = Math.floor(w.cal.hour),
    { season } = w.cal;
  if (h < FIRST || h > LAST) return;
  const crews = w.cities.filter((c) => c.founded && !idle(c));
  if (!crews.length) return;
  if (season && !WET.has(w.weather.kind)) mow(w, crews, season);
  // One other job an hour at most: enough to meet them, not to trip over them.
  const c = crews[h % crews.length],
    job = chore(w, c, season);
  if (!job) return;
  const i = street(w, c, job);
  if (i >= 0) w.fx.push({ k: 'toil', t: job, x: cx(i) + 0.5, y: cy(i) + 0.5, d: 0 });
}
function chore(w: World, c: City, season: number): Toil | '' {
  const plan = GARDENS[c.greens.level];
  if (season === 3 && c.greens.leaves > 4 && w.rng.chance(0.6)) return 'rake';
  if (season === 0 || season === 3) return w.rng.chance(plan.care) ? 'prune' : '';
  if (plan.beds && w.rng.chance(0.5)) return 'bed';
  return w.rng.chance(plan.care * 0.8) ? 'trim' : '';
}
function mow(w: World, crews: City[], season: number) {
  const tall = new Map<number, number[]>();
  for (const c of crews) if (!GARDENS[c.greens.level].late || season > 1) tall.set(c.id, []);
  if (!tall.size) return;
  for (let i = 0; i < CELLS; i++) {
    if (!w.lawn[i]) continue;
    const id = w.owner[i] - 1,
      l = tall.get(id);
    if (l && w.lawn[i] >= GARDENS[w.cities[id].greens.level].from) l.push(i);
  }
  for (const [id, l] of tall) {
    if (!l.length) continue;
    const c = w.cities[id],
      quota = (c.greens.lawns * GARDENS[c.greens.level].share) / (LAST - FIRST + 1);
    let left = Math.floor(quota) + (w.rng.chance(quota % 1) ? 1 : 0);
    if (!left) continue;
    const top = l.reduce((a, b) => (w.lawn[b] > w.lawn[a] ? b : a)),
      far = (i: number) => Math.hypot(cx(i) - cx(top), cy(i) - cy(top));
    for (const i of l.sort((a, b) => far(a) - far(b) || a - b)) {
      if (left-- <= 0) break;
      set(w, i, 1);
      w.fx.push({ k: 'toil', t: 'mow', x: cx(i) + 0.5, y: cy(i) + 0.5, d: (i % 2) * 1.57 });
    }
  }
}
/** Somebody cut this grass by hand. False when there was nothing to cut. */
export function mown(w: World, i: number) {
  if (w.lawn[i] < STRIPES) return false;
  set(w, i, 1);
  return true;
}
export function setGreen(c: City, v: GreenLevel): Result {
  c.greens.level = v;
  return ok(`Parcs et jardins : ${GARDENS[v].name.toLowerCase()}`);
}
