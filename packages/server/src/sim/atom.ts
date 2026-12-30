/**
 * Atomic weapons. Rare, ruinous, and never without a price: ground poisoned for years, a sky that darkens for everybody,
 * a city nobody speaks to any more, and an automatic answer from whoever still has a warhead. The best use of the bomb
 * is not to use it: neighbours think twice before attacking a city that has one.
 */

import { ASH, ATOM, CELLS, cx, cy, idx, inMap, TOXIC } from '@mandat/shared';
import { d2, hurt, mid } from './battle.ts';
import { lost } from './beasts.ts';
import { die } from './city.ts';
import { no, ok, type Result } from './commands.ts';
import { abyss } from './crater.ts';
import { rel } from './crises.ts';
import { grudge } from './heritage.ts';
import { loseCars } from './hulks.ts';
import { has } from './levers.ts';
import { flown } from './orbit.ts';
import { remember } from './people.ts';
import { knows } from './progress.ts';
import { clamp } from './rng.ts';
import { atWar } from './war.ts';
import type { City, World } from './world.ts';

const silos = (w: World, c: City) => w.of(c.id, 'silo').filter((b) => b.on);
export function forge(w: World, c: City): Result {
  if (!w.opts.atom) return no('Les armes atomiques sont interdites dans ce monde');
  if (has(c, 'peace') && !w.divine) return no('Votre charte l’interdit : « Ville de paix »');
  const l = silos(w, c);
  if (!l.length) return no('Il faut un silo en service');
  if (c.forge) return no(`Une ogive est déjà en fabrication, encore ${c.forge} jours`);
  if (c.heads >= l.length * ATOM.hold) return no('Vos silos sont pleins');
  if (c.stock.uranium < ATOM.uranium) return no(`Il faut ${ATOM.uranium} unités d’uranium en stock`);
  if (c.money < ATOM.cost) return no(`Il faut ${ATOM.cost.toLocaleString('fr-FR')} €`);
  c.money -= ATOM.cost;
  c.stock.uranium -= ATOM.uranium;
  c.forge = ATOM.days;
  return { ...ok('L’enrichissement commence'), cost: ATOM.cost };
}
/** Giving the bomb up is a gesture the whole region remembers. */
export function disarm(w: World, c: City): Result {
  if (!c.heads && !c.forge) return no('Aucune ogive à démanteler');
  const n = c.heads;
  c.heads = 0;
  c.forge = 0;
  c.pariah = Math.max(0, c.pariah - 60 * n);
  for (const o of w.cities) if (o.founded && o !== c) rel(w, c, o.id, 5 + n * 4);
  w.say(c.id, 'region', `${c.name} démantèle son arsenal atomique, la région respire`, { big: true });
  return ok('Arsenal démantelé');
}
export function launch(w: World, c: City, x: number, y: number): Result {
  if (!w.opts.atom) return no('Les armes atomiques sont interdites dans ce monde');
  const k = atWar(w, c.id);
  if (!k) return no('Vous n’êtes pas en guerre');
  if (!c.heads) return no('Aucune ogive prête');
  const S = silos(w, c)[0];
  if (!S) return no('Aucun silo en service');
  const foe = w.cities[k.a === c.id ? k.b : k.a];
  if (w.owner[idx(x, y)] !== foe.id + 1) return no('La cible doit être en territoire ennemi');
  shoot(w, c, foe, x, y);
  return ok('Missile parti. Rien ne le rappellera.');
}
function shoot(w: World, c: City, foe: City, x: number, y: number) {
  const m = mid(silos(w, c)[0]);
  c.heads--;
  w.salvos.push({
    id: w.id(),
    from: c.id,
    x: m.x,
    y: m.y,
    X: x + 0.5,
    Y: y + 0.5,
    t: w.tick,
    at: w.tick + ATOM.flight,
  });
  // No radius: a missile, which the client draws from the list of salvos.
  w.fx.push({ k: 'launch', x: m.x, y: m.y, r: 0 });
  foe.alert = Math.max(foe.alert, w.tick + ATOM.flight + 6);
  w.say(foe.id, 'war', `Alerte atomique : un missile parti de ${c.name} vole vers ${foe.name}. Aux abris !`, {
    big: true,
    x,
    y,
  });
  // The dead man's hand: whoever can answer does, before the impact.
  if (foe.answer && foe.heads && silos(w, foe).length && !w.salvos.some((s) => s.from === foe.id))
    shoot(w, foe, c, c.x + 1, c.y + 1);
}
/** Odds of stopping one missile above a city. */
export function shieldOf(w: World, c: City): number {
  const n = w.of(c.id, 'sam').filter((b) => b.on).length;
  return n ? Math.min(0.88, n * 0.17 * (knows(c, 'shield') ? 1.8 : 1) + (flown(c, 'watch') ? 0.25 : 0)) : 0;
}
export function atomTick(w: World) {
  if (!w.salvos.length) return;
  for (const s of w.salvos.filter((q) => w.tick >= q.at)) {
    w.salvos = w.salvos.filter((q) => q !== s);
    const o = w.cities[w.owner[idx(Math.floor(s.X), Math.floor(s.Y))] - 1];
    if (o && w.rng.chance(shieldOf(w, o))) {
      w.fx.push({ k: 'down', x: s.X, y: s.Y, r: 3 });
      o.boost += 8;
      w.say(o.id, 'war', `Missile intercepté au-dessus de ${o.name}`, { big: true });
      // The intent is remembered, even without the crater.
      outrage(w, w.cities[s.from], o, 0.5);
    } else detonate(w, s.X, s.Y, s.from);
  }
}
function outrage(w: World, by: City, target: City | undefined, k: number) {
  by.pariah = Math.max(by.pariah, w.day + Math.round(ATOM.shame * k));
  by.boost -= 12 * k;
  if (target) grudge(w, target, by.id, 100, 'war');
  for (const o of w.cities) if (o.founded && o !== by) rel(w, by, o.id, -45 * k);
  w.treaties = w.treaties.filter((t) => (t.a !== by.id && t.b !== by.id) || t.kind === 'embargo');
  for (const id of by.allies) w.cities[id].allies = w.cities[id].allies.filter((q) => q !== by.id);
  by.allies = [];
  for (const a of w.people(by.id)) a.trust = clamp(a.trust - 14 * k);
  const p = w.players.find((q) => q.id === by.player);
  if (p) p.reputation = clamp(p.reputation - 35 * k);
}
export function detonate(w: World, x: number, y: number, by: number) {
  const X = Math.floor(x),
    Y = Math.floor(y),
    { core, reach } = ATOM,
    o = w.cities[w.owner[idx(X, Y)] - 1],
    before = w.agents.size;
  w.fx.push({ k: 'nuke', x, y, r: reach });
  // People first: they are where their building is, and the building will not wait.
  for (const a of [...w.agents.values()]) {
    const b = w.buildings.get(a.at) ?? w.buildings.get(a.home);
    if (!b) continue;
    const d = d2(mid(b), { x, y });
    if (d > reach) continue;
    const c = w.cities[a.city],
      safe = 1 - (c.shelter / 100) * 0.85;
    if (w.rng.chance((d < core ? 0.8 : 0.3 * (1 - (d - core) / (reach - core))) * safe)) die(w, c, a, 'feu nucléaire');
    else {
      a.need.health = clamp(a.need.health - w.rng.range(10, 60) * safe, 4);
      remember(w, a, 'A survécu au feu nucléaire', -60);
    }
  }
  for (const b of [...w.buildings.values()]) {
    const d = d2(mid(b), { x, y });
    if (d > reach || !w.buildings.has(b.id)) continue;
    loseCars(w, b, d < core ? 0.95 : 0.7 * (1 - (d - core) / (reach - core)), 'burnt');
    if (b.type === 'hall') b.hp = 8;
    else if (d < core) w.wreck(b, 'soufflé par la bombe');
    else {
      hurt(w, b, 130 * (1 - (d - core) / (reach - core)), by);
      if (w.buildings.has(b.id) && w.rng.chance(0.35)) b.fire = Math.max(1, b.fire);
    }
    w.dirtyBuildings.add(b.id);
  }
  for (const u of [...w.units.values()]) if (d2(u, { x, y }) < core + 2) w.units.delete(u.id);
  for (const h of [...w.herds])
    if (d2(h, { x, y }) < reach && h.m.length) {
      lost(w, h.k, 'fire', h.m.length);
      w.herds = w.herds.filter((q) => q !== h);
    }
  for (let b = -reach; b <= reach; b++)
    for (let a = -reach; a <= reach; a++) {
      const d = Math.hypot(a, b);
      if (d > reach || !inMap(X + a, Y + b)) continue;
      const i = idx(X + a, Y + b);
      if (w.isWater(i)) continue;
      if (w.tree[i] && w.rng.chance(1.3 - d / reach)) w.tree[i] = 0;
      if (!w.at[i] && !w.road[i]) {
        w.burn[i] = Math.min(200, ASH + Math.round(95 * (1 - d / (reach + 1))));
        w.flames.delete(i);
        w.heat.delete(i);
      }
      if (d < 7 && w.road[i] && w.owner[i] && d2({ x: X + a, y: Y + b }, w.cities[w.owner[i] - 1]) > 5) w.setRoad(i, 0);
      w.touch(i);
    }
  abyss(w, x, y);
  plume(w, x, y);
  w.dim = clamp(w.dim + 24);
  const dead = before - w.agents.size,
    c = w.cities[by];
  w.say(
    o?.id ?? by,
    'war',
    `Feu nucléaire sur ${o?.name ?? 'la région'} : ${dead.toLocaleString('fr-FR')} morts. Le ciel s’assombrit partout.`,
    { big: true, x: X, y: Y },
  );
  const k = o && c && atWar(w, c.id, o.id);
  if (k) k.dead[k.a === o.id ? 0 : 1] += dead;
  if (c) outrage(w, c, o, 1);
}
/** What falls back from the cloud: a stain on the spot, and a tail carried by the wind. */
export function plume(w: World, x: number, y: number) {
  const { wind, dir } = w.weather,
    long = 14 + wind * 26,
    ux = Math.cos(dir),
    uy = Math.sin(dir);
  for (let i = 0; i < CELLS; i++) {
    const a = cx(i) + 0.5 - x,
      b = cy(i) + 0.5 - y,
      along = a * ux + b * uy,
      side = Math.abs(b * ux - a * uy),
      round = 235 * (1 - Math.hypot(a, b) / 11),
      tail = along > 0 ? 170 * (1 - along / long) * (1 - side / (3 + along * 0.22)) : 0,
      v = Math.max(round, along < long && side < 3 + along * 0.22 ? tail : 0);
    if (v < 8 || v <= w.fallout[i]) continue;
    w.fallout[i] = Math.min(250, v);
    w.touch(i);
  }
}
/** Light left by the dust high up, 0.45 to 1. */
export const light = (w: World) => 1 - w.dim * 0.0055;
export function atomDaily(w: World) {
  if (w.dim > 0) w.dim = Math.max(0, w.dim - 0.14);
  for (const c of w.cities) {
    if (!c.founded || !c.forge || !silos(w, c).length || --c.forge) continue;
    c.heads++;
    w.say(c.id, 'region', `${c.name} possède ${c.heads > 1 ? `${c.heads} ogives atomiques` : 'l’arme atomique'}`, {
      big: true,
    });
    for (const o of w.cities) if (o.founded && o !== c) rel(w, c, o.id, c.allies.includes(o.id) ? -2 : -8);
  }
  let hot = false;
  const crews = w.cities.map((c) => c.founded && w.of(c.id, 'rescue').some((b) => b.on));
  for (let i = 0; i < CELLS; i++) {
    const v = w.fallout[i];
    if (!v) continue;
    hot = true;
    const n = Math.max(0, v - (w.owner[i] && crews[w.owner[i] - 1] ? 3 : 1));
    w.fallout[i] = n;
    // The map only hears about visible steps.
    if (v >> 4 !== n >> 4 || !n) w.touch(i);
  }
  if (!hot) return;
  for (const a of [...w.agents.values()]) {
    const b = w.buildings.get(a.home),
      v = b ? w.fallout[w.cellOf(b)] : 0;
    if (v <= TOXIC) continue;
    a.need.health = clamp(a.need.health - v / 34);
    if (a.need.health < 3 && w.rng.chance(0.3)) die(w, w.cities[a.city], a, 'irradiation');
  }
}
/** Would this mayor cross the line? Only a hard regime with its back to the wall. */
export function despair(w: World, c: City, edge: number, security: number) {
  if (!c.heads || !w.opts.atom || edge > -18 || c.rule < 55 || security < 10) return;
  const k = atWar(w, c.id);
  if (!k) return;
  const foe = w.cities[k.a === c.id ? k.b : k.a];
  // Fear of the answer, and the memory of the last time, hold most hands back.
  const odds = 0.1 * w.opts.atom * (foe.heads ? 0.25 : 1) * (w.dim > 0 ? 0.3 : 1) * (1 - c.witness * 0.6);
  if (w.rng.chance(odds)) launch(w, c, foe.x + 1, foe.y + 1);
}
