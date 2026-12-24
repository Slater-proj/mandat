// Motorways: two carriageways driven one way, bridges, tunnels and interchanges.
import { CELLS, cx, cy, idx, opposite, partner, planExit, trace } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { undo } from '../src/sim/edit.ts';
import type { World } from '../src/sim/world.ts';
import { withPlayer } from './helpers.ts';

function start() {
  const s = withPlayer(42);
  s.c.money = 1e6;
  s.w.divine = true;
  for (let y = 15; y <= 75; y++)
    for (let x = 15; x <= 90; x++) {
      const i = idx(x, y);
      if (s.w.at[i]) s.w.removeBuilding(s.w.buildings.get(s.w.at[i])!);
      s.w.height[i] = 9;
      s.w.road[i] = s.w.rail[i] = s.w.span[i] = s.w.tree[i] = s.w.wall[i] = 0;
      s.w.owner[i] = s.c.id + 1;
    }
  s.w.roads.bump();
  const road = (level: 1 | 2 | 3, x0: number, y0: number, x1: number, y1: number, o = {}) =>
    apply(s.w, s.c, { k: 'road', level, x0, y0, x1, y1, ...o }, s.p);
  return { ...s, road };
}
/** Every step of a way follows the traffic: on a carriageway, `out` of a cell is where one goes. */
const drive = (w: World, a: number, b: number) => w.roads.drive(a, b);

describe('autoroutes', () => {
  it('ont deux chaussées côte à côte, sans se toucher, quel que soit le virage', () => {
    for (const r of [2, 4, 9])
      for (const [x, y] of [
        [60, 50],
        [20, 55],
        [60, 20],
        [18, 18],
      ])
        for (const turn of [false, true]) {
          const l = trace('corner', 40, 38, x, y, r, turn),
            t = opposite(l),
            own = new Set(l);
          expect(t.some((i) => own.has(i))).toBe(false);
          expect(new Set(t).size).toBe(t.length);
          for (let k = 1; k < t.length; k++)
            expect(Math.abs(cx(t[k]) - cx(t[k - 1])) + Math.abs(cy(t[k]) - cy(t[k - 1]))).toBe(1);
        }
  });
  it('relie deux rues, à l’aller comme au retour, chacun sur sa chaussée', () => {
    const { w, road } = start();
    road(1, 20, 25, 20, 40);
    road(1, 60, 25, 60, 40);
    expect(road(3, 20, 30, 60, 30)).toMatchObject({ ok: true });
    const [a, b] = [idx(20, 38), idx(60, 38)],
      go = drive(w, a, b)!,
      come = drive(w, b, a)!;
    expect(go.filter((i) => w.road[i] === 3).every((i) => cy(i) === 30)).toBe(true);
    expect(come.filter((i) => w.road[i] === 3).every((i) => cy(i) === 29)).toBe(true);
    expect(partner(w, idx(40, 30))).toBe(idx(40, 29));
    // A street that ends against the fence joins nothing.
    road(1, 40, 38, 40, 31);
    expect(drive(w, idx(40, 38), b)).toBeNull();
    // It does when it arrives on the motorway itself, from the right: a slip road.
    expect(road(1, 40, 38, 40, 30).ok).toBe(true);
    expect(road(1, 45, 20, 45, 30).ok).toBe(false);
    expect(drive(w, idx(40, 38), b)).not.toBeNull();
  });
  it('se franchit par un pont, un tunnel, et enjambe ce qui existe déjà', () => {
    const { w, c, road } = start();
    road(1, 20, 25, 20, 40);
    road(1, 60, 25, 60, 40);
    road(1, 40, 15, 40, 45);
    expect(apply(w, c, { k: 'rail', x0: 50, y0: 15, x1: 50, y1: 45 }).ok).toBe(true);
    expect(road(3, 20, 30, 60, 30)).toMatchObject({ ok: true });
    // Over the street and the track, both left alone.
    for (const x of [40, 50]) for (const y of [29, 30]) expect(w.span[idx(x, y)]).toBe(4);
    expect(w.road[idx(40, 30)]).toBe(1);
    expect(w.rail[idx(50, 30)]).toBeGreaterThan(0);
    expect(drive(w, idx(20, 38), idx(60, 38))).not.toBeNull();
    expect(drive(w, idx(40, 40), idx(40, 18))).toHaveLength(23);
    expect(drive(w, idx(40, 40), idx(60, 38))).toBeNull();
    // Streets drawn across later climb over, or dive under.
    expect(road(1, 28, 15, 28, 45)).toMatchObject({ ok: true });
    expect([26, 27, 28, 29, 30, 31, 32, 33, 34].map((y) => w.span[idx(28, y)])).toEqual([1, 2, 3, 4, 4, 3, 2, 1, 0]);
    expect(road(2, 34, 15, 34, 45, { pass: 'under' })).toMatchObject({ ok: true });
    expect([16, 17, 18, 19, 30, 44].map((y) => w.span[idx(34, y)])).toEqual([5, 6, 7, 8, 8, 5]);
    for (const x of [28, 34]) {
      const l = drive(w, idx(x, 15), idx(x, 45))!;
      expect(l).toHaveLength(31);
      expect(l.some((i) => i >= CELLS)).toBe(true);
      expect(drive(w, idx(x, 15), idx(20, 38))).toBeNull();
    }
    expect(road(1, 24, 15, 24, 31, {})).toMatchObject({ ok: false });
  });
  it('un échangeur dessert les deux sens, et s’annule d’un coup', () => {
    const { w, c, p, road } = start();
    road(1, 16, 20, 16, 45);
    road(1, 80, 20, 80, 45);
    expect(road(3, 16, 30, 80, 30).ok).toBe(true);
    expect(planExit(idx(18, 30), { ...w, road: w.road, wet: () => false } as never).why).not.toBe('');
    expect(apply(w, c, { k: 'exit', x: 45, y: 30 }, p)).toMatchObject({ ok: true });
    const spot = idx(45, 34),
      west = idx(16, 40),
      east = idx(80, 40);
    for (const end of [west, east])
      for (const [a, b] of [
        [spot, end],
        [end, spot],
      ]) {
        const l = drive(w, a, b)!;
        expect(l, `${a} ${b}`).not.toBeNull();
        // Nobody drives against the traffic.
        for (const i of l)
          if (i < CELLS && w.road[i] === 3) expect(cy(i)).toBe((end === east) === (a === spot) ? 30 : 29);
      }
    expect(apply(w, c, { k: 'exit', x: 47, y: 30 }, p).ok).toBe(false);
    expect(undo(w, p.id).ok).toBe(true);
    expect(w.span.some((v) => v > 0)).toBe(false);
  });
  it('se prolonge par son bout, et se démolit chaussée par paire', () => {
    const { w, c, p, road } = start();
    road(1, 20, 25, 20, 40);
    expect(road(3, 20, 30, 40, 30).ok).toBe(true);
    expect(road(3, 40, 30, 60, 30).ok).toBe(true);
    road(1, 70, 20, 70, 40);
    // Whichever carriageway one starts from.
    expect(road(3, 60, 29, 70, 29)).toMatchObject({ ok: true });
    expect(drive(w, idx(20, 38), idx(70, 38))).not.toBeNull();
    expect(drive(w, idx(70, 38), idx(20, 38))).not.toBeNull();
    apply(w, c, { k: 'bulldoze', only: 'road', x0: 50, y0: 30, x1: 50, y1: 30 }, p);
    expect([w.road[idx(50, 30)], w.road[idx(50, 29)]]).toEqual([0, 0]);
  });
});
