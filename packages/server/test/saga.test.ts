import {
  AGES,
  ATOM,
  ageOf,
  EVACUATED,
  exposed,
  flightOf,
  idx,
  launchOdds,
  MISSIONS,
  MUFFLED,
  SHOCK,
} from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { absorb, fall, resettle, secede, vacant } from '../src/sim/ages.ts';
import { detonate, disarm, forge, launch, shieldOf } from '../src/sim/atom.ts';
import { apply } from '../src/sim/commands.ts';
import { orbitDaily, orbitTick, startMission } from '../src/sim/orbit.ts';
import { setHome } from '../src/sim/people.ts';
import { fallout, LETTER, roar } from '../src/sim/thunder.ts';
import { declareWar, endWar, might } from '../src/sim/war.ts';
import { type City, deserialize, serialize } from '../src/sim/world.ts';
import { run, sound, withPlayer } from './helpers.ts';

/** A region of a year, and any building put on flat ground nearby without asking anybody. */
function region(seed = 42) {
  const { w, p } = withPlayer(seed);
  run(w, 30);
  const put = (c: City, type: 'silo' | 'spaceport' | 'sam', k = 0) => {
    const b = w.addBuilding(c.id, type, c.x + 8 + k * 6, c.y - 12);
    b.ready = 0;
    b.on = true;
    return b;
  };
  return { w, p, put, A: w.cities[1], B: w.cities[2] };
}

describe('âges des villes', () => {
  it('se gagnent par la population et les savoir-faire, et se perdent plus tard', () => {
    expect(ageOf(99, 30)).toBe(0);
    expect(ageOf(300, 0)).toBe(1);
    expect(ageOf(300, 4)).toBe(2);
    expect(ageOf(2000, 99)).toBe(AGES.length - 1);
    expect(ageOf(200, 4, 2)).toBe(2);
    expect(ageOf(150, 4, 2)).toBe(1);
  });
});
describe('chute et renaissance', () => {
  it('une ville tombe, la forêt la prend, d’autres la refondent sur ses ruines', () => {
    const { w, A } = region();
    const name = A.name,
      walls = [...w.buildings.values()].filter((b) => b.city === A.id && b.type !== 'hall').length;
    fall(w, A, 'emptied');
    sound(w);
    expect(A.founded).toBe(false);
    expect(w.owner.some((o) => o === A.id + 1)).toBe(false);
    expect([...w.buildings.values()].filter((b) => b.city === A.id && b.dead).length).toBe(walls);
    run(w, 40);
    sound(w);
    expect(w.lost[0]).toMatchObject({ name, why: 'emptied' });
    expect(vacant(w)).toBe(A);
    resettle(w, A, 'Nouvelle-Vie');
    // Its old streets are joined to the new ones: the houses opened up again have power and water.
    run(w, 1);
    // Those still being repaired wait for their materials, not for the mains.
    const cut = [...w.buildings.values()].filter(
      (b) => b.city === A.id && b.type === 'res' && !b.dead && b.why && b.why !== 'En chantier',
    );
    expect(cut.map((b) => b.why)).toEqual([]);
    run(w, 19);
    sound(w);
    expect(A.pop).toBeGreaterThan(40);
  });
  it('un joueur peut refonder sa ville disparue', () => {
    const { w, p } = region();
    fall(w, w.cities[0], 'burnt');
    expect(p.city).toBe(-1);
    resettle(w, vacant(w)!, 'Encore', p.id);
    expect(w.cities[0].founded).toBe(true);
    run(w, 3);
    sound(w);
  });
  it('une ville absorbée grossit le vainqueur, puis peut reprendre son indépendance', () => {
    const { w, A, B } = region();
    const all = A.pop + B.pop,
      name = B.name;
    absorb(w, A, B);
    sound(w);
    expect([...w.people(A.id)].length).toBe(all);
    expect(vacant(w)).toBeUndefined();
    run(w, 12);
    sound(w);
    secede(w, A, B.id, name);
    sound(w);
    expect(B.founded).toBe(true);
    expect(B.pop).toBeGreaterThan(5);
    run(w, 12);
    sound(w);
  });
  it('raser une ville isole le vainqueur', () => {
    const { w, A, B } = region();
    declareWar(w, A, B, 'raze');
    endWar(w, w.wars[0], A.id, 'test');
    expect(B.founded).toBe(false);
    expect(A.pariah).toBeGreaterThan(w.day + 100);
    expect(A.scar).toBe(w.day);
    sound(w);
    const r = apply(w, A, { k: 'deal', city: 3, kind: 'twin', sell: true, amount: 0, price: 0 });
    expect(r.ok).toBe(false);
  });
});
describe('arme atomique', () => {
  it('demande un silo, du minerai et du temps', () => {
    const { w, A, put } = region();
    A.money = 1e6;
    expect(forge(w, A).ok).toBe(false);
    put(A, 'silo');
    A.stock.uranium = 0;
    expect(forge(w, A).msg).toContain('uranium');
    A.stock.uranium = ATOM.uranium;
    expect(forge(w, A).ok).toBe(true);
    expect(launch(w, A, 5, 5).ok).toBe(false);
    w.opts.atom = 0;
    expect(forge(w, A).ok).toBe(false);
  });
  it('un tir appelle la riposte, ruine la terre, le ciel et la réputation', () => {
    const { w, A, B, put } = region();
    put(A, 'silo');
    put(B, 'silo');
    A.heads = B.heads = 1;
    declareWar(w, A, B, 'land');
    const pop = B.pop;
    expect(launch(w, A, B.x + 1, B.y + 1).ok).toBe(true);
    expect(w.salvos).toHaveLength(2);
    expect(B.heads).toBe(0);
    run(w, 1);
    expect(w.salvos).toHaveLength(0);
    expect([...w.people(B.id)].length).toBeLessThan(pop * 0.75);
    expect(w.fallout[idx(B.x + 1, B.y + 1)]).toBeGreaterThan(150);
    expect(w.dim).toBeGreaterThan(40);
    expect(A.pariah).toBeGreaterThan(w.day);
    sound(w);
    const before = w.fallout.reduce((n, v) => n + v, 0),
      again = deserialize(serialize(w));
    expect(again.fallout).toEqual(w.fallout);
    run(w, 24);
    sound(w);
    expect(w.fallout.reduce((n, v) => n + v, 0)).toBeLessThan(before);
    expect(w.era.k).toBe('ashes');
  });
  it('la défense aérienne arrête une partie des missiles, et désarmer apaise', () => {
    const { w, A, B, put } = region();
    expect(shieldOf(w, B)).toBe(0);
    for (let k = 0; k < 3; k++) put(B, 'sam', k);
    B.tech.done.push('shield');
    expect(shieldOf(w, B)).toBeGreaterThan(0.8);
    A.heads = 1;
    const r = B.relations[A.id];
    expect(disarm(w, A).ok).toBe(true);
    expect(B.relations[A.id]).toBeGreaterThan(r);
  });
  it('laisse la ville debout quand elle tombe loin', () => {
    const { w, B } = region(),
      n = w.agents.size;
    detonate(w, 2, 2, B.id);
    expect(w.agents.size).toBe(n);
  });
});
describe('conquête spatiale', () => {
  it('suit un ordre, coûte cher et finit par réussir', () => {
    const { w, A, put } = region();
    expect(startMission(w, A, 'sputnik', -1).msg).toContain('centre spatial');
    const pad = put(A, 'spaceport');
    w.opts.progress = 0;
    A.money = 1e6;
    expect(startMission(w, A, 'moon', -1).msg).toContain('Après');
    // A pad without staff or current waits, however long.
    expect(startMission(w, A, 'sputnik', -1).msg).toContain('Après');
    A.orbit.done.push('bench', 'hop');
    expect(startMission(w, A, 'sputnik', -1).ok).toBe(true);
    pad.on = false;
    for (let d = 0; d < 20; d++) orbitDaily(w, A);
    expect(A.orbit).toMatchObject({ cur: 'sputnik', left: MISSIONS.sputnik.days });
    // Each failure teaches: twelve attempts are plenty.
    pad.on = true;
    for (let t = 0; t < 12 && !A.orbit.done.includes('sputnik'); t++) {
      if (!A.orbit.cur) expect(startMission(w, A, 'sputnik', -1).ok).toBe(true);
      pad.hp = 100;
      w.weather.kind = 'clear';
      for (let d = 0; d < MISSIONS.sputnik.days; d++) orbitDaily(w, A);
      w.tick++;
      orbitTick(w);
      A.orbit.probe = 0;
      expect(A.orbit.cur).toBe('');
    }
    expect(A.orbit.done).toEqual(['bench', 'hop', 'sputnik']);
    expect(w.firsts.sputnik).toBe(A.name);
    expect(launchOdds(5, 6, 3)).toBeLessThan(1);
  });
  it('ramène le vaisseau du géant quelques jours après son départ', () => {
    const { w, A, put } = region();
    put(A, 'spaceport');
    A.orbit.aloft = 2;
    orbitDaily(w, A);
    expect(w.fx.some((f) => f.k === 'launch')).toBe(false);
    orbitDaily(w, A);
    const f = w.fx.find((q) => q.k === 'launch')!;
    expect(flightOf((f as { r: number }).r)).toEqual({ rocket: 'giant', end: 3 });
    expect(A.orbit.aloft).toBe(0);
  });
  it('donne aux anciennes parties les étapes ajoutées depuis', () => {
    const { w, A } = region();
    A.orbit.done = ['sputnik', 'relay', 'station', 'moon'];
    const B = deserialize(serialize(w)).cities[A.id];
    expect([...B.orbit.done].sort()).toEqual(['bench', 'giant', 'hop', 'moon', 'relay', 'sputnik', 'station']);
  });
});
describe('vivre sous les fusées', () => {
  /** A pad with a street of houses at a given distance from its middle. */
  const under = (far: number, seed = 42) => {
    const q = region(seed),
      pad = q.put(q.A, 'spaceport'),
      homes = [0, 1, 2, 3].map((i) => {
        const b = q.w.addBuilding(q.A.id, 'res', Math.round(pad.x + pad.n / 2 + far), pad.y + i * 2);
        return Object.assign(b, { ready: 0, why: '', on: true, born: 0, hp: 100, site: undefined });
      }),
      folk = [...q.w.people(q.A.id)].filter((a) => q.w.age(a) > 16).slice(0, 12);
    for (const [i, a] of folk.entries()) {
      setHome(q.w, a, homes[i % 4]);
      Object.assign(a, { trust: 60, at: homes[i % 4].id });
      a.need.health = 90;
    }
    q.w.weather.kind = 'clear';
    return { ...q, pad, homes, folk };
  };
  const trust = (l: { trust: number }[]) => l.reduce((s, a) => s + a.trust, 0) / l.length;
  it('près du pas de tir, les murs tremblent et les vitres tombent ; au loin, on n’entend rien', () => {
    const near = under(8),
      far = under(44);
    const a = roar(near.w, near.A, near.pad, 'giant');
    expect(a.panes).toBeGreaterThan(0);
    expect(a.bill).toBeGreaterThan(0);
    expect(trust(near.folk)).toBeLessThan(57);
    expect(near.A.orbit.anger).toBeGreaterThan(2);
    // Glass breaks, walls stand.
    expect(Math.min(...near.homes.map((b) => b.hp))).toBeGreaterThan(70);
    roar(far.w, far.A, far.pad, 'giant');
    expect(trust(far.folk)).toBe(60);
    // A small rocket bothers fewer people than the giant.
    const count = (r: 'light' | 'giant') => exposed(near.pad, near.w.buildings.values(), r).roar;
    expect(count('light')).toBeLessThanOrEqual(count('giant'));
    expect(SHOCK.giant.glass).toBeLessThan(SHOCK.giant.roar);
  });
  it('un mur d’eau et du double vitrage calment les voisins', () => {
    const loss = (mode: number, soft: number) => {
      const q = under(12);
      q.pad.mode = mode;
      q.A.orbit.soft = soft;
      roar(q.w, q.A, q.pad, 'medium');
      return 60 - trust(q.folk);
    };
    const plain = loss(0, 0);
    expect(plain).toBeGreaterThan(1);
    expect(loss(MUFFLED, 0)).toBeLessThan(plain * 0.7);
    expect(loss(0, 1)).toBeLessThan(plain * 0.6);
  });
  it('une explosion fait des dégâts chez les voisins, sans victime si le périmètre était évacué', () => {
    const open = under(7),
      safe = under(7);
    safe.pad.mode = EVACUATED;
    const a = fallout(open.w, open.A, open.pad, 'giant'),
      b = fallout(safe.w, safe.A, safe.pad, 'giant');
    sound(open.w);
    sound(safe.w);
    expect(a.hit).toBeGreaterThan(0);
    expect(a.hurt).toBeGreaterThan(0);
    expect(b).toMatchObject({ hurt: 0, dead: 0, lost: 0 });
    expect(open.A.orbit.probe).toBeGreaterThan(10);
    expect(open.A.orbit.anger).toBeGreaterThan(LETTER);
    open.A.money = 1e6;
    open.w.opts.progress = 0;
    expect(startMission(open.w, open.A, 'bench', -1).msg).toContain('Enquête');
  });
  it('reste rare : neuf tirs sur dix réussissent, et l’expérience compte', () => {
    expect(launchOdds(4, 2, 0)).toBeGreaterThan(0.9);
    expect(launchOdds(3, 0, 0)).toBeGreaterThan(0.8);
    expect(launchOdds(6, 40, 9)).toBeLessThan(1);
  });
  it('attend le beau temps, et les voisins en colère écrivent à la mairie', () => {
    const { w, A, pad } = under(9);
    pad.on = true;
    A.orbit.cur = 'bench';
    A.orbit.left = 1;
    w.weather.kind = 'storm';
    for (let d = 0; d < 4; d++) orbitDaily(w, A);
    expect(A.orbit).toMatchObject({ cur: 'bench', left: 0 });
    w.weather.kind = 'clear';
    orbitDaily(w, A);
    expect(A.orbit.cur).toBe('');
  });
});
describe('mémoire de la guerre', () => {
  it('grandit après une guerre et s’efface avec les générations', () => {
    const { w, A, B } = region();
    declareWar(w, A, B, 'tribute');
    endWar(w, w.wars[0], -1, 'test');
    run(w, 4);
    expect(A.witness).toBeGreaterThan(0.9);
    A.scar -= 24 * 45;
    run(w, 4);
    expect(A.witness).toBeLessThan(0.7);
    expect(might(w, A.id)).toBeGreaterThanOrEqual(0);
  });
});
