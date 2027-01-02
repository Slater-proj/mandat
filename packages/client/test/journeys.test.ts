import { idx, MAP, type TripDTO } from '@mandat/shared';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { furrow, stroll } from '../src/view/gaits.ts';

import type { Journey } from '../src/view/journeys.ts';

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
    // Four seconds on foot, less the time to get out of the door: five or six metres, less than half a cell.
    expect((all.get(1).e * 14) / 4).toBeGreaterThan(1.1);
    expect((all.get(1).e * 14) / 4).toBeLessThan(1.8);
  });
  it('are only driven where the player looks', () => {
    const j = J.journey(trip(1, 1, line(40, 60)));
    expect(J.crosses(j, 50, 44, 5)).toBe(true);
    expect(J.crosses(j, 50, 60, 5)).toBe(false);
    expect(J.crosses(j, 90, 40, 5)).toBe(false);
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
    for (let k = 0; k < 1200 && all.get(1); k++) {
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
    for (const j of [foot, car, gone]) expect(J.afoot(j)).toBe(false);
    // The driver gets out and walks to the door; whoever left the map has no door to go to.
    car.t = 5;
    expect(J.boarding(car)).toBeGreaterThan(0);
    // Far from the door, the walk takes the time it takes, and the car stays there meanwhile.
    J.reach(car, 0.88);
    expect(car.walk![1]).toBeCloseTo(0.88 / J.PACE[0] + 1.1);
    car.rest = 0.5;
    expect(J.boarding(car)).toBeGreaterThan(1);
    car.rest = 5;
    expect(J.boarding(car)).toBeLessThan(1);
    car.rest = 60;
    expect(J.boarding(car)).toBeNull();
    expect(J.boarding(foot)).toBeNull();
    expect(J.boarding(gone)).toBeNull();
  });
});

describe('hand in hand', () => {
  it('a child keeps step with the parent, even one who is held up or still busy', () => {
    const all = new Map<number, Journey>(),
      way = line(80, 90, 80);
    J.depart(all, trip(1, 0, line(70, 74, 80)));
    // The outing is announced while the parent still walks home from work.
    J.depart(all, { ...trip(1, 0, way), s: 50 });
    J.depart(all, { ...trip(2, 0, way), s: 50, y: 1, w: 1 });
    J.advance(all, 0.5);
    expect(J.inside(all.get(2)!)).toBe(true);
    let together = 0;
    for (let i = 0; i < 900 && all.has(1); i++) {
      const p = all.get(1)!;
      if (p.s === 50) p.held = i % 7 === 0;
      J.advance(all, 0.1);
      const [a, b] = [all.get(1), all.get(2)];
      if (a?.s === 50 && b && a.age > 0.2 && !a.rest) {
        expect(Math.abs(a.e - b.e)).toBeLessThan(0.08);
        together++;
      }
    }
    expect(together).toBeGreaterThan(30);
    for (let i = 0; i < 200; i++) J.advance(all, 0.5);
    expect(all.size).toBe(0);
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

describe('the clock of the town', () => {
  const run = (haste: number, seen: boolean) => {
    const all = new Map<number, Journey>(),
      way = { ...trip(1, 0, line(40, 60)), s: 100, d: 9 };
    J.depart(all, way);
    let now = 100;
    while (all.size && !all.get(1)?.rest && now < 400) {
      const dt = 0.016 * haste;
      now += dt / 10;
      J.advance(all, dt, { now, haste, seen: () => seen });
    }
    return now - 100;
  };
  it('a walk lasts as many minutes of the town at ×1, ×4 and ×64', () => {
    const l = [1, 4, 16, 64].map((h) => run(h, true));
    for (const n of l) expect(Math.abs(n - l[0])).toBeLessThan(0.3);
    // On time, give or take the moment it takes to leave the house.
    expect(l[0]).toBeLessThan(9 * 1.3);
  });
  it('whoever is late where nobody looks is where the town says', () => {
    const all = new Map<number, Journey>();
    J.depart(all, { ...trip(1, 0, line(40, 60)), s: 100, d: 9 });
    J.advance(all, 0.1, { now: 104.5, haste: 4, seen: () => false });
    expect(all.get(1)!.e / all.get(1)!.L).toBeCloseTo(0.5, 1);
  });
});
