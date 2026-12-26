import {
  BUILDABLE,
  BUILDINGS,
  CRAFT_IDS,
  CRAFT_XP,
  craftLevel,
  cx,
  cy,
  fameFor,
  idx,
  LANDSCAPES,
  NEEDS,
  PATHS,
  type PathId,
  PRACTICE,
  pathOf,
  TALENT_IDS,
  TICKS_PER_DAY,
  TREELINE,
  UNIT_KINDS,
  UNIT_NEEDS,
  WATER,
} from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { cityDTO } from '../src/dto.ts';
import { apply } from '../src/sim/commands.ts';
import { careerDaily, craftAct, craftsDaily, learn, lockOf, plansFor, priceHere, unitLock } from '../src/sim/crafts.ts';
import { createWorld } from '../src/sim/engine.ts';
import { generateTerrain } from '../src/sim/geography.ts';
import { progressDaily } from '../src/sim/progress.ts';
import { Rng } from '../src/sim/rng.ts';
import { derelictDaily } from '../src/sim/works.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

const grown = withPlayer(42);
run(grown.w, 60);
const saved = serialize(grown.w);
const town = () => {
  const w = deserialize(saved),
    c = w.cities[0],
    p = w.players[0];
  c.money = 1e6;
  c.deputy.active = false;
  return { w, c, p };
};

describe('savoir-faire', () => {
  it('chaque porte a une clé : ce qui se débloque s’apprend dans des bâtiments déjà ouverts', () => {
    for (const k of CRAFT_IDS) {
      const free = BUILDABLE.concat(['com', 'ind', 'hall']).filter((t) => PRACTICE[t] === k && !NEEDS[t]);
      expect(free.length, k).toBeGreaterThan(0);
      // No level is an empty box in the first half of the tree.
      expect(Object.values(NEEDS).some((n) => n[0] === k)).toBe(true);
    }
    for (const [t, n] of Object.entries(NEEDS)) {
      expect(BUILDINGS[t as keyof typeof NEEDS], t).toBeTruthy();
      expect(n[1]).toBeLessThanOrEqual(CRAFT_XP.length);
    }
    for (const u of Object.keys(UNIT_NEEDS)) expect(UNIT_KINDS).toContain(u);
  });
  it('un village ne bâtit pas d’hôpital avant d’avoir appris à soigner', () => {
    const { w, c } = town();
    c.crafts.care = 0;
    expect(apply(w, c, { k: 'build', type: 'hospital', x: c.x, y: c.y }).msg).not.toBe('');
    expect(lockOf(w, c, 'hospital')).toContain('Soin');
    expect(lockOf(w, c, 'clinic')).toBe('');
    learn(w, c, 'care', CRAFT_XP[1]);
    expect(lockOf(w, c, 'hospital')).toBe('');
    w.opts.progress = 0;
    c.crafts.care = 0;
    expect(lockOf(w, c, 'hospital')).toBe('');
    expect(unitLock(w, c, 'sub')).toBe('');
  });
  it('les habitants apprennent en travaillant, et la priorité compte double', () => {
    const { w, c } = town();
    c.focus = '';
    craftsDaily(w, c);
    const slow = c.gains.trade;
    expect(slow).toBeGreaterThan(0);
    c.focus = 'trade';
    craftsDaily(w, c);
    expect(c.gains.trade).toBeGreaterThan(slow * 1.8);
  });
  it('des plans achetés font gagner exactement un niveau, moins cher chez une amie', () => {
    const { w, c } = town(),
      o = w.cities[1];
    // No other city may already be teaching: one friend is enough for the lower price.
    for (const q of w.cities) q.crafts.order = 0;
    const full = plansFor(w, c, 'order');
    o.crafts.order = 500;
    c.relations[o.id] = 80;
    const price = plansFor(w, c, 'order'),
      m = c.money,
      his = o.money;
    expect(price).toBeLessThan(full);
    expect(craftAct(w, c, { do: 'buy', id: 'order' }).ok).toBe(true);
    expect(craftLevel(c.crafts.order)).toBe(1);
    expect(c.money).toBe(m - price);
    expect(o.money).toBe(his + price / 2);
    c.money = 0;
    expect(craftAct(w, c, { do: 'buy', id: 'order' }).ok).toBe(false);
  });
  it('le meilleur devient maître ; débauché, il emmène sa famille, son savoir et la rancune des autres', () => {
    const { w, c } = town(),
      o = w.cities.find((q) => q !== c && q.pop > 30)!;
    c.relations = c.relations.map(() => 50);
    o.crafts.trade = 1000;
    craftsDaily(w, o);
    const id = o.masters.trade!,
      a = w.agents.get(id)!;
    expect(a.city).toBe(o.id);
    c.crafts.trade = 100;
    const free = w.of(c.id, 'res')[0];
    for (const r of [...free.res]) if (free.res.length) apply(w, c, { k: 'tax', ...c.taxes }) && r;
    const before = c.relations[o.id],
      r = craftAct(w, c, { do: 'poach', id: 'trade', city: o.id });
    if (!r.ok) expect(r.msg).toContain('logement');
    else {
      expect(a.city).toBe(c.id);
      expect(o.masters.trade).toBeUndefined();
      expect(c.crafts.trade).toBeGreaterThan(300);
      expect(c.relations[o.id]).toBeLessThan(before);
      expect(craftAct(w, c, { do: 'poach', id: 'trade', city: o.id }).ok).toBe(false);
    }
  });
  it('un maître parti sans élève emporte une part du savoir, jamais un niveau', () => {
    const { w, c } = town();
    c.crafts.arms = 130;
    c.masters.arms = 999999;
    for (const u of [...w.units.values()]) if (u.city === c.id) w.units.delete(u.id);
    for (const b of w.buildings.values()) if (b.city === c.id && PRACTICE[b.type] === 'arms') b.work = [];
    craftsDaily(w, c);
    expect(c.crafts.arms).toBeLessThan(130);
    expect(craftLevel(c.crafts.arms)).toBe(2);
  });
  it('la caisse et les prix d’une autre ville restent secrets', () => {
    const { w, c, p } = town();
    expect(cityDTO(w, c, p, false).mine?.plans.build[0]).toBeGreaterThan(0);
    expect(cityDTO(w, w.cities[1], p, false).mine).toBeUndefined();
  });
});
describe('talents', () => {
  it('la renommée donne des points, une voie se suit dans l’ordre', () => {
    const { w, c, p } = town();
    p.fame = 0;
    p.talents = [];
    expect(apply(w, c, { k: 'talent', id: 'frugal' }, p).ok).toBe(false);
    p.fame = fameFor(2);
    expect(apply(w, c, { k: 'talent', id: 'swift' }, p).ok).toBe(false);
    const before = priceHere(w, c, 'clinic');
    expect(apply(w, c, { k: 'talent', id: 'frugal' }, p).ok).toBe(true);
    expect(priceHere(w, c, 'clinic')).toBeLessThan(before);
    expect(apply(w, c, { k: 'talent', id: 'swift' }, p).ok).toBe(true);
    expect(apply(w, c, { k: 'talent', id: 'works' }, p).ok).toBe(false);
    expect(TALENT_IDS).toHaveLength(Object.keys(PATHS).flatMap((k) => pathOf(k as PathId)).length);
  });
  it('une ville qui grandit et qui vous aime fait votre renommée', () => {
    const { w, c, p } = town();
    p.fame = 0;
    p.crowd = 0;
    c.pop = 250;
    c.trust = 80;
    careerDaily(w);
    expect(p.fame).toBeGreaterThanOrEqual(52);
    const once = p.fame;
    careerDaily(w);
    expect(p.fame - once).toBeLessThan(5);
  });
});
describe('apprendre de ses lois', () => {
  it('une ordonnance suivie d’un mieux-être est retenue, et les amies en profitent', () => {
    const { w, c } = town(),
      o = w.cities[1];
    c.trial = null;
    c.pop = 200;
    c.policies = [];
    c.council = [];
    o.relations[c.id] = 90;
    delete o.lessons['p:recycling'];
    delete c.lessons['p:recycling'];
    expect(apply(w, c, { k: 'policy', id: 'recycling', on: true }).ok).toBe(true);
    expect(c.trial!.t).toBe('p:recycling');
    c.mood = c.trust = 95;
    w.tick += 8 * TICKS_PER_DAY;
    progressDaily(w, c);
    expect(c.lessons['p:recycling']).toBeGreaterThan(1);
    if (o.founded) expect(o.lessons['p:recycling']).toBeGreaterThan(1);
  });
});
describe('la nature reprend ses droits', () => {
  it('des ruines oubliées se couvrent de plantes, puis deviennent un bois', () => {
    const w = createWorld(7);
    let x = 0,
      y = 0;
    for (let i = 0; i < w.height.length && !x; i++)
      if (w.height[i] >= WATER && !w.owner[i] && !w.at[i] && !w.road[i] && !w.rail[i] && i % 160 > 5) {
        x = i % 160;
        y = (i / 160) | 0;
      }
    const b = w.addBuilding(0, 'res', x, y, 1);
    w.wreck(b);
    expect(w.ruins).toHaveLength(1);
    let last = 0;
    for (let d = 0; d < 400 && w.ruins.length; d++) {
      w.tick += TICKS_PER_DAY;
      derelictDaily(w);
      const q = w.ruins[0];
      if (q) {
        expect(q.w).toBeGreaterThanOrEqual(last);
        last = q.w;
      }
    }
    expect(last).toBeGreaterThan(80);
    expect(w.ruins).toHaveLength(0);
    expect(w.rubble[idx(x, y)]).toBe(0);
    expect(w.flora[idx(x, y)]).toBeGreaterThan(0);
  });
});
describe('génération du monde', () => {
  it('six paysages différents, tous jouables', () => {
    const wet = new Set<number>();
    for (const [n, kind] of LANDSCAPES.entries())
      for (const seed of [n + 1, n + 50]) {
        const t = generateTerrain(new Rng(seed), kind),
          sea = t.height.reduce((s, h) => s + (h < WATER ? 1 : 0), 0) / t.height.length;
        wet.add(Math.round(sea * 1000));
        expect(sea, kind).toBeGreaterThan(0.01);
        expect(sea, kind).toBeLessThan(0.4);
        for (const s of t.sites) {
          let dry = 0,
            near = 99;
          for (let y = 0; y < 160; y++)
            for (let x = 0; x < 160; x++) {
              const d = Math.hypot(x - s.x, y - s.y),
                water = t.height[idx(x, y)] < WATER;
              if (d < 11 && !water) dry++;
              if (water) near = Math.min(near, d);
            }
          // Room for the first streets, and a river or a pond within reach.
          expect(dry, `${kind} ${seed}`).toBeGreaterThan(340);
          expect(near, `${kind} ${seed}`).toBeLessThan(36);
        }
      }
    expect(wet.size).toBeGreaterThan(8);
  });
  it('l’eau naît en altitude et rejoint la mer, la forêt et les minerais suivent le terrain', () => {
    for (const [n, kind] of LANDSCAPES.entries()) {
      const { height, tree, places } = generateTerrain(new Rng(300 + n), kind),
        share = (ok: (h: number) => boolean) => height.reduce((s, h) => s + (ok(h) ? 1 : 0), 0) / height.length;
      // Real mountains and a real sea, and still most of the map to live on.
      expect(Math.max(...height), kind).toBeGreaterThan(19);
      expect(
        share((h) => h < WATER),
        kind,
      ).toBeGreaterThan(0.12);
      expect(
        share((h) => h >= WATER && h < 12),
        kind,
      ).toBeGreaterThan(0.5);
      expect(tree.some((t, i) => t && height[i] > TREELINE)).toBe(false);
      // Every drop of running water can reach the edge of the map through the sea.
      const wet = new Uint8Array(height.length),
        q: number[] = [];
      height.forEach((h, i) => {
        if (h < WATER && !(cx(i) % 159 && cy(i) % 159)) {
          wet[i] = 1;
          q.push(i);
        }
      });
      for (let a = 0; a < q.length; a++)
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const x = cx(q[a]) + dx,
            y = cy(q[a]) + dy;
          if (x < 0 || y < 0 || x > 159 || y > 159 || wet[idx(x, y)] || height[idx(x, y)] >= WATER) continue;
          wet[idx(x, y)] = 1;
          q.push(idx(x, y));
        }
      const rivers = places.filter((p) => p.k === 'river');
      expect(rivers.length, kind).toBeGreaterThan(1);
      const streams: number[][] = [];
      const reach = (x: number, y: number, first: boolean) => {
        // High up, a stream may also meet another that was there first.
        if (streams.some(([a, b]) => Math.hypot(a - x, b - y) < 0.01)) return true;
        for (let b = -3; b <= 3; b++)
          for (let a = -3; a <= 3; a++) {
            const i = idx(Math.round(x) + a, Math.round(y) + b);
            // The main river finds the sea; a lake among the hills may keep the water of the others.
            if (first ? wet[i] : height[i] < WATER) return true;
          }
        return false;
      };
      for (const [n, { line }] of rivers.entries()) {
        if (!line) continue;
        const alt = (k: number) => height[idx(Math.round(line[k]), Math.round(line[k + 1]))];
        expect(alt(0), kind).toBeGreaterThan(alt(line.length - 2));
        expect(reach(line[line.length - 2], line[line.length - 1], !n), `${kind} ${line}`).toBe(true);
        for (let k = 0; k < line.length; k += 2) streams.push([line[k], line[k + 1]]);
      }
    }
    const w = createWorld(12),
      mean = (l: number[]) => l.reduce((s, v) => s + v, 0) / l.length,
      at = (k: string[]) => mean(w.veins.filter((v) => !v.sea && k.includes(v.k)).map((v) => w.height[idx(v.x, v.y)]));
    expect(at(['gold', 'copper', 'cobalt'])).toBeGreaterThan(at(['oil', 'gas']) + 2);
  });
  it('des sources de partout se rejoignent, et de vrais sommets dominent la chaîne', () => {
    for (const seed of [42, 7, 3]) {
      const { height, places } = generateTerrain(new Rng(seed), 'alps'),
        brooks = places.filter((p) => p.k === 'brook'),
        others = (q: (typeof places)[number]) => places.filter((p) => p !== q && p.line).map((p) => p.line!);
      expect(brooks.length, `${seed}`).toBeGreaterThan(8);
      let met = 0;
      for (const b of brooks) {
        if (!b.line) continue;
        const [x, y] = b.line.slice(-2),
          joins = others(b).some((l) => l.some((v, k) => !(k % 2) && Math.hypot(v - x, l[k + 1] - y) < 0.01));
        let wet = false;
        for (let v = -2; v <= 2; v++)
          for (let u = -2; u <= 2; u++) wet ||= height[idx(Math.round(x) + u, Math.round(y) + v)] < WATER;
        expect(joins || wet, `${seed} ${b.x},${b.y}`).toBe(true);
        if (joins) met++;
      }
      expect(met, `${seed}`).toBeGreaterThan(4);
      // Walls, not hills: a summit falls by more than a step a cell on its steepest side.
      const top = height.indexOf(Math.max(...height)),
        drop = [-6, 6, -6 * 160, 6 * 160].map((d) => height[top] - (height[top + d] ?? height[top]));
      expect(height[top]).toBeGreaterThan(30);
      expect(Math.max(...drop)).toBeGreaterThan(8);
    }
  });
  it('la même graine donne le même monde', () => {
    const [a, b] = [1, 2].map(() => generateTerrain(new Rng(9)));
    expect(a.kind).toBe(b.kind);
    expect(Buffer.from(a.height).equals(Buffer.from(b.height))).toBe(true);
  });
});
