import { describe, expect, it } from 'vitest';
import { COAT, FINE, NODES, SITE, Soil } from '../src/drive/soil.ts';
import type { Machine } from '../src/drive/specs.ts';
import { Vehicle } from '../src/drive/vehicle.ts';

const seeded = (s = 7) => {
    let q = s;
    return () => {
      q = (q * 48271) % 2147483647;
      return q / 2147483647;
    };
  },
  DT = 1 / 60,
  free = () => false,
  /** A street runs up the middle of the site. */
  street = (x: number) => Math.abs(x - 6.5) < 0.34,
  site = (o: Partial<ConstructorParameters<typeof Soil>[0]> = {}) =>
    new Soil({ ground: () => 2, locked: free, sea: 1, wet: 0.1, rnd: seeded(), ...o }),
  paved = () => site({ deck: (x) => (street(x) ? 2.01 : -99) }),
  lanes = (x: number) => Math.abs(x - 6.5) < 0.25;
/** Drives a machine up and down the middle of the street. */
function passes(s: Soil, kind: Machine, spin: boolean, orders: Record<string, number>, lines: number[]) {
  for (const x of lines) {
    const v = new Vehicle(kind, x, 2.5, 0);
    v.park = false;
    v.spin = spin;
    for (let i = 0; i < 3400 && v.z < 9.5; i++) {
      v.step(s, { go: 0.7, ...orders }, DT, free);
      s.step(DT, 0);
    }
    expect(v.z, kind).toBeGreaterThan(9);
  }
}
const share = (s: Soil, kind: number) => {
  let all = 0,
    n = 0;
  for (let i = 0; i < NODES * NODES; i++) {
    const [x, z] = [(i % NODES) / FINE, Math.floor(i / NODES) / FINE];
    if (z < 4 || z > 8 || !lanes(x)) continue;
    all++;
    if (s.coat[i] === kind) n++;
  }
  return n / all;
};

describe('travaux utiles', () => {
  it('l’enrobé ne prend que sous un rouleau qui vibre', () => {
    for (const spin of [false, true]) {
      const s = paved();
      s.spread(COAT.hot, lanes);
      expect(share(s, COAT.hot)).toBeGreaterThan(0.95);
      passes(s, 'roller', spin, {}, [6.32, 6.44, 6.56, 6.68]);
      const done = share(s, COAT.done);
      if (spin) expect(done).toBeGreaterThan(0.8);
      else expect(done).toBe(0);
      // Cell of the street, half way up.
      const c = s.coated();
      expect(c.all[6 * SITE + 6]).toBeGreaterThan(500);
      if (spin) expect(c.done[6 * SITE + 6]).toBeGreaterThan(0.6);
      expect(c.done[6 * SITE + 3]).toBe(0);
    }
  });
  it('un chemin de terre se rabote avant de se rouler', () => {
    const s = paved();
    s.spread(COAT.rough, lanes);
    passes(s, 'roller', true, {}, [6.5]);
    expect(share(s, COAT.done)).toBe(0);
    for (let z = 3; z < 9; z += 0.02) s.grade(6.5, z, 0, 1, 0.3);
    expect(share(s, COAT.graded)).toBeGreaterThan(0.9);
    passes(s, 'roller', true, {}, [6.32, 6.44, 6.56, 6.68]);
    expect(share(s, COAT.done)).toBeGreaterThan(0.8);
  });
  it('un tas de gravats a son volume, et il diminue quand on l’emporte', () => {
    const s = site(),
      vol = 0.05;
    s.heap(5, 5, 2, vol);
    for (let i = 0; i < 400; i++) s.step(DT, 0);
    const lies = s.lying(5, 5, 2);
    expect(lies).toBeGreaterThan(vol * 0.8);
    expect(lies).toBeLessThan(vol * 1.3);
    let out = 0;
    for (let x = 5; x <= 7; x += 0.15) for (let z = 5; z <= 7; z += 0.15) out += s.cut(x, z, 0, 1, 0.1, 0.1, 2, 9);
    expect(out).toBeGreaterThan(0);
    expect(s.lying(5, 5, 2)).toBeLessThan(vol * 0.4);
    expect(s.dugOut(5, 5, 2)).toBeLessThan(0.02);
  });
  it('la terre sortie d’une fouille se mesure, ailleurs elle ne compte pas', () => {
    const s = site();
    s.cut(6, 6, 0, 1, 0.3, 0.3, 1.8, 9);
    expect(s.dugOut(5, 5, 2)).toBeGreaterThan(0.03);
    expect(s.dugOut(1, 1, 2)).toBe(0);
  });
  it('une palette reste où on la pose, même en pente', () => {
    const s = site({ ground: (x) => 2 + x * 0.12 }),
      q = s.pallet(6, 6)!;
    for (let i = 0; i < 200; i++) s.step(DT, 0);
    expect(Math.hypot(q.x - 6, q.z - 6)).toBeLessThan(0.02);
    expect(q.q).toEqual([0, 0, 0, 1]);
  });
  it('l’herbe fauchée compte pour sa case', () => {
    const s = site();
    for (let z = 3; z < 5; z += 0.02) s.mow(3.5, z, 0, 1, 0.45);
    const l = s.shorn();
    expect(l[3 * SITE + 3]).toBeGreaterThan(0.6);
    expect(l[8 * SITE + 8]).toBe(0);
  });
});
