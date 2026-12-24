import { idx, MAP, type TripDTO } from '@mandat/shared';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { furrow, stroll } from '../src/view/gaits.ts';

type Journeys = typeof import('../src/view/journeys.ts');
let J: Journeys;
beforeAll(async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {} }));
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
  J = await import('../src/view/journeys.ts');
});
const line = (x0: number, x1: number, y = 40) => {
  const p: number[] = [];
  for (let x = x0; x !== x1; x += Math.sign(x1 - x0)) p.push(idx(x, y));
  return [...p, idx(x1, y)];
};
const trip = (i: number, m: number, p: number[]) => ({ i, m, p, s: 0, d: 2 }) as TripDTO;

describe('trips on show', () => {
  it('are walked at a natural pace, whatever the simulation says', () => {
    const all = new Map();
    J.depart(all, trip(1, 0, line(40, 46)));
    for (let k = 0; k < 40; k++) J.advance(all, 0.1);
    // Four seconds on foot: about one cell, twelve metres.
    expect(all.get(1).e).toBeGreaterThan(0.7);
    expect(all.get(1).e).toBeLessThan(1.4);
  });
  it('a whole factory leaves one by one, and is empty before long', () => {
    const all = new Map();
    for (let i = 0; i < 120; i++) J.depart(all, trip(5000 + i, 0, line(60, 70, 60)));
    const out = () => [...all.values()].filter((j) => !J.inside(j)).length;
    J.advance(all, 1);
    expect(out()).toBeGreaterThan(2);
    expect(out()).toBeLessThan(10);
    for (let k = 0; k < 240; k++) J.advance(all, 0.1);
    expect(out()).toBe(120);
  });
  it('stop with the game', () => {
    const all = new Map();
    J.depart(all, trip(1, 1, line(40, 50)));
    J.advance(all, 1);
    const at = all.get(1).e;
    J.advance(all, 0);
    expect(all.get(1).e).toBe(at);
  });
  it('are finished before the next one starts: nobody jumps across the town', () => {
    const all = new Map();
    J.depart(all, trip(1, 0, line(40, 44)));
    J.advance(all, 1);
    J.depart(all, trip(1, 0, line(44, 40)));
    let was = all.get(1).e,
      leg = all.get(1);
    for (let k = 0; k < 600 && all.get(1); k++) {
      J.advance(all, 0.1);
      const j = all.get(1);
      if (!j) break;
      if (j === leg) expect(j.e - was).toBeLessThan(0.1);
      else expect(leg.e).toBeCloseTo(leg.L);
      leg = j;
      was = j.e;
    }
    expect(all.size).toBe(0);
  });
  it('end behind a door on foot, at the kerb by car, and out of sight on the edge of the map', () => {
    const foot = J.journey(trip(1, 0, line(40, 44))),
      car = J.journey(trip(2, 1, line(40, 44))),
      gone = J.journey(trip(3, 1, line(MAP - 6, MAP - 1)));
    for (const j of [foot, car, gone]) {
      j.age = 9;
      j.e = j.L;
      j.rest = 1;
    }
    expect(J.shown(foot)).toBe(0);
    expect(J.shown(car)).toBe(1);
    expect(J.shown(gone)).toBe(0);
  });
});

describe('strolls and furrows', () => {
  it('never jump, and stand still between two walks', () => {
    let still = 0;
    for (let id = 0; id < 20; id++) {
      let a = stroll(id, 0, 9, 0.4, 0.4, 0.17);
      for (let t = 0.05; t < 60; t += 0.05) {
        const b = stroll(id, t, 9, 0.4, 0.4, 0.17);
        expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(0.02);
        if (!b.on) still++;
        a = b;
      }
    }
    expect(still).toBeGreaterThan(5000);
  });
  it('work a field in one closed path, always moving forwards', () => {
    for (const [w, h] of [
      [2.6, 1.3],
      [1.1, 3.1],
      [0.5, 2.6],
    ]) {
      let a = furrow(w, h, 0);
      for (let d = 0.02; d < 120; d += 0.02) {
        const b = furrow(w, h, d),
          [dx, dz] = [b[0] - a[0], b[1] - a[1]];
        expect(Math.hypot(dx, dz)).toBeLessThan(0.03);
        // It goes where it points.
        expect(dx * Math.sin(a[2]) + dz * Math.cos(a[2])).toBeGreaterThan(0.01);
        a = b;
      }
    }
  });
});
