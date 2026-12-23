import { type BType, BUILDINGS, type BuildingDTO } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { construct, dress, LOOK, Raw, scaffold } from '../src/view/build.ts';
import { gear, model, variants } from '../src/view/models.ts';
import { vacant } from '../src/view/vacant.ts';

/** Geometry is only numbers: what can be checked without a screen. */
const bounds = (p: ArrayLike<number>) => {
  const b = { x: 0, y: 0, low: 0, n: p.length };
  for (let i = 0; i < p.length; i += 3) {
    if (!Number.isFinite(p[i] + p[i + 1] + p[i + 2])) throw new Error('Sommet invalide');
    b.x = Math.max(b.x, Math.abs(p[i]), Math.abs(p[i + 2]));
    b.y = Math.max(b.y, p[i + 1]);
    b.low = Math.min(b.low, p[i + 1]);
  }
  return b;
};
const around = { left: false, right: false, corner: 0, green: 1 };
const zoned = (type: BType, lv: number, s: number, g: number): BuildingDTO =>
  ({
    id: g,
    type,
    lv,
    s,
    g,
    x: 0,
    y: 0,
    f: [2, 5, 14][lv - 1],
    e: 2030,
    q: 2,
    hp: 100,
    st: 0,
    on: 1,
    w: 0,
    v: 0,
  }) as unknown as BuildingDTO;

describe('bâtiments procéduraux', () => {
  it('chaque type a son modèle, posé sur sa parcelle et sans sommet invalide', () => {
    for (const [t, d] of Object.entries(BUILDINGS)) {
      if (['res', 'com', 'ind'].includes(t)) continue;
      for (let v = 0; v < variants(t); v++) {
        const g = model(t, 1, v),
          b = bounds(g.attributes.position.array),
          c = g.attributes.color.array;
        expect(b.x, t).toBeLessThan(d.size / 2 + 0.12);
        expect(b.y, t).toBeGreaterThan(0.02);
        // Unknown types are drawn in pink.
        let pink = 0;
        for (let i = 0; i < c.length; i += 3) if (c[i] > 0.99 && c[i + 1] < 0.01 && c[i + 2] > 0.99) pink++;
        expect(pink, t).toBe(0);
      }
    }
  });
  it('mille cinq cents bâtiments tirés au sort tiennent sur leur case, et ne se ressemblent pas', () => {
    const seen = new Set<string>();
    let n = 0,
      faces = 0;
    for (const type of ['res', 'com', 'ind'] as const)
      for (let lv = 1; lv <= 3; lv++)
        for (let s = 0; s < LOOK.length; s++)
          for (let i = 0; i < 28; i++) {
            const k = new Raw().at(0, 0, 0, 0, 7 + i * 7919 + lv * 131 + s * 17),
              b = zoned(type, lv, s, i);
            const tops = construct(k, b, { ...around, left: i % 3 === 0, right: i % 4 === 0 });
            dress(k, b, i % 2 === 0);
            const q = bounds(k.p);
            expect(q.x, `${type}${lv} style ${s} n°${i}`).toBeLessThan(0.66);
            expect(q.n / 9, `${type}${lv} style ${s} n°${i}`).toBeLessThan(3200);
            for (const t of tops) expect(t.every(Number.isFinite)).toBe(true);
            seen.add(`${q.n}:${q.y.toFixed(3)}`);
            faces += q.n / 9;
            n++;
          }
    expect(n).toBeGreaterThan(1500);
    // A district holds hundreds of them: the average matters more than the richest tower.
    expect(faces / n).toBeLessThan(1100);
    expect(seen.size / n).toBeGreaterThan(0.6);
  });
  it('un chantier et un terrain vague restent à leur place', () => {
    for (let i = 0; i < 60; i++) {
      const k = new Raw().at(0, 0, 0, 0, 5 + i * 97);
      vacant(k, i % 2 === 0, i % 3 === 0);
      expect(bounds(k.p).x).toBeLessThan(0.56);
      const q = new Raw().at(0, 0, 0, 0, i + 1);
      scaffold(q, zoned('res', 1 + (i % 3), i % 6, i));
      expect(bounds(q.p).x).toBeLessThan(0.6);
    }
  });
  it('les pièces mobiles existent', () => {
    for (const k of ['wheel', 'gondola', 'dome', 'pole', 'cloth', 'kite', 'tractor'])
      expect(bounds(gear(k).attributes.position.array).n, k).toBeGreaterThan(50);
  });
});
