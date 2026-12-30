/**
 * How high homes, shops and offices may climb: the limit a mayor paints with a zone, and the floors that the price of
 * the land can really carry. Nobody pays for a tower in a street where nobody wants to live.
 */
export const MAX_FLOORS = 40;
/** What a mayor can choose when drawing a zone. 0: up to the rules of the whole town. */
export const FLOOR_CHOICES = [0, 2, 4, 7, 12, 20, 30, MAX_FLOORS] as const;
/** Fewest floors of each level. Workshops are not counted in floors. */
const STEPS: Record<string, readonly [number, number, number]> = { res: [1, 3, 8], com: [1, 3, 10], off: [2, 4, 10] };
export const climbs = (type: string) => type in STEPS;
/** Highest level (1 to 3) that fits under a number of floors. */
export function levelUnder(type: string, floors: number): number {
  const s = STEPS[type];
  if (!s) return 3;
  return floors >= s[2] ? 3 : floors >= s[1] ? 2 : 1;
}
export const lowest = (type: string, lv: number) => STEPS[type]?.[lv - 1] ?? 1;
/** Floors the land can carry, from what it is worth (0 to 100). Same thresholds as the developers' own (see city.ts). */
export const carries = (worth: number) =>
  worth <= 36 ? 2 : worth <= 46 ? 7 : Math.min(MAX_FLOORS, Math.round(10 + (worth - 46) * 0.8));
/** Tallest towers builders draw by themselves: above, each floor holds that many more people. */
const USUAL: Record<string, number> = { res: 16, com: 22, off: 22 };
export const stacked = (b: { type: string; lv: number; f: number }) =>
  b.lv > 2 && USUAL[b.type] ? Math.max(1, b.f / USUAL[b.type]) : 1;
/** Floors added to a tower at one go. */
export const LIFT = 6;
