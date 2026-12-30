import { BUILDINGS, CELLS, cx, cy, HEAD, headIssue, headrace, spate, WATER } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { utilities } from '../src/sim/city.ts';
import { siteIssue } from '../src/sim/commands.ts';
import { createWorld } from '../src/sim/engine.ts';
import { plantOf, powerOf, raceOf } from '../src/sim/plants.ts';
import type { World } from '../src/sim/world.ts';

/** Every dry place where a wheel could stand, the best first. */
const sites = (w: World) => {
  const l: [number, number][] = [];
  for (let i = 0; i < CELLS; i++) {
    if (w.height[i] < WATER || w.at[i] || w.road[i]) continue;
    const h = headrace(w.places, w.height, cx(i), cy(i));
    if (h) l.push([i, h.mw]);
  }
  return l.sort((a, b) => b[1] - a[1]);
};
const mill = (w: World, i: number) => {
  const b = w.addBuilding(1, 'mill', cx(i), cy(i), 1);
  b.ready = 0;
  w.net[i + 1] |= 1;
  w.bVersion++;
  return b;
};
describe('petite hydroélectricité', () => {
  it('chaque relief offre des chutes, et l’eau descend toujours du captage à la roue', () => {
    for (const kind of ['alps', 'massif', 'volcano', 'isles'] as const) {
      const w = createWorld(7, 160, kind),
        l = sites(w);
      expect(l.length, kind).toBeGreaterThan(50);
      for (const [i] of l.slice(0, 40)) {
        const r = headrace(w.places, w.height, cx(i), cy(i))!;
        expect(r.drop).toBeGreaterThanOrEqual(HEAD);
        expect(w.height[r.pipe[0]]).toBeGreaterThan(w.height[r.pipe[r.pipe.length - 1]]);
        // The wheel stands right beside the water.
        const e = r.pipe[r.pipe.length - 1];
        expect(Math.max(Math.abs(cx(e) - cx(i)), Math.abs(cy(e) - cy(i)))).toBeLessThanOrEqual(1);
      }
    }
  });
  it('pas de ruisseau, pas de centrale ; une chute ne sert qu’une fois', () => {
    const w = createWorld(7, 160, 'alps'),
      [[best]] = sites(w),
      c = w.cities[0];
    const dry = Array.from({ length: CELLS }, (_, i) => i).find(
      (i) => w.height[i] >= WATER && !headrace(w.places, w.height, cx(i), cy(i)),
    )!;
    expect(siteIssue(w, c, 'mill', cx(dry), cy(dry))).toMatch(/ruisseau/);
    expect(siteIssue(w, c, 'mill', cx(best), cy(best))).toBe('');
    const b = mill(w, best);
    expect(headIssue(w.places, w.height, cx(best), cy(best), [b])).toMatch(/déjà/);
  });
  it('la puissance suit la pluie, un lac l’égalise, le réseau reçoit ce que la fiche annonce', () => {
    const w = createWorld(7, 160, 'alps'),
      b = mill(w, sites(w)[0][0]),
      until = (season: number) => {
        while (w.sky.season !== season) w.tick += 144;
      };
    w.wet = 0;
    until(2);
    const low = powerOf(w, b);
    w.wet = 60;
    until(1);
    expect(powerOf(w, b)).toBeGreaterThan(low * 2);
    expect(spate(2, 0, true)).toBeGreaterThan(spate(2, 0, false) * 1.3);
    w.grid.bump();
    utilities(w);
    const p = plantOf(w, b)!;
    expect(p.rated).toBe(raceOf(w, b)!.mw);
    expect(p.rated).toBeGreaterThan(BUILDINGS.mill.power);
    expect(p.linked).toBe(true);
    // The lines keep a little of it on the way.
    expect(p.has).toBeGreaterThanOrEqual(p.now * 0.94 - 1);
  });
  it('le ruisseau détourné, la roue s’arrête', () => {
    const w = createWorld(7, 160, 'alps'),
      b = mill(w, sites(w)[0][0]);
    expect(raceOf(w, b)).not.toBeNull();
    for (const p of w.places) if (p.line) p.line = [];
    w.placesVersion++;
    utilities(w);
    expect(raceOf(w, b)).toBeNull();
    expect(b.why).toMatch(/ruisseau/);
    expect(powerOf(w, b)).toBe(0);
  });
});
