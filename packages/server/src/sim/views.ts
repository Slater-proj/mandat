/**
 * Opinions. Everybody carries convictions, inherited and then rewritten by life: foul air makes ecologists, burglaries
 * make hawks, unemployment makes socialists, a police state makes liberals of those who studied. Talk moves the opinion
 * of the day, never the conviction: that is what keeps a city from agreeing on everything after two years.
 */
import { ADULT, AXES, cultureOf, type Vec } from '@mandat/shared';
import { clamp } from './rng.ts';
import type { Agent, City, World } from './world.ts';

/** Spread of the convictions of newcomers, and of children around their parents. */
export const CONVICTION = 42;
/** Share of the way back to one's convictions, per day. */
const RETURN = 0.06;
/** Weight of the culture of the town on the opinion of the day. */
const AROUND = 0.3;
const bound = (v: number) => clamp(v, -100, 100);

/** An event changes somebody for good. Axes: ecology, security, solidarity, tradition, liberty. */
export function shift(a: Agent, axis: number, v: number) {
  a.op[axis] = bound(a.op[axis] + v);
  a.core[axis] = bound(a.core[axis] + v * 0.6);
}
/** A quarrel pushes both sides apart on what divides them most. */
export function harden(a: Agent, o: Agent) {
  let k = 0;
  for (let i = 1; i < a.op.length; i++) if (Math.abs(a.op[i] - o.op[i]) > Math.abs(a.op[k] - o.op[k])) k = i;
  const s = Math.sign(a.op[k] - o.op[k]);
  a.op[k] = bound(a.op[k] + s);
  o.op[k] = bound(o.op[k] - s);
}
/** One night of thinking: the opinion of the day drifts back to convictions, seen through the life one leads. */
export function reflect(w: World, c: City, a: Agent, age: number) {
  // What everybody around finds obvious.
  const lean: Vec = cultureOf(c.folk).lean;
  const h = w.buildings.get(a.home),
    i = h ? w.cellOf(h) : -1,
    poor = age >= ADULT && a.money < 400,
    lived = [
      i < 0 ? 0 : clamp(w.pollution[i] * 0.9 - 9, -9, 28),
      i < 0 ? 0 : clamp(w.danger[i] * 0.6 - 8, -8, 30),
      (poor ? 16 : -3) + (c.gini - 0.45) * 60,
      (age - 42) * 0.35,
      (c.taxes.income - 9) * 1.6 + Math.max(0, c.rule - 40) * (a.edu >= 2 ? 0.7 : 0.25),
    ];
  for (let k = 0; k < a.op.length; k++) {
    a.op[k] = bound(a.op[k] + (a.core[k] + lived[k] + (lean[AXES[k]] ?? 0) * AROUND - a.op[k]) * RETURN);
    // What lasts for years ends up being what one believes.
    a.core[k] = bound(a.core[k] + (a.op[k] - a.core[k]) * 0.004);
  }
}
