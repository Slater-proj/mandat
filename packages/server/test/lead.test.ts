import { hidden, idx, LEAD, TICKS_PER_DAY, workAt } from '@mandat/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { shelter, warTick, wound } from '../src/sim/battle.ts';
import { apply } from '../src/sim/commands.ts';
import { follow, heapsTick } from '../src/sim/lead.ts';
import { declareWar, enlist } from '../src/sim/war.ts';
import { type City, deserialize, serialize, type Unit, type World } from '../src/sim/world.ts';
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
  it('qui touche de loin peut être touché d’aussi loin, mais moins souvent', () => {
    const range = 5;
    Object.assign(e, {
      x: X + range,
      y: Y,
      cd: 0,
      ord: { k: 'hold', x: X + range, y: Y, fx: 0, fy: 0, dx: 0, dy: 0, foe: 0, target: 0 },
    });
    const hp = u.hp;
    u.ord = { k: 'hold', x: X, y: Y, fx: 0, fy: 0, dx: 0, dy: 0, foe: 0, target: 0 };
    warTick(w);
    // Two squads that far apart leave each other alone.
    expect(u.hp).toBe(hp);
    news({ x: X, y: Y });
    warTick(w);
    expect(u.hp).toBeLessThan(hp);
    expect(hp - u.hp).toBeLessThan(4);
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
  it('une maison arrête les balles, un champ non, le coin d’une parcelle non plus', () => {
    const h = w.addBuilding(foe.id, 'police', X + 1, Y);
    expect(news({ n: 1, foe: e.id }).ok).toBe(false);
    h.type = 'sports';
    expect(news({ n: 1, foe: e.id }).ok).toBe(true);
    h.type = 'police';
    warTick(w);
    // The same house, but the line only cuts its corner.
    Object.assign(e, { x: X + 1.8, y: Y + 1.6 });
    u.x = X + 0.75;
    u.y = Y + 0.45;
    expect(news({ n: 1, foe: e.id }).ok).toBe(true);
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
  it('derrière un vrai muret, on encaisse moins ; derrière un mur inventé, autant', () => {
    const g = { at: w.at, road: w.road, rail: w.rail, wall: w.wall, tree: w.tree, owner: w.owner, wet: () => false };
    let at: [number, number] | null = null;
    for (let y = Y - 8; y <= Y + 8; y++)
      for (let x = X - 8; x <= X + 8; x++) {
        const q = workAt(g, idx(x, y));
        if (q) at ??= [q.x + Math.sin(q.a) * (q.wide + 0.05), q.y + Math.cos(q.a) * (q.wide + 0.05)];
      }
    expect(at).not.toBeNull();
    [u.x, u.y] = at!;
    const loss = (o: object) => {
      u.hp = 45;
      u.sup = 0;
      news({ s: 1, ...o });
      wound(w, u, 10);
      return 45 - u.hp;
    };
    expect(loss({ cover: true })).toBeLessThan(loss({}) * 0.7);
    [u.x, u.y] = [X + 0.02, Y + 0.02];
    if (!hidden(g, u.x, u.y)) expect(loss({ cover: true })).toBeCloseTo(loss({}));
  });
  it('un pansement soigne le blessé, jamais les morts, et pas à la chaîne', () => {
    u.hp = 45 * 0.65;
    u.sup = 0.3;
    expect(news({ aid: true }).ok).toBe(true);
    expect(u.hp).toBeGreaterThan(45 * 0.65);
    expect(u.hp).toBeLessThanOrEqual(45 * 0.8 + 1e-9);
    u.hp = 45 * 0.65;
    expect(news({ aid: true }).ok).toBe(false);
  });
  it('un fumigène gêne ceux qui visent, puis se dissipe', () => {
    const open = shelter(w, u);
    expect(news({ smoke: true, X: u.x, Y: u.y }).ok).toBe(true);
    expect(shelter(w, u)).toBeCloseTo(open / 2);
    expect(news({ smoke: true, X: u.x, Y: u.y }).ok).toBe(false);
    w.beat += 60;
    expect(shelter(w, u)).toBeCloseTo(open);
  });
  it('les camarades ne tirent que sur ordre, et leur feu cloue l’ennemi au sol', () => {
    const hp = () => e.hp;
    e.x = X + 1.4;
    news();
    follow(w, u);
    expect(hp()).toBe(45);
    news({ squad: 2 });
    follow(w, u);
    expect(e.sup).toBeGreaterThan(0.3);
    const left = hp();
    expect(left).toBeGreaterThan(44);
    u.cd = 0;
    news({ squad: 1 });
    follow(w, u);
    expect(hp()).toBeLessThan(left);
    expect(u.cd).toBeGreaterThan(6);
  });
  it('les sapeurs dressent un muret qui protège vraiment ; les autres non', () => {
    expect(news({ build: 0 }).ok).toBe(false);
    u.k = 'eng';
    u.hp = 35;
    const g = { at: w.at, road: w.road, rail: w.rail, wall: w.wall, tree: w.tree, owner: w.owner, wet: () => false };
    for (let k = 0; hidden(g, u.x, u.y) && k < 40; k++) u.x += 0.1;
    const loss = () => {
      u.hp = 35;
      u.sup = 0;
      news({ s: 1, cover: true });
      wound(w, u, 10);
      return 35 - u.hp;
    };
    const open = loss();
    u.sup = 0;
    expect(news({ build: 0 }).ok).toBe(true);
    expect(loss()).toBeLessThan(open * 0.7);
    u.sup = 0;
    expect(news({ build: 1 }).ok).toBe(false);
    // The wall is still there after a restart; long after the peace, the town takes it away.
    const v = deserialize(serialize(w));
    expect(v.heaps).toHaveLength(1);
    expect(v.heaps).toEqual(w.heaps);
    v.tick += 21 * TICKS_PER_DAY;
    heapsTick(v);
    expect(v.heaps).toHaveLength(1);
    v.wars = [];
    v.tick += 21 * TICKS_PER_DAY;
    heapsTick(v);
    expect(v.heaps).toHaveLength(0);
  });
  it('la mitrailleuse d’un char blesse comme un fusil, et ne vide pas le canon', () => {
    u.k = 'tank';
    const hp = e.hp;
    expect(news({ n: 6, foe: e.id, small: true }).ok).toBe(true);
    const bullets = hp - e.hp;
    expect(bullets).toBeGreaterThan(0);
    expect(bullets).toBeLessThan(15);
    expect(news({ n: 6, foe: e.id, small: true }).ok).toBe(false);
    expect(news({ n: 1, foe: e.id }).ok).toBe(true);
  });
});
