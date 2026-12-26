import { describe, expect, it } from 'vitest';
import {
  booster,
  CRAFTS,
  type Craft,
  gaze,
  HOVER,
  LANDING,
  LEG,
  LIGHT,
  type Pose,
  RETURN,
  SLAB,
  ship,
  upper,
} from '../src/view/flights.ts';

/** Largest jump between two images of a flight, 60 images per second: [cells, radians]. */
function jumps(pose: (t: number) => Pose | null, from: number, to: number) {
  let far = 0,
    turn = 0,
    last = pose(from);
  for (let t = from; t < to; t += 1 / 60) {
    const p = pose(t);
    if (p && last) {
      far = Math.max(far, Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z));
      turn = Math.max(turn, Math.abs(p.a - last.a));
    }
    last = p;
  }
  return [far, turn];
}
const all = Object.entries(CRAFTS) as [string, Craft][];
describe('vols spatiaux', () => {
  it.each(all)('%s : rien ne saute, ni au départ, ni à la séparation, ni au retour', (_, c) => {
    for (const f of [booster, upper]) {
      const [far, turn] = jumps((t) => f(c, t), 0, c.end);
      // Forty cells a second is the most it does, high in the sky.
      expect(far).toBeLessThan(0.9);
      expect(turn).toBeLessThan(0.03);
    }
  });
  it.each(all)('%s : les étages ne font qu’un jusqu’à la séparation, puis s’éloignent', (_, c) => {
    const gap = (t: number) => {
      const [b, u] = [booster(c, t), upper(c, t)!];
      return Math.hypot(u.x - b.x, u.y - b.y);
    };
    for (let t = 0; t <= c.sep; t += 0.25) expect(gap(t)).toBeCloseTo((c.first + c.second) / 2, 5);
    for (let t = c.sep + 0.2; t < c.sep + 6; t += 0.2) expect(gap(t + 0.2)).toBeGreaterThan(gap(t));
  });
  it.each(all)('%s : se sépare haut, et ne passe jamais sous sa table', (_, c) => {
    expect(booster(c, c.sep).y).toBeGreaterThan(40);
    if (c.way === 'lost') return;
    for (let t = 0; t < c.end; t += 0.05) expect(booster(c, t).y - c.first / 2).toBeGreaterThan(SLAB);
  });
  it('le géant finit exactement sur sa table, le lanceur moyen debout sur ses pieds', () => {
    const g = CRAFTS.giant,
      m = CRAFTS.medium;
    expect(booster(g, g.end)).toMatchObject({ x: 0, z: 0, a: 0, thrust: 0 });
    expect(booster(g, g.end).y).toBeCloseTo(g.table + g.first / 2, 6);
    expect(booster(g, g.home).y).toBeCloseTo(g.table + g.first / 2 + HOVER, 3);
    const p = booster(m, m.end);
    expect([LIGHT[0] + p.x, LIGHT[1] + p.z]).toEqual([LANDING[0], LANDING[1]]);
    expect(p.y).toBeCloseTo(SLAB + LEG + m.first / 2, 6);
  });
  it('un booster vole engins en bas pour se poser, le nez en bas jamais', () => {
    for (const c of [CRAFTS.giant, CRAFTS.medium])
      for (let t = c.home - 4; t < c.home; t += 0.1) expect(Math.abs(booster(c, t).a)).toBeLessThan(0.02);
  });
  it('le vaisseau tombe à plat, se redresse et se pose debout', () => {
    const [far, turn] = jumps(ship, 0, RETURN.end);
    expect(far).toBeLessThan(0.3);
    expect(turn).toBeLessThan(0.03);
    expect(ship(RETURN.flip - 2).a).toBeGreaterThan(1.4);
    const down = ship(RETURN.land + 0.1);
    expect(Math.hypot(down.x, down.a)).toBeLessThan(1e-3);
    expect(down.y).toBeCloseTo(CRAFTS.giant.second / 2, 3);
    for (let t = 0; t < RETURN.end; t += 0.05) {
      const p = ship(t);
      // Flat or upright, no part of it goes through the slab.
      expect(p.y - (CRAFTS.giant.second / 2) * Math.abs(Math.cos(p.a))).toBeGreaterThan(-0.01);
    }
  });
  it('l’œil suit la fusée sans à-coup et revient au sol', () => {
    for (const [, c] of all) {
      expect(jumps((t) => gaze(c, t), 0, c.end)[0]).toBeLessThan(1.3);
      expect(Math.abs(gaze(c, c.end).y)).toBeLessThan(6);
    }
  });
});
