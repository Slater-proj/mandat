/**
 * Good days. A band at the stadium, neighbours who close their street and bring down their tables, two inhabitants who
 * marry: every guest is somebody of the town, invited for a reason, who has to finish their day and walk there. The
 * bigger the town, the bigger the crowd. Nobody dances through a war, a strike day or a storm.
 */
import {
  CELLS,
  cx,
  cy,
  ENTRY,
  type GatheringKind,
  HOURS,
  MAP,
  starCost,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
} from '@mandat/shared';
import { housesOf } from './creeds.ts';
import { mark, remember } from './people.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import type { Agent, Building, City, World } from './world.ts';

export interface Gathering {
  id: number;
  city: number;
  kind: GatheringKind;
  b: number;
  at: number;
  until: number;
  name: string;
  /** Invited, whether they come or not. */
  who: number[];
  pair: number[];
  way: number[];
  /** Most people seen at once. */
  peak: number;
}
/** Below, it is dinner with friends. */
const FEW = 10,
  /** Cells of street a party closes, at most, and how far neighbours come from. */
  LONG = 5,
  NEAR = 5.5;
const BANDS = [
  'Les Volets Clos',
  'Mina Solal',
  'Orage Tranquille',
  'Les Cousins Germains',
  'Nuit Blanche 74',
  'Papier Mâché',
  'Zéphyrine',
  'La Fanfare du Dimanche',
  'Tonton Magnétique',
  'Verre d’Eau',
  'Les Sœurs Lavande',
  'Kilomètre Zéro',
];
const START = (day: number, k: GatheringKind) => day * TICKS_PER_DAY + HOURS[k][0] * TICKS_PER_HOUR;
const today = (w: World) => Math.floor(w.tick / TICKS_PER_DAY);
const grim = (w: World, c: City) =>
  c.policies.includes('martial') || !!c.stoppage || w.wars.some((k) => k.a === c.id || k.b === c.id);
const stormy = (w: World) => w.weather.kind === 'storm' || w.weather.kind === 'hail';

const placeOf = (w: World, id: number) => {
  const b = w.buildings.get(id)!;
  return { x: b.x, y: b.y };
};
/** Name of the district, when the mayor gave it one. */
const quarterName = (c: City, q: number) => (q && c.quarters[q - 1]?.name) || 'la rue des Voisins';
function add(w: World, c: City, kind: GatheringKind, b: Building, day: number, name: string, who: Agent[]): Gathering {
  const at = START(day, kind),
    g: Gathering = {
      id: w.id(),
      city: c.id,
      kind,
      b: b.id,
      at,
      until: at + HOURS[kind][1] * TICKS_PER_HOUR,
      name,
      who: who.map((a) => a.id),
      pair: [],
      way: [],
      peak: 0,
    };
  w.gatherings.push(g);
  return g;
}
const free = (w: World, a: Agent) => !a.jail && !a.way && w.age(a) >= 5;

// --- Concerts ------------------------------------------------------------------------------------
/** Seats on the grass and in the stands: a village fills the front rows, a city fills the stadium. */
const audience = (c: City) => clamp(Math.round(c.pop * 0.32), 40, 900);
function concert(w: World, c: City, day: number, star: boolean): Gathering | null {
  const b = w.of(c.id, 'stadium').find((q) => q.on && !q.dead);
  if (!b) return null;
  const fans = [...w.people(c.id)]
    .filter((a) => free(w, a) && w.age(a) >= 12)
    .map((a) => ({ a, g: a.tr.soc + (100 - a.need.fun) * 0.6 - Math.max(0, w.age(a) - 30) + w.rng.range(0, 40) }))
    .sort((p, q) => q.g - p.g || p.a.id - q.a.id)
    .slice(0, Math.round(audience(c) * (star ? 1.3 : 1)))
    .map((q) => q.a);
  if (fans.length < FEW) return null;
  c.cool.concert = day + 12 + w.rng.int(0, 10);
  return add(w, c, 'concert', b, day, w.rng.pick(BANDS), fans);
}
/** The mayor pays a band to come, tomorrow evening whatever the day. */
export function invite(w: World, c: City): Result {
  const cost = starCost(c.pop);
  if (c.money < cost) return no(`Il faut ${cost} €`);
  if (!w.of(c.id, 'stadium').some((q) => q.on && !q.dead)) return no('Il faut un stade en état');
  if (grim(w, c)) return no('Personne n’a le cœur à chanter en ce moment');
  if (w.gatherings.some((g) => g.city === c.id && g.kind === 'concert')) return no('Un concert est déjà prévu');
  const g = concert(w, c, today(w) + 1, true);
  if (!g) return no('La ville est trop petite pour remplir un stade');
  c.money -= cost;
  w.say(c.id, 'life', `${g.name} jouera demain soir au stade de ${c.name}, à l’invitation de la mairie`, {
    big: c.player > 0,
    ...placeOf(w, g.b),
  });
  return ok(`${g.name} arrive demain à ${HOURS.concert[0]} heures`, cost);
}

// --- Street parties ------------------------------------------------------------------------------
/** A straight stretch of plain street in front of a house, without a crossing in the middle of the tables. */
function stretch(w: World, from: number): number[] {
  const plain = (i: number) => i >= 0 && i < CELLS && w.road[i] === 1 && !w.rail[i],
    legs = (i: number) => [1, -1, MAP, -MAP].filter((d) => plain(i + d)).length;
  let best: number[] = [];
  for (const d of [1, MAP]) {
    const l = [from];
    for (const s of [1, -1])
      for (let i = from + d * s, n = 0; n < 3 && l.length < LONG && plain(i) && legs(i) === 2; i += d * s, n++)
        s > 0 ? l.push(i) : l.unshift(i);
    if (l.length > best.length) best = l;
  }
  return best;
}
function party(w: World, c: City, day: number): Gathering | null {
  const homes = w.of(c.id, 'res').filter((b) => b.road >= 0 && !b.dead && b.res.length);
  let best: { b: Building; way: number[]; who: Agent[] } | null = null;
  // Out of a few streets, the one with the most neighbours.
  for (let t = 0; t < 10 && homes.length; t++) {
    const b = w.rng.pick(homes);
    if (w.road[b.road] !== 1) continue;
    const way = stretch(w, b.road);
    if (way.length < 3) continue;
    const m = way[way.length >> 1],
      who = homes
        .filter((q) => Math.hypot(q.x + q.n / 2 - cx(m), q.y + q.n / 2 - cy(m)) < NEAR)
        .flatMap((q) => q.res)
        .map((id) => w.agents.get(id))
        .filter((a): a is Agent => !!a && free(w, a) && a.tr.soc > 20)
        .slice(0, way.length * 26);
    if (who.length > (best?.who.length ?? FEW - 1)) best = { b, way, who };
  }
  if (!best) return null;
  c.cool.block = day + 7 + w.rng.int(0, 10);
  const g = add(w, c, 'street', best.b, day, quarterName(c, w.quarter[best.b.road]), best.who);
  g.way = best.way;
  return g;
}

// --- Weddings ------------------------------------------------------------------------------------
/** Two inhabitants set a date: next Saturday, or the first free afternoon after it. */
export function betroth(w: World, a: Agent, o: Agent): boolean {
  const c = w.cities[a.city],
    church = a.faith && a.faith === o.faith ? housesOf(w, c, a.faith).find((b) => b.on) : undefined,
    b = church ?? w.of(c.id, 'hall')[0];
  if (!b || a.city !== o.city) return false;
  let day = today(w) + 1;
  while (day % 7 < 5 || w.gatherings.some((g) => g.b === b.id && Math.floor(g.at / TICKS_PER_DAY) === day)) day++;
  if (day > today(w) + 21) return false;
  const guests = new Set<number>();
  // Family first, then friends, then those they see every day: the stairs, the workshop.
  for (const q of [a, o]) for (const id of [...q.parents, ...q.kids, ...q.friends.map((f) => f[0])]) guests.add(id);
  for (const q of [a, o])
    for (const id of [...(w.buildings.get(q.home)?.res ?? []), ...(w.buildings.get(q.job)?.work ?? [])].slice(0, 26))
      guests.add(id);
  guests.delete(a.id);
  guests.delete(o.id);
  const who = [a, o, ...[...guests].map((id) => w.agents.get(id)!).filter((q) => q?.city === c.id && free(w, q))],
    g = add(w, c, 'wedding', b, day, `${w.name(a)} et ${w.name(o)}`, who.slice(0, 60));
  g.pair = [a.id, o.id];
  w.say(c.id, 'life', `${g.name} se marieront ${day % 7 === 5 ? 'samedi' : 'dimanche'}`, { who: a.id });
  return true;
}

// --- The day itself ------------------------------------------------------------------------------
export function gatheringsDaily(w: World, c: City) {
  if (c.pop < 60 || !w.opts.festivals || grim(w, c)) return;
  const day = today(w) + 1;
  if (day % 7 < 5) return;
  if (c.pop > 140 && (c.cool.concert ?? 0) <= day && w.rng.chance(0.45)) concert(w, c, day, false);
  if ((c.cool.block ?? 0) <= day && w.weather.temp > 7 && w.rng.chance(0.4)) party(w, c, day);
}
/** What waits for this citizen: the gathering, and the hours it still lasts. */
export function awaited(w: World, a: Agent): { g: Gathering; h: number } | null {
  for (const g of w.gatherings)
    if (
      g.city === a.city &&
      w.tick >= g.at - TICKS_PER_HOUR &&
      w.tick < g.until - TICKS_PER_HOUR / 2 &&
      g.who.includes(a.id)
    )
      return { g, h: (g.until - w.tick) / TICKS_PER_HOUR };
  return null;
}
/** How much they want to be there. Nobody misses their own wedding. */
export const eager = (g: Gathering, a: Agent) =>
  g.pair.includes(a.id) ? 220 : g.kind === 'wedding' ? 120 : (g.kind === 'concert' ? 78 : 82) + a.tr.soc * 0.3;
export const attending = (w: World, g: Gathering): Agent[] =>
  g.who
    .map((id) => w.agents.get(id))
    .filter((a): a is Agent => {
      if (a?.act !== 'gather' || a.at !== g.b) return false;
      const t = w.trips.get(a.id);
      return !t || t.s + t.d <= w.tick;
    });
const IDLE = new Set<Agent['act']>(['home', 'leisure', 'social', 'eat', 'shop', 'wander']);
/** An hour before, the guests look at the clock: nobody is late because of a cup of coffee. */
function ring(w: World, g: Gathering) {
  for (const id of g.who) {
    const a = w.agents.get(id);
    if (!a || a.jail || a.next <= w.tick + 1) continue;
    const t = w.trips.get(id);
    if (t && t.s + t.d > w.tick) continue;
    if (g.pair.includes(id) || (IDLE.has(a.act) && a.next > g.at)) w.wake(a, w.tick + 1 + (id % 4));
  }
}
export function gatheringsHourly(w: World) {
  if (!w.gatherings.length) return;
  w.gatherings = w.gatherings.filter((g) => {
    const c = w.cities[g.city],
      b = w.buildings.get(g.b);
    if (!c.founded || !b || b.dead || g.pair.some((id) => !w.agents.has(id))) return false;
    if (w.tick === g.at - TICKS_PER_HOUR) ring(w, g);
    if (w.tick < g.at) return true;
    const l = attending(w, g);
    g.peak = Math.max(g.peak, l.length);
    if (w.tick === g.at && (grim(w, c) || (g.kind !== 'wedding' && stormy(w)))) {
      w.say(
        c.id,
        'life',
        `${LOST[g.kind]} à ${c.name} : ${stormy(w) ? 'le ciel s’en est mêlé' : 'l’heure n’y est pas'}`,
      );
      c.boost -= 0.5;
      return false;
    }
    if (w.tick < g.until) return true;
    over(w, c, g, l, b);
    return false;
  });
}
const LOST: Record<GatheringKind, string> = {
  concert: 'Concert annulé',
  street: 'Fête de quartier annulée',
  wedding: 'Mariage reporté',
};
function over(w: World, c: City, g: Gathering, l: Agent[], b: Building) {
  const at = { x: b.x, y: b.y };
  if (g.kind === 'wedding') {
    const [a, o] = g.pair.map((id) => w.agents.get(id)!);
    if (a.partner !== o.id) return;
    for (const [p, q] of [
      [a, o],
      [o, a],
    ])
      mark(w, p, `Mariage avec ${w.name(q)}`);
    w.say(c.id, 'life', `${g.name} se sont mariés devant ${g.peak} personnes`, { who: a.id });
    return;
  }
  if (g.peak < FEW) return;
  // What stays of it: a lighter town, in proportion to those who came.
  c.boost += clamp((g.peak / Math.max(1, c.pop)) * (g.kind === 'concert' ? 9 : 6), 0.3, 2.4);
  if (g.kind === 'concert') {
    let till = 0;
    for (const a of l) {
      const pay = Math.min(ENTRY, Math.max(0, a.money));
      a.money -= pay;
      till += pay;
    }
    // The band leaves with the other half.
    c.money += Math.round(till / 2);
    w.say(c.id, 'life', `${g.peak} personnes au stade de ${c.name} pour ${g.name}`, at);
  } else w.say(c.id, 'life', `${g.peak} voisins ont partagé leur table dans la rue à ${c.name}`, at);
}
/** The end of an evening for one guest. */
export function enjoyed(w: World, a: Agent) {
  const g = w.gatherings.find((q) => q.city === a.city && q.b === a.at && q.who.includes(a.id)),
    n = a.need;
  n.fun = clamp(n.fun + 45);
  n.social = clamp(n.social + 35);
  if (!g) return;
  if (g.kind === 'concert') remember(w, a, `Concert de ${g.name} au stade`, 14);
  else if (g.kind === 'street') remember(w, a, 'Fête avec les voisins, au milieu de la rue', 12);
  else
    remember(
      w,
      a,
      g.pair.includes(a.id) ? 'Le jour de mon mariage' : `Mariage de ${g.name}`,
      g.pair.includes(a.id) ? 40 : 14,
    );
}
