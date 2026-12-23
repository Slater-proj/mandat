import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('matchMedia', () => ({ matches: false }));
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
const { booster, FLIGHT, ship } = await import('../src/view/starship.ts');

/** Largest jump between two images of a flight, 60 images per second. */
function jumps(pose: (t: number) => { x: number; y: number; a: number } | null, from: number, to: number) {
  let most = 0,
    last = pose(from);
  for (let t = from; t < to; t += 1 / 60) {
    const p = pose(t);
    if (p && last) most = Math.max(most, Math.abs(p.x - last.x), Math.abs(p.y - last.y), Math.abs(p.a - last.a));
    last = p;
  }
  return most;
}
describe('starship', () => {
  it('le booster monte, se retourne et revient sans jamais sauter', () => {
    expect(jumps(booster, 0, FLIGHT.end)).toBeLessThan(0.2);
    expect(booster(0)).toMatchObject({ x: 0, y: 0 });
    const home = booster(FLIGHT.end);
    expect(Math.hypot(home.x, home.y, home.a)).toBeLessThan(1e-6);
    let top = 0;
    for (let t = 0; t < FLIGHT.end; t += 0.1) {
      const p = booster(t);
      top = Math.max(top, p.y);
      expect(p.y).toBeGreaterThanOrEqual(0);
    }
    expect(top).toBeGreaterThan(12);
  });
  it('le vaisseau tombe à plat, se redresse et se pose debout', () => {
    expect(jumps(ship, 0, FLIGHT.back - 1)).toBeLessThan(0.45);
    expect(jumps(ship, FLIGHT.back, FLIGHT.end)).toBeLessThan(0.25);
    expect(ship(FLIGHT.back - 1)).toBeNull();
    expect(ship(FLIGHT.back + 3)!.a).toBeGreaterThan(1.4);
    const down = ship(FLIGHT.land + 0.1)!;
    expect(Math.hypot(down.x, down.y, down.a)).toBeLessThan(1e-3);
  });
  it('les deux étages sont solidaires jusqu’à la séparation', () => {
    for (let t = 0; t < FLIGHT.sep; t += 0.2) {
      const b = booster(t),
        s = ship(t)!;
      expect(s.x).toBeCloseTo(b.x, 6);
      expect(s.a).toBeCloseTo(b.a, 6);
      expect(s.y - b.y).toBeCloseTo(2.1, 6);
    }
  });
});
