import { altitude, CELLS, cx, idx, type LineDTO, MAP, pointAt, roundTrip, vehicleAt } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { motorway, platforms, railway } from '../src/sim/governor.ts';
import { around, beside, clash, network, refreshLines, transportDaily } from '../src/sim/transport.ts';
import type { Building, World } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

/** Drops a finished station on open ground near a city. */
function station(w: World, city: number, x: number, y: number) {
  for (let q = -1; q <= 2; q++)
    for (let p = -1; p <= 2; p++) {
      const i = idx(x + p, y + q);
      if (w.at[i]) w.removeBuilding(w.buildings.get(w.at[i])!);
      w.height[i] = 9;
      w.road[i] = 0;
    }
  const b = w.addBuilding(city, 'station', x, y);
  b.ready = 0;
  b.on = true;
  return b;
}
const track = (w: World, x0: number, x1: number, y: number) => {
  for (let x = x0; x <= x1; x++) w.setRail(idx(x, y), 2);
};

describe('les trains', () => {
  it('deux gares reliées par des rails ont une ligne, qui s’arrête si la voie est coupée', () => {
    const { w } = withPlayer(42);
    station(w, 0, 60, 80);
    station(w, 1, 90, 80);
    track(w, 62, 89, 80);
    refreshLines(w);
    const l = w.lines.find((q) => q.k === 'train');
    expect(l).toBeDefined();
    expect([l!.a, l!.b].sort()).toEqual([0, 1]);
    w.setRail(idx(75, 80), 0);
    refreshLines(w);
    expect(w.lines.some((q) => q.k === 'train')).toBe(false);
  });
  it('rapportent, transportent, et s’arrêtent en temps de guerre', () => {
    const { w } = withPlayer(42);
    run(w, 5);
    station(w, 0, 60, 80);
    station(w, 1, 90, 80);
    track(w, 62, 89, 80);
    for (const b of [...w.of(0, 'station'), ...w.of(1, 'station')]) b.on = true;
    transportDaily(w);
    const l = w.lines.find((q) => q.k === 'train')!;
    expect(l.on).toBe(true);
    w.wars.push({ a: 0, b: 1 } as World['wars'][number]);
    refreshLines(w);
    expect(l.id).toBe(w.lines.find((q) => q.k === 'train')!.id);
    expect(w.lines.find((q) => q.k === 'train')!.on).toBe(false);
  });
  it('dix-sept gares font un réseau, pas une ligne par paire de gares', () => {
    // Three towns in a row, every station within reach of every other one and of the edge of the map.
    const l = Array.from({ length: 17 }, (_, n) => ({ id: n + 1, city: n % 3, x: (n % 3) * 50 + n }) as Building),
      way = (n: number) => Array<number>(n + 4).fill(0),
      pairs = l.flatMap((a, n) => [
        ...l.slice(n + 1).map((b) => ({ a, b: b as Building | null, path: way(Math.abs(a.x - b.x)) })),
        { a, b: null, path: way(a.x) },
      ]),
      kept = network(pairs),
      between = kept.filter((p) => p.b);
    expect(pairs.length).toBe(153);
    expect(kept.length).toBeLessThan(24);
    // Everybody is served, and one can go from any station to any other.
    const seen = new Set([1]);
    for (let k = 0; k < 17; k++)
      for (const { a, b } of between) if (seen.has(a.id) || seen.has(b!.id)) seen.add(a.id).add(b!.id);
    expect(seen.size).toBe(17);
    for (const [p, q] of [
      [0, 1],
      [1, 2],
      [0, 2],
    ])
      expect(between.some(({ a, b }) => (a.city === p && b!.city === q) || (a.city === q && b!.city === p))).toBe(true);
    expect(kept.filter((p) => !p.b)).toHaveLength(3);
  });
  it('ne se percutent jamais, même quand trois gares partagent la voie', () => {
    const { w } = withPlayer(42);
    station(w, 0, 40, 80);
    station(w, 1, 75, 80);
    station(w, 2, 110, 80);
    track(w, 42, 109, 79);
    refreshLines(w);
    const l = w.lines.filter((q) => (q.k === 'train' || q.k === 'freight') && !q.full);
    expect(l.length).toBeGreaterThan(2);
    for (const a of l) for (const b of l) if (a !== b) expect(clash(a, b), `${a.id} et ${b.id}`).toBe(0);
  });
  it('les avions se partagent la piste, un seul à la fois', () => {
    const { w } = withPlayer(42);
    for (const [c, x, y] of [
      [0, 40, 40],
      [1, 100, 50],
      [2, 60, 110],
    ]) {
      for (let q = 0; q < 4; q++)
        for (let p = 0; p < 4; p++) {
          const i = idx(x + p, y + q);
          if (w.at[i]) w.removeBuilding(w.buildings.get(w.at[i])!);
        }
      Object.assign(w.addBuilding(c, 'intl', x, y), { ready: 0, on: true });
    }
    refreshLines(w);
    const l = w.lines.filter((q) => q.k === 'flight' && !q.full);
    expect(l.length).toBeGreaterThan(5);
    for (const a of l) for (const b of l) if (a !== b) expect(clash(a, b), `${a.id} et ${b.id}`).toBe(0);
  });
  it('accélèrent et freinent sans à-coup', () => {
    const l = { k: 'train' as const, len: 60, b: 1 };
    let last = vehicleAt(l, 0, 0).d,
      speed = 0;
    for (let t = 0.5; t < roundTrip(l) * 2; t += 0.5) {
      const d = vehicleAt(l, 0, t).d,
        v = Math.abs(d - last) / 0.5;
      expect(v).toBeLessThan(3.2);
      expect(Math.abs(v - speed)).toBeLessThan(1.2);
      last = d;
      speed = v;
    }
  });
  it('deux avions qui se croisent ont chacun leur altitude, et un train ne gêne personne en l’air', () => {
    const l = (id: string, k: 'flight' | 'train', p: number[], fl = 0): LineDTO =>
      ({ id, k, a: 0, b: 1, p, len: 90, per: 400, ph: 0, fl, on: true, why: '', load: 0, cash: 0 }) as LineDTO;
    const we = [idx(20, 60), idx(110, 60)],
      ns = [idx(65, 15), idx(65, 105)];
    // Both reach the crossing at the very same time.
    expect(clash(l('a', 'flight', we), l('b', 'flight', ns))).toBeGreaterThan(0);
    expect(clash(l('a', 'flight', we), l('b', 'flight', ns, 1))).toBe(0);
    expect(clash(l('a', 'flight', we), l('b', 'train', ns))).toBe(0);
    // Outward and return flights never share a level.
    expect(altitude(l('a', 'flight', we), 45, true) - altitude(l('a', 'flight', we), 45, false)).toBeGreaterThan(1);
    expect(altitude(l('a', 'flight', we), 0, false)).toBe(0);
  });
  it('un point de la ligne suit les virages', () => {
    const p = [idx(10, 10), idx(20, 10), idx(20, 15)];
    expect(pointAt(p, 5)).toMatchObject({ x: 15, y: 10, dx: 1, dy: 0 });
    expect(pointAt(p, 12)).toMatchObject({ x: 20, y: 12, dx: 0, dy: 1 });
  });
});

describe('chantiers', () => {
  it('le maire pose et démonte des rails, jamais sous un bâtiment', () => {
    const { w, c } = withPlayer(42);
    c.money = 1e6;
    const hall = w.of(0, 'hall')[0];
    expect(apply(w, c, { k: 'rail', x0: hall.x, y0: hall.y, x1: hall.x, y1: hall.y }).ok).toBe(false);
    let i = 0;
    while (i < CELLS && !(w.owner[i] === 1 && !w.at[i] && !w.road[i] && !w.isWater(i))) i++;
    const at = { x0: cx(i), y0: (i / MAP) | 0, x1: cx(i), y1: (i / MAP) | 0 };
    expect(apply(w, c, { k: 'rail', ...at }).ok).toBe(true);
    expect(w.rail[i]).toBe(2);
    expect(apply(w, c, { k: 'bulldoze', ...at }).ok).toBe(true);
    expect(w.rail[i]).toBe(0);
  });
  it('une autoroute ne coupe pas une rue habitée', () => {
    const { w, c } = withPlayer(42);
    // Streets are the subject here, not what the town has learnt.
    w.opts.progress = 0;
    c.money = 1e6;
    run(w, 12);
    const b = w.of(0, 'res').find((q) => q.road >= 0)!;
    const at = { x0: cx(b.road), y0: (b.road / MAP) | 0, x1: cx(b.road), y1: (b.road / MAP) | 0 };
    c.money = 1e6;
    const r = apply(w, c, { k: 'road', level: 3, ...at });
    expect(r.ok).toBe(false);
    expect(r.msg).toContain('autoroute');
  });
  it('un maire automatique relie sa gare tout seul', () => {
    const { w } = withPlayer(42);
    run(w, 20);
    const c = w.cities[1];
    c.money = 1e6;
    let done = false;
    for (let r = 12; r < 26 && !done; r++)
      for (const [x, y] of [
        [c.x + r, c.y],
        [c.x - r, c.y],
        [c.x, c.y + r],
        [c.x, c.y - r],
      ])
        if (!done && x > 5 && y > 5 && x < MAP - 6 && y < MAP - 6 && !w.isWater(idx(x, y))) {
          station(w, 1, x, y);
          done = true;
        }
    refreshLines(w);
    expect(railway(w, c, 0)).toBe(true);
    refreshLines(w);
    expect(w.lines.some((l) => l.k === 'train' && l.a === 1)).toBe(true);
    // The rails run along the whole platform and a little further; the train stops there, not at the corner.
    platforms(w, c);
    refreshLines(w);
    const b = w.of(1, 'station')[0],
      side = around(b, 2, (i) => w.rail[i] > 0);
    expect(side.filter((i) => beside(b, 2, i)).length).toBeGreaterThanOrEqual(2);
    expect(side).toContain(w.lines.find((l) => l.k === 'train' && l.a === 1)!.p[0]);
    const laid = w.rail.reduce((n, q) => n + (q ? 1 : 0), 0);
    platforms(w, c);
    expect(w.rail.reduce((n, q) => n + (q ? 1 : 0), 0)).toBe(laid);
    expect(() => motorway(w, c)).not.toThrow();
  });
});
