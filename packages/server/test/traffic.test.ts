import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { type BType, CAR_PARKS, MAP, ROAD_CAPACITY, WATER } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { createWorld } from '../src/sim/engine.ts';
import { evacuate } from '../src/sim/fire.ts';
import { go, LITTLE, load } from '../src/sim/mind.ts';
import { bottleneck, circled, hunted, park, parkingDaily, parkingOf, room, unpark } from '../src/sim/parking.ts';
import { unclog } from '../src/sim/steward.ts';
import { refreshLines } from '../src/sim/transport.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { run } from './helpers.ts';

/** One town, a month old, and helpers to look at it. */
const saved = (() => {
  const w = createWorld(42);
  run(w, 30);
  return serialize(w);
})();
const town = () => {
  const w = deserialize(saved);
  return { w, c: w.cities[1] };
};

describe('circulation', () => {
  it('les conducteurs contournent une rue bloquée, sans jamais se perdre', () => {
    const w = grown(),
      c = w.cities[0],
      H = w.of(c.id, 'hall')[0];
    let turned = 0;
    for (const b of w.of(c.id, 'res')) {
      const before = w.roads.drive(b.road, H.road);
      if (!before || before.length < 8) continue;
      const mid = before[before.length >> 1];
      w.traffic[mid] = ROAD_CAPACITY[w.road[mid]] * 5;
      w.roads.watch();
      const after = w.roads.drive(b.road, H.road)!;
      expect(after[0]).toBe(b.road);
      expect(after[after.length - 1]).toBe(H.road);
      if (!after.includes(mid)) turned++;
      w.traffic[mid] = 0;
      w.roads.watch();
    }
    expect(turned).toBeGreaterThan(0);
  });
  it('à durée égale, chacun a son chemin, et le garde', () => {
    const { w } = town();
    let ways = 0;
    // A small town may have a single way between any two houses: every town of the region has its say.
    for (const c of w.cities) {
      const l = w.of(c.id, 'res').filter((b) => b.road >= 0);
      for (const a of l.filter((_, i) => i % 3 === 0))
        for (const b of l.filter((_, i) => i % 5 === 1)) {
          const all = [0, 1, 2, 3, 4, 5, 6, 7].map((h) => w.roads.drive(a.road, b.road, h));
          if (!all[0]) continue;
          const cost = (p: number[]) => p.slice(1).reduce((n, i) => n + [0, 4, 3, 2][w.road[i]], 0);
          ways = Math.max(ways, new Set(all.map((p) => p!.join())).size);
          expect(w.roads.drive(a.road, b.road, 5)).toEqual(all[5]);
          // Different, never longer.
          w.traffic.fill(0);
          w.roads.watch();
          expect(new Set([0, 1, 2, 3, 4, 5, 6, 7].map((h) => cost(w.roads.drive(a.road, b.road, h)!))).size).toBe(1);
        }
    }
    expect(ways).toBeGreaterThan(1);
  });
  it('un maire élargit la rue la plus engorgée', () => {
    const { w, c } = town();
    c.pop = 400;
    c.traffic = 40;
    c.money = 20000;
    const i = w.road.findIndex((v, k) => v === 1 && w.owner[k] === c.id + 1);
    w.traffic[i] = 400;
    expect(bottleneck(w, c)).not.toBeNull();
    for (let k = 0; k < 60 && w.road[i] === 1; k++) unclog(w, c, 0);
    expect(w.road[i]).toBe(2);
    expect(c.money).toBeLessThan(20000);
  });
});
describe('ce que l’on porte', () => {
  it('dit d’où l’on vient ou ce que l’on va faire', () => {
    expect(load(1, 'shop', 'home', null)).toBe(1);
    expect(load(1, 'home', 'study', null)).toBe(2);
    expect(load(3, 'home', 'work', null)).toBe(3);
    expect(load(1, 'home', 'leisure', null)).toBeUndefined();
    const w = grown();
    // A whole day, half an hour at a time: hands are not full at every moment.
    const seen = [];
    for (let i = 0; i < 48; i++) {
      run(w, 1 / 48);
      seen.push(...w.trips.values());
    }
    expect(seen.some((t) => t.h)).toBe(true);
    // Only walkers have something in hand. On wheels, shopping alone is worth a word: it is in the boot.
    expect(seen.every((t) => !t.h || t.m === 0 || t.h === 1)).toBe(true);
  });
});
/** A town that has already grown: a new one has too few drivers and children. */
const grown = () =>
  deserialize(gunzipSync(fs.readFileSync(new URL('./fixtures/world-v7.json.gz', import.meta.url))).toString());
describe('allers et retours', () => {
  it('on rentre avec ce qui attend dehors, jamais avec une voiture restée à la maison', () => {
    const w = grown();
    run(w, 1);
    w.newTrips = [];
    const was = new Map<number, number>();
    let back = 0;
    for (let i = 0; i < 288; i++) {
      const out = new Map([...w.agents.values()].map((a) => [a.id, a.at !== a.home]));
      run(w, 1 / 144);
      for (const t of w.newTrips) {
        const a = w.agents.get(t.i);
        if (!a || a.act === 'arrive') continue;
        if (out.get(a.id) && was.has(a.id) && (t.m === 1 || t.m === 4)) {
          expect(was.get(a.id)).toBe(t.m);
          back++;
        }
        was.set(a.id, t.m);
      }
      w.newTrips = [];
    }
    expect(back).toBeGreaterThan(20);
  });
  it('les tout-petits ne sortent qu’avec un parent, ou pour l’école', () => {
    const w = grown();
    run(w, 1);
    w.newTrips = [];
    let seen = 0;
    for (let i = 0; i < 432; i++) {
      run(w, 1 / 144);
      for (const t of w.newTrips) {
        const a = w.agents.get(t.i);
        if (!a || w.age(a) >= 6 || a.at === a.home || a.act === 'study' || a.act === 'arrive') continue;
        expect(w.parentAt(a)).toBe(true);
        seen++;
      }
      w.newTrips = [];
    }
    expect(seen).toBeGreaterThan(5);
  });
  it('devant les flammes, un tout-petit part avec un parent ou reste avec lui', () => {
    const w = grown();
    let seen = 0;
    for (const b of [...w.buildings.values()]) {
      const small = b.res.map((id) => w.agents.get(id)!).filter((a) => w.age(a) < LITTLE);
      if (!small.length) continue;
      const family = new Set([...small, ...small.flatMap((a) => a.parents.map((id) => w.agents.get(id)!))]);
      for (const a of family) if (a) Object.assign(a, { at: b.id, jail: 0, act: 'home' });
      evacuate(w, b);
      for (const a of small) {
        if (!a.parents.some((id) => b.res.includes(id))) continue;
        expect(w.parentAt(a)).toBe(true);
        seen++;
      }
    }
    expect(seen).toBeGreaterThan(10);
  });
});
describe('stationnement', () => {
  it('chaque place prise est rendue, et une rue pleine renvoie au parking voisin, puis nulle part', () => {
    const { w, c } = town(),
      b = w.of(c.id, 'com')[0],
      crowd = [...w.people(c.id)].slice(0, 60);
    w.parked.clear();
    w.lots.clear();
    w.seek.clear();
    for (const t of Object.keys(CAR_PARKS) as BType[]) for (const l of w.of(c.id, t)) w.removeBuilding(l);
    const found = crowd.map((a) => park(w, a, b));
    expect(found.filter((q) => q === b)).toHaveLength(room(b));
    expect(found.filter((q) => !q)).toHaveLength(60 - room(b));
    // Next door, a car park opens.
    const lot = w.addBuilding(c.id, 'carpark', b.x + 2, b.y + 2);
    lot.ready = 0;
    lot.on = true;
    lot.road = b.road;
    expect(park(w, crowd[59], b)).toBe(lot);
    expect(parkingOf(w, c)).toEqual([0, 1, CAR_PARKS.carpark]);
    for (const a of crowd) unpark(w, a);
    expect(w.lots.size).toBe(0);
    expect(w.parked.size).toBe(0);
  });
  it('les conducteurs déçus se font entendre, puis on oublie', () => {
    const { w, c } = town(),
      b = w.of(c.id, 'com')[0];
    w.seek.clear();
    for (let i = 0; i < 8; i++) circled(w, b);
    expect(hunted(w, c)).toEqual({ n: 8, at: b });
    for (let d = 0; d < 6; d++) parkingDaily(w);
    expect(hunted(w, c)).toEqual({ n: 0, at: null });
  });
  it('les voitures garées sont celles de gens qui sont vraiment partis de chez eux', () => {
    const { w } = town();
    run(w, 2.5);
    for (const [id, at] of w.parked) {
      const a = w.agents.get(id)!;
      expect(a.car).toBeTruthy();
      expect(w.buildings.has(at)).toBe(true);
    }
    const a = w.agents.get([...w.parked.keys()][0])!;
    expect(a).toBeDefined();
    go(w, a, 'sleep', w.buildings.get(a.home) ?? null, 2);
    expect(w.parked.has(a.id)).toBe(false);
    expect(MAP).toBe(160);
  });
});
describe('ports', () => {
  it('un port s’ouvre par l’eau, quel que soit le côté où elle se trouve', () => {
    for (const [dx, dy] of [
      [-1, 0],
      [4, 0],
      [0, -1],
      [0, 4],
    ]) {
      const { w, c } = town(),
        x = 60,
        y = 60;
      // A canal from one side of the quay straight to the edge of the map.
      for (const b of [...w.buildings.values()])
        if (Math.abs(b.y - y) < 9 || Math.abs(b.x - x) < 9) w.removeBuilding(b);
      w.height.fill(WATER + 2);
      const [sx, sy] = [Math.sign(dx), Math.sign(dy)];
      for (let X = x + dx, Y = y + dy; X >= 0 && Y >= 0 && X < MAP && Y < MAP; X += sx, Y += sy)
        w.height[Y * MAP + X] = WATER - 1;
      const port = w.addBuilding(c.id, 'port', x, y);
      port.ready = 0;
      port.on = true;
      refreshLines(w);
      expect(
        w.lines.some((l) => l.k === 'cargo'),
        `eau en ${dx},${dy}`,
      ).toBe(true);
    }
  });
});
