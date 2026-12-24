import { describe, expect, it } from 'vitest';
import { Raw } from '../src/view/build.ts';
import { garden } from '../src/view/foliage.ts';
import { bush, column, conifer, leafy, oak, pine, slim, specks, willow } from '../src/view/look.ts';
import { vacant } from '../src/view/vacant.ts';

const size = (g: { computeBoundingBox(): void; boundingBox: { min: Vec; max: Vec } | null }) => {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  return { wide: Math.max(max.x - min.x, max.z - min.z), tall: max.y, low: min.y };
};
type Vec = { x: number; y: number; z: number };

describe('arbres', () => {
  it('chaque espèce a sa silhouette', () => {
    const [o, p, l] = [oak(false), column(false), leafy(false)].map((g) => size(g as never));
    expect(o.wide / o.tall).toBeGreaterThan(0.95);
    expect(p.wide / p.tall).toBeLessThan(0.45);
    expect(l.wide / l.tall).toBeGreaterThan(0.6);
  });
  it('un arbre reste léger, surtout de loin, et ne contient aucun point invalide', () => {
    for (const make of [oak, willow, column, leafy, slim, pine, conifer, bush]) {
      const [near, far] = [make(false), make(true)].map((g) => g.attributes.position);
      expect(near.count / 3, make.name).toBeLessThan(1500);
      expect(far.count, make.name).toBeLessThan(near.count);
      for (const v of near.array) expect(Number.isFinite(v)).toBe(true);
    }
  });
  it('vus du ciel, tous ont leur forme simple', () => {
    expect(specks()).toHaveLength(9);
  });
  it('au même endroit, un arbre de jardin garde sa forme', () => {
    expect(garden(1.2, 3.4, 1)).toBe(garden(1.2, 3.4, 1));
    const seen = new Set(Array.from({ length: 60 }, (_, i) => garden(i * 0.37, i * 0.11, 1)));
    expect(seen.size).toBe(4);
  });
});
describe('terrains vides', () => {
  it('rien n’y dépasse de la parcelle ni ne ressemble à un bâtiment', () => {
    for (let i = 0; i < 60; i++) {
      const k = new Raw();
      k.at(0, 0, 0, 0, i * 97 + 5);
      vacant(k, i % 2 === 0, i % 3 > 0);
      for (let q = 0; q < k.p.length; q += 3) {
        expect(Math.abs(k.p[q])).toBeLessThan(0.75);
        expect(Math.abs(k.p[q + 2])).toBeLessThan(0.75);
        expect(k.p[q + 1]).toBeLessThan(0.85);
      }
    }
  });
});
