import { DAYS_PER_YEAR, MOVE_KEYS } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { demoDTO, ecoDTO } from '../src/census.ts';
import { die, population } from '../src/sim/city.ts';
import { createWorld } from '../src/sim/engine.ts';
import { departures, surge, wavesDaily } from '../src/sim/moves.ts';
import { makeAgent, setHome } from '../src/sim/people.ts';
import type { City, World } from '../src/sim/world.ts';
import { run } from './helpers.ts';

const total = (o: object) => Object.values(o).reduce((n: number, v) => n + v, 0);
/** A couple in good health, living in the first home of the city. */
function couple(w: World, c: City) {
  const home = w.of(c.id, 'res')[0],
    a = makeAgent(w, c.id, 28, { sex: 1 }),
    b = makeAgent(w, c.id, 29, { sex: 0 });
  a.partner = b.id;
  b.partner = a.id;
  setHome(w, a, home);
  setHome(w, b, home);
  return { a, b, home };
}

describe('naissances', () => {
  it('l’enfant naît au terme de la grossesse, même si son père est mort entre-temps', () => {
    const w = createWorld(42),
      c = w.cities[1];
    run(w, 4);
    const { a, b, home } = couple(w, c);
    a.due = w.day + 3;
    a.sire = b.id;
    population(w, c);
    expect(a.kids).toHaveLength(0);
    die(w, c, b, 'maladie');
    w.tick += 3 * 144;
    a.need.health = 90;
    population(w, c);
    expect(a.kids.length).toBeGreaterThan(0);
    const k = w.agents.get(a.kids[0])!;
    expect(k.born).toBe(w.day);
    expect(k.home).toBe(home.id);
    expect(k.parents).toContain(a.id);
    expect(a.due).toBe(0);
    expect(c.flows.born).toBeGreaterThan(0);
    expect(c.flows.died).toBeGreaterThan(0);
  });
  it('personne n’accouche sans avoir été enceinte neuf mois', () => {
    const w = createWorld(7);
    let soonest = 99;
    for (let d = 0; d < 20; d++) {
      const known = new Set(w.agents.keys());
      run(w, 1);
      for (const a of w.agents.values()) if (a.due && !known.has(-a.id)) soonest = Math.min(soonest, a.due - w.day);
      if (d < 17) expect(w.cities.reduce((n, c) => n + c.flows.born, 0)).toBe(0);
    }
    expect(soonest).toBeGreaterThanOrEqual(0);
  });
});

describe('migrations humaines', () => {
  it('on part vers la ville qui offre ce qui manque : ici, du travail', () => {
    const w = createWorld(42);
    run(w, 6);
    const [, from, to, other] = w.cities;
    for (const c of w.cities) Object.assign(c, { linked: true, mood: 60, alert: 0 });
    Object.assign(from, { jobs: 40, employed: 40 });
    Object.assign(to, { jobs: 120, employed: 40, cap: 500, pop: 80 });
    Object.assign(other, { jobs: 40, employed: 40, cap: 500, pop: 80 });
    w.cities[0].founded = false;
    // Everybody else is happy at work.
    for (const a of w.people(from.id)) Object.assign(a, { mood: 80, money: 9000 });
    const jobless = Array.from({ length: 30 }, () => {
      const a = makeAgent(w, from.id, 30);
      setHome(w, a, w.of(from.id, 'res')[0]);
      return Object.assign(a, { money: 0, mood: 60, edu: 1 });
    });
    w.pollution.fill(0);
    w.danger.fill(0);
    for (let d = 0; d < 120; d++) departures(w, from);
    const gone = jobless.filter((a) => a.city === to.id);
    expect(gone.length).toBeGreaterThan(20);
    expect(jobless.filter((a) => a.city === other.id)).toHaveLength(0);
    expect(gone[0].story.at(-1)![1]).toContain('travail');
    expect(from.flows.out.work).toBe(to.flows.in.work);
  });
  it('un événement lointain amène une vague de familles, puis tout se calme', () => {
    const w = createWorld(42);
    w.tick = 144 * 30;
    w.opts.immigration = 3;
    for (let n = 0; n < 400 && !w.wave; n++) wavesDaily(w);
    expect(surge(w)).toBeGreaterThan(1);
    w.tick += 144 * 13;
    expect(surge(w)).toBe(1);
  });
});

describe('recensement', () => {
  it('compte juste, sans exposer de secret, et tourne la page chaque année', () => {
    const w = createWorld(42);
    run(w, DAYS_PER_YEAR + 2);
    for (const c of w.cities) {
      if (!c.founded) continue;
      const d = demoDTO(w, c.id)!;
      expect(total(d.women) + total(d.men)).toBe([...w.people(c.id)].length);
      expect(d.full).toBe(true);
      expect(total(d.in)).toBeGreaterThan(0);
      for (const k of [...Object.keys(d.in), ...Object.keys(d.out)]) expect(MOVE_KEYS).toContain(k);
    }
    expect(demoDTO(w, 99)).toBe(null);
    const e = ecoDTO(w);
    expect(e.list.find((s) => s.k === 'rabbit')!.n).toBeGreaterThan(0);
    expect(e.days).toHaveLength(e.list[0].curve.length);
  });
});
