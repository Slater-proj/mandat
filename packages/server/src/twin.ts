/**
 * The digital twin: before signing, a mayor may live the next two weeks in a copy of the world. The copy is the real
 * simulation with its real inhabitants, not a formula. The future is uncertain, so several pairs of copies are run, each
 * with its own luck, with and without the decision; what they agree on is worth believing.
 */
import { type Command, TICKS_PER_DAY, TWIN_DAYS, TWIN_KEYS, type TwinDTO, type TwinKey } from '@mandat/shared';
import { apply } from './sim/commands.ts';
import { step } from './sim/engine.ts';
import { type City, deserialize, serialize, type World } from './sim/world.ts';

const PAIRS = 3,
  /** Work done in one go, then a breath for the real world, in milliseconds. */
  SLICE = 7;
const read = (c: City): Record<TwinKey, number> => ({
  mood: c.mood,
  trust: c.trust,
  money: c.money,
  crime: c.crime,
  pollution: c.pollution,
  pop: c.pop,
  dissent: c.dissent,
});
/** Lets the real world tick and its players be heard, without sleeping: a pause of 6 ms lasts 16 on Windows. */
const breath = () => new Promise((r) => setImmediate(r));

/** Runs both futures. `alive`: stops the work when nobody waits for the answer any more. */
export async function twin(w: World, city: number, cmd: Command, alive = () => true): Promise<TwinDTO> {
  const s = serialize(w),
    gaps: Record<TwinKey, number>[] = [];
  for (let k = 0; k < PAIRS; k++) {
    const ends: Record<TwinKey, number>[] = [];
    for (const decided of [false, true]) {
      const q = deserialize(s),
        c = q.cities[city];
      await breath();
      // Another game may have been opened meanwhile, on a map of another size.
      if (!alive()) return { ok: false, msg: 'Simulation interrompue', gaps: [] };
      q.rng.state = (q.rng.state + k * 7919) | 0;
      if (decided) {
        // The question is what the decision does, not whether the council would let it pass.
        const seats = c.council;
        c.council = [];
        const r = apply(q, c, cmd);
        c.council = seats;
        if (!r.ok) return { ok: false, msg: r.msg, gaps: [] };
      }
      for (let t = 0, last = performance.now(); t < TWIN_DAYS * TICKS_PER_DAY; t++) {
        step(q, { present: () => true });
        // Nobody watches: what a client would have been sent is thrown away.
        q.fx = [];
        q.newTrips = [];
        q.freshNews = [];
        q.dirtyCells.clear();
        q.greened.clear();
        q.freshDigs.clear();
        q.dirtyBuildings.clear();
        q.removed = [];
        if (performance.now() - last > SLICE) {
          await breath();
          if (!alive()) return { ok: false, msg: 'Simulation interrompue', gaps: [] };
          last = performance.now();
        }
      }
      ends.push(read(c));
    }
    gaps.push(Object.fromEntries(TWIN_KEYS.map((x) => [x, ends[1][x] - ends[0][x]])) as Record<TwinKey, number>);
  }
  return {
    ok: true,
    msg: '',
    gaps: TWIN_KEYS.map((k) => {
      const l = gaps.map((g) => g[k]),
        mean = l.reduce((a, b) => a + b, 0) / l.length;
      return { k, v: Math.round(mean * 10) / 10, sure: l.every((v) => v > 0) || l.every((v) => v < 0) };
    }),
  };
}
