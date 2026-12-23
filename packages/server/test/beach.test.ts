import { cx, cy, MAP, WATER } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { BATHING, beachOf, swimWeather } from '../src/sim/beach.ts';
import { complete, decide } from '../src/sim/mind.ts';
import { run, withPlayer } from './helpers.ts';

/** A strip of sea laid along a street of the town. */
function coast() {
  const g = withPlayer(4),
    { w, c } = g;
  run(w, 6);
  for (let y = c.y - 20; y < c.y + 20; y++)
    for (let x = c.x + 9; x < c.x + 20; x++) {
      const i = y * MAP + x;
      if (w.at[i]) w.removeBuilding(w.buildings.get(w.at[i])!);
      w.road[i] = w.rail[i] = w.wall[i] = 0;
      w.owner[i] = 1;
      w.height[i] = x < c.x + 12 ? WATER : 1;
      if (x === c.x + 9) w.road[i] = 1;
    }
  w.tick += 144;
  Object.assign(w.weather, { kind: 'clear', temp: 27 });
  w.pollution.fill(0);
  w.nuisance.fill(0);
  w.noise.fill(0);
  c.river = 100;
  return g;
}
describe('plage', () => {
  it('se trouve sur le sable libre, au bord d’une rue', () => {
    const { w, c } = coast(),
      b = beachOf(w, c)!;
    expect(b.cells.length).toBeGreaterThan(3);
    for (const i of b.cells) {
      expect(w.isWater(i)).toBe(false);
      expect(w.isWater(i + 1)).toBe(true);
      expect(Math.hypot(cx(i) - cx(b.road), cy(i) - cy(b.road))).toBeLessThan(8);
    }
    expect(b.q).toBeGreaterThan(90);
    expect(swimWeather(w, c)).toBeGreaterThan(10);
  });
  it('se vide quand l’eau est sale, et dit pourquoi', () => {
    const { w, c } = coast();
    w.pollution.fill(60);
    const b = beachOf(w, c)!;
    expect(b.q).toBeLessThan(BATHING);
    expect(b.why).toBe('air pollué');
    expect(swimWeather(w, c)).toBe(0);
    w.pollution.fill(0);
    w.tick += 144;
    expect(swimWeather(w, c)).toBeGreaterThan(10);
    w.weather.temp = 8;
    expect(swimWeather(w, c)).toBe(0);
  });
  it('des habitants y passent la journée, puis rentrent', () => {
    const { w } = coast();
    while (w.cal.hour < 13) w.tick++;
    const l = [...w.people(0)].filter((a) => w.age(a) > 18 && !a.jail && a.home && !a.way);
    for (const a of l) {
      Object.assign(a.need, { fun: 8, energy: 95, food: 95, social: 80, health: 95 });
      a.workDay = w.cal.day;
      a.trust = 60;
      decide(w, a);
    }
    const there = l.filter((a) => a.act === 'beach');
    expect(there.length).toBeGreaterThan(3);
    const a = there[0];
    expect(a.at).toBe(0);
    w.tick += 18;
    complete(w, a);
    expect(a.need.fun).toBeGreaterThan(60);
    a.need.energy = 1;
    w.trips.delete(a.id);
    decide(w, a);
    expect(a.at).toBe(a.home);
  });
});
