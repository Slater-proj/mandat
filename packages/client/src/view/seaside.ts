/** The beach of each town in warm weather: parasols, towels, bathers, children running along the water. */
import { cx, cy, idx, inMap, WATER, YOUNG } from '@mandat/shared';
import { S } from '../state.ts';
import { FOLK, GAIT, stroll } from './gaits.ts';
import { GUEST } from './hauling.ts';
import { type Life, SEA } from './life.ts';
import type { View } from './view.ts';

const h1 = (n: number) => {
  const x = Math.sin(n * 91.7 + 47.3) * 43758.5453;
  return x - Math.floor(x);
};
const CLOTH = [0xd9483b, 0x2f7fc1, 0xf2c230, 0x2f9a6b, 0xf08a3c, 0xffffff, 0x8a5bb0];
/** Draws one figure: feet at x, y, z. `rx`: lying down. */
export type Figure = (
  id: number,
  x: number,
  y: number,
  z: number,
  a: number,
  gait: number,
  size: number,
  rx: number,
  /** On skis or on a board. */
  deed?: 'ski' | 'board',
) => void;

/** Everybody on the sand and in the water around the camera. */
export function seaside(v: View, o: Life, figure: Figure) {
  let shade = 0,
    towels = 0;
  const near = v.zoom < 42 && !v.pilot.on;
  if (near)
    for (const c of S.cities) {
      const b = c.beach;
      if (!b || Math.abs(b.x - v.target.x) + Math.abs(b.y - v.target.z) > v.zoom * 1.8 + 6) continue;
      const big = v.larger * FOLK,
        l: [number, number][] = [];
      for (let i = 0; i < S.crowd.length; i += 3)
        if (S.crowd[i + 1] === -1 - c.id) l.push([S.crowd[i], S.crowd[i + 2]]);
      // And those who came from the other towns for the day.
      for (let i = 0; i < b.guests; i++) l.push([GUEST + 9e5 + c.id * 1000 + i, i % 4 === 0 ? YOUNG : 0]);
      for (const [i, [id, act]] of l.entries()) {
        const cell = b.cells[(i * 7 + (id % 3)) % b.cells.length],
          X = cx(cell),
          Z = cy(cell),
          // Which way the water is.
          [dx, dz] = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].find(([p, q]) => inMap(X + p, Z + q) && S.h[idx(X + p, Z + q)] < WATER) ?? [0, 1],
          x = X + 0.5 + (h1(id) - 0.5) * 0.7 * (dx ? 0.5 : 1) - dx * 0.12,
          z = Z + 0.5 + (h1(id + 3) - 0.5) * 0.7 * (dz ? 0.5 : 1) - dz * 0.12,
          out = Math.atan2(dx, dz),
          young = act >= YOUNG,
          size = big * (young ? 0.72 : 1),
          mood = h1(id + 11 + Math.floor(v.lived / 90 + h1(id))),
          y = Math.max(SEA, v.yAt(x, z));
        if (mood < (young ? 0.45 : 0.32)) {
          // In the water up to the chest, drifting along the shore.
          const p = stroll(id, v.lived, 7, 0.5, 0.35, 0.05),
            far = 0.95 + h1(id + 5) * 0.7,
            wx = X + 0.5 + dx * far + (dx ? p.z : p.x) * 1,
            wz = Z + 0.5 + dz * far + (dz ? p.z : p.x) * 1;
          if (inMap(Math.floor(wx), Math.floor(wz)) && S.h[idx(Math.floor(wx), Math.floor(wz))] < WATER) {
            figure(id, wx, SEA - 0.115 * size + Math.sin(v.lived * 1.6 + id) * 0.008, wz, p.a, GAIT.stand, size, 0);
            continue;
          }
        }
        if (young || mood > 0.86) {
          const p = stroll(id, v.lived, young ? 3 : 14, 0.42, 0.3, young ? 0.4 : 0.15),
            [wx, wz] = [x + p.x, z + p.z];
          figure(
            id,
            wx,
            Math.max(SEA, v.yAt(wx, wz)) + 0.01,
            wz,
            p.a,
            p.on && v.beat ? (young ? GAIT.run : GAIT.walk) : GAIT.stand,
            size,
            0,
          );
          continue;
        }
        // On a towel, feet towards the sea, under a parasol every other time.
        o.put('towel', towels++, x, y + 0.012, z, out, big, CLOTH[id % 7]);
        if (id % 2)
          o.put(
            'parasol',
            shade++,
            x - dx * 0.05 + dz * 0.09,
            y,
            z - dz * 0.05 + dx * 0.09,
            h1(id) * 6,
            big,
            CLOTH[(id >> 1) % 7],
            0.12,
          );
        figure(id, x + dx * 0.06 * big, y + 0.02, z + dz * 0.06 * big, out, GAIT.stand, size, Math.PI / 2);
      }
    }
  o.done('towel', towels);
  o.done('parasol', shade);
}
