import { type BType, BUILDINGS, type BuildingDTO, HALL_YARDS, HALLS, packHall } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { BICO } from '../src/ui/icons.ts';
import { construct, dress, LOOK, Raw, scaffold } from '../src/view/build.ts';
import { gear, model, variants } from '../src/view/models.ts';
import { vacant } from '../src/view/vacant.ts';

/** Geometry is only numbers: what can be checked without a screen. `x`: reach above the ground, where neighbours live. */
const bounds = (p: ArrayLike<number>) => {
  const b = { x: 0, foot: 0, y: 0, low: 0, n: p.length };
  for (let i = 0; i < p.length; i += 3) {
    if (!Number.isFinite(p[i] + p[i + 1] + p[i + 2])) throw new Error('Sommet invalide');
    const out = Math.max(Math.abs(p[i]), Math.abs(p[i + 2]));
    if (p[i + 1] > -0.05) b.x = Math.max(b.x, out);
    else b.foot = Math.max(b.foot, out);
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
    ext: g % 3,
    gen: g % 9,
    look: 0,
  }) as unknown as BuildingDTO;

describe('bâtiments procéduraux', () => {
  it('chaque type a son modèle, posé sur sa parcelle et sans sommet invalide', () => {
    for (const [t, d] of Object.entries(BUILDINGS)) {
      if (['res', 'com', 'ind'].includes(t)) continue;
      for (let v = 0; v < variants(t); v++) {
        const g = model(t, 1, v),
          b = bounds(g.attributes.position.array),
          c = g.attributes.color.array;
        expect(b.x, t).toBeLessThan(d.size / 2 + 0.14);
        expect(b.y, t).toBeGreaterThan(0.02);
        // Under the lawn, a bank goes down to the ground of a slope, and never without end.
        expect(b.foot, t).toBeLessThan(d.size / 2 + 0.9);
        // Unknown types are drawn in pink.
        let pink = 0;
        for (let i = 0; i < c.length; i += 3) if (c[i] > 0.99 && c[i + 1] < 0.01 && c[i + 2] > 0.99) pink++;
        expect(pink, t).toBe(0);
      }
    }
  });
  it('un bâtiment agrandi ou modernisé reste sur sa parcelle, à toutes les époques', () => {
    for (const t of ['school', 'hospital', 'police', 'coal', 'stadium'] as const)
      for (let gen = 0; gen < 24; gen += 3) {
        const b = bounds(model(t, 1, 0, BUILDINGS[t].size, 3, gen).attributes.position.array);
        expect(b.x, `${t} ${gen}`).toBeLessThan(BUILDINGS[t].size / 2 + 0.14);
      }
  });
  it('chaque mairie possible tient sur sa place', () => {
    const seen = new Set<number>();
    for (let shape = 0; shape < HALLS.length; shape++)
      for (let yard = 0; yard < HALL_YARDS.length; yard++) {
        const g = model('hall', 1, packHall({ shape, wall: shape, roof: yard, yard }) + (yard % 3) * 4096).attributes
          .position.array;
        expect(bounds(g).x).toBeLessThan(1.14);
        seen.add(g.length);
      }
    expect(seen.size).toBeGreaterThan(HALLS.length * 3);
  });
  it('les climatiseurs sont accrochés au mur, jamais dans le vide', () => {
    let hung = 0;
    for (let g = 1; g < 160; g++) {
      const k = new Raw(),
        b = zoned(g % 2 ? 'res' : 'com', 1 + (g % 3), g % LOOK.length, g * 7919);
      k.at(3, 1, 4, (g % 4) * (Math.PI / 2), g * 7919);
      construct(k, b, around);
      const n = k.p.length,
        w = k.back(0);
      dress(k, { ...b, q: 1 }, true, 0);
      if (!w || k.p.length === n) continue;
      hung++;
      for (let i = n + 1; i < k.p.length; i += 3) expect(k.p[i] - 1).toBeLessThan(w.y1);
    }
    expect(hung).toBeGreaterThan(80);
  });
  it('chaque bâtiment du menu a son icône', () => {
    for (const [t, d] of Object.entries(BUILDINGS))
      if (d.cat !== 'zone' && !['hall', 'cabin'].includes(t)) expect(BICO[t], t).toBeTruthy();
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
            expect(q.n / 9, `${type}${lv} style ${s} n°${i}`).toBeLessThan(3400);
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
      vacant(k, i % 3 === 0);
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
