/**
 * Wild animals. Every one of them has an age, a sex, reserves and inherited genes; herds decide where to live by
 * weighing what they sense with the genes of their oldest female. Nothing scripts their numbers: fodder, winters,
 * predators, hunters, roads and cities do.
 */
import {
  ANIMAL_KEYS,
  ANIMALS,
  type Animal,
  CALM,
  type Death,
  idx,
  inMap,
  MAP,
  TICKS_PER_HOUR,
  TOXIC,
  wariness,
} from '@mandat/shared';
import { ageOf, appetite, type Beast, births, fading, G, isAdult, lost, newYear, stranger } from './beasts.ts';
import { bladesDaily } from './blades.ts';
import { BLOCK, blockAt, browse, capacity, forageDaily, graze, SIDE, seedForage, sense, suits } from './habitat.ts';
import { rescued, scare } from './hunting.ts';
import { journeysDaily, seedJourneys, swim } from './journeys.ts';
import { clamp } from './rng.ts';
import type { Herd, World } from './world.ts';

/** Herds move every third tick, which is enough for the eye. */
export const HERD_STEP = 3;
const MAX_HERDS = 190;
const HUNTERS = new Set<Animal>(ANIMAL_KEYS.filter((k) => ANIMALS[k].prey.length));
export const isPredator = (k: Animal) => HUNTERS.has(k);
/** Species that also live on bins, berries and roots. */
const OMNIVORE = new Set<Animal>(['boar', 'fox', 'bear']);
/** Nobody shoots these. */
const SPARED = new Set<Animal>(['stork', 'horse', 'squirrel']);
/** Meat on an animal, in points of reserves for the pack. */
const MEAT: Partial<Record<Animal, number>> = {
  rabbit: 34,
  salmon: 40,
  deer: 170,
  boar: 180,
  chamois: 120,
  duck: 26,
  squirrel: 12,
};

// --- Places ---------------------------------------------------------------------------------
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
      if (w.fallout[i] > TOXIC) s -= 1;
    }
  return s;
}
/** A cell of a block where an animal can stand: dry, without wall or traffic. */
export function standIn(w: World, b: number): [number, number] | null {
  for (let t = 0; t < 5; t++) {
    const x = (b % SIDE) * BLOCK + w.rng.int(0, BLOCK - 1),
      y = Math.floor(b / SIDE) * BLOCK + w.rng.int(0, BLOCK - 1),
      i = idx(x, y);
    if (!w.isWater(i) && !w.at[i] && !w.road[i] && !w.flames.has(i)) return [x, y];
  }
  return null;
}
/** The best of a few blocks around a point for a species, or null. */
export function goodSpot(w: World, k: Animal, x: number, y: number, r: number, tries = 9): [number, number] | null {
  let best = 0.08,
    at: [number, number] | null = null;
  for (let t = 0; t < tries; t++) {
    const b = blockAt(clamp(x + w.rng.range(-r, r), 0, MAP - 1), clamp(y + w.rng.range(-r, r), 0, MAP - 1)),
      s = suits(w, k, b);
    if (s <= best) continue;
    const p = standIn(w, b);
    if (!p) continue;
    best = s;
    at = p;
  }
  return at;
}

// --- Herds ----------------------------------------------------------------------------------
export function addHerd(w: World, k: Animal, x: number, y: number, who: number | Beast[] = ANIMALS[k].herd): Herd {
  const m = typeof who === 'number' ? Array.from({ length: who }, () => stranger(w, k)) : who,
    h: Herd = { id: w.id(), k, x, y, m, tx: x, ty: y, hunger: 20, s: 0, f: CALM };
  w.herds.push(h);
  return h;
}
export const count = (w: World, k: Animal) => w.herds.reduce((n, h) => n + (h.k === k ? h.m.length : 0), 0);
/** The oldest female leads; without one, the oldest animal. */
const leader = (h: Herd) => h.m.reduce((a, b) => (b.s > a.s || (b.s === a.s && b.b < a.b) ? b : a));
/** One animal dies: out of a few picked at random, the one that scores lowest. This is where selection happens. */
export function fell(w: World, h: Herd, why: Death, worth: (m: Beast) => number = (m) => m.e): Beast | null {
  if (!h.m.length) return null;
  let at = w.rng.int(0, h.m.length - 1);
  for (let t = 0; t < 2; t++) {
    const o = w.rng.int(0, h.m.length - 1);
    if (worth(h.m[o]) < worth(h.m[at])) at = o;
  }
  lost(w, h.k, why);
  return h.m.splice(at, 1)[0];
}
const bury = (w: World) => {
  if (w.herds.some((h) => !h.m.length)) w.herds = w.herds.filter((h) => h.m.length);
};

export function seedFauna(w: World) {
  seedForage(w);
  sense(w);
  for (const k of ANIMAL_KEYS) {
    if (ANIMALS[k].moves && ANIMALS[k].moves !== 'slopes') continue;
    let left = Math.round(capacity(w, k) * 0.7);
    for (let tries = 0; left > 0 && tries < 200 && w.herds.length < MAX_HERDS; tries++) {
      const s = goodSpot(w, k, w.rng.int(4, MAP - 5), w.rng.int(4, MAP - 5), 8);
      if (!s) continue;
      const n = Math.min(left, ANIMALS[k].herd);
      addHerd(w, k, s[0], s[1], n);
      left -= n;
    }
  }
  seedJourneys(w);
}

/** Species that vanished from the region come back, from what the Ark had kept. */
export function reseed(w: World) {
  for (const k of ANIMAL_KEYS) {
    if ((ANIMALS[k].moves && ANIMALS[k].moves !== 'slopes') || count(w, k)) continue;
    for (let n = 0, t = 0; n < 3 && t < 200; t++) {
      const s = goodSpot(w, k, w.rng.int(4, MAP - 5), w.rng.int(4, MAP - 5), 8);
      if (!s) continue;
      addHerd(w, k, s[0], s[1]);
      n++;
    }
  }
}

// --- Moving ---------------------------------------------------------------------------------
/** What a herd thinks of a block, with the character of its leader. This is the whole mind of an animal. */
function appeal(w: World, h: Herd, g: number[], b: number, hunters: Herd[]): number {
  const H = w.habitat,
    d = ANIMALS[h.k],
    season = w.cal.season;
  if (H.water[b] > 0.7) return -9;
  let s =
    suits(w, h.k, b) +
    H.tree[b] * g[G.cover] * 0.8 -
    H.human[b] * (0.3 + g[G.shy] * 2.6) * wariness(h.f) -
    H.foul[b] * 0.8 +
    w.rng.next() * 0.25;
  if (d.eats) s += H.food[b] * (0.3 + g[G.greed] * 1.5);
  if (OMNIVORE.has(h.k)) s += H.trash[b] * (1.1 - g[G.shy]) * (0.6 + g[G.greed]) * 2;
  // Down to the valleys in winter, up to the cool pastures in summer.
  if (d.moves === 'slopes') s += (season === 0 ? -0.14 : season === 2 ? 0.1 : 0) * (H.high[b] - 6);
  if (!isPredator(h.k)) {
    const x = (b % SIDE) * BLOCK + 2,
      y = Math.floor(b / SIDE) * BLOCK + 2;
    for (const p of hunters) if (Math.hypot(p.x - x, p.y - y) < 11) s -= 0.4 + g[G.wary] * 1.6;
  }
  return s;
}
function wander(w: World, h: Herd, hunters: Herd[], far = 1) {
  const g = leader(h).g,
    r = (9 + g[G.greed] * 16) * far;
  let best = -99,
    to: [number, number] | null = null;
  for (let t = 0; t < 8; t++) {
    const b = blockAt(clamp(h.x + w.rng.range(-r, r), 0, MAP - 1), clamp(h.y + w.rng.range(-r, r), 0, MAP - 1)),
      s = appeal(w, h, g, b, hunters);
    if (s <= best) continue;
    const p = standIn(w, b);
    if (!p) continue;
    best = s;
    to = p;
  }
  if (to) [h.tx, h.ty] = to;
}
/** Odds of being hit while crossing, by kind of road: nothing kills more surely than a motorway. */
const CROSSING = [0, 0.003, 0.007, 0.03];
function cross(w: World, h: Herd, i: number) {
  if (!w.road[i]) return;
  const p = CROSSING[w.road[i]] * Math.min(2.2, 0.25 + w.traffic[i] / 50) * w.opts.accidents;
  if (!w.rng.chance(p)) return;
  if (rescued(w, h)) return;
  fell(w, h, 'road', (m) => m.g[G.wary] + m.g[G.shy]);
  tell(w, 'road', 40, `Collision avec un animal sur la route : ${ANIMALS[h.k].one.toLowerCase()} percuté`, h.x, h.y);
}
/** News about animals, never the same one twice in a while. */
export function tell(w: World, key: string, quiet: number, text: string, x: number, y: number, big = false) {
  if ((w.eco.told[key] ?? 0) > w.day) return;
  w.eco.told[key] = w.day + quiet;
  const c = w.cities
    .filter((q) => q.founded)
    .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
  if (c) w.say(c.id, 'life', text, { x: Math.round(x), y: Math.round(y), big });
}
/** Movement, flight and hunting. */
export function faunaTick(w: World) {
  if (w.tick % HERD_STEP) return;
  const r = w.rng,
    night = w.cal.hour > 20 || w.cal.hour < 7,
    hunters = w.herds.filter((h) => isPredator(h.k) && h.s !== 1);
  for (const h of w.herds) {
    if (!h.m.length || h.s === 1) continue;
    const d = ANIMALS[h.k];
    if (d.home === 'river') {
      swim(w, h);
      continue;
    }
    const gap = Math.hypot(h.tx - h.x, h.ty - h.y),
      hungry = isPredator(h.k) && h.hunger > 48;
    if (h.s === 0) {
      if (hungry && gap < 1.5) hunt(w, h);
      // Nobody naps in the middle of a street.
      else if (gap < 0.6 && (w.road[idx(Math.round(h.x), Math.round(h.y))] || r.chance(night ? 0.3 : 0.12)))
        wander(w, h, hunters);
    }
    if (gap <= 0.1) {
      // A flock that reached the edge of the map waits there to leave: it does not settle.
      if (h.s === 2 && h.y > 2 && h.y < MAP - 3) h.s = 0;
      continue;
    }
    const step = Math.min(gap, (d.speed * HERD_STEP * (hungry ? 1.6 : 1)) / TICKS_PER_HOUR),
      way = Math.atan2(h.ty - h.y, h.tx - h.x),
      cell = (x: number, y: number) => idx(clamp(Math.round(x), 0, MAP - 1), clamp(Math.round(y), 0, MAP - 1)),
      // Walls are walked around, not through: first to one side, then to the other, wider and wider.
      side = h.id % 2 ? 1 : -1;
    let nx = h.x + Math.cos(way) * step,
      ny = h.y + Math.sin(way) * step;
    if (h.s === 0 && !isBird(h.k) && w.at[cell(nx, ny)] && !w.at[cell(h.x, h.y)])
      for (const turn of [0.7, -0.7, 1.4, -1.4, 2.1, -2.1]) {
        const x = h.x + Math.cos(way + turn * side) * step,
          y = h.y + Math.sin(way + turn * side) * step;
        if (w.at[cell(x, y)] || w.isWater(cell(x, y))) continue;
        nx = x;
        ny = y;
        break;
      }
    const i = cell(nx, ny);
    // Birds on their way fly over everything.
    if (h.s === 2 || !w.isWater(i)) {
      h.x = nx;
      h.y = ny;
      if (h.s === 0 && !isBird(h.k)) cross(w, h, i);
    } else {
      // Water ahead: change one's mind.
      h.tx = h.x;
      h.ty = h.y;
    }
  }
  bury(w);
}
export const isBird = (k: Animal) => k === 'goose' || k === 'stork' || k === 'duck';

/** How much further away a rare prey seems. */
const SCARCE = 3;
function hunt(w: World, h: Herd) {
  const prey = ANIMALS[h.k].prey;
  let best: Herd | null = null,
    bd = 36;
  for (const o of w.herds) {
    if (!o.m.length || !prey.includes(o.k)) continue;
    // A pack goes for the closest, but knows where a real meal is. Nobody wears themselves out looking for what has
    // become scarce: hunters turn to whatever abounds, and that is what lets a species recover.
    const d =
      Math.hypot(o.x - h.x, o.y - h.y) *
      (o.k === 'rabbit' && h.k === 'wolf' ? 2 : 1) *
      (w.eco.rare.includes(o.k) ? SCARCE : 1);
    if (d < bd) {
      bd = d;
      best = o;
    }
  }
  if (!best) return;
  h.tx = clamp(best.x, 1, MAP - 2);
  h.ty = clamp(best.y, 1, MAP - 2);
  if (Math.hypot(best.x - h.x, best.y - h.y) > (best.k === 'salmon' ? 3.5 : 1.8)) return;
  const lead = leader(h),
    watch = best.m.reduce((s, m) => Math.max(s, m.g[G.wary]), 0),
    odds =
      (0.42 + lead.g[G.wary] * 0.25 + Math.min(0.2, h.m.length * 0.04) - watch * 0.42) *
      // The last ones keep to the thickets.
      (w.eco.rare.includes(best.k) ? 0.5 : 1);
  if (w.rng.chance(clamp(odds, 0.06, 0.85))) {
    // The slow, the young, the weak and the careless go first.
    fell(w, best, 'prey', (m) => m.e / 100 + m.g[G.wary] * 0.7 + m.g[G.size] * 0.3 + (isAdult(w, best.k, m) ? 0.4 : 0));
    const share = (MEAT[best.k] ?? 30) / h.m.length;
    for (const m of h.m) m.e = clamp(m.e + share);
    h.hunger = clamp(h.hunger - share);
  } else h.hunger = Math.max(30, h.hunger - 9);
  // The prey scatters.
  const s = goodSpot(w, best.k, best.x, best.y, 16);
  if (s && best.k !== 'salmon') [best.tx, best.ty] = s;
}

// --- A day in the wild ------------------------------------------------------------------------
/** Reserves of a herd after a day: what it found to eat, and what the weather took. */
function feed(w: World, h: Herd) {
  const d = ANIMALS[h.k],
    t = w.weather.temp,
    season = w.cal.season;
  let share = 1;
  if (d.eats) {
    share = graze(
      w,
      h.x,
      h.y,
      h.m.reduce((s, m) => s + appetite(h.k, m), 0),
    );
    if (OMNIVORE.has(h.k)) share = Math.min(1, share + w.habitat.trash[blockAt(h.x, h.y)]);
    if (share < 0.6 && w.rng.chance(0.4)) browse(w, h.x, h.y);
  }
  for (const m of h.m) {
    const big = 0.75 + m.g[G.size] * 0.5;
    if (h.s === 1) m.e -= 1.5;
    else if (d.eats) m.e += (share - 0.7) * 17;
    else m.e -= 4.2 * big;
    // Berries, roots and bins between two hunts.
    if (h.s !== 1 && !d.eats && OMNIVORE.has(h.k))
      m.e += (season === 0 ? 0.8 : 3.4) + w.habitat.trash[blockAt(h.x, h.y)] * 5;
    const chill = t < 0 && h.s !== 1 ? (-t / 7) * (1.25 - m.g[G.fur]) * (h.m.length > 2 ? 1 : 1.3) : 0,
      heat = t > 32 ? ((t - 32) / 5) * m.g[G.fur] : 0;
    m.e -= chill + heat;
    if (m.e <= 0) m.e = chill > 1.5 ? -2 : -1;
    else m.e = Math.min(100, m.e);
  }
  if (isPredator(h.k) && h.s !== 1) h.hunger = clamp(h.hunger + 15);
}
/** Removes the animals that die today, each with its cause. */
function reap(w: World, h: Herd, sick: boolean) {
  h.m = h.m.filter((m) => {
    const why: Death | '' =
      m.e < 0
        ? m.e === -2
          ? 'cold'
          : 'hunger'
        : w.rng.chance(fading(w, h.k, m))
          ? 'old'
          : sick && w.rng.chance(0.075 * (1.35 - m.e / 100))
            ? 'plague'
            : '';
    if (why) lost(w, h.k, why);
    return !why;
  });
}
/** Bears sleep from the first cold of winter to the first warm days. */
function slumber(w: World, h: Herd) {
  if (h.k !== 'bear') return;
  const s = w.cal.season === 0 ? 1 : 0;
  if (s !== h.s && h.s !== 2) {
    h.s = s;
    if (!s) h.hunger = 90;
  }
}
function epidemics(w: World, k: Animal, full: number) {
  const p = w.eco.plague,
    d = ANIMALS[k];
  if (p[k]) {
    p[k]!--;
    if (!p[k]) delete p[k];
  } else if (full > 1.2 && !isPredator(k) && d.home !== 'river' && w.rng.chance(0.035)) {
    p[k] = 7;
    const h = w.herds.find((q) => q.k === k);
    if (h)
      tell(
        w,
        `plague-${k}`,
        30,
        `Une épidémie frappe les animaux : ${d.name.toLowerCase()} trop nombreux`,
        h.x,
        h.y,
        true,
      );
  }
}
export function faunaDaily(w: World) {
  const r = w.rng;
  forageDaily(w);
  sense(w);
  if (w.cal.day % 24 === 0) newYear(w.eco);
  const hunters = w.herds.filter((h) => isPredator(h.k)),
    total = new Map<Animal, number>(),
    full = {} as Record<Animal, number>;
  for (const h of w.herds) total.set(h.k, (total.get(h.k) ?? 0) + h.m.length);
  for (const k of ANIMAL_KEYS) {
    full[k] = (total.get(k) ?? 0) / Math.max(1, capacity(w, k));
    // Without any animal option left, the last herds fade away.
    if (!w.opts.wildlife) full[k] = 9;
    epidemics(w, k, full[k]);
    const rare = w.eco.rare.includes(k);
    if (!rare && full[k] < 0.35) w.eco.rare.push(k);
    else if (rare && full[k] > 0.55) w.eco.rare = w.eco.rare.filter((q) => q !== k);
  }
  // Animal parks that work for conservation leave wild mothers a little more room.
  const haven = w.cities.some((c) => w.of(c.id, 'zoo').some((b) => b.on && b.mode === 1)) ? 0.9 : 1;
  for (const h of [...w.herds]) {
    if (ANIMALS[h.k].home === 'river') continue;
    slumber(w, h);
    feed(w, h);
    reap(w, h, !!w.eco.plague[h.k]);
    if (!w.opts.wildlife && r.chance(0.3)) h.m.pop();
    if (!h.m.length) continue;
    const young = births(w, h.k, h.m, full[h.k] * haven, kin(w, h));
    if (young.length) {
      h.m.push(...young);
      w.eco.now[h.k].born += young.length;
    }
    if (h.s === 0) {
      const lean = h.m.reduce((s, m) => s + m.e, 0) / h.m.length;
      // Nothing left here: time for a long march.
      if (lean < 30) wander(w, h, hunters, 2.2);
      guest(w, h);
    }
    gather(w, h);
  }
  bladesDaily(w);
  bury(w);
  settlers(w, total);
  journeysDaily(w);
  if (w.day % 2 === 0) curve(w);
}
/** Animals of the same species within a few days' walk. */
const kin = (w: World, h: Herd) =>
  w.herds.filter((q) => q.k === h.k && Math.hypot(q.x - h.x, q.y - h.y) < 45).flatMap((q) => q.m);
/** Large herds split, tiny ones join their own kind. */
function gather(w: World, h: Herd) {
  const d = ANIMALS[h.k];
  if (h.m.length > d.herd * 2 && w.herds.length < MAX_HERDS) {
    Object.assign(addHerd(w, h.k, h.x, h.y, h.m.splice(0, h.m.length >> 1)), { s: h.s, f: h.f });
    return;
  }
  if (h.s || h.m.length > d.herd / 2 || d.herd === 1) return;
  const o = w.herds.find(
    (q) =>
      q !== h &&
      q.k === h.k &&
      !q.s &&
      q.m.length &&
      q.m.length < d.herd * 1.5 &&
      Math.hypot(q.x - h.x, q.y - h.y) < 16,
  );
  if (!o) return;
  o.m.push(...h.m);
  h.m = [];
}
/** An animal among the houses: bins and bold genes brought it there, not a script. */
function guest(w: World, h: Herd) {
  if (!OMNIVORE.has(h.k) && h.k !== 'wolf') return;
  const b = w.buildings.get(w.at[idx(clamp(Math.round(h.x), 0, MAP - 1), clamp(Math.round(h.y), 0, MAP - 1))]),
    near =
      b ??
      [...w.buildings.values()].find((q) => q.type === 'res' && Math.abs(q.x - h.x) < 4 && Math.abs(q.y - h.y) < 4);
  if (!near || near.dead) return;
  const c = w.cities[near.city];
  tell(
    w,
    `guest-${h.k}-${c.id}`,
    30,
    {
      boar: `Des sangliers fouillent les poubelles de ${c.name}`,
      fox: `Un renard s’installe dans les jardins de ${c.name}`,
      bear: `Un ours rôde autour des maisons de ${c.name}`,
      wolf: `Des loups aperçus aux portes de ${c.name}`,
    }[h.k as string]!,
    h.x,
    h.y,
  );
}
/** The outside world is not empty: a vanished species may come back if the land suits it again. */
function settlers(w: World, total: Map<Animal, number>) {
  const r = w.rng;
  for (const k of ANIMAL_KEYS) {
    const d = ANIMALS[k];
    if (d.moves && d.moves !== 'slopes') continue;
    const room = capacity(w, k),
      n = total.get(k) ?? 0;
    // A lone animal always finds company sooner or later: tiny populations do not stay inbred for ever.
    if (room < 1 || n >= room * 0.3 || w.herds.length >= MAX_HERDS || !r.chance(0.09)) continue;
    const side = r.int(0, 3),
      p = r.int(6, MAP - 7),
      s = goodSpot(w, k, side < 2 ? p : side === 2 ? 4 : MAP - 5, side < 2 ? (side ? 4 : MAP - 5) : p, 8);
    if (!s) continue;
    const m = addHerd(w, k, s[0], s[1], Math.max(2, Math.round(d.herd * 0.6))).m.length;
    w.eco.now[k].came += m;
    if (!n) tell(w, `back-${k}`, 48, `Retour dans la région : ${d.name.toLowerCase()} aperçus`, s[0], s[1], true);
  }
}
function curve(w: World) {
  const e = w.eco;
  e.t.push(w.day);
  for (const k of ANIMAL_KEYS) e.n[k].push(count(w, k));
  if (e.t.length <= 240) return;
  // Old points thin out: long memory, constant size.
  const keep = (_: number, i: number) => i % 2 === 0 || i > 160;
  e.t = e.t.filter(keep);
  for (const k of ANIMAL_KEYS) e.n[k] = e.n[k].filter(keep);
}
/** A hunter takes one animal within reach, if there is any. Fine specimens are the most wanted. */
export function shoot(w: World, x: number, y: number, r = 24): Animal | null {
  let best: Herd | null = null,
    bd = r;
  for (const h of w.herds) {
    const d = Math.hypot(h.x - x, h.y - y);
    if (
      d < bd &&
      h.m.length &&
      h.s !== 2 &&
      !isPredator(h.k) &&
      ANIMALS[h.k].home !== 'river' &&
      !SPARED.has(h.k) &&
      !w.eco.rare.includes(h.k)
    ) {
      bd = d;
      best = h;
    }
  }
  if (!best) return null;
  fell(w, best, 'hunt', (m) => m.g[G.wary] - m.g[G.size] + (ageOf(w, m) < 0.4 ? 1 : 0));
  const s = goodSpot(w, best.k, best.x, best.y, 18),
    [x0, y0] = [best.x, best.y];
  if (s) [best.tx, best.ty] = s;
  scare(w, x0, y0, 15, 26);
  bury(w);
  return best.k;
}
