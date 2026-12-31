/**
 * Second lives. A ruin is not the end of a house: someone with savings and patience buys it, its owner comes back with
 * money, or the town hall steps in. How long the works take, and what they cost, depend on how far gone it is.
 */
import { BUILDINGS, LOFT } from '@mandat/shared';
import { apply } from './commands.ts';
import { buildingPrice, buy } from './estate.ts';
import { decay, rescuePrice } from './evolve.ts';
import { household, mark, remember, setHome } from './people.ts';
import { no, ok, type Result } from './result.ts';
import { spend } from './till.ts';
import { restore } from './works.ts';
import type { Agent, Building, City, World } from './world.ts';

/** The town pays for the works itself. A home without an owner becomes social housing. */
export function rescue(w: World, c: City, b: Building): Result {
  const cost = rescuePrice(b);
  if (b.fire) return no('Éteignez d’abord l’incendie');
  if (c.money < cost) return no(`Il manque ${Math.round(cost - c.money).toLocaleString('fr-FR')} €`);
  c.money -= cost;
  restore(w, b);
  if (b.type === 'res' && !b.listed && !w.agents.has(b.owner)) {
    b.owner = 0;
    b.q = 0;
  }
  return ok('La ville sauve ce bâtiment de la ruine', cost);
}
/** Somebody who would rather have old walls than new ones: savings, patience, and no house yet. */
function restorer(w: World, c: City, price: number): Agent | null {
  let best: Agent | null = null,
    top = 0;
  for (const a of w.people(c.id)) {
    if (a.money < price * 1.15 || a.owns.length || a.way || a.jail || a.id === c.boss) continue;
    const age = w.age(a),
      taste = a.tr.con + a.tr.amb * 0.5;
    if (age < 24 || age > 66 || taste < 70 || taste <= top) continue;
    top = taste;
    best = a;
  }
  return best;
}
/** Ruins of one town: at most one of them finds a taker each day, and most wait for years. */
function takers(w: World, c: City, ruins: Building[]) {
  const r = w.rng;
  // The owner first: a house is not always left for good.
  for (const b of ruins) {
    const o = w.agents.get(b.owner);
    if (!o || o.city !== c.id || o.way || o.jail) continue;
    const works = rescuePrice(b);
    if (o.money < works * 1.4 || !r.chance(0.04)) continue;
    spend(w, o, works);
    restore(w, b);
    remember(w, o, 'A sauvé sa vieille maison de la ruine', 14);
    return;
  }
  if (!r.chance(0.04)) return;
  // An old workshop makes a fine loft, unless the town already has more homes than people.
  const homes = ruins.filter(
    (b) => b.lv === 1 && !b.listed && b.hp > 25 && (b.type === 'res' || (b.type === 'ind' && c.demand[0] > -40)),
  );
  if (!homes.length) return;
  const b = homes.reduce((p, q) =>
      w.value[w.cellOf(q)] - decay(q) * 30 > w.value[w.cellOf(p)] - decay(p) * 30 ? q : p,
    ),
    price = buildingPrice(w, b),
    works = rescuePrice(b),
    a = restorer(w, c, price + works);
  if (!a) return;
  buy(w, a, b, price);
  spend(w, a, works);
  const loft = b.type === 'ind';
  if (loft) {
    b.type = 'res';
    b.look = LOFT;
    b.q = 2;
    b.ask = 0;
    w.zone[w.cellOf(b)] = 1;
  }
  b.q = Math.max(1, b.q);
  c.realty.sales++;
  restore(w, b);
  mark(w, a, loft ? 'A fait un loft d’un vieil atelier' : 'A racheté une ruine pour lui rendre vie');
  remember(w, a, loft ? 'Un atelier abandonné, et mille idées' : 'Une ruine à retaper, enfin à soi', 18);
  if (r.chance(0.5))
    w.say(
      c.id,
      'city',
      `${w.name(a)} ${loft ? 'transforme un atelier abandonné en loft' : 'rachète une maison en ruine et se met au travail'}`,
      { who: a.id, x: b.x, y: b.y },
    );
}
/** A mayor who governs alone: what can still be saved is saved when homes are short, the rest is pulled down. */
function programme(w: World, c: City, ruins: Building[]) {
  if (!w.rng.chance(0.12)) return;
  const worst = ruins.reduce((p, q) => (decay(q) > decay(p) ? q : p)),
    best = ruins.reduce((p, q) => (decay(q) < decay(p) ? q : p)),
    zoned = ['res', 'com', 'ind', 'off'].indexOf(best.type),
    wanted = zoned < 0 || c.demand[zoned] > 8;
  if (wanted && decay(best) < 0.75 && c.money > 2500 + rescuePrice(best) * 2)
    apply(w, c, { k: 'improve', id: best.id, do: 'repair' });
  else if (decay(worst) > (wanted ? 0.8 : 0.55) && c.money > 1500 && !w.agents.has(worst.owner) && !worst.listed)
    apply(w, c, { k: 'bulldoze', only: 'building', x0: worst.x, y0: worst.y, x1: worst.x, y1: worst.y });
}
/** Those who had a house built or saved go and live there on the day it opens. */
function moveIn(w: World, b: Building) {
  const a = w.agents.get(b.owner);
  if (!a || a.city !== b.city || a.way || a.jail || a.home === b.id) return;
  if (a.owns.includes(a.home)) return;
  const fam = household(w, a);
  if (fam.length > w.cap(b)) return;
  for (const f of fam) setHome(w, f, b);
  remember(w, a, 'Première nuit entre ses propres murs', 14);
}
export function renewalDaily(w: World) {
  const ruins = new Map<number, Building[]>();
  for (const b of w.buildings.values()) {
    if (b.type === 'cabin' || BUILDINGS[b.type].size > 3) continue;
    if (b.dead) {
      const l = ruins.get(b.city);
      if (l) l.push(b);
      else ruins.set(b.city, [b]);
    } else if (b.type === 'res' && b.lv === 1 && b.owner && !b.res.length && b.on && b.ready <= w.tick) moveIn(w, b);
  }
  for (const [i, l] of ruins) {
    const c = w.cities[i];
    if (!c?.founded) continue;
    takers(w, c, l);
    const left = l.filter((b) => b.dead);
    if (!c.player && left.length) programme(w, c, left);
  }
}
