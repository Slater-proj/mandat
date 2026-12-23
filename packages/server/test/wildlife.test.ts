import { ANIMAL_KEYS, type ANIMALS, cx, cy, idx, MAP, WATER } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { type Beast, births, child, fading, G, mean, stranger, wildGenes } from '../src/sim/beasts.ts';
import { createWorld } from '../src/sim/engine.ts';
import { addHerd, count, faunaDaily, faunaTick, fell, shoot } from '../src/sim/fauna.ts';
import { capacity, forageDaily, graze, sense } from '../src/sim/habitat.ts';
import { upstream } from '../src/sim/journeys.ts';
import { deserialize, serialize, type World } from '../src/sim/world.ts';

/** Nature alone: animals live their days without the cost of running cities. */
const wild = (w: World, days: number) => {
  for (let d = 0; d < days; d++) {
    for (let t = 0; t < 144; t++) {
      w.tick++;
      faunaTick(w);
    }
    // Mild weather that follows the seasons.
    w.weather.temp = [3, 12, 22, 11][w.cal.season];
    faunaDaily(w);
  }
};
const beast = (o: Partial<Beast>, k: keyof typeof ANIMALS = 'deer'): Beast => ({
  b: 0,
  s: 0,
  e: 80,
  g: [...wildGenes(k)],
  ...o,
});

describe('cycle de vie des animaux', () => {
  it('naît au printemps, grandit, vieillit et meurt', () => {
    const w = createWorld(5);
    w.tick = 144 * 24 * 10;
    const born = w.day,
      baby = beast({ b: born }),
      old = beast({ b: born - 24 * 12 });
    expect(fading(w, 'deer', baby)).toBeLessThan(0.001);
    expect(fading(w, 'deer', old)).toBeGreaterThan(0.05);
    const l = [beast({ b: born - 72, s: 1 }), beast({ b: born - 72 })];
    let spring = 0,
      winter = 0;
    for (let d = 0; d < 24; d++) {
      const n = births(w, 'deer', l, 0.2, l).length;
      if (w.cal.season === 1) spring += n;
      else winter += n;
      l[0].e = 80;
      w.tick += 144;
    }
    expect(spring).toBeGreaterThan(0);
    expect(winter).toBe(0);
    // Too young, starved or without a male: no young.
    expect(births(w, 'deer', [beast({ s: 1, b: w.day })], 0.2, l)).toHaveLength(0);
  });
  it('l’enfant tient de ses deux parents, avec de petites mutations', () => {
    const w = createWorld(5),
      a = beast({ g: Array(7).fill(0.2) }),
      b = beast({ g: Array(7).fill(0.8) }),
      kids = Array.from({ length: 300 }, () => child(w, a, b));
    expect(mean(kids, 0)).toBeCloseTo(0.5, 1);
    expect(kids.some((k) => k.g[0] !== 0.2 && k.g[0] !== 0.8)).toBe(true);
    expect(kids.every((k) => k.g.every((v) => v >= 0 && v <= 1))).toBe(true);
  });
  it('la sélection favorise les prudents : les prédateurs prennent d’abord les autres', () => {
    const w = createWorld(5);
    w.herds = [];
    const h = addHerd(
      w,
      'rabbit',
      50,
      50,
      Array.from({ length: 60 }, () => stranger(w, 'rabbit')),
    );
    const before = mean(h.m, G.wary);
    for (let n = 0; n < 30; n++) fell(w, h, 'prey', (m) => m.g[G.wary]);
    expect(mean(h.m, G.wary)).toBeGreaterThan(before + 0.03);
    expect(w.eco.now.rabbit.dead.prey).toBe(30);
  });
});

describe('milieu', () => {
  it('trop de bouches épuisent l’herbe, qui repousse au printemps et pas en hiver', () => {
    const w = createWorld(5);
    let i = 0;
    while (w.height[i] < WATER || w.road[i] || w.at[i] || cx(i) < 20 || cy(i) < 20) i++;
    w.forage.fill(80);
    w.snowpack = 0;
    let got = 1;
    for (let n = 0; n < 40; n++) got = graze(w, cx(i), cy(i), 400);
    expect(got).toBeLessThan(0.3);
    const bare = w.forage[i],
      after = (season: number) => {
        const f = w.forage.slice(),
          t = w.tick;
        w.tick = 144 * [0, 5, 11, 17][season];
        for (let n = 0; n < 6; n++) forageDaily(w);
        const v = w.forage[i];
        w.forage.set(f);
        w.tick = t;
        return v;
      };
    expect(after(1)).toBeGreaterThan(bare + 25);
    expect(after(0)).toBeLessThan(after(1) - 15);
  });
  it('la pollution, le bruit et le béton font fuir la faune, une rivière sale les saumons', () => {
    const w = createWorld(5),
      room = (k: 'deer' | 'salmon') => {
        sense(w);
        return capacity(w, k);
      },
      [deer, salmon] = [room('deer'), room('salmon')];
    w.pollution.fill(60);
    w.noise.fill(60);
    expect(room('deer')).toBeLessThan(deer * 0.5);
    for (const c of w.cities) {
      c.pop = 100;
      c.river = 30;
    }
    expect(room('salmon')).toBeLessThan(salmon * 0.3);
  });
  it('les chasseurs épargnent une espèce devenue rare', () => {
    const w = createWorld(5);
    w.herds = [];
    addHerd(w, 'deer', 60, 60, 4);
    w.eco.rare = ['deer'];
    expect(shoot(w, 60, 60)).toBe(null);
    w.eco.rare = [];
    expect(shoot(w, 60, 60)).toBe('deer');
  });
});

describe('migrations', () => {
  it('oies l’hiver, cigognes l’été, et ce sont les mêmes oiseaux qui reviennent', () => {
    const w = createWorld(42),
      seen = { goose: [0, 0, 0, 0], stork: [0, 0, 0, 0] };
    expect(count(w, 'goose')).toBeGreaterThan(10);
    for (let d = 0; d < 48; d++) {
      wild(w, 1);
      // Middle of each season, once everyone has settled.
      if ((w.day + 2) % 6 === 5) {
        seen.goose[w.cal.season] += count(w, 'goose');
        seen.stork[w.cal.season] += count(w, 'stork');
      }
    }
    expect(seen.goose[0]).toBeGreaterThan(0);
    expect(seen.goose[2]).toBe(0);
    expect(seen.stork[2]).toBeGreaterThan(0);
    expect(seen.stork[0]).toBe(0);
    expect(Math.max(...w.away.stork!.map((m) => w.day - m.b))).toBeGreaterThan(48);
  });
  it('les saumons remontent vers la source, un barrage fermé les arrête', () => {
    const w = createWorld(42),
      up = upstream(w).slice(),
      far = up.indexOf(Math.max(...up));
    expect(up[far]).toBeGreaterThan(30);
    const mid = up.findIndex((v, i) => v === 15 && cx(i) > 8 && cx(i) < MAP - 9 && cy(i) > 8 && cy(i) < MAP - 9);
    const b = w.addBuilding(1, 'hydro', cx(mid), cy(mid));
    b.ready = 0;
    b.mode = 1;
    const cutOff = upstream(w).filter((v, i) => v < 0 && up[i] >= 0).length;
    expect(cutOff).toBeGreaterThan(up[far] - 20);
    b.mode = 0;
    expect([...upstream(w)]).toEqual([...up]);
  });
  it('les chevreuils passent l’hiver plus bas que l’été', () => {
    const w = createWorld(42),
      high = [0, 0, 0, 0],
      n = [0, 0, 0, 0];
    for (let d = 0; d < 72; d++) {
      wild(w, 1);
      for (const h of w.herds)
        if (h.k === 'deer') {
          high[w.cal.season] += w.height[idx(Math.round(h.x), Math.round(h.y))];
          n[w.cal.season]++;
        }
    }
    expect(high[2] / n[2]).toBeGreaterThan(high[0] / n[0] + 0.3);
  });
});

describe('équilibre', () => {
  it('six ans sans l’homme : aucune espèce n’explose ni ne disparaît', () => {
    const w = createWorld(7);
    wild(w, 144);
    for (const k of ANIMAL_KEYS) {
      const n = count(w, k) + (w.away[k]?.length ?? 0);
      expect(n, k).toBeGreaterThan(0);
      expect(n, k).toBeLessThan(capacity(w, k) * 2.6 + 40);
    }
    expect(w.eco.t.length).toBeGreaterThan(60);
    const again = deserialize(serialize(w));
    expect(serialize(again)).toBe(serialize(w));
  });
  it('sans animaux dans les options, la région finit par se vider', () => {
    const w = createWorld(7);
    w.opts.wildlife = 0;
    wild(w, 60);
    expect(w.herds.reduce((n, h) => n + h.m.length, 0)).toBeLessThan(15);
  });
});
