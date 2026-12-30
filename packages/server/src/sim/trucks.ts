/**
 * Vehicles of the builders: mixers, tippers and flatbeds that bring what a site ordered, the van of the crew in the
 * morning and in the evening, and the tippers that carry rubble away. What they carry only counts once they are there.
 */
import {
  type BType,
  bulk,
  firmOfTruck,
  GUEST,
  idx,
  isTruck,
  type Resource,
  ROAD_CAPACITY,
  ROAD_TIME,
  SITE_DAY,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  type TripDTO,
  truckFor,
  truckOf,
  YARD_FLEET,
} from '@mandat/shared';
import { type Firm, firmOf, firmsOf } from './builders.ts';
import { BUNKER, burns, coalOf, stoke, TIP } from './bunkers.ts';
import { cutOff } from './economy.ts';
import { RoadNet } from './roads.ts';
import { type Due, phaseOf, type Site, unload } from './sites.ts';
import { consume, storage } from './works.ts';
import type { Building, City, Ruin, World } from './world.ts';

/** One outing of a vehicle. */
export interface Run {
  i: number;
  city: number;
  /** Site or heap of rubble it works for. */
  b: number;
  heap: boolean;
  /** It feeds the yard of a power plant, not a building site. */
  coal?: boolean;
  /** 0 to the load, 1 to the site, 2 away from it, 3 home from the tip. */
  leg: 0 | 1 | 2 | 3;
  /** Tick at which it moves on. */
  until: number;
  /** Load of the leg to the site: none for a crew. */
  k: Resource | '';
  n: number;
  /** Buildings where it loads, where it tips and where it sleeps. 0: beyond the map. */
  from: number;
  home: number;
  /** Cell it stands on. */
  at: number;
}
/** Vehicles of the region (numbered after the towns) that a town may have on its roads at once, by kind. */
const GUESTS = 12;

/** Lorries one site takes at a time: one unloads, the next one is on its way. */
const AT_ONCE = 2;
/** Does the town already have all the loads on its roads that its streets can take? The next ones leave an hour later. */
function crammed(w: World, c: City, b: Building): boolean {
  let here = 0,
    all = 0;
  for (const r of w.runs) {
    if (r.city !== c.id || r.heap || !r.k || r.leg > 1) continue;
    all++;
    if (r.b === b.id) here++;
  }
  return here >= AT_ONCE || all >= 5 + c.pop / 30;
}

const works = (w: World, id: number) => {
  const b = w.buildings.get(id);
  return b && !b.dead && b.road >= 0 ? b : undefined;
};
const free = (w: World, i: number) => !w.runs.some((r) => r.i === i);
/** A vehicle of this kind: one of the firm, otherwise one of the region. 0 when every one is out. */
function pick(w: World, c: City, f: Firm | undefined, kind: number): number {
  const base = f && works(w, f.base);
  if (f && base)
    for (let s = 0; s < f.n; s++) {
      const i = truckOf(f.id, s * YARD_FLEET.length + kind);
      if (free(w, i)) return i;
    }
  for (let s = 0; s < GUESTS; s++) {
    const i = truckOf(GUEST + c.id, s * YARD_FLEET.length + kind);
    if (free(w, i)) return i;
  }
  return 0;
}
const edge = (w: World, cell: number) => w.roads.exitFor(cell);
/** Sets off. Returns how long it takes, 0 when there is no way. */
function drive(w: World, r: Run, goal: number, to: number, f: number, k: Resource | ''): number {
  if (goal < 0 || r.at < 0) return 0;
  if (goal === r.at) return 1;
  const way = w.roads.drive(r.at, goal, r.i % 8);
  if (!way || way.length < 2) return 0;
  let time = 0,
    jam = 0;
  for (const q of way) {
    if (q >= w.road.length) {
      time += 0.75;
      continue;
    }
    time += ROAD_TIME[w.road[q]];
    jam += w.traffic[q] / ROAD_CAPACITY[w.road[q]];
    w.traffic[q] += 1.4;
  }
  const t: TripDTO = {
    i: r.i,
    m: 5,
    p: RoadNet.corners(way),
    s: w.tick,
    d: Math.max(2, Math.round((time / 8) * (1 + Math.min(1.6, jam / way.length)))),
    c: r.city,
    ...(f && { f }),
    ...(to && { t: to }),
    ...(k && { k }),
  };
  w.trips.set(r.i, t);
  w.newTrips.push(t);
  r.at = goal;
  return t.d;
}
/** Where goods of the world arrive: the port or the station when there is one, the edge of the map otherwise. */
const gate = (w: World, c: City, b: Building) => nearest(w, c, b, ['port', 'station']);
function nearest(w: World, c: City, b: Building, types: BType[]): Building | undefined {
  const l = types.flatMap((t) => w.of(c.id, t)).filter((q) => q.on && q.road >= 0);
  return l.length
    ? l.reduce((p, q) => (Math.hypot(q.x - b.x, q.y - b.y) < Math.hypot(p.x - b.x, p.y - b.y) ? q : p))
    : undefined;
}
/** Sends for one delivery. Returns the number of the lorry, 0 when it must do without, -1 when none is free yet. */
export function send(w: World, c: City, b: Building, s: Site, q: Due): number {
  if (b.road < 0) return 0;
  if (crammed(w, c, b)) return -1;
  const f = firmOf(w, s.firm),
    source = q.from ? works(w, q.from) : gate(w, c, b),
    i = pick(w, c, f, truckFor(q.k, phaseOf(s)));
  if (!i) return -1;
  const own = !isGuest(i),
    home = own ? f!.base : 0,
    out = edge(w, b.road),
    r: Run = {
      i,
      city: c.id,
      b: b.id,
      heap: false,
      leg: source ? 0 : 1,
      until: 0,
      k: q.k,
      n: q.n,
      from: source?.id ?? 0,
      home,
      // From the world, it is already loaded when it appears.
      at: source && own ? w.buildings.get(home)!.road : source && out < 0 ? source.road : out,
    },
    d = source ? drive(w, r, source.road, source.id, home, '') : drive(w, r, b.road, b.id, 0, q.k);
  if (!d) return 0;
  r.until = w.tick + d + (source ? 2 : 0);
  w.runs.push(r);
  return i;
}
const isGuest = (i: number) => firmOfTruck(i) >= GUEST;
/** The van of the crew, at the start of the day. */
function crewOut(w: World, c: City, b: Building, s: Site) {
  if (b.road < 0) return;
  const f = firmOf(w, s.firm),
    i = pick(w, c, f, 0);
  if (!i) return;
  const home = isGuest(i) ? 0 : f!.base,
    r: Run = {
      i,
      city: c.id,
      b: b.id,
      heap: false,
      leg: 1,
      until: 0,
      k: '',
      n: 0,
      from: 0,
      home,
      at: home ? w.buildings.get(home)!.road : edge(w, b.road),
    },
    d = drive(w, r, b.road, b.id, home, '');
  if (!d) return;
  // It waits on the kerb until the crew is done.
  const over = w.tick - (w.tick % TICKS_PER_DAY) + (SITE_DAY[1] - 1) * TICKS_PER_HOUR;
  r.until = Math.max(w.tick + d + 2, over + (r.i % 5));
  w.runs.push(r);
}
/** Every tick: those that have arrived unload, load or go home. */
export function runsTick(w: World) {
  if (!w.runs.length) return;
  let gone = false;
  for (const r of w.runs) {
    if (r.until > w.tick) continue;
    if (!onward(w, r)) {
      r.until = -1;
      gone = true;
      // Back from beyond the map, or without a road any more: nobody sees it leave.
      if (!r.home || w.trips.get(r.i)?.t !== r.home) w.trips.delete(r.i);
    }
  }
  if (gone) w.runs = w.runs.filter((r) => r.until >= 0);
}
/** The next leg. False once the outing is over. */
function onward(w: World, r: Run): boolean {
  if (r.coal && r.leg < 2) return feed(w, r);
  const b = r.heap ? undefined : w.buildings.get(r.b);
  if (r.leg === 0) {
    // The site is finished, or fell down, before the load was ready.
    if (!b?.site || b.road < 0) return leave(w, r, r.from);
    const d = drive(w, r, b.road, b.id, r.from, r.k);
    if (!d) {
      if (r.k) unload(w, r.b, r.i, r.k as Due['k'], r.n);
      return leave(w, r, r.from);
    }
    r.leg = 1;
    r.until = w.tick + d + 1;
    return true;
  }
  if (r.leg === 1) {
    if (r.heap) return tip(w, r);
    if (r.k) unload(w, r.b, r.i, r.k as Due['k'], r.n);
    return leave(w, r, r.b);
  }
  if (r.leg === 2 && r.heap) {
    const at = r.from;
    r.leg = 3;
    return home(w, r, at);
  }
  return false;
}
function leave(w: World, r: Run, from: number): boolean {
  r.leg = 2;
  r.heap = false;
  return home(w, r, from);
}
function home(w: World, r: Run, from: number): boolean {
  const base = r.home ? works(w, r.home) : undefined,
    d = drive(w, r, base ? base.road : edge(w, r.at), base?.id ?? 0, w.buildings.has(from) ? from : 0, '');
  if (!d) return false;
  r.until = w.tick + d + 2;
  return true;
}

// --- Coal ----------------------------------------------------------------------------------------------
/** Lorries on their way to one plant at a time. */
const CONVOY = 2;
/** By day, a plant whose yard has room for a load sends for one: the mine or the depot of the town, the port, the world. */
export function coalHourly(w: World, hour: number) {
  if (hour < 5 || hour > 20) return;
  for (const b of w.buildings.values()) {
    if (!burns(b) || !b.on) continue;
    const c = w.cities[b.city],
      due = w.runs.filter((r) => r.coal && r.b === b.id && r.leg < 2).length;
    if (due >= CONVOY || coalOf(b) + (due + 1) * TIP > BUNKER) continue;
    const own = c.stock.coal >= TIP,
      out = edge(w, b.road);
    if (!own && cutOff(w, c)) continue;
    const source = own ? (nearest(w, c, b, ['mine', 'depot']) ?? gate(w, c, b)) : gate(w, c, b),
      i = pick(w, c, undefined, 2);
    if (!i) continue;
    const r: Run = {
        i,
        city: c.id,
        b: b.id,
        heap: false,
        coal: true,
        leg: source ? 0 : 1,
        until: 0,
        k: 'coal',
        n: TIP,
        from: source?.id ?? 0,
        home: 0,
        at: source && out < 0 ? source.road : out,
      },
      d = source ? drive(w, r, source.road, source.id, 0, '') : drive(w, r, b.road, b.id, 0, 'coal');
    // Nowhere for a lorry to come from: carried by whatever way the town lives by.
    if (!d) {
      tipCoal(w, b, TIP);
      continue;
    }
    r.until = w.tick + d + (source ? 2 : 1);
    w.runs.push(r);
  }
}
function tipCoal(w: World, b: Building, n: number) {
  consume(w, w.cities[b.city], 'coal', n);
  stoke(b, n);
}
function feed(w: World, r: Run): boolean {
  const b = works(w, r.b);
  if (!b || !burns(b)) return leave(w, r, r.leg ? 0 : r.from);
  if (r.leg === 1) {
    tipCoal(w, b, r.n);
    return leave(w, r, r.b);
  }
  const d = drive(w, r, b.road, b.id, r.from, r.k);
  // The street is cut: it turns back with its load.
  if (!d) return leave(w, r, r.from);
  r.leg = 1;
  r.until = w.tick + d + 1;
  return true;
}

// --- Rubble --------------------------------------------------------------------------------------------
/** Lorries a heap fills. */
export const loadsOf = (q: Pick<Ruin, 't' | 'lv' | 'n'>) =>
  Math.min(16, Math.max(2, Math.round(bulk(q.t, q.lv, q.n) * 1.1)));
/** A heap somebody has decided to clear goes lorry by lorry, and what can be used again comes back to the town. */
function tip(w: World, r: Run): boolean {
  const q = w.ruins.find((k) => k.i === r.b),
    c = w.cities[r.city];
  if (!q) return leave(w, r, 0);
  const sorter = (['recycler', 'dump'] as const).flatMap((t) => w.of(c.id, t)).find((b) => b.on && b.road >= 0),
    d = drive(w, r, sorter ? sorter.road : edge(w, r.at), sorter?.id ?? 0, 0, 'stone');
  carry(w, c, q, !!sorter && sorter.type === 'recycler');
  if (!d) return leave(w, r, 0);
  r.leg = 2;
  r.from = sorter?.id ?? 0;
  r.until = w.tick + d + 3;
  return true;
}
function carry(w: World, c: City, q: Ruin, sorted: boolean) {
  if (sorted && c.stock.stone < storage(w, c)) c.stock.stone += 1.5;
  q.cart = (q.cart ?? 1) - 1;
  if (q.cart <= 0) w.clearRuin(q.i);
}
/** The mayor took the whole heap away at the wheel of a machine: what can be used again goes to the recycler. */
export function salvage(w: World, c: City, q: Ruin) {
  const left = q.cart ?? loadsOf(q);
  if (w.of(c.id, 'recycler').some((b) => b.on))
    c.stock.stone = Math.max(c.stock.stone, Math.min(storage(w, c), c.stock.stone + left * 1.5));
  w.clearRuin(q.i);
}
export function cartHourly(w: World, hour: number) {
  if (hour < 7 || hour > 17) return;
  for (const q of [...w.ruins]) {
    if (!q.cart) continue;
    const i = idx(q.x, q.y),
      owner = w.owner[i];
    if (!owner) continue;
    const c = w.cities[owner - 1],
      out = w.runs.filter((r) => r.heap && r.b === q.i && r.leg < 2).length,
      road = w.roadBeside(q.x, q.y, q.n);
    if (road < 0) {
      carry(w, c, q, false);
      continue;
    }
    const f = firmsOf(w, c.id).find((k) => k.skill === 'raze') ?? firmsOf(w, c.id)[0];
    for (let n = out; n < Math.min(2, q.cart); n++) {
      const t = pick(w, c, f, 2);
      if (!t) break;
      const base = isGuest(t) ? 0 : f!.base,
        r: Run = {
          i: t,
          city: c.id,
          b: q.i,
          heap: true,
          leg: 1,
          until: 0,
          k: '',
          n: 0,
          from: 0,
          home: base,
          at: base ? w.buildings.get(base)!.road : edge(w, road),
        },
        d = drive(w, r, road, 0, base, '');
      if (!d) {
        carry(w, c, q, false);
        break;
      }
      // An excavator fills it in half an hour.
      r.until = w.tick + d + 3 + n * 2;
      w.runs.push(r);
    }
  }
}
/** First hour of the day: the crews leave the yard. */
export function crewsOut(w: World) {
  for (const b of [...w.buildings.values()])
    if (b.site && b.site.hurt <= w.tick) crewOut(w, w.cities[b.city], b, b.site);
}
/** Vehicles of a firm that closes disappear with it. */
export function scrap(w: World, firm: number) {
  for (const r of w.runs) if (firmOfTruck(r.i) === firm && r.k && r.leg < 2) unload(w, r.b, r.i, r.k as Due['k'], r.n);
  w.runs = w.runs.filter((r) => firmOfTruck(r.i) !== firm);
  for (const i of [...w.trips.keys()]) if (isTruck(i) && firmOfTruck(i) === firm) w.trips.delete(i);
}
/** Where each vehicle of a firm stands: a building, 0 when it is out of the map. */
export const parkedAt = (w: World, f: Firm): number[] =>
  Array.from({ length: f.n * YARD_FLEET.length }, (_, s) => {
    const r = w.runs.find((q) => q.i === truckOf(f.id, s));
    return !r
      ? f.base
      : r.leg === 0
        ? r.from
        : r.leg === 1
          ? r.heap
            ? 0
            : r.b
          : r.leg === 3 || !r.heap
            ? r.home
            : r.from;
  });
