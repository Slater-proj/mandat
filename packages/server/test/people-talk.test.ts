import { AXES, GESTURES } from '@mandat/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { suits } from '../src/sim/careers.ts';
import { createWorld } from '../src/sim/engine.ts';
import { classOf } from '../src/sim/estate.ts';
import { feeling } from '../src/sim/feelings.ts';
import { gesture, helpFor } from '../src/sim/meet.ts';
import { asks, speech, toneOf } from '../src/sim/voice.ts';
import type { World } from '../src/sim/world.ts';
import { answer } from '../src/talk.ts';
import { run, withPlayer } from './helpers.ts';

describe('habitants', () => {
  let g: ReturnType<typeof withPlayer>, npc: World;
  beforeAll(() => {
    g = withPlayer(4);
    run(g.w, 14);
    npc = createWorld(4);
    run(npc, 3);
  }, 60000);
  it('un maire parle de lui à la première personne', () => {
    const c = npc.cities.find((q) => q.founded && !q.player && q.mayorAgent)!,
      a = npc.agents.get(c.mayorAgent)!;
    for (let d = 0; d < 12; d++) {
      npc.tick += 144;
      const t = answer(npc, a, 'Que pensez-vous du maire ?', g.p);
      expect(t).not.toContain(c.mayorName);
      expect(t).toMatch(/moi|je|me |mon|vous l’avez/i);
    }
  });
  it('deux caractères opposés ne parlent pas de la même façon, et personne ne se répète mot pour mot', () => {
    const { w, p } = g,
      a = [...w.people(0)].find((q) => w.age(q) > 20)!;
    a.tr = { amb: 50, soc: 50, hon: 50, agr: 95, con: 50, cha: 50 };
    expect(toneOf(a)).toBe('gruff');
    a.tr.agr = 20;
    a.tr.soc = 95;
    expect(toneOf(a)).toBe('warm');
    const said = new Set<string>();
    for (let d = 0; d < 12; d++) {
      w.tick += 144;
      said.add(speech(w, a, p, 'quartier', 'votre quartier'));
    }
    w.tick -= 144 * 12;
    expect(said.size).toBeGreaterThan(3);
  });
  it('une question sur un proche obtient une réponse sur ce proche', () => {
    const { w, p } = g,
      a = [...w.people(0)].find((q) => q.partner && w.agents.get(q.partner)?.city === 0)!,
      b = w.agents.get(a.partner)!;
    expect(answer(w, a, `Comment va ${b.first} ?`, p)).toContain(b.first);
    expect(asks(w, a).some((q) => q.includes(b.first))).toBe(true);
  });
  it('tout sujet reçoit une phrase propre de chacun', () => {
    const { w, p } = g;
    for (const a of [...w.people(0)].slice(0, 60))
      for (const q of [
        'Quel est votre nom ?',
        'Que faites-vous ?',
        'La météo ?',
        'Vos idées ?',
        'Votre avenir ?',
        'Idiot !',
        'Bravo !',
        'Une blague ?',
        'Les autres villes ?',
        'La police ?',
        'Votre santé ?',
        'Les impôts ?',
      ]) {
        const t = answer(w, a, q, p);
        expect(t.length, q).toBeGreaterThan(3);
        expect(t).not.toMatch(/undefined|NaN|null|false|de le /);
      }
    expect(AXES.length).toBe(5);
  });
  it('un geste dépend de qui le reçoit, une fois par jour', () => {
    const { w, c } = g,
      a = [...w.people(0)].find((q) => w.age(q) > 25 && !q.jail)!;
    a.mem = [];
    a.tr.agr = 90;
    a.trust = 50;
    expect(gesture(w, c, a.id, 'scold').ok).toBe(true);
    expect(a.trust).toBeLessThan(40);
    expect(gesture(w, c, a.id, 'praise').ok).toBe(false);
    const b = [...w.people(0)].find((q) => q !== a && w.age(q) > 25 && !q.jail && !q.mem.some((m) => m.d === w.day))!;
    b.tr.hon = 40;
    b.money = 100;
    b.trust = 40;
    c.money = 9000;
    expect(gesture(w, c, b.id, 'gift').ok).toBe(true);
    expect(b.money).toBe(200);
    expect(b.trust).toBeGreaterThan(55);
    expect(Object.keys(GESTURES)).toHaveLength(5);
  });
  it('un sans-emploi aidé trouve un travail à son niveau', () => {
    const { w, c } = g,
      a = [...w.people(0)].find((q) => w.age(q) > 25 && w.age(q) < 60 && q.job && !q.jail && q.home)!;
    const b = w.buildings.get(a.job)!;
    b.work = b.work.filter((q) => q !== a.id);
    a.job = 0;
    a.money = 100;
    a.wage = 0;
    a.owns = [];
    a.mem = [];
    c.cool.meetN = 0;
    expect(helpFor(w, a)).toBe('job');
    expect(gesture(w, c, a.id, 'help').ok).toBe(true);
    expect(a.job).toBeGreaterThan(0);
  });
  it('les plus fortunés ne conduisent pas de tracteur', () => {
    const { w } = g,
      a = [...w.people(0)].find((q) => w.age(q) > 30)!;
    a.money = 200000;
    expect(classOf(w, a)).toBe(4);
    expect(suits(w, a, 'farm')).toBe(false);
    expect(suits(w, a, 'univ')).toBe(true);
    a.money = 100;
    a.owns = [];
    a.wage = 0;
    expect(suits(w, a, 'farm')).toBe(true);
  });
  it('l’émotion du visage suit la vie', () => {
    const { w } = g,
      a = [...w.people(0)].find((q) => w.age(q) > 30 && q.home)!;
    Object.assign(a.need, { energy: 90, health: 95, fun: 90, food: 90, social: 90 });
    a.money = 900;
    a.trust = 60;
    a.act = 'home';
    a.partner = 0;
    a.tr.amb = 40;
    a.mood = 92;
    expect(feeling(w, a).key).toBe('joy');
    a.mood = 14;
    a.tr.agr = 20;
    expect(feeling(w, a).key).toBe('sad');
    a.tr.agr = 98;
    expect(feeling(w, a).key).toBe('rage');
    a.mood = 60;
    a.need.energy = 3;
    expect(feeling(w, a).key).toBe('tired');
  });
});
