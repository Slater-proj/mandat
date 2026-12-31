import { describe, expect, it } from 'vitest';
import type { V3 } from '../src/drive/ballistics.ts';
import { Mass } from '../src/drive/mass.ts';
import { HULLS, Hull, type Terrain, Trooper } from '../src/drive/trooper.ts';

/** The four walls and the roof of a box, standing on a slab as wide as the plot. */
function house() {
  const m = new Mass(10, 10, 1, 1),
    quad = (a: V3, b: V3, c: V3, d: V3) => {
      m.add(a, b, c);
      m.add(a, c, d);
    },
    [l, r, h] = [10.3, 10.7, 1.6];
  quad([10, 1.02, 10], [11, 1.02, 10], [11, 1.02, 11], [10, 1.02, 11]);
  for (const x of [l, r]) quad([x, 1, l], [x, h, l], [x, h, r], [x, 1, r]);
  for (const z of [l, r]) quad([l, 1, z], [l, h, z], [r, h, z], [r, 1, z]);
  quad([l, h, l], [r, h, l], [r, h, r], [l, h, r]);
  return m;
}
const yard = (m: Mass): Terrain => ({
  y: () => 1.02,
  paved: () => true,
  grip: 1,
  solid: (x, z) => m.hit(x, z, 1.055, 1.2),
});
describe('masses des bâtiments', () => {
  it('le jardin se traverse, le mur arrête, le toit porte sa hauteur', () => {
    const m = house();
    expect(m.hit(10.1, 10.1, 1.055, 1.2)).toBe(false);
    expect(m.hit(10.3, 10.5, 1.055, 1.2)).toBe(true);
    expect(m.floor(10.1, 10.1)).toBeCloseTo(1.02, 3);
    expect(m.top(10.5, 10.5)).toBeCloseTo(1.6, 3);
    expect(m.top(12, 12)).toBe(-Infinity);
  });
  it('l’eau d’une piscine se connaît sous les pieds, pas ses bords', () => {
    const m = house();
    m.add([10.05, 1.028, 10.05], [10.25, 1.028, 10.05], [10.25, 1.028, 10.25], true);
    m.add([10.05, 1.028, 10.05], [10.25, 1.028, 10.25], [10.05, 1.028, 10.25], true);
    expect(m.wet(10.15, 10.15)).toBe(true);
    expect(m.wet(10.5, 10.1)).toBe(false);
    expect(m.wet(10.15, 10.4)).toBe(false);
    expect(m.hit(10.15, 10.15, 1.055, 1.2)).toBe(false);
  });
  it('une balle rencontre la façade, à un demi-mètre près, et connaît son côté', () => {
    const m = house(),
      h = m.ray([10.5, 1.3, 8], [0, 0, 1], 5)!;
    expect(h.t).toBeGreaterThan(2.24);
    expect(h.t).toBeLessThan(2.32);
    expect(h.n).toEqual([0, 0, -1]);
    expect(m.ray([10.5, 1.8, 8], [0, 0, 1], 5)).toBeNull();
    expect(m.ray([8, 1.3, 10.1], [1, 0, 0], 5)).toBeNull();
  });
  it('personne n’entre, sous aucun angle, ni en courant ni en sautant', () => {
    const m = house(),
      t = yard(m);
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2,
        s = new Trooper(10.5 - Math.sin(a) * 0.48, 10.5 - Math.cos(a) * 0.48, a);
      for (let i = 0; i < 240; i++) {
        s.step({ go: 1, side: Math.sin(i * 0.11), run: true, jump: i % 50 === 9 }, t, 1 / 60);
        const inside = s.x > 10.33 && s.x < 10.67 && s.z > 10.33 && s.z < 10.67;
        expect(inside, `cap ${k}, pas ${i}`).toBe(false);
      }
    }
  });
  it('un char ne passe ni le nez ni les flancs dans la façade en pivotant', () => {
    const m = house(),
      t = yard(m),
      h = new Hull(10.5, 9.9, Math.PI / 2, { ...HULLS.tank, long: 0.26, wide: 0.14 });
    for (let i = 0; i < 600; i++) {
      h.step({ go: Math.sin(i * 0.02), turn: Math.cos(i * 0.013) }, 0, 0, 0, t, 1 / 60);
      for (const [p, q] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ]) {
        const s = Math.sin(h.a),
          c = Math.cos(h.a),
          x = h.x + s * p * 0.26 + c * q * 0.14,
          z = h.z + c * p * 0.26 - s * q * 0.14;
        expect(m.hit(x, z, 1.055, 1.2), `pas ${i}`).toBe(false);
      }
    }
    expect(Math.hypot(h.x - 10.5, h.z - 9.9)).toBeGreaterThan(0.05);
  });
  it('bousculé par une voiture contre un mur, un soldat ne traverse ni l’une ni l’autre', () => {
    const m = house(),
      s = new Trooper(10.5, 10.2, 0),
      t = yard(m);
    for (let i = 0; i < 200; i++) {
      const y = 9.9 + i * 0.001;
      s.step(
        { go: 1, side: 0, run: false, jump: false },
        { ...t, blocks: () => [{ x: 10.5, y, a: 0, long: 0.09, wide: 0.22, foot: 1, top: 1.35 }] },
        1 / 60,
      );
      expect(m.hit(s.x, s.z, 1.055, 1.15), `pas ${i}`).toBe(false);
    }
  });
});
