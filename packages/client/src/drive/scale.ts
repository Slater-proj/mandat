/**
 * One scale for everything seen from the ground. The eye of a soldier stands 1.72 m high and 0.172 cells high in the
 * picture: at the height of a man, a cell is ten metres. Whatever falls, rolls or pushes reckons in real units.
 */
export const METRES = 10;
/** Gravity, in m/s² and in cells/s². */
export const G = 9.81;
export const GRAVITY = G / METRES;
/** Cells per second, shown as km/h. */
export const KMH = METRES * 3.6;
export const clamp = (v: number, a: number, b: number) => (v < a ? a : Math.min(v, b));
