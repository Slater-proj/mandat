/** Who wears what: sex, age, trade and means of everybody, as the clients draw them. See shared/wardrobe.ts. */
import { type AgeBand, type Garb, packWear, TRADE } from '@mandat/shared';
import { classOf } from './estate.ts';
import type { Agent, World } from './world.ts';

function garbOf(w: World, a: Agent, age: number, means: number): Garb {
  if (a.gang > 0) return 'gang';
  if (age < 18) return age > 5 ? 'pupil' : 'plain';
  const b = a.job ? w.buildings.get(a.job) : undefined,
    k = b && TRADE[b.type];
  // The boss of a shop or a plant dresses like one.
  if (k) return means === 2 && (k === 'apron' || k === 'worker') ? 'suit' : k;
  return means === 2 && a.edu >= 2 && a.id % 2 ? 'suit' : 'plain';
}
/** Two children or more under the same roof. */
function broodOf(w: World, a: Agent): boolean {
  if (a.kids.length < 2 || !a.home) return false;
  let n = 0;
  for (const id of a.kids) {
    const k = w.agents.get(id);
    if (k && k.home === a.home && w.age(k) < 18) n++;
  }
  return n > 1;
}
/** Resident and looks, for everybody who lives here. */
export function looks(w: World): Map<number, number> {
  const all = new Map<number, number>();
  for (const a of w.agents.values()) {
    const years = w.age(a),
      age: AgeBand = years < 14 ? 0 : years < 30 ? 1 : years < 62 ? 2 : 3,
      k = classOf(w, a),
      means = k < 1 ? 0 : k < 3 ? 1 : 2;
    all.set(a.id, packWear({ woman: !!a.sex, age, means, garb: garbOf(w, a, years, means), brood: broodOf(w, a) }));
  }
  return all;
}
