import { idx, MAP } from '@mandat/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { blockFor, rebuildDaily } from '../src/sim/densify.ts';
import { decideFile } from '../src/sim/files.ts';
import { place } from '../src/sim/governor.ts';
import { setHome } from '../src/sim/people.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { run, sound, withPlayer } from './helpers.ts';

let base = '';
beforeAll(() => {
  const { w } = withPlayer(7);
  run(w, 50);
  base = serialize(w);
});
/** A town ready to rebuild, and a house that a block could replace. */
function ripe() {
  const w = deserialize(base),
    c = w.cities.filter((q) => q.founded).sort((a, b) => b.pop - a.pop)[0];
  Object.assign(c.plu, { height: 3, lots: 3 });
  c.needs.open = 3;
  // Old enough for flats, whatever this region made of it.
  c.pop = Math.max(c.pop, 450);
  c.money = 200000;
  c.projects = [];
  // A row of four small houses along a street, two by two, each with a family.
  const owned = (i: number) => w.owner[i] === c.id + 1 && !w.at[i] && !w.road[i] && !w.rail[i] && !w.isWater(i);
  for (let y = 3; y < MAP - 3; y++)
    for (let x = 3; x < MAP - 3; x++) {
      const f = w.footprint(x, y, 2),
        h = f.map((i) => w.height[i]);
      if (!f.every(owned) || w.roadBeside(x, y, 2) < 0 || Math.max(...h) - Math.min(...h) > 1) continue;
      const spare = w
        .of(c.id, 'res')
        .filter((b) => b.res.length)
        .slice(0, 4);
      for (const i of f) w.zone[i] = 1;
      const homes = f.map((i) =>
        Object.assign(w.addBuilding(c.id, 'res', i % MAP, Math.floor(i / MAP)), { ready: 0, on: true }),
      );
      homes.forEach((b, k) => {
        for (const id of [...spare[k].res]) setHome(w, w.agents.get(id)!, b);
      });
      const q = blockFor(w, c, homes[0]);
      if (q) return { w, c, q };
      for (const b of homes) w.removeBuilding(b);
    }
  throw new Error('no room for a street');
}
const over = (q: { x: number; y: number; n: number }) => ({ x0: q.x, y0: q.y, x1: q.x + q.n - 1, y1: q.y + q.n - 1 });

describe('densifier', () => {
  it('des maisons laissent place à un immeuble, et leurs habitants à un autre toit', () => {
    const { w, c, q } = ripe();
    const ids = q.homes.map((b) => b.id),
      people = q.homes.flatMap((b) => b.res),
      money = c.money;
    const res = apply(w, c, { k: 'densify', ...over(q) });
    expect(res.ok, res.msg).toBe(true);
    for (const id of ids) expect(w.buildings.has(id)).toBe(false);
    const b = w.buildings.get(w.at[idx(q.x, q.y)])!;
    expect(b).toMatchObject({ type: 'res', n: q.n });
    expect(b.lv).toBeGreaterThan(1);
    // A building site first: nobody sleeps there tonight.
    expect(b.ready).toBeGreaterThan(w.tick);
    expect(c.money).toBeLessThan(money);
    const now = people.map((id) => w.agents.get(id)!);
    for (const a of now) if (a.home) expect(w.buildings.get(a.home)!.res).toContain(a.id);
    sound(w);
    run(w, 2);
    sound(w);
  });
  it('sans logement libre, des familles perdent leur toit et le disent', () => {
    const { w, c, q } = ripe();
    // Every other home is full.
    for (const b of w.of(c.id, 'res')) if (!q.homes.includes(b)) b.on = false;
    const people = q.homes.flatMap((b) => b.res).map((id) => w.agents.get(id)!),
      trust = people.map((a) => a.trust);
    const res = apply(w, c, { k: 'densify', ...over(q) });
    expect(res.msg).toContain('sans toit');
    people.forEach((a, i) => {
      expect(a.home).toBe(0);
      expect(a.trust).toBeLessThanOrEqual(Math.max(0, trust[i] - 20));
    });
  });
  it('refuse sans argent, sans hauteur permise, et ne touche pas aux maisons classées', () => {
    const { w, c, q } = ripe();
    c.money = 1;
    expect(apply(w, c, { k: 'densify', ...over(q) }).ok).toBe(false);
    c.money = 200000;
    c.plu.height = 1;
    expect(apply(w, c, { k: 'densify', ...over(q) }).msg).toContain('hauteur');
    c.plu.height = 3;
    for (const b of q.homes) b.listed = 1 as never;
    apply(w, c, { k: 'densify', ...over(q) });
    for (const b of q.homes) expect(w.buildings.has(b.id)).toBe(true);
  });
  it('sans une parcelle libre, un maire rachète une maison pour son commissariat', () => {
    const { w, c } = ripe();
    c.player = 0;
    // The town is built up to its borders.
    for (let i = 0; i < w.at.length; i++) if (w.owner[i] === c.id + 1 && !w.at[i] && !w.road[i]) w.wall[i] = 50;
    const n = w.of(c.id, 'police').length,
      homes = w.of(c.id, 'res').length;
    expect(place(w, c, 'police', { reserve: 0 })).toBe(true);
    expect(w.of(c.id, 'police')).toHaveLength(n + 1);
    expect(w.of(c.id, 'res')).toHaveLength(homes - 1);
    sound(w);
  });
  it('un maire décide sur dossier : ce qu’il signe est vraiment démoli', () => {
    const { w, c } = ripe();
    c.player = w.players[0].id;
    c.cap = c.pop + 200;
    c.homeless = 0;
    c.demand[0] = 10;
    c.power = c.water = [100, 50];
    // Whatever the wind does today.
    for (const b of w.of(c.id, 'wind')) b.on = false;
    c.files = [];
    for (let d = 0; d < 6 && !c.files.length; d++) {
      c.cool.densify = 0;
      rebuildDaily(w, c);
    }
    const f = c.files.find((q) => q.key === 'densify')!;
    expect(f).toBeTruthy();
    expect(w.buildings.has(f.at)).toBe(true);
    decideFile(w, c, f.id, 'yes');
    expect(w.buildings.has(f.at)).toBe(false);
    sound(w);
  });
});
