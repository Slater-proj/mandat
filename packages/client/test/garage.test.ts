import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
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
      // Light falls on the side a sheet shows: a normal that rounds over the top would point inside the machine.
      let wrong = 0,
        all = 0;
      const [a, b, c, n] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
      for (const [, piece] of l)
        for (const [, g] of piece) {
          const { position: p, normal: q } = g.attributes,
            ix = g.index!;
          for (let i = 0; i < ix.count; i += 3) {
            a.fromBufferAttribute(p, ix.getX(i));
            b.fromBufferAttribute(p, ix.getX(i + 1)).sub(a);
            c.fromBufferAttribute(p, ix.getX(i + 2)).sub(a);
            b.cross(c);
            const area = b.length();
            all += area;
            if (area && n.fromBufferAttribute(q, ix.getX(i)).dot(b) < area * 0.1) wrong += area;
          }
        }
      expect(wrong / all).toBeLessThan(0.002);
    });
});
