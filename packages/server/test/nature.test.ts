/** Forests, gardens, hunting: the trades that live with nature (forestry.ts, gardens.ts, hunting.ts, ranger.ts). */
import {
  CELLS,
  CLEAR,
  cx,
  cy,
  FRESH_STUMP,
  HOBBIES,
  idx,
  KEPT,
  planOf,
  stumpOf,
  TALL,
  THIN,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  UNMOWN,
  woodOf,
} from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { step } from '../src/sim/engine.ts';
import { addHerd, faunaTick } from '../src/sim/fauna.ts';
import { finishFelling, forestryDaily, forestryHourly, markTrees, runoff, slides } from '../src/sim/forestry.ts';
import { gardensDaily, gardensHourly, isLawn } from '../src/sim/gardens.ts';
import { goesHunting, inSeason, outing, raid, rescued, wildDaily } from '../src/sim/hunting.ts';
import { makeAgent } from '../src/sim/people.ts';
import { tend } from '../src/sim/ranger.ts';
import { type City, deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, sound, withPlayer } from './helpers.ts';

const noon = (w: World, day = w.day) => {
  w.tick = day * TICKS_PER_DAY + 12 * TICKS_PER_HOUR;
};
/** Day of the year in the middle of each season: winter, spring, summer, autumn. */
const DAY = [1, 7, 13, 19];
/** A sawmill in the middle of a grown wood on flat ground. */
function sawmill(mode = 0, hands = 9) {
  const g = withPlayer(),
    { w, c } = g,
    x = c.x + 14,
    y = c.y + 8;
  for (let b = -11; b <= 13; b++)
    for (let a = -11; a <= 13; a++) {
      const i = idx(x + a, y + b);
      if (w.road[i] || w.at[i]) continue;
      w.height[i] = 7;
      w.owner[i] = c.id + 1;
      w.zone[i] = 0;
      w.tree[i] = 3;
      w.wood[i] = 0;
    }
  for (const i of w.footprint(x, y, 3)) w.tree[i] = 0;
  const b = w.addBuilding(c.id, 'lumber', x, y);
  b.ready = 0;
  b.on = true;
  b.mode = mode;
  return { ...g, b, hands };
}
const mark = (s: ReturnType<typeof sawmill>, n = 12) => {
  const k = markTrees(s.w, s.c, s.b, n);
  return { k, cells: s.c.woods.queue.map((q) => q >> 2) };
};
const people = (w: World, c: City, n: number) => {
  const home = w.addBuilding(c.id, 'res', c.x + 5, c.y + 5);
  home.ready = 0;
  return Array.from({ length: n }, () => {
    const a = makeAgent(w, c.id, 30);
    a.home = home.id;
    home.res.push(a.id);
    return a;
  });
};

describe('forêts', () => {
  it('les arbres marqués le matin tombent un à un dans la journée, et le bois arrive', () => {
    const s = sawmill(),
      { w, c } = s;
    noon(w);
    const { k } = mark(s);
    expect(k).toBeGreaterThan(8);
    const wood = c.stock.wood;
    w.fx = [];
    for (let h = 7; h <= 17; h++) {
      w.tick = w.day * TICKS_PER_DAY + h * TICKS_PER_HOUR;
      forestryHourly(w);
      if (h === 9) expect(c.woods.queue.length).toBeGreaterThan(0);
    }
    expect(c.woods.queue).toHaveLength(0);
    expect(c.stock.wood - wood).toBe(k * 22);
    expect(c.nature.now.cut).toBe(k);
    expect(w.fx.filter((f) => f.k === 'toil' && f.t === 'fell')).toHaveLength(k);
  });
  it('coupe ordinaire : un jeune arbre à côté de chaque souche ; coupe rase : plus rien', () => {
    for (const [mode, tree] of [
      [0, 1],
      [1, 0],
    ]) {
      const s = sawmill(mode),
        { cells } = mark(s);
      finishFelling(s.w, s.c);
      for (const i of cells) {
        expect(s.w.tree[i]).toBe(tree);
        expect(stumpOf(s.w.wood[i])).toBe(FRESH_STUMP);
      }
    }
  });
  it('la coupe rase va plus vite, la futaie jardinée ne prend jamais deux voisins', () => {
    const clear = mark(sawmill(1), 20),
      thin = mark(sawmill(2), 20),
      plain = mark(sawmill(0), 20);
    expect(clear.k).toBeGreaterThan(plain.k);
    expect(plain.k).toBeGreaterThan(thin.k);
    const set = new Set(thin.cells);
    for (const i of thin.cells) for (const d of [1, -1, 160, -160]) expect(set.has(i + d)).toBe(false);
    // The clear cut is one hole, not a sprinkle.
    const X = clear.cells.map(cx),
      Y = clear.cells.map(cy);
    expect(Math.max(...X) - Math.min(...X)).toBeLessThan(13);
    expect(Math.max(...Y) - Math.min(...Y)).toBeLessThan(13);
  });
  it('un plan peint sur la forêt passe avant la scierie, et la hache s’arrête aux arbres protégés', () => {
    const s = sawmill(1),
      { w, c, b } = s,
      r = apply(w, c, { k: 'forest', x0: b.x - 9, y0: b.y - 9, x1: b.x + 12, y1: b.y + 12, v: KEPT });
    expect(r.ok, r.msg).toBe(true);
    expect(mark(s).k).toBe(0);
    apply(w, c, { k: 'forest', x0: b.x - 9, y0: b.y - 9, x1: b.x - 2, y1: b.y - 2, v: THIN });
    const { cells, k } = mark(s);
    expect(k).toBeGreaterThan(0);
    for (const i of cells) expect(planOf(w.wood[i])).toBe(THIN);
    expect(apply(w, c, { k: 'forest', x0: c.x, y0: c.y, x1: c.x, y1: c.y, v: KEPT }).ok).toBe(false);
  });
  it('replanter coûte de l’argent et ramène la forêt, laisser faire ne coûte rien', () => {
    const go = (plant: 0 | 1 | 2) => {
      const s = sawmill(1),
        { w, c } = s;
      mark(s, 30);
      finishFelling(w, c);
      apply(w, c, { k: 'wild', plant });
      noon(w, DAY[1]);
      w.weather.temp = 12;
      const m = c.money;
      forestryDaily(w);
      return { paid: m - c.money, n: c.nature.now.planted };
    };
    expect(go(0)).toEqual({ paid: 0, n: 0 });
    const local = go(1),
      pine = go(2);
    expect(local.n).toBeGreaterThan(5);
    expect(local.paid).toBe(local.n * 16);
    expect(pine.paid / pine.n).toBeLessThan(local.paid / local.n);
  });
  it('une pente rasée glisse sous la pluie, une pente boisée tient', () => {
    const { w, c } = withPlayer(),
      x = c.x + 12,
      y = c.y + 6;
    for (let b = 0; b < 8; b++)
      for (let a = 0; a < 8; a++) {
        const i = idx(x + a, y + b);
        w.height[i] = 24 - b * 2;
        w.owner[i] = 1;
        w.tree[i] = 3;
        w.road[i] = 0;
        w.zone[i] = 0;
      }
    w.wet = 100;
    for (let t = 0; t < 30; t++) forestryDaily(w);
    expect(c.nature.now.slides).toBe(0);
    for (let a = 0; a < 8; a++)
      for (let b = 0; b < 3; b++) {
        w.tree[idx(x + a, y + b)] = 0;
        w.wood[idx(x + a, y + b)] = woodOf(CLEAR, FRESH_STUMP);
      }
    w.setRoad(idx(x + 3, y + 5), 1);
    for (let t = 0; t < 40 && !c.nature.now.slides; t++) forestryDaily(w);
    expect(c.nature.now.slides).toBeGreaterThan(0);
    // Straight down onto the street.
    slides(w, [idx(x + 3, y + 2)], true);
    expect(w.surf[idx(x + 3, y + 5)]).toBe(100);
  });
  it('des collines nues envoient plus d’eau à la rivière', () => {
    const { w } = withPlayer();
    expect(runoff(w)).toBe(1);
    w.bared = 300;
    expect(runoff(w)).toBeGreaterThan(1.2);
    w.bared = 9000;
    expect(runoff(w)).toBeLessThan(1.4);
  });
  it('sans garde, des arbres disparaissent la nuit ; avec une brigade, les voleurs se font prendre', () => {
    const go = (wardens: 0 | 2) => {
      const s = sawmill(),
        { w, c } = s;
      for (const a of people(w, c, 70)) Object.assign(a, { money: 50 }).tr.hon = 5;
      c.pop = 80;
      c.game.wardens = wardens;
      for (let t = 0; t < 400; t++) forestryDaily(w);
      return c.nature.now;
    };
    const free = go(0),
      held = go(2);
    expect(free.stolen).toBeGreaterThan(held.stolen);
    expect(held.caught).toBeGreaterThan(free.caught);
  });
});

describe('jardins', () => {
  /** Lawns of the first streets, through a whole spring. */
  const spring = (level: 0 | 1 | 2 | 3, days = 6) => {
    const { w, c } = withPlayer();
    c.money = 50000;
    apply(w, c, { k: 'wild', green: level });
    for (let d = 0; d < days; d++) {
      w.tick = (4 + d) * TICKS_PER_DAY;
      w.weather.kind = 'clear';
      gardensDaily(w);
      for (let h = 8; h < 18; h++) {
        w.tick = (4 + d) * TICKS_PER_DAY + h * TICKS_PER_HOUR;
        gardensHourly(w);
      }
    }
    return { w, c };
  };
  it('l’herbe abandonnée devient un pré, l’herbe tondue reste rase', () => {
    const wild = spring(0),
      neat = spring(3);
    expect(wild.c.greens.lawns).toBeGreaterThan(10);
    expect(wild.c.greens.wild).toBeGreaterThan(60);
    expect(wild.c.greens.cost).toBe(0);
    expect(neat.c.greens.wild).toBe(0);
    expect(neat.c.greens.trim).toBeGreaterThan(wild.c.greens.trim + 30);
    expect(neat.c.greens.cost).toBeGreaterThan(0);
    for (let i = 0; i < CELLS; i++) {
      expect(wild.w.lawn[i]).toBeLessThanOrEqual(TALL);
      if (wild.w.lawn[i]) expect(isLawn(wild.w, i)).toBe(true);
    }
  });
  it('la gestion douce attend la fin de l’été pour faucher', () => {
    const { w, c } = spring(1);
    expect(c.greens.wild).toBeGreaterThan(40);
    for (let d = 12; d < 20; d++) {
      w.tick = d * TICKS_PER_DAY;
      w.weather.kind = 'clear';
      gardensDaily(w);
      for (let h = 8; h < 18; h++) {
        w.tick = d * TICKS_PER_DAY + h * TICKS_PER_HOUR;
        gardensHourly(w);
      }
    }
    let low = 0;
    for (let i = 0; i < CELLS; i++) if (w.lawn[i] && w.lawn[i] < UNMOWN) low++;
    expect(low / c.greens.lawns).toBeGreaterThan(0.35);
  });
  it('les coffres vides renvoient les jardiniers chez eux', () => {
    const { w, c } = withPlayer();
    c.money = 0;
    gardensDaily(w);
    expect(c.greens.cost).toBe(0);
  });
  it('des arbres jamais élagués perdent leurs branches dans la tempête', () => {
    const go = (pruned: number) => {
      const { w, c } = withPlayer();
      people(w, c, 90);
      c.pop = 90;
      let n = 0;
      for (let t = 0; t < 60; t++) {
        c.greens.pruned = pruned;
        w.weather.kind = 'storm';
        w.fx = [];
        gardensDaily(w);
        n += w.fx.filter((f) => f.k === 'toil' && f.t === 'snap').length;
      }
      return n;
    };
    expect(go(5)).toBeGreaterThan(3);
    expect(go(95)).toBe(0);
  });
});

describe('chasse et animaux', () => {
  const hunter = () => {
    const g = withPlayer(),
      [a] = people(g.w, g.c, 1);
    a.hobby = HOBBIES.indexOf('chasse');
    a.tr.hon = 80;
    return { ...g, a, home: g.w.buildings.get(a.home)! };
  };
  it('la chasse ouvre en automne, avec un quota, et s’arrête quand il est épuisé', () => {
    const { w, c, a, home } = hunter();
    noon(w, DAY[2]);
    expect(goesHunting(w, c, a)).toBe(false);
    apply(w, c, { k: 'policy', id: 'hunting', on: true });
    expect(inSeason(w, c)).toBe(false);
    noon(w, DAY[3]);
    w.herds = [];
    for (let k = 0; k < 6; k++) addHerd(w, 'boar', home.x + 12, home.y, 6);
    c.game.left = -1;
    wildDaily(w);
    const quota = c.game.left;
    expect(quota).toBeGreaterThan(1);
    expect(goesHunting(w, c, a)).toBe(true);
    c.game.wardens = 0;
    w.opts.accidents = 0;
    let n = 0;
    while (c.game.left > 0 && n++ < 60) outing(w, c, a);
    expect(c.nature.now.taken).toBe(quota);
    expect(goesHunting(w, c, a)).toBe(false);
  });
  it('les braconniers se passent de permis, et la brigade les attrape', () => {
    const go = (wardens: 0 | 2) => {
      const { w, c, a, home } = hunter();
      w.opts.accidents = 0;
      a.tr.hon = 5;
      c.game.wardens = wardens;
      for (let t = 0; t < 60; t++) {
        if (t % 10 === 0) addHerd(w, 'deer', home.x + 10, home.y, 12);
        a.jail = 0;
        outing(w, c, a);
      }
      return c.nature.now;
    };
    const free = go(0),
      held = go(2);
    expect(free.poached).toBeGreaterThan(held.poached);
    expect(held.caught).toBeGreaterThan(free.caught + 5);
  });
  it('un coup de feu apprend la peur, les années calmes la font oublier', () => {
    const { w, c, a, home } = hunter();
    w.opts.accidents = 0;
    w.herds = [];
    const h = addHerd(w, 'deer', home.x + 10, home.y, 12),
      before = h.f;
    a.way = 'hunter';
    for (let t = 0; t < 3; t++) outing(w, c, a);
    expect(h.f).toBeGreaterThan(before + 20);
    const scared = h.f;
    for (let t = 0; t < 40; t++) wildDaily(w);
    expect(h.f).toBeLessThan(scared - 20);
  });
  it('les sangliers mangent la récolte des fermes proches', () => {
    const { w, c } = withPlayer(),
      b = w.addBuilding(c.id, 'farm', c.x + 8, c.y + 8);
    w.herds = [];
    expect(raid(w, b)).toBe(0);
    const h = addHerd(w, 'boar', b.x + 2, b.y + 2, 10);
    const bold = raid(w, b);
    expect(bold).toBeGreaterThan(0.05);
    h.f = 100;
    expect(raid(w, b)).toBeLessThan(bold);
    for (let k = 0; k < 9; k++) addHerd(w, 'boar', b.x + 2, b.y + 2, 12);
    expect(raid(w, b)).toBeLessThanOrEqual(0.35);
  });
  it('les chiens de protection sauvent des brebis, et l’indemnité se paie', () => {
    const go = (herders: boolean) => {
      const { w, c } = withPlayer(),
        b = w.addBuilding(c.id, 'farm', c.x + 8, c.y + 8);
      b.ready = 0;
      b.on = true;
      c.game.herders = herders;
      c.game.comp = true;
      w.herds = [];
      const h = addHerd(w, 'wolf', b.x + 4, b.y + 4, 5);
      let cost = 0;
      for (let t = 0; t < 150; t++) {
        h.hunger = 90;
        h.f = 30;
        const was = c.nature.now.sheep;
        c.nature.now.sheep = 0;
        wildDaily(w);
        cost += c.game.cost - (herders ? 12 : 0) - c.nature.now.sheep * 90;
        c.nature.now.sheep += was;
      }
      expect(cost).toBe(0);
      return c.nature.now.sheep;
    };
    expect(go(false)).toBeGreaterThan(go(true) * 1.6);
  });
  it('un animal renversé peut être soigné puis relâché', () => {
    const { w, c } = withPlayer();
    expect(apply(w, c, { k: 'wild', sw: 'care', on: true }).ok).toBe(false);
    const b = w.addBuilding(c.id, 'reserve', c.x + 8, c.y + 8);
    b.ready = 0;
    b.on = true;
    expect(apply(w, c, { k: 'wild', sw: 'care', on: true }).ok).toBe(true);
    w.herds = [];
    const h = addHerd(w, 'deer', c.x + 10, c.y + 10, 8);
    for (let t = 0; t < 40 && !w.ward.length; t++) rescued(w, h);
    expect(w.ward).toHaveLength(1);
    expect(h.m).toHaveLength(7);
    w.tick += 8 * TICKS_PER_DAY;
    wildDaily(w);
    expect(w.ward).toHaveLength(0);
    expect(c.nature.now.cared).toBe(1);
    expect(h.m).toHaveLength(8);
  });
});

describe('maires et sauvegarde', () => {
  it('chaque maire PNJ gère la nature selon son caractère', () => {
    const go = (eco: number) => {
      const s = sawmill(),
        { w, c } = s;
      c.money = 40000;
      forestryDaily(w);
      const p = { ...c.persona, eco, skill: 50, tradition: 60, security: 0 };
      for (let t = 0; t < 120; t++) tend(w, c, p, 0);
      forestryDaily(w);
      return c;
    };
    const green = go(85),
      hard = go(-70);
    expect(green.woods.kept).toBeGreaterThan(20);
    expect(hard.woods.kept).toBe(0);
    expect(green.greens.level).toBe(1);
    expect(hard.greens.level).toBe(3);
    expect(green.game.quota).toBe(0);
    expect(hard.game.quota).toBe(2);
  });
  it('le monde rechargé en pleine journée continue exactement comme l’original', () => {
    const s = sawmill(1),
      { w, c } = s;
    for (const a of people(w, c, 20)) {
      a.job = s.b.id;
      s.b.work.push(a.id);
    }
    run(w, 1);
    for (let i = 0; i < 9 * TICKS_PER_HOUR; i++) step(w, { present: () => false });
    const o = deserialize(serialize(w));
    for (const q of [w, o]) run(q, 2);
    expect(serialize(o)).toBe(serialize(w));
    sound(w);
    faunaTick(w);
  });
});
