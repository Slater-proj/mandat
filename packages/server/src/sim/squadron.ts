/**
 * The aircraft of a region, one by one. A plane belongs to its airfield, wears out with the hours it flies, goes through the
 * workshop, and is replaced some day. Water bombers answer fires (see hazards.ts); airliners each fly one line (transport.ts).
 */
import {
  airfieldOf,
  FLEET_BASES,
  FLEETS,
  type FleetRule,
  fleetRoom,
  homeStands,
  idx,
  isFleetBase,
  LINE_KINDS,
  type LineDTO,
  type PlaneDTO,
  roundTrip,
  standsOf,
} from '@mandat/shared';
import { no, ok, type Result } from './result.ts';
import type { Building, City, Crew, World } from './world.ts';

export interface Plane {
  id: number;
  stand: number;
  hours: number;
  /** Drops of a water bomber, flights of an airliner. */
  drops: number;
  /** Day it can fly again: factory, or workshop. */
  ready: number;
}
const ruleOf = (b: Building): FleetRule => FLEETS[b.type as 'rescue'];
const room = (b: Building) => fleetRoom(b.type, b.n);
/** Planes of an airfield. The first ones come with it. */
export function hangar(w: World, b: Building): Plane[] {
  b.planes ??= Array.from({ length: Math.min(room(b), ruleOf(b).first) }, (_, stand) => ({
    id: w.id(),
    stand,
    hours: 0,
    drops: 0,
    ready: 0,
  }));
  return b.planes;
}
const out = (w: World, t: Plane) => w.crews.find((k) => k.plane === t.id);
/** The freshest plane that can take off now. */
export const fit = (w: World, b: Building) =>
  hangar(w, b)
    .filter((t) => t.ready <= w.day && !out(w, t))
    .sort((p, q) => p.hours - q.hours || p.id - q.id)[0];
/** Hours are written in its book; the mechanics look at it when these say so, longer when it is old. */
function log(w: World, b: Building, t: Plane, hours: number) {
  const { check, old, shop } = ruleOf(b),
    before = Math.floor(t.hours / check);
  t.hours += hours;
  if (Math.floor(t.hours / check) > before) t.ready = w.day + shop + (t.hours > old ? 3 : 0);
}
/** A water bomber is back on its stand. */
export function landed(w: World, k: Crew) {
  const b = w.buildings.get(k.base),
    t = b?.planes?.find((q) => q.id === k.plane);
  if (!b || !t) return;
  t.drops += k.drops ?? 0;
  log(w, b, t, (w.tick - (k.since ?? w.tick)) / 6);
}
/** Airliners go to the lines of their airfield, and every line is given a stand at both ends. A plane keeps its line. */
export function assign(w: World, lines: LineDTO[]) {
  const guests = new Map<number, number>(),
    flights = lines.filter((l) => l.k === 'flight');
  for (const l of flights) {
    const [A, B] = [l.p[0], l.p[l.p.length - 1]].map((i) => w.buildings.get(w.at[i])),
      f = A && airfieldOf(A.type, A.n);
    l.plane = undefined;
    l.pads = undefined;
    if (!A || !f) continue;
    const guest = (b: Building) => {
      const q = airfieldOf(b.type, b.n)!,
        n = standsOf(q).length,
        // Whoever is wider than the stands of the place takes several of them.
        wide = Math.max(1, Math.ceil(f.scale / q.scale / 1.15)),
        k = guests.get(b.id) ?? 0;
      guests.set(b.id, k + wide);
      return Math.min(n - 1, homeStands(q) + k);
    };
    const far = l.b >= 0 && B && airfieldOf(B.type, B.n) ? guest(B) : -1;
    // The planes of a transport company are its own business: they come as guests, even at home.
    if (l.firm) {
      l.pads = [guest(A), far];
      continue;
    }
    const l1 = hangar(w, A).filter((t) => t.ready <= w.day && !flights.some((q) => q.plane === t.id)),
      t = l1.find((q) => q.id === w.pilots[l.id]) ?? l1.sort((p, q) => p.hours - q.hours || p.id - q.id)[0];
    if (!t) continue;
    w.pilots[l.id] = t.id;
    l.plane = t.id;
    l.pads = [t.stand, far];
  }
}
export function squadronDaily(w: World, c: City) {
  for (const type of FLEET_BASES)
    for (const b of w.of(c.id, type)) {
      if (b.dead || b.ready > w.tick) continue;
      const l = hangar(w, b);
      c.money -= l.length * ruleOf(b).keep;
      for (const q of w.lines) {
        const t = q.on && q.plane ? l.find((k) => k.id === q.plane) : undefined;
        if (!t) continue;
        const trips = 144 / roundTrip(q);
        t.drops += Math.round(trips * 2);
        log(w, b, t, (trips * 2 * q.len) / LINE_KINDS.flight.speed / 6);
      }
    }
}
/** What a mayor who leaves it to others wants done today: worn planes go, dry years and idle lines call for more. */
export function fleetOrder(w: World, c: City): { b: number; i: number } | null {
  for (const type of FLEET_BASES)
    for (const b of w.of(c.id, type)) {
      if (b.dead || b.ready > w.tick) continue;
      const l = hangar(w, b),
        { price, old } = ruleOf(b),
        worn = l.find((t) => t.hours > old && !out(w, t)),
        waits = w.lines.some((q) => q.k === 'flight' && q.p[0] === idx(b.x, b.y) && !q.firm && !q.plane),
        want = type === 'rescue' ? (w.flames.size > 20 ? room(b) : 2) : waits ? room(b) : 0;
      if (worn && c.money > price * 4) return { b: b.id, i: worn.id };
      // One already ordered is waited for.
      if (l.length < want && !l.some((t) => t.ready > w.day) && c.money > price * 5) return { b: b.id, i: 0 };
    }
  return null;
}
/** Buys a plane for this airfield, or sells the plane `id`. */
export function trade(w: World, c: City, base: number, id: number): Result {
  const b = w.buildings.get(base);
  if (!b || !isFleetBase(b.type) || b.city !== c.id || b.dead) return no('Pas d’aérodrome ici');
  const l = hangar(w, b),
    { price, wait, sale, old } = ruleOf(b);
  if (!id) {
    const stand = Array.from({ length: room(b) }, (_, i) => i).find((i) => !l.some((t) => t.stand === i));
    if (stand === undefined) return no('Toutes les places de stationnement sont prises');
    if (c.money < price) return no('Pas assez d’argent');
    c.money -= price;
    l.push({ id: w.id(), stand, hours: 0, drops: 0, ready: w.day + wait });
    return ok(`Avion commandé : livraison dans ${wait} jours`);
  }
  const t = l.find((q) => q.id === id);
  if (!t) return no('Cet avion n’est plus là');
  if (out(w, t)) return no('Il est en mission');
  l.splice(l.indexOf(t), 1);
  c.money += Math.round(sale * Math.max(0.2, 1 - t.hours / (old * 1.6)));
  if (b.type !== 'rescue') w.linesKey = '';
  return ok('Avion vendu');
}
export const planesDTO = (w: World): PlaneDTO[] =>
  w.cities.flatMap((c) =>
    FLEET_BASES.flatMap((type) => w.of(c.id, type))
      .filter((b) => !b.dead && b.ready <= w.tick)
      .flatMap((b) =>
        (b.planes ?? []).map((t) => {
          const k = out(w, t),
            l = b.type === 'rescue' ? undefined : w.lines.find((q) => q.plane === t.id);
          return {
            i: t.id,
            b: b.id,
            s: t.stand,
            h: Math.round(t.hours),
            n: t.drops,
            ...(k && { o: k.id }),
            ...(l && { l: l.id }),
            ...(t.ready > w.day && { d: t.ready }),
          };
        }),
      ),
  );
