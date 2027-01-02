/** God mode: the classic city builder. Same commands as a mayor, without money, borders, neighbours or voters. */
import {
  type BType,
  BUILDINGS,
  type Command,
  cx,
  cy,
  HIGHWAY,
  idx,
  inMap,
  MAP,
  type Power,
  type Weather,
} from '@mandat/shared';
import { apply, no, ok, type Result } from './commands.ts';
import { addHerd } from './fauna.ts';
import { cityNear, crash, douse, ignite, igniteTree, quake } from './hazards.ts';
import { conjure } from './legends.ts';
import { impose } from './nature.ts';
import { clamp } from './rng.ts';
import { speciesAt } from './terrain.ts';
import { isWildGround } from './works.ts';
import type { City, Player, World } from './world.ts';
import { fall } from './wrath.ts';

const ALLOWED = new Set<Command['k']>([
  'road',
  'rail',
  'exit',
  'net',
  'brush',
  'earth',
  'undo',
  'redo',
  'zone',
  'build',
  'bulldoze',
  'tree',
  'wall',
  'mend',
  'remain',
  'mains',
  'roadworks',
  'forest',
  'wild',
  'duty',
  'dispatch',
  'plu',
  'tax',
  'policy',
  'school',
  'tech',
  'lab',
  'tune',
  'annex',
]);
const BORDERLESS = new Set<Command['k']>(['road', 'rail', 'exit', 'net', 'bulldoze', 'brush', 'earth', 'undo', 'redo']);
/** Runs a mayor's command with divine privileges on the city closest to the cursor. */
export function godApply(w: World, home: City, cmd: Command, p?: Player): Result {
  if (!ALLOWED.has(cmd.k)) return no('Sans effet en mode dieu');
  let c = home;
  const cells: number[] = [];
  if ('x0' in cmd) {
    c = cityNear(w, cmd.x0, cmd.y0);
    const x0 = Math.min(cmd.x0, cmd.x1),
      y0 = Math.min(cmd.y0, cmd.y1),
      x1 = Math.max(cmd.x0, cmd.x1),
      y1 = Math.max(cmd.y0, cmd.y1);
    if ((x1 - x0 + 1) * (y1 - y0 + 1) <= 1600)
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) cells.push(idx(x, y));
  } else if (cmd.k === 'build') {
    c = cityNear(w, cmd.x, cmd.y);
    const n = BUILDINGS[cmd.type as BType]?.size ?? 1;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) if (inMap(cmd.x + x, cmd.y + y)) cells.push(idx(cmd.x + x, cmd.y + y));
  } else if (cmd.k === 'brush' || cmd.k === 'earth') {
    c = cityNear(w, cmd.x, cmd.y);
  } else if (cmd.k === 'tune') {
    const b = w.buildings.get(cmd.id);
    if (b) c = w.cities[b.city];
  }
  if (!c?.founded) return no('Aucune ville ici');
  // Free land joins the city on the way, except for works that need no owner.
  if (!BORDERLESS.has(cmd.k))
    for (const i of cells)
      if (!w.owner[i]) {
        w.owner[i] = c.id + 1;
        w.touch(i);
      }
  const money = c.money,
    secret = c.secret,
    dirt = c.dirt,
    soil = c.soil;
  c.money = 1e9;
  w.divine = true;
  const res = cmd.k === 'annex' ? ok('Terres rattachées') : apply(w, c, cmd, p);
  w.divine = false;
  Object.assign(c, { money, secret, dirt, soil });
  return { ...res, cost: 0 };
}
const SKIES: Partial<Record<Power, Weather>> = { sun: 'clear', rain: 'rain', snow: 'snow', storm: 'storm' };
export function miracle(w: World, power: Power, x: number, y: number): Result {
  const c = cityNear(w, x, y),
    i = idx(x, y),
    sky = SKIES[power];
  if (sky) {
    impose(w, sky, 100);
    return ok('Le ciel obéit');
  }
  switch (power) {
    case 'forest':
      disc(x, y, 5, (j) => {
        if (!isWildGround(w, j) || w.zone[j] || w.rng.chance(0.3)) return;
        w.tree[j] = w.rng.int(1, 3);
        w.flora[j] = speciesAt(w.height, cx(j), cy(j));
        w.touch(j);
      });
      return ok('La forêt pousse d’un coup');
    case 'herd': {
      if (w.isWater(i)) return no('Pas sur l’eau');
      const k = w.rng.pick(['deer', 'rabbit', 'boar', 'fox', 'bear', 'wolf'] as const);
      addHerd(w, k, x, y);
      return ok('Ils regardent autour d’eux, un peu surpris');
    }
    case 'fire': {
      const b = w.buildings.get(w.at[i]);
      if (b) ignite(w, b);
      else if (!igniteTree(w, i)) return no('Rien à brûler ici');
      return ok('Le feu prend');
    }
    case 'bolt': {
      w.fx.push({ k: 'bolt', x, y, r: 1 });
      const b = w.buildings.get(w.at[i]);
      if (b) ignite(w, b);
      else igniteTree(w, i);
      return ok('Droit au but');
    }
    case 'quake':
      quake(w, x, y, 0.85);
      return ok('La terre gronde');
    case 'crash': {
      if (!w.road[i] || w.road[i] === HIGHWAY) return no('Il faut une rue');
      const near = [...w.people(c.id)].filter((a) => !a.jail && w.age(a) > 18);
      if (!near.length) return no('Personne au volant');
      crash(w, w.rng.pick(near), c, i);
      return ok('Tôle froissée');
    }
    case 'meteor':
      if (w.wrath) return no('Le ciel est déjà occupé');
      // The time to look up.
      fall(w, 14, undefined, { x: x + 0.5, y: y + 0.5 });
      return ok('Levez les yeux');
    case 'flood':
      w.wet = 100;
      w.flood = Math.min(2, w.flood + 0.7);
      impose(w, 'rain', 200);
      return ok('Les rivières gonflent');
    case 'calm':
      for (const j of [...w.flames]) douse(w, j);
      for (const b of w.buildings.values())
        if (b.fire || (b.hp < 100 && !b.dead)) {
          b.fire = 0;
          if (!b.dead) b.hp = 100;
          w.dirtyBuildings.add(b.id);
        }
      w.wet = 20;
      w.flood = 0;
      w.flooded.clear();
      return ok('Tout s’apaise');
    case 'legend':
      return conjure(w, '', x, y);
    case 'gold':
      c.money += 50000;
      return ok(`${c.name} n’en revient pas`);
    case 'joy':
      c.boost += 12;
      for (const a of w.people(c.id)) a.mood = clamp(a.mood + 20);
      return ok(`Un sourire flotte sur ${c.name}`);
  }
  return no('Pouvoir inconnu');
}
function disc(x: number, y: number, r: number, f: (i: number) => void) {
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++)
      if (x + dx >= 0 && x + dx < MAP && inMap(x + dx, y + dy) && Math.hypot(dx, dy) <= r) f(idx(x + dx, y + dy));
}
