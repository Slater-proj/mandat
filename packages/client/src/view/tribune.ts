/** The square on the evening of a speech: where the mayor stands, and how each one answers. Pure, from the clock alone. */
import { GATHER_AT, PART, PARTS, SPEAK_AT, type SpeechDTO, TICKS_PER_HOUR } from '@mandat/shared';
import { hash } from './gaits.ts';

/** Rank of 'listen' in the list of `sendCrowd`. */
export const LISTENING = 17;
/** From the middle of the hall to the platform, for a building of `k` cells; the first row stands this much further. */
export const platform = (k: number) => k / 2 - 0.1;
export const APART = 0.13;
/** Ticks the square answers each part, and ticks the platform stays once all is said. */
const ANSWER = 2.6,
  AFTER = 6;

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
