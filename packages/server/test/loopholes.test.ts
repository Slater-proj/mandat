import { CLASH, MAP } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { cityDTO } from '../src/dto.ts';
import { absorb, fall, resettle, secede } from '../src/sim/ages.ts';
import { apply } from '../src/sim/commands.ts';
import { contractsDaily } from '../src/sim/contracts.ts';
import { force } from '../src/sim/council.ts';
import { exile } from '../src/sim/exile.ts';
import { igniteTree } from '../src/sim/fire.ts';
import { departures } from '../src/sim/moves.ts';
import { household, isAdult, moveCity, removeAgent } from '../src/sim/people.ts';
import { install } from '../src/sim/politics.ts';
import { roleAct } from '../src/sim/roles.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { run, sound, withPlayer } from './helpers.ts';

/** A few weeks of ordinary life: everybody has a home and a job. */
const grown = () => {
  const g = withPlayer(42);
  run(g.w, 30);
  return g;
};
describe('les charges ne partent pas avec les valises', () => {
  const { w } = grown(),
    o = w.cities[1],
    mayor = () => w.agents.get(o.mayorAgent)!;
  it('la famille du maire reste en ville, même mécontente', () => {
    const who = o.mayorAgent,
      spouse = [...w.people(o.id)].find((a) => isAdult(w, a) && a.id !== who && a.id !== o.deputy.agent)!;
    for (const id of [mayor().partner, spouse.partner]) {
      const x = w.agents.get(id);
      if (x) x.partner = 0;
    }
    mayor().partner = spouse.id;
    spouse.partner = who;
    expect(household(w, spouse).map((a) => a.id)).toContain(who);
    for (let i = 0; i < 400 && w.agents.has(who) && mayor().city === o.id; i++) {
      Object.assign(spouse, { mood: 1, home: 0 });
      departures(w, o);
    }
    expect(o.mayorAgent).toBe(who);
    expect(w.agents.get(who)?.city).toBe(o.id);
    expect(w.agents.get(spouse.id)?.city).toBe(o.id);
  });
  it('un maire, un bras droit ou un candidat qui s’en va laisse sa place', () => {
    const l = [...w.people(o.id)].filter((a) => isAdult(w, a) && a.id !== o.mayorAgent && a.id !== o.deputy.agent),
      add = (id: number) => o.candidates.push({ id, player: 0, name: 'X', promises: [], push: 0, poll: 0, stand: {} });
    add(l[0].id);
    add(l[1].id);
    moveCity(w, [l[0]], w.cities[0]);
    removeAgent(w, l[1]);
    expect(o.candidates).toEqual([]);
    o.electionDay = w.day + 90;
    o.player = 0;
    moveCity(w, [mayor()], w.cities[0]);
    expect(o.mayorAgent).toBe(0);
    expect(o.electionDay).toBe(w.day + 11);
    const d = w.agents.get(o.deputy.agent);
    if (d) removeAgent(w, d);
    expect(o.deputy.agent).toBe(0);
  });
});
describe('sauvegarde', () => {
  it('un incendie relu brûle comme il aurait brûlé', () => {
    const { w } = withPlayer(42);
    w.dry = 90;
    // Snow would put it out.
    Object.assign(w.weather, { kind: 'clear', until: 1e9, next: [] });
    for (let i = 3000, n = 0; i < w.tree.length && n < 40; i += 97) if (igniteTree(w, i)) n++;
    run(w, 1 / 12);
    expect(w.flames.size).toBeGreaterThan(20);
    const again = deserialize(serialize(w));
    run(w, 1 / 6);
    run(again, 1 / 6);
    expect(again.rng.state).toBe(w.rng.state);
    expect([...again.burn]).toEqual([...w.burn]);
  });
});
describe('failles', () => {
  it('reprendre une mairie sans vote ne rend ni célèbre ni expérimenté', () => {
    const { w, c, p } = grown(),
      { fame, terms } = p;
    w.opts.takeover = 1;
    for (let i = 0; i < 3; i++) {
      exile(w, p, { k: 'exile', id: 'resign', city: c.id });
      w.tick += 144 * 40;
      expect(exile(w, p, { k: 'exile', id: 'takeover', city: c.id }).ok).toBe(true);
    }
    expect(p.city).toBe(c.id);
    expect([p.fame, p.terms]).toEqual([fame, terms]);
  });
  it('emprunter pour rembourser aussitôt n’améliore pas la note', () => {
    const { w, c } = grown();
    c.money = 50000;
    const { credit } = c;
    expect(apply(w, c, { k: 'loan', from: 'bank', city: -1, sum: 1000, days: 48 }).ok).toBe(true);
    apply(w, c, { k: 'repay', id: c.loans[0].id });
    expect(c.credit).toBe(credit);
  });
  it('un commerce se rachète au prix où il se revend', () => {
    const { w, c, p } = grown();
    c.player = 0;
    p.city = -1;
    p.mode = 'citizen';
    p.job = 'entrepreneur';
    for (const b of w.of(c.id, 'com')) Object.assign(b, { owner: 0, lv: 3, cash: 9000 });
    expect(w.of(c.id, 'com').length).toBeGreaterThan(0);
    p.fund = 9000;
    expect(roleAct(w, p, 'buyshop').ok).toBe(true);
    expect(roleAct(w, p, 'sellshop').ok).toBe(true);
    expect(p.fund).toBe(9000);
  });
  it('passer en force ne permet pas deux ordonnances contraires', () => {
    const { w, c } = grown(),
      [a, b] = CLASH[0];
    c.policies = [a];
    c.council = [{ id: [...w.people(c.id)][0].id, g: 0, fav: 0 }];
    expect(force(w, c, b).msg).toContain('Incompatible');
    expect(c.policies).toEqual([a]);
    expect(c.cool.force ?? 0).toBeLessThanOrEqual(w.day);
  });
  it('une ville disparue ne remporte plus de marché', () => {
    const { w } = grown(),
      o = w.cities[1];
    w.contracts = [
      {
        id: 9,
        title: 'Test',
        stat: 'work',
        reward: 100,
        days: 20,
        until: w.day,
        winner: -1,
        bids: { 1: 0 },
        scores: {},
      },
    ] as never;
    fall(w, o, 'emptied');
    contractsDaily(w);
    expect(w.contracts.some((k) => k.winner === 1)).toBe(false);
  });
  it('une ville refondée rase la rue qui traversait ses ruines', () => {
    const { w } = grown(),
      o = w.cities[1];
    fall(w, o, 'emptied');
    const i = (o.y + 1) * MAP + o.x + 1;
    w.setRoad(i, 1);
    resettle(w, o, 'Renouveau');
    expect(w.of(o.id, 'hall')[0].x).toBe(o.x + 1);
    expect(w.road[i]).toBe(0);
    sound(w);
  });
  it('un bras droit qui vit du mauvais côté de la nouvelle frontière perd sa place', () => {
    const { w } = grown(),
      [by, c] = [w.cities[2], w.cities[1]],
      { name } = c;
    absorb(w, by, c);
    const far = [...w.people(by.id)].find((a) => {
      const b = w.buildings.get(a.home);
      return b && isAdult(w, a) && Math.hypot(b.x - c.x, b.y - c.y) < 6;
    })!;
    by.deputy.agent = far.id;
    secede(w, by, c.id, name);
    expect(far.city).toBe(c.id);
    expect(by.deputy.agent).toBe(0);
  });
  it('élu ailleurs, un maire laisse à son bras droit une ville entière', () => {
    const { w, c, p } = grown(),
      second = c.deputy.agent;
    expect(second).toBeGreaterThan(0);
    c.promises = ['healthcare'];
    c.candidates = [{ id: -p.id, player: p.id, name: p.name, promises: [], push: 0, poll: 0, stand: {} }];
    install(w, w.cities[1], p.id, 0, []);
    expect(p.city).toBe(1);
    expect(c.mayorAgent).toBe(second);
    expect(c.deputy.agent).not.toBe(second);
    expect([c.promises, c.candidates]).toEqual([[], []]);
    expect(cityDTO(w, c, p, false).mine).toBeUndefined();
  });
});
