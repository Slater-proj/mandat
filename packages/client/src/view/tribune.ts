/** The square on the evening of a speech: where the mayor stands, and how each one answers. Pure, from the clock alone. */
import { GATHER_AT, PART, PARTS, SPEAK_AT, type SpeechDTO, sight, TICKS_PER_HOUR } from '@mandat/shared';
import { hash } from './gaits.ts';

/** From the middle of the hall to the platform, for a building of `k` cells. */
export const platform = (k: number) => k / 2 - 0.1;
const APART = 0.2,
  STEP = 0.076,
  DEEP = 5;
/** Listeners side by side in front of the platform: on the pavement and the near half of the street, never beyond. */
const long = (all: number) => Math.max(18, Math.ceil(all / DEEP));
export function place(n: number, all: number, k: number) {
  const cols = long(all),
    row = Math.floor(n / cols);
  // From the middle outwards: a small audience stands close to the lectern.
  const c = n % cols,
    side = c % 2 ? -1 : 1;
  return { x: side * Math.ceil(c / 2) * STEP + (row % 2) * STEP * 0.5, z: k / 2 + APART + row * STEP };
}
/** The stretch of street these people stand on, seen from the middle of the hall: no traffic there tonight. */
export const shut = (x: number, z: number, all: number, k: number) =>
  Math.abs(x) < (long(all) / 2) * STEP + 0.2 && z > k / 2 && z < k / 2 + APART + DEEP * STEP + 0.12;
/** Ticks the square answers each part, and ticks the platform stays once all is said. */
const ANSWER = 2.6,
  AFTER = 6;

/** Rank of 'listen' in the list of `sendCrowd`. */
export const LISTENING = sight('listen');
/** Most people a square holds: the others are inside, at the windows. */
export const HOLDS = 160;
/** Places on a square. Whoever has one keeps it: when others come or go, a crowd does not reshuffle. */
export class Seats {
  private of = new Map<number, number>();
  /** Who is there now. Those who left free their place, newcomers take the closest to the front. */
  fill(ids: number[]) {
    const here = new Set(ids);
    for (const id of [...this.of.keys()]) if (!here.has(id)) this.of.delete(id);
    const taken = new Set(this.of.values());
    let n = 0;
    for (const id of ids) {
      if (this.of.has(id)) continue;
      while (taken.has(n)) n++;
      taken.add(n);
      this.of.set(id, n);
    }
    // Somebody left near the front: one at a time, those at the back step closer.
    const size = this.of.size;
    let far: [number, number] = [-1, -1];
    for (const e of this.of) if (e[1] > far[1]) far = e;
    if (far[1] >= size * 1.1) {
      n = 0;
      while (taken.has(n)) n++;
      taken.delete(far[1]);
      taken.add(n);
      this.of.set(far[0], n);
    }
    // Rounded up, so that rows keep their length while people arrive.
    this.all = Math.max(48, Math.ceil((Math.max(-1, ...taken) + 1) / 48) * 48);
  }
  all = 48;
  get size() {
    return this.of.size;
  }
  at(id: number) {
    return this.of.get(id) ?? -1;
  }
}
export interface Moment {
  /** The platform is up. */
  up: boolean;
  /** The mayor is on it. */
  on: boolean;
  /** The mayor is talking, not waiting for silence. */
  talks: boolean;
  /** Part being answered right now, -1 for none, and the share of the square it pleased. */
  part: number;
  share: number;
}
export function moment(s: SpeechDTO, tick: number): Moment {
  const t = tick - s.at,
    end = PARTS.length * PART,
    // The answer starts when the server has counted it: never before the words.
    part = s.heard - 1,
    since = t - s.heard * PART,
    answers = part >= 0 && since >= -1 && since < (s.heard === PARTS.length ? ANSWER * 1.6 : ANSWER);
  return {
    up: t > -(SPEAK_AT - GATHER_AT) * TICKS_PER_HOUR && t < end + AFTER,
    on: t > -3 && t < end + AFTER * 0.7,
    talks: t >= 0 && s.heard < PARTS.length && !answers,
    part: answers ? part : -1,
    share: answers ? (s.shares[part] ?? 50) : 50,
  };
}
/** What one listener does. The convinced clap, the angry call out, and those in between keep their hands in their pockets. */
export function reply(id: number, m: Moment): 'cheer' | 'boo' | 'hear' {
  if (m.part < 0) return 'hear';
  const v = hash(id * 4.7 + m.part * 13) * 100;
  return v < m.share * 0.9 ? 'cheer' : v > m.share + (100 - m.share) * 0.45 && m.share < 72 ? 'boo' : 'hear';
}
