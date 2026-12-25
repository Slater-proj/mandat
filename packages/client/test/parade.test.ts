import { alongWay, headOf, idx, MARCH_ANSWERS, MARCH_CHOICES, PROMISES, SLOGANS, TICKS_PER_HOUR } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { sapper } from '../src/view/fleet.ts';
import { Kit } from '../src/view/models.ts';

const way = [idx(10, 10), idx(11, 10), idx(12, 10), idx(12, 11)];
describe('cortège', () => {
  it('attend, marche deux heures, puis reste devant la mairie', () => {
    const m = { at: 1000, way },
      at = (h: number) => headOf(m, 1000 + h * TICKS_PER_HOUR);
    expect([at(-5), at(0), at(1)]).toEqual([0, 0, 0]);
    expect(at(2)).toBeCloseTo(1.5);
    expect([at(3), at(9)]).toEqual([3, 3]);
  });
  it('suit la rue, virages compris', () => {
    expect(alongWay(way, 0.5)).toEqual({ x: 11, y: 10.5, a: Math.PI / 2 });
    expect(alongWay(way, 2.5)).toEqual({ x: 12.5, y: 11, a: 0 });
    expect(alongWay(way, -4)).toEqual(alongWay(way, 0));
    expect(alongWay(way, 99)).toMatchObject({ x: 12.5, y: 11.5 });
  });
  it('a une pancarte pour chaque cause et une fiche pour chaque réponse', () => {
    expect(Object.keys(SLOGANS).sort()).toEqual(Object.keys(PROMISES).sort());
    for (const v of MARCH_ANSWERS) expect(MARCH_CHOICES[v].desc.length).toBeGreaterThan(20);
  });
});
describe('camion du génie', () => {
  it('repose sur ses roues et tient dans une voie', () => {
    const k = new Kit();
    sapper(k);
    const g = k.build();
    g.computeBoundingBox();
    const b = g.boundingBox!;
    expect(b.min.y).toBeGreaterThan(-0.005);
    expect(b.min.y).toBeLessThan(0.01);
    expect(b.max.x - b.min.x).toBeLessThan(0.2);
  });
});
