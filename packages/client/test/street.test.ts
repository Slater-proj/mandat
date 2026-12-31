import { describe, expect, it } from 'vitest';
import { Car, type Streets, share, weigh } from '../src/drive/car.ts';
import { METRES } from '../src/drive/scale.ts';
import { Street, under } from '../src/view/street.ts';

const flat: Streets = { y: () => 0, paved: () => true, grip: 1, solid: () => false };
const street = (c: Car, wall = (_x: number, _z: number) => false) =>
  new Street(
    () => ({ id: 1, x: c.x, z: c.z, a: c.a }),
    wall,
    () => {},
    () => {},
  );
const DT = 1 / 60;
/** Runs into a car parked four metres ahead, then lets everything come to rest. */
const bump = (kmh: number, wall?: (x: number, z: number) => boolean) => {
  const c = new Car(0, 0, 0),
    s = street(c, wall);
  c.v = kmh / 3.6 / METRES;
  const at = { x: 0.02, z: 0.6 };
  let first = 0;
  for (let i = 0; i < 300; i++) {
    const m = s.moved(-7, at.x, at.z),
      x = at.x + (m?.x ?? 0),
      z = at.z + (m?.z ?? 0),
      was = c.v;
    c.step({ go: 0, turn: 0, brake: false }, flat, DT, [
      { x, z, a: m?.a ?? 0, long: 2.1 / METRES, wide: 0.9 / METRES, who: -7 },
    ]);
    if (c.met && !first) first = c.v / was;
    s.run(c);
    s.step(DT, { each: () => {} }, false);
  }
  return { c, first, m: s.moved(-7, at.x, at.z) };
};

describe('la rue autour du joueur', () => {
  it('une voiture garée recule sous le choc, d’autant plus que l’on va vite, et y reste', () => {
    const slow = bump(20),
      fast = bump(50);
    expect(slow.first).toBeCloseTo(share(1).kept, 1);
    expect(slow.m!.z * METRES).toBeGreaterThan(0.3);
    expect(fast.m!.z * METRES).toBeGreaterThan(slow.m!.z * METRES * 2.5);
    expect(fast.m!.z * METRES).toBeLessThan(14);
    // Nobody ends up inside the other one.
    expect(0.6 + fast.m!.z - fast.c.z).toBeGreaterThan(3.8 / METRES);
  });
  it('un mur l’arrête', () => {
    const { m } = bump(50, (_x, z) => z > 0.8);
    expect(m!.z).toBeLessThan(0.21);
  });
  it('le choc ne crée pas de vitesse', () => {
    const { kept, given } = share(10);
    expect(kept + given).toBeCloseTo(10);
    expect(given).toBeGreaterThan(kept);
  });
  it('un choc conserve la quantité de mouvement, et un bus bouge à peine', () => {
    const car = weigh(4.2, 1.8),
      coach = weigh(12, 2.5);
    expect(car).toBeGreaterThan(1100);
    expect(car).toBeLessThan(1500);
    expect(coach / car).toBeGreaterThan(7);
    for (const [a, b] of [
      [car, car],
      [car, coach],
      [coach, car],
    ]) {
      const { kept, given } = share(14, a, b);
      expect(a * kept + b * given).toBeCloseTo(a * 14, 4);
      // Some of the energy goes into the metal, none comes from nowhere.
      expect(a * kept ** 2 + b * given ** 2).toBeLessThan(a * 14 ** 2);
    }
    expect(share(14, car, coach).given).toBeLessThan(2);
    // The lighter one is sent back.
    expect(share(14, car, coach).kept).toBeLessThan(0);
  });
  it('seul ce qui est devant les pare-chocs est touché, du côté où l’on va', () => {
    const c = Object.assign(new Car(0, 0, 0), { v: 0.5 }),
      front = c.long / 2 + 0.02;
    expect(under(c, 0, front)).toBe(true);
    expect(under(c, 0, -front)).toBe(false);
    expect(under(c, 0.2, front)).toBe(false);
    c.v = -0.5;
    expect(under(c, 0, -front)).toBe(true);
  });
});
