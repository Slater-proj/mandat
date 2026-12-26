import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { AXES, BONDS, CULTURE_IDS, CULTURES, cultureOf, FAITHS, gulf, MINDS, mindFrom } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { mercy, resentment, subdue } from '../src/sim/bonds.ts';
import { apply } from '../src/sim/commands.ts';
import { createWorld } from '../src/sim/engine.ts';
import { grudge, heritageDaily, mainFaith, taste } from '../src/sim/heritage.ts';
import { makeAgent } from '../src/sim/people.ts';
import { canDeclare, declareWar, endWar } from '../src/sim/war.ts';
import { type City, deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, same, withPlayer, YEAR } from './helpers.ts';

const mean = (w: World, c: City, i: number) => {
  let n = 0,
    s = 0;
  for (const a of w.people(c.id)) {
    n++;
    s += a.op[i];
  }
  return s / n;
};
const settled = (seed = 42) => {
  const w = createWorld(seed);
  w.opts.wars = 0;
  run(w, 6);
  return w;
};

describe('peuples et mentalités', () => {
  it('chaque culture est complète, et deux cultures différentes ne pensent pas pareil', () => {
    for (const k of CULTURE_IDS) {
      const c = cultureOf(k);
      expect(FAITHS[c.faith], k).toBeTruthy();
      expect(
        c.myths.every((m) => m.includes('%')),
        k,
      ).toBe(true);
      expect(Object.keys(c.lean).every((a) => (AXES as readonly string[]).includes(a))).toBe(true);
      expect(gulf(k, k)).toBe(0);
      for (const o of CULTURE_IDS) if (o !== k) expect(gulf(k, o), `${k} ${o}`).toBeGreaterThan(0.12);
    }
  });
  it('les villes d’une région ont des cultures distinctes et un récit fondateur', () => {
    const w = createWorld(7);
    expect(new Set(w.cities.map((c) => c.folk)).size).toBe(w.cities.length);
    for (const c of w.cities.filter((q) => q.founded)) expect(c.tales[0][1]).toContain(c.name);
  });
  it('grandir quelque part déteint sur les idées et sur la foi', () => {
    const w = settled(),
      [a, b] = [w.cities[1], w.cities[2]];
    a.folk = 'grove';
    b.folk = 'ember';
    for (const c of [a, b]) for (let i = 0; i < 250; i++) makeAgent(w, c.id, 30);
    expect(mean(w, a, 0)).toBeGreaterThan(mean(w, b, 0) + 12);
    expect(mainFaith(w, a)).toBe(CULTURES.grove.faith);
    expect(mainFaith(w, b)).toBe(CULTURES.ember.faith);
    expect(taste(a, 'coal')).toBeLessThan(taste(b, 'coal'));
  });
  it('les maires ne raisonnent pas tous pareil', () => {
    const usual = { amb: 50, soc: 50, hon: 50, agr: 50, con: 50, cha: 50 };
    expect(mindFrom({ ...usual, amb: 80, agr: 85 })).toBe('conqueror');
    expect(mindFrom({ ...usual, hon: 85, soc: 75, agr: 15 })).toBe('shepherd');
    expect(mindFrom({ ...usual, con: 15, agr: 80 })).toBe('hothead');
    const w = settled(),
      seen = new Set<string>();
    for (let i = 0; i < 400; i++) seen.add(mindFrom(makeAgent(w, 1, 40).tr));
    expect(seen.size).toBeGreaterThanOrEqual(Object.keys(MINDS).length - 1);
  });
  it('un joueur choisit ses origines au début, plus après', () => {
    const { w, c } = withPlayer();
    expect(apply(w, c, { k: 'folk', id: c.folk }).ok).toBe(false);
    const other = CULTURE_IDS.find((k) => k !== c.folk)!;
    expect(apply(w, c, { k: 'folk', id: other }).ok).toBe(true);
    expect(c.plu.style).toBe(cultureOf(other).style);
    expect(c.tales).toHaveLength(1);
    c.since = w.day - 60;
    expect(apply(w, c, { k: 'folk', id: 'mason' }).ok).toBe(false);
  });
});

describe('rancunes', () => {
  it('une guerre laisse une rancune qui porte un nom et dure des années', () => {
    const w = settled(),
      [a, b] = [w.cities[1], w.cities[2]];
    declareWar(w, a, b, 'land');
    endWar(w, w.wars[0], -1, 'essai');
    expect(b.feuds[0]).toMatchObject({ city: a.id, cause: 'war', wars: 1 });
    const from = w.day,
      saved = serialize(w);
    // One period of five years may stay quiet by luck, not four of them.
    let acts = 0;
    for (let k = 1; k <= 4; k++) {
      const v = deserialize(saved),
        c = v.cities[b.id];
      v.rng.state = k * 7919;
      for (let i = 0; i < 5 * YEAR; i++) {
        v.tick += 144;
        heritageDaily(v);
      }
      expect(v.day - from).toBe(5 * YEAR);
      acts += c.feuds[0].acts;
      expect(c.relations[a.id]).toBeLessThan(50);
    }
    expect(acts).toBeGreaterThan(0);
  });
  it('elle s’éteint quand plus rien ne la nourrit', () => {
    const w = settled(),
      c = w.cities[1];
    grudge(w, c, 2, 30, 'border');
    expect(c.feuds).toHaveLength(1);
    c.rancor[2] = 4;
    heritageDaily(w);
    expect(c.feuds).toHaveLength(0);
    expect(c.tales.at(-1)![1]).toContain('tourne la page');
  });
});

describe('domination', () => {
  const colony = () => {
    const w = settled(),
      [L, c] = [w.cities[1], w.cities[2]];
    L.folk = 'ember';
    c.folk = 'grove';
    subdue(w, L, c, 'colony');
    return { w, L, c };
  };
  it('gagner une guerre coloniale soumet le vaincu, qui paie chaque jour', () => {
    const w = settled(),
      [a, b] = [w.cities[1], w.cities[2]];
    declareWar(w, a, b, 'colony');
    endWar(w, w.wars[0], a.id, 'essai');
    expect(b.bond).toMatchObject({ lord: a.id, kind: 'colony', share: BONDS.colony.share });
    b.money = 20000;
    // A dreamer may set a colony free on the first morning: this one keeps what it won.
    a.mind = 'conqueror';
    run(w, 2);
    expect(b.bond!.paid).toBeGreaterThan(0);
    expect(b.feuds[0].cause).toBe('yoke');
  });
  it('une ville soumise ne décide plus de ses guerres ni de ses alliances, et sa suzeraine la protège', () => {
    const { w, L, c } = colony();
    expect(canDeclare(w, c, w.cities[3])).toContain(L.name);
    expect(canDeclare(w, L, c)).toContain('soumise');
    expect(canDeclare(w, w.cities[3], c)).toContain('protégée');
    expect(apply(w, c, { k: 'pact', city: 3, on: true }).ok).toBe(false);
  });
  it('la colère monte plus vite sous une colonie lourde que sous un joug léger', () => {
    const { w, L, c } = colony(),
      hard = resentment(w, c);
    apply(w, L, { k: 'bond', city: c.id, do: 'loosen' });
    apply(w, L, { k: 'bond', city: c.id, do: 'share', v: 0 });
    expect(c.bond!.kind).toBe('vassal');
    expect(resentment(w, c)).toBeLessThan(hard - 0.4);
  });
  it('se révolter ouvre une guerre d’indépendance ; la gagner libère, la perdre serre le joug', () => {
    for (const won of [true, false]) {
      const { w, L, c } = colony();
      expect(apply(w, c, { k: 'bond', city: 0, do: 'revolt' }).ok).toBe(true);
      expect(w.wars[0].goal).toBe('free');
      endWar(w, w.wars[0], won ? c.id : L.id, 'essai');
      if (won) expect(c.bond).toBeNull();
      else expect(c.bond?.kind).toBe('colony');
    }
  });
  it('un suzerain occupé ailleurs ne retient personne', () => {
    const { w, L, c } = colony();
    declareWar(w, L, w.cities[3], 'land');
    expect(apply(w, c, { k: 'bond', city: 0, do: 'revolt' }).msg).toContain('libre');
    expect(c.bond).toBeNull();
  });
  it('demander gentiment peut suffire, et rendre la liberté fait une amie', () => {
    const { w, L, c } = colony();
    L.mind = 'conqueror';
    const cold = mercy(w, c);
    L.mind = 'shepherd';
    expect(mercy(w, c)).toBeGreaterThan(cold + 0.3);
    const before = c.relations[L.id];
    expect(apply(w, L, { k: 'bond', city: c.id, do: 'free' }).ok).toBe(true);
    expect(c.relations[L.id]).toBeGreaterThan(before);
    expect(apply(w, L, { k: 'bond', city: c.id, do: 'free' }).ok).toBe(false);
  });
  it('personne ne donne d’ordres à une ville qui ne lui appartient pas', () => {
    const { w, c } = colony();
    expect(apply(w, w.cities[3], { k: 'bond', city: c.id, do: 'free' }).ok).toBe(false);
    expect(c.bond).not.toBeNull();
  });
  it('se sauvegarde à l’identique', () => {
    const { w } = colony();
    same(serialize(deserialize(serialize(w))), serialize(w));
  });
});

it('une partie 1.2 reçoit cultures, mentalités et récits, et garde ses rancunes', () => {
  const w = deserialize(
    gunzipSync(fs.readFileSync(new URL('./fixtures/world-v15.json.gz', import.meta.url))).toString(),
  );
  for (const c of w.cities) {
    expect(CULTURES).toHaveProperty(c.folk);
    expect(MINDS).toHaveProperty(c.mind);
    expect(c.bond).toBeNull();
    if (c.founded) expect(c.tales).toHaveLength(1);
  }
  run(w, 2);
  expect(w.cities[1].feuds[0].city).toBe(2);
  same(serialize(deserialize(serialize(w))), serialize(w));
});
