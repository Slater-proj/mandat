import { type Home, joinEstate, MAP, oneOff, planned, programme, siblings } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import type { World } from '../src/sim/world.ts';
import { run, withPlayer, YEAR } from './helpers.ts';

const home = (id: number, x: number, y: number, o: Partial<Home> = {}): Home => ({
  id,
  type: 'res',
  x,
  y,
  n: 1,
  lv: 1,
  v: id % 6,
  g: id * 7919,
  s: 0,
  e: 2020,
  f: 1,
  city: 0,
  ...o,
});
/** Corner of a part of town built in series, or one house at a time. */
const part = (series: boolean): [number, number] => {
  for (let y = 10; y < MAP - 20; y += 10)
    for (let x = 10; x < MAP - 20; x += 10) if (planned({ x, y, city: 0 }) === series) return [x, y];
  throw new Error('no such part');
};
/** Share of the homes that have a twin within three cells. */
const twinned = (w: World) => {
  const l = [...w.buildings.values()].filter((b) => b.type === 'res' && !b.dead);
  const n = l.filter((b) =>
    l.some((o) => o !== b && o.g === b.g && o.lv === b.lv && Math.max(Math.abs(o.x - b.x), Math.abs(o.y - b.y)) < 5),
  ).length;
  return { all: l.length, share: n / l.length, models: new Set(l.map((b) => `${b.g}/${b.lv}/${b.n}`)).size };
};

describe('lotissements', () => {
  it('des voisins bâtis à la suite ont le même modèle, jusqu’à ce que le programme soit complet', () => {
    const l: Home[] = [];
    const [X, Y] = part(true);
    for (let i = 0; i < 60; i++) {
      const b = home(i + 1, X + (i % 10), Y + Math.floor(i / 10) * 2);
      joinEstate(b, l);
      l.push(b);
    }
    for (const b of l) expect(siblings(b, l)).toBeLessThanOrEqual(programme(b));
    const models = new Set(l.map((b) => b.g)).size;
    expect(models).toBeGreaterThan(3);
    expect(models).toBeLessThan(35);
  });
  it('ailleurs chaque maison a son allure, à quelques jumelles près', () => {
    const l: Home[] = [];
    const [X, Y] = part(false);
    for (let i = 0; i < 100; i++) {
      const b = home(i + 1, X + (i % 10), Y + Math.floor(i / 10));
      joinEstate(b, l);
      l.push(b);
    }
    for (const b of l) expect(siblings(b, l)).toBeLessThan(3);
    expect(new Set(l.map((b) => b.g)).size).toBeGreaterThan(75);
  });
  it('une partie seulement de chaque ville est bâtie en série', () => {
    for (let city = 0; city < 4; city++) {
      let n = 0;
      for (let i = 0; i < MAP * MAP; i++) if (planned({ x: i % MAP, y: Math.floor(i / MAP), city })) n++;
      expect(n / MAP ** 2).toBeGreaterThan(0.22);
      expect(n / MAP ** 2).toBeLessThan(0.46);
    }
  });
  it('ni la taille, ni l’époque, ni la distance, ni une autre ville ne se mélangent', () => {
    const [x, y] = part(true),
      first = home(1, x + 1, y + 1);
    // Neither the last of its programme nor on the edge of its district.
    while (programme(first) < 4 || !joinEstate(home(2, x + 2, y + 1), [first])) first.g++;
    for (const o of [{ n: 2 }, { lv: 2 }, { e: 2050 }, { city: 1 }, { x: x + 9 }, { type: 'com' as const }])
      expect(joinEstate(home(3, x + 2, y + 1, o), [first])).toBe(false);
  });
  it('une famille qui bâtit pour elle a une maison à part', () => {
    for (let g = 1; g < 300; g += 7) {
      const b = home(1, 5, 5, { g });
      oneOff(b);
      expect(programme(b)).toBe(1);
      expect(joinEstate(home(2, 6, 5), [b])).toBe(false);
    }
  });
  it('en jeu, des résidences aux logements identiques côtoient des rues variées', () => {
    const { w } = withPlayer(7);
    run(w, YEAR * 2);
    const q = twinned(w);
    expect(q.all).toBeGreaterThan(60);
    expect(q.share).toBeGreaterThan(0.2);
    expect(q.share).toBeLessThan(0.7);
    expect(q.models).toBeGreaterThan(q.all / 4);
    // Every estate keeps one design, floors included. Two towns may draw the same number: those are two estates.
    const by = new Map<string, string>();
    for (const b of w.buildings.values()) {
      if (b.type !== 'res' || programme(b) < 2) continue;
      const key = `${b.city}/${b.g}/${b.lv}`,
        look = `${b.s} ${b.e} ${b.f} ${b.v} ${b.n}`;
      expect(by.get(key) ?? look).toBe(look);
      by.set(key, look);
    }
  });
});
