/**
 * Fire. A flame lives on what surrounds it: fuel, dryness, wind and the heat of its neighbours.
 * A small fire dies by itself; a large one feeds on its own heat, throws embers over roads and rivers, and fills the
 * region with smoke. Rain and crews are fighting intensity, not a dice roll.
 */
import {
  ASH,
  type BType,
  BUILDINGS,
  BURN_MAX,
  CELLS,
  cx,
  cy,
  idx,
  inMap,
  isGreen,
  isMarvel,
  MAP,
  onResize,
  SALVAGE,
  SPECIES,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  taken,
} from '@mandat/shared';
import { fell, isBird } from './fauna.ts';
import { cityNear, collapse, trouble } from './hazards.ts';
import { solidity } from './matter.ts';
import { go, LITTLE } from './mind.ts';
import { remember } from './people.ts';
import { clamp } from './rng.ts';
import type { Agent, Building, World } from './world.ts';

let DIRS: number[] = [];
onResize(() => {
  DIRS = [1, -1, MAP, -MAP, MAP + 1, MAP - 1, -MAP + 1, -MAP - 1];
});
/** Enough for a disaster that everyone will remember, while keeping the server fast. */
const MAX_FLAMES = 1800;
export const INFERNO = 3;
/** Burning cells from which the whole region comes to dig a line. */
const LINE = 90;
const inside = (i: number, d: number) => i + d >= 0 && i + d < CELLS && Math.abs(cx(i + d) - cx(i)) <= 1;

/** How much water falls from the sky: 0 for nothing, about 1 for proper rain. */
export const wetSky = (w: World) =>
  ({ rain: 1, storm: 1, snow: 1.5, hail: 0.8, drizzle: 0.4 })[w.weather.kind as string] ?? 0;
/** Air that dries everything: heat and wind. */
const dryAir = (w: World) => (w.weather.kind === 'heatwave' ? 1.5 : 1) * (0.75 + w.weather.wind * 0.6);

// --- Lighting and putting out ---------------------------------------------------------------
/** Steel full of water, bare concrete, a court: nothing there to burn. */
const FIREPROOF: ReadonlySet<BType> = new Set(['water', 'bunker', 'pitch']);
export const burns = (t: BType) => !isGreen(t) && !FIREPROOF.has(t);
export function ignite(w: World, b: Building) {
  if (b.fire || !burns(b.type)) return;
  b.fire = 1;
  w.dirtyBuildings.add(b.id);
  if (w.rng.chance(0.5))
    w.say(b.city, 'city', `Incendie : ${BUILDINGS[b.type].name.toLowerCase()} en flammes`, { x: b.x, y: b.y });
}
/** Sets a wooded cell, or very dry grass, on fire. */
export function igniteTree(w: World, i: number, grass = false): boolean {
  if ((!w.tree[i] && !grass) || w.burn[i] || w.flooded.has(i) || w.flames.size >= MAX_FLAMES) return false;
  w.burn[i] = 1;
  w.flames.add(i);
  w.heat.set(i, 0.6);
  w.touch(i);
  return true;
}
/** Grass burns only when it is parched, and nowhere people build, drive or farm. */
const parched = (w: World, i: number) =>
  w.dry > 68 &&
  !w.tree[i] &&
  !w.road[i] &&
  !w.rail[i] &&
  !taken(w.span[i]) &&
  !w.at[i] &&
  !w.wall[i] &&
  !w.zone[i] &&
  !w.isWater(i);
/** Water or shovels put out a burning cell. The tree survives if help came early. */
export function douse(w: World, i: number) {
  if (!w.flames.delete(i)) return;
  w.heat.delete(i);
  if (w.burn[i] > 4) w.tree[i] = 0;
  w.burn[i] = w.burn[i] > 4 ? ASH + 40 : 0;
  w.touch(i);
}
/** An attempt to put out a cell: easy on young flames, hopeless head-on against an inferno. */
export function fight(w: World, i: number, force: number) {
  if (w.rng.chance(clamp(force / Math.max(0.6, w.heat.get(i) ?? 1), 0, 1))) douse(w, i);
  else w.heat.set(i, Math.max(0.4, (w.heat.get(i) ?? 1) - force * 0.8));
}
export function putOut(w: World, b: Building) {
  b.fire = 0;
  w.dirtyBuildings.add(b.id);
  w.cities[b.city].money -= 200;
}

// --- In the woods -----------------------------------------------------------------------------
/** Intensity of a burning cell: fuel, dryness, wind, and above all what burns around it. */
function intensity(w: World, i: number): number {
  let near = 0;
  for (const d of DIRS) if (inside(i, d)) near += Math.min(2, w.heat.get(i + d) ?? 0);
  const fuel = w.tree[i] ? (0.35 + w.tree[i] * 0.28) * SPECIES[w.flora[i]].dry : 0.35,
    age = Math.min(1, w.burn[i] / 3);
  return clamp(fuel * age * (0.35 + w.dry / 75) * dryAir(w) * (1 + near * 0.16), 0, 4);
}
function forestFire(w: World, wet: number) {
  const r = w.rng,
    season = w.sky.season,
    W = w.weather;
  // Dryness follows the weather with some inertia.
  w.dry = clamp(
    w.dry +
      ((W.kind === 'heatwave' ? 1.1 : wet ? -2.6 * wet : [-0.5, 0.05, 0.4, -0.15][season]) +
        (W.kind === 'wind' && season > 0 ? 0.35 : 0)) *
        1,
  );
  const care = w.cities.some((c) => c.policies.includes('firebans')) && season === 2 ? 0.5 : 1;
  if (w.dry > 45 && r.chance(0.011 * trouble(w) * ((w.dry - 40) / 60) * care * w.opts.fires)) {
    const i = r.int(0, CELLS - 1);
    if (igniteTree(w, i)) alarm(w, i);
  }
  if (!w.flames.size) return;
  const wx = Math.cos(W.dir) * W.wind,
    wy = Math.sin(W.dir) * W.wind,
    front = [...w.flames],
    // Dew settles at night, and the wind drops: fires creep until the sun is back.
    dew = w.cal.hour > 21 || w.cal.hour < 7 ? 0.4 : 1,
    // The larger the front, the more people hold it: engines of the whole region, farmers with ploughs, backfires.
    held = clamp((front.length - LINE) / 700, 0, 0.45),
    heat = new Map(front.map((i) => [i, intensity(w, i)]));
  for (const i of front) {
    const h = heat.get(i)!;
    w.heat.set(i, h);
    w.burn[i]++;
    const life = w.tree[i] ? 3 + w.tree[i] * 2 : 2;
    // Rain wins quickly over small flames, slowly over a furnace.
    if (w.burn[i] > Math.min(life, BURN_MAX) || r.chance((wet * 0.45) / (0.6 + h) + held)) {
      burnOut(w, i);
      continue;
    }
    for (const d of DIRS) {
      if (!inside(i, d) || w.burn[i + d]) continue;
      const j = i + d,
        grass = parched(w, j);
      if (!w.tree[j] && !grass) continue;
      const along = (cx(j) - cx(i)) * wx + (cy(j) - cy(i)) * wy,
        // Fire climbs slopes faster than it goes down.
        slope = 1 + clamp((w.height[j] - w.height[i]) * 0.25, -0.4, 0.75),
        fuel = grass ? 0.35 : SPECIES[w.flora[j]].dry;
      if (r.chance(0.075 * h * fuel * (w.dry / 60) * Math.max(0.1, 1 + along * 1.1) * slope * (1 - wet * 0.6) * dew))
        igniteTree(w, j, grass);
    }
    if (h > 1.7 && r.chance(0.035 * h * W.wind)) ember(w, i, h);
  }
  flee(w);
}
function burnOut(w: World, i: number) {
  const charred = w.burn[i] > 3 || !w.tree[i];
  w.flames.delete(i);
  w.heat.delete(i);
  if (charred) w.tree[i] = 0;
  w.burn[i] = charred ? ASH + w.rng.int(70, 100) : 0;
  w.touch(i);
}
/** Burning bark carried by the wind lights new fires beyond roads and rivers, sometimes on a roof. */
function ember(w: World, i: number, h: number) {
  const far = w.rng.range(2, 3 + h * 2.5 * (0.4 + w.weather.wind)),
    a = w.weather.dir + w.rng.range(-0.4, 0.4),
    x = Math.round(cx(i) + Math.cos(a) * far),
    y = Math.round(cy(i) + Math.sin(a) * far);
  if (!inMap(x, y)) return;
  const j = idx(x, y),
    b = w.buildings.get(w.at[j]);
  if (b) {
    if (w.rng.chance(0.35 * timber(b))) ignite(w, b);
  } else igniteTree(w, j, parched(w, j));
}
/** What the fire does to living beings: animals run or die, walkers are burnt, threatened homes are evacuated. */
function flee(w: World) {
  const r = w.rng;
  for (const h of w.herds) {
    // Birds take off, fish stay cool.
    if (isBird(h.k) || h.k === 'salmon') continue;
    const i = idx(clamp(Math.round(h.x), 0, MAP - 1), clamp(Math.round(h.y), 0, MAP - 1));
    let near = w.heat.get(i) ?? 0,
      ax = 0,
      ay = 0;
    for (let y = -4; y <= 4; y += 2)
      for (let x = -4; x <= 4; x += 2) {
        if (!inMap(cx(i) + x, cy(i) + y)) continue;
        const f = w.heat.get(idx(cx(i) + x, cy(i) + y)) ?? 0;
        near = Math.max(near, f);
        ax -= x * f;
        ay -= y * f;
      }
    if (!near) continue;
    // Straight away from the heat: no time to look for a comfortable wood.
    const n = Math.hypot(ax, ay) || 1;
    h.tx = clamp(h.x + (ax / n) * 14, 1, MAP - 2);
    h.ty = clamp(h.y + (ay / n) * 14, 1, MAP - 2);
    if (w.flames.has(i) && r.chance(0.14 * (w.heat.get(i) ?? 1))) fell(w, h, 'fire');
  }
  w.herds = w.herds.filter((h) => h.m.length);
}
export function alarm(w: World, i: number) {
  const c = cityNear(w, cx(i), cy(i));
  // One warning per area is enough.
  if (
    w.news
      .slice(-40)
      .some(
        (n) =>
          n.tick > w.tick - 72 &&
          n.text.startsWith('Feu de forêt') &&
          Math.hypot((n.x ?? 0) - cx(i), (n.y ?? 0) - cy(i)) < 40,
      )
  )
    return;
  w.say(c.id, 'weather', `Feu de forêt près de ${c.name}`, { x: cx(i), y: cy(i), big: true });
}

// --- In town ------------------------------------------------------------------------------------
/** How well a building burns: timber frames and derelict houses first, glass towers last. */
const timber = (b: Building) =>
  // Stone, iron and guards: a marvel seldom burns.
  (isMarvel(b.type) ? 0.25 : 1) *
  (b.type === 'ind' ? 1.5 : 1) *
  (b.s === 3 ? 1.5 : b.s >= 4 ? 0.7 : 1) *
  (b.dead ? 1.6 : 1) *
  (b.mat === SALVAGE ? 1.5 : 1 / solidity(b)) *
  (b.e >= 2040 ? 0.7 : 1);
/** Heat of the woods pressing on a building, 0 when nothing burns nearby. */
function pressure(w: World, b: Building) {
  let h = 0;
  for (const i of w.footprint(b.x, b.y, b.n))
    for (const d of DIRS) if (inside(i, d)) h = Math.max(h, w.heat.get(i + d) ?? 0);
  return h;
}
/** Everybody out: residents gather at the town hall, or wherever they can. */
export function evacuate(w: World, b: Building, why = 'Évacué·e devant les flammes', scare = -14) {
  const hall = w.of(b.city, 'hall')[0] ?? null;
  const inside = [...b.res, ...b.work]
      .map((id) => w.agents.get(id) as Agent | undefined)
      .filter((a): a is Agent => !!a && a.at === b.id && !a.jail && a.act !== 'shelter'),
    out = new Set(inside.filter(() => w.rng.chance(0.85)).map((a) => a.id));
  for (const a of inside) {
    // Nobody leaves a little one behind, nor sends it out alone: it goes when a parent does.
    const near = w.age(a) < LITTLE ? a.parents.filter((id) => w.agents.get(id)?.at === b.id || out.has(id)) : [];
    if (!(near.length ? near.some((id) => out.has(id)) : out.has(a.id))) continue;
    w.trips.delete(a.id);
    go(w, a, 'shelter', hall, w.rng.range(2, 5));
    remember(w, a, why, scare);
  }
}
export function firesHourly(w: World) {
  const r = w.rng,
    wet = wetSky(w),
    hot = (w.weather.kind === 'heatwave' ? 2.4 : 1) * (wet ? 1 - Math.min(0.75, wet * 0.7) : 1),
    all = [...w.buildings.values()],
    odds = 0.0000075 * w.opts.fires * trouble(w);
  for (const b of all) {
    if (!w.buildings.has(b.id)) continue;
    if (!b.fire) {
      const careful = w.of(b.city, 'fire').some((f) => f.on && f.mode === 1) ? 0.5 : 1,
        near = w.flames.size ? pressure(w, b) : 0;
      if (near > 1.2) evacuate(w, b);
      if (
        r.chance(odds * hot * timber(b) * (b.type === 'ind' ? 2 : 1) * careful) ||
        (near && r.chance(0.05 * near * timber(b)))
      )
        ignite(w, b);
      continue;
    }
    burnBuilding(w, b, all, hot, wet);
  }
  forestFire(w, wet);
}
/** Hours before the engines of other towns arrive. */
const COLUMN = 5;
/**
 * A town without a fire station still has neighbours with buckets and a hand pump. They hold one or two houses, not a
 * whole street: past that, a station of its own saves the town, or the engines of the whole region save what is left.
 */
function buckets(w: World, b: Building, all: Building[]) {
  const c = w.cities[b.city];
  if (!c) return 0;
  const lit = all.reduce((n, o) => n + (o.city === b.city && o.fire ? 1 : 0), 0),
    own = w.of(b.city, 'fire').some((f) => f.on);
  let help = own ? 0 : (0.16 * Math.min(1, c.pop / 60)) / Math.max(1, lit / 2);
  // When whole streets burn, the glow is seen from afar: engines come from every town that a road leads to. They need
  // hours to get there, which is what a station of one's own is for.
  if (lit >= 6 && c.linked && !w.wars.some((k) => k.a === c.id || k.b === c.id)) {
    const due = c.cool.engines ?? -1e9;
    if (w.tick > due + 2 * TICKS_PER_DAY) {
      c.cool.engines = w.tick + COLUMN * TICKS_PER_HOUR;
      w.say(c.id, 'region', `${c.name} brûle : des colonnes de pompiers partent de toute la région`, {
        x: b.x,
        y: b.y,
        big: true,
      });
    } else if (w.tick >= due) help += 0.17;
  }
  return help;
}
/** A burning building goes through a real curve: smouldering, blazing, then collapsing or dying out. */
function burnBuilding(w: World, b: Building, all: Building[], hot: number, wet: number) {
  const r = w.rng;
  evacuate(w, b);
  b.fire++;
  // Around the fourth hour everything is ablaze.
  const blaze = Math.min(1.6, 0.45 + b.fire * 0.25) * timber(b);
  b.hp -= 4 * blaze + 1.5;
  w.dirtyBuildings.add(b.id);
  if (r.chance((0.05 + wet * 0.16) / blaze + buckets(w, b, all))) {
    putOut(w, b);
    return;
  }
  const reach = 2 + (w.weather.wind > 0.7 ? 1 : 0);
  if (r.chance(0.085 * hot * blaze * dryAir(w))) {
    const near = all.filter((o) => {
      if (o.fire || o === b || !w.buildings.has(o.id)) return false;
      const dx = o.x + o.n / 2 - b.x - b.n / 2,
        dy = o.y + o.n / 2 - b.y - b.n / 2,
        // From wall to wall, not from corner to corner: some plots are six cells wide.
        gap = Math.abs(dx) + Math.abs(dy) - (b.n + o.n) / 2 + 1;
      if (gap > reach) return false;
      // Next door always; further away, only where the wind blows.
      return gap < 2 || dx * Math.cos(w.weather.dir) + dy * Math.sin(w.weather.dir) > 0;
    });
    if (near.length) ignite(w, r.pick(near));
  }
  for (const d of DIRS) {
    // Sparks fly from the side of the plot that looks this way.
    const e = b.n - 1,
      i = idx(b.x + (d === 1 ? e : 0), b.y + (d === MAP ? e : 0));
    if (inside(i, d) && r.chance(0.05 * hot * blaze) && igniteTree(w, i + d)) alarm(w, i + d);
  }
  if (b.hp <= 0 && b.type !== 'hall') {
    for (const id of b.res) {
      const a = w.agents.get(id);
      if (a) remember(w, a, 'A tout perdu dans un incendie', -36);
    }
    collapse(w, b, 'détruit par le feu');
  } else b.hp = Math.max(b.hp, 5);
}
