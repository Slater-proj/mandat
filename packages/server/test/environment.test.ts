import { cx, cy, idx, MAP, WEATHERS } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { airDaily } from '../src/sim/air.ts';
import { utilities } from '../src/sim/city.ts';
import { addHerd } from '../src/sim/fauna.ts';
import { firesHourly, igniteTree, wetSky } from '../src/sim/fire.ts';
import { floodHourly } from '../src/sim/hazards.ts';
import { foresee, impose, weatherHourly } from '../src/sim/nature.ts';
import { fairWeather, outside } from '../src/sim/sky.ts';
import type { World } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

/** A square of forest in the empty countryside, all of it flat, dry and identical. */
function plantation(w: World, r = 12) {
  const x0 = 80,
    y0 = 80;
  for (let y = y0 - r; y <= y0 + r; y++)
    for (let x = x0 - r; x <= x0 + r; x++) {
      const i = idx(x, y);
      if (w.at[i]) w.removeBuilding(w.buildings.get(w.at[i])!);
      w.road[i] = w.zone[i] = w.owner[i] = w.wall[i] = w.burn[i] = w.flora[i] = 0;
      w.height[i] = 9;
      w.tree[i] = 3;
    }
  w.roads.bump();
  w.herds = [];
  return idx(x0, y0);
}
const burn = (w: World, hours: number) => {
  for (let h = 0; h < hours; h++) firesHourly(w);
};
const blaze = (w: World, kind: 'clear' | 'rain', wind: number, dry: number) => {
  Object.assign(w.weather, { kind, wind, dir: 0, until: 1e9, next: [] });
  w.dry = dry;
  w.opts.fires = 1;
};

describe('le feu', () => {
  it('grandit et gagne en intensité tant que les conditions sont réunies', () => {
    const { w } = withPlayer(42),
      i = plantation(w);
    blaze(w, 'clear', 0.7, 95);
    igniteTree(w, i);
    burn(w, 2);
    const small = Math.max(...w.heat.values()),
      few = w.flames.size;
    burn(w, 5);
    expect(w.flames.size).toBeGreaterThan(few * 3);
    expect(Math.max(...w.heat.values())).toBeGreaterThan(small * 1.4);
  });
  it('court dans le sens du vent', () => {
    const { w } = withPlayer(42),
      i = plantation(w);
    blaze(w, 'clear', 0.9, 85);
    igniteTree(w, i);
    burn(w, 6);
    let sum = 0,
      n = 0;
    for (let y = 68; y <= 92; y++)
      for (let x = 68; x <= 92; x++)
        if (w.burn[idx(x, y)]) {
          sum += x - 80;
          n++;
        }
    expect(sum / n).toBeGreaterThan(0.6);
  });
  it('s’étouffe sous la pluie et ne prend pas dans une forêt humide', () => {
    const { w } = withPlayer(42),
      i = plantation(w);
    blaze(w, 'rain', 0.3, 30);
    for (const d of [0, 1, -1, MAP]) igniteTree(w, i + d);
    burn(w, 12);
    expect(w.flames.size).toBeLessThan(3);
  });
  it('fait fuir les bêtes, et tue celles qu’il rattrape', () => {
    // Whether a given herd is caught is a matter of luck: over several woods, some always are.
    let left = 0;
    for (const seed of [42, 7, 3]) {
      const { w } = withPlayer(seed),
        i = plantation(w);
      blaze(w, 'clear', 0.8, 95);
      igniteTree(w, i);
      burn(w, 5);
      const near = [...w.flames][0];
      w.herds = [];
      addHerd(w, 'deer', cx(near), cy(near), 40);
      burn(w, 1);
      const h = w.herds[0];
      expect(Math.hypot(h.tx - h.x, h.ty - h.y)).toBeGreaterThan(5);
      burn(w, 12);
      left += w.herds[0]?.m.length ?? 0;
    }
    expect(left).toBeLessThan(120);
  });
});

describe('le ciel', () => {
  it('annonce le temps à venir, puis tient parole', () => {
    const { w } = withPlayer(42);
    foresee(w);
    const [kind, at] = w.weather.next[0];
    expect(w.weather.next.length).toBeGreaterThanOrEqual(3);
    w.tick = at;
    weatherHourly(w);
    expect(w.weather.kind).toBe(kind);
  });
  it('respecte les saisons : ni neige en été, ni canicule en hiver', () => {
    const { w } = withPlayer(42),
      seen = [new Set<string>(), new Set<string>(), new Set<string>(), new Set<string>()];
    for (let h = 0; h < 24 * 24 * 6; h++) {
      w.sun = w.tick += 6;
      weatherHourly(w);
      seen[w.cal.season].add(w.weather.kind);
      expect(WEATHERS).toHaveProperty(w.weather.kind);
    }
    // The first spell of a season may have been forecast during the previous one.
    expect(seen[0].has('snow')).toBe(true);
    expect(seen[2].has('heatwave')).toBe(true);
    expect(seen[2].has('coldsnap')).toBe(false);
    expect(seen.reduce((n, s) => n + s.size, 0)).toBeGreaterThan(20);
  });
  it('accorde la température au ciel, et la neige fond quand il fait doux', () => {
    const { w } = withPlayer(42);
    while (w.cal.season !== 2) w.sun = w.tick += 144;
    impose(w, 'snow', 72);
    expect(w.weather.temp).toBeLessThanOrEqual(1);
    for (let h = 0; h < 12; h++) {
      w.sun = w.tick += 6;
      weatherHourly(w);
      floodHourly(w);
    }
    const deep = w.snowpack;
    expect(deep).toBeGreaterThan(5);
    impose(w, 'clear', 6 * 72);
    for (let h = 0; h < 60; h++) {
      w.sun = w.tick += 6;
      weatherHourly(w);
      floodHourly(w);
    }
    expect(w.snowpack).toBeLessThan(deep * 0.2);
  });
  it('change ce que font les habitants', () => {
    const { w, c } = withPlayer(42);
    impose(w, 'clear', 100);
    w.weather.temp = 20;
    const fine = outside(w, c, 30);
    expect(fairWeather(w, c)).toBe(true);
    impose(w, 'hail', 100);
    expect(outside(w, c, 30)).toBeLessThan(fine / 2);
    expect(fairWeather(w, c)).toBe(false);
    expect(wetSky(w)).toBeGreaterThan(0);
    // Children see snow differently.
    impose(w, 'snow', 100);
    expect(outside(w, c, 8)).toBeGreaterThan(outside(w, c, 40));
  });
});

describe('le thermomètre', () => {
  it('monte et descend par degrés, et sent venir le changement de temps', () => {
    const { w } = withPlayer(3);
    w.opts.wrath = 0;
    run(w, 1);
    let was = w.weather.temp,
      wet = 0;
    for (let i = 0; i < 24 * 96; i++) {
      run(w, 1 / 24);
      const { kind, temp } = w.weather;
      expect(Math.abs(temp - was)).toBeLessThanOrEqual(kind === 'snow' ? 6 : 3);
      was = temp;
      if (kind === 'rain') wet++;
      if (kind === 'snow') expect(temp).toBeLessThanOrEqual(2);
    }
    expect(wet).toBeGreaterThan(10);
  });
});
describe('la pollution', () => {
  it('dérive avec le vent et se dissipe quand la source s’arrête', () => {
    const { w } = withPlayer(42);
    Object.assign(w.weather, { kind: 'clear', wind: 0.75, dir: 0 });
    w.pollution.fill(0);
    w.tree.fill(0);
    const i = idx(80, 80);
    w.pollution[i] = 100;
    airDaily(w);
    expect(w.pollution[idx(83, 80)]).toBeGreaterThan(w.pollution[idx(77, 80)]);
    for (let d = 0; d < 8; d++) airDaily(w);
    expect(w.pollution[idx(83, 80)]).toBeLessThan(1);
  });
  it('nomme ses sources, et leurs parts font un tout', () => {
    const { w, c } = withPlayer(42);
    run(w, 40);
    airDaily(w);
    const parts = Object.values(c.air).reduce((a, b) => a + b, 0);
    expect(parts).toBeGreaterThan(96);
    expect(parts).toBeLessThan(104);
  });
  it('salit la rivière sans épuration, et la station la soigne', () => {
    const { w, c } = withPlayer(42);
    run(w, 20);
    c.pop = 800;
    for (let d = 0; d < 60; d++) airDaily(w);
    const dirty = c.river;
    const s = w.of(0, 'hall')[0];
    // Any running building will do to carry the plant.
    const plant = { ...s, id: w.id(), type: 'sewer' as const, on: true, work: [], ready: 0 };
    w.buildings.set(plant.id, plant);
    w.bVersion++;
    for (let d = 0; d < 60; d++) airDaily(w);
    expect(dirty).toBeLessThan(70);
    expect(c.river).toBeGreaterThan(dirty);
  });
  it('le froid fait tourner le gaz ou l’électricité', () => {
    const { w, c } = withPlayer(42);
    run(w, 30);
    w.weather.temp = 20;
    utilities(w);
    const mild = c.power[1];
    w.weather.temp = -10;
    utilities(w);
    expect(c.power[1]).toBeGreaterThan(mild * 1.03);
  });
});
