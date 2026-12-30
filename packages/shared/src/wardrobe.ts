/**
 * What everybody looks like in the street, packed in one small number: the server knows who they are, the client draws
 * them. The same person is the same person everywhere: in the directory, at the wheel, and walking home.
 */
import type { BType } from './catalog.ts';

export const GARBS = [
  'plain',
  'suit',
  'police',
  'fire',
  'medic',
  'builder',
  'soldier',
  'worker',
  'farmer',
  'apron',
  'pupil',
  'cleric',
  'gang',
] as const;
export type Garb = (typeof GARBS)[number];
/** 0 child, 1 young, 2 grown up, 3 elderly. */
export type AgeBand = 0 | 1 | 2 | 3;
export interface Wear {
  woman: boolean;
  age: AgeBand;
  /** What they wear at work; anything but a uniform is worn all day. */
  garb: Garb;
  /** 0 poor, 1 in between, 2 rich. */
  means: 0 | 1 | 2;
  /** Two children or more at home: they need seats, and a boot. */
  brood?: boolean;
}
/** Never zero: zero says that somebody is gone. */
export const packWear = (q: Wear): number =>
  1 | (+q.woman << 1) | (q.age << 2) | (GARBS.indexOf(q.garb) << 4) | (q.means << 8) | (+!!q.brood << 10);
export const wearOf = (n: number): Wear => ({
  woman: !!(n & 2),
  age: ((n >> 2) & 3) as AgeBand,
  garb: GARBS[(n >> 4) & 15] ?? 'plain',
  means: Math.min(2, (n >> 8) & 3) as 0 | 1 | 2,
  brood: !!(n & 1024),
});
/** Clothes that stay at work, or on the way there. */
export const ON_DUTY: ReadonlySet<Garb> = new Set<Garb>([
  'police',
  'fire',
  'medic',
  'builder',
  'soldier',
  'worker',
  'farmer',
  'apron',
  'cleric',
]);
/** What the job in each building looks like. */
export const TRADE: Partial<Record<BType, Garb>> = {
  police: 'police',
  prison: 'police',
  fire: 'fire',
  rescue: 'fire',
  hospital: 'medic',
  clinic: 'medic',
  barracks: 'soldier',
  airbase: 'soldier',
  navy: 'soldier',
  radar: 'soldier',
  sam: 'soldier',
  hall: 'suit',
  off: 'suit',
  courthouse: 'suit',
  exchange: 'suit',
  farm: 'farmer',
  vfarm: 'farmer',
  reserve: 'farmer',
  com: 'apron',
  market: 'apron',
  temple: 'cleric',
  mine: 'builder',
  quarry: 'builder',
  well: 'builder',
  rig: 'builder',
  port: 'builder',
  ind: 'worker',
  arms: 'worker',
  coal: 'worker',
  gasplant: 'worker',
  sewer: 'worker',
  dump: 'worker',
  recycler: 'worker',
  lumber: 'worker',
  steelworks: 'worker',
  refinery: 'worker',
  carworks: 'worker',
  chipworks: 'worker',
  depot: 'worker',
  bus: 'worker',
  station: 'worker',
};
