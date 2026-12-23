import { cx, cy, HAND_SITE, idx, toSteps, UNITS } from '@mandat/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { shape, shelter, warTick, wound } from '../src/sim/battle.ts';
import { apply } from '../src/sim/commands.ts';
import { release } from '../src/sim/hands.ts';
import { enlist } from '../src/sim/war.ts';
import { deserialize, serialize, type Unit, unitDTO, type World } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

let base = '';
beforeAll(() => {
  const { w } = withPlayer(42);
  run(w, 12);
  base = serialize(w);
}, 60000);
const load = () => {
  const w = deserialize(base);
  return { w, c: w.cities[0], p: w.players[0] };
};
const N = HAND_SITE * HAND_SITE;

describe('chantier modelé aux commandes de l’engin', () => {
  /** Corner of a site around the town hall, and the cells the driver may shape. */
  const site = (w: World) => {
    const c = w.cities[0],
      x = c.x - 5,
      y = c.y - 5,
      free = [...Array(N).keys()].filter((n) => {
        const i = idx(x + (n % HAND_SITE), y + Math.floor(n / HAND_SITE));
        return !w.at[i] && !w.road[i] && !w.rail[i] && !w.wall[i] && w.owner[i] === c.id + 1;
      });
    return { x, y, free, at: (n: number) => idx(x + (n % HAND_SITE), y + Math.floor(n / HAND_SITE)) };
  };
  it('le relief revient sur la carte, sans toucher aux rues ni aux bâtiments, et s’annule', () => {
    const { w, c, p } = load(),
      s = site(w),
      before = w.height.slice(),
      money = c.money,
      d = new Array(N).fill(1);
    expect(s.free.length).toBeGreaterThan(4);
    const res = apply(w, c, { k: 'earth', x: s.x, y: s.y, d }, p);
    expect(res.ok, res.msg).toBe(true);
    expect(c.money).toBe(money - res.cost);
    for (let n = 0; n < N; n++) expect(w.height[s.at(n)] - before[s.at(n)]).toBe(s.free.includes(n) ? 1 : 0);
    expect(apply(w, c, { k: 'undo' }, p).ok).toBe(true);
    expect(w.height).toEqual(before);
  });
  it('coûte moins cher qu’au pinceau, et la terre creusée va au dépôt', () => {
    const { w, c } = load(),
      s = site(w),
      d = new Array(N).fill(0),
      soil = c.soil;
    d[s.free[0]] = -1;
    const res = apply(w, c, { k: 'earth', x: s.x, y: s.y, d });
    expect(res.ok, res.msg).toBe(true);
    expect(c.soil).toBe(soil + 1);
    const o = load(),
      i = s.at(s.free[0]),
      brush = apply(o.w, o.c, {
        k: 'brush',
        mode: 'level',
        x: cx(i),
        y: cy(i),
        size: 1,
        force: 1,
        to: o.w.height[i] - 1,
      });
    expect(res.cost).toBeLessThan(brush.cost);
  });
  it('un chantier hors de la ville est refusé', () => {
    const { w, c } = load(),
      far = w.owner.findIndex((v, i) => v !== 1 && cx(i) < 100 && cy(i) < 100 && w.owner[i + 12 * 160 + 12] !== 1);
    const d = new Array(N).fill(0);
    d[0] = 2;
    expect(apply(w, c, { k: 'earth', x: cx(far), y: cy(far), d }).ok).toBe(false);
  });
  it('un petit fossé compte, une ornière non', () => {
    expect([0.1, -0.1, 0.4, -0.4, 1.4, -2.6].map(toSteps)).toEqual([0, 0, 1, -1, 1, -3]);
  });
});
describe('rendre un habitant à sa vie', () => {
  it('la personne entre dans le bâtiment le plus proche et y reste un moment', () => {
    const { w, c, p } = load(),
      a = [...w.people(c.id)].find((q) => q.home && !q.jail)!,
      shop = w.of(c.id, 'com').find((b) => b.road >= 0 && b.ready <= w.tick && b.id !== a.job)!;
    const res = release(w, p, { k: 'leave', id: a.id, x: shop.x, y: shop.y });
    expect(res.ok, res.msg).toBe(true);
    expect(a.at).toBe(shop.id);
    expect(a.act).toBe('shop');
    expect(a.next).toBeGreaterThan(w.tick);
    run(w, 1);
    expect(w.agents.has(a.id)).toBe(true);
  });
  it('refuse les prisonniers, les gens d’ailleurs et la pleine nature', () => {
    const { w, c, p } = load(),
      a = [...w.people(c.id)].find((q) => q.home && !q.jail)!,
      other = [...w.people(1)][0];
    expect(release(w, p, { k: 'leave', id: other.id, x: c.x, y: c.y }).ok).toBe(false);
    const wild = w.at.findIndex((_, i) => {
      for (let y = -7; y <= 7; y++)
        for (let x = -7; x <= 7; x++) {
          const X = cx(i) + x,
            Y = cy(i) + y;
          if (X >= 0 && Y >= 0 && X < 160 && Y < 160 && w.at[idx(X, Y)]) return false;
        }
      return true;
    });
    expect(release(w, p, { k: 'leave', id: a.id, x: cx(wild), y: cy(wild) }).ok).toBe(false);
    a.jail = 99;
    expect(release(w, p, { k: 'leave', id: a.id, x: c.x, y: c.y }).ok).toBe(false);
  });
});
describe('sous le feu', () => {
  const squad = (k: 'inf' | 'tank' = 'inf') => {
    const { w, c } = load(),
      u = enlist(w, c, k, w.of(c.id, 'hall')[0]) as Unit;
    // Bare flat ground, far from any house.
    const i = w.at.findIndex((_, q) => {
      if (cx(q) < 3 || cy(q) < 3 || cx(q) > 156 || cy(q) > 156) return false;
      for (const d of [0, 1, -1, 160, -160])
        if (w.at[q + d] || w.tree[q + d] || w.wall[q + d] || w.height[q + d] !== w.height[q]) return false;
      return true;
    });
    u.x = cx(i) + 0.5;
    u.y = cy(i) + 0.5;
    return { w, c, u, i };
  };
  it('une escouade touchée se couche, avance moins vite, puis se relève', () => {
    const { w, u } = squad();
    expect(unitDTO(u).s).toBe(0);
    wound(w, u, 9);
    expect(unitDTO(u).s).toBe(2);
    expect(shape(u).go).toBeLessThan(0.5);
    const hp = u.hp;
    wound(w, u, 5);
    expect(hp - u.hp).toBeCloseTo(3.5);
    u.mode = 'base';
    for (let n = 0; n < 15; n++) warTick(w);
    expect(u.sup).toBe(0);
    // Four of the five are still there, patched up; the fifth is not replaced in the field.
    expect(u.hp).toBeGreaterThan(UNITS.inf.hp * 0.7);
    expect(u.hp).toBeLessThanOrEqual(UNITS.inf.hp * 0.8);
  });
  it('arbres, trous d’obus et maisons protègent l’infanterie, pas les chars', () => {
    const { w, u, i } = squad();
    expect(shelter(w, u)).toBe(1);
    w.tree[i] = 2;
    expect(shelter(w, u)).toBe(0.7);
    w.tree[i] = 0;
    w.height[i]--;
    expect(shelter(w, u)).toBe(0.55);
    const t = squad('tank');
    t.w.tree[t.i] = 2;
    expect(shelter(t.w, t.u)).toBe(1);
  });
  it('un char abîmé ralentit puis se traîne, et ne se couche pas', () => {
    const { w, u } = squad('tank'),
      full = u.hp,
      pace = [shape(u).go];
    for (const left of [0.5, 0.2]) {
      wound(w, u, u.hp - full * left);
      pace.push(shape(u).go);
    }
    expect(pace[0]).toBe(1);
    expect(pace[1]).toBeLessThan(pace[0]);
    expect(pace[2]).toBeLessThan(pace[1]);
    expect(shape(u).fire).toBeLessThan(1);
    expect(unitDTO(u).s).toBe(0);
  });
});
