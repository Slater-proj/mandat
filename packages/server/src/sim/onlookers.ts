/**
 * Onlookers. A fire, a crash, somebody under the rubble: those who are near and free come and look, for an hour or two.
 * And demolition with charges: announced the day before, the building and its street emptied, then the whole district
 * behind the barriers at ten o'clock. Every one of them is somebody of the town who has to walk there.
 */
import {
  BLAST_AT,
  BUILDINGS,
  chargeable,
  chargesCost,
  cx,
  cy,
  idx,
  inMap,
  KEEP_OFF,
  type SightDTO,
  type SightKind,
  SWEEP_FOR,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
} from '@mandat/shared';
import { wreck } from './edit.ts';
import { buildingPrice, expropriation } from './estate.ts';
import { lever } from './levers.ts';
import { go } from './mind.ts';
import { remember } from './people.ts';
import { leaving } from './plunder.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import type { Agent, Building, City, World } from './world.ts';

export interface Sight {
  id: number;
  city: number;
  k: SightKind;
  x: number;
  y: number;
  r: number;
  /** Building concerned, 0: none. */
  b: number;
  at: number;
  until: number;
  /** The nearest building still standing: where the books say they are. */
  host: number;
  who: number[];
  paid?: number;
  /** The last hours before the blast: nobody is inside any more. */
  swept?: boolean;
}
/** How far people come from, how many at most, and for how long: hours. */
const PULL: Record<SightKind, [far: number, most: number, hours: number]> = {
  charges: [22, 160, 1],
  fire: [8, 34, 2],
  crash: [5, 14, 1],
  trapped: [7, 26, 2],
};
/** More of them at once, and nobody would be left in the shops. */
const MANY = 8;
const FREE = new Set<Agent['act']>(['home', 'leisure', 'social', 'eat', 'shop', 'wander', 'dog']);
const storm = (w: World) => w.weather.kind === 'storm' || w.weather.kind === 'hail';
const calm = (w: World, c: City) =>
  c.founded && !c.policies.includes('martial') && !w.wars.some((k) => k.a === c.id || k.b === c.id);

function hostOf(w: World, city: number, x: number, y: number, but: number): Building | null {
  let best: Building | null = null,
    near = 14;
  for (const b of w.buildings.values()) {
    if (b.city !== city || b.id === but || b.road < 0 || b.dead) continue;
    const d = Math.hypot(b.x + b.n / 2 - x, b.y + b.n / 2 - y);
    if (d < near) [best, near] = [b, d];
  }
  return best;
}
/** Those who would come: near, curious, and old enough to be out alone. */
function curious(w: World, c: City, x: number, y: number, k: SightKind, now: boolean): number[] {
  const [far, most] = PULL[k],
    l: [number, number][] = [];
  for (const a of w.people(c.id)) {
    const age = w.age(a);
    if (age < 8 || age > 82 || a.jail || a.way || (now && (!FREE.has(a.act) || w.onTheWay(a.id)))) continue;
    const b = w.buildings.get(now ? a.at : a.home);
    if (!b) continue;
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < far) l.push([a.id, d / far - a.tr.soc * 0.006 + w.rng.range(0, 0.9)]);
  }
  return l
    .filter((q) => q[1] < 0.85)
    .sort((p, q) => p[1] - q[1] || p[0] - q[0])
    .slice(0, most)
    .map((q) => q[0]);
}
/** Something happens in the street, right now. */
export function gawk(w: World, c: City, k: Exclude<SightKind, 'charges'>, i: number, b?: Building) {
  const h = (w.tick % TICKS_PER_DAY) / TICKS_PER_HOUR,
    [x, y, r] = b ? [b.x + b.n / 2, b.y + b.n / 2, b.n / 2] : [cx(i) + 0.5, cy(i) + 0.5, 0.5];
  if (h < 7 || h > 22 || c.pop < 40 || !calm(w, c) || storm(w) || w.sights.length >= MANY) return;
  if (w.sights.some((s) => Math.hypot(s.x - x, s.y - y) < 4)) return;
  const host = hostOf(w, c.id, x, y, b?.id ?? 0),
    who = host ? curious(w, c, x, y, k, true) : [];
  if (!host || who.length < 3) return;
  w.sights.push({
    id: w.id(),
    city: c.id,
    k,
    x,
    y,
    r,
    b: 0,
    at: w.tick,
    until: w.tick + PULL[k][2] * TICKS_PER_HOUR,
    host: host.id,
    who,
  });
  call(w, who);
}
/** They look up from what they were doing. */
function call(w: World, who: number[]) {
  for (const id of who) {
    const a = w.agents.get(id);
    if (a && FREE.has(a.act) && !w.onTheWay(id) && a.next > w.tick + 1) w.wake(a, w.tick + 1 + (id % 3));
  }
}
/** What draws this citizen now, and the hours it still lasts. */
export function drawn(w: World, a: Agent): { b: Building | null; h: number } | null {
  for (const s of w.sights)
    if (s.city === a.city && w.tick >= s.at - TICKS_PER_HOUR && w.tick < s.until - 1 && s.who.includes(a.id))
      return { b: w.buildings.get(s.host) ?? null, h: (s.until - w.tick) / TICKS_PER_HOUR };
  return null;
}
export const present = (w: World, s: Sight): Agent[] =>
  s.who
    .map((id) => w.agents.get(id))
    .filter((a): a is Agent => a?.act === 'gather' && a.at === s.host && !w.onTheWay(a.id));
/** What they remember of it, once home. Nobody has a good day at a crash. */
export function saw(w: World, a: Agent): boolean {
  const s = w.sights.find((q) => q.host === a.at && q.who.includes(a.id));
  if (!s) return false;
  a.need.fun = clamp(a.need.fun + (s.k === 'charges' ? 40 : 8));
  a.need.social = clamp(a.need.social + 14);
  if (s.k === 'charges') remember(w, a, 'A vu un immeuble tomber d’un seul coup', 12);
  return true;
}

// --- Charges --------------------------------------------------------------------------------------
export const planned = (w: World, b: Building) => w.sights.find((s) => s.k === 'charges' && s.b === b.id);
export function blastIssue(w: World, c: City, b: Building): string {
  if (b.city !== c.id) return 'Ce bâtiment n’est pas à vous';
  if (b.type === 'hall') return 'On ne démolit pas la mairie';
  if (b.listed) return 'Bâtiment classé : il faut d’abord le déclasser';
  if (leaving(w, b)) return 'Les vainqueurs démontent déjà ce bâtiment';
  if (!chargeable(b.type, b.lv, b.n, b.f)) return 'Trop petit pour des charges : une pelleteuse suffit';
  if (b.road < 0) return 'Aucune rue ne mène ici : les artificiers ne peuvent pas venir';
  return '';
}
/** What it costs: the charges, and what owners are owed when the building is not the town's. */
export const blastBill = (w: World, c: City, b: Building) =>
  chargesCost(b.n, b.f) +
  (!b.dead && BUILDINGS[b.type].cat === 'zone' ? Math.round(expropriation(w, b) * lever(c, 'seize')) : 0);
/** Plans a blast for tomorrow morning, or calls it off. */
export function blast(w: World, c: City, id: number, on: boolean): Result {
  const b = w.buildings.get(id);
  if (!b) return no('Ce bâtiment n’existe plus');
  const was = planned(w, b);
  if (!on) {
    if (!was || was.city !== c.id) return no('Aucun tir n’est prévu ici');
    if (was.swept) return no('Trop tard : les charges sont posées');
    w.sights = w.sights.filter((s) => s !== was);
    const back = Math.round((was.paid ?? 0) * 0.8);
    c.money += back;
    return ok('Tir annulé', -back);
  }
  if (was) return no('Le tir est déjà prévu');
  const why = blastIssue(w, c, b),
    cost = blastBill(w, c, b);
  if (why) return no(why);
  if (cost > Math.max(0, c.money)) return no(`Il manque ${Math.round(cost - c.money).toLocaleString('fr-FR')} €`);
  const [x, y] = [b.x + b.n / 2, b.y + b.n / 2],
    host = hostOf(w, c.id, x, y, b.id),
    at = (Math.floor(w.tick / TICKS_PER_DAY) + 1) * TICKS_PER_DAY + BLAST_AT * TICKS_PER_HOUR;
  c.money -= cost;
  w.sights.push({
    id: w.id(),
    city: c.id,
    k: 'charges',
    x,
    y,
    r: b.n / 2,
    b: b.id,
    paid: cost,
    at,
    until: at + TICKS_PER_HOUR,
    host: host?.id ?? 0,
    who: host ? curious(w, c, x, y, 'charges', false) : [],
  });
  w.say(
    c.id,
    'city',
    `${BUILDINGS[b.type].name} : tir de démolition demain à ${BLAST_AT} heures, la rue sera évacuée`,
    {
      x: b.x,
      y: b.y,
      big: c.player > 0,
    },
  );
  return ok(`Tir prévu demain à ${BLAST_AT} heures`, cost);
}
/** Two hours before: everybody out, with a roof paid for the time it takes to find another. */
function sweep(w: World, s: Sight, b: Building) {
  s.swept = true;
  for (const id of b.res) {
    const a = w.agents.get(id);
    if (!a) continue;
    a.money += 220;
    a.trust = clamp(a.trust - 9);
    remember(w, a, 'Relogé·e avant la démolition de l’immeuble', -14);
  }
  const o = w.agents.get(b.owner);
  if (o) o.money += buildingPrice(w, b);
  w.evict(b);
  b.on = false;
  clear(w, s, b);
}
/** Nobody stays between the walls, nor in the street when it comes down. */
function clear(w: World, s: Sight, b: Building) {
  const to = w.buildings.get(s.host) ?? null;
  for (const a of w.people(b.city)) if (a.at === b.id) go(w, a, to ? 'gather' : 'wander', to, SWEEP_FOR);
}
function fire(w: World, s: Sight, b: Building) {
  const c = w.cities[s.city],
    r = w.rng;
  clear(w, s, b);
  // It happens: some of the charges stay silent, and the building stands there with its feet broken.
  if (r.chance(0.04)) {
    s.at += TICKS_PER_DAY;
    s.until += TICKS_PER_DAY;
    b.hp = Math.min(b.hp, 20);
    w.dirtyBuildings.add(b.id);
    w.say(c.id, 'city', `Tir raté : la moitié des charges n’a pas sauté, on recommence demain`, { x: b.x, y: b.y });
    return;
  }
  const crowd = present(w, s).length,
    tall = Math.max(2, b.f) * b.n,
    reach = s.r + KEEP_OFF;
  // Whoever found the door open since then leaves without a word to the press.
  w.evict(b);
  wreck(w, c, b);
  // Dust for a day, and panes broken in the first row.
  for (let y = Math.floor(s.y - reach - 1); y <= s.y + reach + 1; y++)
    for (let x = Math.floor(s.x - reach - 1); x <= s.x + reach + 1; x++)
      if (inMap(x, y)) {
        const i = idx(x, y);
        w.pollution[i] = Math.min(100, w.pollution[i] + Math.min(30, tall));
      }
  for (const o of w.buildings.values()) {
    const d = Math.hypot(o.x + o.n / 2 - s.x, o.y + o.n / 2 - s.y) - o.n / 2 - s.r;
    if (d > KEEP_OFF) continue;
    o.hp = Math.max(30, Math.min(o.hp, o.hp - r.range(1, Math.min(14, 2 + tall * 0.4))));
    w.dirtyBuildings.add(o.id);
  }
  w.say(
    c.id,
    'city',
    crowd > 9
      ? `${BUILDINGS[b.type].name} à terre en trois secondes, devant ${crowd} curieux`
      : `${BUILDINGS[b.type].name} à terre en trois secondes`,
    { x: b.x, y: b.y },
  );
}
export function sightsHourly(w: World) {
  if (!w.sights.length) return;
  w.sights = w.sights.filter((s) => {
    const c = w.cities[s.city],
      b = s.b ? w.buildings.get(s.b) : undefined;
    if (!c.founded || w.tick >= s.until) return false;
    if (s.k !== 'charges') return true;
    // Burnt down, sold or razed in the meantime: there is nothing left to blow up.
    if (w.tick < s.at || (w.tick === s.at && b)) {
      if (!b || b.city !== s.city) return false;
      if (w.tick === s.at - SWEEP_FOR * TICKS_PER_HOUR) sweep(w, s, b);
      if (w.tick === s.at - TICKS_PER_HOUR && !storm(w)) call(w, s.who);
      if (w.tick === s.at) fire(w, s, b);
    }
    return true;
  });
}
export const sightsDTO = (w: World): SightDTO[] =>
  w.sights.map((s) => ({
    i: s.id,
    c: s.city,
    k: s.k,
    x: s.x,
    y: s.y,
    r: s.r,
    ...(s.b ? { b: s.b } : {}),
    at: s.at,
    u: s.until,
    w: w.tick < s.at - TICKS_PER_HOUR ? [] : present(w, s).map((a) => a.id),
  }));
export function blastDTO(w: World, c: City, b: Building) {
  const s = planned(w, b);
  return { cost: blastBill(w, c, b), at: s?.at ?? 0, swept: !!s?.swept, why: s ? '' : blastIssue(w, c, b) };
}
