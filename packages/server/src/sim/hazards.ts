/** Disasters and those who fight them: fires in town and forest, floods, quakes, lightning, collapses, road accidents. */

import {
  BUILDINGS,
  CELLS,
  cx,
  cy,
  HIGHWAY,
  idx,
  inMap,
  MAP,
  NETS,
  type Streets,
  TICKS_PER_HOUR,
  WATER,
} from '@mandat/shared';
import { admit, call, callsHourly, callsTick, ready, serve } from './calls.ts';
import { die } from './city.ts';
import { pace } from './director.ts';
import { alarm, douse, fight, firesHourly, ignite, igniteTree, putOut, wetSky } from './fire.ts';
import { runoff } from './forestry.ts';
import { fall } from './nature.ts';
import { served } from './orbit.ts';
import { remember } from './people.ts';
import { knows } from './progress.ts';
import { claim } from './purse.ts';
import { clamp } from './rng.ts';
import { lookAround, pass, roundsHourly } from './rounds.ts';
import { fit, landed } from './squadron.ts';
import { reached } from './terrain.ts';
import type { Agent, Building, City, Crew, World } from './world.ts';

/** City that looks after a cell: its owner, or the closest one. */
export function cityNear(w: World, x: number, y: number): City {
  const own = w.owner[idx(x, y)];
  if (own) return w.cities[own - 1];
  // When every town is gone, the ruins of the closest one still give their name to the place.
  const l = w.cities.filter((c) => c.founded);
  return (l.length ? l : w.cities).reduce((a, b) =>
    Math.hypot(a.x - x, a.y - y) <= Math.hypot(b.x - x, b.y - y) ? a : b,
  );
}

/** Odds adjusted by the director, unless the option is off. */
export const trouble = (w: World) => 1 + (pace(w) - 1) * w.opts.drama;

// --- Collapse ---------------------------------------------------------------------
export function harm(w: World, a: Agent, v: number, why: string, cause: string) {
  // Seen from above in time, most people were already out.
  if (served(w, w.cities[a.city], 'meteo')) v *= 0.5;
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
  let hurt = 0,
    dead = 0;
  for (const id of new Set([...b.res, ...b.work])) {
    const a = w.agents.get(id);
    if (!a || a.at !== b.id) continue;
    hurt++;
    if (harm(w, a, w.rng.range(20, 95), 'Le bâtiment s’est écroulé sur nous', 'effondrement')) dead++;
  }
  if (loud) {
    const toll = hurt
      ? ` : ${hurt} victime${hurt > 1 ? 's' : ''}${dead ? `, dont ${dead} mort${dead > 1 ? 's' : ''}` : ''}`
      : '';
    w.say(b.city, 'city', `${BUILDINGS[b.type].name} : ${why}${toll}`, { x: b.x, y: b.y, big: true });
    w.cities[b.city].boost -= 1.5;
  }
  // Struck by the sky, the water or the ground, a public building is rebuilt with the help of the whole country.
  if (NATURAL.test(why)) claim(w.cities[b.city], b);
  w.wreck(b);
}
/** Causes the State recognises as a natural disaster. */
const NATURAL = /crue|secousse|tornade|ouragan|eaux/;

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
): Crew {
  const crew: Crew = {
    id: w.id(),
    k,
    city,
    base: base?.id ?? 0,
    x: cx(from),
    y: cy(from),
    path,
    way: [...path],
    target,
    busy: false,
    back: false,
    call: 0,
    left: 0,
    staff: (base?.work ?? []).slice(0, 2),
  };
  w.crews.push(crew);
  return crew;
}
/** Engines and planes for the woods that burn; fires in town are calls like others. Every hour, or half hour with smoke detection. */
export function dispatch(w: World) {
  for (const c of w.cities) {
    const stations = w.of(c.id, 'fire').filter((b) => b.on && b.road >= 0 && b.work.length);
    for (const s of stations) {
      const max = s.mode === 2 ? 1 : 2,
        out = w.crews.filter((k) => k.base === s.id).length;
      for (let n = out; n < max; n++) {
        const goal = w.flames.size ? woodFireByRoad(w, s) : -1;
        const path = goal >= 0 ? w.roads.path(s.road, goal) : null;
        if (!path) break;
        send(w, 'truck', c.id, s, s.road, goal, path);
      }
    }
    // Water bombers fly to any forest fire of the region, and to the great fires of their own town.
    for (const s of w.of(c.id, 'rescue')) {
      if (!s.on || (!w.flames.size && !blazes(w, c.id).length)) continue;
      const max = w.flames.size > 25 || s.mode === 1 ? 4 : 2;
      for (let n = w.crews.filter((k) => k.base === s.id).length; n < max; n++) {
        const t = fit(w, s);
        if (!t) break;
        const k = send(w, 'plane', c.id, s, w.cellOf(s), -1);
        k.plane = t.id;
        k.since = w.tick;
      }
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
/** Buildings of a town that have burnt for hours: ladders are no longer enough. */
const blazes = (w: World, city: number) =>
  [...w.buildings.values()].filter((b) => b.fire > 4 && (city < 0 || b.city === city));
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
  if (k.rider) admit(w, k);
  if (k.plane) landed(w, k);
  w.crews = w.crews.filter((q) => q !== k);
};
function groundTick(w: World, k: Crew) {
  // Slow enough to be followed with the eyes.
  for (let n = k.k === 'plow' ? 1 : 2; n > 0 && k.path.length; n--) {
    const i = k.path.shift()!;
    k.x = cx(i);
    k.y = cy(i);
    if (k.k === 'patrol') pass(w, i);
  }
  if (k.path.length) return;
  if (k.back || k.k === 'plow') return retire(w, k);
  if (k.k === 'patrol' && !k.call) {
    k.busy = true;
    if (--k.left > 0) return;
    lookAround(w, k);
    return goHome(w, k);
  }
  if (k.call && w.calls.find((q) => q.id === k.call)?.k !== 'fire') {
    k.busy = true;
    if (--k.left > 0) return;
    serve(w, k);
    return goHome(w, k);
  }
  // Fire engine at work: buildings within two cells first, then the edge of the woods.
  k.busy = true;
  const b = [...w.buildings.values()].find((q) => q.fire && Math.abs(q.x - k.x) <= 2 && Math.abs(q.y - k.y) <= 2);
  if (b) {
    // The longer it has been burning, the harder the job.
    if (w.rng.chance(0.2 / (0.8 + b.fire * 0.1))) putOut(w, b);
    return;
  }
  for (const i of w.flames)
    if (Math.abs(cx(i) - k.x) <= 4 && Math.abs(cy(i) - k.y) <= 4) {
      fight(w, i, 0.75);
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
  k.way = [...path];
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
    k.drops = (k.drops ?? 0) + 1;
    w.fx.push({ k: 'drop', x: k.x, y: k.y, r: 2.5 });
    for (let y = -3; y <= 3; y++)
      for (let x = -3; x <= 3; x++) {
        const a = Math.round(k.x) + x,
          b = Math.round(k.y) + y;
        if (inMap(a, b) && Math.hypot(x, y) < 3.2) {
          if (w.flames.has(idx(a, b))) fight(w, idx(a, b), 1.6);
          const hit = w.buildings.get(w.at[idx(a, b)]);
          if (hit?.fire && w.rng.chance(0.5)) putOut(w, hit);
        }
      }
    k.busy = false;
  } else k.busy = true;
  k.target = -1;
}
function nextWaypoint(w: World, k: Crew): number {
  const town = blazes(w, w.buildings.has(k.base) ? k.city : -1);
  if (!w.flames.size && !town.length) {
    k.back = true;
    const base = w.buildings.get(k.base);
    return base ? w.cellOf(base) : idx(0, Math.round(clamp(k.y, 0, MAP - 1)));
  }
  let best = crewAt(k),
    bd = 1e9;
  if (k.busy) {
    for (const i of [...w.flames, ...town.map((b) => w.cellOf(b))]) {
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
  const kind = w.weather.kind,
    k = fall(w);
  if (kind === 'snow') w.snowpack = Math.min(100, w.snowpack + 0.9 * k);
  // Snow melts with every degree above freezing, faster under the rain.
  const melt = Math.min(w.snowpack, Math.max(0, w.weather.temp - 2) * 0.06 * (1 + wetSky(w)) * k);
  w.snowpack -= melt;
  w.wet = clamp(
    w.wet +
      // The ground drains at the pace of the town: a flood that lasted true days would be the end of a game.
      (kind === 'storm'
        ? 2.6 * k
        : kind === 'rain'
          ? 1.35 * k
          : kind === 'drizzle' || kind === 'hail'
            ? 0.2 * k
            : w.wet > 20 || !w.free
              ? -0.75
              : 0) +
      melt * 1.4,
  );
  // Hills laid bare send the rain down at once.
  const target = w.opts.floods ? clamp(((w.wet * runoff(w) - 80) / 13) * Math.min(1.4, w.opts.floods), 0, 2) : 0,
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
  snap(w);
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
/** Wind and falling branches bring overhead lines down; buried cables do not care. */
function snap(w: World) {
  const lines: number[] = [];
  for (let i = 0; i < CELLS; i++) if (w.net[i] & NETS.power.bit && !w.road[i] && !w.at[i]) lines.push(i);
  // The longer the network, the more likely a break.
  if (!lines.length || !w.rng.chance(Math.min(0.6, lines.length / 160))) return;
  const i = w.rng.pick(lines),
    c = w.owner[i] ? w.cities[w.owner[i] - 1] : cityNear(w, cx(i), cy(i));
  w.setNet(i, w.net[i] & ~NETS.power.bit);
  w.say(c.id, 'weather', `La tempête a couché un pylône près de ${c.name} : ligne coupée`, { x: cx(i), y: cy(i) });
}
export function lightning(w: World) {
  if (w.weather.kind !== 'storm' || !w.rng.chance(0.12)) return;
  const i = w.rng.int(0, CELLS - 1);
  w.fx.push({ k: 'bolt', x: cx(i), y: cy(i), r: 1 });
  const b = w.buildings.get(w.at[i]);
  if (b && w.rng.chance(0.25 * w.opts.fires)) ignite(w, b);
  else if (w.dry > 25 && w.rng.chance(0.2 * w.opts.fires) && igniteTree(w, i)) alarm(w, i);
}
export function quake(w: World, x = w.rng.int(20, MAP - 20), y = w.rng.int(20, MAP - 20), power = w.rng.range(0.5, 1)) {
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
    w.weather.kind === 'snow' || w.weather.kind === 'coldsnap'
      ? c.policies.includes('snowplows')
        ? 3
        : 9
      : w.weather.kind === 'fog'
        ? 4
        : wetSky(w)
          ? 2
          : 1;
  return 0.00009 * sky * w.opts.accidents * (knows(c, 'autonomous') ? 0.2 : 1);
}
/** The streets as the highway code sees them. */
export const streets = (w: World): Streets => ({
  road: w.road,
  surf: w.surf,
  ring: (i) => w.road[i] < HIGHWAY && !!w.cities[w.owner[i] - 1]?.policies.includes('roundabouts'),
  pop: (i) => (w.owner[i] ? w.cities[w.owner[i] - 1].pop : 100),
});
/** `rash`: the driver had no business going so fast. */
export function crash(w: World, a: Agent, c: City, i: number, rash = false) {
  w.wrecks.push({ i, until: w.tick + w.rng.int(3, 7) * TICKS_PER_HOUR });
  w.traffic[i] += 40;
  w.fx.push({ k: 'crash', x: cx(i), y: cy(i), r: 1 });
  const help =
    call(w, c, 'crash', { i, who: a }) && [...w.of(c.id, 'hospital'), ...w.of(c.id, 'clinic')].some((b) => ready(w, b));
  if (w.rng.chance(0.3)) a.car = false;
  const slippery = w.weather.kind === 'snow' ? ' sur la neige' : w.weather.kind === 'fog' ? ' dans le brouillard' : '';
  w.say(
    c.id,
    'city',
    `Accident de voiture${slippery} : ${w.name(a)} blessé·e${rash ? ', la vitesse est en cause' : ''}`,
    { x: cx(i), y: cy(i), who: a.id },
  );
  // An emergency service that arrives quickly saves lives.
  a.need.health = clamp(a.need.health - w.rng.range(15, 60) * (help ? 0.7 : 1), 3);
  remember(w, a, `Accident de la route${slippery}`, -24);
}
/** Snow ploughs patrol the avenues as soon as it snows. */
function plows(w: World) {
  if (w.weather.kind !== 'snow' && w.snowpack < 12) return;
  for (const c of w.cities) {
    // One for a village, half a dozen for a city.
    const fleet = 1 + Math.min(5, Math.floor(c.pop / 200));
    if (!c.policies.includes('snowplows') || w.crews.filter((k) => k.city === c.id && k.k === 'plow').length >= fleet)
      continue;
    const hall = w.of(c.id, 'hall')[0],
      goal = w.rng.pick([...w.of(c.id, 'res'), ...w.of(c.id, 'com'), ...w.of(c.id, 'ski')]);
    const path = hall && goal && hall.road >= 0 && goal.road >= 0 ? w.roads.path(hall.road, goal.road) : null;
    if (path) send(w, 'plow', c.id, hall, hall.road, goal.road, path);
  }
}

/** Old pipes give way now and then. A well-kept network almost never does. */
function gasLeaks(w: World) {
  for (const c of w.cities) {
    if (!c.gas[0] || c.gas[1] < 10) continue;
    const kept = [...w.of(c.id, 'gasworks'), ...w.of(c.id, 'biogas')].some((b) => b.mode === 1 || b.fund === 2),
      p = 0.0016 * Math.min(2, c.gas[1] / 150) * (kept ? 0.25 : 1) * w.opts.fires * trouble(w);
    if (!w.rng.chance(p)) continue;
    const l = w.of(c.id, 'res').filter((b) => b.on);
    if (!l.length) continue;
    const b = w.rng.pick(l);
    w.fx.push({ k: 'boom', x: b.x + 0.5, y: b.y + 0.5, r: 1.6 });
    w.say(c.id, 'city', `Explosion de gaz à ${c.name} : les pompiers sont en route`, { x: b.x, y: b.y, big: true });
    b.hp = Math.max(8, b.hp - 45);
    ignite(w, b);
    for (const id of b.res) {
      const a = w.agents.get(id);
      if (a && a.at === b.id) harm(w, a, w.rng.range(10, 45), 'Une explosion de gaz a soufflé l’immeuble', 'explosion');
    }
  }
}

export function hazardsTick(w: World) {
  callsTick(w);
  crewsTick(w);
  if (w.weather.kind === 'storm') lightning(w);
  if (w.wrecks.length) w.wrecks = w.wrecks.filter((k) => k.until > w.tick);
  const smart = w.flames.size > 0 && w.cities.some((c) => knows(c, 'sentinel'));
  if (w.tick % (smart ? TICKS_PER_HOUR / 2 : TICKS_PER_HOUR) === 0) dispatch(w);
}
export { alarm, douse, firesHourly, ignite, igniteTree };
export function hazardsHourly(w: World) {
  firesHourly(w);
  callsHourly(w);
  roundsHourly(w);
  floodHourly(w);
  plows(w);
}
export function hazardsDaily(w: World) {
  gasLeaks(w);
  if (w.day > 30 && w.rng.chance(0.0017 * w.opts.quakes * trouble(w))) quake(w);
}
