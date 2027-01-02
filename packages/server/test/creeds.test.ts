import { FAITHS, HOUSE_OF } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { creedsDaily, dedicate, housesOf, prayers } from '../src/sim/creeds.ts';
import { type City, deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, sound, withPlayer } from './helpers.ts';

const grown = (() => {
  let json = '';
  return () => {
    if (!json) {
      const { w } = withPlayer(42);
      run(w, 24);
      json = serialize(w);
    }
    const w = deserialize(json),
      c = w.cities.filter((q) => !q.player && q.founded).sort((a, b) => b.pop - a.pop)[0];
    w.wars = [];
    return { w, c };
  };
})();
/** The same days, over and over, for beliefs alone. */
const days = (w: World, c: City, n: number) => {
  for (let i = 0; i < n; i++) {
    c.pop = Math.max(c.pop, 200);
    creedsDaily(w, c);
  }
};
const lives = (w: World, c: City, f: number, good: boolean) => {
  for (const a of w.people(c.id)) {
    if (a.faith !== f) continue;
    a.trust = good ? 70 : 5;
    a.edu = good ? 2 : 0;
    a.devotion = good ? 50 : 95;
    if (!good) a.job = 0;
  }
};

describe('croyances', () => {
  it('chaque courant a son lieu de culte, bâti à sa manière, et y prie', () => {
    const { w, c } = grown(),
      b = w.of(c.id, 'temple')[0] ?? w.addBuilding(c.id, 'temple', c.x + 14, c.y + 14);
    b.creed = undefined;
    const n = FAITHS.map((_, f) => (f === 3 ? 90 : 10));
    dedicate(w, c, n);
    expect(b.creed).toBe(3);
    expect(b.v).toBe(HOUSE_OF[3]);
    expect(housesOf(w, c, 3)).toContain(b);
    const a = [...w.people(c.id)][0];
    Object.assign(a, { faith: 3, devotion: 90 });
    expect(prayers(w, a)).toContain(b);
    // The most devout do not pray among others.
    a.faith = 1;
    expect(prayers(w, a)).not.toContain(b);
    a.devotion = 40;
    expect(prayers(w, a)).toContain(b);
  });
  it('la tension vient de ce que vivent les fidèles, pas de ce qu’ils croient', () => {
    const { w, c } = grown(),
      { w: v, c: d } = grown(),
      f = [1, 2, 3, 4, 5].sort((a, b) => count(w, c, b) - count(w, c, a))[0];
    lives(w, c, f, true);
    lives(v, d, f, false);
    days(w, c, 60);
    days(v, d, 60);
    expect(c.creeds.heat[f]).toBeLessThan(20);
    expect(d.creeds.heat[f]).toBeGreaterThan(c.creeds.heat[f] + 25);
    // Talking brings it down, for a price.
    d.creeds.sore.fill(0);
    const x = deserialize(serialize(v)),
      e = x.cities[d.id];
    d.creeds.line = 'talk';
    e.creeds.line = 'leave';
    // No brawl drawn at random lets the steam off in one town and not in the other: only the line taken differs.
    for (const [z, q] of [
      [v, d],
      [x, e],
    ] as const) {
      z.dread = q.cool.creed = 1e9;
      for (const a of z.people(q.id)) if (a.faith === f) Object.assign(a, { edu: 1, devotion: 60 });
      days(z, q, 80);
    }
    expect(d.creeds.heat[f]).toBeLessThan(e.creeds.heat[f] - 4);
    expect(d.money).toBeLessThan(e.money);
  });
  it('un attentat reste l’exception d’une ville qu’on a laissée pourrir, et la police peut le déjouer', () => {
    const tries = (police: number, line: 'leave' | 'watch') => {
      let foiled = 0,
        struck = 0;
      for (let t = 0; t < 14; t++) {
        const { w, c } = grown();
        // Skipping a few draws would only shift the same luck: each try gets its own.
        w.rng.state = Math.imul(t + 1, 0x9e3779b1) >>> 0;
        c.pop = 300;
        c.cover.police = police;
        c.creeds.line = line;
        const news = w.news.length;
        for (let i = 0; i < 400 && !w.dread; i++) {
          c.creeds.heat[1] = 100;
          creedsDaily(w, c);
        }
        const said = w.news.slice(news).map((n) => n.text);
        if (said.some((s) => /déjoué/.test(s))) foiled++;
        else if (said.some((s) => /^Attentat à/.test(s))) struck++;
        if (w.dread) expect(w.dread).toBeGreaterThan(w.day + 90);
        sound(w);
      }
      return { foiled, struck };
    };
    const bad = tries(0, 'leave'),
      good = tries(100, 'watch');
    expect(bad.struck).toBeGreaterThan(bad.foiled);
    expect(good.foiled).toBeGreaterThan(good.struck);
  }, 60000);
  it('le maire choisit sa ligne, et tout se retrouve après une sauvegarde', () => {
    const { w, c } = grown();
    expect(apply(w, c, { k: 'creeds', v: 'watch' }).ok).toBe(true);
    expect(deserialize(serialize(w)).cities[c.id].creeds).toEqual(c.creeds);
  });
});
const count = (w: World, c: City, f: number) => [...w.people(c.id)].filter((a) => a.faith === f).length;
