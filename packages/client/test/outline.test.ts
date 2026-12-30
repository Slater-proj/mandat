import * as T from 'three';
import { describe, expect, it } from 'vitest';

const { FLEET, vehicle } = await import('../src/view/fleet.ts'),
  { outline } = await import('../src/view/outline.ts'),
  { bike } = await import('../src/view/twowheels.ts');

/** Share of the surface that takes the colour of the owner. */
function painted(g: T.BufferGeometry) {
  const [p, c, ix] = [g.attributes.position, g.attributes.color, g.index],
    [a, b, d] = Array.from({ length: 3 }, () => new T.Vector3());
  let [all, paint] = [0, 0];
  for (let t = 0; t < (ix ?? p).count; t += 3) {
    const [i, j, k] = [t, t + 1, t + 2].map((v) => (ix ? ix.getX(v) : v));
    a.fromBufferAttribute(p, i);
    const s = b.fromBufferAttribute(p, j).sub(a).cross(d.fromBufferAttribute(p, k).sub(a)).length();
    all += s;
    if (Math.min(c.getX(i), c.getY(i), c.getZ(i)) >= 0.97) paint += s;
  }
  return paint / all;
}

describe('véhicules vus de très loin', () => {
  it('gardent leur taille, leur couleur et presque rien d’autre', () => {
    for (const g of [...FLEET.map((k) => vehicle(k)), vehicle('volt'), bike()]) {
      const o = outline(g);
      expect(o.attributes.position.count / 3).toBeLessThanOrEqual(130);
      expect(o.attributes.position.count / 3).toBeGreaterThan(10);
      o.computeBoundingBox();
      const [a, b] = [g.boundingBox!.getSize(new T.Vector3()), o.boundingBox!.getSize(new T.Vector3())];
      for (const e of ['x', 'y', 'z'] as const) expect(Math.abs(a[e] - b[e])).toBeLessThan(a[e] * 0.12 + 0.01);
      // What is painted in the colour of the owner stays so, on about the same share of the body.
      expect(Math.abs(painted(o) - painted(g))).toBeLessThan(0.25);
      // Every face looks outwards.
      const p = o.attributes.position,
        n = o.attributes.normal,
        [u, v, w, m] = Array.from({ length: 4 }, () => new T.Vector3());
      for (let i = 0; i < p.count; i += 3) {
        u.fromBufferAttribute(p, i);
        v.fromBufferAttribute(p, i + 1).sub(u);
        w.fromBufferAttribute(p, i + 2).sub(u);
        expect(v.cross(w).dot(m.fromBufferAttribute(n, i))).toBeGreaterThan(0);
      }
    }
  });
});
