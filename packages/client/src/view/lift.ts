/**
 * From the steps of the map to the height of the picture. Plains, towns and valleys rise by the same step; past the last
 * villages every step counts for more, so that a summit stands far above the roofs without any street getting steeper.
 */
export const HS = 0.34;
/** Step from which mountains grow faster, and how fast. */
const [FOOT, STEEP] = [13, 0.027];
export const lift = (step: number) => HS * (step > FOOT ? step + STEEP * (step - FOOT) ** 2 : step);

/** Step from which bare rock breaks into ridges and gullies, and how many more it takes to be at its roughest. */
export const ROUGH = 16;
const FULL = 12;
const hash = (x: number, y: number) => {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  },
  soft = (t: number) => t * t * (3 - 2 * t);
function noise(x: number, y: number) {
  const [X, Y] = [Math.floor(x), Math.floor(y)],
    [u, v] = [soft(x - X), soft(y - Y)],
    a = hash(X, Y) * (1 - u) + hash(X + 1, Y) * u,
    b = hash(X, Y + 1) * (1 - u) + hash(X + 1, Y + 1) * u;
  return a * (1 - v) + b * v;
}
/** 1 on the crest of a ridge, 0 at the bottom of a gully. */
const ridge = (x: number, y: number) => 1 - Math.abs(noise(x, y) * 2 - 1);
/**
 * What the weather has carved out of the high ground at a corner of the map, to add to its height. The map knows whole
 * steps only: without this, a summit is a smooth cone.
 */
export function crags(x: number, y: number, step: number): number {
  const k = Math.min(1, Math.max(0, (step - ROUGH) / FULL));
  if (!k) return 0;
  // The ridges wander: straight ones would show the grid.
  const [a, b] = [x + noise(x * 0.21, y * 0.21) * 5, y + noise(x * 0.21 + 40, y * 0.21 + 9) * 5];
  return soft(k) * ((ridge(a * 0.17, b * 0.17) - 0.62) * 3.1 + (ridge(a * 0.37 + 11, b * 0.37 + 3) - 0.5) * 1.3);
}
