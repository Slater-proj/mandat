import {
  cx,
  cy,
  DAYS_PER_YEAR,
  LANDSCAPES,
  LEGEND_IDS,
  LEGENDS,
  type LegendId,
  snowline,
  TICKS_PER_DAY,
  WATER,
  whiteAt,
} from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { createWorld, step } from '../src/sim/engine.ts';
import { miracle } from '../src/sim/god.ts';
import {
  alms,
  begin,
  conjure,
  credit,
  curious,
  findSpot,
  learn,
  legendsDaily,
  legendsTick,
  photo,
  sighted,
} from '../src/sim/legends.ts';
import { impose } from '../src/sim/nature.ts';
import { Rng } from '../src/sim/rng.ts';
import { migrate20, newLore } from '../src/sim/upgrade21.ts';
import { deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, same, withPlayer } from './helpers.ts';

/** Lives the legends alone, for years, without the rest of the world: days pass, the sky changes, nobody moves. */
function years(w: World, n: number, seen = true) {
  const met: { k: LegendId; day: number }[] = [];
  let was = w.lore.n;
  for (let t = 0; t < n * DAYS_PER_YEAR * TICKS_PER_DAY; t++) {
    w.tick++;
    if (w.tick % 60 === 0) w.weather.kind = (['clear', 'fog', 'cloudy', 'clear', 'wind'] as const)[(w.tick / 60) % 5];
    w.weather.wind = 0.2;
    w.weather.temp = 12;
    if (w.tick % TICKS_PER_DAY === 1) legendsDaily(w);
    legendsTick(w, () => seen);
    if (w.lore.n > was) {
      was = w.lore.n;
      met.push({ k: w.lore.now!.k, day: w.day });
    }
  }
  return met;
}
/** A world where every town counts enough people to talk. */
function peopled(seed = 5, kind?: (typeof LANDSCAPES)[number]) {
  const w = createWorld(seed, 160, kind);
  for (const c of w.cities) if (c.founded) c.pop = Math.max(c.pop, 80);
  return w;
}

describe('légendes : rareté', () => {
  it('une apparition tous les quatre ou cinq ans environ, jamais deux fois de suite la même', () => {
    const gaps: number[] = [];
    let first = 1e9;
    for (const seed of [3, 11, 28, 64]) {
      const w = peopled(seed),
        met = years(w, 60);
      first = Math.min(first, met[0].day);
      for (let i = 1; i < met.length; i++) {
        gaps.push(met[i].day - met[i - 1].day);
        expect(met[i].k).not.toBe(met[i - 1].k);
      }
      // Diversity: a region shows many different faces over a long life.
      expect(new Set(met.map((m) => m.k)).size).toBeGreaterThanOrEqual(5);
    }
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length / DAYS_PER_YEAR;
    expect(mean).toBeGreaterThan(3.5);
    expect(mean).toBeLessThan(6.5);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(3 * DAYS_PER_YEAR - 1);
    // A new player is left alone for the first two years.
    expect(first).toBeGreaterThan(2 * DAYS_PER_YEAR);
  }, 60_000);

  it('l’option à zéro : plus jamais rien, et ce qui était là s’en va', () => {
    const w = peopled(3);
    w.opts.legends = 0;
    expect(years(w, 25)).toEqual([]);
    expect(conjure(w, '', 80, 80, 80).ok).toBe(false);
    w.opts.legends = 1;
    expect(conjure(w, '', 80, 80, 80).ok).toBe(true);
    w.opts.legends = 0;
    legendsTick(w, () => true);
    expect(w.lore.now).toBeNull();
  }, 30_000);

  it('attend qu’un joueur soit là pour la voir, mais pas plus d’un an', () => {
    const a = peopled(3),
      due = a.lore.due,
      met = years(a, 12, false);
    expect(met[0].day).toBeGreaterThanOrEqual(due + DAYS_PER_YEAR);
  }, 30_000);
});

describe('légendes : lieux', () => {
  const place = (w: World, k: LegendId, n = 3000) => findSpot(w, new Rng(9), k, n);
  const cells = (way: number[]) =>
    way.flatMap((v, i) => (i % 2 ? [] : [[Math.floor(v), Math.floor(way[i + 1])] as const]));

  it('chacune trouve un endroit qui lui ressemble dans au moins un paysage', () => {
    const found = new Set<LegendId>();
    for (const kind of LANDSCAPES) {
      const w = peopled(7, kind);
      w.snowpack = 0;
      for (const k of LEGEND_IDS) {
        const way = place(w, k);
        if (!way) continue;
        found.add(k);
        for (const [x, y] of cells(way)) {
          const i = y * w.side + x,
            h = w.height[i];
          expect(w.at[i], k).toBe(0);
          expect(w.road[i], k).toBe(0);
          if (k === 'lake' || k === 'kraken') expect(h, k).toBeLessThan(WATER);
          else if (k !== 'saucer' || (x === cells(way)[0][0] && y === cells(way)[0][1]))
            expect(h, k).toBeGreaterThanOrEqual(WATER);
          if (k === 'yeti') expect(whiteAt(h, snowline(w.sky.turn), w.snowpack)).toBeGreaterThan(0.6);
          if (k === 'stag' || k === 'beast' || k === 'rider') expect(w.tree[i], k).toBe(0);
          if (k === 'dragon') expect(h).toBeGreaterThanOrEqual(15);
        }
        if (k === 'bigfoot') {
          const [x, y] = cells(way)[0];
          let trees = 0;
          for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) if (w.tree[(y + b) * w.side + x + a]) trees++;
          expect(trees).toBeGreaterThan(45);
        }
      }
    }
    expect([...found].sort()).toEqual([...LEGEND_IDS].sort());
  }, 60_000);

  it('le chemin est continu et ne grimpe pas aux falaises', () => {
    const w = peopled(7, 'alps'),
      way = place(w, 'stag')!;
    for (let i = 2; i < way.length; i += 2) {
      expect(Math.hypot(way[i] - way[i - 2], way[i + 1] - way[i - 1])).toBeCloseTo(1, 1);
      const h = (k: number) => w.height[Math.floor(way[k + 1]) * w.side + Math.floor(way[k])];
      expect(Math.abs(h(i) - h(i - 2))).toBeLessThanOrEqual(1);
    }
  });

  it('ni soucoupe le jour, ni yéti sans neige, ni kraken dans une région sans mer', () => {
    const w = peopled(7, 'alps');
    w.snowpack = 0;
    w.height.fill(5);
    expect(place(w, 'yeti', 800)).toBeNull();
    expect(place(w, 'kraken', 800)).toBeNull();
    expect(place(w, 'lake', 800)).toBeNull();
    expect(place(w, 'dragon', 800)).toBeNull();
    for (const seed of [3, 28]) {
      const v = peopled(seed);
      let was = 0;
      for (let t = 0; t < 40 * DAYS_PER_YEAR * TICKS_PER_DAY; t++) {
        v.tick++;
        v.weather.kind = 'clear';
        if (v.tick % TICKS_PER_DAY === 1) legendsDaily(v);
        legendsTick(v, () => true);
        if (v.lore.n === was) continue;
        was = v.lore.n;
        const h = v.sky.hour;
        if (['saucer', 'rider', 'wisps'].includes(v.lore.now!.k)) expect(h > 20 || h < 5.5).toBe(true);
        if (v.lore.now!.k === 'beast') expect(h).toBeGreaterThan(18);
      }
    }
  }, 60_000);
});

describe('légendes : ce qu’on en fait', () => {
  const story = (seed = 42) => {
    const { w, c, p } = withPlayer(seed);
    run(w, 2);
    // Everything happens near the town of the player.
    for (const o of w.cities) if (o !== c) o.founded = false;
    c.pop = 90;
    c.money = 20_000;
    const way = [c.x + 14.5, c.y + 0.5, c.x + 15.5, c.y + 0.5, c.x + 16.5, c.y + 0.5, c.x + 17.5, c.y + 0.5];
    return { w, c, p, way };
  };
  const dawn = (w: World) => {
    w.tick += TICKS_PER_DAY;
    legendsDaily(w);
  };
  const end = (w: World) => {
    w.tick = w.lore.now!.until;
    legendsTick(w, () => true);
  };

  it('un témoin parle, un dossier arrive, la ville paie sa statue, l’histoire reste', () => {
    const { w, c, p, way } = story();
    if (!w.agents.of(c.id).length) return expect.fail('ville vide');
    expect(begin(w, 'yeti', way)).toBe(true);
    end(w);
    const q = w.lore.affair!;
    expect(q.city).toBe(c.id);
    expect(w.lore.marks.some((m) => m.t === 'prints')).toBe(true);
    expect(w.agents.get(q.who)!.story.at(-1)![1]).toMatch(/yéti/);
    expect(curious(w, c)).toBe(0);
    dawn(w);
    expect(p.album.yeti?.[0]).toBe(1);
    expect(curious(w, c)).toBeGreaterThan(3);
    expect(alms(w, c)).toBeLessThan(500);
    expect(photo(w, c, 7)?.k).toBe('yeti');
    for (let i = 0; i < 3; i++) dawn(w);
    const f = c.files.find((g) => g.key === 'legend')!;
    expect(f.cost).toBe(900);
    const money = c.money;
    expect(apply(w, c, { k: 'file', id: f.id, v: 'yes' }).ok).toBe(true);
    expect(c.money).toBe(money - 900);
    const statue = w.lore.marks.find((m) => m.t === 'statue')!;
    expect(statue.k).toBe('yeti');
    const tales = c.tales.length;
    for (let i = 0; i < 10; i++) dawn(w);
    expect(w.lore.affair).toBeNull();
    expect(c.tales.length).toBe(tales + 1);
    expect(c.tales.at(-1)![1]).toContain(c.name);
    expect(w.lore.marks.map((m) => m.t)).toEqual(['statue']);
    // Whoever builds there wipes the statue out, without a word.
    w.road[Math.floor(statue.y) * w.side + Math.floor(statue.x)] = 1;
    dawn(w);
    expect(w.lore.marks).toEqual([]);
  });

  it('on croit les gens sérieux, on rit des autres', () => {
    const w = createWorld(5),
      [a, b] = w.agents.of(w.cities.find((c) => c.founded)!.id);
    Object.assign(a.tr, { hon: 90, con: 85, cha: 70 });
    Object.assign(a, { edu: 3, record: 0, addict: 0 });
    Object.assign(b.tr, { hon: 15, con: 20, cha: 30 });
    Object.assign(b, { edu: 0, record: 2, addict: 40 });
    expect(credit(a)).toBeGreaterThan(66);
    expect(credit(b)).toBeLessThan(38);
  });

  it('l’album ne retient que ce qu’on a vraiment pu voir', () => {
    const { w, c, p, way } = story();
    expect(sighted(w, p, 1)).toBe('');
    begin(w, 'saucer', [c.x + 14.5, c.y + 0.5, 1, 0]);
    const i = w.lore.now!.i;
    expect(sighted(w, p, i + 1)).toBe('');
    expect(sighted(w, p, i)).toMatch(/visiteurs/);
    expect(p.album.saucer?.[0]).toBe(2);
    expect(learn(w, p, 'saucer', 1)).toBe(false);
    end(w);
    expect(sighted(w, p, i)).toBe('');
    expect(w.lore.marks.some((m) => m.t === 'circle')).toBe(true);
    void way;
  });

  it('un maire PNJ tranche selon son caractère, par la même commande', () => {
    for (const [tradition, want] of [
      [60, true],
      [-60, false],
    ] as const) {
      const { w, c, way } = story();
      c.player = 0;
      Object.assign(c.persona, { tradition, social: tradition, liberty: tradition });
      begin(w, 'stag', way);
      end(w);
      for (let i = 0; i < 4; i++) dawn(w);
      expect(c.files).toEqual([]);
      expect(w.lore.marks.some((m) => m.t === 'statue')).toBe(want);
    }
  });

  it('le mode dieu en appelle une là où elle se plaît', () => {
    const w = peopled(7, 'alps');
    let i = 0;
    for (let k = 0; k < w.height.length; k++)
      if (w.height[k] > w.height[i] && cx(k) > 12 && cy(k) > 12 && cx(k) < 148 && cy(k) < 148) i = k;
    impose(w, 'clear', 50);
    expect(miracle(w, 'legend', cx(i), cy(i)).ok).toBe(true);
    expect(['yeti', 'dragon', 'bigfoot', 'stag', 'beast', 'rider', 'saucer', 'wisps', 'lake']).toContain(w.lore.now!.k);
    const was = w.lore.now!.k;
    expect(miracle(w, 'legend', cx(i), cy(i)).ok).toBe(true);
    expect(w.lore.now!.k).not.toBe(was);
  });
});

describe('légendes : sauvegarde et simulation', () => {
  it('un monde rechargé en pleine apparition continue à l’identique', () => {
    const a = createWorld(21);
    run(a, 3);
    // Legends only come near towns large enough to talk about them.
    for (const c of a.cities) if (c.founded) c.pop = Math.max(c.pop, 80);
    expect(conjure(a, '', 80, 80, 80).ok).toBe(true);
    const b = deserialize(serialize(a));
    for (const w of [a, b]) run(w, 6);
    same(serialize(b), serialize(a));
    expect(a.lore.n).toBeGreaterThan(0);
  }, 60_000);

  it('tant que rien n’est paru, la région vit les mêmes jours avec ou sans légendes', () => {
    const a = createWorld(9),
      b = createWorld(9);
    b.opts.legends = 0;
    for (let i = 0; i < 3 * TICKS_PER_DAY; i++) for (const w of [a, b]) step(w, { present: () => false });
    expect(a.rng.state).toBe(b.rng.state);
    expect(a.cities.map((c) => c.money)).toEqual(b.cities.map((c) => c.money));
  }, 60_000);

  it('une partie d’avant reçoit ses légendes, et ses joueurs un album vide', () => {
    const { w } = withPlayer(4),
      d = JSON.parse(serialize(w));
    d.v = 20;
    delete d.lore;
    delete d.players[0].album;
    migrate20(d);
    expect(d.lore).toEqual(newLore(d.seed, w.day));
    expect(d.players[0].album).toEqual({});
  });

  it('les textes : toujours une ville, jamais de tiret long', () => {
    for (const k of LEGEND_IDS) {
      const d = LEGENDS[k];
      expect(d.glimpse).toContain('$');
      expect(d.history).toContain('$');
      expect(d.said).toContain('@');
      expect(Object.values(d).join(' ')).not.toMatch(/—|--/);
    }
  });
  it('waits when the sky of the hour suits none of them', () => {
    const w = createWorld(3);
    w.lore.due = 0;
    // Every hour of two years of storm.
    for (let h = 0; h < 48 * 24; h++) {
      w.tick = 400 * TICKS_PER_DAY + h * 6;
      w.weather = { ...w.weather, kind: 'storm', wind: 1 };
      w.lore.want = '';
      w.lore.now = null;
      expect(() => legendsTick(w, () => true)).not.toThrow();
    }
  });
});
