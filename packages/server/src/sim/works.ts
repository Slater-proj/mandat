/** What buildings do: construction sites, running modes, raw materials, waste, and dereliction. */

import {
  ASH,
  BUILDINGS,
  craftLevel,
  cx,
  cy,
  depth,
  emptyStock,
  FUNDS,
  idx,
  inMap,
  MODES,
  type Mode,
  marvelOf,
  PRACTICE,
  RESOURCES,
  type Resource,
  STORAGE,
  STORAGE_DEPOT,
  taken,
  thrift,
  YARD,
} from '@mandat/shared';
import { light } from './atom.ts';
import { shoreDay } from './beach.ts';
import { appetite, coalOf } from './bunkers.ts';
import { dig, industryDaily, surplus } from './economy.ts';
import { decay, upkeepOf, vigour } from './evolve.ts';
import { finishFelling, LOGS, markTrees } from './forestry.ts';
import { collapse } from './hazards.ts';
import { raid } from './hunting.ts';
import { visits } from './marvels.ts';
import { market, sale } from './needs.ts';
import { takings } from './outings.ts';
import { remember } from './people.ts';
import { knows } from './progress.ts';
import { clamp } from './rng.ts';
import { begin } from './sites.ts';
import { resortDay } from './ski.ts';
import { outside } from './sky.ts';
import { hands } from './strikes.ts';
import { speciesAt } from './terrain.ts';
import { outlookDay, trailDay } from './trails.ts';
import { stops } from './transport.ts';
import { loadsOf } from './trucks.ts';
import { type Building, type City, siteTicks, type World } from './world.ts';

const PLAIN: Mode = { name: '', desc: '' };
export const modeOf = (b: Building): Mode => MODES[b.type]?.[b.mode] ?? PLAIN;
/** Overall efficiency of a building: its mode, its funding and its staff. */
export function efficiency(w: World, b: Building): number {
  const seats = w.jobsOf(b),
    n = hands(w, b),
    // With nobody at the counter there is no service at all, however well it is funded.
    staff = seats ? (0.45 + 0.55 * Math.min(1, n / seats)) * (b.work.length ? 0.3 + (0.7 * n) / b.work.length : 1) : 1;
  return staff * (modeOf(b).effect ?? 1) * FUNDS[b.fund].effect * vigour(b);
}
export const runningCost = (b: Building, c?: City) =>
  BUILDINGS[b.type].upkeep *
  (c && PRACTICE[b.type] ? thrift(craftLevel(c.crafts[PRACTICE[b.type]!])) : 1) *
  (modeOf(b).cost ?? 1) *
  FUNDS[b.fund].cost *
  upkeepOf(b) *
  (b.shut ? 0.1 : 1);
export const underConstruction = (w: World, b: Building) => b.ready > w.tick;
// --- Market -----------------------------------------------------------------
/** Share of the market price borne by, or paid to, the city. Citizens and companies handle the rest. */
const SHARE: Partial<Record<Resource, { imports: number; exports: number }>> = {
  food: { imports: 0.3, exports: 0.75 },
  wood: { imports: 1.3, exports: 0.75 },
  stone: { imports: 1.3, exports: 0.75 },
  goods: { imports: 0, exports: 0.12 },
};
const SOLD = Object.fromEntries(Object.entries(SHARE).map(([k, v]) => [k, v.exports])) as Partial<
  Record<Resource, number>
>;
export const storage = (w: World, c: City) => STORAGE + w.of(c.id, 'depot').filter((b) => b.on).length * STORAGE_DEPOT;
export function produce(c: City, k: Resource, n: number) {
  c.stock[k] += n;
  c.made[k] += n;
}
/** Uses a resource. What is missing is imported at once, so that nothing is ever stuck for lack of a warehouse. */
export function consume(w: World, c: City, k: Resource, n: number, billed = true) {
  const own = Math.min(n, c.stock[k]);
  c.stock[k] -= own;
  c.used[k] += n;
  if (billed) c.trade.imports += (n - own) * RESOURCES[k].price * w.prices[k] * (SHARE[k]?.imports ?? 1);
}
// --- Production ---------------------------------------------------------------
/** Season and weather decide how much an open field gives. */
const HARVEST = [0.45, 1, 1.25, 1.3],
  /** A winter of the sky may last years for the town: barns and greenhouses even it out. */
  harvest = (w: World) => HARVEST[w.cal.season];
/** Number of grown trees around a sawmill. */
export function grownTrees(w: World, x: number, y: number, r: number) {
  const l: number[] = [];
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++)
      if (inMap(x + dx, y + dy) && w.tree[idx(x + dx, y + dy)] === 3) l.push(idx(x + dx, y + dy));
  return l;
}
/** Digs the hill little by little around a mine or quarry. */
function scar(w: World, b: Building, p: number) {
  if (!w.rng.chance(p)) return;
  const x = b.x + w.rng.int(-2, 3),
    y = b.y + w.rng.int(-2, 3);
  if (!inMap(x, y)) return;
  const i = idx(x, y);
  if (w.at[i] || w.road[i] || w.height[i] <= 5) return;
  w.height[i]--;
  w.tree[i] = 0;
  w.touch(i);
}
/** One day of work for every producer of the city. Returns the income of special modes. */
export function productionDaily(w: World, c: City): number {
  c.made = emptyStock();
  c.used = emptyStock();
  let income = 0,
    handled = 0;
  finishFelling(w, c);
  const r = w.rng,
    list = [...w.buildings.values()].filter((b) => b.city === c.id && !b.dead);
  const pull = market(w, c);
  for (const b of list) {
    b.out = '';
    if (!b.on) continue;
    const m = modeOf(b),
      n = hands(w, b),
      k = (m.effect ?? 1) * FUNDS[b.fund].effect;
    if (m.income) income += m.income * n;
    const sight = marvelOf(b.type);
    if (sight) {
      const d = visits(w, c, b, sight, n, k);
      income += d.income;
      b.out = d.out;
      continue;
    }
    const give = (res: Resource, v: number) => {
      const q = Math.round(v);
      produce(c, res, q);
      b.out = `${q} ${RESOURCES[res].name.toLowerCase()}`;
    };
    switch (b.type) {
      case 'farm': {
        const sky =
          { heatwave: 0.6, hail: 0.55, coldsnap: 0.7, rain: 1.1, drizzle: 1.1 }[w.weather.kind as string] ?? 1;
        const eaten = raid(w, b),
          crop =
            n *
            21 *
            k *
            (knows(c, 'soil') ? 1.25 : 1) *
            harvest(w) *
            sky *
            light(w) *
            (1 - w.fallout[w.cellOf(b)] / 255);
        give('food', crop * (1 - eaten));
        c.nature.now.crops += Math.round(crop * eaten);
        if (eaten > 0.05) b.out += `, ${Math.round(eaten * 100)} % mangés par les bêtes`;
        break;
      }
      case 'vfarm':
        give('food', n * 34 * k);
        break;
      case 'port':
        // Dirty rivers empty the nets.
        give('food', n * 6 * k * (0.35 + c.river * 0.0065));
        break;
      case 'mine':
        dig(w, c, b, n * k);
        scar(w, b, 0.06 * k);
        if (r.chance(0.0025 * k * (b.mode === 1 ? 3 : 1))) mineAccident(w, c, b);
        break;
      case 'quarry':
        dig(w, c, b, n * k);
        scar(w, b, 0.08 * k);
        break;
      case 'well':
      case 'rig':
        dig(w, c, b, n * k);
        if (r.chance(b.type === 'rig' ? 0.0012 * (b.mode === 1 ? 4 : 1) : 0.0005)) spill(w, c, b);
        break;
      case 'coal': {
        // Paid for lorry by lorry, as it comes: see `coalHourly` in trucks.ts.
        const days = coalOf(b) / appetite(b);
        b.out =
          days < 0.05 ? 'Plus de charbon' : `Du charbon pour ${days < 1.95 ? 'un jour' : `${Math.round(days)} jours`}`;
        break;
      }
      case 'lumber': {
        // Marked now, felled one by one until the evening (see forestry.ts).
        const cut = markTrees(w, c, b, (n * 4.5 * FUNDS[b.fund].effect) / LOGS);
        c.made.wood += cut * LOGS;
        b.out = cut ? `${cut * LOGS} bois` : 'Plus aucun arbre adulte à couper à portée';
        break;
      }
      case 'ind': {
        // A builders' yard makes nothing: its people are out on the sites.
        if (b.look === YARD) break;
        const q = n * 2 * (knows(c, 'robotics') ? 1.5 : 1) * (1 + 0.08 * depth(c.tech.done, 'work')),
          local = Math.min(q / 2, c.stock.ore);
        // Workshops pay for the iron they take from the town's yard, and find the rest themselves.
        c.trade.local += local * RESOURCES.ore.price * w.prices.ore * 0.75;
        consume(w, c, 'ore', q / 2, false);
        give('goods', q);
        break;
      }
      case 'com': {
        const q = sale(w, c, b, pull);
        consume(w, c, 'goods', q);
        b.cash += q * 0.8; // local supply is cheaper: better margins
        b.out = `${Math.round(q)} marchandises vendues`;
        break;
      }
      case 'dump':
        handled += 58 * n * k;
        b.out = `${Math.round(58 * n * k)} sacs traités`;
        if (b.mode === 2) produce(c, 'goods', n * 0.5);
        break;
      case 'recycler':
        handled += 88 * n * k;
        produce(c, 'goods', n * 1.5 * k);
        b.out = `${Math.round(88 * n * k)} sacs traités`;
        break;
      case 'biogas':
        handled += 34 * n * k;
        b.out = `${Math.round(34 * n * k)} sacs changés en gaz`;
        break;
      case 'sewer':
        b.out = `Eaux usées de ${Math.round(500 * efficiency(w, b))} habitants traitées`;
        break;
      case 'station':
      case 'intl':
      case 'airport': {
        const l = w.lines.filter((q) => stops(q).includes(b.id) && q.on);
        b.out = l.length
          ? `${l.reduce((v, q) => v + (q.k === 'freight' ? 0 : q.load), 0)} voyageurs, ${l.length} ligne${l.length > 1 ? 's' : ''}`
          : 'Aucune ligne : reliez-la à une autre ville';
        break;
      }
      case 'riviera': {
        const d = shoreDay(w, c, n, k);
        income += d.income;
        b.out = d.out;
        break;
      }
      case 'ski': {
        const d = resortDay(w, c, b, n, k);
        income += d.income;
        b.out = d.out;
        break;
      }
      case 'lookout': {
        const d = outlookDay(w, c, b, n, k);
        income += d.income + takings(b);
        b.out = d.out;
        break;
      }
      case 'trail': {
        const d = trailDay(w, c, b, k);
        income += d.income;
        b.out = d.out;
        break;
      }
      // Tickets: the region comes on fine days, as long as a road leads here.
      case 'museum':
      case 'zoo':
      case 'fair': {
        const sky = b.type === 'museum' ? 1 : clamp(outside(w, c, 30), 0.1, 1),
          far = c.linked ? w.cities.reduce((s, q) => s + (q.id === c.id ? 0 : q.pop), 0) * 0.25 : 0,
          seen = Math.round((c.pop * 0.12 + far * 0.12) * sky * k * Math.min(1, n / 6));
        income += seen * (b.type === 'fair' ? 3.2 : 2.2);
        b.out = `${seen} visiteurs${sky < 0.5 ? ', le temps n’aide pas' : ''}`;
        break;
      }
      // Where people really came and paid, one by one.
      case 'cinema':
      case 'bowling':
      case 'arcade':
      case 'gym':
      case 'range':
      case 'pitch':
      case 'mall':
      case 'pool':
        income += takings(b);
        break;
      case 'univ':
        b.out = `${Math.round(n * 1.4 * k)} points de recherche`;
        break;
    }
  }
  industryDaily(w, c);
  // Food: a covered market halves what is wasted.
  consume(w, c, 'food', c.pop * (w.of(c.id, 'market').some((b) => b.on) ? 1 : 1.12));
  // Waste: collected, or piling up on the pavements.
  const bags = c.pop * (c.policies.includes('recycling') ? 0.75 : 1) + c.employed * 0.2;
  c.handled = Math.round(handled);
  c.waste = Math.max(0, c.waste * 0.9 + bags - handled);
  // Surplus is sold as the mayor asked.
  surplus(w, c, SOLD);
  return income;
}
/** Bags of rubbish per citizen: above 1.5, everybody notices. */
export const filth = (c: City) => (c.pop > 60 ? clamp(c.waste / c.pop - 1.5, 0, 8) : 0);

/** Oil where it should not be: the river pays, then the fish, then the mayor. */
function spill(w: World, c: City, b: Building) {
  b.hp = Math.max(15, b.hp - 45);
  c.river = Math.max(4, c.river - (b.type === 'rig' ? 34 : 14));
  c.boost -= 3;
  w.fx.push({ k: 'boom', x: b.x + b.n / 2, y: b.y + b.n / 2, r: 1.4 });
  w.say(c.id, 'city', b.type === 'rig' ? `Marée noire au large de ${c.name}` : `Fuite de pétrole près de ${c.name}`, {
    x: b.x,
    y: b.y,
    big: true,
  });
}
function mineAccident(w: World, c: City, b: Building) {
  const hurt = b.work.map((id) => w.agents.get(id)!).filter((a) => a && w.rng.chance(0.4));
  for (const a of hurt) {
    a.need.health = clamp(a.need.health - w.rng.range(15, 55), 2);
    remember(w, a, 'Coup de grisou au fond de la mine', -26);
  }
  b.hp = Math.max(20, b.hp - 30);
  w.fx.push({ k: 'collapse', x: b.x + b.n / 2, y: b.y + b.n / 2, r: b.n / 2 });
  w.say(c.id, 'city', `Coup de grisou à la mine : ${hurt.length} blessés`, { x: b.x, y: b.y, big: true });
}

// --- Dereliction ----------------------------------------------------------------
/** Closes a building for good: it stays there, and nature slowly takes over. */
export function abandon(w: World, b: Building) {
  if (b.dead || b.type === 'hall') return;
  w.evict(b);
  b.dead = Math.max(1, w.day);
  b.on = false;
  b.site = undefined;
  b.why = 'Abandonné';
  w.bVersion++;
  w.dirtyBuildings.add(b.id);
}
/** Someone moves back in. The works take up what is left of the walls: the worse their state, the longer they last. */
export function restore(w: World, b: Building) {
  b.site = undefined;
  b.ready = w.tick + Math.round(siteTicks(b) * (0.35 + decay(b) * 0.6));
  b.dead = 0;
  b.wild = 0;
  b.wear = 0;
  b.hp = 100;
  b.cash = 0;
  b.why = 'En chantier';
  // A listed building is saved as it was, age included.
  if (!b.listed) b.born = w.day;
  w.bVersion++;
  w.dirtyBuildings.add(b.id);
  begin(w, b, 'fix');
}
/** Empty homes are abandoned, derelict buildings are overgrown and finally fall down. */
/**
 * Rubble is cleared by the town, faster with rescue teams, and not at all under fire. Where nobody comes, moss, then
 * brambles, then young trees cover it, until nothing shows that there was ever a wall.
 */
function clearRubble(w: World, lush: number) {
  for (const q of [...w.ruins]) {
    const i = idx(q.x + (q.n >> 1), q.y + (q.n >> 1)),
      c = w.owner[i] ? w.cities[w.owner[i] - 1] : undefined;
    q.w = Math.min(100, q.w + w.rng.range(0.9, 2.1) * lush);
    if (q.w >= 100) {
      const f = w.footprint(q.x, q.y, q.n);
      w.clearRuin(q.i);
      reclaim(w, f);
      continue;
    }
    // A house that nature brought down belongs to nature; far from towns, everything does.
    if (!c || q.cart || q.w - (w.day - q.day) * 2.2 > 20) continue;
    if (w.wars.some((k) => k.a === c.id || k.b === c.id)) continue;
    const cost = 90 * q.n * q.n,
      days = (4 + q.n * 2) * (w.of(c.id, 'rescue').some((b) => b.on) ? 0.5 : 1);
    if (w.day - q.day < days || (c.money < cost && !w.rng.chance(0.03))) continue;
    c.money -= Math.min(cost, Math.max(0, c.money));
    // Lorries take it away, a load at a time (see trucks.ts).
    q.cart = q.loads = loadsOf(q);
  }
}
/** Young trees of the species that belong there. */
function reclaim(w: World, cells: number[]) {
  for (const i of cells) {
    if (!isWildGround(w, i)) continue;
    w.zone[i] = 0;
    w.flora[i] = speciesAt(w.height, cx(i), cy(i));
    w.tree[i] = w.rng.chance(0.75) ? w.rng.int(1, 2) : 0;
    w.touch(i);
  }
}
export function derelictDaily(w: World) {
  const r = w.rng,
    lush = [0.2, 1.5, 1.2, 0.8][w.cal.season] * w.opts.vegetation;
  clearRubble(w, lush);
  for (const b of [...w.buildings.values()]) {
    if (!b.dead) {
      if (b.keep) continue;
      const empty = (b.type === 'res' || b.type === 'cabin') && !b.res.length && w.day - b.born > 30;
      if (empty && r.chance(b.type === 'cabin' ? 0.05 : 0.001 + (b.wear / 100) ** 2 * 0.05 + (b.on ? 0 : 0.03)))
        abandon(w, b);
      continue;
    }
    const before = b.wild;
    b.wild = Math.min(100, b.wild + r.range(0.4, 1.4) * lush);
    if (b.wild > 45) b.hp -= r.range(0, 0.9);
    if (Math.floor(b.wild / 8) !== Math.floor(before / 8)) w.dirtyBuildings.add(b.id);
    if (b.hp <= 0 || (b.wild >= 100 && r.chance(0.04))) {
      collapse(w, b, 'la nature a eu raison des murs', false);
    }
  }
}
/** Ground that can carry wild plants. */
export const isWildGround = (w: World, i: number) =>
  !w.road[i] &&
  !w.rail[i] &&
  !taken(w.span[i]) &&
  !w.at[i] &&
  !w.wall[i] &&
  !w.isWater(i) &&
  !(w.burn[i] && w.burn[i] < ASH);
export const spot = (i: number) => ({ x: cx(i), y: cy(i) });
