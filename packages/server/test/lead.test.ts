import { idx, LEAD } from '@mandat/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { warTick } from '../src/sim/battle.ts';
import { apply } from '../src/sim/commands.ts';
import { declareWar, enlist } from '../src/sim/war.ts';
import type { City, Unit, World } from '../src/sim/world.ts';
import { withPlayer } from './helpers.ts';

let w: World, me: City, foe: City, u: Unit, e: Unit;
const X = 60,
  Y = 60;
const put = (c: City, k: Unit['k'], x: number, y: number) => {
  const b = w.addBuilding(c.id, 'barracks', x + 6 * (c.id ? 1 : -1), y + 8),
    q = enlist(w, c, k, b)!;
  Object.assign(q, { x, y, mode: 'route' });
  return q;
};
const news = (o: object = {}) => apply(w, me, { k: 'lead', u: u.id, x: u.x, y: u.y, s: 0, ...o } as never);
beforeEach(() => {
  ({ w } = withPlayer(42));
  [me, foe] = w.cities;
  for (let y = -12; y <= 12; y++)
    for (let x = -12; x <= 12; x++) {
      const i = idx(X + x, Y + y);
      if (w.at[i]) w.wreck(w.buildings.get(w.at[i])!);
      w.height[i] = 6;
      w.wall[i] = 0;
      w.owner[i] = me.id + 1;
    }
  w.units.clear();
  declareWar(w, me, foe, 'land');
  w.units.clear();
  u = put(me, 'inf', X, Y);
  e = put(foe, 'inf', X + 3, Y);
});

describe('une unité menée par le joueur', () => {
  it('suit le joueur sans dépasser l’allure permise, puis tient le terrain', () => {
    expect(news({ x: X, y: Y + 5 }).ok).toBe(true);
    warTick(w);
    expect(u.y - Y).toBeCloseTo(LEAD.inf!.go, 1);
    news({ off: true });
    const at = u.y;
    warTick(w);
    expect(u.ord?.k).toBe('hold');
    expect(u.y).toBeCloseTo(at, 1);
  });
  it('un tir juste blesse, mais la cadence reste celle de l’arme', () => {
    const hp = e.hp;
    expect(news({ n: 4, foe: e.id }).ok).toBe(true);
    expect(e.hp).toBeLessThan(hp);
    news({ n: 12, foe: e.id });
    const after = e.hp;
    expect(news({ n: 12, foe: e.id }).ok).toBe(false);
    expect(e.hp).toBe(after);
  });
  it('lâcher les commandes et les reprendre ne recharge pas l’arme', () => {
    news({ n: 99, foe: e.id });
    const hp = e.hp;
    news({ off: true });
    expect(news({ n: 99, foe: e.id }).ok).toBe(false);
    expect(e.hp).toBe(hp);
  });
  it('ni à travers un mur, ni hors de portée, ni sur un ami', () => {
    const i = idx(X + 1, Y);
    w.wall[i] = 80;
    expect(news({ n: 1, foe: e.id }).ok).toBe(false);
    w.wall[i] = 0;
    e.x = X + 11;
    expect(news({ n: 1, foe: e.id }).ok).toBe(false);
    const pal = put(me, 'inf', X + 1, Y + 1);
    expect(news({ n: 1, foe: pal.id }).ok).toBe(false);
  });
  it('une grenade creuse et blesse, une seule à la fois', () => {
    e.x = X + 2;
    const hp = e.hp,
      n = { n: 1, nade: true, X: X + 2, Y };
    expect(news(n).ok).toBe(true);
    expect(e.hp).toBeLessThan(hp);
    expect(news(n).ok).toBe(false);
  });
  it('on ne dirige ni les unités des autres, ni un sous-marin', () => {
    expect(apply(w, me, { k: 'lead', u: e.id, x: X, y: Y, s: 0 } as never).ok).toBe(false);
    u.k = 'sub';
    expect(news().ok).toBe(false);
  });
  it('en paix, on patrouille mais on ne tire pas', () => {
    w.wars.length = 0;
    expect(news({ x: X + 1 }).ok).toBe(true);
    expect(news({ n: 3, foe: e.id }).ok).toBe(false);
  });
});
