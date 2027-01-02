/**
 * Opening hours. A shop keeps those of its trade: bread at dawn, films at night, banks from Monday to Friday. Who works
 * there, who may walk in, what is lit and what the sheet of the building says all come from here.
 */
import type { BType } from './catalog.ts';
import { type Shift, type Trade, tradeOf } from './trades.ts';
import { venueOf } from './venues.ts';

export type Span = readonly [from: number, to: number];
/** What the hours depend on: the building, and nothing that changes from day to day. */
export interface Place {
  type: BType;
  lv: number;
  /** Its seed. */
  g: number;
  look?: number;
}
/** When the doors open and close, after the first and the last team. Nights are for watchmen, not for customers. */
const FIRST: Record<Shift, number> = { dawn: 6.5, day: 9, late: 11.5, evening: 17, night: 24 },
  LAST: Record<Shift, number> = { dawn: 13, day: 19, late: 21, evening: 23.5, night: 0 };
/** Public counters. */
const COUNTERS: Partial<Record<BType, { open: Span; sat: Span | null; sun: Span | null }>> = {
  hall: { open: [8.5, 18], sat: [9, 12.5], sun: null },
  school: { open: [7.5, 18], sat: null, sun: null },
  univ: { open: [7.5, 21], sat: [8, 13], sun: null },
  culture: { open: [10, 19], sat: [10, 20], sun: [10, 19] },
  library: { open: [9.5, 19], sat: [9.5, 19], sun: null },
  market: { open: [6.5, 19], sat: [6.5, 19], sun: [6.5, 13.5] },
  mall: { open: [9.5, 21], sat: [9.5, 22], sun: [10, 19] },
};
/** Trades that never close on a day off: that is when people come. */
const FEAST = /^(Café|Restaurant|Hôtel|Cinéma|Club de jazz|Salle de sport|Marché couvert|Fleuriste|Boulangerie)$/;
/** Day off: 0 on a working day, 1 on the first day of the weekend, 2 on the second and on holidays. */
export type Rest = 0 | 1 | 2;
export const restOf = (day: number, holiday = false): Rest => (holiday || day % 7 === 6 ? 2 : day % 7 === 5 ? 1 : 0);

/** Hours of a place, null when it stays shut that day, undefined when its doors never close. */
export function hoursOf(b: Place, rest: Rest): Span | null | undefined {
  const v = venueOf(b.type);
  if (v) return rest ? v.off : v.open;
  const k = COUNTERS[b.type];
  if (k) return rest === 2 ? k.sun : rest ? k.sat : k.open;
  if (b.type === 'off') return rest ? null : OFFICE;
  if (b.type !== 'com') return undefined;
  const t = tradeOf('com', b.lv, b.g, b.look);
  if (!t) return undefined;
  if (t.name === 'Hôtel') return undefined;
  // Offices: nobody signs a contract on a Sunday.
  if (b.lv === 3) return rest ? null : OFFICE;
  let week = WEEKS.get(t);
  if (!week) WEEKS.set(t, (week = [hoursOfTrade(t, 0), hoursOfTrade(t, 1), hoursOfTrade(t, 2)]));
  return week[rest];
}
const OFFICE: Span = [8.5, 18.5];
/** Worked out once per trade: every resident who looks for a shop asks for the hours of several of them. */
const WEEKS = new WeakMap<Trade, (Span | null)[]>();
function hoursOfTrade(t: Trade, rest: Rest): Span | null {
  const always = FEAST.test(t.name),
    s = t.posts.map((p) => p.shift).filter((x) => x !== 'night'),
    from = Math.min(...s.map((x) => FIRST[x])),
    to = Math.max(...s.map((x) => LAST[x]), from + 8);
  if (rest === 2 && !always) return t.name === 'Épicerie' || t.name === 'Supermarché' ? [9, 13] : null;
  return [from, Math.min(24, to)];
}
export function isOpen(b: Place, hour: number, rest: Rest): boolean {
  const h = hoursOf(b, rest);
  return h === undefined || (!!h && hour >= h[0] && hour < h[1]);
}
/** Next time the doors open, in hours from now, for a sheet. -1: they never close. */
export function opensIn(b: Place, hour: number, day: number, holiday = false): number {
  for (let d = 0; d < 8; d++) {
    const h = hoursOf(b, restOf(day + d, holiday && !d));
    if (h === undefined) return -1;
    if (h && (d || h[0] > hour)) return d * 24 + h[0] - hour;
  }
  return -1;
}
