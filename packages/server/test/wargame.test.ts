import { POSTURE_KEYS } from '@mandat/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { command } from '../src/sim/tactics.ts';
import { atWar, declareWar, enlist } from '../src/sim/war.ts';
import { guess, imagine, layOut, PLANS, playOut } from '../src/sim/wargame.ts';
import { deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, same, withPlayer } from './helpers.ts';

let base = '';
beforeAll(() => {
  const { w } = withPlayer(42);
  run(w, 40);
  for (const c of w.cities) {
    for (const u of [...w.units.values()]) if (u.city === c.id) w.units.delete(u.id);
    c.money = 1e6;
    c.crafts.arms = 2200;
  }
  // Both sides get their base on the first free ground of the town.
  for (const c of [w.cities[1], w.cities[2]]) {
    const b = w.addBuilding(c.id, 'barracks', ...free(w, c.x, c.y));
    b.on = true;
    b.ready = 0;
  }
  base = serialize(w);
});
function free(w: World, x: number, y: number): [number, number] {
  for (let r = 3; r < 30; r++)
    for (let q = -r; q <= r; q++)
      for (const [a, b] of [
        [x + q, y - r],
        [x + q, y + r],
        [x - r, y + q],
        [x + r, y + q],
      ])
        if (
          w.footprint(a, b, 4).length === 16 &&
          w.footprint(a, b, 4).every((i) => !w.at[i] && !w.road[i] && !w.rail[i] && !w.isWater(i)) &&
          w.roadBeside(a, b, 4) >= 0
        )
          return [a, b];
  throw new Error('aucun terrain libre');
}
function front(mine: number, theirs: number) {
  const w = deserialize(base),
    a = w.cities[1],
    b = w.cities[2];
  for (const [c, n] of [
    [a, mine],
    [b, theirs],
  ] as const)
    for (let i = 0; i < n; i++) expect(enlist(w, c, i % 3 ? 'inf' : 'tank', w.of(c.id, 'barracks')[0])).toBeTruthy();
  declareWar(w, a, b, 'tribute');
  const k = atWar(w, a.id)!;
  k.start = w.day - 2;
  return { w, k, a, b };
}
const meet = (w: World) => [w.cities[1], w.cities[2]].map((c) => ({ x: c.x, y: c.y })) as Parameters<typeof imagine>[3];

describe('la table du général', () => {
  it('imagine sans toucher au monde, et toujours la même chose', () => {
    const { w, k } = front(6, 4),
      was = serialize(w),
      one = imagine(w, k, 1, meet(w)),
      two = imagine(w, k, 1, meet(w));
    expect(one).toHaveLength(PLANS.length);
    expect(two).toEqual(one);
    same(serialize(w), was);
    for (const v of one!) expect(Math.abs(v)).toBeLessThanOrEqual(1);
  });
  it('sait qu’une grande armée gagne et qu’une petite perd', () => {
    const strong = front(12, 1),
      weak = front(1, 12),
      best = (f: typeof strong) => Math.max(...imagine(f.w, f.k, 1, meet(f.w))!),
      rush = (f: typeof strong) => imagine(f.w, f.k, 1, meet(f.w))![0];
    expect(best(strong)).toBeGreaterThan(0.5);
    expect(rush(weak)).toBeLessThan(0);
  });
  it('ne lit pas les plans de l’ennemi : il regarde où sont ses troupes', () => {
    const { w, k, a, b } = front(4, 6);
    b.general.plan.k = 'rush';
    expect(guess(w, k, a.id).now).toBe('home');
    for (const u of w.units.values())
      if (u.city === b.id) {
        u.x = a.x + 0.5;
        u.y = a.y + 0.5;
      }
    b.general.plan.k = 'home';
    expect(guess(w, k, a.id).now).toBe('rush');
  });
  it('donne au maire une note pour chaque posture', () => {
    const { w, k, a } = front(6, 5);
    while ((w.beat + k.id) % 36) w.beat++;
    command(w, k);
    expect(a.general.plan.odds).toHaveLength(POSTURE_KEYS.length);
    for (const v of a.general.plan.odds) expect(v >= 0 && v <= 100).toBe(true);
  });
  it('reste assez rapide pour un serveur modeste', () => {
    const { w, k } = front(12, 12);
    // The best of twenty runs: what the code costs, not what else the machine is doing.
    const cost = (f: () => void) => {
      let best = Infinity;
      for (let i = 0; i < 20; i++) {
        const t = performance.now();
        f();
        best = Math.min(best, performance.now() - t);
      }
      return best;
    };
    // Shared machines differ by a factor of three: the limit is counted in a fixed piece of arithmetic timed on the spot.
    let sum = 0;
    const yard = cost(() => {
      for (let i = 0; i < 1e6; i++) sum += Math.hypot(i & 255, (i * 7) & 255);
    });
    expect(sum).toBeGreaterThan(0);
    const table = cost(() => imagine(w, k, 1, meet(w)));
    expect(table / yard).toBeLessThan(3);
  });
  it('de grandes armées se jouent par compagnies : même issue, sans arrêter le serveur', () => {
    for (const [mine, theirs] of [
      [90, 40],
      [70, 65],
      [40, 90],
    ]) {
      const { w, k } = front(mine, theirs),
        all = layOut(w, k, meet(w), 1e9)!,
        few = layOut(w, k, meet(w))!;
      const n = all.pawns.length;
      expect(n).toBeGreaterThanOrEqual(mine + theirs);
      expect(few.pawns.length).toBeLessThanOrEqual(80);
      expect(few.pawns.reduce((sum, p) => sum + p.n, 0)).toBe(n);
      // Battles hang by a thread: what counts is that the plan chosen on the small table is a good one on the full one.
      const worth = (T: typeof all) =>
          PLANS.map((p) => playOut(T, [p, PLANS[4]]) * 0.7 + playOut(T, [p, PLANS[0]]) * 0.3),
        [full, small] = [worth(all), worth(few)],
        pick = small.indexOf(Math.max(...small)),
        off = full.reduce((sum, v, i) => sum + Math.abs(v - small[i]), 0) / full.length;
      // Two armies of the same size: one shot decides, on either table. Only a clear battle has a right answer.
      const even = Math.abs(mine - theirs) < 10;
      expect(off, `${mine}-${theirs}`).toBeLessThan(even ? 0.7 : 0.25);
      if (!even) expect(Math.max(...full) - full[pick], `${mine}-${theirs} : ${PLANS[pick].now}`).toBeLessThan(0.25);
      const t = performance.now();
      for (let i = 0; i < 5; i++) imagine(w, k, 1, meet(w));
      // Four seconds each time before: the whole town stood still.
      expect((performance.now() - t) / 5).toBeLessThan(400);
    }
  }, 60000);
  it('une armée vide ne casse rien', () => {
    const { w, k } = front(0, 0);
    expect(imagine(w, k, 1, meet(w))).toHaveLength(PLANS.length);
  });
});
