/**
 * Life of a building after its opening: wear, repairs, extensions, new equipment. Owners look after what is theirs,
 * the town hall after the rest; what nobody looks after works less and less well.
 */

import {
  BUILDINGS,
  CAR_PARKS,
  EXT,
  eraName,
  GEN,
  genOf,
  isGreen,
  isMarvel,
  MAX_EXT,
  STEEL,
  TICKS_PER_HOUR,
  type Work,
} from '@mandat/shared';
import { classOf } from './estate.ts';
import { patch, solidity } from './matter.ts';
import { remember } from './people.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import { begin, settle } from './sites.ts';
import type { Building, City, World } from './world.ts';
import { manor, spread } from './world.ts';

/** What age, size and equipment do to the output of a building. 1 for a new one. */
export const vigour = (b: Building) =>
  (1 + EXT.output * b.ext) * (1 + GEN.output * b.gen) * (1 - Math.max(0, b.wear - 20) * 0.005);
/** Same, on what it costs every day. */
export const upkeepOf = (b: Building) => (1 + EXT.upkeep * b.ext) * GEN.thrift ** b.gen * (1 + b.wear * 0.002);
/** How far gone a building is, 0 to 1. */
export const decay = (b: Building) => Math.max(b.wear, b.wild, 100 - b.hp) / 100;
/** What the eye can tell of its age: 0 like new, 4 falling to pieces. */
export const patina = (b: Building) => Math.min(4, Math.floor(b.wear / 20));
/** What building a home, a shop or a workshop costs its owner. */
const zoneCost = (b: Building) => 3200 * (manor(b) ? 1.5 : spread(b)) * b.lv ** 1.3 * (1 + b.q * 0.2);
/** Price of bringing a derelict building back to life. */
export function rescuePrice(b: Building): number {
  const def = BUILDINGS[b.type],
    whole = def.cat === 'zone' ? zoneCost(b) : def.cost * 0.7;
  return Math.round((whole * (0.15 + decay(b) * 0.85)) / 10) * 10;
}
const isPublic = (b: Building) => BUILDINGS[b.type].cat !== 'zone' && !b.keep;
/** Price of a piece of work, 0 when there is nothing to do. */
export function workPrice(c: City, b: Building, k: Work): number {
  if (b.dead) return 0;
  // Stone cutters and gilders: a listed house is repaired as it was, at the expense of the town.
  if (b.listed && k !== 'repair') return 0;
  if (!isPublic(b))
    return !b.listed || k !== 'repair' || (b.wear < 8 && b.hp > 96)
      ? 0
      : Math.round((zoneCost(b) * 1.25 * (b.wear * 0.0022 + (100 - b.hp) * 0.004)) / 10) * 10;
  const marvel = isMarvel(b.type),
    // Stone that has seen centuries asks for less than its price suggests.
    base = Math.max(900, BUILDINGS[b.type].cost * (marvel ? 0.3 : 1));
  // Nobody adds a wing to a pyramid, nor brings it up to date.
  if (marvel && k !== 'repair') return 0;
  // Nothing is built on a car park: a storey more is a multi-storey one.
  if (k === 'extend')
    return b.ext >= MAX_EXT || CAR_PARKS[b.type] ? 0 : Math.round((base * (0.45 + b.ext * 0.15)) / 10) * 10;
  if (k === 'renew') {
    const gap = genOf(c.tech.done) - b.gen;
    return gap > 0 ? Math.round((base * 0.18 * Math.min(4, gap)) / 10) * 10 : 0;
  }
  return b.wear < 8 && b.hp > 96 ? 0 : Math.round((base * (b.wear * 0.0022 + (100 - b.hp) * 0.004)) / 10) * 10;
}
/** A site inside the walls: the building closes for a while, then opens better. */
export function improve(w: World, c: City, b: Building | undefined, k: Work): Result {
  if (!b || b.city !== c.id || b.dead) return no('Ce bâtiment n’est pas à vous');
  if (b.listed && k !== 'repair') return no('Bâtiment classé : on le restaure, on ne le change pas');
  if (!isPublic(b) && !b.listed) return no('Ses propriétaires s’en chargent eux-mêmes');
  if (b.firm) return no('Une société dirige ce site : rachetez-le d’abord');
  settle(w, b);
  if (b.ready > w.tick || b.site) return no('Un chantier est déjà en cours');
  if (b.fire) return no('Éteignez d’abord l’incendie');
  const cost = workPrice(c, b, k);
  if (!cost)
    return no(
      k === 'extend'
        ? 'Il ne reste plus de place pour une aile'
        : k === 'renew'
          ? 'Déjà équipé à la pointe : la recherche ouvrira la suite'
          : 'Rien à rénover',
    );
  if (c.money < cost) return no(`Il manque ${Math.round(cost - c.money).toLocaleString('fr-FR')} €`);
  c.money -= cost;
  if (k === 'extend') b.ext++;
  if (k === 'renew') b.gen = genOf(c.tech.done);
  // Repairs last as long as the scaffolding: the wear goes with it.
  const shut = k !== 'repair' && b.type !== 'hall' && !w.divine;
  if (k !== 'extend' && (k === 'renew' || !begin(w, b, 'mend'))) {
    patch(w, b, b.hp < 75);
    b.wear = 0;
    b.hp = 100;
  }
  // Repairs are done around the staff; a new wing closes the place for a day or so.
  if (shut) {
    b.ready = w.tick + TICKS_PER_HOUR * (k === 'extend' ? 12 : 6) * Math.max(1, Math.round(b.n / 2));
    b.on = false;
    b.why = 'En chantier';
    begin(w, b, k === 'extend' ? 'wing' : 'gear');
  }
  w.dirtyBuildings.add(b.id);
  const what = BUILDINGS[b.type].name;
  return ok(
    k === 'extend'
      ? `${what} : une aile en plus`
      : k === 'renew'
        ? `${what} : ${eraName(b.gen)}`
        : `${what} : les travaux commencent`,
    cost,
  );
}
/** One night of rain, use and neglect; owners and developers at work. */
export function wearDaily(w: World) {
  for (const b of w.buildings.values()) {
    if (b.ready > w.tick) continue;
    const was = patina(b);
    // Without a roof that anybody mends, the rest follows.
    if (b.dead) b.wear = clamp(b.wear + 0.9);
    else age(w, b);
    if (patina(b) !== was) w.dirtyBuildings.add(b.id);
  }
}
function age(w: World, b: Building) {
  const r = w.rng;
  const c = w.cities[b.city];
  if (isPublic(b)) {
    // Money spent on staff and cleaning is money saved on roofs.
    b.wear = clamp(b.wear + ([0.75, 0.42, 0.2][b.fund] * (isGreen(b.type) ? 0.6 : 1)) / solidity(b));
    if (b.wear > 92 && r.chance(0.02)) {
      b.hp = Math.max(30, b.hp - 12);
      b.wear = 70;
      w.dirtyBuildings.add(b.id);
      w.say(b.city, 'city', `${BUILDINGS[b.type].name} : une partie du toit s’effondre, faute d’entretien`, {
        x: b.x,
        y: b.y,
      });
    }
    return;
  }
  if (b.type === 'cabin') return;
  // An empty home is neither heated nor aired.
  // The grant of a listed building pays for gutters and slates.
  b.wear = clamp(b.wear + ((b.type === 'res' && !b.res.length ? 0.8 : 0.35) * (b.listed ? 0.7 : 1)) / solidity(b));
  // Homes and shops: whoever has means repairs, then modernises, then adds a room.
  const lord = w.agents.get(b.owner) ?? w.agents.get(b.res[0]),
    rich = b.type === 'res' ? (lord ? classOf(w, lord) : 0) : b.cash > 300 ? 3 : b.cash > 0 ? 1 : 0;
  if (b.wear < 30 || b.site || !r.chance(0.006 + rich * 0.012)) return;
  const gen = genOf(c.tech.done);
  if (!begin(w, b, 'mend')) {
    patch(w, b, b.hp < 75);
    b.wear = 0;
    b.hp = Math.max(b.hp, 100);
  }
  const newer = !b.listed && gen > b.gen && (rich > 1 || r.chance(0.4));
  if (newer) b.gen = Math.min(gen, b.gen + 2);
  // New walls over the old ones, one house in three: a street changes slowly.
  if (!b.listed && c.matter > b.mat && r.chance(b.mat < STEEL ? 0.8 : 0.35))
    Object.assign(b, { mat: c.matter, rag: false });
  if (rich > 1 && !b.listed && b.ext < 2 && !CAR_PARKS[b.type] && r.chance(0.35)) b.ext++;
  if (lord && b.owner === lord.id) {
    lord.money -= 300 + rich * 250;
    remember(w, lord, newer ? 'A modernisé sa maison' : 'A refait la façade', 7);
  }
  w.dirtyBuildings.add(b.id);
}
/** What a careful mayor does with some spare money: mend first, then enlarge what is full, then modernise. */
export function maintain(w: World, c: City, reserve: number) {
  if (c.money < 1500 + reserve * 0.5) return;
  let best: [Building, Work, number] | null = null,
    top = 0;
  const try1 = (b: Building, k: Work, want: number) => {
    const p = workPrice(c, b, k);
    if (p && want > top && c.money > p * 1.5 + reserve * 0.6) {
      top = want;
      best = [b, k, p];
    }
  };
  for (const b of w.buildings.values()) {
    if (b.city !== c.id || !isPublic(b) || b.ready > w.tick || b.site || b.firm || b.shut) continue;
    if (b.wear > 45 || b.hp < 70) try1(b, 'repair', b.wear + (100 - b.hp));
    // Full to the last bed: whoever is caught walks out again.
    if (b.type === 'prison' && c.prisoners >= c.prisonCap * 0.95) try1(b, 'extend', 70);
    const cat = BUILDINGS[b.type].cat;
    if ((cat === 'services' || cat === 'order') && c.pop > 300 && b.ext < 2)
      try1(b, 'extend', 22 - b.ext * 8 + w.rng.range(0, 12));
    if (genOf(c.tech.done) - b.gen > 1) try1(b, 'renew', 26 + w.rng.range(0, 8));
  }
  if (best) improve(w, c, best[0], best[1]);
}
