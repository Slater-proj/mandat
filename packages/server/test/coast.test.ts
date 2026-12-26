/** Shores of a new region: cliffs over deep water here, beaches there, and always somewhere to build a port. */
import { CELLS, cx, cy, harbourAt, idx, inMap, LANDSCAPES, MAP, WATER } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { generateTerrain } from '../src/sim/geography.ts';
import { Rng } from '../src/sim/rng.ts';

const around = (i: number) =>
  [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ].flatMap(([a, b]) => (inMap(cx(i) + a, cy(i) + b) ? [idx(cx(i) + a, cy(i) + b)] : []));

describe('côtes', () => {
  it('chaque région a ses falaises et ses plages, et de quoi bâtir un port', () => {
    for (const kind of LANDSCAPES)
      for (const seed of [3, 42]) {
        const { height } = generateTerrain(new Rng(seed), kind),
          shore = Array.from({ length: CELLS }, (_, i) => i).filter(
            (i) => height[i] >= WATER && around(i).some((j) => height[j] < WATER),
          ),
          wall = shore.filter((i) => height[i] >= WATER + 3),
          share = wall.length / shore.length;
        expect(share, `${kind} ${seed}`).toBeGreaterThan(0.06);
        expect(share, `${kind} ${seed}`).toBeLessThan(0.45);
        // A cliff is a wall some way along, not a boulder alone on a beach.
        const near = (i: number) => wall.filter((j) => Math.max(Math.abs(cx(i) - cx(j)), Math.abs(cy(i) - cy(j))) < 6);
        expect(Math.max(...wall.map((i) => near(i).length)), `${kind} ${seed}`).toBeGreaterThan(7);
        const none = new Uint8Array(CELLS);
        let ports = 0;
        for (let y = 2; y < MAP - 10; y += 2)
          for (let x = 2; x < MAP - 10; x += 2)
            if (harbourAt(height, none, () => true, x, y, 8, MAP).side >= 0) ports++;
        expect(ports, `${kind} ${seed}`).toBeGreaterThan(8);
      }
  });
});
