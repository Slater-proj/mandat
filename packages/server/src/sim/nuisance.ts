/** The bad neighbours: landfill, prison, runways... They weigh on land prices, on the mood of residents and on the mayor. */
import { type BType, BUILDINGS, CELLS, cx, cy, idx, NUISANCE } from '@mandat/shared';
import { paint } from './air.ts';
import { remember } from './people.ts';
import { clamp } from './rng.ts';
import type { Building, City, World } from './world.ts';

/** Repaints the nuisance felt in every cell. A belt of trees and parks hides up to half of it. */
export function nuisanceDaily(w: World) {
  const L = w.nuisance.fill(0);
  for (const b of w.buildings.values()) {
    const n = NUISANCE[b.type];
    if (!n || b.dead || b.ready > w.tick) continue;
    const m = (b.n - 1) >> 1,
      v = n.v * (b.on ? 1 : 0.4);
    // From the fence, not from the middle: a large site bothers further.
    paint(b.x + m, b.y + m, n.r + m, (i, k) => {
      L[i] = Math.max(L[i], v * Math.min(1, k * 1.25));
    });
  }
  for (let i = 0; i < CELLS; i++) if (L[i]) L[i] *= 1 - w.cover.green[i] * 0.005;
}
/** The worst neighbour of a cell, if one can be felt there. */
export function badNeighbour(w: World, i: number): { type: BType; name: string; how: string } | null {
  if (w.nuisance[i] < 9) return null;
  let best: Building | null = null,
    top = 0;
  for (const b of w.buildings.values()) {
    const n = NUISANCE[b.type];
    if (!n || b.dead) continue;
    const m = (b.n - 1) / 2,
      d = Math.hypot(b.x + m - cx(i), b.y + m - cy(i)),
      s = n.v * (1 - d / (n.r + m + 1));
    if (s > top) {
      top = s;
      best = b;
    }
  }
  return best ? { type: best.type, ...NUISANCE[best.type]! } : null;
}
/** Residents learn what is about to open next door, and who signed. */
export function displease(w: World, c: City, t: BType, x: number, y: number) {
  const n = NUISANCE[t];
  if (!n) return 0;
  const m = (BUILDINGS[t].size - 1) >> 1;
  let hit = 0;
  paint(x + m, y + m, n.r + m, (i, k) => {
    const b = w.buildings.get(w.at[i]);
    // A home is counted once, from its own corner.
    if (b?.type !== 'res' || b.dead || idx(b.x, b.y) !== i) return;
    for (const id of b.res) {
      const a = w.agents.get(id);
      if (!a || w.age(a) < 14) continue;
      const v = n.v * k * (0.7 + (a.op[0] + 100) * 0.003);
      if (v < 8) continue;
      hit++;
      if (a.city === c.id) a.trust = clamp(a.trust - v * 0.42);
      remember(w, a, `On installe ${n.name} à deux pas de chez moi`, -Math.round(v * 0.45));
    }
  });
  if (hit > 7)
    w.say(c.id, 'politics', `Colère des riverains contre ${n.name} : ${hit} habitants concernés`, {
      x,
      y,
      big: hit > 30,
    });
  return hit;
}
