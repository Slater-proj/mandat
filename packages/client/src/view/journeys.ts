/**
 * Trips as the eye follows them. They run on the clock of the town: a way to work lasts as long in hours of the town at ×16
 * as at ×1. People are seen leaving a door, walking all the way, and going in; whoever falls behind hurries up where
 * somebody looks, and is where the town says everywhere else.
 */

import { cx, cy, MAP, type TripDTO } from '@mandat/shared';
import { length } from './bends.ts';
import type { Manoeuvre } from './manoeuvre.ts';
import type { Plan } from './pavement.ts';

/** Cells per second on foot, by car, by bus, by bicycle, by motorbike, by lorry. A cell is about fourteen metres. */
export const PACE = [0.11, 1.1, 0.95, 0.55, 1.25, 0.9];
/** How fast each way of walking goes, see `gait` in HUMOURS: ordinary, brisk, dragging, bouncing, erratic, stooped. */
export const STEP = [1, 1.28, 0.76, 1.08, 0.95, 0.86];
/** Nobody stays on the road longer than this, in seconds: long errands are run a little faster. On foot, then on wheels. */
const LONGEST = [170, 75];
/** Seconds from the door to one's car, and from the car to the door, as long as nobody has measured the way (see `reach`). */
export const BOARD = 2.6;
/** Getting in or out of a car takes this long; nobody walks longer than that to theirs. */
const STEP_IN = 1.1,
  LONG_WALK = 14;

/** Seconds of a tick when a second is worth a minute. */
const TICK = 10,
  /** On foot, as many times the natural pace and no more: a brisk step, seen from above. */
  BRISK = 2.6;
/** What the clock of the town says to those on the way. */
export interface Clock {
  /** Ticks, with a fraction. */
  now: number;
  /** How many minutes of the town a second is worth. */
  haste: number;
  /** Close to the player in the street, everybody moves as in life. */
  calm?: boolean;
  /** Is this one on the picture? */
  seen: (j: Journey) => boolean;
}
/**
 * Speed of a trip for a minute of the town per second. On foot, fast enough to be there on time. At the wheel the natural
 * pace is ahead of the clock: the faster time runs, the closer to the clock one drives.
 */
export function rate(j: Journey, c: Clock): number {
  if (c.calm || !j.due) return j.easy;
  if (!j.m) return Math.min(j.easy * BRISK, Math.max(j.easy, j.due * 1.04));
  if (c.haste > EXPRESS) return j.due * 1.04;
  return Math.max(j.due * 1.25, j.easy);
}
/** From this pace on, nobody can tell a crossroads from another: traffic runs on its timetable. See `Express`. */
export const EXPRESS = 9;

export interface Journey extends TripDTO {
  /** Distance done and total, in cells. */
  e: number;
  L: number;
  /** Speed on show, its natural speed, and the one that gets there on time, for a minute of the town per second. */
  v: number;
  easy: number;
  due: number;
  /** Seconds spent at the kerb once arrived. */
  rest: number;
  /** Seconds since departure, for doors and fades. */
  age: number;
  /** Moved by the traffic, which knows about junctions and queues. */
  driven: boolean;
  /** Smallest and largest x, then z, of its way: see `crosses`. */
  box?: [number, number, number, number];
  /** Ready to go, but the way out is not free yet: it is still where it was parked. */
  stuck?: boolean;
  next: TripDTO | null;
  /** Seconds between the door and the vehicle, before leaving and once there, when somebody watches. */
  walk?: [number, number];
  /** On foot: waiting at the kerb, for how long, and sidestep to let others by. */
  held: boolean;
  stood: number;
  side: number;
  /** Places where the vehicle stands before and after, once known: see kerb.ts. */
  ends?: { from: Place | null; to: Place | null };
  /** Places that the route does not touch: nobody swings from one street into another. */
  afar?: { from: boolean; to: boolean };
  /** How it drives out of the first one and into the second one, once drawn: see `berth` in traffic.ts. */
  moves?: { from?: Move | null; to?: Move | null };
  /** Coming from elsewhere: where it crosses the edge of the map, and which way. */
  edge?: Place;
  /** On foot: where they were already standing when the trip began, if somebody saw them. */
  from?: Place;
  /** On foot: which pavement, and where they cross. */
  plan?: Plan;
  /** On foot: the doors they come from and go to, once looked up. */
  doors?: (Place | null)[];
}
export interface Move {
  way: Manoeuvre;
  den: boolean;
  shed?: { id: number; x: number; z: number; a: number };
}
interface Place {
  x: number;
  z: number;
  a: number;
}
export function journey(t: TripDTO, done = 0): Journey {
  const L = length(t.p),
    easy = Math.max(PACE[t.m] * (t.m ? 1 : (STEP[t.g ?? 0] ?? 1)), L / LONGEST[+(t.m > 0)]);
  return {
    ...t,
    e: L * Math.min(1, Math.max(0, done)),
    L,
    v: easy,
    easy,
    due: t.d > 0 ? L / (t.d * TICK) : 0,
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
  if (inward(j)) {
    // Somebody from elsewhere is seen coming down the road, one behind the other.
    if (j.m !== 1 && j.m !== 4 && j.m !== 5) return j;
    const at = -j.p[0] - 1,
      d = Math.min(EMPTIED, doors.get(at) ?? 0);
    j.age = -APPROACH - d;
    doors.set(at, d + 0.55);
    return j;
  }
  // One walks to the car before the car moves.
  const walk = wheels(j) && j.f ? BOARD : 0;
  const at = j.p[0],
    d = doors.get(at) ?? 0;
  j.age = -walk - Math.min(d, EMPTIED * (0.7 + 0.3 * (((j.i * 7919) % 97) / 97)));
  doors.set(at, d + (j.m ? GATE : DOOR));
  return j;
}
/** How fast one drives beyond the edge of the map, in cells per second, and how long somebody is seen coming. */
export const AFAR = 2.4,
  APPROACH = 17;
/** Does its way come within `r` cells of a place? A way is made of straight lines: its corners are enough. */
export function crosses(j: Journey, x: number, z: number, r: number): boolean {
  if (!j.box) {
    const X = j.p.map(cx),
      Z = j.p.map(cy);
    j.box = [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)];
  }
  const [a, b, c, d] = j.box;
  return x + r > a && x - r < b && z + r > c && z - r < d;
}
/** Not out of the door yet. */
export const inside = (j: Journey) => j.age < 0;
/**
 * A trip starts now, or after the one still on show. `over`: seconds until the next news of the town. Those who leave
 * within the same ten minutes do not all leave at the first second of them.
 */
export function depart(all: Map<number, Journey>, t: TripDTO, over = 0) {
  const j = all.get(t.i);
  // The little ones follow whoever holds their hand, whatever they were doing.
  if (t.w) all.set(t.i, journey(t));
  else if (j && !j.rest) j.next = t;
  else {
    const q = queue(journey(t));
    if (!inward(q)) q.age -= (((t.i * 7919) % 97) / 97) * Math.min(12, over);
    all.set(t.i, q);
  }
}
/** `dt`: seconds, already multiplied by the speed of the game. */
export function advance(all: Map<number, Journey>, dt: number, clock?: Clock) {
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
    if (clock && j.d > 0) {
      j.v = rate(j, clock);
      const on = (clock.now - j.s) / j.d;
      // Behind the clock where nobody looks: where the town says, at once. Nothing piles up for days.
      if (on > 0 && j.e < j.L * Math.min(1, on) - 0.05 && !clock.seen(j)) {
        j.age = Math.max(j.age, 0);
        j.e = j.L * Math.min(1, on);
      }
    }
    if (j.age < 0) continue;
    // Somebody expected elsewhere hurries up.
    // One leaves at a moment of this picture, not at its beginning.
    if (!j.driven && !j.held) j.e += j.v * (j.next ? 1.35 : 1) * Math.min(dt, j.age);
    j.driven = false;
    if (j.e < j.L - 0.02) continue;
    j.e = j.L;
    j.rest += dt;
    // Between two errands they stay inside for a moment; the car waits at the kerb if it leaves from there.
    if (j.next && j.rest > (outward(j) ? 0 : pause(id) * (clock && clock.now > j.next.s + 1 ? 0.15 : 1)))
      all.set(id, queue(journey(j.next)));
    else if (!j.next && j.rest > (wheels(j) && !outward(j) ? boards(j, 1) : 0)) all.delete(id);
  }
}
/** The person who holds the hand of this one, when both are on the same way. */
export const guide = (all: Map<number, Journey>, j: Journey) => {
  const by = j.w ? all.get(j.w) : undefined;
  return by?.s === j.s ? by : undefined;
};
export const wheels = (j: TripDTO) => j.m === 1 || j.m > 2;
const pause = (id: number) => 5 + ((id * 7919) % 97) / 8;
/** The last cell is on the edge of the map: the road goes on, and so do they. */
export const outward = (j: TripDTO) => {
  const i = j.p[j.p.length - 1],
    x = cx(i),
    y = cy(i);
  return x === 0 || y === 0 || x === MAP - 1 || y === MAP - 1;
};
/** The first cell is: they come from elsewhere. */
export const inward = (j: TripDTO) => outward({ ...j, p: [j.p[0]] });
/** Is somebody on the way right now? Nobody shrinks or fades: they come out of a door, and go in through another. */
export const afoot = (j: Journey) => j.age >= 0 && !j.rest;
const boards = (j: Journey, end: 0 | 1) => j.walk?.[end] || BOARD;
/** Cars have a door to open and a seat to slide into; one swings a leg over anything else. */
const seat = (j: TripDTO) => (j.m === 1 || j.m === 5 ? STEP_IN : 0);
/**
 * Between the door and the vehicle: 0 at the door, 1 beside the vehicle, 2 at the wheel. Null when they are not there.
 */
export function boarding(j: Journey): number | null {
  if (!wheels(j)) return null;
  const end = j.age < 0 ? 0 : 1,
    all = boards(j, end),
    left = end ? j.rest : -j.age,
    sit = seat(j);
  if (end ? !j.rest || !j.t || left >= all : !j.f || left >= all) return null;
  return left < sit ? 2 - left / sit : 1 - (left - sit) / (all - sit);
}
/**
 * The way to the vehicle has been seen: `far` cells, walked at the pace of anybody else. True when that changes the
 * moment they leave the door: they are not out yet.
 */
export function reach(j: Journey, far: number): boolean {
  const end = j.age < 0 ? 0 : 1;
  if (j.walk?.[end]) return false;
  j.walk ??= [0, 0];
  j.walk[end] = Math.min(LONG_WALK, Math.max(0.4, far / (PACE[0] * (STEP[j.g ?? 0] ?? 1)))) + seat(j);
  if (end) return false;
  // Whoever comes out later leaves later.
  j.age -= Math.max(0, j.walk[0] - BOARD);
  return true;
}

// --- Vehicles at rest ---
/** What stands where, as the server tells it: one number for the owner and the kind (1 car, 3 bicycle, 4 motorbike). */
export const keyOf = (id: number, kind: number) => id * 8 + kind;
/** Bicycles of the town have no owner: their numbers are below zero. */
export const ownerOf = (key: number) => (key < 0 ? 0 : key >> 3);
export const kindOf = (key: number) => (key < 0 ? 3 : key & 7);
