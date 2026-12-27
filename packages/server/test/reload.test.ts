import { TICKS_PER_DAY } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { step } from '../src/sim/engine.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { run, same, withPlayer } from './helpers.ts';

const alone = { present: () => false };
describe('sauvegarde et reprise', () => {
  it('ceux qui sont en chemin et les recettes de la nuit survivent à un redémarrage', () => {
    const { w } = withPlayer(42);
    run(w, 6);
    // Towards noon many people are out, and at 2 h the lines have earned their night but nobody is paid yet.
    for (const at of [12, 2]) {
      while (Math.floor(w.cal.hour) !== at) step(w, alone);
      const out = () => [...w.agents.keys()].some((id) => w.onTheWay(id) > 0);
      for (let i = 0; at === 12 && i < 12 && !out(); i++) step(w, alone);
      const v = deserialize(serialize(w)),
        gone = [...w.agents.keys()].filter((id) => w.onTheWay(id) > 0);
      if (at === 12) expect(gone.length).toBeGreaterThan(0);
      for (const id of gone) expect(v.onTheWay(id)).toBe(w.onTheWay(id));
      expect(v.lines.map((l) => [l.id, l.cash, l.load])).toEqual(w.lines.map((l) => [l.id, l.cash, l.load]));
      for (let i = 0; i < TICKS_PER_DAY; i++) for (const q of [w, v]) step(q, alone);
      same(serialize(v), serialize(w));
    }
  });
});
