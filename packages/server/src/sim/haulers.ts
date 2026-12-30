/**
 * Transport companies: lorries, goods trains, cargo ships and freight planes that belong to somebody. They add their own
 * room to the convoys of the town, deliver its shops, and trade between neighbours: what one has too much of leaves by
 * day for the one who lacks it. Private ones are founded, grow and go bankrupt by themselves; the town hall may run its own.
 */
import {
  BUILDINGS,
  bodyFor,
  bodyOf,
  HAUL_HUES,
  HAUL_KINDS,
  HAULERS,
  type HaulerDTO,
  type HaulKind,
  type HaulOrder,
  haulerOf,
  isLorry,
  isTruck,
  lorryOf,
  MAX_HAULERS,
  RESALE,
  RESOURCE_KEYS,
  RESOURCES,
  type Resource,
  ROAD_CAPACITY,
  ROAD_TIME,
  runCost,
  TICKS_PER_HOUR,
  type TripDTO,
  WEIGHT,
  YARD,
} from '@mandat/shared';
import { cutOff, freight, priceNow, sellAbroad } from './economy.ts';
import { remember } from './people.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import { RoadNet } from './roads.ts';
import { embargoed } from './treaties.ts';
import { atWar } from './war.ts';
import { storage } from './works.ts';
import type { Agent, Building, City, World } from './world.ts';

/** A company as it is saved: what everybody sees, its founder (0: the town hall or outside investors) and its bad days. */
export interface Hauler extends Omit<HaulerDTO, 'at'> {
  who: number;
  red: number;
  /** Where each lorry is and what it does next: a game loaded again goes on from there. */
  rounds: Round[];
}
/** Where a lorry is between two trips. */
interface Round {
  leg: 0 | 1 | 2;
  until: number;
  at: number;
  /** Cell it stands on when it is out of the map. */
  out: number;
  k: Resource;
}
const TAX = 0.18;

export const haulersOf = (w: World, c: City) => w.haulers.filter((h) => h.city === c.id);
const works = (w: World, b: Building | undefined) => !!b && !b.dead && b.on && b.ready <= w.tick;
const baseOf = (w: World, h: Hauler) => w.buildings.get(h.base);
/** Buildings of a town a company of this kind may start from: those nobody else uses come first. */
export function bases(w: World, c: City, k: HaulKind): Building[] {
  const used = new Set(w.haulers.map((h) => h.base));
  return HAULERS[k].base
    .flatMap((t) => w.of(c.id, t))
    .filter((b) => works(w, b) && b.road >= 0 && b.look !== YARD)
    .sort((a, b) => +used.has(a.id) - +used.has(b.id));
}
const plural = (h: Hauler) => `${h.n} ${h.n > 1 ? HAULERS[h.k].many : HAULERS[h.k].one}`;

// --- Life of a company -------------------------------------------------------------------------------
function found(w: World, c: City, k: HaulKind, base: Building, name: string, own: boolean, who = 0): Hauler {
  const taken = new Set(haulersOf(w, c).map((h) => h.hue)),
    free = HAUL_HUES.map((_, i) => i).filter((i) => !taken.has(i)),
    h: Hauler = {
      id: 1 + w.haulers.reduce((m, q) => Math.max(m, q.id), 0),
      city: c.id,
      k,
      name,
      hue: w.rng.pick(free.length ? free : [0]),
      base: base.id,
      n: 1,
      own,
      order: null,
      moved: 0,
      cash: 0,
      fund: own ? 0 : HAULERS[k].price * 0.5,
      note: 'Première journée',
      who,
      red: 0,
      rounds: [],
    };
  w.haulers.push(h);
  w.hauls++;
  return h;
}
function close(w: World, h: Hauler) {
  w.haulers = w.haulers.filter((q) => q !== h);
  w.hauls++;
  for (const i of [...w.trips.keys()])
    if (isLorry(i) && Math.floor(i / 16) === Math.floor(lorryOf(h.id, 0) / 16)) w.trips.delete(i);
}
const TOWNISH: Record<HaulKind, string> = {
  road: 'Régie routière',
  rail: 'Fret municipal',
  sea: 'Compagnie du port',
  air: 'Fret aérien',
};
/** Orders of the town hall. */
export function haul(
  w: World,
  c: City,
  q: { do: 'open' | 'fleet' | 'order' | 'close'; kind?: HaulKind; id?: number; n?: number; order?: HaulOrder | null },
): Result {
  if (q.do === 'open') {
    if (!q.kind) return no('Quel transport ?');
    const d = HAULERS[q.kind];
    if (haulersOf(w, c).length >= MAX_HAULERS) return no(`Déjà ${MAX_HAULERS} compagnies ici`);
    if (haulersOf(w, c).some((h) => h.own && h.k === q.kind)) return no('La ville en possède déjà une');
    const base = bases(w, c, q.kind)[0];
    if (!base) return no(`Il faut ${d.where} en service`);
    if (c.money < d.price) return no(`Il faut ${d.price.toLocaleString('fr-FR')} €`);
    c.money -= d.price;
    const h = found(w, c, q.kind, base, `${TOWNISH[q.kind]} de ${c.name}`, true);
    w.say(c.id, 'economy', `${c.name} crée sa compagnie : ${h.name}`, { x: base.x, y: base.y });
    return ok(`${h.name} : ${d.first}`, d.price);
  }
  const h = w.haulers.find((e) => e.id === q.id && e.city === c.id);
  if (!h) return no('Compagnie introuvable');
  if (!h.own) return no('Cette entreprise n’appartient pas à la ville');
  const d = HAULERS[h.k];
  if (q.do === 'close') {
    const back = Math.round(h.n * d.price * RESALE);
    c.money += back;
    close(w, h);
    return ok(`${h.name} fermée, véhicules revendus ${back.toLocaleString('fr-FR')} €`);
  }
  if (q.do === 'order') {
    if (q.order && q.order.to >= 0 && (q.order.to === c.id || !w.cities[q.order.to]?.founded))
      return no('Destination inconnue');
    h.order = q.order ?? null;
    return ok(
      h.order
        ? `${RESOURCES[h.order.k].name} vers ${h.order.to < 0 ? 'le reste du monde' : w.cities[h.order.to].name}`
        : 'La compagnie choisit elle-même ses chargements',
    );
  }
  const n = clamp(Math.round(q.n ?? h.n), 1, d.most),
    more = n - h.n,
    cost = more > 0 ? more * d.price : 0;
  if (!more) return no('Rien à changer');
  if (c.money < cost) return no(`Il faut ${cost.toLocaleString('fr-FR')} €`);
  c.money -= more > 0 ? cost : more * d.price * RESALE;
  h.n = n;
  w.hauls++;
  return ok(`${h.name} : ${plural(h)}`, cost);
}

// --- Trade between towns ------------------------------------------------------------------------------
/** Can this company reach that town at all? */
function reaches(w: World, h: Hauler, to: City): boolean {
  const c = w.cities[h.city];
  if (!to.founded || atWar(w, c.id, to.id) || embargoed(w, c.id, to.id) || cutOff(w, c) || cutOff(w, to)) return false;
  if (h.k === 'road') return true;
  if (h.k === 'rail')
    return (
      w.lines.some(
        (l) => l.k === 'freight' && l.on && [l.a, l.b].includes(c.id) && (l.b < 0 || [l.a, l.b].includes(to.id)),
      ) && w.of(to.id, 'station').some((b) => b.on)
    );
  return HAULERS[h.k].base.some((t) => w.of(to.id, t).some((b) => b.on));
}
/** What `c` can spare of a resource, and what `o` is short of. */
const spare = (w: World, c: City, k: Resource) =>
    c.rules[k] === 'keep' ? 0 : Math.max(0, c.stock[k] - storage(w, c) * 0.3),
  wants = (w: World, o: City, k: Resource) => Math.max(0, storage(w, o) * 0.28 - o.stock[k]);
/** Uranium and weapons do not travel in an ordinary lorry without an order. */
const TOUCHY: Resource[] = ['uranium', 'weapons'];
/** One day of trade: loads as much as `room` allows for the best neighbour. Returns the weight moved. */
function trade(w: World, h: Hauler, room: number): { moved: number; text: string } {
  const c = w.cities[h.city];
  if (h.order?.to === -1) {
    const k = h.order.k,
      n = Math.min(spare(w, c, k), room / WEIGHT[k]);
    if (n < 1 || cutOff(w, c)) return { moved: 0, text: `Attend un chargement : ${RESOURCES[k].name.toLowerCase()}` };
    // Its own vehicles: the room was already counted in the convoys of the town.
    const sold = sellAbroad(w, c, k, n);
    return { moved: sold * WEIGHT[k], text: `${Math.round(sold)} ${RESOURCES[k].name.toLowerCase()} à l’export` };
  }
  let best: { k: Resource; o: City; n: number; v: number } | null = null;
  for (const o of w.cities) {
    if (o === c || (h.order && h.order.to !== o.id) || !reaches(w, h, o)) continue;
    for (const k of h.order ? [h.order.k] : RESOURCE_KEYS) {
      if (!h.order && TOUCHY.includes(k)) continue;
      const price = priceNow(w, k) * 0.94,
        n = Math.min(spare(w, c, k), wants(w, o, k), room / WEIGHT[k], Math.max(0, o.money * 0.08) / price),
        v = n * price;
      if (n >= 1 && (!best || v > best.v)) best = { k, o, n, v };
    }
  }
  if (!best) return { moved: 0, text: h.order ? 'Rien à livrer là-bas aujourd’hui' : '' };
  const { k, o, n, v } = best;
  c.stock[k] -= n;
  o.stock[k] += n;
  c.trade.exports += v;
  o.trade.imports += v;
  // Those who trade every day end up on good terms.
  for (const [a, b] of [
    [c, o],
    [o, c],
  ])
    a.relations[b.id] = clamp((a.relations[b.id] ?? 50) + 0.08);
  return { moved: n * WEIGHT[k], text: `${Math.round(n)} ${RESOURCES[k].name.toLowerCase()} pour ${o.name}` };
}
/** Boxes, crates and pallets for the shops of the town. */
const parcels = (w: World, c: City) =>
  c.pop * 0.11 + (w.of(c.id, 'com').length + w.of(c.id, 'ind').length + w.of(c.id, 'off').length * 0.6) * 1.1;

export function haulersDaily(w: World) {
  for (const h of [...w.haulers]) {
    const c = w.cities[h.city],
      d = HAULERS[h.k];
    let base = baseOf(w, h);
    if (!c.founded) {
      close(w, h);
      continue;
    }
    if (!works(w, base) || base!.city !== c.id) {
      // Its home closed or burnt down: it moves, or waits.
      const next = bases(w, c, h.k)[0];
      if (next) {
        base = next;
        h.base = next.id;
        w.hauls++;
      }
    }
    const can = works(w, base) ? h.n * d.room * w.opts.transport : 0,
      rivals = w.haulers.filter((q) => q.city === c.id && q.k === 'road').reduce((s, q) => s + q.n, 0),
      shops = h.k === 'road' ? Math.min(can, (parcels(w, c) * h.n) / Math.max(1, rivals)) : 0,
      { moved, text } = can ? trade(w, h, h.order ? can : can - shops) : { moved: 0, text: 'Base hors service' },
      // Its part of what the town sent beyond the map.
      all = freight(w, c) || 1,
      share = h.order ? 0 : Math.min(Math.max(0, can - shops - moved), (c.hauled * h.n * d.room) / all),
      carried = Math.min(can, moved + shops * (h.order ? 0 : 1) + share);
    h.moved = Math.round(carried);
    h.cash = Math.round(carried * d.rate - runCost(h.k, h.n, can ? carried / can : 0)) + 0;
    h.note =
      text ||
      (carried > 1
        ? h.k === 'road'
          ? 'Commerces et ateliers de la ville'
          : 'Exportations de la ville'
        : 'Aucun chargement');
    if (h.own) continue;
    // Private: tax to the town, a living for the founder, the rest in the till.
    const tax = Math.max(0, h.cash) * TAX,
      boss = w.agents.get(h.who),
      pay = boss && h.cash > 0 ? h.cash * 0.2 : 0;
    c.leases += tax;
    if (boss) boss.money += pay;
    h.fund += h.cash - tax - pay;
    h.red = h.cash < 0 ? h.red + 1 : 0;
    if (h.fund > d.price * 1.2 && carried > can * 0.85 && h.n < d.most) {
      h.fund -= d.price;
      h.n++;
      w.hauls++;
    } else if (h.fund < 0 || h.red > 12) {
      h.n--;
      h.red = 0;
      h.fund += d.price * RESALE;
      w.hauls++;
      if (h.n < 1) {
        close(w, h);
        w.say(c.id, 'economy', `${h.name} dépose le bilan : plus assez de chargements`);
        if (boss) remember(w, boss, 'J’ai dû vendre mon dernier véhicule', -14);
      }
    }
  }
  for (const c of w.cities) if (c.founded) venture(w, c);
}
/** Somebody sees goods waiting on the pavement, and buys a lorry. */
function venture(w: World, c: City) {
  const mine = haulersOf(w, c),
    r = w.rng;
  if (c.pop < 90 || mine.length >= Math.min(MAX_HAULERS - 1, 1 + Math.floor(c.pop / 220)) || !r.chance(0.06)) return;
  const busy = (k: HaulKind) => {
      const l = mine.filter((h) => h.k === k);
      return !l.length || l.reduce((s, h) => s + h.moved, 0) > l.reduce((s, h) => s + h.n, 0) * HAULERS[k].room * 0.85;
    },
    l = HAUL_KINDS.filter(
      (k) =>
        busy(k) &&
        bases(w, c, k).length &&
        // Nobody buys a ship to carry the crates of a village.
        (k === 'road' ? parcels(w, c) > 14 : c.hauled > HAULERS[k].room * 0.6),
    );
  if (!l.length) return;
  const k = r.pick(l);
  let boss: Agent | undefined;
  if (k === 'road')
    for (const a of w.people(c.id)) {
      const age = w.age(a);
      if (age < 24 || age > 60 || a.jail || a.money < 900 || w.haulers.some((h) => h.who === a.id)) continue;
      if (!boss || a.tr.amb + a.money / 200 > boss.tr.amb + boss.money / 200) boss = a;
    }
  if (k === 'road' && !boss) return;
  const base = bases(w, c, k)[0],
    name = boss
      ? `${r.pick(['Transports', 'Messageries', 'Fret', 'Camions'])} ${boss.last}`
      : `${r.pick({ road: ['Route'], rail: ['Rail', 'Wagons'], sea: ['Armement', 'Lignes maritimes'], air: ['Ailes', 'Cargo'] }[k])} ${r.pick(['du Nord', 'de l’Ouest', 'Atlantique', 'Méridien', 'des Trois Vallées', 'Horizon'])}`;
  if (boss) {
    boss.money -= 700;
    remember(w, boss, 'Mon premier camion, avec mon nom sur la portière', 16);
  }
  found(w, c, k, base, name, false, boss?.id ?? 0);
  w.say(c.id, 'economy', `${name} ouvre à ${c.name} : ${HAULERS[k].first}`, { x: base.x, y: base.y });
}

// --- Lorries on the road --------------------------------------------------------------------------------
const MAKERS = [
    'ind',
    'farm',
    'mine',
    'quarry',
    'depot',
    'steelworks',
    'refinery',
    'chipworks',
    'carworks',
    'sawmill',
  ].filter((t) => t in BUILDINGS) as (keyof typeof BUILDINGS)[],
  BUYERS = ['com', 'market', 'ind', 'depot', 'hospital', 'school'] as const;
/** Every hour: lorries whose round goes on set off again, by day. They are the same ones from one day to the next. */
export function lorriesHourly(w: World) {
  const hour = Math.floor((w.tick / TICKS_PER_HOUR) % 24);
  for (const h of w.haulers) {
    if (h.k !== 'road') continue;
    h.rounds.length = Math.min(h.rounds.length, h.n);
    const base = baseOf(w, h),
      c = w.cities[h.city];
    for (let n = 0; n < h.n; n++) {
      const i = lorryOf(h.id, n),
        r = (h.rounds[n] ??= { leg: 0, until: 0, at: h.base, out: -1, k: 'goods' as Resource });
      if (r.until > w.tick) continue;
      w.trips.delete(i);
      // Unloaded in town, with the afternoon ahead: straight to the next load. Empty kilometres earn nothing.
      const on = r.leg === 2 && r.out < 0 && hour < 16 && h.moved > 0 && w.rng.chance(0.75);
      if (on) r.leg = 0;
      if (!works(w, base) || (r.leg === 0 && !on && (hour < 6 || hour > 17 || !h.moved || !w.rng.chance(0.55))))
        continue;
      const from = r.out >= 0 ? r.out : (w.buildings.get(r.at)?.road ?? base!.road);
      let to: Building | undefined,
        goal = -1;
      // Back from another town: what was bought there comes along, more often than not.
      const back = r.leg === 2 && r.out >= 0 && w.rng.chance(0.65);
      if (r.leg === 0) {
        // A tanker is not sent for planks: something the town makes and this lorry can take.
        const fits = RESOURCE_KEYS.filter((k) => !TOUCHY.includes(k) && bodyFor(k) === bodyOf(i, h.order)),
          made = fits.filter((k) => c.made[k] > 0);
        r.k = h.order?.k ?? w.rng.pick(made.length ? made : fits);
        to = pickOf(w, c, MAKERS, r.at);
      } else if (r.leg === 1 && w.rng.chance(h.order || h.note.includes('pour ') ? 0.7 : 0.3))
        goal = w.roads.exitFor(from);
      else if (r.leg === 1) to = pickOf(w, c, BUYERS, r.at);
      else to = base;
      if (to) goal = to.road;
      const way = goal >= 0 && goal !== from ? w.roads.drive(from, goal, i % 8) : null;
      if (!way || way.length < 2) {
        r.leg = r.leg === 2 ? 0 : ((r.leg + 1) as 1 | 2);
        r.at = h.base;
        r.out = -1;
        continue;
      }
      let time = 0,
        jam = 0;
      for (const q of way) {
        if (q >= w.road.length) {
          time += 0.75;
          continue;
        }
        time += ROAD_TIME[w.road[q]];
        jam += w.traffic[q] / ROAD_CAPACITY[w.road[q]];
        w.traffic[q] += 1.8;
      }
      const t: TripDTO = {
        i,
        m: 5,
        p: RoadNet.corners(way),
        s: w.tick,
        d: Math.max(2, Math.round((time / 8) * (1 + Math.min(1.6, jam / way.length)))),
        c: c.id,
        ...(r.out < 0 && { f: r.at }),
        ...(to && { t: to.id }),
        // Empty on the way to the load and on the way home.
        ...((r.leg === 1 || back) && { k: r.k }),
      };
      w.trips.set(i, t);
      w.newTrips.push(t);
      r.until = w.tick + t.d + w.rng.int(3, 8);
      r.at = to?.id ?? h.base;
      r.out = to ? -1 : goal;
      r.leg = r.leg === 2 ? 0 : ((r.leg + 1) as 1 | 2);
    }
  }
  for (const i of [...w.trips.keys()])
    if (isLorry(i) && !isTruck(i)) {
      const h = w.haulers.find((q) => q.id === haulerOf(i));
      if (!h || i >= lorryOf(h.id, h.n)) w.trips.delete(i);
    }
}
function pickOf(w: World, c: City, types: readonly (keyof typeof BUILDINGS)[], not: number): Building | undefined {
  const l = types.flatMap((t) => w.of(c.id, t)).filter((b) => b.on && b.road >= 0 && b.id !== not);
  return l.length ? w.rng.pick(l) : undefined;
}
/** Result of the companies of the town hall yesterday. */
export const ownResult = (w: World, c: City) => haulersOf(w, c).reduce((s, h) => s + (h.own ? h.cash : 0), 0);
export const haulersDTO = (w: World): HaulerDTO[] =>
  w.haulers.map(({ who: _, red: __, rounds, ...h }) => ({
    ...h,
    fund: Math.round(h.fund),
    at:
      h.k === 'road'
        ? Array.from({ length: h.n }, (_, n) => (rounds[n] ? (rounds[n].out < 0 ? rounds[n].at : 0) : h.base))
        : [],
  }));
