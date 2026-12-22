import { BUILDINGS, idx } from '@mandat/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { cityDTO } from '../src/dto.ts';
import { apply } from '../src/sim/commands.ts';
import { atWar, boom, declareWar, endWar, might, recruit, unitsOf } from '../src/sim/war.ts';
import { deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

let base = '';
beforeAll(() => {
  const { w } = withPlayer(42);
  run(w, 70);
  base = serialize(w);
}, 60000);
/** Two cities face to face, with bases placed from the start. */
function front(mine: number, theirs: number) {
  const w = deserialize(base),
    a = w.cities[0],
    b = w.cities[1],
    p = w.players[0];
  a.player = p.id;
  p.city = 0;
  a.deputy.active = false;
  for (const c of w.cities) c.crises = [];
  for (const [c, n] of [
    [a, mine],
    [b, theirs],
  ] as const) {
    c.money = 200000;
    let k = 0;
    for (let y = c.y - 14; y < c.y + 14 && k < 2; y++)
      for (let x = c.x - 14; x < c.x + 14 && k < 2; x++) {
        const f = w.footprint(x, y, 2);
        if (
          f.length === 4 &&
          f.every((i) => w.owner[i] === c.id + 1 && !w.at[i] && !w.road[i] && !w.isWater(i)) &&
          w.roadBeside(x, y, 2) >= 0
        ) {
          w.addBuilding(c.id, 'barracks', x, y).on = true;
          k++;
        }
      }
    expect(k).toBe(2);
    for (let i = 0; i < n; i++) expect(recruit(w, c, i % 2 ? 'tank' : 'inf') === '').toBe(true);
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
    if (!w.of(0, 'airbase').length) expect(apply(w, c, { k: 'recruit', unit: 'air' }, p).msg).toContain('Il faut');
  });
  it('une armée bien plus forte prend la mairie, sans casser les liens entre habitants', () => {
    const { w, a, b, p } = front(16, 0);
    for (const u of unitsOf(w, 1)) w.units.delete(u.id);
    b.money = 0;
    for (const q of w.of(1, 'barracks')) w.removeBuilding(q);
    expect(apply(w, a, { k: 'war', city: 1, goal: 'tribute' }, p).ok).toBe(true);
    apply(w, a, { k: 'stance', v: 'attack' }, p);
    let d = 0;
    while (atWar(w, 0) && d++ < 70) run(w, 1);
    expect(d).toBeGreaterThan(3);
    expect(d).toBeLessThan(65);
    expect(w.news.filter((n) => n.kind === 'war').at(-1)?.text).toContain(`${a.name} l’emporte`);
    expect(w.of(1, 'hall')).toHaveLength(1);
    expect(b.truce).toBeGreaterThan(w.day);
    healthy(w);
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
});
