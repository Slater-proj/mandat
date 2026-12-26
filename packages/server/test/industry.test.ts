import { BUILDINGS, CELLS, cy, idx, LEASE, MAP, RECIPES, SURVEY, TICKS_PER_DAY, VEINS, WATER } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { absorb } from '../src/sim/ages.ts';
import { apply } from '../src/sim/commands.ts';
import { landDaily, sealedCell, shareOf } from '../src/sim/concrete.ts';
import { cutOff, dig, freight, marketDaily, sellAbroad, signContract, surplus, transform } from '../src/sim/economy.ts';
import { createWorld } from '../src/sim/engine.ts';
import { type Deposit, extract, knowsVein, seedVeins, veinAt, veinUnder } from '../src/sim/minerals.ts';
import { makeAgent, setJob } from '../src/sim/people.ts';
import { recruit, unitCost } from '../src/sim/war.ts';
import { type City, deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

/** A flat, owned field next to the town hall, with streets around it and a deposit in the middle. */
function site(w: World, c: City, k: Deposit['k'], n: number) {
  const x = c.x - 22,
    y = c.y - 2;
  for (let b = -2; b <= n + 2; b++)
    for (let a = -2; a <= n + 2; a++) {
      const i = idx(x + a, y + b);
      w.height[i] = 5;
      w.owner[i] = c.id + 1;
      w.tree[i] = 0;
    }
  apply(w, c, { k: 'road', level: 1, x0: x - 1, y0: y - 1, x1: x + n, y1: y - 1 });
  w.veins = [{ id: 1, k, x: x + (n >> 1), y: y + (n >> 1), r: 3, size: 10000, left: 10000, sea: false, known: 0 }];
  return { x, y, v: w.veins[0] };
}
/** Puts a finished plant with a full crew on the map. */
function plant(w: World, c: City, t: keyof typeof BUILDINGS, x: number, y: number, crew = 10) {
  const b = w.addBuilding(c.id, t, x, y);
  b.ready = 0;
  b.on = true;
  for (let i = 0; i < crew; i++) setJob(w, makeAgent(w, c.id, 30), b);
  return b;
}
function rich(seed = 42) {
  const s = withPlayer(seed);
  s.c.money = 500000;
  s.c.linked = true;
  s.w.opts.progress = 0;
  return s;
}

describe('sous-sol', () => {
  it('chaque carte cache des gisements, toujours les mêmes pour une même graine', () => {
    const a = createWorld(5),
      b = createWorld(5),
      c = createWorld(6);
    expect(a.veins).toEqual(b.veins);
    expect(a.veins).not.toEqual(c.veins);
    expect(new Set(a.veins.map((v) => v.k)).size).toBe(Object.keys(VEINS).length);
    for (const v of a.veins) {
      expect(v.left).toBe(v.size);
      // Offshore deposits are under water, the others under dry land.
      expect(a.height[idx(v.x, v.y)] < WATER).toBe(v.sea);
    }
    // The dice of the map are not touched: same relief as before.
    expect(seedVeins(5, b.height)).toEqual(a.veins.map((v) => ({ ...v, known: v.k === 'stone' ? -1 : 0 })));
  });
  it('la roche se voit partout, une carrière ne s’ouvre que dessus ou en montagne', () => {
    for (const seed of [3, 7, 42]) {
      const w = createWorld(seed),
        l = w.veins.filter((v) => v.k === 'stone');
      expect(l.length, `graine ${seed}`).toBeGreaterThan(5);
      expect(w.veins.length - l.length, `graine ${seed}`).toBeGreaterThan(50);
      for (const v of l) expect(knowsVein(w.cities[0], v)).toBe(true);
    }
    const { w, c } = rich(),
      { x, y, v } = site(w, c, 'gold', 5),
      build = () => apply(w, c, { k: 'build', type: 'quarry', x, y });
    v.known = 1;
    expect(build().msg).toContain('roche');
    Object.assign(v, { k: 'stone', known: -1 });
    // Stone is not iron: no mine there.
    expect(veinAt(w, 'mine', x, y, 5)).toBe(null);
    expect(build().ok).toBe(true);
    const b = plant(w, c, 'quarry', x, y),
      left = v.left;
    expect(extract(w, c, b, 10).k).toBe('stone');
    expect(v.left).toBeLessThan(left);
  });
  it('une ancienne partie reçoit ses affleurements, et chaque carrière garde sa pierre', () => {
    const { w, c } = rich(),
      { x, y } = site(w, c, 'gold', 5),
      b = plant(w, c, 'quarry', x, y);
    const old = deserialize(serialize(w));
    expect(old.veins.filter((v) => v.k === 'stone').length).toBeGreaterThan(3);
    expect(veinUnder(old, old.buildings.get(b.id)!)?.k).toBe('stone');
    expect(new Set(old.veins.map((v) => v.id)).size).toBe(old.veins.length);
    for (const q of old.veins.filter((o) => o.k === 'stone' && o.id !== veinUnder(old, b)?.id))
      expect(old.at[idx(q.x, q.y)] && old.at[idx(q.x, q.y)] !== b.id).toBeFalsy();
  });
  it('les prospecteurs coûtent, se reposent, et ne révèlent un gisement qu’à la ville qui les paie', () => {
    const { w, c } = rich(),
      { v } = site(w, c, 'gold', 5),
      m = c.money;
    expect(knowsVein(c, v)).toBe(false);
    expect(apply(w, c, { k: 'survey', x: v.x, y: v.y }).ok).toBe(true);
    expect(c.money).toBe(m - SURVEY.cost);
    expect(knowsVein(c, v)).toBe(true);
    expect(knowsVein(w.cities[1], v)).toBe(false);
    expect(apply(w, c, { k: 'survey', x: v.x, y: v.y }).msg).toContain('encore');
  });
  it('un puits demande un gisement connu, une mine se contente d’une colline', () => {
    const { w, c } = rich(),
      { x, y, v } = site(w, c, 'oil', 5);
    expect(apply(w, c, { k: 'build', type: 'well', x: x + 2, y }).msg).toContain('gisement');
    v.known = 1;
    expect(apply(w, c, { k: 'build', type: 'mine', x, y }).msg).toContain('gisement');
    // The plot touches the street and its middle is over the deposit.
    expect(apply(w, c, { k: 'build', type: 'well', x: x + 2, y }).ok).toBe(true);
  });
  it('un gisement s’épuise, et le dernier cinquième vient mal', () => {
    const { w, c } = rich(),
      { x, y, v } = site(w, c, 'copper', 5),
      b = plant(w, c, 'mine', x, y);
    v.known = 1;
    expect(veinUnder(w, b)).toBe(v);
    const full = extract(w, c, b, 10);
    expect(full.k).toBe('copper');
    expect(full.n).toBeCloseTo(10 * VEINS.copper.yield);
    v.left = v.size * 0.05;
    expect(extract(w, c, b, 10).n).toBeLessThan(full.n * 0.6);
    v.left = 3;
    expect(extract(w, c, b, 10).n).toBe(3);
    expect(v.left).toBe(0);
    // Then only the poor iron of the hill is left.
    expect(extract(w, c, b, 10).k).toBe('ore');
  });
  it('une plateforme se pose sur l’eau, près d’un port', () => {
    const { w, c } = rich(),
      { x, y, v } = site(w, c, 'oil', 5);
    Object.assign(v, { known: 1, sea: true });
    for (let b = 0; b < 5; b++) for (let a = 0; a < 5; a++) w.height[idx(x + a, y + b)] = 1;
    const at = { x: x + 1, y: y + 1 };
    expect(apply(w, c, { k: 'build', type: 'rig', ...at }).msg).toContain('port');
    const p = plant(w, c, 'port', x + 7, y);
    p.road = idx(x, y - 1);
    expect(apply(w, c, { k: 'build', type: 'rig', x, y: y - 1 }).ok).toBe(false);
    expect(apply(w, c, { k: 'build', type: 'rig', ...at }).ok).toBe(true);
    const rig = w.of(c.id, 'rig')[0];
    // The sea floor has not moved.
    expect(w.height[idx(at.x, at.y)]).toBe(1);
    expect(veinUnder(w, rig)).toBe(v);
  });
});

describe('usines et marché', () => {
  it('une aciérie consomme fer et charbon dans les proportions annoncées', () => {
    const { w, c } = rich(),
      { x, y } = site(w, c, 'coal', 5),
      b = plant(w, c, 'steelworks', x, y, 20),
      q = RECIPES.steelworks!;
    Object.assign(c.stock, { ore: 300, coal: 300, steel: 0 });
    transform(w, c, b, 20);
    const made = c.stock.steel;
    expect(made).toBeCloseTo(20 * q.rate);
    expect(300 - c.stock.ore).toBeCloseTo(made * q.from.ore!);
    expect(300 - c.stock.coal).toBeCloseTo(made * q.from.coal!);
    expect(c.trade.imports).toBe(0);
  });
  it('elle importe ce qui manque, et s’arrête quand produire coûte plus que vendre', () => {
    const { w, c } = rich(),
      { x, y } = site(w, c, 'coal', 5),
      b = plant(w, c, 'steelworks', x, y, 20);
    Object.assign(c.stock, { ore: 0, coal: 0, steel: 0 });
    transform(w, c, b, 10);
    expect(c.stock.steel).toBeGreaterThan(0);
    expect(c.trade.imports).toBeGreaterThan(0);
    const before = c.stock.steel;
    w.prices.ore = 2.5;
    w.prices.coal = 2.5;
    w.prices.steel = 0.5;
    transform(w, c, b, 10);
    expect(c.stock.steel).toBe(before);
    expect(b.out).toContain('coûtent plus');
  });
  it('vendre beaucoup fait baisser le prix, et les convois ont une limite', () => {
    const { w, c } = rich();
    c.stock.steel = 5000;
    const p = w.prices.steel,
      sold = sellAbroad(w, c, 'steel', 5000);
    expect(sold).toBeLessThan(5000);
    expect(c.hauled).toBeCloseTo(freight(w, c));
    expect(w.prices.steel).toBeLessThan(p);
    expect(sellAbroad(w, c, 'steel', 100)).toBe(0);
  });
  it('les consignes de stock sont suivies : garder, tout vendre, vendre le surplus', () => {
    const { w, c } = rich();
    for (const [v, left] of [
      ['keep', 200],
      ['sell', 0],
    ] as const) {
      c.hauled = 0;
      c.stock.gold = 200;
      apply(w, c, { k: 'rule', r: 'gold', v });
      surplus(w, c, {});
      expect(c.stock.gold).toBeCloseTo(left);
    }
    // What is promised abroad stays in the warehouse, whatever the rule.
    c.stock.gold = 200;
    w.market.orders = [
      {
        id: 1,
        power: 0,
        k: 'gold',
        sell: true,
        amount: 50,
        price: 60,
        days: 9,
        until: 99,
        city: 0,
        left: 9,
        missed: 0,
        dark: false,
      },
    ];
    surplus(w, c, {});
    expect(c.stock.gold).toBeGreaterThanOrEqual(50);
  });
  it('acheter puis revendre aussitôt fait perdre de l’argent', () => {
    const { w, c } = rich();
    Object.assign(c.stock, { gold: 0 });
    const m = c.money;
    expect(apply(w, c, { k: 'spot', r: 'gold', n: 50, buy: true }).ok).toBe(true);
    expect(apply(w, c, { k: 'spot', r: 'gold', n: 50, buy: false }).ok).toBe(true);
    expect(c.money + c.trade.exports).toBeLessThan(m);
  });
  it('les prix restent bornés pendant dix ans de cycles et de chocs', () => {
    const w = createWorld(3),
      seen = new Set<string>();
    w.cities = [];
    let shocks = 0;
    for (let d = 0; d < 480; d++) {
      w.tick += TICKS_PER_DAY;
      marketDaily(w);
      seen.add(w.market.cycle);
      if (w.market.shock) shocks++;
      for (const v of Object.values(w.prices)) {
        expect(v).toBeGreaterThanOrEqual(0.35);
        expect(v).toBeLessThanOrEqual(2.6);
      }
    }
    expect(seen.size).toBe(4);
    expect(shocks).toBeGreaterThan(10);
    expect(shocks).toBeLessThan(300);
  });
});

describe('sociétés, douanes et contrats', () => {
  it('une société paie le site, reverse sa part, puis fait faillite si rien ne sort', () => {
    const { w, c } = rich(),
      { x, y, v } = site(w, c, 'gold', 5),
      b = plant(w, c, 'mine', x, y, 12),
      m = c.money;
    v.known = 1;
    expect(apply(w, c, { k: 'lease', id: b.id, on: true }).ok).toBe(true);
    expect(c.money - m).toBeCloseTo(BUILDINGS.mine.cost * LEASE.sell, -2);
    expect(apply(w, c, { k: 'tune', id: b.id, fund: 2 }).ok).toBe(false);
    dig(w, c, b, 12);
    expect(b.firm!.due).toBeGreaterThan(0);
    expect(Math.round(c.leases)).toBe(b.firm!.due);
    // Nothing went to the town's warehouse: it is not its gold any more.
    expect(c.stock.gold).toBe(0);
    b.firm!.cash = LEASE.ruin - 5000;
    dig(w, c, b, 1);
    expect(b.firm).toBeNull();
    expect(b.shut).toBe(true);
    expect(b.work).toEqual([]);
  });
  it('la douane rapporte et fâche', () => {
    const { w, c } = rich();
    run(w, 1, true);
    const far = [...c.far];
    apply(w, c, { k: 'tariff', v: 20 });
    expect(c.far.every((v, i) => v < far[i])).toBe(true);
    c.pop = 400;
    run(w, 1, true);
    expect(c.income['Droits de douane'] ?? 0).toBeGreaterThanOrEqual(0);
    expect(c.boost).toBeLessThan(0.5);
  });
  it('un contrat tenu rapporte et rapproche, un contrat oublié se paie', () => {
    const { w, c } = rich(),
      deal = (id: number) => ({
        id,
        power: 2,
        k: 'copper' as const,
        sell: true,
        amount: 10,
        price: 15,
        days: 4,
        until: 99,
        city: -1,
        left: 0,
        missed: 0,
        dark: false,
      });
    w.market.orders = [deal(1)];
    expect(signContract(w, c, 1, true).ok).toBe(true);
    c.stock.copper = 100;
    const far = c.far[2];
    for (let d = 0; d < 4; d++) marketDaily(w);
    expect(c.kept).toBe(1);
    expect(c.trade.exports).toBeCloseTo(4 * 150);
    expect(c.far[2]).toBeGreaterThan(far + 7);
    w.market.orders = [{ ...deal(2), days: 30 }];
    signContract(w, c, 2, true);
    c.stock.copper = 0;
    const m = c.money;
    for (let d = 0; d < 6; d++) marketDaily(w);
    expect(w.market.orders.some((o) => o.id === 2)).toBe(false);
    expect(c.money).toBeLessThan(m);
    expect(c.kept).toBe(1);
  });
  it('sans route, rien ne sort de la ville', () => {
    const { w, c } = rich();
    c.linked = false;
    c.stock.gold = 50;
    expect(cutOff(w, c)).toBe(true);
    expect(sellAbroad(w, c, 'gold', 50)).toBe(0);
    expect(apply(w, c, { k: 'spot', r: 'gold', n: 5, buy: false }).ok).toBe(false);
  });
  it('des armes en réserve rendent les troupes moins chères', () => {
    const { w, c } = rich(),
      full = unitCost(w, c, 'inf');
    c.stock.weapons = 50;
    expect(unitCost(w, c, 'inf')).toBeLessThan(full);
    const { x, y } = site(w, c, 'gold', 5);
    plant(w, c, 'barracks', x, y);
    expect(recruit(w, c, 'inf')).toBe('');
    expect(c.stock.weapons).toBeLessThan(50);
  });
});

describe('une ville de béton', () => {
  it('étouffe ses arbres et sa biodiversité', () => {
    const { w, c } = rich();
    run(w, 1, true);
    const open = c.bio;
    for (let y = -13; y <= 13; y++)
      for (let x = -13; x <= 13; x++) {
        const i = idx(c.x + x, c.y + y);
        if (w.owner[i] !== 1 || w.at[i] || w.isWater(i) || y % 2) continue;
        w.setRoad(i, 1);
      }
    run(w, 12, true);
    expect(c.sealed).toBeGreaterThan(35);
    expect(c.bio).toBeLessThan(open);
    expect(sealedCell(w, idx(c.x, c.y))).toBe(true);
  });
  it('peut recouvrir toute la carte, et n’y laisse presque plus rien de vivant', () => {
    const { w, c } = rich();
    for (const o of [...w.cities]) if (o !== c && o.founded) absorb(w, c, o);
    c.money = 1e9;
    // Square by square, each one touching what is already owned.
    for (let turn = 0, more = true; more && turn < 20; turn++) {
      more = false;
      for (let y0 = 0; y0 < MAP; y0 += 20)
        for (let x0 = 0; x0 < MAP; x0 += 20)
          if (apply(w, c, { k: 'annex', x0, y0, x1: x0 + 19, y1: y0 + 19 }).ok) more = true;
    }
    for (let i = 0; i < CELLS; i++) if (!w.at[i] && !w.isWater(i) && cy(i) % 5) w.setRoad(i, 1);
    landDaily(w);
    const wood = w.tree.reduce((n, t) => n + (t ? 1 : 0), 0);
    for (let d = 0; d < 80; d++) landDaily(w);
    run(w, 2, true);
    expect(shareOf(c)).toBeGreaterThan(99);
    expect(c.sealed).toBeGreaterThan(50);
    expect(c.bio).toBeLessThan(30);
    expect(w.tree.reduce((n, t) => n + (t ? 1 : 0), 0)).toBeLessThanOrEqual(wood * 1.01);
  });
});

describe('maires automatiques', () => {
  it('creusent les gisements qu’ils connaissent', () => {
    const w = createWorld(7);
    // A town in the red may give up a well before it opens: what counts is that somebody starts one.
    let dug = 0;
    for (let d = 0; d < 66 && !dug; d++) {
      run(w, 1);
      for (const c of w.cities)
        for (const t of ['mine', 'well', 'rig'] as const)
          dug += w.of(c.id, t).length + c.projects.filter((q) => q.type === t).length;
    }
    expect(dug).toBeGreaterThan(0);
  });
});
