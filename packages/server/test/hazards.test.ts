import { ASH, cx, cy, idx, TICKS_PER_HOUR } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { directorDaily, pace } from '../src/sim/director.ts';
import { createWorld } from '../src/sim/engine.ts';
import { firesHourly, ignite } from '../src/sim/fire.ts';
import { crash, douse, floodHourly, igniteTree, quake, spreadWater } from '../src/sim/hazards.ts';
import { abandon, derelictDaily, restore } from '../src/sim/works.ts';
import { deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

/** A dense wood far from any road, to burn in peace. */
const wood = (w: World) => {
  let best = 0,
    top = -1;
  for (let y = 12; y < 148; y += 4)
    for (let x = 12; x < 148; x += 4) {
      let n = 0;
      for (let q = -5; q <= 5; q++)
        for (let p = -5; p <= 5; p++) {
          const i = idx(x + p, y + q);
          n += w.tree[i] && !w.at[i] ? 1 : 0;
        }
      if (n > top && w.tree[idx(x, y)]) {
        top = n;
        best = idx(x, y);
      }
    }
  return best;
};
describe('catastrophes', () => {
  it('quand des rues entières brûlent, la région envoie ses pompiers : la ville n’y reste pas', () => {
    const w = createWorld(42);
    run(w, 40);
    // Two towns: a single one may be unlucky with the wind.
    const left = [1, 2].map((id) => {
      const c = w.cities[id],
        walls = () => [...w.buildings.values()].filter((b) => b.city === c.id && !b.dead).length,
        before = walls();
      for (const b of w.of(c.id, 'fire')) w.removeBuilding(b);
      c.linked = true;
      w.weather.kind = 'heatwave';
      w.dry = 60;
      for (const b of w.of(c.id, 'res').slice(0, 9)) ignite(w, b);
      for (let h = 0; h < 72; h++) {
        w.tick += TICKS_PER_HOUR;
        firesHourly(w);
      }
      expect(w.news.some((n) => n.city === c.id && n.text.includes('colonnes de pompiers'))).toBe(true);
      return walls() / before;
    });
    expect((left[0] + left[1]) / 2).toBeGreaterThan(0.5);
    expect(Math.min(...left)).toBeGreaterThan(0.3);
  });
  it('un feu de forêt se propage, laisse des cendres, et finit par s’éteindre', () => {
    // Rain or a helicopter may put one fire out early: at least one of three must grow.
    let most = 0,
      w = withPlayer(42).w;
    for (const seed of [42, 2, 3]) {
      if (most > 3) break;
      w = withPlayer(seed).w;
      w.dry = 95;
      w.opts.fires = 1;
      expect(igniteTree(w, wood(w))).toBe(true);
      for (let k = 0; k < 6; k++) {
        run(w, 0.5);
        most = Math.max(most, w.flames.size);
      }
    }
    expect(most).toBeGreaterThan(3);
    for (const j of [...w.flames]) douse(w, j);
    expect(w.flames.size).toBe(0);
    expect(w.burn.some((v) => v >= ASH)).toBe(true);
  });
  it('la forêt brûlée repousse avec les années', () => {
    const { w } = withPlayer(42);
    const i = wood(w),
      x = cx(i),
      y = cy(i),
      area: number[] = [];
    for (let q = -3; q <= 3; q++)
      for (let p = -3; p <= 3; p++) {
        const j = idx(x + p, y + q);
        if (w.isWater(j) || w.at[j] || w.road[j]) continue;
        w.tree[j] = 0;
        w.burn[j] = 200;
        area.push(j);
      }
    run(w, 24 * 3);
    expect(area.filter((j) => w.tree[j]).length).toBeGreaterThan(3);
  });
  it('un séisme abîme les murs et peut en faire tomber', () => {
    const { w, c } = withPlayer(42);
    run(w, 30);
    const n = w.buildings.size;
    quake(w, c.x, c.y, 1);
    const hurt = [...w.buildings.values()].filter((b) => b.city === 0 && b.hp < 100).length;
    expect(hurt + n - w.buildings.size).toBeGreaterThan(3);
    expect(w.fx.some((f) => f.k === 'quake')).toBe(true);
  });
  it('un fort séisme sous la ville fait des ruines, et les secours sont appelés pour les ensevelis', () => {
    let ruins = 0,
      calls = 0;
    for (const seed of [1, 2, 3, 4]) {
      const { w, c } = withPlayer(42);
      run(w, 30);
      w.rng.state = seed * 7919;
      w.calls = [];
      const n = w.buildings.size;
      quake(w, c.x, c.y, 1);
      ruins += n - w.buildings.size + [...w.buildings.values()].filter((b) => b.dead).length;
      calls += w.calls.filter((q) => q.k === 'trapped').length;
      expect(w.buildings.has(w.of(c.id, 'hall')[0].id)).toBe(true);
    }
    expect(ruins).toBeGreaterThan(6);
    expect(calls).toBeGreaterThan(0);
  });
  it('une maison finit par céder sous l’eau, pas un port', () => {
    const { w, c } = withPlayer(42);
    run(w, 30);
    const home = w.of(c.id, 'res').find((b) => b.ready <= w.tick)!,
      port = w.addBuilding(c.id, 'port', c.x + 20, c.y + 20);
    port.ready = 0;
    w.flooded = new Set([...w.footprint(home.x, home.y, home.n), ...w.footprint(port.x, port.y, port.n)]);
    w.flood = 1;
    home.hp = 100;
    const was = port.hp;
    let h = 0;
    // The level would settle again by itself: only the water around these two matters here.
    const wet = w.flooded;
    for (; h < 24 * 6 && w.buildings.has(home.id) && !home.dead; h++) {
      w.flood = 1;
      w.flooded = wet;
      floodHourly(w);
    }
    expect(h).toBeGreaterThan(24);
    expect(h).toBeLessThan(24 * 6);
    expect(port.hp).toBe(was);
  });
  it('la crue suit le relief et se retire', () => {
    const { w } = withPlayer(42);
    spreadWater(w, 1);
    expect(w.flooded.size).toBeGreaterThan(20);
    const low = Math.max(...[...w.flooded].map((i) => w.height[i]));
    expect(low).toBeLessThanOrEqual(6);
    spreadWater(w, 0);
    expect(w.flooded.size).toBe(0);
  });
  it('sans caserne, les voisins contiennent un feu, mais pas dix', () => {
    // Three towns: how close together the houses stand matters more than luck.
    const towns = [5, 6, 7].map((seed) => {
        const { w, c } = withPlayer(seed);
        w.opts.fires = 0;
        run(w, 30);
        return { saved: serialize(w), c };
      }),
      lost = (lit: number) => {
        let n = 0,
          all = 0;
        for (let k = 0; k < 12; k++) {
          const { saved, c } = towns[k % 3],
            seed = 1 + (k % 4),
            v = deserialize(saved);
          v.rng.state = seed * 7919;
          v.weather.kind = 'clear';
          // The deputy may already have built one.
          for (const b of [...v.of(c.id, 'fire')]) v.removeBuilding(b);
          const homes = [...v.buildings.values()].filter((b) => b.city === c.id && b.type !== 'hall');
          expect(v.of(c.id, 'fire')).toHaveLength(0);
          for (const b of homes.slice(0, lit)) b.fire = 1;
          for (let h = 0; h < 72; h++) firesHourly(v);
          n += homes.filter((b) => !v.buildings.has(b.id)).length;
          all += homes.length;
        }
        return n / all;
      };
    // One fire costs a few houses. Ten cost far more than the ten that were lit: buckets have their limits.
    const [one, ten] = [lost(1), lost(10)];
    expect(one).toBeLessThan(0.08);
    expect(ten).toBeGreaterThan(one + 0.05);
  });
  it('un accident laisse une épave, vite dégagée', () => {
    const { w, c } = withPlayer(42);
    run(w, 10);
    const a = [...w.people(0)][0],
      r = w.road.findIndex((v, i) => v > 0 && w.owner[i] === 1);
    crash(w, a, c, r);
    expect(w.wrecks).toHaveLength(1);
    run(w, 3);
    expect(w.wrecks.every((k) => k.i !== r)).toBe(true);
  });
  it('un bâtiment abandonné se couvre de végétation, et peut revivre', () => {
    const { w } = withPlayer(42);
    run(w, 24);
    const b = w.of(0, 'res')[0];
    abandon(w, b);
    expect(b.res).toHaveLength(0);
    expect(w.of(0, 'res')).not.toContain(b);
    w.tick += 144 * 24 * 1.25; // the spring of next year: nothing climbs a wall in winter
    for (let k = 0; k < 20; k++) derelictDaily(w);
    expect(b.wild).toBeGreaterThan(3);
    restore(w, b);
    expect(b.dead).toBe(0);
    expect(b.wild).toBe(0);
  });
  it('après un drame, le metteur en scène laisse souffler la région', () => {
    const { w } = withPlayer(42);
    const calm = pace(w);
    for (let i = 0; i < 6; i++) w.say(0, 'weather', 'Catastrophe', { big: true });
    directorDaily(w);
    expect(pace(w)).toBeLessThan(calm);
    w.news = [];
    for (let i = 0; i < 40; i++) directorDaily(w);
    expect(pace(w)).toBeCloseTo(calm, 0);
  });
});
describe('ce qui brûle', () => {
  it('ni un château d’eau en acier, ni un blockhaus, ni un terrain de sport', () => {
    const w = createWorld(7),
      b = [...w.buildings.values()].find((q) => q.type === 'hall')!;
    for (const t of ['water', 'bunker', 'pitch'] as const) {
      const is = b.type;
      b.type = t;
      ignite(w, b);
      expect(b.fire).toBe(0);
      b.type = is;
    }
    ignite(w, b);
    expect(b.fire).toBe(1);
  });
});
