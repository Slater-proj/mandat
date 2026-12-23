import { cx, cy } from './constants.ts';

/** Scheduled transport. Lines are computed by the server; everyone reads the same timetable from the clock. */
export const LINE_KINDS = {
  bus: { name: 'Bus', speed: 0.9, gap: 72, seats: 40, pause: 6 },
  train: { name: 'Train de voyageurs', speed: 2.4, gap: 108, seats: 320, pause: 8 },
  freight: { name: 'Train de marchandises', speed: 2, gap: 216, seats: 0, pause: 10 },
  ferry: { name: 'Ferry', speed: 1.1, gap: 144, seats: 120, pause: 18 },
  cargo: { name: 'Cargo', speed: 0.8, gap: 288, seats: 0, pause: 36 },
  flight: { name: 'Avion', speed: 6, gap: 144, seats: 90, pause: 18 },
} as const;
export type LineKind = keyof typeof LINE_KINDS;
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
  /** Flight level of an air route: 0 for the lowest corridor. */
  fl?: number;
  /** No free slot on the tracks. */
  full?: boolean;
  /** Running today? Otherwise, the reason. */
  on: boolean;
  why: string;
  /** Passengers (or tons) and income of yesterday. */
  load: number;
  cash: number;
}
type Timed = Pick<LineDTO, 'k' | 'len' | 'b' | 'per' | 'ph'>;
/** Ticks needed for one full round trip, stops included. */
export const roundTrip = (l: Timed) => l.per ?? 2 * (l.len / LINE_KINDS[l.k].speed + LINE_KINDS[l.k].pause);
/** A railway line runs one train; its rhythm comes from the timetable of the whole network. */
export const vehiclesOn = (l: Timed) => (l.per ? 1 : Math.max(1, Math.floor(roundTrip(l) / LINE_KINDS[l.k].gap)));
/**
 * Position of vehicle `n` at a given time: distance from the first end and direction.
 * Vehicles ease in and out of their stops, like anything that has mass. `gone` means out of sight: parked in a depot,
 * or beyond the edge of the map.
 */
export function vehicleAt(l: Timed, n: number, tick: number) {
  const cfg = LINE_KINDS[l.k],
    run = l.len / cfg.speed,
    total = roundTrip(l),
    t = (((tick + (l.ph ?? 0) + (n * total) / vehiclesOn(l)) % total) + total) % total,
    back = t >= total / 2,
    u = back ? t - total / 2 : t;
  if (u >= run)
    return {
      d: back ? 0 : l.len,
      back,
      moving: false,
      gone: (!back && l.b < 0 && l.k !== 'bus') || u - run > (l.k === 'flight' ? 1.5 : cfg.pause),
    };
  const x = u / run,
    // Trapezoidal speed profile: a tenth of the way to accelerate, a tenth to brake.
    r = 0.1,
    v = 1 / (1 - r),
    s = x < r ? (v * x * x) / (2 * r) : x > 1 - r ? 1 - (v * (1 - x) * (1 - x)) / (2 * r) : v * (x - r / 2);
  return { d: (back ? 1 - s : s) * l.len, back, moving: true, gone: false };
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
/** Point of a route at distance `d` from its start, with the direction of the segment. */
export function pointAt(p: number[], d: number) {
  let left = Math.max(0, d);
  for (let k = 1; k < p.length; k++) {
    const x = cx(p[k - 1]),
      y = cy(p[k - 1]),
      dx = cx(p[k]) - x,
      dy = cy(p[k]) - y,
      n = Math.hypot(dx, dy) || 1;
    if (left <= n || k === p.length - 1) {
      const f = Math.min(1, left / n);
      return { x: x + dx * f, y: y + dy * f, dx: dx / n, dy: dy / n };
    }
    left -= n;
  }
  return { x: cx(p[0]), y: cy(p[0]), dx: 1, dy: 0 };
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
