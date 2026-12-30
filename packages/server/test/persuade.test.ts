import { PROMISES } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { understand } from '../src/sim/corpus.ts';
import { makeAgent } from '../src/sim/people.ts';
import { leaning, PITCHES, speak } from '../src/sim/persuade.ts';
import { asks } from '../src/sim/voice.ts';
import { tenor } from '../src/talk.ts';
import { withPlayer } from './helpers.ts';

const scene = () => {
  const { w, c, p } = withPlayer(),
    a = makeAgent(w, c.id, 40),
    say = (text: string) => speak(w, p, a.id, text, ...tenor(text));
  a.op = a.op.map(() => 0) as typeof a.op;
  a.tr.agr = 40;
  a.trust = 50;
  a.home = a.job = 0;
  c.homeless = 1;
  return { w, c, p, a, say };
};
describe('convaincre', () => {
  it('chaque phrase proposée est comprise comme une promesse, et la bonne', () => {
    for (const [k, t] of Object.entries(PITCHES)) {
      expect(PROMISES).toHaveProperty(k);
      expect(understand(t), t).toMatchObject({ theme: k, side: 1 });
    }
  });
  it('une promesse touche surtout celui qui en a besoin', () => {
    const { a, say } = scene();
    // Someone who sleeps outside.
    const v = say('Je vais construire des logements').v;
    expect(v).toBeGreaterThan(5);
    expect(a.trust).toBeGreaterThan(55);
    expect(leaning(a, 'Camille')).toBeGreaterThan(0);
    const t = scene();
    expect(t.say('Je vais protéger nos traditions').v).toBeLessThan(v / 2);
  });
  it('une insulte coûte, chaque fois, et pèse sur le vote', () => {
    const { a, say } = scene();
    expect(say('Tu es un idiot').v).toBeLessThan(-8);
    expect(say('connard').v).toBeLessThan(-8);
    expect(a.trust).toBeLessThan(35);
    expect(leaning(a, 'Camille')).toBeLessThan(-10);
  });
  it('mentir sur ce que tout le monde voit fait perdre la confiance, le prouver en fait gagner', () => {
    const { c, say } = scene();
    c.crime = 60;
    expect(say('Nous avons déjà réglé la sécurité avec plus de policiers').v).toBeLessThan(-5);
    const t = scene();
    t.c.crime = 5;
    expect(t.say('Nous avons déjà réglé la sécurité avec plus de policiers').v).toBeGreaterThan(2);
  });
  it('une promesse répétée ne vaut rien, oubliée elle se paie, tenue elle rapporte', () => {
    const { w, c, a, say } = scene();
    say('Je vais construire des logements');
    const was = a.trust;
    expect(say('Je vais construire des logements').v).toBe(0);
    expect(a.trust).toBe(was);
    w.tick += 144 * 20;
    expect(say('Je vais construire des logements').v).toBeLessThan(-4);
    w.tick += 144;
    Object.assign(c, { homeless: 0, cap: 100, pop: 50 });
    expect(say('Je vais construire des logements').v).toBeGreaterThan(4);
  });
  it('promettre ce qui existe déjà ne convainc personne', () => {
    const { c, a, say } = scene();
    Object.assign(c, { homeless: 0, cap: 100, pop: 50 });
    const r = say('Je vais construire des logements');
    expect(r.v).toBeLessThanOrEqual(2);
    expect(r.text).toMatch(/déjà/);
    expect(leaning(a, 'Camille')).toBe(0);
  });
  it('une question reste une conversation', () => {
    const { a, say } = scene();
    expect(say('Que pensez-vous du maire ?')).toMatchObject({ v: 1, text: '' });
    expect(a.trust).toBe(51);
  });
  it('on propose au maire ce que cette personne aimerait entendre', () => {
    const { w, a } = scene();
    expect(asks(w, a)[0]).toBe(PITCHES.housing);
  });
});
