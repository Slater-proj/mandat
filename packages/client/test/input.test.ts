import { describe, expect, it } from 'vitest';
import { curve, lever, PAD, Pads, padAxis } from '../src/drive/input.ts';

const pad = (axes = [0, 0, 0, 0], down: number[] = []) => ({
  axes,
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 })),
});
describe('manette et leviers', () => {
  it('un manche au repos ne bouge rien, un manche à fond donne tout, et le début est doux', () => {
    expect(curve(0.1)).toBe(0);
    expect(curve(1)).toBeCloseTo(1);
    expect(curve(-1)).toBeCloseTo(-1);
    expect(curve(0.5)).toBeLessThan(0.5);
  });
  it('pousser le manche vers l’avant est positif', () => {
    expect(padAxis(pad([0, -1, 0, 0]), 'ly')).toBeCloseTo(1);
    expect(padAxis(pad([1, 0, 0, 0]), 'lx')).toBeCloseTo(1);
    expect(padAxis(pad([0, 0, 0, 0], [PAD.RT]), 'rt')).toBe(1);
  });
  it('un bouton tenu ne compte qu’un appui, et une manette absente ne fait rien', () => {
    const p = new Pads();
    p.poll([null]);
    expect(p.axis('lx')).toBe(0);
    p.poll([pad(undefined, [PAD.A])]);
    expect(p.hit('A')).toBe(true);
    p.poll([pad(undefined, [PAD.A])]);
    expect(p.hit('A')).toBe(false);
    expect(p.held('A')).toBe(true);
  });
  it('au clavier, un coup bref donne un petit mouvement, à la même vitesse quel que soit le nombre d’images', () => {
    const run = (fps: number) => {
      let v = 0;
      for (let i = 0; i < fps / 10; i++) v = lever(v, 1, 1 / fps);
      return v;
    };
    expect(run(60)).toBeGreaterThan(0.4);
    expect(run(60)).toBeLessThan(0.8);
    expect(Math.abs(run(30) - run(120))).toBeLessThan(0.1);
    expect(lever(0, 1, 9, true)).toBeCloseTo(0.35);
  });
});
