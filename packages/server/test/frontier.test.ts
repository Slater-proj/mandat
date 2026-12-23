import { idx, MAP, TICKS_PER_DAY } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { frontierDaily, influence } from '../src/sim/frontier.ts';
import type { World } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

const land = (w: World, id: number) => w.owner.reduce((n, o) => n + (o === id + 1 ? 1 : 0), 0);

describe('frontières', () => {
  it('une ville qui grandit étend ses terres, d’un seul tenant', () => {
    const { w } = withPlayer(42);
    run(w, 2);
    const was = land(w, 1);
    run(w, 24);
    expect(land(w, 1)).toBeGreaterThan(was + 60);
    // Every cell can be reached from the town hall without leaving home.
    const h = w.of(1, 'hall')[0],
      seen = new Set([idx(h.x, h.y)]);
    for (const i of seen)
      for (const j of [i + 1, i - 1, i + MAP, i - MAP]) if (w.owner[j] === 2 && !seen.has(j)) seen.add(j);
    expect(seen.size).toBeGreaterThan(land(w, 1) * 0.97);
  });
  it('à zéro, l’option fige les frontières', () => {
    const { w } = withPlayer(42);
    run(w, 6);
    w.opts.borders = 0;
    const was = [...w.owner].join();
    for (let k = 0; k < 6; k++) {
      w.tick += TICKS_PER_DAY;
      frontierDaily(w);
    }
    expect([...w.owner].join()).toBe(was);
  });
  it('la plus influente grignote les champs de sa voisine, jamais ses rues ni ses maisons', () => {
    const { w } = withPlayer(42),
      [a, b] = [w.cities[1], w.cities[2]];
    // Both towns share a long border drawn through the middle of nowhere.
    for (let y = 60; y < 90; y++)
      for (let x = 40; x < 80; x++) {
        const i = idx(x, y);
        if (w.at[i]) w.removeBuilding(w.buildings.get(w.at[i])!);
        w.road[i] = w.zone[i] = 0;
        w.owner[i] = x < 60 ? 2 : 3;
      }
    for (let y = 60; y < 70; y++) w.road[idx(60, y)] = 1;
    a.pop = 900;
    b.pop = 60;
    a.allies = [];
    expect(influence(w, a)).toBeGreaterThan(influence(w, b) * 1.45);
    const liked = b.relations[a.id] ?? 50;
    for (let k = 0; k < 9; k++) {
      w.tick += TICKS_PER_DAY;
      frontierDaily(w);
    }
    let gained = 0;
    for (let y = 60; y < 90; y++) for (let x = 60; x < 80; x++) if (w.owner[idx(x, y)] === 2) gained++;
    expect(gained).toBeGreaterThan(5);
    for (let y = 60; y < 70; y++) expect(w.owner[idx(60, y)]).toBe(3);
    expect(b.relations[a.id]).toBeLessThan(liked);
  });
});
