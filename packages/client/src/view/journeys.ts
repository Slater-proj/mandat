/**
 * Trips as the eye follows them. In the simulation a day lasts a minute and a half, so that an errand takes a second;
 * nobody could walk that fast. The map plays each trip at a natural pace instead, and lets it finish: people are seen
 * leaving a door, walking all the way, and going in. A new trip waits for the end of the one on show.
 */
import { cx, cy, MAP, type TripDTO } from '@mandat/shared';
import { length } from './bends.ts';

/** Cells per second on foot, by car, by bus, by bicycle, by motorbike. A cell is about twelve metres. */
export const PACE = [0.24, 1.35, 1.15, 0.72, 1.6];
/** How fast each way of walking goes, see `gait` in HUMOURS: ordinary, brisk, dragging, bouncing, erratic, stooped. */
export const STEP = [1, 1.28, 0.76, 1.08, 0.95, 0.86];
/** Nobody stays on the road longer than this, in seconds: long errands are run a little faster. */
const LONGEST = 48;
/** A car waits along the kerb for a while before it is put away, in seconds. */
export const PARKED = 7;

export interface Journey extends TripDTO {
  /** Distance done and total, in cells. */
  e: number;
  L: number;
  /** Natural speed. */
  v: number;
  /** Seconds spent at the kerb once arrived. */
  rest: number;
  /** Seconds since departure, for doors and fades. */
  age: number;
  /** Moved by the traffic, which knows about junctions and queues. */
  driven: boolean;
  next: TripDTO | null;
  /** On foot: waiting at the kerb, for how long, and sidestep to let others by. */
  held: boolean;
  stood: number;
  side: number;
}
export function journey(t: TripDTO, done = 0): Journey {
  const L = length(t.p);
  return {
    ...t,
    e: L * Math.min(1, Math.max(0, done)),
    L,
    v: Math.max(PACE[t.m] * (t.m ? 1 : (STEP[t.g ?? 0] ?? 1)), L / LONGEST),
    rest: 0,
    age: 0,
    driven: false,
    next: null,
    held: false,
    stood: 0,
    side: 0,
  };
}
/** Seconds until the next person can come out, by starting cell. A door lets people through one after the other. */
const doors = new Map<number, number>();
const DOOR = 0.22,
  GATE = 0.6,
  /** Even the largest factory is empty after this long: several doors open. */
  EMPTIED = 24;
function queue(j: Journey): Journey {
  if (outward({ ...j, p: [j.p[0]] })) return j;
  const at = j.p[0],
    d = doors.get(at) ?? 0;
  j.age = -Math.min(d, EMPTIED * (0.7 + 0.3 * (((j.i * 7919) % 97) / 97)));
  doors.set(at, d + (j.m ? GATE : DOOR));
  return j;
}
/** Not out of the door yet. */
export const inside = (j: Journey) => j.age < 0;
/** A trip starts now, or after the one still on show. */
export function depart(all: Map<number, Journey>, t: TripDTO) {
  const j = all.get(t.i);
  // The little ones follow whoever holds their hand, whatever they were doing.
  if (t.w) all.set(t.i, journey(t));
  else if (j && !j.rest) j.next = t;
  else all.set(t.i, queue(journey(t)));
}
/** `dt`: seconds, already multiplied by the speed of the game. */
export function advance(all: Map<number, Journey>, dt: number) {
  if (!dt) return;
  for (const [c, d] of doors) d > dt ? doors.set(c, d - dt) : doors.delete(c);
  for (const [id, j] of all) {
    const by = guide(all, j);
    if (by) {
      Object.assign(j, { e: by.e, age: by.age, rest: 0 });
      continue;
    }
    // The parent is still busy with an earlier errand: the child waits indoors.
    if (j.w && all.get(j.w)?.next?.s === j.s) {
      j.age = -1;
      continue;
    }
    j.age += dt;
    if (j.age < 0) continue;
    // Somebody expected elsewhere hurries up.
    if (!j.driven && !j.held) j.e += j.v * (j.next ? 1.35 : 1) * dt;
    j.driven = false;
    if (j.e < j.L - 0.02) continue;
    j.e = j.L;
    j.rest += dt;
    // Between two errands they stay inside for a moment; the car waits at the kerb if it leaves from there.
    if (j.next && j.rest > (outward(j) ? 0 : pause(id))) all.set(id, queue(journey(j.next)));
    else if (!j.next && j.rest > (wheels(j) && !outward(j) ? PARKED : 0)) all.delete(id);
  }
}
/** The person who holds the hand of this one, when both are on the same way. */
export const guide = (all: Map<number, Journey>, j: Journey) => {
  const by = j.w ? all.get(j.w) : undefined;
  return by?.s === j.s ? by : undefined;
};
const wheels = (j: Journey) => j.m === 1 || j.m === 4;
const pause = (id: number) => 5 + ((id * 7919) % 97) / 8;
/** The last cell is on the edge of the map: the road goes on, and so do they. */
export const outward = (j: TripDTO) => {
  const i = j.p[j.p.length - 1],
    x = cx(i),
    y = cy(i);
  return x === 0 || y === 0 || x === MAP - 1 || y === MAP - 1;
};
/** How much of somebody shows: nobody pops in or out, they step through a door. */
export const shown = (j: Journey) => {
  if (j.age < 0) return 0;
  const come = Math.min(1, j.age / 0.5 + 0.05);
  if (outward(j)) return j.rest ? 0 : come;
  if (!wheels(j)) return Math.min(come, j.rest ? 0 : (j.L - j.e) / j.v / 0.5 + 0.05);
  const stays = j.next && j.next.p[0] === j.p[j.p.length - 1];
  return Math.max(0, Math.min(come, stays ? 1 : (PARKED - j.rest) / 0.6));
};
