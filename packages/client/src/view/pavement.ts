/**
 * Which pavement a walker takes. They leave on the side of the door they come from, arrive on the side of the door they
 * go to, and when these differ they cross once, straight, on the crossing of the first junction on their way.
 */

/** Sides: 1 on the right of the way, -1 on its left. `at`: how far along the route they cross, if they have to. */
export interface Plan {
  from: 1 | -1;
  to: 1 | -1;
  at: number;
  /** Length of route over which the time spent crossing is made up for. */
  span: number;
}
/** From the middle of a street to the line of walkers, in cells. */
export const LINE = 0.39;
/** A crossing is painted this far before the middle of the junction. */
export const STRIPES = 0.42;
/** Farthest detour in time: beyond, one would see them hurry. */
const EASE = 1.6;

/** On which side of the route a door opens; 0 when it is straight ahead or behind. */
export function sideOf(door: { x: number; z: number } | null, x: number, z: number, a: number): number {
  if (!door) return 0;
  const right = (x - door.x) * Math.cos(a) + (door.z - z) * Math.sin(a);
  return Math.abs(right) < 0.2 ? 0 : Math.sign(right);
}
/** `junctions`: how far along the route each one is, in order. */
export function plan(L: number, from: number, to: number, junctions: number[]): Plan {
  const a = (from || to || 1) as 1 | -1,
    b = (to || a) as 1 | -1,
    j = junctions.find((d) => d - STRIPES > 0.3 && d - STRIPES < L - 0.3),
    at = a === b ? -1 : j === undefined ? L / 2 : j - STRIPES;
  return { from: a, to: b, at, span: Math.max(0.01, Math.min(EASE, at, L - at)) };
}
/** Where somebody `e` along their route really is: how far, and from 1 (right-hand pavement) to -1 (left-hand one). */
export function whereabouts(q: Plan, e: number): { d: number; s: number } {
  if (q.at < 0 || e >= q.at + q.span) return { d: e, s: q.to };
  if (e <= q.at - q.span) return { d: e, s: q.from };
  // They walk a little faster before and after, and lose that time across the street.
  const u = ((e - q.at + q.span) / (2 * q.span)) * (2 * q.span + 2 * LINE);
  if (u < q.span) return { d: q.at - q.span + u, s: q.from };
  if (u > q.span + 2 * LINE) return { d: q.at + u - q.span - 2 * LINE, s: q.to };
  return { d: q.at, s: q.from + ((q.to - q.from) * (u - q.span)) / (2 * LINE) };
}
/** Are they at the kerb, about to step onto the street they follow? */
export function kerbside(q: Plan, e: number): boolean {
  if (q.at < 0) return false;
  const { d, s } = whereabouts(q, e);
  return s === q.from && d <= q.at && d > q.at - 0.05;
}
