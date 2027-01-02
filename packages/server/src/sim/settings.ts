/**
 * Where a square belongs, and what suits it. A large one lies before the town hall or the theatre, a small one before
 * the place of worship, the school or a row of shops; gardens go where people live and where it is quiet.
 */
import { type BType, type Green, greenLook, idx, inMap, packGreen } from '@mandat/shared';
import type { Building, City, World } from './world.ts';

/** What a square is glad to have on its edge, and how much. */
const FRONTS: Partial<Record<BType, number>> = {
  hall: 30,
  temple: 26,
  culture: 18,
  market: 16,
  courthouse: 15,
  station: 15,
  library: 14,
  museum: 14,
  school: 12,
  cinema: 12,
  univ: 10,
  mall: 9,
  com: 5,
  off: 4,
  res: 1.5,
};
/** Buildings around a plot, up to `far` cells from its edge, each with its distance. */
export function around(w: World, x: number, y: number, n: number, far: number): Map<Building, number> {
  const out = new Map<Building, number>();
  for (let b = -far; b < n + far; b++)
    for (let a = -far; a < n + far; a++) {
      if (!inMap(x + a, y + b)) continue;
      const q = w.at[idx(x + a, y + b)] ? w.buildings.get(w.at[idx(x + a, y + b)]) : undefined;
      if (!q || q.dead) continue;
      const d = Math.max(-a, a - n + 1, -b, b - n + 1);
      if (d > 0 && d < (out.get(q) ?? 99)) out.set(q, d);
    }
  return out;
}
/** How well a square or a garden would sit there. */
export function setting(w: World, t: Green, x: number, y: number, n: number): number {
  const near = around(w, x, y, n, 3),
    quiet = t === 'park' || t === 'garden',
    i = idx(x, y);
  let s = 0,
    homes = 0,
    others = 0;
  for (const [b, d] of near) {
    const close = d === 1 ? 1 : d === 2 ? 0.8 : 0.35;
    if ((quiet ? ['park', 'garden'] : ['square', 'plaza', 'esplanade']).includes(b.type)) others++;
    if (b.type === 'res') homes += close * b.lv;
    if (b.type === 'ind') s -= 14 * close;
    // A larger square asks for a front worth its size.
    if (!quiet) s += (FRONTS[b.type] ?? 0) * close * (b.type === 'hall' ? n / 2 : 1);
  }
  s -= others * 25;
  if (quiet) {
    let busy = 0;
    for (let k = -1; k <= n; k++)
      for (const [a, b] of [
        [x + k, y - 1],
        [x + k, y + n],
        [x - 1, y + k],
        [x + n, y + k],
      ])
        if (inMap(a, b)) busy = Math.max(busy, w.traffic[idx(a, b)] * (w.road[idx(a, b)] > 1 ? 1.6 : 1));
    s += Math.min(16, homes * 1.6) - Math.min(18, w.nuisance[i] * 0.3) - Math.min(10, busy * 0.08);
  }
  return s;
}
/** How a new square is laid out: what it stands before, then the taste of whoever commissions it. */
export function furnish(w: World, c: City, b: Building): number {
  const r = w.rng,
    near = [...around(w, b.x, b.y, b.n, 2)].sort((p, q) => p[1] - q[1]).map(([q]) => q.type),
    by = (t: BType) => near.includes(t),
    old = c.persona.tradition > 10,
    green = c.persona.eco > 15,
    bloom = r.int(0, 7),
    // Nobody orders a third identical fountain: what the town has least of comes first.
    seen = w.greens(c.id).map((q) => (q === b ? -1 : greenLook(q.look, q.v).centre)),
    rare = (l: number[]) => {
      const n = l.map((k) => seen.filter((q) => q === k).length),
        least = Math.min(...n);
      return r.pick(l.filter((_, i) => n[i] === least));
    };
  if (b.type === 'park' || b.type === 'garden')
    return packGreen({
      centre: rare(by('school') || by('nursery') ? [10, 5, 9] : b.n > 1 ? [1, 6, 0, 5, 9] : [1, 9, 5, 10, 8, 2]),
      ground: old && r.chance(0.3) ? 3 : 0,
      plants: r.pick(green ? [0, 6, 6] : [0, 1, 2, 3, 6]),
      seats: r.pick([0, 0, 4, 3]),
      bloom,
    });
  const [centre, ground, plants, seats] = by('hall')
    ? [rare(old ? [3, 2, 0] : [0, 8, 0]), r.pick([1, 4]), r.pick([2, 3, 0]), 4]
    : by('temple')
      ? [rare([5, 0, 2]), 2, r.pick([0, 5]), 0]
      : by('market')
        ? [rare([7, 0, 11]), 2, r.pick([0, 4]), 2]
        : by('school') || by('library')
          ? [rare([5, 10, 8]), 5, r.pick([1, 0]), 3]
          : by('com')
            ? [rare([0, 7, 8, 5]), r.pick([1, 4, 5]), r.pick([4, 0, 1]), 1]
            : [rare([5, 9, 0, 2, 4]), r.pick([2, 3, 5]), r.pick([0, 1, 3, 4]), r.pick([0, 4])];
  return packGreen({ centre, ground, plants: green && plants === 2 ? 0 : plants, seats, bloom });
}
