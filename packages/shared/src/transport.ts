import { CELLS, cx, cy, idx } from './constants.ts';

/** Scheduled transport. Lines are computed by the server; everyone reads the same timetable from the clock. */
export const LINE_KINDS = {
  bus: { name: 'Bus', speed: 0.9, gap: 72, seats: 40, pause: 6 },
  tram: { name: 'Tramway', speed: 1.25, gap: 54, seats: 130, pause: 4 },
  metro: { name: 'Métro', speed: 2.1, gap: 30, seats: 260, pause: 4 },
  train: { name: 'Train de voyageurs', speed: 2.4, gap: 108, seats: 320, pause: 8 },
  freight: { name: 'Train de marchandises', speed: 2, gap: 216, seats: 0, pause: 10 },
  ferry: { name: 'Ferry', speed: 1.1, gap: 144, seats: 120, pause: 18 },
  cargo: { name: 'Cargo', speed: 0.8, gap: 288, seats: 0, pause: 36 },
  flight: { name: 'Avion', speed: 6, gap: 144, seats: 90, pause: 18 },
} as const;
export type LineKind = keyof typeof LINE_KINDS;
/** Lines that never leave town. */
export const URBAN: LineKind[] = ['bus', 'tram', 'metro'];
/** Lines drawn by hand: price of a stop, of a cell of tramway, of a vehicle per day, and how far people walk to a stop. */
export const ROUTES = {
  bus: { stop: 150, cell: 0, run: 55, walk: 6, name: 'Ligne de bus' },
  tram: { stop: 420, cell: 95, run: 120, walk: 8, name: 'Ligne de tramway' },
  metro: { stop: 2600, cell: 210, run: 170, walk: 10, name: 'Ligne de métro' },
} as const;
export type RouteKind = keyof typeof ROUTES;
/** Those who own an electric scooter rather than a bicycle: always the same ones, for the town and for the picture. */
export const kicks = (id: number) => id % 5 === 2;
/** Nobody digs under a small town. And two stations are never closer than this, in cells. */
export const METRO_POP = 700,
  METRO_GAP = 4;
export const MAX_ROUTES = 8,
  MAX_STOPS = 14,
  MAX_VEHICLES = 6,
  FARE = 1.1;
export const ROUTE_HUES = ['#d4553b', '#3b6fd4', '#2f9a75', '#c79a1e', '#8a56c2', '#c2568f', '#4a9fc4', '#7a7f3a'];
export interface RouteDTO {
  id: number;
  city: number;
  k: RouteKind;
  name: string;
  /** Position of its colour in ROUTE_HUES. */
  hue: number;
  stops: number[];
  veh: number;
  /** Boardings yesterday at each stop, fares and running costs. */
  riders: number[];
  cash: number;
  cost: number;
}
export interface LineDTO {
  id: string;
  k: LineKind;
  /** Cities served; -1 stands for the outside world. */
  a: number;
  b: number;
  /** Corners of the route, as cells, and its length in cells. */
  p: number[];
  len: number;
  /** Shared timetable of a railway: period and phase, so that trains never catch up with each other. */
  per?: number;
  ph?: number;
  /** Station where a train waits between two rounds: 0 the first, 1 the last. */
  rest?: 0 | 1;
  /** No platform free for that long: the train waits out of sight. */
  hide?: boolean;
  /** Flight level of an air route: 0 for the lowest corridor. */
  fl?: number;
  /** A circuit: the train always runs the same way round, and calls at the far station at this distance. */
  ring?: number;
  /** Some of the way is single track: trains cannot pass each other. */
  one?: boolean;
  /** No free slot on the tracks. */
  full?: boolean;
  /** Line drawn by a mayor: its number, its stops (cells) and how many vehicles run on it. */
  route?: number;
  stops?: number[];
  veh?: number;
  /** Depot where the buses of this line sleep, and the way from there to its first stop: corners and length. */
  yard?: { b: number; p: number[]; len: number };
  /** Aircraft that flies it, and its stands at both ends (-1: beyond the map). See planes.ts. */
  plane?: number;
  pads?: [number, number];
  /** Transport company whose vehicle runs here. */
  firm?: number;
  /** Running today? Otherwise, the reason. */
  on: boolean;
  why: string;
  /** Passengers (or tons) and income of yesterday. */
  load: number;
  cash: number;
}
type Timed = Pick<LineDTO, 'k' | 'len' | 'b' | 'per' | 'ph' | 'veh' | 'ring' | 'rest' | 'hide'>;
/** Ticks needed for one full round trip, stops included. */
export const roundTrip = (l: Timed) =>
  l.per ?? (l.ring ? 1 : 2) * (l.len / LINE_KINDS[l.k].speed) + 2 * LINE_KINDS[l.k].pause;
/** Share of the way covered after a share of the time: a tenth to accelerate, a tenth to brake. */
function eased(x: number) {
  const r = 0.1,
    v = 1 / (1 - r);
  return x < r ? (v * x * x) / (2 * r) : x > 1 - r ? 1 - (v * (1 - x) * (1 - x)) / (2 * r) : v * (x - r / 2);
}
/** The same without the brakes: for a train that runs out of the region, or comes into it, at full speed. */
const launched = (x: number) => 2 * eased(x / 2);
/** How far beyond the edge of the map a train can still be seen, in cells. */
export const HORIZON = 56;
const leaves = (l: Timed) => l.b < 0 && (l.k === 'train' || l.k === 'freight');
/** A railway line runs one train; its rhythm comes from the timetable of the whole network. */
export const vehiclesOn = (l: Timed) =>
  l.per ? 1 : (l.veh ?? Math.max(1, Math.floor(roundTrip(l) / LINE_KINDS[l.k].gap)));
/**
 * Position of vehicle `n` at a given time: distance from the first end and direction.
 * Vehicles ease in and out of their stops, like anything that has mass. `gone` means out of sight: beyond the edge of
 * the map, or waiting somewhere else because others need the platform. `past`: cells beyond the edge, as long as it can
 * be seen from the map.
 */
export function vehicleAt(
  l: Timed,
  n: number,
  tick: number,
): { d: number; back: boolean; moving: boolean; gone: boolean; past?: number } {
  const cfg = LINE_KINDS[l.k],
    run = l.len / cfg.speed,
    total = roundTrip(l),
    t = (((tick + (l.ph ?? 0) + (n * total) / vehiclesOn(l)) % total) + total) % total;
  if (l.ring) {
    // Out to the far station, a stop, then on round the circuit and home.
    const out = l.ring / cfg.speed;
    if (t < out) return { d: eased(t / out) * l.ring, back: false, moving: true, gone: false };
    if (t < out + cfg.pause) return { d: l.ring, back: false, moving: false, gone: false };
    const u = t - out - cfg.pause,
      home = run - out;
    if (u < home) return { d: l.ring + eased(u / home) * (l.len - l.ring), back: false, moving: true, gone: false };
    return { d: l.len, back: false, moving: false, gone: !!l.hide && u - home > cfg.pause };
  }
  // Trains have time to spare: they spend it at the station chosen for that. Others share it between both ends.
  const rail = l.rest !== undefined,
    turn = !rail ? total / 2 : l.rest ? total - run - cfg.pause : run + cfg.pause,
    back = t >= turn,
    u = back ? t - turn : t;
  if (u >= run && !back && leaves(l)) {
    const pace = l.len / 0.9 / run,
      home = turn - t < (turn - run) / 2,
      past = (home ? turn - t : u - run) * pace;
    return { d: l.len, back: home, moving: true, gone: true, ...(past < HORIZON && { past }) };
  }
  if (u >= run)
    return {
      d: back ? 0 : l.len,
      back,
      moving: false,
      gone:
        (!back && l.b < 0 && !URBAN.includes(l.k)) ||
        (u - run > (l.k === 'flight' ? 1.5 : cfg.pause) && (!rail || !!l.hide)),
    };
  const s = leaves(l) ? (back ? 1 - launched(1 - u / run) : launched(u / run)) : eased(u / run);
  return { d: (back ? 1 - s : s) * l.len, back, moving: true, gone: false };
}
/** Ticks a bus needs between its bay and the street. */
export const GATE = 3;
/** Is vehicle `n` of `veh` in service at this hour? One runs early and late, all of them when people go to work and home. */
export function onDuty(n: number, veh: number, hour: number) {
  if (n === 0) return hour >= 4.5 && hour < 24;
  if (n >= 2 && n >= veh * 0.6) return (hour >= 6 && hour < 10) || (hour >= 15.5 && hour < 20);
  return hour >= 5.5 && hour < 22.5;
}
export type BusSpot =
  | { at: 'line'; d: number; back: boolean }
  /** On its way from the depot, or home: `d` cells from the gate, or `gate` from 0 (in its bay) to 1 (in the street). */
  | { at: 'out' | 'in'; d: number; gate: number }
  | { at: 'bay' };
/**
 * Where bus `n` of a line is. The same one all day: it leaves its bay in time for its first round, and goes home after
 * the last. Everybody works it out from the clock.
 */
export function busAt(l: Timed & Pick<LineDTO, 'yard'>, n: number, tick: number): BusSpot {
  const veh = vehiclesOn(l),
    total = roundTrip(l),
    phase = (n * total) / veh,
    k = Math.floor((tick + phase) / total),
    start = (q: number) => q * total - phase,
    on = (q: number) => !l.yard || onDuty(n, veh, ((((start(q) % 144) + 144) % 144) * 24) / 144);
  if (on(k)) {
    const v = vehicleAt(l, n, tick);
    return { at: 'line', d: v.d, back: v.back };
  }
  const long = l.yard!.len,
    drive = Math.min(long / LINE_KINDS.bus.speed, total * 0.9 - GATE),
    /** `t`: time spent since the bay. */
    way = (at: 'out' | 'in', t: number): BusSpot => ({
      at,
      gate: Math.min(1, Math.max(0, t / GATE)),
      d: drive > 0 ? long * Math.min(1, Math.max(0, (t - GATE) / drive)) : 0,
    }),
    since = tick - start(k),
    till = start(k + 1) - tick;
  if (on(k + 1) && till < drive + GATE) return way('out', drive + GATE - till);
  if (on(k - 1) && since < drive + GATE) return way('in', drive + GATE - since);
  return { at: 'bay' };
}
/** Lowest cruising height, spacing between flight levels, and distance needed to climb, all in cells. */
export const CRUISE = 11;
export const LEVEL = 1.5;
export const CLIMB = 17;
export const LEVELS = 4;
/**
 * Height of an aircraft above the runway. As in real life each direction has its own levels, so two planes on the
 * same route pass one above the other; only the approach to a shared runway has to be timed.
 */
export function altitude(l: Pick<LineDTO, 'len' | 'b' | 'fl'>, d: number, back: boolean) {
  const top = CRUISE + LEVEL * (2 * (l.fl ?? 0) + (back ? 1 : 0)),
    // Short hops never have time to reach their level.
    reach = Math.min(CLIMB, l.len * 0.45),
    up = (x: number) => {
      const t = Math.min(1, Math.max(0, (x - 1.2) / reach));
      return top * t * t * (3 - 2 * t);
    };
  return Math.min(up(d), l.b >= 0 ? up(l.len - d) : 99);
}
/** Cells above a tunnel dug straight from station to station: neither streets nor buildings are in its way. */
export function tube(stops: number[]): number[] {
  const out: number[] = stops.slice(0, 1);
  for (let k = 1; k < stops.length; k++) {
    const [a, b] = [stops[k - 1], stops[k]],
      dx = cx(b) - cx(a),
      dy = cy(b) - cy(a),
      n = Math.max(Math.abs(dx), Math.abs(dy));
    for (let i = 1; i <= n; i++) out.push(idx(cx(a) + Math.round((dx * i) / n), cy(a) + Math.round((dy * i) / n)));
  }
  return out;
}
/** What is wrong with these stations, or ''. */
export function metroIssue(stops: number[]): string {
  if (new Set(stops).size < stops.length) return 'Une ligne ne passe qu’une fois par station';
  for (let k = 1; k < stops.length; k++)
    if (Math.hypot(cx(stops[k]) - cx(stops[k - 1]), cy(stops[k]) - cy(stops[k - 1])) < METRO_GAP)
      return 'Deux stations sont trop proches : on irait plus vite à pied';
  return '';
}
/** Point of a route at distance `d` from its start, with the direction of the segment. */
export function pointAt(p: number[], d: number) {
  let left = Math.max(0, d);
  for (let k = 1; k < p.length; k++) {
    // Cells of a viaduct are numbered above those of the ground.
    const x = cx(p[k - 1] % CELLS),
      y = cy(p[k - 1] % CELLS),
      dx = cx(p[k] % CELLS) - x,
      dy = cy(p[k] % CELLS) - y,
      n = Math.hypot(dx, dy) || 1;
    if (left <= n || k === p.length - 1) {
      const f = Math.min(1, left / n);
      return { x: x + dx * f, y: y + dy * f, dx: dx / n, dy: dy / n, high: p[k] >= CELLS || p[k - 1] >= CELLS };
    }
    left -= n;
  }
  return { x: cx(p[0] % CELLS), y: cy(p[0] % CELLS), dx: 1, dy: 0, high: p[0] >= CELLS };
}
export const AIR_KEYS = ['traffic', 'industry', 'energy', 'heating', 'fire'] as const;
export const AIR_NAMES: Record<(typeof AIR_KEYS)[number], string> = {
  traffic: 'Circulation',
  industry: 'Usines et chantiers',
  energy: 'Centrales',
  heating: 'Chauffage',
  fire: 'Incendies',
};
export type Air = Record<(typeof AIR_KEYS)[number], number>;
