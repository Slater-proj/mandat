/**
 * Calls for help: every accident, fire, assault or faint opens one, with the services it needs and a delay after which
 * it is too late. Crews are the people who work in the closest house; they drive there, do their job, and come back.
 */

import {
  type CallKind,
  CELLS,
  callDef,
  comers,
  cx,
  cy,
  faultOf,
  HOUSES,
  idx,
  inMap,
  ROAD_CAPACITY,
  SERVICE_NAMES,
  type Service,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  UNITS_OF,
} from '@mandat/shared';
import { atWar } from './battle.ts';
import { repaired } from './faults.ts';
import { arrest } from './mind.ts';
import { narrowNews } from './narrow.ts';
import { gawk } from './onlookers.ts';
import { remember } from './people.ts';
import { knows } from './progress.ts';
import { clamp } from './rng.ts';
import { emptied } from './squats.ts';
import { hands } from './strikes.ts';
import { booked, care, hasRoom } from './wards.ts';
import { startle } from './witness.ts';
import type { Agent, Building, Call, City, Crew, World } from './world.ts';

const VEHICLE = { fire: 'truck', police: 'patrol', health: 'ambulance', works: 'van' } as const;
const SERVICE_OF: Partial<Record<Crew['k'], Service>> = {
  truck: 'fire',
  patrol: 'police',
  ambulance: 'health',
  van: 'works',
};
/** The houses decide alone after this delay when the mayor asked to go first. */
const PATIENCE = 2 * TICKS_PER_HOUR;
/** Neighbouring towns help up to this far. */
const REACH = 48;
/** Calls serious enough for a neighbour to send somebody, and what the town that called pays for it. */
const GRAVE = new Set<CallKind>(['crash', 'trapped', 'work', 'shooting', 'drown', 'malaise', 'slope']),
  FEE = 150;
/** Houses of other towns that can spare a vehicle: friends, with somebody left at home. */
function spare(w: World, q: Call, s: Service): Building[] {
  if (!GRAVE.has(q.k) || s === 'works') return [];
  return w.cities
    .filter(
      (o) =>
        o.founded &&
        o.id !== q.city &&
        !atWar(w, o.id, q.city) &&
        (o.relations[q.city] ?? 50) > 25 &&
        !(o.player && o.duty[s] === 2),
    )
    .flatMap((o) => HOUSES[s].flatMap((t) => w.of(o.id, t)))
    .filter((b) => ready(w, b) > 1 && (s !== 'health' || hasRoom(w, b)));
}
/** A neighbour has sent somebody: it is paid for, and remembered. */
function thanked(w: World, q: Call, s: Service, o: City) {
  const c = w.cities[q.city],
    first = !w.calls.some((k) => k.city === q.city && k.from === o.id);
  q.from = o.id;
  c.money -= FEE;
  o.money += FEE;
  for (const [a, b] of [
    [c, o],
    [o, c],
  ])
    a.relations[b.id] = clamp((a.relations[b.id] ?? 50) + 1.5);
  if (first && c.pop > 40)
    w.say(c.id, 'city', `${SERVICE_NAMES[s].name} de ${o.name} en renfort à ${c.name}`, { x: cx(q.i), y: cy(q.i) });
}

/** Opens a call, unless there is already one for the same thing. Returns it, or null when nobody could reach the place. */
export function call(
  w: World,
  c: City,
  k: CallKind,
  at: { i?: number; b?: Building; who?: Agent; by?: Agent },
): Call | null {
  const i = at.b ? at.b.road : (at.i ?? -1);
  if (!c.founded || i < 0 || !w.road[i]) return null;
  if (w.calls.some((q) => q.k === k && (q.i === i || (at.b && q.b === at.b.id)))) return null;
  const q: Call = {
    id: w.id(),
    k,
    city: c.id,
    i,
    b: at.b?.id ?? 0,
    who: at.who?.id ?? 0,
    by: at.by?.id ?? 0,
    at: w.tick,
    until: w.tick + callDef(k).hours * TICKS_PER_HOUR,
    done: [],
    mine: false,
  };
  w.calls.push(q);
  startle(w, c, k, i, { b: at.b, who: at.who, by: at.by });
  if (k === 'fire' || k === 'crash' || (k === 'trapped' && !at.b)) gawk(w, c, k, i, at.b);
  return q;
}
const crewOf = (w: World, q: Call, s: Service) => w.crews.find((k) => k.call === q.id && k.k === VEHICLE[s] && !k.back);
/** Vehicles still in the garage of a house. Without staff nobody drives them. */
export const ready = (w: World, b: Building) =>
  b.on && b.road >= 0 && !b.dead && b.work.length
    ? Math.max(0, Math.min(UNITS_OF[b.type] ?? 0, hands(w, b)) - w.crews.filter((k) => k.base === b.id).length)
    : 0;
/** Sends one vehicle of a service to a call, from a given house or from the closest one. */
export function sendTo(w: World, q: Call, s: Service, from?: Building): 'ok' | 'none' | 'far' {
  if (!comers(q.k).includes(s) || q.done.includes(s) || crewOf(w, q, s)) return 'none';
  const X = cx(q.i),
    Y = cy(q.i),
    far = (b: Building) => Math.hypot(b.x - X, b.y - Y),
    homes = s === 'works' ? (faultOf(q.k)?.houses ?? []) : HOUSES[s],
    plants = homes.flatMap((t) => w.of(q.city, t)),
    // A town that buys its water has nobody at the pump: the handymen of the town hall go.
    own = s === 'works' && !plants.some((b) => ready(w, b)) ? w.of(q.city, 'hall') : plants,
    // A fire knows no border: the closest engine comes, whoever pays for it.
    all = from
      ? [from]
      : own.some((b) => ready(w, b)) || s !== 'fire'
        ? own
        : w.cities.flatMap((c) => w.of(c.id, 'fire')).filter((b) => far(b) < REACH),
    // Nobody left at home, or no bed: the neighbours are asked.
    short = !from && (s === 'health' ? !own.some((b) => ready(w, b) && hasRoom(w, b)) : !all.some((b) => ready(w, b))),
    more = short ? spare(w, q, s).filter((b) => far(b) < REACH) : [],
    // An ambulance goes back to where there is a bed.
    crammed = (b: Building) => (s === 'health' && !hasRoom(w, b) ? 1 : 0),
    l = [...more, ...all]
      .filter((b) => HOUSES[s].includes(b.type) && ready(w, b))
      .sort((a, b) => crammed(a) - crammed(b) || far(a) - far(b));
  if (!l.length) return 'none';
  for (const b of l.slice(0, 3)) {
    const path = w.roads.path(b.road, q.i);
    if (!path) continue;
    const here = b.work.filter((id) => w.agents.get(id)?.at === b.id);
    w.crews.push({
      id: w.id(),
      k: VEHICLE[s],
      city: q.city,
      base: b.id,
      x: cx(b.road),
      y: cy(b.road),
      way: [...path],
      path,
      target: q.i,
      busy: false,
      back: false,
      call: q.id,
      left: Math.max(1, Math.round(callDef(q.k).work * TICKS_PER_HOUR)),
      staff: (here.length ? here : b.work).slice(0, 2),
    });
    if (b.city !== q.city) thanked(w, q, s, w.cities[b.city]);
    return 'ok';
  }
  return 'far';
}
/** Whoever is still weak after first aid leaves on the stretcher. */
function board(w: World, k: Crew, a: Agent) {
  if (a.need.health > 80 || a.jail || !w.buildings.get(k.base)?.on) return;
  k.rider = a.id;
  a.act = 'clinic';
  a.at = 0;
  a.since = w.tick;
  w.trips.delete(a.id);
  // The hospital books the real time on arrival; this one only stands if the ambulance is lost on the way.
  w.wake(a, w.tick + 6 * TICKS_PER_HOUR);
}
/** The ambulance is back: a bed for some hours, longer for those in a bad way. */
export function admit(w: World, k: Crew) {
  const a = w.agents.get(k.rider ?? 0),
    b = w.buildings.get(k.base);
  if (!a || !b || a.act !== 'clinic' || a.at) return;
  a.at = b.id;
  a.since = w.tick;
  booked(b);
  w.wake(a, w.tick + Math.round(((2 + (100 - a.need.health) * 0.06) / care(w, b)) * TICKS_PER_HOUR));
}
/** The crew has finished on the spot. */
export function serve(w: World, k: Crew) {
  const q = w.calls.find((o) => o.id === k.call),
    s = SERVICE_OF[k.k];
  if (!q || !s || q.done.includes(s)) return;
  q.done.push(s);
  const c = w.cities[q.city],
    late = clamp((w.tick - q.at) / (callDef(q.k).hours * TICKS_PER_HOUR), 0, 1);
  if (s === 'health') {
    const a = w.agents.get(q.who);
    if (a) {
      a.need.health = clamp(a.need.health + 30 * (1 - late * 0.6), 8);
      remember(w, a, 'Secouru·e à temps par une ambulance', 8);
      board(w, k, a);
    }
  }
  if (s === 'fire' && q.k === 'crash') {
    const a = w.agents.get(q.who),
      k = w.wrecks.find((o) => o.i === q.i);
    // Freed from the metal before it is too late, and the lane is swept sooner.
    if (a) a.need.health = clamp(a.need.health + 10 * (1 - late * 0.6), 8);
    if (k) k.until = Math.min(k.until, w.tick + TICKS_PER_HOUR);
  }
  if (q.k === 'squat') emptied(w, q.b);
  if (q.k === 'jam') untangle(w, q.i);
  if (s === 'police') {
    const a = w.agents.get(q.by);
    // The sooner they come, the less far the culprit has gone.
    if (a && !a.jail && w.rng.chance((0.5 + (c.policies.includes('cctv') ? 0.15 : 0)) * (1 - late)))
      arrest(w, a, c, callDef(q.k).name.toLowerCase());
  }
  for (const id of k.staff) {
    const a = w.agents.get(id);
    if (a && w.rng.chance(0.12)) remember(w, a, `Intervention : ${callDef(q.k).name.toLowerCase()}`, 6);
  }
}
/** Follows every call of the region: who goes, what is over, what comes too late. */
export function callsTick(w: World) {
  if (!w.calls.length) return;
  // Settled once the list is up to date: an explosion opens calls of its own.
  const over: [Call, boolean][] = [];
  w.calls = w.calls.filter((q) => {
    const c = w.cities[q.city],
      d = callDef(q.k),
      b = q.b ? w.buildings.get(q.b) : undefined;
    if (!w.road[q.i] || (q.b && !b)) return false;
    if (q.k === 'fire') {
      if (!b?.fire) {
        if (w.crews.some((k) => k.call === q.id)) over.push([q, true]);
        return false;
      }
    } else if (d.need.every((s) => q.done.includes(s)) && !d.aid?.some((s) => crewOf(w, q, s) && !q.done.includes(s))) {
      over.push([q, true]);
      return false;
    } else if (w.tick > q.until && !comers(q.k).some((s) => crewOf(w, q, s)?.busy)) {
      over.push([q, false]);
      return false;
    }
    // Finding the way costs something: a call that nobody can answer is only looked at again from time to time.
    if ((w.tick + q.id) % 3) return true;
    for (const s of comers(q.k)) {
      const duty = c.player ? c.duty[s] : 0;
      if (duty === 0 || (duty === 1 && w.tick - q.at >= PATIENCE)) sendTo(w, q, s);
    }
    return true;
  });
  for (const [q, well] of over) closed(w, w.cities[q.city], q, well);
}
/** A town where everybody hears of a rescue. */
const HEARD = 250;
function closed(w: World, c: City, q: Call, well: boolean) {
  const d = callDef(q.k),
    n = c.sos;
  if (faultOf(q.k)) repaired(w, c, q, well);
  if (well) {
    n.done++;
    n.wait += ((w.tick - q.at) / TICKS_PER_HOUR - n.wait) * (n.done < 5 ? 0.5 : 0.12);
    // People notice a mayor who looks after things personally.
    // In a large town there are many, and each one touches fewer of them.
    c.boost += (q.mine ? 0.35 : 0.12) * Math.min(1, HEARD / Math.max(1, c.pop));
    const k = w.wrecks.find((o) => o.i === q.i);
    if (k) k.until = Math.min(k.until, w.tick + TICKS_PER_HOUR);
    return;
  }
  n.lost++;
  c.boost -= c.pop > 60 ? 0.4 * Math.min(1, (HEARD * 2) / c.pop) : 0.1;
  w.danger[q.i] = Math.min(100, w.danger[q.i] + 12);
  const a = w.agents.get(q.who);
  if (a && d.need.includes('health') && !q.done.includes('health')) {
    a.need.health = clamp(a.need.health - 18, 3);
    remember(w, a, 'A attendu des secours qui ne sont jamais venus', -16);
  }
  if (c.pop > 60 && w.rng.chance(0.4)) w.say(c.id, 'city', d.late, { x: cx(q.i), y: cy(q.i) });
}
/** Load, in times what a street can carry, from which a crossing does not clear by itself. */
const CLOGGED = 1.5;
/** An officer in the middle of the crossing: the streets around it breathe again. */
function untangle(w: World, i: number) {
  for (let y = -3; y <= 3; y++)
    for (let x = -3; x <= 3; x++) {
      const [X, Y] = [cx(i) + x, cy(i) + y];
      if (inMap(X, Y) && w.road[idx(X, Y)]) w.traffic[idx(X, Y)] *= 0.4;
    }
}
/** The busiest crossing of each town: a patrol goes there when one is free. */
function jams(w: World) {
  const at: number[] = [],
    most: number[] = [],
    // Lights that see the queue let a quarter more cars through.
    smart = w.cities.map((c) => (knows(c, 'signals') ? 1.25 : 1));
  for (let i = 0; i < CELLS; i++) {
    if (!w.road[i] || !w.owner[i]) continue;
    const c = w.owner[i] - 1,
      load = w.traffic[i] / ROAD_CAPACITY[w.road[i]] / smart[c];
    if (load > (most[c] ?? CLOGGED)) [at[c], most[c]] = [i, load];
  }
  for (const c of w.cities)
    if (
      at[c.id] !== undefined &&
      w.of(c.id, 'police').some((b) => ready(w, b)) &&
      !w.calls.some((q) => q.city === c.id && q.k === 'jam')
    )
      call(w, c, 'jam', { i: at[c.id] });
}
/** Ordinary troubles of a town, drawn from what really is there: its old people, its workshops, its nights. */
export function callsHourly(w: World) {
  for (const b of w.buildings.values())
    if (b.fire && b.road >= 0 && !w.calls.some((q) => q.k === 'fire' && Math.hypot(cx(q.i) - b.x, cy(q.i) - b.y) < 3))
      call(w, w.cities[b.city], 'fire', { b });
  const r = w.rng,
    h = Math.floor((w.tick % TICKS_PER_DAY) / TICKS_PER_HOUR);
  if (h >= 7 && h < 21) jams(w);
  if (h === 9) for (const c of w.cities) if (c.founded) narrowNews(w, c);
  for (const c of w.cities) {
    if (!c.founded || c.pop < 30 || w.calls.filter((q) => q.city === c.id && q.k !== 'fire').length > 1 + c.pop / 200)
      continue;
    if (!r.chance(Math.min(0.2, c.pop * 0.00022))) continue;
    const l = [...w.people(c.id)],
      a = r.pick(l),
      at = w.buildings.get(a.at);
    if (!at || at.dead || at.road < 0 || a.jail) continue;
    const night = h >= 22 || h < 6,
      flood = w.wet > 78;
    const bully = w.opts.crime > 0 && c.crime > 6 && r.chance((c.crime / 90) * w.opts.crime) ? r.pick(l) : undefined;
    if (bully && bully !== a && !bully.jail && bully.tr.agr > 45 && bully.tr.hon < 60 && w.age(bully) > 14) {
      c.crimes++;
      a.need.health = clamp(a.need.health - r.range(5, 25), 5);
      remember(w, a, 'Agressé·e en pleine rue', -20);
      bully.deeds++;
      w.danger[at.road] = Math.min(100, w.danger[at.road] + 25);
      call(w, c, 'assault', { b: at, who: a, by: bully });
      if (r.chance(0.35)) w.say(c.id, 'crime', `${w.name(a)} agressé·e dans la rue`, { x: at.x, y: at.y, who: a.id });
    } else if (flood && r.chance(0.5)) call(w, c, 'cellar', { b: at });
    else if (at.type === 'ind' || at.type === 'mine' || at.type === 'carworks') {
      if (a.job !== at.id) continue;
      a.need.health = clamp(a.need.health - r.range(8, 30), 5);
      remember(w, a, 'Accident du travail', -14);
      call(w, c, 'work', { b: at, who: a });
    } else if (w.age(a) > 62 || a.need.health < 35 || (w.weather.kind === 'heatwave' && r.chance(0.5)))
      call(w, c, 'malaise', { b: at, who: a });
    else if (night) call(w, c, 'noise', { b: at });
    else if (r.chance(0.5)) call(w, c, 'trapped', { b: at, who: a });
  }
}
