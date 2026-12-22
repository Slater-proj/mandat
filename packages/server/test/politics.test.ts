import { describe, expect, it } from 'vitest';
import { petition } from '../src/sim/actions.ts';
import { apply, runCandidate } from '../src/sim/commands.ts';
import { scandal } from '../src/sim/crime.ts';
import { CRISES, openCrisis } from '../src/sim/crises.ts';
import { impeach } from '../src/sim/politics.ts';
import { run, withPlayer } from './helpers.ts';

const grown = () => {
  const g = withPlayer(42);
  run(g.w, 60);
  return g;
};
describe('vie politique', () => {
  it('un maire aimé gagne, un maire détesté perd son poste', () => {
    for (const [trust, wins] of [
      [96, true],
      [4, false],
    ] as const) {
      const { w, c, p } = grown();
      c.electionDay = w.day + 4;
      run(w, 2);
      c.electionDay = w.day + 1;
      for (const a of w.people(0)) a.trust = trust;
      run(w, 1);
      expect(c.player === p.id).toBe(wins);
      expect(p.city).toBe(wins ? 0 : -1);
      expect(c.electionDay).toBeGreaterThan(w.day + 50);
    }
  });
  it('un ancien maire peut revenir par une pétition puis une campagne', () => {
    const { w, c, p } = grown();
    impeach(w, c, 'test');
    expect(p.city).toBe(-1);
    expect(c.player).toBe(0);
    c.mandateStart = w.day - 30;
    c.electionDay = w.day + 60;
    p.reputation = 90;
    for (const a of w.people(0)) a.trust = 10;
    expect(petition(w, p, 0).msg).toContain('Inéligible');
    p.ban = 0;
    expect(petition(w, p, 0).msg).toContain('Implantation');
    p.anchor[0] = 60;
    expect(petition(w, p, 0).msg).toContain('campagne');
    run(w, 1);
    for (const a of w.people(0)) a.trust = 10;
    expect(runCandidate(w, p, 0, ['healthcare', 'employment', 'inconnu']).ok).toBe(true);
    expect(c.candidates.find((k) => k.player === p.id)?.promises).toEqual(['healthcare', 'employment']);
    for (const k of c.candidates) k.push = k.player ? 26 : -40;
    c.electionDay = w.day + 1;
    run(w, 1);
    expect(p.city).toBe(0);
    expect(c.promises).toEqual(['healthcare', 'employment']);
  });
  it('trop de corruption mène à la destitution', () => {
    const { w, c, p } = grown();
    c.dirt = 95;
    scandal(w, c);
    expect(p.city).toBe(-1);
    expect(c.dirt).toBe(0);
  });
  it('toutes les crises se résolvent, quel que soit le choix', () => {
    for (const [key, d] of Object.entries(CRISES))
      for (let i = 0; i < d.choices.length; i++) {
        const { w, c, p } = withPlayer(9);
        run(w, 3);
        c.crises = [];
        openCrisis(w, c, key);
        expect(apply(w, c, { k: 'crisis', id: c.crises[0].id, choice: i }, p).ok, `${key} ${i}`).toBe(true);
        expect(c.crises).toHaveLength(0);
        expect(Number.isFinite(c.money)).toBe(true);
      }
  });
  it('sans réponse, le bras droit tranche', () => {
    const { w, c } = grown();
    c.crises = [];
    openCrisis(w, c, 'factory');
    const id = c.crises[0].id;
    run(w, 4);
    expect(c.crises.some((k) => k.id === id)).toBe(false);
  });
});
