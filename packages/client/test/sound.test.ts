import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/state.ts', () => ({ S: {}, on: () => {} }));
const { mix } = await import('../src/view/sound.ts');
const street = { trees: 0.3, water: 0, road: 0.6, town: 0.8, fire: 0, near: 1 };

describe('ambiance sonore', () => {
  it('suit ce que montre la carte', () => {
    expect(mix({ ...street, water: 1 }, 'clear', 0.2, 12, 2).water).toBeGreaterThan(0.1);
    expect(mix(street, 'clear', 0.2, 12, 2).water).toBe(0);
    expect(mix({ ...street, fire: 1 }, 'clear', 0.2, 12, 2).fire).toBeGreaterThan(0);
    // From the sky the street fades and the wind rises.
    const high = mix({ ...street, near: 0 }, 'clear', 0.5, 8, 2),
      low = mix(street, 'clear', 0.5, 8, 2);
    expect(high.traffic).toBeLessThan(low.traffic);
    expect(high.wind).toBeGreaterThan(low.wind);
  });
  it('suit l’heure, la saison et le temps', () => {
    expect(mix(street, 'clear', 0.2, 8, 1).birds).toBeGreaterThan(0);
    expect(mix(street, 'clear', 0.2, 23, 2).birds).toBe(0);
    expect(mix(street, 'clear', 0.2, 23, 2).crickets).toBeGreaterThan(0);
    expect(mix(street, 'clear', 0.2, 23, 0).crickets).toBe(0);
    const storm = mix(street, 'storm', 1, 12, 2);
    expect(storm.rain).toBeGreaterThan(mix(street, 'rain', 1, 12, 2).rain);
    expect(storm.birds).toBe(0);
  });
  it('ne sature jamais', () => {
    const { birds: _, ...v } = mix({ trees: 1, water: 1, road: 1, town: 1, fire: 5, near: 1 }, 'storm', 1, 8, 2);
    expect(Object.values(v).reduce((a, b) => a + b, 0)).toBeLessThan(1.6);
  });
});
