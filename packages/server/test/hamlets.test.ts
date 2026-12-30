import { cx, cy, HAMLET, HIGHLAND, hamletAt, idx, inHamlet, MAP } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { createWorld } from '../src/sim/engine.ts';
import { dreamOfHeights, hamletsDaily, hamletsOf, study } from '../src/sim/hamlets.ts';
import { tidying } from '../src/sim/tidy.ts';
import { type City, deserialize, serialize, type World } from '../src/sim/world.ts';
import { run } from './helpers.ts';

/** A town rich and large enough, without waiting ten years. */
function region(seed = 7) {
  const w = createWorld(seed, 160, 'alps'),
    c = w.cities[1];
  run(w, 2);
  c.pop = 300;
  c.money = 200000;
  c.demand[0] = 60;
  return { w, c };
}
function place(w: World, c: City): [number, number] {
  for (let d = HAMLET.far + 1; d < 60; d++)
    for (let k = 0; k < 24; k++) {
      const x = Math.round(c.x + Math.cos((k * Math.PI) / 12) * d),
        y = Math.round(c.y + Math.sin((k * Math.PI) / 12) * d);
      if (x > 5 && y > 5 && x < MAP - 5 && y < MAP - 5 && !study(w, c, x, y).why) return [x, y];
    }
  throw new Error('nowhere');
}
describe('villages', () => {
  it('se fondent loin de la ville, reliés par une route, avec chapelle, fontaine et maisons', () => {
    const { w, c } = region(),
      [x, y] = place(w, c),
      { cost } = study(w, c, x, y),
      before = c.money,
      r = apply(w, c, { k: 'hamlet', x, y });
    expect(r.ok, r.msg).toBe(true);
    expect(before - c.money).toBe(cost);
    const h = w.hamlets[0],
      mine = [...w.buildings.values()].filter((b) => inHamlet([h], idx(b.x, b.y))),
      net = w.roads.components();
    expect(hamletsOf(w, c)).toEqual([h]);
    expect(mine.filter((b) => b.type === 'res')).toHaveLength(HAMLET.first);
    expect(mine.map((b) => b.type)).toContain('temple');
    expect(net[idx(h.x, h.y)]).toBe(net[w.of(c.id, 'hall')[0].road]);
    for (const b of mine) expect(b.city).toBe(c.id);
    // The road menders do not take up a street whose houses are not built yet.
    for (const i of tidying(w, c, 99)) expect(inHamlet([h], i)).toBeUndefined();
  });
  it('se peuplent, puis grandissent quand les maisons sont pleines', () => {
    const { w, c } = region(),
      [x, y] = place(w, c);
    apply(w, c, { k: 'hamlet', x, y });
    const homes = () =>
      [...w.buildings.values()].filter((b) => b.type === 'res' && inHamlet(w.hamlets, idx(b.x, b.y))).length;
    for (const b of w.buildings.values()) if (inHamlet(w.hamlets, idx(b.x, b.y))) b.ready = 0;
    // Its size was a pretence, to be allowed a village: without this the town would be taken for a dying one.
    c.pop = c.peak = 40;
    hamletsDaily(w);
    // Nobody moved in yet: no new building site.
    expect(homes()).toBe(HAMLET.first);
    run(w, 30);
    expect(w.hamlets[0].pop).toBeGreaterThan(3);
    expect(homes()).toBeGreaterThan(HAMLET.first);
  });
  it('sont refusés près d’une ville, sur l’eau, chez un voisin, ou à une ville trop petite', () => {
    const { w, c } = region(),
      [x, y] = place(w, c);
    expect(study(w, c, c.x + 6, c.y + 6).why).toBeTruthy();
    const sea = w.height.findIndex((h, i) => h < 3 && cx(i) > 8 && cy(i) > 8 && cx(i) < MAP - 8 && cy(i) < MAP - 8);
    if (sea >= 0) expect(study(w, c, cx(sea), cy(sea)).why).toBeTruthy();
    w.owner[idx(x, y)] = 3;
    expect(study(w, c, x, y).why).toBe('Ce terrain est déjà occupé');
    w.owner[idx(x, y)] = 0;
    c.pop = 40;
    expect(apply(w, c, { k: 'hamlet', x, y }).ok).toBe(false);
  });
  it('suivent le terrain : la rue longe la pente, sans marche infranchissable', () => {
    const { w, c } = region(),
      [x, y] = place(w, c),
      s = hamletAt({ h: w.height, road: w.road, halls: [], hamlets: [], taken: () => false }, x, y),
      main = s.street.slice(0, 8);
    for (let k = 1; k < main.length; k++)
      expect(Math.abs(w.height[main[k]] - w.height[main[k - 1]])).toBeLessThanOrEqual(2);
    expect(new Set([...s.street, ...s.homes, s.chapel, s.fountain, s.shop]).size).toBe(26);
  });
  it('tentent aussi les maires voisins, en montagne d’abord', () => {
    const { w, c } = region();
    let done = false;
    for (let k = 0; k < 40 && !done; k++) done = dreamOfHeights(w, c, 0);
    expect(done).toBe(true);
    expect(w.height[idx(w.hamlets[0].x, w.hamlets[0].y)]).toBeGreaterThanOrEqual(HIGHLAND);
  });
  it('se retrouvent après une sauvegarde, même ancienne, et disparaissent sans habitants', () => {
    const { w, c } = region(),
      [x, y] = place(w, c);
    apply(w, c, { k: 'hamlet', x, y });
    expect(deserialize(serialize(w)).hamlets).toEqual(w.hamlets);
    const old = JSON.parse(serialize(w));
    delete old.hamlets;
    expect(deserialize(JSON.stringify(old)).hamlets).toEqual([]);
    for (const b of [...w.buildings.values()]) if (inHamlet(w.hamlets, idx(b.x, b.y))) w.removeBuilding(b);
    hamletsDaily(w);
    expect(w.hamlets).toEqual([]);
  });
});
