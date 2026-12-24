import type { Wear } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { dressOf, packRgb } from '../src/view/dress.ts';

const q = (o: Partial<Wear> = {}): Wear => ({ woman: false, age: 2, garb: 'plain', means: 1, ...o });
describe('vêtements', () => {
  it('la même personne garde le même corps et les mêmes habits', () => {
    expect(dressOf(77, q(), false)).toEqual(dressOf(77, q(), false));
  });
  it('l’uniforme reste au travail', () => {
    expect(dressOf(5, q({ garb: 'police' }), true).kind).toBe('police');
    expect(dressOf(5, q({ garb: 'police' }), false).kind).toBe('man');
    expect(dressOf(5, q({ garb: 'farmer' }), true)).toMatchObject({ hat: 'straw', cut: 'overalls', kind: 'man' });
    expect(dressOf(5, q({ garb: 'police', age: 0, woman: true }), true).kind).toBe('girl');
  });
  it('une foule ne se ressemble pas : tailles, carrures, coupes, cheveux', () => {
    const l = Array.from({ length: 600 }, (_, i) =>
      dressOf(i * 3 + 1, q({ age: i % 5 ? 2 : 3, woman: i % 2 > 0 }), false),
    );
    const n = (f: (d: (typeof l)[0]) => unknown) => new Set(l.map(f)).size;
    expect(n((d) => d.cut)).toBe(3);
    expect(n((d) => d.hat)).toBe(3);
    expect(n((d) => d.low)).toBe(8);
    expect(Math.max(...l.map((d) => d.tall)) - Math.min(...l.map((d) => d.tall))).toBeGreaterThan(0.08);
    for (const d of l) {
      expect(d.wide).toBeGreaterThan(0.94);
      expect(d.wide).toBeLessThan(1.18);
    }
    expect(l.filter((d) => d.grey > 0.5).length).toBe(120);
  });
  it('une couleur survit à un nombre à virgule de 32 bits', () => {
    const v = packRgb(0.5, 0.25, 1);
    expect(Math.fround(v)).toBe(v);
    expect([v >> 16, (v >> 8) & 255, v & 255]).toEqual([128, 64, 255]);
  });
});
