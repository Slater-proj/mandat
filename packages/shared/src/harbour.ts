/**
 * Harbours. A port is not a slab in a meadow near the water: it is a platform won over the shore, partly cut into the
 * land and partly filled into the sea, that ends in a straight quay above dredged water. The server builds it, the browser
 * shows beforehand which side the quay will be on: both read it here.
 */
import { type BType, BUILDINGS } from './catalog.ts';
import { MAP, WATER } from './constants.ts';
import { frontOf, type Side } from './frontage.ts';

const QUAYS = new Set<BType>(['port', 'navy']);
/** Is this a harbour with a quay? Plots of older games are smaller, and stand near the water without touching it. */
export const isHarbour = (t: BType, n = BUILDINGS[t].size) => QUAYS.has(t) && n >= BUILDINGS[t].size;
/** Cells of deep water kept in front of a quay, and how deep, in steps of height. */
export const BASIN = 3,
  DRAUGHT = 2;
/** Highest ground a port is cut into, and highest street it can be reached from, above the water. */
export const CUTTING = 6,
  RAMP = 3;

/** Out of the plot on each side, and along the quay, from the berth of the freighters to the ferries. */
const OUT = [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ] as const,
  ALONG = [
    [-1, 0],
    [0, 1],
    [1, 0],
    [0, -1],
  ] as const;
interface Plot {
  x: number;
  y: number;
  n: number;
}
/** The quay of a harbour in cells: middle of its edge, the way out to sea, the way along it, and the heading of a hull. */
export function quayOf(b: Plot, side: Side) {
  const [u, v] = OUT[side],
    [a, c] = ALONG[side];
  return {
    x: b.x + b.n / 2 + (u * b.n) / 2,
    z: b.y + b.n / 2 + (v * b.n) / 2,
    ...{ u, v, a, c },
    head: Math.atan2(a, c),
    /** Turns a drawing whose sea lies towards -z so that it faces this quay. */
    turn: [Math.PI, -Math.PI / 2, 0, Math.PI / 2][side],
  };
}
/** The cell of water `far` rows off the quay and `k` cells along it, -1 off the map. */
export function offQuay(b: Plot, side: Side, k: number, far = 0, map = MAP): number {
  const q = quayOf(b, side),
    x = Math.floor(q.x + q.u * (far + 0.5) + q.a * (k + 0.5 - b.n / 2)),
    y = Math.floor(q.z + q.v * (far + 0.5) + q.c * (k + 0.5 - b.n / 2));
  return x >= 0 && y >= 0 && x < map && y < map ? y * map + x : -1;
}
/** Where ships lie, in cells along the quay: freighters under the cranes, ferries at their ramp. */
export const berth = (n: number, ferry: boolean) => (ferry ? n - 2 : 2);

/**
 * On which side the quay of a harbour would be, or why there is none. `free`: ground nobody uses. A little beach is dug
 * away in front of it; nobody digs a harbour in the middle of the land.
 */
export function harbourAt(
  h: ArrayLike<number>,
  road: ArrayLike<number>,
  free: (i: number) => boolean,
  x: number,
  y: number,
  n: number,
  map = MAP,
): { side: Side | -1; why: string } {
  const no = (why: string) => ({ side: -1 as const, why }),
    front = frontOf(road, x, y, n, map);
  let wet = 0,
    top = 0;
  for (let b = 0; b < n; b++)
    for (let a = 0; a < n; a++) {
      const l = h[(y + b) * map + x + a];
      if (l < WATER) wet++;
      top = Math.max(top, l);
    }
  let side: Side | -1 = -1,
    best = 0;
  for (const s of [0, 1, 2, 3] as const) {
    let sea = 0,
      open = 0,
      ok = true;
    for (let far = 0; far < BASIN && ok; far++)
      for (let k = 0; k < n; k++) {
        const i = offQuay({ x, y, n }, s, k, far, map);
        if (i < 0 || !free(i)) {
          ok = false;
          break;
        }
        if (h[i] >= WATER) continue;
        sea++;
        if (far === BASIN - 1) open++;
      }
    if (!ok || sea < n * BASIN * 0.55 || open < n * 0.75) continue;
    // The quay looks away from the street whenever it can.
    const score = sea + (front >= 0 && s === (front + 2) % 4 ? 0.5 : 0);
    if (score > best) {
      best = score;
      side = s;
    }
  }
  if (side < 0) return no('Tout un côté doit longer l’eau : c’est là que sera le quai');
  if (wet > n * n * 0.65) return no('Trop loin du rivage : il faut assez de terre pour s’y appuyer');
  if (top > WATER + CUTTING) return no('Le terrain est trop haut pour y creuser un port');
  if (front >= 0) {
    let high = 0;
    for (let k = 0; k < n; k++) {
      const [a, b] =
          front === 0 ? [x + k, y + n] : front === 1 ? [x + n, y + k] : front === 2 ? [x + k, y - 1] : [x - 1, y + k],
        i = b * map + a;
      if (a >= 0 && b >= 0 && a < map && b < map && road[i]) high = Math.max(high, h[i]);
    }
    if (high > WATER + RAMP) return no('La rue est trop haute au-dessus de l’eau');
  }
  return { side, why: '' };
}
