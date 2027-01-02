import { BUILDINGS, idx, ROUNDS } from '@mandat/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { cityDTO } from '../src/dto.ts';
import { detonate } from '../src/sim/atom.ts';
import { apply } from '../src/sim/commands.ts';
import { step } from '../src/sim/engine.ts';
import {
  atWar,
  boom,
  declareWar,
  endWar,
  enlist,
  might,
  order,
  recruit,
  review,
  round,
  unitCost,
  unitsOf,
  warTick,
} from '../src/sim/war.ts';
import { deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

let base = '';
beforeAll(() => {
  const { w } = withPlayer(42);
  run(w, 70);
  base = serialize(w);
});
/** Two cities face to face, with bases placed from the start. */
function front(mine: number, theirs: number) {
  const w = deserialize(base),
    a = w.cities[0],
    b = w.cities[1],
    p = w.players[0];
  a.player = p.id;
  p.city = 0;
  a.deputy.active = false;
  // The towns may have started without us.
  w.wars = [];
  for (const u of [...w.units.keys()]) w.units.delete(u);
  for (const c of w.cities) Object.assign(c, { crises: [], truce: 0, allies: [] });
  for (const [c, n] of [
    [a, mine],
    [b, theirs],
  ] as const) {
    c.money = 200000;
    c.crafts.arms = 2200;
    let k = 0;
    for (let y = c.y - 14; y < c.y + 14 && k < 2; y++)
      for (let x = c.x - 14; x < c.x + 14 && k < 2; x++) {
        const f = w.footprint(x, y, 1);
        if (
          f.length === 1 &&
          f.every((i) => w.owner[i] === c.id + 1 && !w.at[i] && !w.road[i] && !w.isWater(i)) &&
          w.roadBeside(x, y, 1) >= 0
        ) {
          const q = w.addBuilding(c.id, 'barracks', x, y, 1);
          q.on = true;
          q.ready = 0;
          k++;
        }
      }
    expect(k).toBe(2);
    for (let i = 0; i < n; i++)
      expect(enlist(w, c, i % 2 ? 'tank' : 'inf', w.of(c.id, 'barracks')[i % 2])).toBeTruthy();
  }
  return { w, a, b, p };
}
const healthy = (w: World) => {
  for (const x of w.agents.values()) {
    if (x.home) expect(w.buildings.get(x.home)?.res).toContain(x.id);
    if (x.job) expect(w.buildings.get(x.job)?.work).toContain(x.id);
  }
  for (const b of w.buildings.values()) for (const id of [...b.res, ...b.work]) expect(w.agents.has(id)).toBe(true);
  for (const c of w.cities) expect(Number.isFinite(c.money)).toBe(true);
};
describe('war', () => {
  it('il faut une base, de l’argent et une armée', () => {
    const w = deserialize(base),
      c = w.cities[0],
      p = w.players[0];
    for (const u of [...w.units.keys()]) w.units.delete(u);
    c.player = p.id;
    expect(apply(w, c, { k: 'war', city: 1, goal: 'land' }, p).ok).toBe(false);
    if (!w.of(0, 'airbase').length) expect(apply(w, c, { k: 'recruit', unit: 'inf' }, p).msg).toBeTruthy();
  });
  it('une armée bien plus forte prend la mairie, sans casser les liens entre habitants', () => {
    const { w, a, b, p } = front(16, 0);
    for (const u of unitsOf(w, 1)) w.units.delete(u.id);
    b.money = 0;
    for (const q of w.of(1, 'barracks')) w.removeBuilding(q);
    expect(apply(w, a, { k: 'war', city: 1, goal: 'tribute' }, p).ok).toBe(true);
    apply(w, a, { k: 'stance', v: 'attack' }, p);
    // Everybody marches and nobody keeps the house: a few volunteers left behind them could take it meanwhile.
    for (const u of unitsOf(w, 1).slice(2)) w.units.delete(u.id);
    let d = 0;
    while (atWar(w, 0) && d++ < 70) run(w, 1);
    // A campaign: a few days, neither an hour nor a season.
    expect(d).toBeGreaterThan(0);
    expect(d).toBeLessThan(8);
    // Foreign powers make war news of their own.
    expect(w.news.some((n) => n.kind === 'war' && n.text.includes(`${a.name} l’emporte`))).toBe(true);
    expect(w.of(1, 'hall')).toHaveLength(1);
    expect(b.truce).toBeGreaterThan(w.day);
    healthy(w);
  });
  it('la guerre suit l’horloge de la ville : autant d’échanges par tick à ×1 qu’à ×16', () => {
    const { w, a, b } = front(6, 6);
    declareWar(w, a, b, 'tribute');
    step(w, { present: () => false });
    expect(w.beat % ROUNDS).toBe(0);
    // Slow: the server plays a few rounds while the tick lasts. Fast: the tick plays them all.
    for (const early of [0, 4, 9]) {
      const from = w.beat;
      for (let n = 0; n < early; n++) round(w);
      step(w, { present: () => false });
      expect(w.beat - from).toBe(ROUNDS);
    }
    // At peace nobody fights, and the count stays right.
    w.wars = [];
    w.units.clear();
    const from = w.beat;
    step(w, { present: () => false });
    expect(w.beat - from).toBe(ROUNDS);
  });
  it('une poignée de volontaires ne prend pas une ville dont l’armée est intacte', () => {
    const { w, a, b } = front(16, 1),
      H = w.of(0, 'hall')[0],
      far = w.of(1, 'hall')[0];
    declareWar(w, b, a, 'tribute');
    // However many the town could call up, four of them went.
    for (const u of unitsOf(w, 1).slice(4)) w.units.delete(u.id);
    const k = w.wars[0],
      s = k.a === 1 ? 0 : 1,
      ring = () => {
        for (const u of unitsOf(w, 0)) Object.assign(u, { x: far.x, y: far.y });
        for (const u of unitsOf(w, 1)) Object.assign(u, { x: H.x + 2, y: H.y + 2 });
        review(w);
      };
    ring();
    expect(k.siege[s]).toBe(0);
    // Once that army has melted away, the same few hold the square.
    for (const u of unitsOf(w, 0).slice(3)) w.units.delete(u.id);
    ring();
    expect(k.siege[s]).toBe(1);
  });
  it('une bombe creuse le sol, casse le mur et les bâtiments, jamais la mairie', () => {
    const { w, b } = front(0, 0),
      t = w.of(1, 'res')[0],
      n = w.buildings.size;
    for (let i = 0; i < 6; i++) boom(w, t.x + 0.5, t.y + 0.5, 2, 60, 0);
    expect(w.buildings.size).toBeLessThan(n);
    const h = w.of(1, 'hall')[0];
    for (let i = 0; i < 10; i++) boom(w, h.x + 1, h.y + 1, 2, 90, 0);
    expect(w.of(1, 'hall')).toHaveLength(1);
    let i = -1;
    for (let q = 0; q < w.height.length; q++)
      if (!w.at[q] && !w.road[q] && w.height[q] > 6) {
        i = q;
        break;
      }
    w.wall[i] = 50;
    const y = w.height[i];
    boom(w, (i % 160) + 0.5, Math.floor(i / 160) + 0.5, 1, 100, 0);
    expect(w.wall[i]).toBe(0);
    for (let k = 0; k < 40; k++) boom(w, (i % 160) + 0.5, Math.floor(i / 160) + 0.5, 1, 100, 0);
    expect(w.height[i]).toBeLessThan(y);
    expect(w.isWater(i)).toBe(false);
    run(w, 2);
    healthy(w);
    expect(b.pop).toBeGreaterThan(0);
  });
  it('la paix rend les terres sauf si elles étaient le but de guerre', () => {
    for (const [goal, keep] of [
      ['land', true],
      ['tribute', false],
    ] as const) {
      const { w, a, b } = front(2, 2);
      declareWar(w, a, b, goal);
      const k = atWar(w, 0)!;
      let i = 0;
      while (w.owner[i] !== 2 || w.at[i]) i++;
      w.owner[i] = 1;
      k.took.push(i, 2, 1);
      endWar(w, k, 0, 'test');
      expect(w.owner[i]).toBe(keep ? 1 : 2);
      expect(apply(w, a, { k: 'war', city: 1, goal: 'land' }, w.players[0]).msg).toContain('Trêve');
    }
  });
  it('mines et sous-marins restent secrets', () => {
    const { w, a, p } = front(1, 1);
    let x = 0,
      y = 0;
    for (y = a.y - 14; y < a.y + 14; y++) {
      for (x = a.x - 14; x < a.x + 14; x++)
        if (w.owner[idx(x, y)] === 1 && !w.at[idx(x, y)] && !w.isWater(idx(x, y))) break;
      if (x < a.x + 14) break;
    }
    expect(apply(w, a, { k: 'minefield', x0: x, y0: y, x1: x, y1: y }, p).ok).toBe(true);
    expect(a.mines).toHaveLength(1);
    w.units.set(9e6, { ...unitsOf(w, 0)[0], id: 9e6, k: 'sub' });
    const other = { ...p, id: 999, city: 1 },
      d = cityDTO(w, a, other, true),
      m = cityDTO(w, a, p, true);
    expect(d.mine).toBeUndefined();
    expect(d.army.sub).toBe(0);
    expect(m.army.sub).toBe(1);
    expect(m.mine!.mines).toHaveLength(1);
    expect(JSON.stringify(d)).not.toContain('"mines"');
  });
  it('murs payants, routes conservées comme portes', () => {
    const { w, a, p } = front(0, 0),
      m = a.money,
      r = apply(w, a, { k: 'wall', x0: a.x - 13, y0: a.y - 13, x1: a.x - 13, y1: a.y - 9 }, p);
    if (r.ok) {
      expect(a.money).toBeLessThan(m);
      for (let i = 0; i < w.wall.length; i++) if (w.wall[i]) expect(w.road[i] || w.at[i]).toBe(0);
    }
    expect(might(w, 0)).toBeGreaterThanOrEqual(0);
    expect(BUILDINGS.bunker.cat).toBe('defense');
  });
  it('la base produit une unité à la fois, et rembourse ce qui n’est pas commencé', () => {
    const { w, a, p } = front(0, 0),
      m = a.money;
    expect(recruit(w, a, 'inf')).toBe('');
    expect(recruit(w, a, 'inf')).toBe('');
    expect(recruit(w, a, 'inf')).toBe('');
    expect(recruit(w, a, 'tank')).toContain('Il faut');
    expect(a.queue).toHaveLength(3);
    expect(a.money).toBe(m - 3 * unitCost(w, a, 'inf'));
    // Three orders shared between two barracks: the third waits its turn.
    expect(apply(w, a, { k: 'unqueue', id: a.queue[2].id }, p).ok).toBe(true);
    expect(a.money).toBe(m - 2 * unitCost(w, a, 'inf'));
    const n = unitsOf(w, 0).length;
    run(w, 2);
    expect(unitsOf(w, 0).length).toBe(n + 2);
    expect(a.queue).toHaveLength(0);
  });
  it('une unité obéit aux ordres : aller, tenir, attaquer une cible', () => {
    const { w, a, b, p } = front(4, 0),
      l = unitsOf(w, 0),
      ids = l.map((u) => u.id),
      H = w.of(0, 'hall')[0];
    expect(apply(w, a, { k: 'order', ids, v: 'move', x: H.x, y: H.y + 3 }, p).ok).toBe(true);
    run(w, 1);
    for (const u of l) expect(Math.hypot(u.x - H.x, u.y - H.y - 3)).toBeLessThan(4);
    // No one crosses into a neighbour's land in peacetime, nor gives orders to somebody else's army.
    expect(apply(w, a, { k: 'order', ids, v: 'move', x: b.x, y: b.y }, p).ok).toBe(false);
    expect(order(w, b, { ids, v: 'hold' })).not.toBe('');
    declareWar(w, a, b, 'tribute');
    for (const u of unitsOf(w, 1)) w.units.delete(u.id);
    // A town without a base or a coin cannot raise another army meanwhile.
    b.money = 0;
    for (const q of w.of(1, 'barracks')) w.removeBuilding(q);
    const t = w.of(1, 'res')[0];
    expect(apply(w, a, { k: 'order', ids, v: 'attack', target: t.id }, p).ok).toBe(true);
    for (let d = 0; d < 20 && w.buildings.has(t.id); d++) run(w, 1);
    expect(w.buildings.has(t.id)).toBe(false);
    expect(w.ruins.some((q) => q.i === t.id)).toBe(true);
    healthy(w);
  });
  it('les défenses tirent tant qu’elles ont du courant', () => {
    const hits = (on: boolean) => {
      const { w, a, b } = front(0, 0);
      declareWar(w, a, b, 'tribute');
      w.units.clear();
      const f = w.of(1, 'barracks')[0],
        t = w.addBuilding(1, 'turret', f.x, f.y, 1);
      t.ready = 0;
      t.on = on;
      const u = enlist(w, a, 'heavy', w.of(0, 'barracks')[0])!;
      u.x = t.x + 3;
      u.y = t.y;
      u.ord = { k: 'hold', x: t.x + 3, y: t.y, fx: 0, fy: 0, dx: 0, dy: 0, foe: 0, target: 0 };
      u.cd = 1e6;
      const hp = u.hp;
      for (let i = 0; i < 40; i++) {
        w.tick++;
        t.on = on;
        warTick(w);
      }
      return hp - u.hp;
    };
    expect(hits(true)).toBeGreaterThan(20);
    expect(hits(false)).toBe(0);
  });
  it('un général apprend de ses guerres sans jamais partir à la dérive', () => {
    const { w, a, b } = front(2, 2),
      was = [...a.general.w];
    declareWar(w, a, b, 'tribute');
    expect(a.general.seed).toBeGreaterThan(0);
    endWar(w, atWar(w, 0)!, 0, 'test');
    expect(a.general.wars).toBe(1);
    expect(a.general.score).toBeGreaterThan(0);
    expect(a.general.w).not.toEqual(was);
    for (const x of [...a.general.w, ...b.general.w]) expect(Math.abs(x)).toBeLessThanOrEqual(6);
    // Same world, same lesson.
    expect(deserialize(serialize(w)).cities[0].general).toEqual(a.general);
  });
});

describe('le sol garde la trace des bombes', () => {
  const field = () => {
    const { w } = withPlayer(42);
    // Open country, dead flat.
    for (let y = 60; y < 100; y++)
      for (let x = 60; x < 100; x++) {
        const i = idx(x, y);
        for (const b of w.at[i] ? [w.buildings.get(w.at[i])!] : []) w.wreck(b);
        w.setRoad(i, 0);
        w.owner[i] = 0;
        w.height[i] = 9;
      }
    return w;
  };
  it('un obus creuse un trou, mille obus n’ouvrent pas un puits', () => {
    const w = field();
    boom(w, 80, 80, 2.4, 90);
    expect(w.height[idx(80, 80)]).toBeLessThan(9);
    expect(w.height[idx(80, 88)]).toBe(9);
    for (let n = 0; n < 60; n++) boom(w, 80 + (n % 5), 80, 2.4, 90);
    expect(Math.min(...w.height.filter((_, i) => i === idx(80, 80) || i === idx(82, 80)))).toBeGreaterThanOrEqual(4);
  });
  it('l’arme atomique ouvre un cratère énorme, avec son rebord', () => {
    const w = field();
    detonate(w, 80, 80, 0);
    const at = (d: number) => w.height[idx(80 + d, 80)];
    expect(at(0)).toBeLessThan(4);
    expect(at(5)).toBeLessThan(9);
    expect(Math.max(at(8), at(9), at(-8), at(-9))).toBeGreaterThan(9);
    expect(at(14)).toBe(9);
  });
});
