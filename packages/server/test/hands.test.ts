import { type Command, cx, cy, DIG, HAND_SITE, idx, isTrack, sharesOf, TRACK, UNITS, wornOf } from '@mandat/shared';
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
  const flat = (v: number) => new Array<number>(DIG * DIG).fill(v);
  it('chaque trou revient sur la carte tel qu’il était, sans toucher aux rues ni aux bâtiments, et s’annule', () => {
    const { w, c, p } = load(),
      s = site(w),
      before = w.height.slice(),
      money = c.money,
      hole = flat(0).map((_, k) => (k === 5 ? -12 : k === 6 ? 7 : 0)),
      d = [...Array(N).keys()].map((n) => [n, hole] as [number, number[]]);
    expect(s.free.length).toBeGreaterThan(4);
    const res = apply(w, c, { k: 'earth', x: s.x, y: s.y, d }, p);
    expect(res.ok, res.msg).toBe(true);
    expect(c.money).toBe(money - res.cost);
    for (let n = 0; n < N; n++) expect(w.digs.get(s.at(n))?.[0]).toEqual(s.free.includes(n) ? hole : undefined);
    expect(w.height).toEqual(before);
    // It outlives a restart of the server.
    expect(deserialize(serialize(w)).digs).toEqual(w.digs);
    // A second visit adds to the first one.
    expect(apply(w, c, { k: 'earth', x: s.x, y: s.y, d: [[s.free[0], hole]] }, p).ok).toBe(true);
    expect(w.digs.get(s.at(s.free[0]))![0][5]).toBe(-24);
    expect(apply(w, c, { k: 'undo' }, p).ok).toBe(true);
    expect(w.digs.get(s.at(s.free[0]))![0][5]).toBe(-12);
    expect(apply(w, c, { k: 'undo' }, p).ok).toBe(true);
    expect(w.digs.size).toBe(0);
    expect(apply(w, c, { k: 'redo' }, p).ok).toBe(true);
    expect(w.digs.size).toBe(s.free.length);
  });
  it('une rue neuve sort de l’enrobé posé, reliée à la ville, plus fragile sans rouleau ; la ligne électrique suit les poteaux', () => {
    const { w, c, p } = load(),
      s = site(w),
      beside = (n: number) =>
        [1, -1, HAND_SITE, -HAND_SITE]
          .filter((d) => Math.abs(((n + d) % HAND_SITE) - (n % HAND_SITE)) < 2)
          .map((d) => n + d),
      near = s.free.find((n) => beside(n).some((m) => m >= 0 && m < N && w.road[s.at(m)]))!,
      // Away from the edges: a street just outside the site would join it.
      inner = (n: number) => [n % HAND_SITE, Math.floor(n / HAND_SITE)].every((v) => v > 0 && v < HAND_SITE - 1),
      lost = s.free.find((n) => n !== near && inner(n) && beside(n).every((m) => m !== near && !w.road[s.at(m)]))!;
    expect(near).toBeGreaterThanOrEqual(0);
    c.money = 5000;
    const res = apply(
      w,
      c,
      {
        k: 'earth',
        x: s.x,
        y: s.y,
        d: [],
        s: [
          [near, 40],
          [lost ?? near, 100],
        ],
        w: [near],
      },
      p,
    );
    expect(res.ok, res.msg).toBe(true);
    expect(w.road[s.at(near)]).toBe(1);
    expect(wornOf(w.surf[s.at(near)])).toBeGreaterThan(10);
    if (lost !== undefined) expect(w.road[s.at(lost)]).toBe(0);
    expect(c.money).toBe(5000 - res.cost);
    expect(res.cost).toBeGreaterThan(0);
    expect(apply(w, c, { k: 'undo' }, p).ok).toBe(true);
    expect(w.road[s.at(near)]).toBe(0);
    // Off the streets, wires alone.
    c.money = 5000;
    expect(apply(w, c, { k: 'earth', x: s.x, y: s.y, d: [], w: [s.free[0]] }, p).ok).toBe(true);
    expect(w.net[s.at(s.free[0])] & 1).toBe(1);
    expect(apply(w, c, { k: 'earth', x: s.x, y: s.y, d: [], w: [s.free[0]] }, p).ok).toBe(false);
  });
  it('une chaussée roulée est refaite, l’enrobé se paie, et une caisse vide ne l’achète pas', () => {
    const { w, c, p } = load(),
      s = site(w),
      roads = [...Array(N).keys()].filter((n) => w.road[s.at(n)] && !w.span[s.at(n)] && w.owner[s.at(n)] === c.id + 1),
      m = roads.slice(0, 3);
    expect(m.length).toBe(3);
    for (const n of m) w.surf[s.at(n)] = 80;
    w.surf[s.at(m[0])] = TRACK;
    c.money = 0;
    const no = apply(w, c, { k: 'earth', x: s.x, y: s.y, d: [], m }, p);
    expect(no.ok).toBe(false);
    expect(wornOf(w.surf[s.at(m[1])])).toBe(80);
    c.money = 5000;
    const res = apply(w, c, { k: 'earth', x: s.x, y: s.y, d: [], m }, p);
    expect(res.ok, res.msg).toBe(true);
    expect(res.cost).toBeGreaterThan(0);
    expect(c.money).toBe(5000 - res.cost);
    for (const n of m) {
      expect(isTrack(w.surf[s.at(n)])).toBe(false);
      expect(wornOf(w.surf[s.at(n)])).toBeLessThan(4);
    }
  });
  it('on tond chez soi, pas chez le voisin', () => {
    const { w, c, p } = load(),
      s = site(w),
      [a, b] = s.free;
    w.lawn[s.at(a)] = w.lawn[s.at(b)] = 90;
    w.owner[s.at(b)] = 2;
    expect(apply(w, c, { k: 'earth', x: s.x, y: s.y, d: [], l: [a, b] }, p).ok).toBe(true);
    expect(w.lawn[s.at(a)]).toBeLessThan(10);
    expect(w.lawn[s.at(b)]).toBe(90);
  });
  it('des gravats chargés à la main quittent la parcelle', () => {
    const { w, c, p } = load(),
      b = [...w.buildings.values()].find((q) => q.city === c.id && q.type === 'res' && q.n === 1)!,
      [x, y] = [b.x - 5, b.y - 5],
      i = w.cellOf(b);
    w.wreck(b);
    expect(w.ruins.some((q) => q.i === b.id)).toBe(true);
    // Out of the site: nothing moves.
    expect(apply(w, c, { k: 'earth', x: x + 6, y, d: [], c: [b.id] }, p).ok).toBe(false);
    const res = apply(w, c, { k: 'earth', x, y, d: [], c: [b.id] }, p);
    expect(res.ok, res.msg).toBe(true);
    expect(w.ruins.some((q) => q.i === b.id)).toBe(false);
    expect(w.rubble[i]).toBe(0);
  });
  it('creuser et lever font gagner des heures au chantier, sans dépasser sa phase ni ses matériaux', () => {
    const { w, c, p } = load();
    c.money = 1e6;
    let b: ReturnType<World['buildings']['get']>;
    for (let r = 1; r < 20 && !b; r++)
      for (let y = c.y - r; y <= c.y + r && !b; y++)
        for (let x = c.x - r; x <= c.x + r && !b; x++)
          if (apply(w, c, { k: 'build', type: 'clinic', x, y }, p).ok) b = [...w.buildings.values()].at(-1);
    const q = b!,
      lend = (dug: number, loads: number) =>
        apply(w, c, { k: 'earth', x: q.x - 4, y: q.y - 4, d: [], u: [[q.id, dug, loads]] }, p).ok;
    expect(q.site!.u).toBe(0);
    // No crane work in an empty pit.
    expect(lend(0, 6)).toBe(false);
    expect(lend(9e2, 0)).toBe(true);
    const u = q.site!.u;
    expect(u).toBeGreaterThan(0);
    expect(u).toBeLessThanOrEqual(sharesOf('new')[0] + 1e-9);
    // Not twice in the same shift.
    expect(lend(9e2, 0)).toBe(false);
    expect(q.site!.u).toBe(u);
  });
  it('ce qui se construit ensuite nivelle le terrain', () => {
    const { w, c } = load(),
      s = site(w),
      i = s.at(s.free[0]);
    apply(w, c, { k: 'earth', x: s.x, y: s.y, d: [[s.free[0], flat(-6)]] });
    expect(w.digs.has(i)).toBe(true);
    w.setRoad(i, 1);
    expect(w.digs.has(i)).toBe(false);
  });
  it('une rue arrachée disparaît, une rue écorchée est à refaire', () => {
    const { w, c } = load(),
      s = site(w),
      roads = [...Array(N).keys()].filter((n) => {
        const i = s.at(n);
        return w.road[i] && !w.span[i] && w.owner[i] === c.id + 1;
      });
    expect(roads.length).toBeGreaterThan(2);
    const [a, b] = roads,
      res = apply(w, c, {
        ...{ k: 'earth', x: s.x, y: s.y, d: [[a, flat(-4)]] },
        r: [
          [a, 80],
          [b, 20],
        ],
      } as Command);
    expect(res.ok, res.msg).toBe(true);
    expect(w.road[s.at(a)]).toBe(0);
    // The trench where it ran is there to see.
    expect(w.digs.get(s.at(a))![0]).toEqual(flat(-4));
    expect(w.road[s.at(b)]).toBeGreaterThan(0);
    expect(w.surf[s.at(b)]).toBeGreaterThanOrEqual(60);
  });
  it('un bâtiment aux trois quarts à terre est démoli selon la loi, un mur abattu se répare, la mairie tient', () => {
    const { w, c } = load(),
      s = site(w),
      near = [...w.buildings.values()].filter(
        (b) =>
          b.city === c.id && b.x >= s.x && b.y >= s.y && b.x < s.x + HAND_SITE && b.y < s.y + HAND_SITE && !b.listed,
      ),
      hall = near.find((b) => b.type === 'hall')!,
      [a, b] = near.filter((q) => q.type !== 'hall' && q.ready <= w.tick),
      own = near.length;
    c.money = 1e6;
    expect(own).toBeGreaterThan(2);
    const res = apply(w, c, {
      ...{ k: 'earth', x: s.x, y: s.y, d: [] },
      b: [
        [a.id, 75],
        [b.id, 12],
        [hall.id, 90],
      ],
    } as Command);
    expect(res.ok, res.msg).toBe(true);
    expect(w.buildings.has(a.id)).toBe(false);
    expect(w.buildings.has(b.id)).toBe(true);
    expect(b.hp).toBeLessThan(100);
    expect(w.buildings.has(hall.id)).toBe(true);
    expect(hall.hp).toBe(100);
  });
  it('un chantier hors de la ville est refusé', () => {
    const { w, c } = load(),
      far = w.owner.findIndex((v, i) => v !== 1 && cx(i) < 100 && cy(i) < 100 && w.owner[i + 12 * 160 + 12] !== 1);
    expect(apply(w, c, { k: 'earth', x: cx(far), y: cy(far), d: [[0, flat(20)]] }).ok).toBe(false);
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
