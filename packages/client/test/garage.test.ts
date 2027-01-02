import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { METRES } from '../src/drive/scale.ts';
import { type Machine, SPECS } from '../src/drive/specs.ts';
import { loose, parts } from '../src/view/garage.ts';

describe('modèles des engins', () => {
  for (const kind of Object.keys(SPECS) as Machine[])
    it(`${kind} : le fichier se lit, à la bonne taille`, async () => {
      const file = readFileSync(new URL(`../public/real/machines/${kind}.bin`, import.meta.url)),
        l = parts(await loose(new Response(file)));
      expect(l.size).toBeGreaterThan(1);
      let corners = 0;
      for (const [name, piece] of l)
        for (const [, g] of piece) {
          const n = g.attributes.position.count,
            ix = [...g.index!.array];
          corners += ix.length;
          expect(ix.length % 3, name).toBe(0);
          expect(
            ix.reduce((a, b) => Math.max(a, b), 0),
            name,
          ).toBeLessThan(n);
          // No part is longer than the longest crane boom, and every one faces somewhere.
          expect(g.boundingSphere!.radius * METRES, name).toBeLessThan(12);
          const q = g.attributes.normal.array;
          for (let i = 0; i < q.length; i += 3 * 97)
            expect(Math.hypot(q[i], q[i + 1], q[i + 2]), name).toBeCloseTo(1, 1);
        }
      expect(corners).toBeGreaterThan(30000);
    });
});
