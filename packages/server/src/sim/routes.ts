/**
 * Bus and tram lines drawn stop after stop by a mayor. Nothing here is a formula: passengers are citizens who really
 * travelled between two stops of the same line, and are counted as they board.
 */
import {
  CELLS,
  cx,
  cy,
  FARE,
  inMap,
  LINE_KINDS,
  type LineDTO,
  MAP,
  MAX_ROUTES,
  METRO_POP,
  metroIssue,
  ROUTE_HUES,
  ROUTES,
  type RouteDTO,
  type RouteKind,
  tube,
} from '@mandat/shared';
import { broke, mine } from './edit.ts';
import { no, ok, type Result } from './result.ts';
import { RoadNet } from './roads.ts';
import type { Building, City, World } from './world.ts';

/** Cells joined by the stops, along the streets or right under the town, or null when a street is missing. */
export function track(w: World, stops: number[], k: RouteKind = 'bus'): number[] | null {
  if (k === 'metro') return stops.every((i) => w.road[i]) ? tube(stops) : null;
  const path: number[] = [];
  for (let k = 1; k < stops.length; k++) {
    if (!w.road[stops[k]] || !w.road[stops[k - 1]]) return null;
    const p = w.roads.path(stops[k - 1], stops[k]);
    if (!p) return null;
    path.push(...(path.length ? p.slice(1) : p));
  }
  return path;
}
const depots = (w: World, c: City) => w.of(c.id, 'bus').filter((b) => b.ready <= w.tick && !b.dead);
/** Price of new works, counting only the rails that are not there yet. */
function price(w: World, k: RouteKind, stops: number[], path: number[], was: RouteDTO | undefined): number {
  const laid = new Set(
      w.routes.filter((r) => r.k === k && r.city === was?.city).flatMap((r) => track(w, r.stops, k) ?? []),
    ),
    old = new Set(was?.stops);
  return (
    stops.filter((i) => !old.has(i)).length * ROUTES[k].stop +
    new Set(path.filter((i) => !laid.has(i))).size * ROUTES[k].cell
  );
}
/** Opens a line, moves its stops, or changes the number of vehicles. */
export function layRoute(
  w: World,
  c: City,
  o: { id?: number; type: RouteKind; stops?: number[]; veh?: number },
): Result {
  const r = o.id ? w.routes.find((q) => q.id === o.id && q.city === c.id) : undefined,
    own = w.routes.filter((q) => q.city === c.id),
    k = r?.k ?? o.type;
  if (o.id && !r) return no('Ligne inconnue');
  if (!r && own.length >= MAX_ROUTES) return no(`${MAX_ROUTES} lignes au maximum`);
  if (!r && !o.stops) return no('Placez au moins deux arrêts');
  if (!r && k === 'metro' && c.pop < METRO_POP) return no(`Un métro demande une ville de ${METRO_POP} habitants`);
  if (!r && k !== 'metro' && !depots(w, c).length) return no('Il faut d’abord un dépôt de bus en service');
  if (o.stops) {
    const stops = o.stops.filter((i, n) => i !== o.stops![n - 1]);
    if (stops.length < 2) return no('Placez au moins deux arrêts');
    for (const i of stops) {
      if (!w.road[i] || w.road[i] === 3) return no('Un arrêt se pose sur une rue ou une avenue');
      if (!mine(w, c, i)) return no('Un arrêt est hors de votre territoire');
    }
    const wrong = k === 'metro' ? metroIssue(stops) : '';
    if (wrong) return no(wrong);
    const path = track(w, stops, k);
    if (!path) return no('Aucune rue ne relie ces arrêts');
    if (path.length < 5) return no('Ligne trop courte : on irait plus vite à pied');
    if (path.length > 260) return no('Ligne trop longue');
    if (k === 'tram' && path.some((i) => w.road[i] === 3)) return no('Un tramway ne roule pas sur l’autoroute');
    const cost = price(w, k, stops, path, r ?? ({ city: c.id, stops: [] as number[] } as unknown as RouteDTO));
    if (broke(c, cost)) return no(`Il manque ${Math.round(cost - c.money).toLocaleString('fr-FR')} €`);
    c.money -= cost;
    if (r) {
      r.stops = stops;
      r.riders = stops.map(() => 0);
      r.now = stops.map(() => 0);
      if (o.veh) r.veh = o.veh;
    } else {
      const used = own.map((q) => q.hue);
      const hue = Math.max(
          0,
          ROUTE_HUES.findIndex((_, i) => !used.includes(i)),
        ),
        n = own.filter((q) => q.k === k).length + 1;
      w.routes.push({
        id: w.id(),
        city: c.id,
        k,
        name: k === 'metro' ? `Métro ${n}` : k === 'tram' ? `Tram ${'ABCDEFGH'[n - 1]}` : `Ligne ${n}`,
        hue,
        stops,
        veh: o.veh ?? 2,
        riders: stops.map(() => 0),
        cash: 0,
        cost: 0,
        day: w.day,
        now: stops.map(() => 0),
      });
      while (own.some((q) => q.name === w.routes[w.routes.length - 1].name))
        w.routes[w.routes.length - 1].name += ' bis';
    }
    w.linesKey = '';
    reachable(w);
    return ok(r ? `${r.name} : nouveau tracé` : 'Ligne ouverte. Les premiers voyageurs arrivent demain.', cost);
  }
  if (o.veh) {
    r!.veh = o.veh;
    w.linesKey = '';
    return ok(`${r!.name} : ${o.veh} ${o.veh > 1 ? 'véhicules' : 'véhicule'} en service`);
  }
  return no('Rien à changer');
}
export function dropRoute(w: World, c: City, id: number): Result {
  const r = w.routes.find((q) => q.id === id && q.city === c.id);
  if (!r) return no('Ligne inconnue');
  w.routes = w.routes.filter((q) => q !== r);
  w.linesKey = '';
  reachable(w);
  return ok(`${r.name} supprimée`);
}
/** One bit per line on each cell from which people walk to one of its stops. */
export function reachable(w: World) {
  w.near.fill(0);
  w.routes.forEach((r, n) => {
    const R = ROUTES[r.k].walk;
    for (const s of r.stops)
      for (let y = -R; y <= R; y++)
        for (let x = -R; x <= R; x++)
          if (Math.abs(x) + Math.abs(y) <= R && inMap(cx(s) + x, cy(s) + y)) w.near[s + y * MAP + x] |= 1 << n;
  });
}
const nearest = (r: RouteDTO, i: number) => {
  let best = 0,
    d = 1e9;
  r.stops.forEach((s, n) => {
    const q = Math.abs(cx(s) - cx(i)) + Math.abs(cy(s) - cy(i));
    if (q < d) {
      d = q;
      best = n;
    }
  });
  return best;
};
/** Line that takes somebody from one cell to the other, if one runs today and still has room. The metro first. */
export function lineFor(w: World, from: number, to: number) {
  const both = w.near[from] & w.near[to];
  if (!both) return null;
  let best: { r: World['routes'][number]; a: number } | null = null;
  for (let n = 0; n < w.routes.length; n++) {
    if (!(both & (1 << n))) continue;
    const r = w.routes[n];
    if (!r.live) continue;
    const a = nearest(r, from),
      b = nearest(r, to);
    if (a === b || r.now[a] >= r.live) continue;
    if (r.k === 'metro') return { r, a };
    best ??= { r, a };
  }
  return best;
}
/** The way from a depot to the first stop of a line. */
export function yardOf(w: World, d: Building, to: number): LineDTO['yard'] {
  const gate = d.road >= 0 ? d.road : w.access(d),
    p = gate >= 0 && gate !== to ? w.roads.path(gate, to) : null;
  return { b: d.id, p: p ? RoadNet.corners(p) : [to], len: p ? p.length - 1 : 0 };
}
/** The lines as the timetable wants them. */
export function drawnLines(w: World): LineDTO[] {
  const out: LineDTO[] = [];
  for (const r of w.routes) {
    const c = w.cities[r.city],
      d = r.k === 'metro' ? undefined : depots(w, c)[0],
      path = track(w, r.stops, r.k);
    // Without a depot or a street the line stays on the map, stopped, with the reason.
    const p = r.k === 'metro' ? r.stops : (path ?? r.stops);
    let len = 0;
    for (let k = 1; k < p.length; k++) len += Math.hypot(cx(p[k]) - cx(p[k - 1]), cy(p[k]) - cy(p[k - 1]));
    out.push({
      id: `${r.k}${d?.id ?? 0}-r${r.id}`,
      k: r.k,
      a: r.city,
      b: -1,
      p: path && r.k !== 'metro' ? RoadNet.corners(path) : p,
      len: Math.round(len * 100) / 100,
      on: true,
      why: '',
      load: 0,
      cash: 0,
      route: r.id,
      stops: r.stops,
      veh: r.veh,
      ...(r.k === 'bus' && d && path && { yard: yardOf(w, d, r.stops[0]) }),
    });
  }
  return out;
}
/** Seats offered at each stop in a day. */
export function capacity(r: { k: RouteKind; veh: number }, len: number) {
  const k = LINE_KINDS[r.k];
  return Math.round((r.veh * k.seats * 144) / (2 * (len / k.speed + k.pause)) / 3);
}
/** Closes the day of every line: passengers become figures, fares and costs. */
export function routesDaily(w: World) {
  for (const l of w.lines) {
    const r = l.route ? w.routes.find((q) => q.id === l.route) : undefined;
    if (!r) continue;
    const c = w.cities[r.city],
      n = r.now.reduce((a, b) => a + b, 0);
    r.riders = r.now;
    r.now = r.stops.map(() => 0);
    r.live = l.on ? capacity(r, l.len) : 0;
    r.cash = Math.round(n * (c.policies.includes('freeBus') ? 0 : FARE));
    r.cost = l.on ? r.veh * ROUTES[r.k].run : 0;
    l.load = n;
    l.cash = r.cash;
  }
}
/** Running costs of a city's lines. */
export const routesCost = (w: World, c: City) => w.routes.reduce((s, r) => s + (r.city === c.id ? r.cost : 0), 0);
/** Stops bring public transport to the streets around them. */
export function stopsCover(w: World) {
  const lay = w.cover.transit;
  if (!w.routes.length) return;
  for (let i = 0; i < CELLS; i++) {
    const m = w.near[i];
    if (!m) continue;
    for (let n = 0; n < w.routes.length; n++) if (m & (1 << n) && w.routes[n].live) lay[i] = Math.max(lay[i], 80);
  }
}
