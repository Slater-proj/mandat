import { CELLS, cx, cy, isTrack, ROADWORKS, stageOf, stretchOf, TICKS_PER_DAY, TRACK } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { step } from '../src/sim/engine.ts';
import { layTrack } from '../src/sim/lots.ts';
import { mendCost, streetsDaily } from '../src/sim/roadworks.ts';
import { deserialize, serialize, type World } from '../src/sim/world.ts';
import { withPlayer } from './helpers.ts';

const streets = (w: World, city = 0) =>
  Array.from({ length: CELLS }, (_, i) => i).filter((i) => w.road[i] && w.owner[i] === city + 1 && !isTrack(w.surf[i]));
const age = (w: World, days: number) => {
  for (let d = 0; d < days; d++) {
    w.tick += TICKS_PER_DAY;
    streetsDaily(w);
  }
};

describe('voirie', () => {
  it('une rue calme tient plus de dix ans avant ses premiers nids-de-poule', () => {
    const { w, c } = withPlayer(),
      l = streets(w);
    c.roadworks = 0;
    for (const i of l) w.surf[i] = 0;
    w.traffic.fill(0);
    age(w, 24 * 5);
    expect(l.every((i) => stageOf(w.surf[i]) < 2)).toBe(true);
    age(w, 24 * 6);
    expect(l.every((i) => stageOf(w.surf[i]) < 3)).toBe(true);
    expect(c.streets).toBeLessThan(90);
  });
  it('les poids lourds et le gel vont plus vite que le temps', () => {
    const { w, c } = withPlayer(),
      l = streets(w);
    c.roadworks = 0;
    for (const i of l) w.surf[i] = 0;
    w.traffic.fill(0);
    const half = l.filter((_, k) => k % 2);
    for (const i of half) w.traffic[i] = 9999;
    age(w, 100);
    const mean = (q: number[]) => q.reduce((s, i) => s + w.surf[i], 0) / q.length;
    expect(mean(half)).toBeGreaterThan(mean(l.filter((_, k) => !(k % 2))) * 1.8);
  });
  it('l’entretien courant garde les rues praticables, et se paie', () => {
    const { w, c } = withPlayer(),
      l = streets(w);
    c.money = 1e6;
    c.roadworks = 1;
    for (const i of l) w.surf[i] = 70;
    age(w, 1);
    expect(c.mended).toBeGreaterThan(0);
    age(w, 60);
    expect(l.every((i) => w.surf[i] < ROADWORKS[1].from + 4)).toBe(true);
    // Without money, the crew stays at home.
    for (const i of l) w.surf[i] = 90;
    c.money = 0;
    age(w, 5);
    expect(l.every((i) => w.surf[i] >= 90)).toBe(true);
  });
  it('on répare une section choisie, une seule fois, au prix de son état', () => {
    const { w, c } = withPlayer(),
      i = streets(w)[0],
      at = { x0: cx(i), y0: cy(i), x1: cx(i), y1: cy(i) };
    c.money = 5000;
    w.surf[i] = 40;
    const light = mendCost(w, i);
    w.surf[i] = 95;
    expect(mendCost(w, i)).toBeGreaterThan(light);
    const price = mendCost(w, i);
    expect(apply(w, c, { k: 'mend', ...at }).ok).toBe(true);
    expect(c.money).toBe(5000 - price);
    expect(w.surf[i]).toBe(0);
    expect(apply(w, c, { k: 'mend', ...at }).ok).toBe(false);
  });
  it('un chemin de terre se goudronne comme une rue neuve', () => {
    const { w, c } = withPlayer(),
      i = streets(w)[3];
    layTrack(w, i);
    expect(w.surf[i]).toBe(TRACK);
    expect(mendCost(w, i)).toBe(0);
    c.money = 5000;
    expect(apply(w, c, { k: 'road', x0: cx(i), y0: cy(i), x1: cx(i), y1: cy(i), level: 1 }).ok).toBe(true);
    expect(isTrack(w.surf[i])).toBe(false);
    expect(c.money).toBeLessThan(5000);
  });
  it('refaire un tronçon s’arrête aux carrefours, et goudronne un chemin entier', () => {
    const { w, c } = withPlayer(),
      i = streets(w).find((j) => stretchOf(j, w.road, w.surf).length > 3)!,
      l = stretchOf(i, w.road, w.surf),
      at = { x0: cx(i), y0: cy(i), x1: cx(i), y1: cy(i) };
    c.money = 1e5;
    for (const j of streets(w)) w.surf[j] = 60;
    expect(apply(w, c, { k: 'mend', ...at, all: true }).ok).toBe(true);
    expect(l.every((j) => w.surf[j] === 0)).toBe(true);
    expect(streets(w).filter((j) => w.surf[j] === 60).length).toBe(streets(w).length - l.length);
    for (const j of l) layTrack(w, j);
    expect(apply(w, c, { k: 'mend', ...at, all: true }).ok).toBe(true);
    expect(stretchOf(i, w.road, w.surf).every((j) => !isTrack(w.surf[j]))).toBe(true);
  });
  it('l’état des rues et le plan se gardent d’une partie à l’autre', () => {
    const { w, c } = withPlayer();
    expect(apply(w, c, { k: 'roadworks', v: 2 }).ok).toBe(true);
    step(w, { present: () => true });
    const x = deserialize(serialize(w));
    expect(x.cities[0].roadworks).toBe(2);
    expect([...x.surf]).toEqual([...w.surf]);
  });
});
