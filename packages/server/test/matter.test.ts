import {
  coatOf,
  MATTERS,
  matterKnown,
  matterOf,
  nextProto,
  packProto,
  protoName,
  protoOf,
  SALVAGE,
  STEEL,
  STONE,
  TECHS,
} from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { buildingInfo } from '../src/dto.ts';
import { apply } from '../src/sim/commands.ts';
import { allowed } from '../src/sim/heights.ts';
import { matterDaily, solidity } from '../src/sim/matter.ts';
import { progressDaily } from '../src/sim/progress.ts';
import { begin, finish } from '../src/sim/sites.ts';
import { type City, deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

const old = (() => {
  const { w } = withPlayer(42);
  run(w, 20);
  return serialize(w);
})();
function town() {
  const w = deserialize(old),
    c = [...w.cities].sort((a, b) => b.pop - a.pop)[0];
  w.wars = [];
  c.linked = true;
  return { w, c };
}
const days = (w: World, n: number) => {
  for (let i = 0; i < n; i++) {
    matterDaily(w);
  }
};
const close = (w: World, c: City, types: readonly string[]) => {
  for (const b of w.buildings.values())
    if (b.city === c.id && types.includes(b.type)) Object.assign(b, { dead: 1, on: false });
};

describe('ce dont les murs sont faits', () => {
  it('chaque matériau vaut mieux que celui d’avant, et la liste n’a pas de fin', () => {
    const names = new Set<string>();
    for (let n = 0; n < 60; n++) {
      const m = matterOf(n);
      if (n > STEEL) {
        expect(m.tough).toBeGreaterThanOrEqual(matterOf(n - 1).tough);
        expect(m.draw).toBeLessThanOrEqual(matterOf(n - 1).draw);
        expect(coatOf(n).coat).toBeTruthy();
      }
      names.add(m.name);
    }
    expect(names.size).toBe(60);
    expect(matterKnown([])).toBe(STEEL);
    const all = Object.keys(TECHS);
    expect(matterKnown(all)).toBe(MATTERS.length - 1);
    expect(matterKnown([...all, 'x:build:0', 'x:energy:1', 'x:build:2'])).toBe(MATTERS.length + 1);
    // Glass that makes current rests on glued timber: nobody skips a step.
    expect(matterKnown(['solarRoofs'])).toBe(STEEL);
  });
  it('une découverte change les nouveaux murs, pas ceux qui sont debout', () => {
    const { w, c } = town(),
      b = w.of(c.id, 'res')[0],
      was = b.mat;
    c.tech.done = ['prefab', 'solarRoofs'];
    days(w, 1);
    expect(c.matter).toBe(STEEL + 2);
    expect(b.mat).toBe(was);
    expect(w.design(c.id, 'res', 1).mat).toBe(STEEL + 2);
  });
  it('coupée du monde et sans atelier, la ville revient à la pierre ou aux planches, puis se relève', () => {
    const { w, c } = town();
    c.tech.done = ['prefab'];
    days(w, 1);
    c.linked = false;
    close(w, c, ['ind']);
    // A closed road is not a disaster yet.
    days(w, 3);
    expect(c.matter).toBe(STEEL + 1);
    days(w, 3);
    expect([SALVAGE, STONE]).toContain(c.matter);
    const i = w.zone.findIndex((z, k) => z === 1 && w.owner[k] === c.id + 1);
    expect(allowed(w, c, i % 160, Math.floor(i / 160))).toBeLessThan(3);
    c.linked = true;
    for (const b of w.buildings.values()) if (b.dead) b.dead = 0;
    days(w, 1);
    expect(c.matter).toBe(STEEL + 1);
  });
  it('ce qu’on répare avec les ruines se voit, et tient moins bien', () => {
    const { w, c } = town(),
      b = w.of(c.id, 'res').find((q) => !q.site && !q.listed)!,
      strong = solidity(b);
    c.matter = SALVAGE;
    b.hp = 40;
    begin(w, b, 'mend');
    if (b.site) finish(w, b, b.site, true);
    expect(b.rag).toBe(true);
    expect(buildingInfo(w, b)!.rag).toBe(1);
    expect(solidity(b)).toBeLessThan(strong);
    c.matter = STEEL;
    b.hp = 90;
    begin(w, b, 'mend');
    if (b.site) finish(w, b, b.site, true);
    expect(b.rag).toBe(false);
  });
  it('sans une école debout parmi les ruines, les découvertes se perdent une à une', () => {
    const { w, c } = town();
    c.tech.done = ['grid', 'atom', 'prefab'];
    close(w, c, ['school', 'univ', 'library', 'culture', 'res', 'com', 'ind', 'off']);
    days(w, 6);
    expect(c.tech.done).toEqual(['grid', 'atom']);
    c.tech.pts = 1e6;
    progressDaily(w, c);
    expect(c.tech.done).toEqual(['grid', 'atom']);
    // Nobody unlearns the atom.
    days(w, 20);
    expect(c.tech.done).toEqual(['atom']);
  });
  it('une ancienne partie s’ouvre avec des murs ordinaires', () => {
    const d = JSON.parse(old);
    d.v = 28;
    for (const b of d.buildings) {
      delete b.mat;
      delete b.rag;
    }
    for (const c of d.cities) {
      delete c.matter;
      delete c.pinch;
      delete c.tech.fade;
    }
    const w = deserialize(JSON.stringify(d));
    expect([...w.buildings.values()].every((b) => b.mat === STEEL && b.rag === false)).toBe(true);
    run(w, 1);
  });
});
describe('prototypes', () => {
  it('chaque découverte lointaine en donne un, et un seul', () => {
    const done = ['x:energy:0', 'x:work:1'],
      a = nextProto(done, []);
    expect(protoOf(a)).toEqual({ f: 'work', n: 1 });
    expect(protoName(a).length).toBeGreaterThan(5);
    expect(nextProto(done, [a])).toBe(packProto('energy', 0));
    expect(nextProto(done, [a, packProto('energy', 0)])).toBe(0);
    expect(nextProto(['prefab'], [])).toBe(0);
  });
  it('la mairie le pose, il porte le nom de la découverte', () => {
    const { w, c } = town();
    c.money = 1e6;
    c.player = w.players[0].id;
    const spot = w.owner.findIndex(
        (o, k) =>
          o === c.id + 1 &&
          !w.at[k] &&
          !w.road[k] &&
          !w.rail[k] &&
          !w.wall[k] &&
          !w.isWater(k) &&
          w.roadBeside(k % 160, Math.floor(k / 160), 1) >= 0,
      ),
      order = { k: 'build', type: 'proto', x: spot % 160, y: Math.floor(spot / 160) } as const;
    c.tech.done = [];
    expect(apply(w, c, order).ok).toBe(false);
    c.tech.done = [...Object.keys(TECHS), 'x:life:0'];
    const r = apply(w, c, order);
    expect(r.ok, r.msg).toBe(true);
    const b = w.of(c.id, 'proto')[0];
    expect(buildingInfo(w, b)!.name).toBe(protoName(packProto('life', 0)));
  });
});
