/**
 * One scale for the whole town: a cell is fourteen metres, for houses and streets as for people, cars, machines and
 * weapons. Whatever falls, rolls or pushes reckons in real units.
 */
export const METRES = 14;
/** Gravity, in m/s² and in cells/s². */
export const G = 9.81;
export const GRAVITY = G / METRES;
/** Cells per second, shown as km/h. */
export const KMH = METRES * 3.6;
export const clamp = (v: number, a: number, b: number) => (v < a ? a : Math.min(v, b));
