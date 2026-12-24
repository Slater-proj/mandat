import { POSTURE_KEYS } from '@mandat/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { command } from '../src/sim/tactics.ts';
import { atWar, declareWar, enlist } from '../src/sim/war.ts';
import { guess, imagine, PLANS } from '../src/sim/wargame.ts';
import { deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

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
}, 60000);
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
    expect(serialize(w)).toBe(was);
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
    while ((w.tick + k.id) % 36) w.tick++;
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
  it('une armée vide ne casse rien', () => {
    const { w, k } = front(0, 0);
    expect(imagine(w, k, 1, meet(w))).toHaveLength(PLANS.length);
  });
});
