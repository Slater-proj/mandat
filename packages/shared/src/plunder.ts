/** Marvels carried off after a victory: what can be moved, for how much, and how long it takes. */
import { type Marvel, type MarvelId, marvelHours } from './marvels.ts';

/** Cut in the rock, heaped up on site or as large as a district: nobody has found the crates for these. */
const ROOTED: ReadonlySet<string> = new Set<MarvelId>(['giza', 'petra', 'angkor', 'heaven', 'marina', 'burj']);
export const rooted = (t: string) => ROOTED.has(t);
/** Days left to the winner to help itself. */
export const SPOILS_DAYS = 6;
/** Share of the price of the marvel paid to take it down and carry it. A third more without engineers of one's own. */
export const HAUL = { cost: 0.18, civil: 1.35, back: 0.1, plea: 0.25 };
export const haulPrice = (d: Marvel, engineers: boolean) =>
  Math.round((d.cost * HAUL.cost * (engineers ? 1 : HAUL.civil)) / 100) * 100;
export const backPrice = (d: Marvel) => Math.round((d.cost * HAUL.back) / 100) * 100;
/** What a town offers to get its marvel back. */
export const pleaPrice = (d: Marvel) => Math.round((d.cost * HAUL.plea) / 100) * 100;
/** Hours to number the stones and take them down, to drive `cells`, and to put everything up again. */
export const takeHours = (d: Marvel) => Math.round(marvelHours(d) * 0.4);
export const roadHours = (cells: number) => Math.round(18 + cells * 0.25);
export const raiseHours = (d: Marvel) => Math.round(marvelHours(d) * 0.5);

/** `taking`: under scaffolding where it stood. `road`: in crates, on lorries. `crates`: waits for a plot. `stands`: up again. */
export type LootPhase = 'taking' | 'road' | 'crates' | 'stands';
export interface Loot {
  id: number;
  t: MarvelId;
  phase: LootPhase;
  /** Building it is, or was, while it stands. */
  b: number;
  /** Town it was first taken from, -1 when that town is no more. */
  from: number;
  /** Town that has it, or will have it. */
  to: number;
  /** On its way back to where it was taken. */
  home: boolean;
  /** Ticks. */
  since: number;
  until: number;
  /** State of the stones, 0 to 100. */
  hp: number;
  /** Corners of the road of the convoy. Empty: by sea and by air, out of sight. */
  way: number[];
  /** Money offered by the first town for its return, until that day. */
  plea: { sum: number; until: number } | null;
}
/** Right of a winner to take one marvel from the loser. */
export interface Spoil {
  city: number;
  from: number;
  /** The loser had started the war. */
  asked: boolean;
  until: number;
}
export interface PlunderDTO {
  loot: Loot[];
  /** Those of the reader's town. */
  spoils: Spoil[];
}
