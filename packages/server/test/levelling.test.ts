import {
  bank,
  CELLS,
  groundBill,
  groundwork,
  idx,
  levelling,
  MAP,
  MAX_WALL,
  steepAt,
  unfit,
  WATER,
} from '@mandat/shared';
import { describe, expect, it } from 'vitest';

/** A bare country with one street, whose land rises from south to north by `slope` steps a cell. */
const country = (slope: number) => {
  const height = new Uint8Array(CELLS),
    road = new Uint8Array(CELLS),
    at = new Int32Array(CELLS);
  for (let i = 0; i < CELLS; i++)
    height[i] = Math.round(8 + Math.max(-4, Math.min(9, (60 - Math.floor(i / MAP)) * slope)));
  for (let x = 40; x < 80; x++) road[idx(x, 60)] = 1;
  return { height, road, at };
};
const run = (m: ReturnType<typeof country>) => {
  const g = levelling(m.height, m.road, m.at, MAP, WATER);
  for (;;) {
    const r = g.next();
    if (r.done) return r.value.u;
  }
};

describe('terrassements', () => {
  it('en plaine, bâtir ne demande ni terre ni mur', () => {
    const m = country(0),
      g = groundwork(m, 50, 59, 1);
    expect(g).toMatchObject({ up: 0, down: 0, wall: 0, walls: 0 });
    expect(groundBill(g, 0).cost).toBe(0);
    expect(steepAt(m, 50, 59, 1)).toBe(false);
  });
  it('plus c’est pentu et plus c’est grand, plus c’est cher', () => {
    const cost = (slope: number, n: number) => groundBill(groundwork(country(slope), 50, 60 - n, n), 0).cost;
    expect(cost(0.5, 1)).toBeGreaterThan(0);
    expect(cost(1, 2)).toBeGreaterThan(cost(0.5, 2));
    expect(cost(0.5, 4)).toBeGreaterThan(cost(0.5, 2));
  });
  it('la terre déblayée sert ailleurs : un remblai coûte moins à qui en a', () => {
    const g = { up: 20, down: 0, wall: 0, walls: 0, depth: 1, level: 8 };
    expect(groundBill(g, 100).cost).toBeLessThan(groundBill(g, 0).cost);
    expect(groundBill(g, 100).soil).toBe(80);
  });
  it('un site absurde est refusé, et la recherche rapide le sait déjà', () => {
    // Two streets on both sides of a cliff: the house between them would need a wall as high as a tower.
    const m = country(0);
    for (let i = 0; i < CELLS; i++) if (Math.floor(i / MAP) < 59) m.height[i] = 15;
    for (let x = 40; x < 80; x++) m.road[idx(x, 58)] = 1;
    const g = groundwork(m, 50, 59, 1);
    expect(g.wall).toBeGreaterThan(MAX_WALL);
    expect(unfit(g, 1)).toMatch(/mur de soutènement/);
    expect(steepAt(m, 50, 59, 1)).toBe(true);
    // Whoever comes for the slope digs their own way.
    expect(unfit(g, 1, 'quarry')).toBe('');
  });
  it('autour des travaux, la terre tient : jamais plus raide qu’un talus', () => {
    const m = country(0);
    // A pillar of rock beside the street, with nothing on it.
    for (let y = 56; y < 59; y++) for (let x = 50; x < 53; x++) m.height[idx(x, y)] = 15;
    const u = run(m);
    expect(u[idx(51, 59)] - u[idx(51, 60)]).toBeLessThanOrEqual(bank(1) + 0.01);
    expect(u[idx(51, 58)] - u[idx(51, 60)]).toBeLessThanOrEqual(bank(2) + 0.01);
    // Far from it, nobody touches the mountain.
    m.height[idx(20, 20)] = 15;
    expect(run(m)[idx(20, 20)]).toBe(15);
  });
  it('les rues et les parcelles d’un quartier se nivellent ensemble', () => {
    const m = country(0);
    for (let i = 0; i < CELLS; i++) if (Math.floor(i / MAP) < 57) m.height[i] = 12;
    for (let x = 40; x < 80; x++) m.road[idx(x, 55)] = 1;
    const gap = () => {
        const u = run(m);
        return u[idx(60, 55)] - u[idx(60, 60)];
      },
      apart = gap();
    let id = 1;
    for (let x = 40; x < 80; x++) for (let y = 56; y < 60; y++) m.at[idx(x, y)] = id++;
    expect(gap()).toBeLessThan(apart * 0.75);
  });
});
