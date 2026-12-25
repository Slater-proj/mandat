/** Slopes and platforms: what the browser shows beforehand is what the server digs. */
import { idx, sculpt, WATER } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { createWorld } from '../src/sim/engine.ts';
import type { City, World } from '../src/sim/world.ts';

/** A free field of 15 by 9 cells belonging to the town, away from its buildings. */
function field(w: World, c: City): [number, number] {
  for (let y = 12; y < 140; y++)
    for (let x = 12; x < 130; x++) {
      let ok = true;
      for (let b = -3; b < 12 && ok; b++)
        for (let a = -3; a < 18 && ok; a++) ok = !w.at[idx(x + a, y + b)] && !w.road[idx(x + a, y + b)];
      if (!ok) continue;
      for (let b = -3; b < 12; b++)
        for (let a = -3; a < 18; a++) {
          w.owner[idx(x + a, y + b)] = c.id + 1;
          w.height[idx(x + a, y + b)] = WATER + 3;
        }
      return [x, y];
    }
  throw new Error('pas de champ libre');
}
const site = () => {
  const w = createWorld(42),
    c = w.cities[0];
  c.money = 1e6;
  return { w, c, at: field(w, c) };
};
describe('terrassements', () => {
  it('une plate-forme est plate, à la hauteur voulue, et se règle d’un geste', () => {
    const {
      w,
      c,
      at: [x, y],
    } = site();
    w.height[idx(x + 4, y + 2)] = WATER + 7;
    w.height[idx(x + 6, y + 3)] = WATER;
    const r = apply(w, c, { k: 'brush', mode: 'pad', x, y, x2: x + 10, y2: y + 5, size: 1, force: 2, to: WATER + 4 });
    expect(r.ok, r.msg).toBe(true);
    for (let b = 0; b <= 5; b++) for (let a = 0; a <= 10; a++) expect(w.height[idx(x + a, y + b)]).toBe(WATER + 4);
    expect(c.money).toBeLessThan(1e6);
  });
  it('une rampe monte régulièrement d’un bout à l’autre', () => {
    const {
      w,
      c,
      at: [x, y],
    } = site();
    w.height[idx(x + 12, y + 4)] = WATER + 9;
    expect(apply(w, c, { k: 'brush', mode: 'ramp', x, y: y + 4, x2: x + 12, y2: y + 4, size: 2, force: 2 }).ok).toBe(
      true,
    );
    for (let a = 1; a <= 12; a++) {
      const up = w.height[idx(x + a, y + 4)] - w.height[idx(x + a - 1, y + 4)];
      expect(up).toBeGreaterThanOrEqual(0);
      expect(up).toBeLessThanOrEqual(1);
    }
    expect(w.height[idx(x + 6, y + 4)]).toBe(WATER + 6);
  });
  it('l’aperçu annonce exactement ce qui sera fait', () => {
    for (const mode of ['ramp', 'pad', 'hill', 'mountain', 'lake'] as const) {
      const {
          w,
          c,
          at: [x, y],
        } = site(),
        line = mode === 'ramp' || mode === 'pad' ? { x2: x + 9, y2: y + 4 } : {},
        s = { mode, x: x + 4, y: y + 4, size: 3, force: 2, ...line },
        seen = sculpt(w.height, (i) => !w.at[i] && w.owner[i] === c.id + 1, s),
        want = w.height.slice();
      for (const [i, h] of seen) want[i] = h;
      if (!seen.size) continue;
      expect(apply(w, c, { k: 'brush', ...s }).ok).toBe(true);
      expect(Buffer.from(w.height).equals(Buffer.from(want)), mode).toBe(true);
    }
  });
  it('refuse le terrain des autres et les chantiers démesurés', () => {
    const {
        w,
        c,
        at: [x, y],
      } = site(),
      o = w.cities.find((q) => q.id !== c.id && q.founded)!;
    expect(
      apply(w, c, { k: 'brush', mode: 'pad', x: o.x, y: o.y, x2: o.x + 3, y2: o.y + 3, size: 1, force: 1 }).ok,
    ).toBe(false);
    expect(apply(w, c, { k: 'brush', mode: 'pad', x, y, x2: 150, y2: 150, size: 1, force: 1 }).ok).toBe(false);
  });
});
