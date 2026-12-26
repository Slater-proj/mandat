import { MAP } from '@mandat/shared';
import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
const { Channels, plate } = await import('../src/view/ice.ts');
describe('glace', () => {
  it('une coque ouvre un chenal droit, que le gel referme peu à peu', () => {
    const c = new Channels();
    // Heading east, from x = 40 to x = 50.
    for (let x = 40; x < 50; x += 0.3) c.cut(x, 60, Math.PI / 2, 0.17, 0.6);
    expect(c.broken(45, 60)).toBe(true);
    expect(c.broken(45, 61)).toBe(false);
    expect(c.broken(45, 59.2)).toBe(false);
    c.freeze(10, 1);
    expect(c.broken(45, 60)).toBe(true);
    for (let i = 0; i < 80; i++) c.freeze(1, 1);
    expect(c.data.some((v) => v > 0)).toBe(false);
  });
  it('le dégel n’en garde aucune trace, et le bord de la carte ne casse rien', () => {
    const c = new Channels();
    c.cut(0.1, MAP - 0.1, 0.7, 0.2, 0.7);
    expect(c.data.some((v) => v > 0)).toBe(true);
    c.freeze(0.016, 0);
    expect(c.data.some((v) => v > 0)).toBe(false);
  });
  it('les plaques glissent le long de la coque sans jamais la traverser', () => {
    for (let run = 0; run < 3; run += 0.05)
      for (let i = 0; i < 14; i++) {
        const p = plate(i, run, 0.15, 0.6);
        // Aft of the bow, every plate lies outside the hull.
        if (p.ahead < 0.3) expect(Math.abs(p.aside)).toBeGreaterThan(0.15 * 0.9);
      }
  });
});
