/**
 * Looks at a picture the way a player does and says what goes through what. The journeys of scripts/e2e.mjs call it over
 * a living town: a version where a bicycle stands in a wall or a passer-by in a car does not go out.
 */
import type * as T from 'three';
import { type Contact, GIRTH, type Hull, inside, overlap } from './contact.ts';
import { placed } from './hulls.ts';

export interface Clash {
  /** What goes through what. */
  a: string;
  b: string;
  x: number;
  z: number;
  /** Place and heading of the other one, when it has some: enough to understand without the picture. */
  other?: number[];
}
/** Vehicles: what must never touch anything. The rest of the hulls, posts and stalls, only keeps people out. */
const ROLLS = /^(car|two|town):/;
export function audit(
  meshes: readonly T.InstancedMesh[],
  contact: Contact,
  wall: (x: number, z: number) => boolean,
  ground: (x: number, z: number) => number,
  tx: number,
  tz: number,
  R: number,
): Clash[] {
  const out: Clash[] = [],
    all: (Hull & { k: string })[] = [];
  for (const m of meshes) for (const h of placed(m, tx, tz, R)) all.push({ ...h, k: m.name || 'thing' });
  const say = (a: string, b: string, x: number, z: number, o?: Hull) =>
    out.push({ a, b, x: +x.toFixed(3), z: +z.toFixed(3), other: o && [o.x, o.z, o.a].map((v) => +v.toFixed(2)) });
  for (const [id, s] of contact.here()) {
    if (s.fixed || Math.abs(s.x - tx) > R || Math.abs(s.z - tz) > R) continue;
    // A shoulder that brushes past is life; half a body is not.
    const h = all.find((o) => s.y < o.y + o.tall - 0.02 && s.y > o.y - 0.15 && inside(o, s.x, s.z, GIRTH * 0.5));
    if (h) say(`person ${id}`, h.k, s.x, s.z);
    else if (wall(s.x, s.z)) say(`person ${id}`, 'wall', s.x, s.z);
  }
  const wheels = all.filter((h) => ROLLS.test(h.k));
  wheels.forEach((h, i) => {
    // On a bridge, or on the floor of a car park, walls are those of another level.
    if (Math.abs(h.y - ground(h.x, h.z)) < 0.05) {
      const [s, c] = [Math.sin(h.a), Math.cos(h.a)],
        hit = [-0.92, -0.45, 0, 0.45, 0.92].some((v) =>
          [-0.85, 0.85].some((u) => wall(h.x + u * h.wide * c + v * h.long * s, h.z - u * h.wide * s + v * h.long * c)),
        );
      if (hit) say(h.k, 'wall', h.x, h.z);
    }
    for (const o of all) {
      if (o === h || (ROLLS.test(o.k) && wheels.indexOf(o) < i)) continue;
      if (Math.abs(o.x - h.x) + Math.abs(o.z - h.z) < 1.5 && overlap(h, o, 0.015)) say(h.k, o.k, h.x, h.z, o);
    }
  });
  return out;
}
