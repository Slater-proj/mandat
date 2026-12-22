import { describe, expect, it } from 'vitest';
import { BRAIN_ACTS, IN, learn, newBrain, OUT, predict, SIZE } from '../src/sim/brain.ts';
import { PRETRAINED } from '../src/sim/brain-weights.ts';
import { createWorld } from '../src/sim/engine.ts';
import { answer } from '../src/talk.ts';
import { run, withPlayer, YEAR } from './helpers.ts';

describe('cerveaux neuronaux', () => {
  it('les poids livrés sont complets et finis', () => {
    expect(PRETRAINED).toHaveLength(SIZE);
    expect(PRETRAINED.every(Number.isFinite)).toBe(true);
  });
  it('le réseau apprend une leçon répétée sans dérégler son calcul', () => {
    const b = newBrain(),
      f = Array.from({ length: IN }, (_, i) => (i % 3) / 2 - 0.4),
      k = BRAIN_ACTS.indexOf('leisure');
    for (let i = 0; i < 800; i++) learn(b, f, k, 0.4, 0.02);
    const o = predict(b, f);
    expect(o[k]).toBeCloseTo(0.4, 1);
    expect(o).toHaveLength(OUT);
    expect(b.steps).toBe(800);
  });
  it('chaque ville développe sa culture et chaque habitant ses habitudes', () => {
    const w = createWorld(3);
    run(w, YEAR);
    const [, a, b] = w.cities;
    expect(a.brain.steps).toBeGreaterThan(500);
    expect(a.brain.w).not.toEqual(b.brain.w);
    expect(a.brain.w.every(Number.isFinite)).toBe(true);
    const l = [...w.agents.values()].filter((x) => x.hab.length);
    expect(l.length).toBeGreaterThan(w.agents.size * 0.6);
    for (const x of l) for (const v of x.hab) expect(Math.abs(v ?? 0)).toBeLessThanOrEqual(9);
  });
  it('un habitant répond à toute question, même absurde, sans modèle de langage', () => {
    const { w, p } = withPlayer(4);
    run(w, 10);
    for (const a of [...w.agents.values()].slice(0, 40))
      for (const q of [
        'Bonjour',
        'La guerre ?',
        'Votre travail ?',
        'Le maire ?',
        'Votre famille',
        'souvenir',
        'besoin',
        'quartier',
        'loisir',
        'roots',
        '???',
        '<script>',
      ]) {
        const t = answer(w, a, q, p);
        expect(t.length, q).toBeGreaterThan(3);
        expect(t).not.toMatch(/undefined|NaN|null|<script/);
      }
  });
});
