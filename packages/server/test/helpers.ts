import { DAYS_PER_YEAR, TICKS_PER_DAY } from '@mandat/shared';
import { createWorld, found, step } from '../src/sim/engine.ts';
import { type Player, playerV2, playerV3, type World } from '../src/sim/world.ts';
export const run = (w: World, days: number, here = false) => {
  for (let i = 0; i < days * TICKS_PER_DAY; i++) step(w, { present: () => here });
};
export const YEAR = DAYS_PER_YEAR;
export function withPlayer(seed = 42) {
  const w = createWorld(seed),
    c = w.cities[0];
  // Long terms: most tests want years of peace.
  w.opts.term = 4;
  const p: Player = {
    id: w.id(),
    name: 'Camille',
    salt: '',
    hash: '',
    city: 0,
    reputation: 50,
    terms: 1,
    lastSeen: 0,
    lastReal: 0,
    snap: null,
    ...playerV2(w.cities.length),
    ...playerV3(),
    home: 0,
  };
  p.anchor[0] = 100;
  w.players.push(p);
  c.player = p.id;
  c.mayorName = p.name;
  found(w, c, 'Belle-Rive', p.id);
  return { w, c, p };
}
