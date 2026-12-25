/** What a computer mayor, or a deputy allowed to vote laws, does with forests, gardens and wild animals. */
import { cx, cy, type GameSwitch, idx, inMap, KEPT, planOf, THIN } from '@mandat/shared';
import { apply } from './commands.ts';
import { count } from './fauna.ts';
import { capacity } from './habitat.ts';
import { clamp } from './rng.ts';
import type { City, Persona, World } from './world.ts';

/** Days between two looks at all this, on average. */
const PACE = 0.14;
export function tend(w: World, c: City, p: Persona, spare: number) {
  if (!w.rng.chance(PACE)) return;
  const g = c.game,
    y = c.nature.now,
    last = c.nature.last,
    rich = c.money - spare,
    wild = (o: { green?: 0 | 1 | 2 | 3; plant?: 0 | 1 | 2; quota?: 0 | 1 | 2; wardens?: 0 | 1 | 2 }) =>
      apply(w, c, { k: 'wild', ...o }),
    turn = (sw: GameSwitch, on: boolean) => {
      if (g[sw] !== on) apply(w, c, { k: 'wild', sw, on });
    };
  // Even a poor town keeps one gardener, until it can no longer pay anybody.
  const green = c.money < 250 ? 0 : p.eco > 38 || rich < 0 ? 1 : p.tradition > 5 && p.skill > 45 && rich > 9000 ? 3 : 2;
  if (green !== c.greens.level) wild({ green });
  const plant = c.money < 1500 ? 0 : p.eco > 5 || p.skill > 65 ? 1 : p.eco > -45 ? 2 : 0;
  if (plant !== c.woods.plant) wild({ plant });
  // Guards are hired when something has been stolen, and sooner by those who love order or trees.
  const theft = y.stolen + y.poached + last.stolen + last.poached,
    wardens = rich < 0 || !c.pop ? 0 : theft > 12 && rich > 6000 ? 2 : theft > 6 - (p.security + p.eco) / 30 ? 1 : 0;
  if (wardens !== g.wardens) wild({ wardens });
  const boars = count(w, 'boar') / Math.max(1, capacity(w, 'boar')),
    eaten = y.crops + last.crops * 0.5;
  if (eaten > 220 && p.eco < 40 && !c.policies.includes('hunting'))
    apply(w, c, { k: 'policy', id: 'hunting', on: true });
  const quota = p.eco > 25 ? 0 : boars > 1.1 && eaten > 120 && p.eco < 5 ? 2 : p.tradition > 55 && p.eco < -20 ? 2 : 1;
  if (quota !== g.quota) wild({ quota });
  const sheep = y.sheep + last.sheep;
  turn('herders', sheep > 2 && p.eco > -20 && rich > 0);
  turn('comp', sheep > 0 && p.social + p.eco > -10 && rich > 0);
  turn('cull', sheep > 3 && p.eco < -5 && p.tradition > 0);
  if (p.eco > 5 && rich > 2000 && (w.of(c.id, 'reserve').length || w.of(c.id, 'zoo').length)) turn('care', true);
  shelter(w, c, p);
}
/** Puts a piece of forest out of reach: the slopes for whoever thinks ahead, the finest woods for whoever loves them. */
function shelter(w: World, c: City, p: Persona) {
  const want = clamp(p.eco / 160 + (p.skill - 55) / 400, 0, 0.6) * c.woods.grown;
  if (want < 12 || c.woods.kept >= want) return;
  const r = w.rng,
    size = 7;
  let best = 14,
    at: [number, number] | undefined;
  for (let t = 0; t < 14; t++) {
    const x0 = c.x + r.int(-26, 22),
      y0 = c.y + r.int(-26, 22);
    let s = 0;
    for (let y = y0; y < y0 + size; y++)
      for (let x = x0; x < x0 + size; x++) {
        if (!inMap(x, y)) continue;
        const i = idx(x, y);
        if (!w.tree[i] || planOf(w.wood[i]) === KEPT || w.owner[i] !== c.id + 1) continue;
        s += 1 + (inMap(x, y + 1) && Math.abs(w.height[i] - w.height[idx(x, y + 1)]) > 1 ? 1 : 0);
      }
    if (s > best) {
      best = s;
      at = [x0, y0];
    }
  }
  if (!at) return;
  const [x0, y0] = at.map((v) => Math.max(0, v)) as [number, number],
    x1 = Math.min(x0 + size - 1, cx(w.tree.length - 1)),
    y1 = Math.min(y0 + size - 1, cy(w.tree.length - 1));
  // Close to the saws a careful town still takes a tree here and there.
  const saws = w.of(c.id, 'lumber').some((b) => Math.hypot(b.x - x0 - 3, b.y - y0 - 3) < 12);
  apply(w, c, { k: 'forest', x0, y0, x1, y1, v: saws && p.eco < 60 ? THIN : KEPT });
}
/** Cells marked for felling, for the eye. */
export const marked = (c: City) => c.woods.queue.map((q) => q >> 2);
