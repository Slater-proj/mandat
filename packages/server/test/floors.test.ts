import { carries, idx, levelUnder, MAX_FLOORS, stacked } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { upgrade } from '../src/sim/files.ts';
import { allowed, floorsAt, stuck } from '../src/sim/heights.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

/** A town old enough to build high, and one of its plots free of everything. */
function town() {
  const { w } = withPlayer(7);
  run(w, 24);
  const c = w.cities.find((q) => q.founded && !q.player)!;
  c.needs.open = 3;
  c.pop = 1200;
  c.crafts.build = 2300;
  c.plu.height = 3;
  c.money = 200000;
  // Whatever grew in the meantime, one plot along a street is cleared for the test.
  const i = w.owner.findIndex(
    (o, k) =>
      o === c.id + 1 &&
      !w.at[k] &&
      !w.road[k] &&
      !w.rail[k] &&
      !w.isWater(k) &&
      w.roadBeside(k % 160, Math.floor(k / 160), 1) >= 0,
  );
  w.zone[i] = 1;
  w.tree[i] = 0;
  return { w, c, i, x: i % 160, y: Math.floor(i / 160) };
}

describe('des étages choisis rue par rue', () => {
  it('la valeur du sol dit jusqu’où on peut monter', () => {
    expect(carries(20)).toBe(2);
    expect(carries(40)).toBe(7);
    expect(carries(100)).toBe(MAX_FLOORS);
    for (let v = 1; v <= 100; v++) expect(carries(v)).toBeGreaterThanOrEqual(carries(v - 1));
    expect(levelUnder('res', 2)).toBe(1);
    expect(levelUnder('res', 7)).toBe(2);
    expect(levelUnder('off', 12)).toBe(3);
  });
  it('la limite peinte passe avant la règle de la ville, dans les deux sens', () => {
    const { w, c, x, y, i } = town();
    expect(i).toBeGreaterThan(0);
    expect(allowed(w, c, x, y)).toBe(3);
    const at = { x0: x, y0: y, x1: x, y1: y };
    expect(apply(w, c, { k: 'zone', zone: 1, floors: 2, ...at }).ok).toBe(true);
    expect(allowed(w, c, x, y)).toBe(1);
    c.plu.height = 1;
    apply(w, c, { k: 'zone', zone: 1, floors: 30, ...at });
    expect(allowed(w, c, x, y)).toBe(3);
    // Free again: back to the rule of the town.
    apply(w, c, { k: 'zone', zone: 1, floors: 0, ...at });
    expect(allowed(w, c, x, y)).toBe(1);
  });
  it('une tour monte jusqu’à la limite, tant que le sol la porte, et loge plus de monde', () => {
    const { w, c, x, y } = town();
    apply(w, c, { k: 'zone', zone: 1, floors: 40, x0: x, y0: y, x1: x, y1: y });
    const b = w.addBuilding(c.id, 'res', x, y);
    b.ready = 0;
    b.lv = 2;
    b.site = undefined;
    w.value[idx(x, y)] = 90;
    expect(stuck(w, c, b)).toBe('');
    upgrade(w, b);
    expect(b.lv).toBe(3);
    expect(b.f).toBe(MAX_FLOORS);
    b.site = undefined;
    b.f = 16;
    const before = w.cap(b);
    upgrade(w, b);
    expect(b.f).toBe(22);
    b.site = undefined;
    expect(w.cap(b)).toBeGreaterThan(before);
    expect(stacked(b)).toBeCloseTo(22 / 16);
    // A street that lost its charm carries no more floors.
    w.value[idx(x, y)] = 50;
    expect(floorsAt(w, x, y)).toBeLessThan(22);
    expect(stuck(w, c, b)).toContain('porter');
  });
  it('un bâtiment seul passe à l’étape supérieure quand la mairie paie', () => {
    const { w, c, x, y } = town();
    w.zone[idx(x, y)] = 2;
    const b = w.addBuilding(c.id, 'com', x, y);
    b.ready = 0;
    b.site = undefined;
    w.value[idx(x, y)] = 5;
    expect(stuck(w, c, b)).not.toBe('');
    const had = c.money,
      r = apply(w, c, { k: 'densify', x0: x, y0: y, x1: x, y1: y });
    expect(r.msg).toContain('chantier');
    expect(b.lv).toBe(2);
    expect(c.money).toBeLessThan(had);
  });
  it('une zone de bureaux donne des emplois de diplômés', () => {
    const { w, c, x, y } = town();
    w.zone[idx(x, y)] = 0;
    expect(apply(w, c, { k: 'zone', zone: 4, floors: 12, x0: x, y0: y, x1: x, y1: y }).ok).toBe(true);
    expect(w.zone[idx(x, y)]).toBe(4);
    const b = w.addBuilding(c.id, 'off', x, y);
    b.ready = 0;
    expect(w.jobsOf(b)).toBeGreaterThan(3);
    c.pop = 20;
    run(w, 30);
    expect(w.buildings.get(b.id)?.work.length).toBeGreaterThan(0);
  });
  it('les limites et les bureaux passent la sauvegarde, une ancienne partie s’ouvre sans', () => {
    const { w, c, x, y } = town();
    apply(w, c, { k: 'zone', zone: 1, floors: 12, x0: x, y0: y, x1: x, y1: y });
    expect(deserialize(serialize(w)).tall[idx(x, y)]).toBe(12);
    const d = JSON.parse(serialize(w));
    d.v = 23;
    delete d.layers.tall;
    for (const q of d.cities) q.demand.length = 3;
    const o = deserialize(JSON.stringify(d));
    expect(o.tall.some((v) => v > 0)).toBe(false);
    expect(o.cities.every((q) => q.demand.length === 4)).toBe(true);
  });
});
