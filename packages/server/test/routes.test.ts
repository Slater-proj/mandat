import { busAt, idx, METRO_POP, ROUTES } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { absorb, secede } from '../src/sim/ages.ts';
import { apply } from '../src/sim/commands.ts';
import { lineFor, routesDaily } from '../src/sim/routes.ts';
import { refreshLines, transportDaily } from '../src/sim/transport.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

/** A straight street on flat ground, with a depot at one end. */
function street(seed = 42) {
  const { w, c } = withPlayer(seed);
  c.money = 50000;
  const y = c.y + 12,
    x0 = c.x - 14;
  for (let x = x0 - 3; x <= x0 + 28; x++)
    for (let q = -4; q <= 2; q++) {
      const i = idx(x, y + q);
      if (w.at[i]) w.removeBuilding(w.buildings.get(w.at[i])!);
      w.height[i] = 9;
      w.tree[i] = 0;
      w.owner[i] = 1;
      if (w.road[i]) w.setRoad(i, 0);
    }
  for (let x = x0; x <= x0 + 26; x++) w.setRoad(idx(x, y), 1);
  const b = w.addBuilding(0, 'bus', x0, y - 3);
  b.ready = 0;
  b.on = true;
  const at = (n: number) => idx(x0 + n, y);
  return { w, c, b, at, stops: [at(2), at(12), at(24)] };
}

describe('les lignes tracées à la main', () => {
  it('s’ouvrent arrêt après arrêt, remplacent la tournée du dépôt, et se ferment', () => {
    const { w, c, stops } = street();
    refreshLines(w);
    expect(w.lines.filter((l) => l.k === 'bus' && !l.route).length).toBeLessThanOrEqual(1);
    const cash = c.money,
      r = apply(w, c, { k: 'route', type: 'bus', stops });
    expect(r).toMatchObject({ ok: true });
    expect(cash - c.money).toBe(450);
    refreshLines(w);
    const l = w.lines.find((q) => q.route === w.routes[0].id)!;
    expect(l).toMatchObject({ on: true, k: 'bus', veh: 2 });
    expect(l.len).toBeCloseTo(22, 0);
    expect(w.lines.filter((q) => q.a === 0 && q.k === 'bus')).toHaveLength(1);
    expect(apply(w, c, { k: 'dropRoute', id: w.routes[0].id }).ok).toBe(true);
    refreshLines(w);
    expect(w.lines.some((q) => q.route)).toBe(false);
  });
  it('refusent un arrêt hors de la rue, chez le voisin, ou une ligne sans dépôt', () => {
    const { w, c, b, at, stops } = street(),
      tryIt = (l: number[], type: 'bus' | 'tram' = 'bus') => apply(w, c, { k: 'route', type, stops: l }).ok;
    expect(tryIt([at(2), at(2)])).toBe(false);
    expect(tryIt([at(2), at(3)])).toBe(false);
    expect(tryIt([at(2) - 160, at(12)])).toBe(false);
    w.owner[at(24)] = 2;
    expect(tryIt(stops)).toBe(false);
    w.owner[at(24)] = 1;
    w.removeBuilding(b);
    expect(tryIt(stops)).toBe(false);
  });
  it('un tramway paie ses rails, mais pas deux fois les mêmes', () => {
    const { w, c, at, stops } = street();
    const first = apply(w, c, { k: 'route', type: 'tram', stops });
    expect(first.ok).toBe(true);
    const id = w.routes[0].id,
      more = apply(w, c, { k: 'route', id, type: 'tram', stops: [...stops, at(26)] });
    expect(more.ok).toBe(true);
    expect(more.cost).toBeLessThan(first.cost! / 3);
  });
  it('comptent leurs vrais voyageurs, dans la limite des places', () => {
    const { w, c, at, stops } = street();
    apply(w, c, { k: 'route', type: 'bus', stops, veh: 1 });
    refreshLines(w);
    const r = w.routes[0];
    expect(lineFor(w, at(3), at(22))).toMatchObject({ a: 0 });
    // Same stop at both ends: walking is quicker.
    expect(lineFor(w, at(2), at(3))).toBeNull();
    r.now = [r.live!, 5, 0];
    expect(lineFor(w, at(3), at(22))).toBeNull();
    routesDaily(w);
    expect(r.riders[1]).toBe(5);
    expect(r.cash).toBeGreaterThan(0);
    expect(r.now).toEqual([0, 0, 0]);
  });
  it('s’arrêtent si une rue est coupée, et le disent', () => {
    const { w, c, at, stops } = street();
    apply(w, c, { k: 'route', type: 'bus', stops });
    refreshLines(w);
    w.setRoad(at(7), 0);
    refreshLines(w);
    const l = w.lines.find((q) => q.route)!;
    expect(l.on).toBe(false);
    expect(l.why).toContain('coupée');
    transportDaily(w);
    expect(w.routes[0].cost).toBe(0);
  });
  it('survivent à une sauvegarde sans rien changer à la suite', () => {
    const { w, c, stops } = street();
    apply(w, c, { k: 'route', type: 'bus', stops });
    run(w, 2);
    const a = deserialize(serialize(w));
    expect(serialize(a)).toBe(serialize(w));
    run(w, 1);
    run(a, 1);
    expect(serialize(a)).toBe(serialize(w));
  });
  it('changer le tracé remet le compteur de chaque arrêt à zéro', () => {
    const { w, c, at, stops } = street();
    apply(w, c, { k: 'route', type: 'bus', stops });
    const r = w.routes[0];
    r.now[0] = 7;
    const four = [at(2), at(9), at(16), at(24)];
    expect(apply(w, c, { k: 'route', type: 'bus', id: r.id, stops: four }).ok).toBe(true);
    expect(r.now).toEqual([0, 0, 0, 0]);
    expect(r.riders).toHaveLength(4);
  });
  it('ferment quand un arrêt passe à une ville devenue indépendante', () => {
    const { w, c, stops } = street(),
      B = w.cities[1];
    apply(w, c, { k: 'route', type: 'bus', stops });
    absorb(w, c, B);
    expect(w.routes).toHaveLength(1);
    // Seen from so far away, every street is closer to the new city.
    c.x = 1000;
    secede(w, c, B.id, 'Neuve');
    expect(w.owner[stops[2]]).toBe(B.id + 1);
    expect(w.routes).toHaveLength(0);
  });
  it('un métro va tout droit sous les maisons, dans une grande ville seulement, et n’a pas besoin de dépôt', () => {
    const { w, c, b, at, stops } = street(),
      dig = (l: number[]) => apply(w, c, { k: 'route', type: 'metro', stops: l });
    w.removeBuilding(b);
    c.pop = METRO_POP - 1;
    expect(dig(stops).ok).toBe(false);
    c.pop = METRO_POP;
    // Two stations side by side, or the same one twice, make no sense.
    expect(dig([at(2), at(4), at(20)]).ok).toBe(false);
    expect(dig([at(2), at(12), at(2)]).ok).toBe(false);
    expect(dig(stops)).toMatchObject({ ok: true, cost: 3 * ROUTES.metro.stop + 23 * ROUTES.metro.cell });
    // The street is cut between two stations: nobody notices down there.
    w.setRoad(at(7), 0);
    c.power = [100, 60];
    refreshLines(w);
    const l = w.lines.find((q) => q.k === 'metro')!;
    expect(l).toMatchObject({ on: true, p: stops });
    expect(l.len).toBeCloseTo(22, 5);
    expect(lineFor(w, at(2), at(24))?.r.k).toBe('metro');
    // No current, no train. No street above a station, no way in.
    c.power = [10, 60];
    refreshLines(w);
    expect(w.lines.find((q) => q.k === 'metro')).toMatchObject({ on: false, why: 'Plus de courant' });
    c.power = [100, 60];
    w.setRoad(at(12), 0);
    refreshLines(w);
    expect(w.lines.find((q) => q.k === 'metro')!.on).toBe(false);
  });
  it('chaque bus dort au dépôt, en sort pour son service et y rentre, sans jamais sauter d’un endroit à l’autre', () => {
    const { w, c, b, stops } = street();
    // Right on the street this time.
    w.removeBuilding(b);
    w.addBuilding(0, 'bus', b.x, b.y + 1).ready = 0;
    apply(w, c, { k: 'route', type: 'bus', stops: [...stops].reverse(), veh: 4 });
    refreshLines(w);
    const l = w.lines.find((q) => q.route)!;
    expect(l.yard?.len).toBeGreaterThan(0);
    for (let n = 0; n < 4; n++) {
      const seen = new Set<string>();
      let was = busAt(l, n, 0);
      for (let t = 0; t < 288; t += 0.1) {
        const v = busAt(l, n, t),
          step = `${was.at}>${v.at}`;
        seen.add(v.at);
        if (v.at === was.at) {
          if (v.at !== 'bay' && was.at !== 'bay') expect(Math.abs(v.d - was.d)).toBeLessThan(0.3);
        } else expect(['bay>out', 'out>line', 'line>in', 'in>bay', 'in>out']).toContain(step);
        // Onto the line where the way from the depot ends.
        if (step === 'out>line' && v.at === 'line') expect(v.d).toBeLessThan(0.5);
        if (step === 'line>in' && was.at === 'line') expect(was.d).toBeLessThan(0.5);
        was = v;
      }
      expect([...seen].sort()).toEqual(['bay', 'in', 'line', 'out']);
    }
  });
});
