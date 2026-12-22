import { BUILDINGS, COST, Command, idx, WATER } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { withPlayer } from './helpers.ts';

describe('commandes', () => {
  it('fait payer une route au juste prix et la pose', () => {
    const { w, c, p } = withPlayer(),
      m = c.money,
      r = apply(w, c, { k: 'road', level: 1, x0: c.x + 4, y0: c.y, x1: c.x + 8, y1: c.y }, p);
    expect(r.ok).toBe(true);
    expect(m - c.money).toBe(5 * COST.street);
    expect(w.road[idx(c.x + 8, c.y)]).toBe(1);
  });
  it('refuse de construire hors du territoire, sur l’eau, sans route ou sans argent', () => {
    const { w, c, p } = withPlayer(),
      o = w.cities[1];
    expect(apply(w, c, { k: 'build', type: 'park', x: o.x + 5, y: o.y + 5 }, p).msg).toContain('territoire');
    const i = idx(c.x + 4, c.y + 1);
    w.height[i] = WATER - 1;
    expect(apply(w, c, { k: 'build', type: 'park', x: c.x + 4, y: c.y + 1 }, p).msg).toContain('eau');
    expect(apply(w, c, { k: 'build', type: 'park', x: c.x + 8, y: c.y + 8 }, p).msg).toContain('route');
    c.money = 0;
    expect(apply(w, c, { k: 'build', type: 'police', x: c.x + 4, y: c.y + 2 }, p).ok).toBe(false);
    expect(c.money).toBe(0);
  });
  it('ne laisse pas construire une zone ni la mairie comme un équipement', () => {
    const { w, c, p } = withPlayer();
    for (const type of ['res', 'hall', 'constructor', '__proto__'])
      expect(apply(w, c, { k: 'build', type, x: c.x + 4, y: c.y + 1 }, p).ok).toBe(false);
  });
  it('creuse sous le niveau de l’eau et inversement', () => {
    const { w, c, p } = withPlayer(),
      x = c.x + 7,
      y = c.y + 7,
      i = idx(x, y);
    w.height[i] = WATER;
    apply(w, c, { k: 'terraform', mode: 'down', x0: x, y0: y, x1: x, y1: y }, p);
    expect(w.isWater(i)).toBe(true);
    apply(w, c, { k: 'terraform', mode: 'up', x0: x, y0: y, x1: x, y1: y }, p);
    expect(w.isWater(i)).toBe(false);
  });
  it('n’achète que des terres contiguës, et pas à une ville hostile', () => {
    const { w, c, p } = withPlayer(),
      o = w.cities[1];
    expect(apply(w, c, { k: 'annex', x0: 0, y0: 0, x1: 0, y1: 0 }, p).ok).toBe(false);
    expect(apply(w, c, { k: 'annex', x0: o.x + 8, y0: o.y + 8, x1: o.x + 8, y1: o.y + 8 }, p).msg).toContain('refuse');
    expect(apply(w, c, { k: 'annex', x0: c.x + 14, y0: c.y, x1: c.x + 16, y1: c.y }, p).ok).toBe(true);
  });
  it('rejette les messages réseau malformés', () => {
    for (const bad of [
      { k: 'road', level: 3, x0: 0, y0: 0, x1: 1, y1: 1 },
      { k: 'zone', zone: 1, x0: -1, y0: 0, x1: 1, y1: 1 },
      { k: 'tax', income: 900, property: 1, business: 1 },
      { k: 'tax', income: NaN, property: 1, business: 1 },
      { k: 'rien' },
    ])
      expect(Command.safeParse(bad).success).toBe(false);
  });
  it('le catalogue est cohérent', () => {
    for (const [k, d] of Object.entries(BUILDINGS)) {
      expect(d.name, k).toBeTruthy();
      if (d.service) expect(d.radius, k).toBeGreaterThan(0);
      expect(d.jobs.length, k).toBeGreaterThan(0);
    }
  });
});
