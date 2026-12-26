import {
  type BType,
  BUILDINGS,
  closing,
  FILMS,
  filmOf,
  idx,
  inMap,
  MATCH,
  nextShow,
  opened,
  ROSTERS,
  SHOWS,
  seated,
  TICKS_PER_HOUR,
  VENUE_TYPES,
  VENUES,
  type VenueType,
} from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { step } from '../src/sim/engine.ts';
import { goingOut, party, pay, stay, takings } from '../src/sim/outings.ts';
import { type Building, deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, same, withPlayer } from './helpers.ts';

/** A town of a month with every venue open, grown once and copied for each test. */
const grown = (() => {
  let json = '';
  return () => {
    if (!json) {
      const { w } = withPlayer(42);
      run(w, 24);
      const c = w.cities.filter((q) => q.founded).sort((a, b) => b.pop - a.pop)[0],
        hall = w.of(c.id, 'hall')[0];
      for (const t of VENUE_TYPES) {
        const b = put(w, c.id, t, hall);
        // Beside the town hall as far as walking goes: only the rules of going out are looked at.
        Object.assign(b, { ready: 0, on: true, road: hall.road });
      }
      json = serialize(w);
    }
    const w = deserialize(json);
    return { w, c: w.cities.filter((q) => q.founded).sort((a, b) => b.pop - a.pop)[0] };
  };
})();
const empty = (w: World, x: number, y: number) => {
  const k = idx(x, y);
  return inMap(x, y) && !w.at[k] && !w.road[k] && !w.rail[k] && !w.isWater(k);
};
function put(w: World, city: number, t: BType, near: Building) {
  const n = BUILDINGS[t].size;
  for (let r = 3; r < 60; r++)
    for (let a = 0; a < 48; a++) {
      const x = Math.round(near.x + Math.cos(a) * r),
        y = Math.round(near.y + Math.sin(a) * r);
      if (Array.from({ length: n * n }, (_, k) => empty(w, x + (k % n), y + ((k / n) | 0))).every(Boolean))
        return w.addBuilding(city, t, x, y);
    }
  throw new Error(`no room for ${t}`);
}
const go = (w: World, ticks: number, each?: () => void) => {
  for (let i = 0; i < ticks; i++) {
    // Staffing and power have tests of their own.
    for (const b of w.buildings.values()) if (b.type in VENUES) b.on = true;
    step(w, { present: () => false });
    each?.();
  }
};
const visitors = (w: World, city: number) =>
  [...w.people(city)].filter(
    (a) => a.act === 'leisure' && !w.onTheWay(a.id) && (w.buildings.get(a.at)?.type ?? '') in VENUES,
  );

describe('sorties', () => {
  it('le samedi, la ville vient voir le match, et rentre après le coup de sifflet', () => {
    const { w, c } = grown(),
      hall = w.of(c.id, 'hall')[0],
      b = put(w, c.id, 'stadium', hall),
      there = () => [...w.people(c.id)].filter((a) => a.at === b.id && a.act === 'leisure' && !w.onTheWay(a.id)).length,
      seen: number[] = [];
    Object.assign(b, { ready: 0, on: true, road: hall.road });
    w.gatherings = [];
    while (w.cal.day % 7 !== MATCH.day) go(w, 1);
    for (let i = 0; i < 24 * TICKS_PER_HOUR - 1; i++) {
      Object.assign(w.weather, { kind: 'clear', temp: 20, wind: 5 });
      b.on = true;
      go(w, 1);
      const h = Math.floor((w.tick % (24 * TICKS_PER_HOUR)) / TICKS_PER_HOUR);
      seen[h] = Math.max(seen[h] ?? 0, there());
    }
    const crowd = seen[MATCH.from + 1];
    expect(crowd).toBeGreaterThan(Math.max(6, c.pop * 0.05));
    expect(crowd).toBeGreaterThan((seen[11] ?? 0) * 2);
    expect(seen[MATCH.to + 2]).toBeLessThan(crowd / 2);
  });
  it('chaque lieu a son métier, ses heures, son prix et son public', () => {
    for (const t of VENUE_TYPES) {
      const v = VENUES[t];
      expect(ROSTERS[t]?.length, t).toBeGreaterThan(0);
      for (const [a, b] of [v.open, v.off]) expect(b - a, t).toBeGreaterThan(4);
      expect(v.price).toBeGreaterThan(0);
      expect(Math.max(...v.ages)).toBeGreaterThan(1);
      expect(opened(t, closing(t, false), false)).toBe(false);
    }
    expect(opened('hall', 3, false)).toBe(true);
  });
  it('au cinéma, on attend dehors jusqu’à la séance', () => {
    expect(nextShow(18)).toBeCloseTo(1);
    expect(nextShow(17)).toBe(-1);
    const came = 18 * TICKS_PER_HOUR;
    expect(seated(came, came + 3)).toBe(false);
    expect(seated(came, SHOWS[2] * TICKS_PER_HOUR)).toBe(true);
    // One film every six days, and never a hole in the programme.
    expect(filmOf(3, 0)).toBe(filmOf(3, 5));
    expect(filmOf(3, 0)).not.toBe(filmOf(3, 6));
    expect(new Set(Array.from({ length: FILMS.length }, (_, k) => filmOf(3, k * 6))).size).toBe(FILMS.length);
  });
  it('l’âge, la bourse, la pluie et l’heure décident', () => {
    const { w, c } = grown(),
      a = [...w.people(c.id)].find((q) => w.age(q) > 25 && w.age(q) < 60)!;
    const seen = (h: number, sky: number, who = a, age = w.age(who)) =>
      new Set(Array.from({ length: 400 }, () => goingOut(w, who, age, h, true, sky)?.type));
    a.money = 500;
    expect(seen(15.5, 1).size).toBeGreaterThan(4);
    for (const t of ['pitch', 'range'] as const) expect(seen(15.5, 0.2).has(t)).toBe(false);
    expect(seen(15.5, 1, a, 14).has('range')).toBe(false);
    a.money = 0;
    expect([...seen(15.5, 1)]).toEqual([undefined]);
    a.money = 500;
    expect([...seen(4, 1)]).toEqual([undefined]);
  });
  it('on y va en famille et entre amis, jamais au-delà de la fermeture', () => {
    const { w, c } = grown(),
      l = [...w.people(c.id)].filter((q) => w.age(q) >= 18),
      b = w.of(c.id, 'bowling')[0],
      a = l.find((q) => q.friends.length > 2)!;
    const all = party(w, a, b, () => true);
    expect(all.length).toBeLessThan(VENUES.bowling.party);
    expect(new Set(all).size).toBe(all.length);
    expect(all).not.toContain(a);
    expect(party(w, a, b, () => false)).toEqual([]);
    for (let i = 0; i < 50; i++) expect(stay(w, b, 22.5, true)).toBeLessThanOrEqual(1.5);
  });
  it('chacun paie sa place, et la caisse revient à la ville le lendemain', () => {
    const { w, c } = grown(),
      b = w.of(c.id, 'cinema')[0],
      a = [...w.people(c.id)].find((q) => w.age(q) >= 18)!;
    a.money = 100;
    pay(w, a, b);
    expect(a.money).toBe(92);
    expect(takings(b)).toBe(8);
    expect(b.out).toBe('1 entrée hier');
    expect(takings(b)).toBe(0);
  });
  it('le week-end remplit les salles, et tout le monde est dehors après la fermeture', () => {
    const { w, c } = grown();
    while (!w.cal.weekend) go(w, 1);
    c.fete = undefined as never;
    let most = 0,
      late = 0;
    go(w, 288, () => {
      const l = visitors(w, c.id);
      most = Math.max(most, l.length);
      for (const a of l) {
        const t = w.buildings.get(a.at)!.type;
        // Some come a little early; whoever slips in at the last minute has half an hour.
        const from = VENUES[t as VenueType][w.cal.weekend ? 'off' : 'open'][0];
        if (w.cal.hour > closing(t, w.cal.weekend) + 0.5 || w.cal.hour < from - 1) late++;
      }
    });
    expect(most).toBeGreaterThan(5);
    expect(late).toBe(0);
  });
  it('une partie rechargée un samedi soir continue à l’identique', () => {
    const { w } = grown();
    while (!w.cal.weekend || w.cal.hour < 18) go(w, 1);
    const x = deserialize(serialize(w));
    go(w, 60);
    go(x, 60);
    same(serialize(x), serialize(w));
  });
});
