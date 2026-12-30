/**
 * Beds. A surgery treats eight people at a time, a hospital three dozen, fewer when hands or money are short. After a
 * quake or an epidemic they all come at once: those who find no bed wait, are treated less well, and tell everybody.
 */
import { TICKS_PER_DAY } from '@mandat/shared';
import { clamp } from './rng.ts';
import { efficiency } from './works.ts';
import type { Building, World } from './world.ts';

const BEDS: Partial<Record<Building['type'], number>> = { clinic: 8, hospital: 36 };
export const isWard = (b: Building) => BEDS[b.type] !== undefined;
export const bedsOf = (w: World, b: Building) =>
  b.on && !b.dead ? Math.max(1, Math.round((BEDS[b.type] ?? 0) * efficiency(w, b) * (1 + b.ext * 0.4))) : 0;
export const patients = (b: Building) => b.ward ?? 0;
export const hasRoom = (w: World, b: Building) => patients(b) < bedsOf(w, b);
/** How well one is looked after there: 1 with a bed of one's own, less in a corridor. */
export const care = (w: World, b: Building) => clamp(bedsOf(w, b) / Math.max(1, patients(b)), 0.3, 1);
/** Somebody sets off for that place: the next one who looks for a bed knows it. */
export function booked(b: Building) {
  b.ward = patients(b) + 1;
}
/** Counts who really is there, once an hour. */
export function wardsHourly(w: World) {
  const n = new Map<number, number>();
  for (const a of w.agents.values()) if (a.act === 'clinic' && a.at) n.set(a.at, (n.get(a.at) ?? 0) + 1);
  for (const c of w.cities)
    for (const t of ['clinic', 'hospital'] as const)
      for (const b of w.of(c.id, t)) {
        b.ward = n.get(b.id) ?? 0;
        const beds = bedsOf(w, b);
        if (!beds || b.ward < beds * 1.3 || b.ward < beds + 3 || w.tick - (b.swamped ?? -1e9) < 4 * TICKS_PER_DAY)
          continue;
        b.swamped = w.tick;
        c.boost -= 0.5;
        w.say(c.id, 'city', `Urgences débordées à ${c.name} : ${b.ward} patients pour ${beds} lits`, {
          x: b.x,
          y: b.y,
        });
      }
}
