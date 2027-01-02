import { describe, expect, it } from 'vitest';
import { Contact, corners, crosses, GIRTH, type Hull, inside, leave, overlap } from '../src/view/contact.ts';

const car = (x: number, z: number, a = 0): Hull => ({ x, z, a, long: 0.16, wide: 0.066, y: 0, tall: 0.11 });
/** Always the same luck. */
const dice = (seed: number) => () => {
  seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0;
  return ((seed ^ (seed >>> 13)) >>> 0) / 2 ** 32;
};
const open = () =>
  new Contact(
    () => false,
    (x, z) => [x, z],
  );
/** A wall that fills everything beyond z = 5. */
const walled = () =>
  new Contact(
    (_, z) => z > 5 - GIRTH,
    (x) => [x, 5 - GIRTH - 0.001],
  );
const DT = 1 / 30;

describe('rien ne se traverse', () => {
  it('sait si un point est dans une voiture, et comment en sortir par le plus court', () => {
    const h = car(5, 5, 0.7);
    expect(inside(h, 5, 5)).toBe(true);
    const p = leave(h, 5.02, 5.01, GIRTH);
    expect(inside(h, p[0], p[1], GIRTH)).toBe(false);
    expect(Math.hypot(p[0] - 5.02, p[1] - 5.01)).toBeLessThan(0.13);
    expect(crosses(h, [4, 5], [6, 5], 0)).toBe(true);
    expect(crosses(h, [4, 6], [6, 6], 0)).toBe(false);
  });
  it('vu de haut, qui avance sans regarder regarde quand même si une voiture vient de se garer là', () => {
    const c = open();
    c.begin(DT);
    c.step(1, 5, 0, 5, 0);
    c.begin(DT);
    // Nothing there: carried straight on.
    expect(c.step(1, 5.05, 0, 5, 0, GIRTH, true).x).toBeCloseTo(5.05);
    c.add(car(5.05, 5));
    c.begin(DT);
    const s = c.step(1, 5.05, 0, 5, 0, GIRTH, true);
    expect(inside(car(5.05, 5), s.x, s.z)).toBe(false);
  });
  it('vu de haut, on ne coupe pas non plus l’angle d’un mur', () => {
    const c = walled();
    c.begin(DT);
    c.step(1, 5, 0, 4.9, 0);
    c.begin(DT);
    expect(c.step(1, 5, 0, 5.05, 0, GIRTH, true).z).toBeLessThan(5);
  });
  it('voit deux véhicules qui se touchent, à toutes les orientations', () => {
    expect(overlap(car(5, 5), car(5.1, 5))).toBe(true);
    expect(overlap(car(5, 5), car(5.14, 5))).toBe(false);
    expect(overlap(car(5, 5), car(5.2, 5, Math.PI / 2))).toBe(true);
    expect(overlap(car(5, 5), car(5.24, 5, Math.PI / 2))).toBe(false);
    // One on the bridge, one below.
    expect(overlap(car(5, 5), { ...car(5, 5), y: 0.4 })).toBe(false);
  });
  it('un passant contourne la voiture qui se trouve sur son chemin, sans jamais y entrer', () => {
    for (const a of [0, 0.5, 1.2, Math.PI / 2]) {
      const w = open(),
        h = car(5, 5, a);
      w.add(h);
      let last = [4, 5.01];
      for (let i = 0; i < 400; i++) {
        w.begin(DT);
        const s = w.step(1, Math.min(6, 4 + i * 0.008), 0, 5.01, Math.PI / 2);
        w.end();
        expect(inside(h, s.x, s.z, GIRTH * 0.9), `${a} ${i}`).toBe(false);
        // They walk, they do not jump.
        expect(Math.hypot(s.x - last[0], s.z - last[1])).toBeLessThan(0.03);
        last = [s.x, s.z];
      }
      expect(last[0]).toBeCloseTo(6, 2);
      expect(last[1]).toBeCloseTo(5.01, 2);
    }
  });
  it('quelqu’un attendu au milieu d’une moto se tient à côté', () => {
    const w = open();
    w.add({ ...car(5, 5), long: 0.073, wide: 0.027 });
    w.begin(DT);
    const s = w.step(1, 5.004, 0, 5.01, 0);
    expect(w.free(s.x, 0, s.z)).toBe(true);
    expect(Math.hypot(s.x - 5, s.z - 5)).toBeLessThan(0.08);
  });
  it('une voiture qui arrive pousse celui qui était là', () => {
    const w = open();
    for (let i = 0; i < 60; i++) {
      w.begin(DT);
      const s = w.step(1, 5, 0, 5, 0);
      w.end();
      expect(w.free(s.x, 0, s.z)).toBe(true);
      w.clear();
      w.add(car(5, 4 + i * 0.02));
    }
  });
  it('on glisse le long d’un mur, on ne passe pas derrière', () => {
    const w = walled();
    for (let i = 0; i < 200; i++) {
      w.begin(DT);
      const s = w.step(1, 4 + i * 0.006, 0, 5.05, 0);
      w.end();
      expect(s.z).toBeLessThan(5);
    }
    expect(w.where(1)!.x).toBeCloseTo(4 + 199 * 0.006, 1);
  });
  it('trente personnes attendues au même endroit finissent côte à côte', () => {
    const w = open();
    for (let i = 0; i < 500; i++) {
      w.begin(DT);
      for (let k = 1; k <= 30; k++) w.step(k, 5, 0, 5, 0);
      w.end();
    }
    const l = [...w.here()].map(([, s]) => s);
    for (const a of l) for (const b of l) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(GIRTH);
  });
  it('une rue pleine : deux cents passants, quarante véhicules, un mur, et personne dans rien', () => {
    const r = dice(7),
      w = walled(),
      hulls: Hull[] = [];
    for (let i = 0; i < 400 && hulls.length < 40; i++) {
      const h = car(2 + r() * 6, 2 + r() * 2.8, r() * 6);
      if (!hulls.some((o) => overlap({ ...h, long: 0.22, wide: 0.13 }, o))) hulls.push(h);
    }
    for (const h of hulls) w.add(h);
    const l = Array.from({ length: 200 }, () => ({ x: 2 + r() * 6, z: 2 + r() * 2.9, a: r() * 6.28 }));
    let bad = 0;
    for (let i = 0; i < 300; i++) {
      w.begin(DT);
      l.forEach((p, k) => {
        p.x += Math.sin(p.a) * 0.006;
        p.z += Math.cos(p.a) * 0.006;
        if (p.x < 2 || p.x > 8) p.a = -p.a;
        if (p.z < 2 || p.z > 4.95) p.a = Math.PI - p.a;
        const s = w.step(k + 1, p.x, 0, p.z, p.a);
        if (!w.free(s.x, 0, s.z, GIRTH * 0.9)) bad++;
      });
      w.end();
    }
    expect(bad).toBe(0);
  });
  it('on passe sous un pont et on se tient sur une estrade', () => {
    const w = open();
    w.add({ ...car(5, 5), y: 0.4 });
    w.add({ x: 7, z: 7, a: 0, long: 0.5, wide: 0.5, y: 0, tall: 0.08 });
    w.begin(DT);
    expect(w.step(1, 5, 0, 5, 0)).toMatchObject({ x: 5, z: 5 });
    expect(w.step(2, 7, 0.08, 7, 0)).toMatchObject({ x: 7, z: 7 });
    const s = w.step(3, 7, 0, 7, 0);
    expect(w.free(s.x, 0, s.z)).toBe(true);
  });

  it('knows the corners of a car, turned or not', () => {
    const car = { x: 10, z: 20, a: 0, long: 0.2, wide: 0.1 };
    const box = (a: number) => {
      const l = corners({ ...car, a });
      for (const [x, z] of l) expect(Math.hypot(x - 10, z - 20)).toBeCloseTo(Math.hypot(0.2, 0.1));
      return [Math.max(...l.map((q) => q[0])) - 10, Math.max(...l.map((q) => q[1])) - 20];
    };
    expect(box(0)[0]).toBeCloseTo(0.1);
    expect(box(0)[1]).toBeCloseTo(0.2);
    // Across the street it is as wide as it was long; aslant, a corner reaches further than its nose would.
    expect(box(Math.PI / 2)[0]).toBeCloseTo(0.2);
    expect(box(Math.PI / 4)[0]).toBeCloseTo(0.3 * Math.SQRT1_2);
  });
});
