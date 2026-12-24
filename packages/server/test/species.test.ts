import {
  ALDER,
  ANIMAL_KEYS,
  ANIMALS,
  ASHTREE,
  CHESTNUT,
  LARCH,
  LINDEN,
  MAPLE,
  SPECIES,
  TICKS_PER_DAY,
} from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { createWorld } from '../src/sim/engine.ts';
import { addHerd, count, shoot } from '../src/sim/fauna.ts';
import { floraDaily } from '../src/sim/flora.ts';
import { sense, suits } from '../src/sim/habitat.ts';

describe('espèces', () => {
  it('chaque espèce a sa place : chamois en altitude, chevaux en plaine, colverts au bord de l’eau', () => {
    const w = createWorld(42);
    sense(w);
    const mean = (k: 'chamois' | 'horse' | 'duck') => {
      let s = 0,
        n = 0;
      for (let b = 0; b < w.habitat.high.length; b++) {
        const v = suits(w, k, b);
        s += v * w.habitat.high[b];
        n += v;
      }
      return s / Math.max(0.001, n);
    };
    expect(mean('chamois')).toBeGreaterThan(mean('horse') + 3);
    expect(mean('duck')).toBeLessThan(mean('chamois') - 5);
    for (const k of ['horse', 'chamois', 'duck', 'squirrel'] as const) expect(count(w, k), k).toBeGreaterThan(0);
  });
  it('toute proie existe, toute saison des amours aussi', () => {
    for (const k of ANIMAL_KEYS) {
      for (const p of ANIMALS[k].prey) expect(ANIMAL_KEYS).toContain(p);
      expect([0, 1, 2, 3]).toContain(ANIMALS[k].woo);
    }
  });
  it('les forêts mêlent érables, mélèzes et châtaigniers', () => {
    const w = createWorld(42),
      n = SPECIES.map(() => 0);
    w.flora.forEach((f, i) => {
      if (w.tree[i]) n[f]++;
    });
    for (const k of [MAPLE, LARCH, CHESTNUT, ASHTREE, ALDER, LINDEN]) expect(n[k], SPECIES[k].name).toBeGreaterThan(10);
  });
  it('personne ne tire sur les chevaux', () => {
    const w = createWorld(42);
    w.herds = [];
    addHerd(w, 'horse', 40, 40);
    expect(shoot(w, 40, 40)).toBeNull();
    expect(count(w, 'horse')).toBe(ANIMALS.horse.herd);
  });
  it('les écureuils plantent des arbres sans le savoir', () => {
    const grown = (squirrels: boolean) => {
      const w = createWorld(42);
      w.herds = w.herds.filter((h) => squirrels || h.k !== 'squirrel');
      if (squirrels) for (const h of [...w.herds]) addHerd(w, 'squirrel', h.x, h.y, 8);
      while (w.cal.season !== 3) w.tick += TICKS_PER_DAY;
      const before = w.tree.reduce((a, t) => a + (t ? 1 : 0), 0);
      for (let i = 0; i < 40; i++) floraDaily(w);
      return w.tree.reduce((a, t) => a + (t ? 1 : 0), 0) - before;
    };
    expect(grown(true)).toBeGreaterThan(grown(false));
  });
});
