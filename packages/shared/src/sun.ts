/** The course of the sun: the sky of the client and the solar parks of the server read the same one. */
/** Sunrise and sunset: short days in the middle of winter, long ones in the middle of summer. */
export function sunHours(turn: number) {
  const cold = Math.cos(((turn - 0.5) / 4) * Math.PI * 2);
  return { rise: 6.4 + 1.7 * cold, set: 19.3 - 2.1 * cold };
}
/** Height of the sun, 1 at noon, below 0 at night. */
export function sunHeight(h: number, turn: number) {
  const { rise, set } = sunHours(turn);
  if (h >= rise && h <= set) return Math.sin(((h - rise) / (set - rise)) * Math.PI);
  const down = 24 - set + rise,
    since = h > set ? h - set : h + 24 - set;
  return -Math.sin((since / down) * Math.PI);
}
/** Share of their power that panels give at an hour: nothing at night, all of it for a good part of the day. */
export const sunshine = (h: number, turn: number) => Math.min(1, Math.max(0, sunHeight(h, turn) * 1.5));
/** The same around the clock, for a town that keeps the light of noon in batteries. */
export const BANKED = 0.6;
/**
 * Share of its full demand that a building draws at an hour: homes in the evening, desks and counters by day. Plants are
 * planned for the full demand, so a town that covers it is never caught out.
 */
export function draws(type: string, h: number) {
  const night = h < 6 || h >= 22.5;
  if (type === 'res') return night ? 0.55 : h < 9 ? 0.95 : h < 17 ? 0.75 : 1;
  if (type === 'com' || type === 'off') return h >= 8 && h < 20 ? 1 : 0.4;
  if (type === 'ind') return h >= 6 && h < 22 ? 1 : 0.6;
  return 1;
}
