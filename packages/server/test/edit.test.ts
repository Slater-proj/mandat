import { BUILDINGS, COST, cx, cy, idx, MAP, NETS, SUPPLY, WATER } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { supplyLayer, utilities } from '../src/sim/city.ts';
import { apply } from '../src/sim/commands.ts';
import { godApply } from '../src/sim/god.ts';
import { storm } from '../src/sim/hazards.ts';
import { serialize, type World } from '../src/sim/world.ts';
import { run, same, withPlayer } from './helpers.ts';

/** A town with money, and everything it builds ready at once. */
const rich = () => {
  const s = withPlayer(42);
  s.c.money = 1e6;
  return s;
};
const ready = (w: World) => {
  for (const b of w.buildings.values()) b.ready = 0;
  utilities(w);
};
/** Flat dry land without anything on it, `n` cells wide, owned by the player. */
const field = (w: World, n: number) => {
  for (let y = 4; y < MAP - n - 4; y++)
    for (let x = 4; x < MAP - n - 4; x++) {
      const f = w.footprint(x, y, n);
      if (f.every((i) => w.owner[i] === 1 && !w.at[i] && !w.road[i] && !w.isWater(i)))
        return { x: x + (n >> 1), y: y + (n >> 1) };
    }
  throw new Error('no field');
};

describe('réseaux', () => {
  it('une route neuve apporte courant, eau et gaz, et les remporte', () => {
    const { w, c, p } = rich(),
      f = field(w, 7),
      at = { x0: f.x, y0: f.y, x1: f.x + 2, y1: f.y };
    apply(w, c, { k: 'road', level: 1, ...at }, p);
    expect(w.net[idx(f.x, f.y)]).toBe(7);
    apply(w, c, { k: 'bulldoze', ...at }, p);
    expect(w.net[idx(f.x, f.y)]).toBe(0);
  });
  it('couper le câble sous la rue éteint le quartier, le reposer le rallume', () => {
    const { w, c, p } = rich(),
      y = c.y - 1;
    // A street to the west, a plant on one side, a police station on the other end.
    apply(w, c, { k: 'road', level: 1, x0: c.x, y0: c.y, x1: c.x - 9, y1: c.y }, p);
    const x = c.x - 9;
    expect(apply(w, c, { k: 'build', type: 'wind', x: c.x - 1, y }, p).msg).toMatch(/chantier/);
    apply(w, c, { k: 'build', type: 'wind', x: c.x - 2, y }, p);
    apply(w, c, { k: 'build', type: 'water', x: c.x - 3, y }, p);
    expect(apply(w, c, { k: 'build', type: 'clinic', x, y }, p).ok).toBe(true);
    ready(w);
    const b = w.buildings.get(w.at[idx(x, y)])!;
    expect(b.why).toBe('');
    const gap = { x0: c.x - 6, y0: c.y, x1: c.x - 6, y1: c.y };
    expect(apply(w, c, { k: 'net', net: 'power', on: false, ...gap }, p).ok).toBe(true);
    utilities(w);
    expect(b.why).toBe('Pas d’électricité');
    // The road is still there, and so are the other pipes.
    expect(w.road[idx(gap.x0, gap.y0)]).toBe(1);
    expect(w.net[idx(gap.x0, gap.y0)]).toBe(NETS.water.bit | NETS.gas.bit);
    apply(w, c, { k: 'net', net: 'power', on: true, ...gap }, p);
    utilities(w);
    expect(b.why).toBe('');
    // Without current, the pump stops and taps run dry too.
    apply(w, c, { k: 'net', net: 'power', on: false, x0: c.x - 3, y0: c.y, x1: c.x - 1, y1: c.y }, p);
    utilities(w);
    expect(c.water[0]).toBe(0);
  });
  it('une éolienne peut vivre loin des rues au bout d’une ligne, pas sans elle', () => {
    const { w, c, p } = rich(),
      f = field(w, 7),
      cmd = { k: 'build', type: 'wind', x: f.x, y: f.y } as const;
    expect(apply(w, c, cmd, p).msg).toMatch(/ligne électrique/);
    expect(apply(w, c, { k: 'build', type: 'school', x: f.x, y: f.y }, p).msg).toMatch(/route/);
    apply(w, c, { k: 'net', net: 'power', on: true, x0: f.x + 1, y0: f.y, x1: c.x, y1: c.y }, p);
    expect(apply(w, c, cmd, p).ok).toBe(true);
    ready(w);
    const b = w.buildings.get(w.at[idx(f.x, f.y)])!;
    expect(b.why).toBe('');
    // Nobody can commute there.
    expect(w.jobsOf(b)).toBe(0);
    expect(w.grid.tap(b, 'power')).toBe(w.grid.of('power')[idx(c.x, c.y)]);
  });
  it('une tempête finit par coucher un pylône, jamais un câble enterré', () => {
    const { w, c, p } = rich();
    apply(w, c, { k: 'net', net: 'power', on: true, x0: c.x - 12, y0: c.y - 12, x1: c.x + 12, y1: c.y + 12 }, p);
    const count = () => w.net.filter((n, i) => n & 1 && !w.road[i]).length,
      buried = () => w.net.filter((n, i) => n & 1 && w.road[i]).length,
      [a, b] = [count(), buried()];
    w.opts.quakes = 1;
    for (let k = 0; k < 60; k++) storm(w);
    expect(count()).toBeLessThan(a);
    expect(buried()).toBe(b);
  });
});

describe('édition des voies', () => {
  it('rétrécit une avenue en rue sans poser de route ailleurs', () => {
    const { w, c, p } = rich(),
      f = field(w, 7),
      at = { x0: f.x - 1, y0: f.y, x1: f.x + 1, y1: f.y };
    apply(w, c, { k: 'road', level: 2, ...at }, p);
    expect(apply(w, c, { k: 'road', level: 1, ...at }, p).ok).toBe(false);
    apply(w, c, { k: 'road', level: 1, swap: true, ...at, x1: f.x + 3 }, p);
    expect([0, 1, 2, 3].map((k) => w.road[idx(f.x - 1 + k, f.y)])).toEqual([1, 1, 1, 0]);
  });
  it('le bulldozer ciblé ne prend que ce qu’on lui demande', () => {
    const { w, c, p } = rich(),
      f = field(w, 7),
      i = idx(f.x, f.y),
      at = { x0: f.x, y0: f.y, x1: f.x, y1: f.y };
    apply(w, c, { k: 'road', level: 1, ...at }, p);
    apply(w, c, { k: 'rail', ...at }, p);
    apply(w, c, { k: 'bulldoze', only: 'rail', ...at }, p);
    expect([w.road[i], w.rail[i], w.net[i]]).toEqual([1, 0, 7]);
    apply(w, c, { k: 'bulldoze', only: 'road', ...at }, p);
    // Whatever ran under the street goes with it: no pylon appears in its place.
    expect([w.road[i], w.net[i]]).toEqual([0, 0]);
    w.setNet(i, 7);
    apply(w, c, { k: 'bulldoze', only: 'net', ...at }, p);
    expect(w.net[i]).toBe(0);
    expect(apply(w, c, { k: 'bulldoze', only: 'net', ...at }, p).ok).toBe(false);
  });
});

describe('terrassement', () => {
  /** Steepest step between neighbours that both moved. */
  const steep = (w: World, before: Uint8Array) => {
    let m = 0;
    for (let i = 0; i < before.length - MAP; i++)
      for (const j of [i + 1, i + MAP])
        if (cx(j) >= cx(i) && w.height[i] > before[i] && w.height[j] > before[j])
          m = Math.max(m, Math.abs(w.height[i] - w.height[j]));
    return m;
  };
  it('élever sans relâche donne une montagne aux pentes naturelles', () => {
    const { w, c, p } = rich(),
      f = field(w, 9),
      old = w.height.slice(),
      cmd = { k: 'brush', mode: 'raise', x: f.x, y: f.y, size: 4, force: 1, stroke: 5 } as const;
    c.money = 1e8;
    for (let k = 0; k < 8; k++) expect(apply(w, c, cmd, p).ok).toBe(true);
    expect(w.height[idx(f.x, f.y)]).toBe(old[idx(f.x, f.y)] + 8);
    expect(steep(w, old)).toBeLessThanOrEqual(2);
    // The base spreads beyond the brush.
    expect(w.height.filter((h, i) => h > old[i]).length).toBeGreaterThan(60);
  });
  it('une colline, une montagne et un lac ont l’allure attendue', () => {
    const { w, c, p } = rich();
    w.divine = true;
    const peak = (mode: 'hill' | 'mountain') => {
      const old = w.height.slice(),
        i = idx(c.x + 14, c.y + 14);
      apply(w, c, { k: 'brush', mode, x: cx(i), y: cy(i), size: 8, force: 2 }, p);
      const gain = Math.max(...w.height.map((h, k) => h - old[k]).filter((v) => v < 100));
      apply(w, c, { k: 'undo' }, p);
      expect([...w.height]).toEqual([...old]);
      return gain;
    };
    expect(peak('mountain')).toBeGreaterThan(peak('hill') + 3);
    const x = c.x + 14,
      y = c.y + 14;
    apply(w, c, { k: 'brush', mode: 'lake', x, y, size: 6, force: 2 }, p);
    expect(w.height[idx(x, y)]).toBeLessThan(WATER);
    expect(w.tree[idx(x, y)]).toBe(0);
  });
  it('ne touche ni aux bâtiments ni aux terres des autres, et fait payer la terre', () => {
    const { w, c, p } = rich(),
      hall = w.of(0, 'hall')[0],
      base = w.height[idx(hall.x, hall.y)];
    apply(w, c, { k: 'brush', mode: 'lower', x: c.x - 3, y: c.y, size: 6, force: 2 }, p);
    expect(w.height[idx(hall.x, hall.y)]).toBe(base);
    expect(c.soil).toBeGreaterThan(0);
    const o = w.cities[1];
    expect(apply(w, c, { k: 'brush', mode: 'raise', x: o.x, y: o.y, size: 3, force: 1 }, p).ok).toBe(false);
    // Earth from the spoil heap makes a fill cheaper than earth bought elsewhere.
    const fill = { k: 'brush', mode: 'raise', x: c.x - 3, y: c.y, size: 2, force: 1 } as const,
      cheap = apply(w, c, fill, p).cost;
    apply(w, c, { k: 'undo' }, p);
    c.soil = 0;
    expect(apply(w, c, fill, p).cost).toBeGreaterThan(cheap);
  });
  it('un dieu sculpte partout', () => {
    const { w, c, p } = rich(),
      i = w.owner.findIndex((o, k) => !o && !w.isWater(k) && cx(k) > 10 && cy(k) > 10),
      h = w.height[i];
    expect(godApply(w, c, { k: 'brush', mode: 'raise', x: cx(i), y: cy(i), size: 2, force: 3 }, p).ok).toBe(true);
    expect(w.height[i]).toBe(h + 3);
    expect(w.owner[i]).toBe(0);
  });
});

describe('annuler et rétablir', () => {
  it('un trait complet se reprend d’un coup, argent compris, et revient à l’identique', () => {
    const { w, c, p } = rich(),
      f = field(w, 7),
      before = serialize(w),
      money = c.money;
    for (let k = 0; k < 4; k++)
      apply(w, c, { k: 'brush', mode: 'raise', x: f.x + k, y: f.y, size: 3, force: 1, stroke: 9 }, p);
    const after = w.height.slice(),
      left = c.money;
    expect(left).toBeLessThan(money);
    expect(apply(w, c, { k: 'undo' }, p).ok).toBe(true);
    same(serialize(w), before);
    expect(apply(w, c, { k: 'undo' }, p).msg).toBe('Rien à annuler');
    apply(w, c, { k: 'redo' }, p);
    expect([...w.height]).toEqual([...after]);
    expect(c.money).toBe(left);
  });
  it('ne défait pas ce qui a été bâti depuis, ni des travaux anciens', () => {
    const { w, c, p } = rich(),
      f = field(w, 7);
    apply(w, c, { k: 'road', level: 1, x0: f.x - 2, y0: f.y, x1: f.x + 2, y1: f.y }, p);
    w.tick += 1000;
    expect(apply(w, c, { k: 'undo' }, p).msg).toMatch(/Trop tard/);
    expect(w.road[idx(f.x, f.y)]).toBe(1);
  });
  it('ne rembourse que ce qui est vraiment défait', () => {
    const { w, c, p } = rich(),
      f = field(w, 7),
      { money } = c;
    apply(w, c, { k: 'road', level: 1, x0: f.x - 2, y0: f.y, x1: f.x + 2, y1: f.y }, p);
    const paid = money - c.money;
    // Someone widens all of the street but its last cell.
    for (let x = f.x - 2; x < f.x + 2; x++) w.setRoad(idx(x, f.y), 2);
    expect(apply(w, c, { k: 'undo' }, p).ok).toBe(true);
    expect(w.road[idx(f.x + 2, f.y)]).toBe(0);
    expect(c.money).toBeLessThan(money - paid / 3);
    apply(w, c, { k: 'redo' }, p);
    expect(c.money).toBe(money - paid);
  });
  it('un miracle ne se fait pas rembourser à la mairie', () => {
    const { w, c, p } = rich(),
      f = field(w, 7),
      { money, soil } = c;
    godApply(w, c, { k: 'brush', mode: 'lower', x: f.x, y: f.y, size: 3, force: 3 }, p);
    expect(c.soil).toBe(soil);
    expect(apply(w, c, { k: 'undo' }, p).ok).toBe(true);
    expect(c.money).toBe(money);
  });
  it('un ancien maire ne défait plus rien dans la ville qu’il a quittée', () => {
    const { w, c, p } = rich(),
      f = field(w, 7);
    apply(w, c, { k: 'road', level: 1, x0: f.x - 2, y0: f.y, x1: f.x + 2, y1: f.y }, p);
    const left = c.money;
    expect(apply(w, w.cities[1], { k: 'undo' }, p).ok).toBe(false);
    expect(w.road[idx(f.x, f.y)]).toBe(1);
    expect(c.money).toBe(left);
  });
  it('les mairies voisines réparent leurs câbles', () => {
    const { w } = rich();
    for (let i = 0; i < w.net.length; i++) if (w.owner[i] === 2 && w.road[i]) w.setNet(i, 6);
    w.cities[1].money = 50000;
    utilities(w);
    const off = () => w.of(1, 'water').filter((b) => b.why === NETS.power.gone).length;
    expect(off()).toBeGreaterThan(0);
    run(w, 5);
    expect(off()).toBe(0);
  });
});

describe('terrain acheté en bâtissant', () => {
  /** Free cells just past the border, in a straight line from the hall. */
  const past = (w: World, c: { x: number; y: number }) => {
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      for (let d = 8; d < 40; d++) {
        const [x, y] = [c.x + dx * d, c.y + dy * d],
          l = [0, 1, 2].map((k) => idx(x + dx * k, y + dy * k));
        if (w.owner[l[0]] === 1) continue;
        if (l.some((i) => w.owner[i] || w.isWater(i) || w.road[i] || w.at[i])) break;
        return { x, y, dx, dy, l };
      }
    throw new Error('no free border');
  };
  const rect = (q: ReturnType<typeof past>, from = 0) => {
    const [a, b] = [q.x + q.dx * from, q.y + q.dy * from],
      [e, f] = [q.x + q.dx * 2, q.y + q.dy * 2];
    return { x0: Math.min(a, e), y0: Math.min(b, f), x1: Math.max(a, e), y1: Math.max(b, f) };
  };
  it('zoner au bord de la ville achète la terre libre, et annuler la rend avec son prix', () => {
    const { w, c, p } = rich(),
      q = past(w, c),
      money = c.money;
    expect(apply(w, c, { k: 'zone', zone: 1, ...rect(q) }, p).ok).toBe(false);
    expect(apply(w, c, { k: 'zone', zone: 1, buy: true, ...rect(q) }, p).ok).toBe(true);
    for (const i of q.l) expect([w.owner[i], w.zone[i]]).toEqual([c.id + 1, 1]);
    expect(money - c.money).toBe(3 * (COST.annex + COST.zone));
    expect(apply(w, c, { k: 'undo' }, p).ok).toBe(true);
    for (const i of q.l) expect([w.owner[i], w.zone[i]]).toEqual([0, 0]);
    expect(c.money).toBe(money);
  });
  it('une terre qui ne touche pas la ville reste libre', () => {
    const { w, c, p } = rich(),
      q = past(w, c);
    expect(apply(w, c, { k: 'zone', zone: 1, buy: true, ...rect(q, 1) }, p).ok).toBe(false);
    expect(w.owner[q.l[1]]).toBe(0);
  });
});

describe('carte des réseaux', () => {
  it('distingue le bâtiment servi, celui qui manque et celui que rien ne relie', () => {
    const { w, c } = rich(),
      f = field(w, 5),
      home = w.addBuilding(c.id, 'clinic', f.x, f.y - 1);
    apply(w, c, { k: 'road', level: 1, x0: f.x - 1, y0: f.y, x1: f.x + 1, y1: f.y });
    w.addBuilding(c.id, 'wind', f.x + 1, f.y - 1);
    ready(w);
    const at = w.cellOf(home);
    expect(supplyLayer(w, 'power')[at]).toBe(SUPPLY.served);
    for (const b of w.buildings.values()) if (BUILDINGS[b.type].power > 0) b.shut = true;
    utilities(w);
    expect(supplyLayer(w, 'power')[at]).toBe(SUPPLY.apart);
    expect(supplyLayer(w, 'power')[home.road]).toBe(SUPPLY.dry);
  });
});
