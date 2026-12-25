import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {} }));
const { post } = await import('../src/view/look.ts');
const { gear } = await import('../src/view/models.ts');
const { thickets, woods } = await import('../src/view/scenery.ts');

describe('feuillages et mobilier de rue', () => {
  it('aucun modèle ne contient un sommet impossible', () => {
    const all = [...woods(), ...woods(true), ...thickets().values(), post(), gear('light'), gear('signStop')];
    for (const [i, g] of all.entries())
      for (const k of ['position', 'normal', 'color'])
        expect((g.attributes[k].array as Float32Array).every(Number.isFinite), `${i} ${k}`).toBe(true);
  });
  it('un feu tricolore garde ses trois lampes devant son boîtier', () => {
    const g = gear('light');
    g.computeBoundingBox();
    expect(g.boundingBox!.max.y).toBeGreaterThan(0.34);
    expect(g.boundingBox!.max.y).toBeLessThan(0.37);
    expect(g.boundingBox!.max.x).toBeLessThan(0.025);
  });
});
