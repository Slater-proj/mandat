/** Disasters and those who fight them: fires in town and forest, floods, quakes, lightning, collapses, road accidents. */
import {
  ASH,
  BUILDINGS,
  BURN_MAX,
  CELLS,
  cx,
  cy,
  idx,
  inMap,
  MAP,
  SPECIES,
  TICKS_PER_HOUR,
  WATER,
} from '@mandat/shared';
import { die } from './city.ts';
import { pace } from './director.ts';
import { remember } from './people.ts';
import { knows } from './progress.ts';
import { clamp } from './rng.ts';
import { reached } from './terrain.ts';
import type { Agent, Building, City, Crew, World } from './world.ts';

const DIRS = [1, -1, MAP, -MAP, MAP + 1, MAP - 1, -MAP + 1, -MAP - 1];
const inside = (i: number, d: number) => i + d >= 0 && i + d < CELLS && Math.abs(cx(i + d) - cx(i)) <= 1;
const wetSky = (w: World) =>
  w.weather.kind === 'rain' || w.weather.kind === 'storm' ? 1 : w.weather.kind === 'snow' ? 1.5 : 0;
/** City that looks after a cell: its owner, or the closest one. */
export function cityNear(w: World, x: number, y: number): City {
  const own = w.owner[idx(x, y)];
  if (own) return w.cities[own - 1];
  return w.cities
    .filter((c) => c.founded)
    .reduce((a, b) => (Math.hypot(a.x - x, a.y - y) <= Math.hypot(b.x - x, b.y - y) ? a : b));
}

/** Odds adjusted by the director, unless the option is off. */
const trouble = (w: World) => 1 + (pace(w) - 1) * w.opts.drama;

// --- Collapse ---------------------------------------------------------------------
function harm(w: World, a: Agent, v: number, why: string, cause: string) {
  a.need.health = clamp(a.need.health - v);
  if (a.need.health <= 1) {
    die(w, w.cities[a.city], a, cause);
    return true;
  }
  remember(w, a, why, -30);
  return false;
}
/** The building falls down. People inside are hurt, sometimes killed. */
export function collapse(w: World, b: Building, why: string, loud = true) {
  const size = BUILDINGS[b.type].size;
  let hurt = 0,
    dead = 0;
  for (const id of new Set([...b.res, ...b.work])) {
    const a = w.agents.get(id);
    if (!a || a.at !== b.id) continue;
    hurt++;
    if (harm(w, a, w.rng.range(20, 95), 'Le bâtiment s’est écroulé sur nous', 'effondrement')) dead++;
  }
  w.fx.push({ k: 'collapse', x: b.x + size / 2, y: b.y + size / 2, r: size + b.lv * 0.4 });
  if (loud) {
    const toll = hurt
      ? ` : ${hurt} victime${hurt > 1 ? 's' : ''}${dead ? `, dont ${dead} mort${dead > 1 ? 's' : ''}` : ''}`
      : '';
    w.say(b.city, 'city', `${BUILDINGS[b.type].name} : ${why}${toll}`, { x: b.x, y: b.y, big: true });
    w.cities[b.city].boost -= 1.5;
  }
  w.removeBuilding(b);
}

// --- Fire ---------------------------------------------------------------------------
export function ignite(w: World, b: Building) {
  if (b.fire || b.type === 'park') return;
  b.fire = 1;
  w.dirtyBuildings.add(b.id);
  if (w.rng.chance(0.5))
    w.say(b.city, 'city', `Incendie : ${BUILDINGS[b.type].name.toLowerCase()} en flammes`, { x: b.x, y: b.y });
}
/** Sets a wooded cell on fire. */
export function igniteTree(w: World, i: number): boolean {
  if (!w.tree[i] || w.burn[i] || w.flooded.has(i)) return false;
  w.burn[i] = 1;
  w.flames.add(i);
  w.touch(i);
  return true;
}
/** Water or shovels put out a burning cell. The tree survives if help came early. */
export function douse(w: World, i: number) {
  if (!w.flames.delete(i)) return;
  if (w.burn[i] > 4) w.tree[i] = 0;
  w.burn[i] = w.burn[i] > 4 ? ASH + 40 : 0;
  w.touch(i);
}
const nearFire = (w: World, b: Building) => {
  for (const i of w.footprint(b.x, b.y, BUILDINGS[b.type].size))
    for (const d of DIRS) if (inside(i, d) && w.flames.has(i + d)) return true;
  return false;
};
export function firesHourly(w: World) {
  const r = w.rng,
    wet = wetSky(w),
    hot = w.weather.kind === 'heatwave' ? 3 : wet ? 0.3 : 1,
    all = [...w.buildings.values()];
  for (const b of all) {
    if (!w.buildings.has(b.id)) continue;
    if (!b.fire) {
      const careful = w.of(b.city, 'fire').some((f) => f.on && f.mode === 1) ? 0.5 : 1,
        base = 0.0000075 * hot * (b.type === 'ind' ? 3 : 1) * (b.dead ? 2 : 1) * careful * w.opts.fires * trouble(w);
      if (r.chance(base) || (w.flames.size && nearFire(w, b) && r.chance(0.12))) ignite(w, b);
      continue;
    }
    b.fire++;
    b.hp -= 6.5;
    if (r.chance(0.03 + wet * 0.16)) {
      putOut(w, b);
      continue;
    }
    // Sparks reach the neighbours, further with the wind.
    if (r.chance(0.07 * hot * (0.7 + w.weather.wind))) {
      const near = all.filter(
        (o) => !o.fire && w.buildings.has(o.id) && Math.abs(o.x - b.x) + Math.abs(o.y - b.y) <= 2,
      );
      if (near.length) ignite(w, r.pick(near));
    }
    for (const d of DIRS) if (inside(w.cellOf(b), d) && r.chance(0.05 * hot)) igniteTree(w, w.cellOf(b) + d);
    if (b.hp <= 0 && b.type !== 'hall') {
      for (const id of b.res) {
        const a = w.agents.get(id);
        if (a) remember(w, a, 'A tout perdu dans un incendie', -36);
      }
      collapse(w, b, 'détruit par le feu');
    } else b.hp = Math.max(b.hp, 5);
  }
  forestFire(w, wet);
}
function putOut(w: World, b: Building) {
  b.fire = 0;
  w.dirtyBuildings.add(b.id);
  w.cities[b.city].money -= 200;
}
/** Hourly spread through the woods: dry species, dry weather and wind push the front forward. */
function forestFire(w: World, wet: number) {
  const r = w.rng,
    season = w.cal.season;
  // Dryness follows the weather with some inertia.
  w.dry = clamp(w.dry + (w.weather.kind === 'heatwave' ? 1.1 : wet ? -2.6 : [-0.5, 0.05, 0.4, -0.15][season]));
  const care = w.cities.some((c) => c.policies.includes('firebans')) && season === 2 ? 0.5 : 1;
  if (w.dry > 45 && r.chance(0.011 * trouble(w) * ((w.dry - 40) / 60) * care * w.opts.fires)) {
    const i = r.int(0, CELLS - 1);
    if (igniteTree(w, i)) alarm(w, i);
  }
  if (!w.flames.size) return;
  const a = (w.day * 0.7) % 6.28,
    wx = Math.cos(a) * w.weather.wind,
    wy = Math.sin(a) * w.weather.wind;
  for (const i of [...w.flames]) {
    w.burn[i]++;
    const life = 3 + w.tree[i] * 2;
    if (w.burn[i] > Math.min(life, BURN_MAX) || r.chance(wet * 0.3)) {
      const charred = w.burn[i] > 3;
      w.flames.delete(i);
      if (charred) w.tree[i] = 0;
      w.burn[i] = charred ? ASH + r.int(70, 100) : 0;
      w.touch(i);
      continue;
    }
    if (w.flames.size > 900) continue;
    for (const d of DIRS) {
      if (!inside(i, d) || !w.tree[i + d] || w.burn[i + d]) continue;
      const along = (cx(i + d) - cx(i)) * wx + (cy(i + d) - cy(i)) * wy,
        p = 0.05 * SPECIES[w.flora[i + d]].dry * (w.dry / 60) * (1 + along * 0.9);
      if (r.chance(p)) igniteTree(w, i + d);
    }
  }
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

// --- Emergency crews ---------------------------------------------------------------------
const crewAt = (c: Crew) => idx(clamp(Math.round(c.x), 0, MAP - 1), clamp(Math.round(c.y), 0, MAP - 1));
function send(
  w: World,
  k: Crew['k'],
  city: number,
  base: Building | null,
  from: number,
  target: number,
  path: number[] = [],
) {
  w.crews.push({
    id: w.id(),
    k,
    city,
    base: base?.id ?? 0,
    x: cx(from),
    y: cy(from),
    path,
    target,
    busy: false,
    back: false,
  });
}
/** Sends whatever is available to whatever burns. Called every hour, or half hour with smoke detection. */
export function dispatch(w: World) {
  const burning = [...w.buildings.values()].filter((b) => b.fire && b.road >= 0);
  for (const c of w.cities) {
    const stations = w.of(c.id, 'fire').filter((b) => b.on && b.road >= 0 && b.work.length);
    for (const s of stations) {
      const max = s.mode === 2 ? 1 : 2,
        out = w.crews.filter((k) => k.base === s.id).length;
      for (let n = out; n < max; n++) {
        const job = burning
          .filter((b) => !w.crews.some((k) => k.k === 'truck' && k.target === b.road))
          .map((b) => [b, Math.hypot(b.x - s.x, b.y - s.y)] as const)
          .filter(([, d]) => d < 48)
          .sort((p, q) => p[1] - q[1])[0];
        const goal = job ? job[0].road : woodFireByRoad(w, s);
        const path = goal >= 0 ? w.roads.path(s.road, goal) : null;
        if (!path) break;
        send(w, 'truck', c.id, s, s.road, goal, path);
      }
    }
    // Water bombers fly to any forest fire of the region.
    for (const s of w.of(c.id, 'rescue')) {
      if (!s.on || !w.flames.size) continue;
      const max = s.mode === 1 ? 3 : 2;
      for (let n = w.crews.filter((k) => k.base === s.id).length; n < max; n++)
        send(w, 'plane', c.id, s, w.cellOf(s), -1);
    }
  }
  // Without a local base, the region ends up sending a plane when the fire becomes serious.
  if (w.flames.size > 45 && !w.crews.some((k) => k.k === 'plane') && w.rng.chance(0.25)) {
    const i = w.flames.values().next().value!;
    w.say(cityNear(w, cx(i), cy(i)).id, 'region', 'La région envoie deux bombardiers d’eau en renfort', {
      x: cx(i),
      y: cy(i),
      big: true,
    });
    for (let n = 0; n < 2; n++) send(w, 'plane', 0, null, idx(n * 4, clamp(cy(i), 0, MAP - 1)), -1);
  }
}
function woodFireByRoad(w: World, s: Building): number {
  let best = -1,
    bd = 40;
  for (const i of w.flames) {
    const d = Math.hypot(cx(i) - s.x, cy(i) - s.y);
    if (d >= bd) continue;
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        const x = cx(i) + dx,
          y = cy(i) + dy;
        if (inMap(x, y) && w.road[idx(x, y)]) {
          best = idx(x, y);
          bd = d;
        }
      }
  }
  return best;
}
export function crewsTick(w: World) {
  if (!w.crews.length) return;
  for (const k of [...w.crews]) {
    if (k.k === 'plane') planeTick(w, k);
    else groundTick(w, k);
  }
}
const retire = (w: World, k: Crew) => {
  w.crews = w.crews.filter((q) => q !== k);
};
function groundTick(w: World, k: Crew) {
  // Two or three cells per tick: slow enough to be followed with the eyes.
  for (let n = k.k === 'plow' ? 1 : 3; n > 0 && k.path.length; n--) {
    const i = k.path.shift()!;
    k.x = cx(i);
    k.y = cy(i);
  }
  if (k.path.length) return;
  if (k.back || k.k === 'plow') return retire(w, k);
  if (k.k === 'ambulance') {
    k.busy = true;
    if (w.wrecks.some((q) => q.i === k.target) && w.rng.chance(0.85)) return;
    return goHome(w, k);
  }
  // Fire engine at work: buildings within two cells first, then the edge of the woods.
  k.busy = true;
  const b = [...w.buildings.values()].find((q) => q.fire && Math.abs(q.x - k.x) <= 2 && Math.abs(q.y - k.y) <= 2);
  if (b) {
    if (w.rng.chance(0.14)) putOut(w, b);
    return;
  }
  for (const i of w.flames)
    if (Math.abs(cx(i) - k.x) <= 4 && Math.abs(cy(i) - k.y) <= 4) {
      if (w.rng.chance(0.6)) douse(w, i);
      return;
    }
  goHome(w, k);
}
function goHome(w: World, k: Crew) {
  const base = w.buildings.get(k.base),
    path = base && base.road >= 0 ? w.roads.path(crewAt(k), base.road) : null;
  if (!path) return retire(w, k);
  k.busy = false;
  k.back = true;
  k.path = path;
}
/** Planes loop between the closest water and the fire front. `busy` means the tank is full. */
function planeTick(w: World, k: Crew) {
  const speed = 3.2;
  if (k.target < 0) k.target = nextWaypoint(w, k);
  const dx = cx(k.target) - k.x,
    dy = cy(k.target) - k.y,
    d = Math.hypot(dx, dy);
  if (d > speed) {
    k.x += (dx / d) * speed;
    k.y += (dy / d) * speed;
    return;
  }
  k.x += dx;
  k.y += dy;
  if (k.back) return retire(w, k);
  if (k.busy) {
    w.fx.push({ k: 'drop', x: k.x, y: k.y, r: 2.5 });
    for (let y = -3; y <= 3; y++)
      for (let x = -3; x <= 3; x++) {
        const a = Math.round(k.x) + x,
          b = Math.round(k.y) + y;
        if (inMap(a, b) && Math.hypot(x, y) < 3.2) {
          douse(w, idx(a, b));
          const hit = w.buildings.get(w.at[idx(a, b)]);
          if (hit?.fire && w.rng.chance(0.5)) putOut(w, hit);
        }
      }
    k.busy = false;
  } else k.busy = true;
  k.target = -1;
}
function nextWaypoint(w: World, k: Crew): number {
  if (!w.flames.size) {
    k.back = true;
    const base = w.buildings.get(k.base);
    return base ? w.cellOf(base) : idx(0, Math.round(clamp(k.y, 0, MAP - 1)));
  }
  let best = crewAt(k),
    bd = 1e9;
  if (k.busy) {
    for (const i of w.flames) {
      const d = Math.hypot(cx(i) - k.x, cy(i) - k.y) + ((i * 7 + k.id) % 5);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  }
  for (let i = 0; i < CELLS; i += 3)
    if (w.height[i] < WATER) {
      const d = Math.hypot(cx(i) - k.x, cy(i) - k.y);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
  return best;
}

// --- Water ----------------------------------------------------------------------------------
/** Long rains and melting snow raise the rivers; low ground is flooded unless a rampart holds the water back. */
export function floodHourly(w: World) {
  const kind = w.weather.kind;
  if (kind === 'snow') w.snowpack = Math.min(100, w.snowpack + 0.9);
  const melt = w.weather.temp > 6 ? Math.min(w.snowpack, 0.35) : 0;
  w.snowpack -= melt;
  w.wet = clamp(w.wet + (kind === 'storm' ? 2.6 : kind === 'rain' ? 1.35 : -0.75) + melt * 1.4);
  const target = w.opts.floods ? clamp(((w.wet - 80) / 13) * Math.min(1.4, w.opts.floods), 0, 2) : 0,
    before = Math.floor(w.flood + 0.25);
  w.flood = Math.round(clamp(w.flood + clamp(target - w.flood, -0.05, 0.09), 0, 2) * 1000) / 1000;
  const level = Math.floor(w.flood + 0.25);
  if (level !== before) spreadWater(w, level);
  if (!w.flooded.size) return;
  for (const i of w.flooded) {
    const b = w.buildings.get(w.at[i]);
    if (!b || b.dead) continue;
    b.hp -= w.rng.range(0, 1.6);
    if (b.hp <= 0 && b.type !== 'hall') collapse(w, b, 'emporté par la crue');
    else b.hp = Math.max(2, b.hp);
  }
}
/** Water settles at a new level: warns the cities that get their feet wet. */
export function spreadWater(w: World, level: number) {
  const before = w.flooded.size;
  w.flooded = reached(w.height, w.wall, level);
  if (before || !w.flooded.size) return;
  const hit = new Map<number, number>();
  for (const i of w.flooded) {
    const b = w.buildings.get(w.at[i]);
    if (!b) continue;
    hit.set(b.city, (hit.get(b.city) ?? 0) + 1);
    for (const id of b.res) {
      const a = w.agents.get(id);
      if (a) remember(w, a, 'L’eau est montée jusque dans le salon', -20);
    }
  }
  for (const [city, n] of hit)
    w.say(city, 'weather', `Inondation à ${w.cities[city].name} : ${n} bâtiments les pieds dans l’eau`, { big: true });
}

// --- Sky and earth --------------------------------------------------------------------------
/** A violent storm: roofs blown away and lightning strikes. */
export function storm(w: World) {
  const r = w.rng,
    list = [...w.buildings.values()].filter((b) => !b.dead);
  if (!list.length || !w.opts.quakes) return;
  const hit = r.pick(list),
    c = w.cities[hit.city];
  let n = 0;
  for (const b of list)
    if (Math.hypot(b.x - hit.x, b.y - hit.y) < 5 && r.chance(0.3)) {
      n++;
      b.hp = Math.max(12, b.hp - r.range(5, 35));
      w.dirtyBuildings.add(b.id);
      for (const id of b.res) {
        const a = w.agents.get(id);
        if (a) remember(w, a, 'La tempête a frappé la maison', -14);
      }
    }
  const cost = n * 150;
  c.money -= cost;
  if (n)
    w.say(
      c.id,
      'weather',
      `Violente tempête sur ${c.name} : ${n} bâtiments touchés, ${cost.toLocaleString('fr-FR')} € de dégâts`,
      {
        big: n > 5,
        x: hit.x,
        y: hit.y,
      },
    );
}
export function lightning(w: World) {
  if (w.weather.kind !== 'storm' || !w.rng.chance(0.12)) return;
  const i = w.rng.int(0, CELLS - 1);
  w.fx.push({ k: 'bolt', x: cx(i), y: cy(i), r: 1 });
  const b = w.buildings.get(w.at[i]);
  if (b && w.rng.chance(0.25 * w.opts.fires)) ignite(w, b);
  else if (w.dry > 25 && w.rng.chance(0.2 * w.opts.fires) && igniteTree(w, i)) alarm(w, i);
}
export function quake(w: World, x = w.rng.int(20, 140), y = w.rng.int(20, 140), power = w.rng.range(0.5, 1)) {
  const reach = 14 + power * 16,
    fell: Building[] = [];
  w.fx.push({ k: 'quake', x, y, r: reach });
  for (const b of [...w.buildings.values()]) {
    const d = Math.hypot(b.x - x, b.y - y);
    if (d > reach) continue;
    // Tall and neglected buildings suffer most.
    const v = power * (1 - d / reach) * w.rng.range(10, 95) * (0.7 + b.lv * 0.2) * (b.dead ? 1.6 : 1);
    b.hp -= v;
    w.dirtyBuildings.add(b.id);
    if (b.hp <= 0 && b.type !== 'hall') fell.push(b);
    else {
      b.hp = Math.max(b.hp, 6);
      if (v > 30 && w.rng.chance(0.06)) ignite(w, b);
    }
  }
  const c = cityNear(w, x, y);
  w.say(
    c.id,
    'weather',
    `Séisme près de ${c.name} : ${fell.length ? `${fell.length} bâtiment${fell.length > 1 ? 's' : ''} écroulé${fell.length > 1 ? 's' : ''}` : 'plus de peur que de mal'}`,
    {
      x,
      y,
      big: true,
    },
  );
  for (const b of fell) if (w.buildings.has(b.id)) collapse(w, b, 'écroulé dans la secousse', false);
  for (const a of w.agents.values()) {
    const h = w.buildings.get(a.home);
    if (h && Math.hypot(h.x - x, h.y - y) < reach) remember(w, a, 'La terre a tremblé', -16);
  }
}

// --- Roads ----------------------------------------------------------------------------------
/** Chance for one car journey to end badly. */
export function crashRisk(w: World, c: City): number {
  const sky =
    w.weather.kind === 'snow'
      ? c.policies.includes('snowplows')
        ? 3
        : 9
      : w.weather.kind === 'fog'
        ? 4
        : wetSky(w)
          ? 2
          : 1;
  return 0.00007 * sky * w.opts.accidents * (knows(c, 'autonomous') ? 0.2 : 1);
}
export function crash(w: World, a: Agent, c: City, i: number) {
  w.wrecks.push({ i, until: w.tick + w.rng.int(3, 7) * TICKS_PER_HOUR });
  w.traffic[i] += 40;
  w.fx.push({ k: 'crash', x: cx(i), y: cy(i), r: 1 });
  const care = [...w.of(c.id, 'hospital'), ...w.of(c.id, 'clinic')].find((b) => b.on && b.road >= 0),
    path = care ? w.roads.path(care.road, i) : null;
  if (care && path) send(w, 'ambulance', c.id, care, care.road, i, path);
  if (w.rng.chance(0.3)) a.car = false;
  const slippery = w.weather.kind === 'snow' ? ' sur la neige' : w.weather.kind === 'fog' ? ' dans le brouillard' : '';
  w.say(c.id, 'city', `Accident de voiture${slippery} : ${w.name(a)} blessé·e`, { x: cx(i), y: cy(i), who: a.id });
  // An emergency service that arrives quickly saves lives.
  a.need.health = clamp(a.need.health - w.rng.range(15, 60) * (path ? 0.7 : 1), 3);
  remember(w, a, `Accident de la route${slippery}`, -24);
}
/** Snow ploughs patrol the avenues as soon as it snows. */
function plows(w: World) {
  if (w.weather.kind !== 'snow') return;
  for (const c of w.cities) {
    if (!c.policies.includes('snowplows') || w.crews.filter((k) => k.city === c.id && k.k === 'plow').length > 1)
      continue;
    const hall = w.of(c.id, 'hall')[0],
      goal = w.rng.pick(w.of(c.id, 'res'));
    const path = hall && goal && hall.road >= 0 && goal.road >= 0 ? w.roads.path(hall.road, goal.road) : null;
    if (path) send(w, 'plow', c.id, hall, hall.road, goal.road, path);
  }
}

export function hazardsTick(w: World) {
  crewsTick(w);
  if (w.weather.kind === 'storm') lightning(w);
  if (w.wrecks.length) w.wrecks = w.wrecks.filter((k) => k.until > w.tick);
  const smart = w.flames.size > 0 && w.cities.some((c) => knows(c, 'sentinel'));
  if (w.tick % (smart ? TICKS_PER_HOUR / 2 : TICKS_PER_HOUR) === 0) dispatch(w);
}
export function hazardsHourly(w: World) {
  firesHourly(w);
  floodHourly(w);
  plows(w);
}
export function hazardsDaily(w: World) {
  if (w.day > 30 && w.rng.chance(0.0017 * w.opts.quakes * trouble(w))) quake(w);
}
