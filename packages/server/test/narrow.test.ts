import { CELLS, MAP, ROAD_CAPACITY } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { FULL, narrowNews, tight } from '../src/sim/narrow.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { withPlayer } from './helpers.ts';

describe('axes trop petits', () => {
  it('des cases voisines font un seul axe, un carrefour isolé n’en est pas un', () => {
    const { w, c } = withPlayer();
    w.traffic.fill(0);
    // A street of five cells laid for the occasion, away from the others.
    const at = Array.from({ length: CELLS }, (_, i) => i).find(
        (i) =>
          i % MAP < MAP - 7 && [-1, 0, 1].every((r) => [-1, 0, 1, 2, 3, 4, 5].every((k) => !w.road[i + k + r * MAP])),
      )!,
      l = [0, 1, 2, 3, 4].map((k) => at + k);
    for (const j of l) [w.road[j], w.owner[j]] = [1, c.id + 1];
    for (const j of l) w.traffic[j] = ROAD_CAPACITY[1] * FULL * 1.6;
    w.traffic[l[2]] = ROAD_CAPACITY[1] * FULL * 2;
    const [q, ...others] = tight(w, c);
    expect(others).toEqual([]);
    expect(q).toEqual({ at: l[2], n: 5, lv: 1, load: 200 });
    // Told once, not every morning.
    c.pop = 300;
    const n = w.news.length;
    narrowNews(w, c);
    narrowNews(w, c);
    expect(w.news.length).toBe(n + 1);
    w.tick += 6;
    w.traffic.fill(0);
    w.traffic[l[1]] = 400;
    expect(tight(w, c)).toEqual([]);
  });
  it('une grande ville étale ses heures de pointe : la même avenue y sert à plus de monde', () => {
    const { w, c } = withPlayer(),
      i = 5;
    [w.road[i], w.owner[i]] = [1, c.id + 1];
    c.pop = 200;
    expect(w.carries(i)).toBe(ROAD_CAPACITY[1]);
    c.pop = 10000;
    expect(w.carries(i)).toBeGreaterThan(ROAD_CAPACITY[1] * 3.5);
    expect(w.carries(i)).toBeLessThan(ROAD_CAPACITY[1] * 5);
    // On nobody's land, a road is only a road.
    w.owner[i] = 0;
    expect(w.carries(i)).toBe(ROAD_CAPACITY[1]);
  });
  it('une ruine garde la cause de sa chute après une sauvegarde', () => {
    const { w } = withPlayer(),
      b = [...w.buildings.values()].find((q) => q.type === 'hall')!;
    w.wreck(b, 'emporté par la crue');
    const o = deserialize(serialize(w));
    expect(o.ruins.find((q) => q.i === b.id)?.why).toBe('emporté par la crue');
  });
});
